const request = require('supertest');
const app = require('../src/app');
const TravelDestination = require('../src/models/TravelDestination');
const Destination = require('../src/models/Destination');
const Booking = require('../src/models/Booking');
const Collection = require('../src/models/Collection');
const ActivityLog = require('../src/models/ActivityLog');
const User = require('../src/models/User');
const { connect, disconnect, reset, createUser, cookieFor } = require('./helpers');

const future = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const contactInfo = { firstName: 'Asha', lastName: 'Rao', email: 'asha@example.com', phone: '+911234567890' };
const form = (overrides = {}) => ({
    title: 'Kerala Backwaters',
    location: 'Kochi, India',
    price: 850,
    duration: { days: 5, nights: 4 },
    imageURL: 'https://example.com/kerala.jpg',
    overview: { about: 'Houseboats and spice gardens.', gallery: [] },
    ...overrides,
});
const tour = (overrides = {}) => TravelDestination.insert({ ...form(), validity: new Date(Date.now() + 365 * 864e5), ...overrides });

let admin;
let editor;
let support;
let moderator;
let traveller;
const as = (user) => ({ Cookie: cookieFor(user) });

beforeAll(connect);
afterAll(disconnect);
beforeEach(async () => {
    await reset();
    [admin, editor, support, moderator, traveller] = await Promise.all(
        ['admin', 'editor', 'support', 'moderator', 'user'].map((r) => createUser(r)),
    );
});

describe('role-based access', () => {
    it('lets each role into its own work only', async () => {
        expect((await request(app).post('/api/v1/tours').set(as(editor)).send(form())).status).toBe(200);
        expect((await request(app).post('/api/v1/tours').set(as(support)).send(form())).status).toBe(403);
        expect((await request(app).post('/api/v1/tours').set(as(moderator)).send(form())).status).toBe(403);
        expect((await request(app).post('/api/v1/tours').set(as(traveller)).send(form())).status).toBe(403);

        expect((await request(app).get('/api/v1/admin/bookings').set(as(support))).status).toBe(200);
        expect((await request(app).get('/api/v1/admin/bookings').set(as(editor))).status).toBe(403);
        expect((await request(app).get('/api/v1/admin/users').set(as(editor))).status).toBe(403);
        expect((await request(app).get('/api/v1/admin/payments').set(as(support))).status).toBe(403);
        expect((await request(app).get('/api/v1/admin/stats').set(as(traveller))).status).toBe(403);

        const denied = await request(app).get('/api/v1/admin/users').set(as(support));
        expect(denied.body.message).toMatch(/Customer support/);
    });

    it('keeps the traveller side working for staff and sends their permissions', async () => {
        const profile = await request(app).get('/api/v1/users/profile').set(as(editor));
        expect(profile.status).toBe(200);
        expect(profile.body.data.user.roleLabel).toBe('Catalog editor');
        expect(profile.body.data.user.permissions).toContain('catalog.manage');
        expect((await request(app).get('/api/v1/bookings').set(as(support))).status).toBe(200);
    });

    it('shows each role only its part of the dashboard', async () => {
        const forEditor = (await request(app).get('/api/v1/admin/stats').set(as(editor))).body.data;
        expect(forEditor.totalRevenue).toBeUndefined();
        expect(forEditor.attention.draftTours).toBe(0);
        expect(forEditor.catalogHealth).toBeDefined();
        const forAdmin = (await request(app).get('/api/v1/admin/stats').set(as(admin))).body.data;
        expect(forAdmin.totalRevenue).toBe(0);
    });

    it('lets content editors change page content but not company settings', async () => {
        const faqs = await request(app).put('/api/v1/admin/settings').set(as(editor)).send({ faqs: [{ question: 'Q?', answer: 'A.', order: 0 }] });
        expect(faqs.status).toBe(200);
        const company = await request(app).put('/api/v1/admin/settings').set(as(editor)).send({ companyName: 'Hijack' });
        expect(company.status).toBe(403);
        expect((await request(app).put('/api/v1/admin/settings').set(as(admin)).send({ companyName: 'Plan Your Tours' })).status).toBe(200);
    });
});

