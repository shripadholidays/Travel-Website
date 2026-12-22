// Attacks that must not work. Each test tries one against a throwaway in-memory copy of the API.
process.env.RATE_LIMIT_INBOX_MAX = '5';
process.env.RATE_LIMIT_AUTH_MAX = '100000'; // sign-in limits have their own file: security-limits.test.js
const request = require('supertest');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const h = require('./helpers');
const app = require('../src/app');
const config = require('../src/config');
const logger = require('../src/utils/logger');
const User = require('../src/models/User');
const Booking = require('../src/models/Booking');
const Payment = require('../src/models/Payment');
const Coupon = require('../src/models/Coupon');
const TravelDestination = require('../src/models/TravelDestination');
const payments = require('../src/services/payments');

const api = '/api/v1';
const PASSWORD = 'violet-kite-42';
const cookieOf = (res) => (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).find((c) => c.startsWith(`${config.auth.cookieName}=`));
const register = (mail, password = PASSWORD) => request(app).post(`${api}/auth/register`).send({ displayName: 'Asha', email: mail, password });
const login = (mail, password = PASSWORD) => request(app).post(`${api}/auth/login`).send({ email: mail, password });
const profile = (cookie) => request(app).get(`${api}/users/profile`).set('Cookie', cookie);
const tomorrow = () => new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);

const tour = (extra = {}) => TravelDestination.insert({
    title: 'Bali Escape', location: 'Bali, Indonesia', imageURL: 'https://x.test/a.jpg', price: 100, currency: 'INR',
    duration: { days: 3, nights: 2 }, validity: new Date(Date.now() + 90 * 864e5), overview: { about: 'A trip' }, status: 'active', ...extra,
});
const bookingBody = (t, extra = {}) => ({
    tour: t._id, travelDate: tomorrow(), numberOfTravelers: 1, currency: 'INR',
    contactInfo: { firstName: 'A', lastName: 'B', email: 'a@example.com', phone: '123' }, ...extra,
});
const fakeGateway = () => {
    const fake = {
        orders: { create: jest.fn(async (o) => ({ id: `order_${crypto.randomBytes(4).toString('hex')}`, amount: o.amount, currency: o.currency })) },
        payments: { fetch: jest.fn(), capture: jest.fn(), refund: jest.fn(async () => { await new Promise((r) => setTimeout(r, 30)); return { id: 'rfnd_1' }; }) },
    };
    payments.setTestClient(fake);
    return fake;
};

beforeAll(h.connect);
afterAll(h.disconnect);
beforeEach(h.reset);
afterEach(() => { payments.setTestClient(null); jest.restoreAllMocks(); });

