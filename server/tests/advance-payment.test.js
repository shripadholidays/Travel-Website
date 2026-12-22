const request = require('supertest');
const app = require('../src/app');
const TravelDestination = require('../src/models/TravelDestination');
const SiteSettings = require('../src/models/SiteSettings');
const Payment = require('../src/models/Payment');
const payments = require('../src/services/payments');
const { splitPayment, advanceOptions } = require('../src/services/advance-payment');
const { connect, disconnect, reset, createUser, cookieFor } = require('./helpers');

beforeAll(connect);
afterAll(disconnect);

const future = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const contactInfo = { firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com', phone: '+919800000000' };

let traveller, admin, tour;
beforeEach(async () => {
    await reset();
    traveller = await createUser('user');
    admin = await createUser('admin');
    tour = await TravelDestination.insert({
        title: 'Udaipur & Mount Abu', location: 'Rajasthan, India', price: 10000, currency: 'INR',
        duration: { days: 5, nights: 4 }, validity: new Date(Date.now() + 365 * 864e5),
        imageURL: '/images/trips/udaipur.webp', overview: { about: 'City of lakes and a hill station.' },
    });
});

const book = (body = {}) => request(app).post('/api/v1/bookings').set('Cookie', cookieFor(traveller))
    .send({ tour: tour._id, travelDate: future(30), numberOfTravelers: 2, contactInfo, currency: 'INR', ...body });

describe('splitting a payment', () => {
    const settings = { advancePayment: { enabled: true, percents: [40, 20, 25] } };
    it('offers the admin percentages, smallest first, and nothing when switched off', () => {
        expect(advanceOptions(settings)).toEqual([20, 25, 40]);
        expect(advanceOptions({ advancePayment: { enabled: false, percents: [20] } })).toEqual([]);
    });
    it('splits a total into an advance and a cash balance', () => {
        expect(splitPayment(20000, { plan: 'advance', percent: 25 }, settings))
            .toEqual({ paymentPlan: 'advance', advancePercent: 25, advanceAmount: 5000, balanceAmount: 15000 });
        expect(splitPayment(20000, {}, settings)).toEqual({ paymentPlan: 'full', advancePercent: null, advanceAmount: 20000, balanceAmount: 0 });
        expect(() => splitPayment(20000, { plan: 'advance', percent: 10 }, settings)).toThrow(/not available/);
    });
});

describe('booking with an advance', () => {
    it('stores the split, and the team marks the cash balance received', async () => {
        const res = await book({ paymentPlan: 'advance', advancePercent: 20 });
        expect(res.status).toBe(200);
        const b = res.body.data.booking;
        expect(b).toMatchObject({ totalAmount: 20000, paymentPlan: 'advance', advancePercent: 20, advanceAmount: 4000, balanceAmount: 16000, status: 'confirmed' });

        const due = await request(app).get('/api/v1/admin/bookings?status=cashDue').set('Cookie', cookieFor(admin));
        expect(due.body.data.statusCounts.cashDue).toBe(1);
        expect(due.body.data.bookings.map((x) => x._id)).toEqual([b._id]);

        const paid = await request(app).patch(`/api/v1/admin/bookings/${b._id}/balance`).set('Cookie', cookieFor(admin)).send({ received: true });
        expect(paid.status).toBe(200);
        expect(paid.body.data.booking.balancePaidAt).toBeTruthy();
        const after = await request(app).get('/api/v1/admin/bookings').set('Cookie', cookieFor(admin));
        expect(after.body.data.statusCounts.cashDue).toBeUndefined();

        const undo = await request(app).patch(`/api/v1/admin/bookings/${b._id}/balance`).set('Cookie', cookieFor(admin)).send({ received: false });
        expect(undo.body.data.booking.balancePaidAt).toBeFalsy();
        // Travellers can't mark their own balance paid
        expect((await request(app).patch(`/api/v1/admin/bookings/${b._id}/balance`).set('Cookie', cookieFor(traveller)).send({ received: true })).status).toBe(403);
    });

    it('refuses a percentage the admin has not offered, and bookings paid in full have no balance', async () => {
        expect((await book({ paymentPlan: 'advance', advancePercent: 10 })).status).toBe(400);
        const full = (await book()).body.data.booking;
        expect(full).toMatchObject({ paymentPlan: 'full', balanceAmount: 0 });
        expect((await request(app).patch(`/api/v1/admin/bookings/${full._id}/balance`).set('Cookie', cookieFor(admin)).send({ received: true })).status).toBe(400);
    });

    it('follows the admin settings, and refuses advances when switched off', async () => {
        const save = (advancePayment) => request(app).put('/api/v1/admin/settings').set('Cookie', cookieFor(admin)).send({ advancePayment });
        expect((await save({ enabled: true, percents: [3] })).status).toBe(400);
        expect((await save({ enabled: true, percents: [30, 50] })).status).toBe(200);
        expect((await book({ paymentPlan: 'advance', advancePercent: 30 })).body.data.booking.advanceAmount).toBe(6000);
        const pub = await request(app).get('/api/v1/settings');
        expect(pub.body.data.settings.advancePayment).toMatchObject({ enabled: true, percents: [30, 50] });
        await save({ enabled: false, percents: [30, 50] });
        expect((await book({ paymentPlan: 'advance', advancePercent: 30 })).status).toBe(400);
    });

    it('charges only the advance online', async () => {
        const created = [];
        payments.setTestClient({
            orders: { create: async (o) => { created.push(o); return { id: `order_${created.length}`, amount: o.amount, currency: o.currency }; } },
            payments: { fetch: async () => ({}), capture: async () => ({}), refund: async () => ({}) },
        }, 'razorpay');
        const config = require('../src/config');
        const keep = { ...config.razorpay };
        Object.assign(config.razorpay, { keyId: 'rzp_test_x', keySecret: 'secret_x' });
        try {
            const res = await book({ paymentPlan: 'advance', advancePercent: 25 });
            expect(res.status).toBe(200);
            expect(res.body.data.checkout.amount).toBe(500000); // ₹5,000 in paise, of ₹20,000
            expect(await Payment.findOne('booking_id = ?', [res.body.data.booking._id])).toMatchObject({ amount: 5000 });
        } finally {
            Object.assign(config.razorpay, keep);
            payments.setTestClient(null, 'razorpay');
        }
    });
});