describe('staff accounts', () => {
    it('protects the last administrator and the signed-in admin', async () => {
        const own = await request(app).patch(`/api/v1/admin/users/${admin._id}`).set(as(admin)).send({ role: 'user' });
        expect(own.status).toBe(400);
        const second = await createUser('admin');
        // With two admins one can demote the other, but not the last one left
        expect((await request(app).patch(`/api/v1/admin/users/${second._id}`).set(as(admin)).send({ role: 'manager' })).status).toBe(200);
        expect((await request(app).delete(`/api/v1/admin/users/${admin._id}`).set(as(admin))).status).toBe(400);
    });

    it('suspends instead of deleting people with bookings, and blocks suspended sign-ins', async () => {
        const t = await tour();
        await Booking.insert({ user: traveller._id, tour: t._id, travelDate: new Date(future(20)), numberOfTravelers: 1, contactInfo, totalAmount: 850 });
        const del = await request(app).delete(`/api/v1/admin/users/${traveller._id}`).set(as(admin));
        expect(del.status).toBe(409);
        expect(del.body.message).toMatch(/Suspend/);

        const suspend = await request(app).patch(`/api/v1/admin/users/${traveller._id}`).set(as(admin)).send({ isSuspended: true });
        expect(suspend.status).toBe(200);
        expect((await request(app).get('/api/v1/users/profile').set(as(traveller))).status).toBe(403);

        const list = await request(app).get('/api/v1/admin/users?role=staff').set(as(admin));
        expect(list.body.data.users.every((u) => u.role !== 'user')).toBe(true);
        expect(list.body.data.roleCounts.editor).toBe(1);

        const fresh = await createUser();
        expect((await request(app).delete(`/api/v1/admin/users/${fresh._id}`).set(as(admin))).status).toBe(200);
    });

    it('lists the roles with what they can do', async () => {
        const roles = (await request(app).get('/api/v1/admin/roles').set(as(admin))).body.data.roles;
        expect(roles.map((r) => r.id)).toEqual(['user', 'moderator', 'support', 'editor', 'manager', 'admin']);
        expect(roles.find((r) => r.id === 'manager').permissions).not.toContain('users.manage');
    });
});