describe('accounts', () => {
    const asGoogle = (payload) => jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue({ getPayload: () => payload });

    it('someone who signed up first with your email loses access when you sign in with Google', async () => {
        const attacker = await register('victim@example.com');
        asGoogle({ email: 'victim@example.com', email_verified: true, name: 'Victim', sub: 'g-1' });
        await request(app).post(`${api}/auth/google`).send({ credential: 'x' }).expect(200);
        expect((await login('victim@example.com')).status).toBe(401);
        expect((await profile(cookieOf(attacker))).status).toBe(401);
    });

    it('keeps the password of an account whose email was already confirmed', async () => {
        await register('real@example.com');
        const u = await User.findByEmail('real@example.com');
        await User.update(u._id, { isEmailVerified: true });
        asGoogle({ email: 'real@example.com', email_verified: true, name: 'Real', sub: 'g-2' });
        await request(app).post(`${api}/auth/google`).send({ credential: 'x' }).expect(200);
        expect((await login('real@example.com')).status).toBe(200);
    });

    it('refuses a Google account whose email Google has not confirmed', async () => {
        await register('target@example.com');
        asGoogle({ email: 'target@example.com', email_verified: false, name: 'Evil', sub: 'g-3' });
        await request(app).post(`${api}/auth/google`).send({ credential: 'x' }).expect(401);
    });

    it('a Google sign-in works for normal requests and never opens the admin area', async () => {
        const owner = await h.createUser('admin');
        await User.update(owner._id, { isEmailVerified: true });
        asGoogle({ email: owner.email, email_verified: true, name: 'Owner', sub: 'g-4' });
        const res = await request(app).post(`${api}/auth/google`).send({ credential: 'x' }).expect(200);
        jest.restoreAllMocks();
        await profile(cookieOf(res)).expect(200);
        await request(app).get(`${api}/admin/stats`).set('Cookie', cookieOf(res)).expect(403);
    });

    it('the Google redirect only finishes for the browser that started it', async () => {
        const start = await request(app).get(`${api}/auth/login`).expect(302);
        expect(new URL(start.headers.location).searchParams.get('state')).toBeTruthy();
        const forged = await request(app).get(`${api}/auth/callback?code=attacker-code`);
        expect(cookieOf(forged)).toBeUndefined();
        expect(forged.status).toBe(400);
        await request(app).get(`${api}/auth/callback?code=c&state=wrong`).set('Cookie', start.headers['set-cookie'].map((c) => c.split(';')[0])).expect(400);
    });

    it('does not hand Google tokens to page scripts', async () => {
        await request(app).post(`${api}/auth/token`).send({ code: 'x' }).expect(404);
    });

    it('changing the password signs out other devices but not this one', async () => {
        await register('p@example.com');
        const stolen = cookieOf(await login('p@example.com'));
        const mine = cookieOf(await login('p@example.com'));
        const res = await request(app).post(`${api}/auth/change-password`).set('Cookie', mine).send({ currentPassword: PASSWORD, newPassword: 'amber-river-77' }).expect(200);
        expect((await profile(stolen)).status).toBe(401);
        expect((await profile(cookieOf(res))).status).toBe(200);
    });

    it('a password reset signs out every device', async () => {
        const stolen = cookieOf(await register('r@example.com'));
        const token = crypto.randomBytes(32).toString('hex');
        const u = await User.findByEmail('r@example.com', { secrets: true });
        u.resetPasswordToken = crypto.createHash('sha256').update(token).digest('hex');
        u.resetPasswordExpiry = new Date(Date.now() + 60_000);
        await User.save(u);
        await request(app).post(`${api}/auth/reset-password/${token}`).send({ password: 'amber-river-77' }).expect(200);
        expect((await profile(stolen)).status).toBe(401);
    });

    it('a leaked database does not contain usable reset or confirm links', async () => {
        await register('t@example.com');
        await request(app).post(`${api}/auth/forgot-password`).send({ email: 't@example.com' }).expect(200);
        const u = await User.findByEmail('t@example.com', { secrets: true });
        await request(app).post(`${api}/auth/reset-password/${u.resetPasswordToken}`).send({ password: 'amber-river-77' }).expect(400);
        await request(app).get(`${api}/auth/verify-email/${u.emailVerificationToken}`).expect(400);
    });

    it('refuses short, common and personal passwords', async () => {
        for (const bad of ['abc1234', 'password', 'Password123', 'qwerty123', 'weak@example.com', 'x'.repeat(200)]) {
            expect([bad, (await register('weak@example.com', bad)).status]).toEqual([bad, 400]);
        }
    });

    it('refuses sign-up with something that is not an email or a name', async () => {
        await request(app).post(`${api}/auth/register`).send({ displayName: 'A', email: 'nope', password: PASSWORD }).expect(400);
        await request(app).post(`${api}/auth/register`).send({ displayName: { a: 1 }, email: 'a@b.com', password: PASSWORD }).expect(400);
        await request(app).post(`${api}/auth/register`).send({ displayName: 'x'.repeat(500), email: 'a@b.com', password: PASSWORD }).expect(400);
    });

    it('spends the same effort on unknown emails, so timing does not reveal who has an account', async () => {
        const spy = jest.spyOn(require('bcryptjs'), 'compare');
        await login('nobody@example.com').expect(401);
        expect(spy).toHaveBeenCalledTimes(1);
    });

    it('a session cookie for a deleted account does not open a new account with the same email', async () => {
        const old = await h.createUser();
        const cookie = h.cookieFor(old);
        await User.remove(old._id);
        await User.insert({ displayName: 'New', email: old.email, authProvider: 'local' });
        expect((await profile(cookie)).status).toBe(401);
    });

    it('staff sessions last a day, not a week', async () => {
        const owner = await h.createUser('admin');
        await User.update(owner._id, { password: await User.hashPassword(PASSWORD) });
        const { iat, exp } = jwt.decode(cookieOf(await login(owner.email)).split('=')[1]);
        expect(exp - iat).toBeLessThanOrEqual(86_400);
    });

    it('checks the profile name and picture', async () => {
        const cookie = h.cookieFor(await h.createUser());
        const patch = (b) => request(app).patch(`${api}/users/profile`).set('Cookie', cookie).send(b);
        await patch({ displayName: 'x'.repeat(500) }).expect(400);
        await patch({ profilePicture: 'javascript:alert(1)' }).expect(400);
        await patch({ profilePicture: 'http://tracker.example/x.gif' }).expect(400);
        await patch({ displayName: 'Asha Rao', profilePicture: 'https://img.example/a.png' }).expect(200);
    });
});