describe('listing tours', () => {
    it('saves a half-finished form with sensible defaults and keeps its currency', async () => {
        const res = await request(app).post('/api/v1/tours').set(as(editor)).send(form({
            currency: '₹',
            itinerary: [{ activity: 'Houseboat cruise', location: '' }, { activity: '', location: '' }],
            inclusions: [{ title: 'Meals', included: true }, { title: ' ', included: true }],
            coordinates: { lat: '', lng: '' },
        }));
        expect(res.status).toBe(200);
        const saved = res.body.data.tour;
        expect(saved.currency).toBe('INR');
        expect(saved.itinerary).toEqual([expect.objectContaining({ day: 1, activity: 'Houseboat cruise', location: 'Kochi, India' })]);
        expect(saved.inclusions).toHaveLength(1);
        expect(new Date(saved.validity).getTime()).toBeGreaterThan(Date.now());
        expect(saved.coordinates).toEqual({ lat: null, lng: null });
        expect(saved.createdBy).toBe(String(editor._id));
    });

    it('explains what is missing in plain words', async () => {
        const res = await request(app).post('/api/v1/tours').set(as(editor)).send(form({ imageURL: '', price: 0 }));
        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/cover image is required/);
        expect(res.body.message).toMatch(/at least 1 [A-Z]{3}/);
    });

    it('saves an unfinished draft, but only publishes a complete tour', async () => {
        const draft = await request(app).post('/api/v1/tours').set(as(editor)).send({ title: 'Idea: Lofoten', location: 'Lofoten, Norway', status: 'draft' });
        expect(draft.status).toBe(200);
        const id = draft.body.data.tour._id;

        const publish = await request(app).put(`/api/v1/tours/${id}`).set(as(editor)).send({ status: 'active' });
        expect(publish.status).toBe(400);
        expect(publish.body.message).toMatch(/cover image/);

        const bulk = await request(app).post('/api/v1/tours/bulk-action').set(as(editor)).send({ ids: [id], action: 'active' });
        expect(bulk.body.data).toMatchObject({ affected: 0, skipped: 1 });

        const finished = await request(app).put(`/api/v1/tours/${id}`).set(as(editor)).send({
            status: 'active', price: 1200, imageURL: 'https://example.com/l.jpg', overview: { about: 'Fjords and fishing villages.', gallery: [] },
        });
        expect(finished.status).toBe(200);
        expect(finished.body.data.tour.updatedBy.displayName).toBe(editor.displayName);
    });

    it('will not delete a booked tour, and removes deleted tours from collections', async () => {
        const booked = await tour();
        const spare = await tour({ title: 'Spare' });
        await Booking.insert({ user: traveller._id, tour: booked._id, travelDate: new Date(future(20)), numberOfTravelers: 1, contactInfo, totalAmount: 850 });
        await Collection.insert({ name: 'Mix', slug: 'mix', description: 'd', coverImage: 'c', tours: [booked._id, spare._id] });

        const blocked = await request(app).delete(`/api/v1/tours/${booked._id}`).set(as(editor));
        expect(blocked.status).toBe(409);
        expect(blocked.body.message).toMatch(/Hidden/);
        expect((await request(app).delete(`/api/v1/tours/${spare._id}`).set(as(editor))).status).toBe(200);
        expect((await Collection.findOne('slug = ?', ['mix'])).tours.map(String)).toEqual([String(booked._id)]);
    });

    it('duplicates a tour as a draft and runs bulk actions', async () => {
        const a = await tour({ isFeatured: true });
        const b = await tour({ title: 'Second' });
        const copy = await request(app).post(`/api/v1/tours/${a._id}/duplicate`).set(as(editor));
        expect(copy.body.data.tour).toMatchObject({ title: 'Copy of Kerala Backwaters', status: 'draft', isFeatured: false });

        const bulk = await request(app).post('/api/v1/tours/bulk-action').set(as(editor)).send({ ids: [a._id, b._id], action: 'inactive' });
        expect(bulk.body.data.affected).toBe(2);
        expect(await TravelDestination.count("status = 'inactive'")).toBe(2);
    });

    it('imports the good rows and reports the bad ones', async () => {
        const res = await request(app).post('/api/v1/tours/bulk').set(as(editor)).send({ tours: [
            form({ title: 'Good one' }),
            form({ title: 'No picture', imageURL: '' }),
        ] });
        expect(res.status).toBe(200);
        expect(res.body.data.created).toBe(1);
        expect(res.body.data.failed).toEqual([expect.objectContaining({ row: 2, title: 'No picture' })]);
    });

    it('records who changed what', async () => {
        await request(app).post('/api/v1/tours').set(as(editor)).send(form());
        // The log is written once the response has gone out
        let entries = [];
        for (let i = 0; i < 20 && entries.length === 0; i += 1) {
            entries = await ActivityLog.find({ where: "resource = 'tour'" });
            if (!entries.length) await new Promise((r) => setTimeout(r, 25));
        }
        expect(entries[0]).toMatchObject({ action: 'create', label: 'Kerala Backwaters', actorName: editor.displayName });
        expect((await request(app).get('/api/v1/admin/activity').set(as(editor))).status).toBe(403);
        const log = await request(app).get('/api/v1/admin/activity').set(as(admin));
        expect(log.body.data.entries).toHaveLength(1);
    });
});

describe('bookings and the listing limits', () => {
    it('enforces the group size and last available date', async () => {
        const t = await tour({ maxGroupSize: 4, validity: new Date(future(30)) });
        const big = await request(app).post('/api/v1/bookings').set(as(traveller)).send({ tour: t._id, travelDate: future(10), numberOfTravelers: 6, contactInfo });
        expect(big.status).toBe(400);
        expect(big.body.message).toMatch(/at most 4/);
        const late = await request(app).post('/api/v1/bookings').set(as(traveller)).send({ tour: t._id, travelDate: future(60), numberOfTravelers: 2, contactInfo });
        expect(late.status).toBe(400);
    });

    it('does not reopen a cancelled booking', async () => {
        const t = await tour();
        const b = await Booking.insert({ user: traveller._id, tour: t._id, travelDate: new Date(future(20)), numberOfTravelers: 1, contactInfo, totalAmount: 850, status: 'cancelled' });
        const res = await request(app).patch(`/api/v1/admin/bookings/${b._id}`).set(as(support)).send({ status: 'confirmed' });
        expect(res.status).toBe(409);
        const list = await request(app).get('/api/v1/admin/bookings?search=asha').set(as(support));
        expect(list.body.data.bookings).toHaveLength(1);
        expect(list.body.data.statusCounts).toEqual({ cancelled: 1 });
    });
});

describe('destinations and coupons', () => {
    it('hides switched-off destinations from the site but not from the admin list', async () => {
        await Destination.insert({ name: 'Hidden Isle', slug: 'hidden-isle', country: 'Fiji', continent: 'Oceania', description: 'd', coverImage: 'c', isActive: false });
        expect((await request(app).get('/api/v1/destinations')).body.data.destinations).toHaveLength(0);
        expect((await request(app).get('/api/v1/destinations/hidden-isle')).status).toBe(404);
        const adminList = await request(app).get('/api/v1/destinations?scope=admin').set(as(editor));
        expect(adminList.body.data.destinations).toHaveLength(1);
    });

    it('rejects a discount over 100%', async () => {
        const res = await request(app).post('/api/v1/admin/coupons').set(as(admin)).send({ code: 'big', discountType: 'percent', discountValue: 150 });
        expect(res.status).toBe(400);
        const ok = await request(app).post('/api/v1/admin/coupons').set(as(admin)).send({ code: 'summer 10', discountType: 'percent', discountValue: 10 });
        expect(ok.body.data.coupon.code).toBe('SUMMER10');
    });
});

afterEach(async () => {
    await User.setWhere({ isSuspended: false });
});

describe('admin lock', () => {
    it('treats a staff role on any account other than the owner as a traveller', async () => {
        const outsider = await User.insert({ displayName: 'Outsider', email: 'someone@example.com', authProvider: 'local', role: 'admin' });
        await request(app).get('/api/v1/admin/stats').set('Cookie', cookieFor(outsider)).expect(403);
        await request(app).get('/api/v1/admin/users').set('Cookie', cookieFor(outsider)).expect(403);
        const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookieFor(outsider));
        if (me.status === 200) expect(JSON.stringify(me.body)).not.toContain('settings.manage');
    });

    it('will not give staff access to an account outside the owner list', async () => {
        const owner = await createUser('admin');
        const traveller = await createUser('user');
        const res = await request(app).patch(`/api/v1/admin/users/${traveller._id}`).set('Cookie', cookieFor(owner)).send({ role: 'manager' });
        expect(res.status).toBe(403);
        expect((await User.findById(traveller._id)).role).toBe('user');
    });
});

describe('admin needs the password login', () => {
    it('gives no admin access to a session that did not come from the password login', async () => {
        const jwt = require('jsonwebtoken');
        const config = require('../src/config');
        const owner = await createUser('admin');
        await request(app).get('/api/v1/admin/stats').set('Cookie', cookieFor(owner)).expect(200);
        const other = jwt.sign({ email: owner.email, provider: 'google' }, config.auth.jwtSecret);
        await request(app).get('/api/v1/admin/stats').set('Cookie', `${config.auth.cookieName}=${other}`).expect(403);
    });
});