describe('requests from other sites', () => {
    it('refuses changes sent from another website', async () => {
        const cookie = h.cookieFor(await h.createUser());
        const res = await request(app).patch(`${api}/users/profile`).set('Cookie', cookie).set('Origin', 'https://evil.example').send({ displayName: 'Hacked' });
        expect(res.status).toBe(403);
        await request(app).patch(`${api}/users/profile`).set('Cookie', cookie).set('Origin', config.cors.localOrigin).send({ displayName: 'Fine' }).expect(200);
    });

    it('ignores plain web-form posts', async () => {
        const res = await request(app).post(`${api}/subscribe`).type('form').send('email=form@example.com');
        expect(res.status).toBe(400);
    });
});

describe('limits', () => {
    it('no page size returns the whole table', async () => {
        const t = await tour();
        const cookie = h.cookieFor(await h.createUser());
        for (const path of [`/blog?limit=-1`, `/tours/${t._id}/reviews?limit=-1`, '/bookings?limit=-1', '/bookings?limit=abc&page=-4', '/tours?limit=99999999', '/destinations?limit=-1']) {
            const res = await request(app).get(`${api}${path}`).set('Cookie', cookie);
            expect([path, res.status]).toEqual([path, 200]);
            expect(res.body.data.pagination.limit).toBeGreaterThan(0);
            expect(res.body.data.pagination.limit).toBeLessThanOrEqual(1000);
        }
    });

    it('junk in the search filters is ignored, not a server error', async () => {
        for (const q of ['tours?minPrice=NaN', 'tours?maxDays=x', 'tours?minRating=Infinity', 'tours?validFrom=junk', 'tours?limit[]=9', 'blog?page=1e400', 'tours?page=0.5&limit=1.5']) {
            expect([q, (await request(app).get(`${api}/${q}`)).status]).toEqual([q, 200]);
        }
    });

    it('stops one address from being flooded with reset emails', async () => {
        const codes = [];
        for (let i = 0; i < 8; i++) codes.push((await request(app).post(`${api}/auth/forgot-password`).send({ email: 'flood@example.com' })).status);
        expect(codes).toContain(429);
        await request(app).post(`${api}/auth/forgot-password`).send({ email: 'other@example.com' }).expect(200);
    });

    it('stops the contact form from flooding someone else\'s inbox', async () => {
        const codes = [];
        for (let i = 0; i < 8; i++) codes.push((await request(app).post(`${api}/inquiries`).send({ fullName: 'A', email: 'flood2@example.com', message: 'hi' })).status);
        expect(codes).toContain(429);
    });

    it('answers a broken or oversized body with a 4xx, not a server error', async () => {
        await request(app).post(`${api}/auth/login`).type('json').send('{"a":').expect(400);
        await request(app).post(`${api}/auth/login`).send({ email: 'x'.repeat(20_000) }).expect(413);
    });

    it('counts visitors by their own address behind the host\'s proxies', () => {
        const { clientIp } = require('../src/utils/client-ip');
        const req = { ip: '10.0.0.9', headers: { 'cf-connecting-ip': '203.0.113.5' } };
        expect(clientIp(req, true)).toBe('203.0.113.5');
        expect(clientIp(req, false)).toBe('10.0.0.9');
        expect(clientIp({ ip: '10.0.0.9', headers: { 'cf-connecting-ip': 'junk' } }, true)).toBe('10.0.0.9');
    });
});