describe('undo a delete', () => {
    it('puts a deleted tour back, including its place in collections', async () => {
        const admin = await createUser('admin');
        const t = await tour();
        const col = await Collection.insert({ name: 'Hills', slug: 'hills', description: 'x', coverImage: '/x.webp', tours: [t._id] });
        const del = await request(app).delete(`/api/v1/tours/${t._id}`).set('Cookie', cookieFor(admin)).expect(200);
        const token = del.body.data.undo.token;
        expect(await TravelDestination.findById(t._id)).toBeNull();
        expect((await Collection.findById(col._id)).tours).toEqual([]);

        await request(app).post(`/api/v1/undo/${token}`).set('Cookie', cookieFor(admin)).expect(200);
        expect((await TravelDestination.findById(t._id)).title).toBe(t.title);
        expect((await Collection.findById(col._id)).tours).toEqual([t._id]);
        // A token works once
        await request(app).post(`/api/v1/undo/${token}`).set('Cookie', cookieFor(admin)).expect(410);
    });

    it('lets only the person who deleted undo it, and not after the time is up', async () => {
        const admin = await createUser('admin');
        const other = await createUser('admin');
        const d = await Destination.insert({ name: 'Goa', slug: 'goa', country: 'India', continent: 'Asia', description: 'Beaches', coverImage: '/g.webp' });
        const del = await request(app).delete(`/api/v1/destinations/${d._id}`).set('Cookie', cookieFor(admin)).expect(200);
        const token = del.body.data.undo.token;
        await request(app).post(`/api/v1/undo/${token}`).set('Cookie', cookieFor(other)).expect(410);
        const { run } = require('../src/db');
        await run('UPDATE undo_log SET expires_at = ? WHERE token = ?', [new Date(Date.now() - 1000).toISOString(), token]);
        await request(app).post(`/api/v1/undo/${token}`).set('Cookie', cookieFor(admin)).expect(410);
        expect(await Destination.findById(d._id)).toBeNull();
    });

    it('offers no undo when the delete is refused', async () => {
        const admin = await createUser('admin');
        const res = await request(app).delete('/api/v1/tours/000000000000000000000000').set('Cookie', cookieFor(admin));
        expect(res.status).toBe(404);
        expect(res.body.data?.undo).toBeUndefined();
    });
});

describe('changing a password', () => {
    it('needs the current password, and lets a Google-only account add a first one', async () => {
        const local = await User.insert({ displayName: 'Pat', email: 'pat@example.com', authProvider: 'local', role: 'user', password: await User.hashPassword('oldpass1') });
        const wrong = await request(app).post('/api/v1/auth/change-password').set('Cookie', cookieFor(local)).send({ currentPassword: 'nope', newPassword: 'newpass1' });
        expect(wrong.status).toBe(400);
        await request(app).post('/api/v1/auth/change-password').set('Cookie', cookieFor(local)).send({ currentPassword: 'oldpass1', newPassword: 'newpass1' }).expect(200);
        await request(app).post('/api/v1/auth/login').send({ email: 'pat@example.com', password: 'newpass1' }).expect(200);

        const g = await User.insert({ displayName: 'Gee', email: 'gee@example.com', authProvider: 'google', role: 'user' });
        expect((await request(app).get('/api/v1/users/profile').set('Cookie', cookieFor(g))).body.data.user.hasPassword).toBe(false);
        const first = await request(app).post('/api/v1/auth/change-password').set('Cookie', cookieFor(g)).send({ newPassword: 'firstpw1' }).expect(200);
        // A new password signs out older sign-ins; this device gets a fresh one
        const now = first.headers['set-cookie'][0].split(';')[0];
        expect((await request(app).get('/api/v1/users/profile').set('Cookie', now)).body.data.user.hasPassword).toBe(true);
        // Once it has a password, the current one is required
        expect((await request(app).post('/api/v1/auth/change-password').set('Cookie', now).send({ newPassword: 'another1' })).status).toBe(400);
    });
});