describe('logs', () => {
    it('keeps secret links and codes out of the logs', () => {
        const { redactUrl } = require('../src/utils/redact');
        const t = 'a'.repeat(64);
        expect(redactUrl(`/api/v1/auth/reset-password/${t}`)).not.toContain(t);
        expect(redactUrl(`/api/v1/auth/verify-email/${t}?x=1`)).not.toContain(t);
        expect(redactUrl('/api/v1/undo/abcDEF123')).not.toContain('abcDEF123');
        expect(redactUrl('/api/v1/auth/callback?code=SECRET&state=S2')).not.toMatch(/SECRET|S2/);
        expect(redactUrl('/api/v1/tours?page=2')).toBe('/api/v1/tours?page=2');
    });

    it('records failed sign-ins without the full email or password', async () => {
        const warn = jest.spyOn(logger, 'warn');
        await login('someone@example.com', 'bad-guess-1');
        const line = JSON.stringify(warn.mock.calls);
        expect(line).toMatch(/sign-in/i);
        expect(line).not.toMatch(/someone@example\.com|bad-guess-1/);
    });
});

describe('private answers', () => {
    it('are never stored by browsers or proxies', async () => {
        const res = await profile(h.cookieFor(await h.createUser()));
        expect(res.headers['cache-control']).toMatch(/no-store/);
    });
});

describe('bookings and payments', () => {
    it('built-in object names are not add-ons', async () => {
        const t = await tour();
        const cookie = h.cookieFor(await h.createUser());
        const res = await request(app).post(`${api}/bookings`).set('Cookie', cookie).send(bookingBody(t, { addons: ['toString', 'constructor'] }));
        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/Unknown add-on/);
    });

    it('a live site without a payment gateway never confirms an unpaid booking', async () => {
        const before = config.payments?.confirmWithoutGateway;
        config.payments = { ...config.payments, confirmWithoutGateway: false };
        try {
            const t = await tour();
            const cookie = h.cookieFor(await h.createUser());
            const res = await request(app).post(`${api}/bookings`).set('Cookie', cookie).send(bookingBody(t)).expect(200);
            expect(res.body.data.booking.status).toBe('pending');
            const id = res.body.data.booking._id;
            await request(app).post(`${api}/payments/confirm`).set('Cookie', cookie).send({ bookingId: id }).expect(400);
            expect((await Booking.findById(id)).status).toBe('pending');
        } finally {
            config.payments.confirmWithoutGateway = before;
        }
    });

    const paid = async () => {
        const user = await h.createUser();
        const t = await tour();
        const booking = await Booking.insert({ user: user._id, tour: t._id, travelDate: new Date(Date.now() + 9 * 864e5), numberOfTravelers: 1, contactInfo: { firstName: 'A', lastName: 'B', email: 'a@example.com', phone: '1' }, totalAmount: 100, currency: 'INR', status: 'pending', coupon: { code: 'ONCE', discount: 1 } });
        const payment = await Payment.insert({ booking: booking._id, user: user._id, amount: 100, currency: 'INR', method: 'razorpay', gatewayOrderId: 'order_1', status: 'pending' });
        booking.paymentId = payment._id;
        await Booking.save(booking);
        return { user, booking, payment };
    };
    const remote = { id: 'pay_1', summary: { id: 'pay_1' } };

    it('two payment reports at once confirm the booking once', async () => {
        await Coupon.insert({ code: 'ONCE', discountType: 'flat', discountValue: 1 });
        const { payment } = await paid();
        const { paymentCaptured } = require('../src/services/payment-events');
        await Promise.all([paymentCaptured(await Payment.findById(payment._id), remote), paymentCaptured(await Payment.findById(payment._id), remote)]);
        expect((await Coupon.findByCode('ONCE')).usedCount).toBe(1);
    });

    it('two refunds at once pay back once', async () => {
        const fake = fakeGateway();
        const { payment } = await paid();
        await Payment.update(payment._id, { status: 'completed', gatewayPaymentId: 'pay_1' });
        const { refundPayment } = require('../src/services/travel-order-service');
        await Promise.allSettled([refundPayment({ paymentId: payment._id }, 40), refundPayment({ paymentId: payment._id }, 40)]);
        expect(fake.payments.refund).toHaveBeenCalledTimes(1);
    });

    it('a failed refund can be tried again', async () => {
        const fake = fakeGateway();
        fake.payments.refund.mockRejectedValueOnce(new Error('down'));
        const { payment } = await paid();
        await Payment.update(payment._id, { status: 'completed', gatewayPaymentId: 'pay_1' });
        const { refundPayment } = require('../src/services/travel-order-service');
        await expect(refundPayment({ paymentId: payment._id })).rejects.toThrow();
        expect((await Payment.findById(payment._id)).status).toBe('completed');
    });

    it('a repeated payment message does not undo a refund', async () => {
        const { payment } = await paid();
        await Payment.update(payment._id, { status: 'refunded' });
        const { paymentCaptured } = require('../src/services/payment-events');
        await paymentCaptured(await Payment.findById(payment._id), remote);
        expect((await Payment.findById(payment._id)).status).toBe('refunded');
    });

    it('nobody can read or cancel another traveller\'s booking', async () => {
        const { booking } = await paid();
        const other = h.cookieFor(await h.createUser());
        await request(app).get(`${api}/bookings/${booking._id}`).set('Cookie', other).expect(403);
        await request(app).patch(`${api}/bookings/${booking._id}/cancel`).set('Cookie', other).send({}).expect(403);
        await request(app).post(`${api}/payments/confirm`).set('Cookie', other).send({ bookingId: booking._id }).expect(404);
    });
});

describe('admin routes', () => {
    it('are closed to guests and travellers, every one of them', async () => {
        const cookie = h.cookieFor(await h.createUser());
        const router = require('../src/routes/admin-route');
        const routes = router.stack.filter((l) => l.route).flatMap((l) => Object.keys(l.route.methods).map((m) => [m, l.route.path.replace(/:\w+/g, 'a'.repeat(24))]));
        expect(routes.length).toBeGreaterThan(25);
        for (const [m, p] of routes) {
            expect([m, p, (await request(app)[m](`${api}/admin${p}`)).status]).toEqual([m, p, 401]);
            expect([m, p, (await request(app)[m](`${api}/admin${p}`).set('Cookie', cookie)).status]).toEqual([m, p, 403]);
        }
    });
});

describe('second look', () => {
    const MANY = 'one@example.com, two@example.com';
    const inquiry = (extra) => request(app).post(`${api}/inquiries`).send({ fullName: 'Asha', email: 'asha@example.com', topic: 'question', message: 'Hello', ...extra });

    it('no form takes several email addresses as one', async () => {
        const t = await tour();
        const cookie = cookieOf(await register('asha@example.com'));
        const tries = {
            inquiry: await inquiry({ email: MANY }),
            newsletter: await request(app).post(`${api}/subscribe`).send({ email: MANY }),
            register: await register('one,two@example.com'),
            trip: await request(app).post(`${api}/custom-trips`).send({ fullName: 'Asha', email: MANY, stops: [] }),
            booking: await request(app).post(`${api}/bookings`).set('Cookie', cookie).send(bookingBody(t, { contactInfo: { firstName: 'A', lastName: 'B', email: MANY, phone: '1' } })),
        };
        for (const [name, res] of Object.entries(tries)) expect([name, res.status, res.body.message]).toEqual([name, 400, expect.stringMatching(/email/i)]);
        await inquiry({ email: ' asha@example.com ' }).expect(200);
    });

    it('refuses oversized contact forms', async () => {
        await inquiry({ fullName: 'x'.repeat(121) }).expect(400);
        await inquiry({ message: 'x'.repeat(5001) }).expect(400);
        await inquiry({ email: { a: 1 } }).expect(400);
    });

    it('undoing a delete never wipes an article someone else has published since', async () => {
        const writer = cookieOf(await register('writer@example.com'));
        await register('other@example.com');
        const { get } = require('../src/db');
        const BlogPost = require('../src/models/BlogPost');
        const id = async (mail) => (await User.findByEmail(mail))._id;
        const add = async (mail) => BlogPost.insert({ title: 'Goa in winter', slug: 'goa-in-winter', content: '<p>x</p>', excerpt: 'x', coverImage: 'https://x.test/a.jpg', tags: [], author: await id(mail), status: 'draft' });
        const mine = await add('writer@example.com');
        const del = await request(app).delete(`${api}/blog/${mine._id}`).set('Cookie', writer).expect(200);
        const theirs = await add('other@example.com');
        const undo = await request(app).post(`${api}/undo/${del.body.data.undo.token}`).set('Cookie', writer);
        expect((await get('SELECT id FROM blog_posts WHERE slug = ?', ['goa-in-winter'])).id).toBe(theirs._id);
        expect(undo.status).toBe(409);
    });

    it('keeps full email addresses out of the logs', () => {
        const src = require('fs').readFileSync(require.resolve('../src/services/email-service'), 'utf8');
        expect(src).not.toMatch(/to: mailOptions\.to\b/);
    });
});
