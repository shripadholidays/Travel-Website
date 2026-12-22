// Every endpoint, tried as a stranger, a traveller and a non-owner "admin".
// A new endpoint fails here until it is protected or added to OPEN / TRAVELLER on purpose.
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const config = require('../src/config');
const User = require('../src/models/User');

const OPEN = new Set([
    'POST /auth/register', 'POST /auth/login', 'POST /auth/forgot-password', 'POST /auth/reset-password/:token',
    'GET /auth/verify-email/:token', 'GET /auth/login', 'GET /auth/signup', 'GET /auth/callback', 'POST /auth/google',
    'GET /auth/login/failure', 'POST /auth/logout',
    'GET /blog', 'GET /blog/:slug', 'GET /collections', 'GET /collections/:slug', 'POST /coupons/validate',
    'POST /custom-trips', 'GET /destinations', 'GET /destinations/:slug',
    'GET /flights/airports', 'GET /flights/search', 'GET /flights/offers/:id',
    'GET /hotels/places', 'GET /hotels/search', 'GET /hotels/offers/:id', 'GET /hotels/:id',
    'POST /inquiries', 'POST /payments/webhook', 'GET /settings', 'GET /settings/highlights', 'POST /subscribe',
    'GET /tours', 'GET /tours/recommended', 'GET /tours/facets', 'GET /tours/:id', 'GET /tours/:tourId/reviews',
]);
// Any signed-in person; each handler only touches that person's own records
const TRAVELLER = new Set([
    'POST /auth/change-password', 'POST /auth/resend-verification', 'GET /blog/mine', 'POST /blog', 'PUT /blog/:id', 'DELETE /blog/:id',
    'POST /bookings', 'GET /bookings', 'GET /bookings/:id', 'PATCH /bookings/:id/cancel', 'GET /custom-trips/mine', 'POST /payments/confirm',
    'POST /tours/:tourId/reviews', 'POST /travel-orders', 'GET /travel-orders', 'POST /travel-orders/:id/confirm', 'PATCH /travel-orders/:id/cancel',
    'POST /undo/:token', 'GET /users/profile', 'PATCH /users/profile', 'GET /users/write-eligibility',
    'GET /wishlist', 'POST /wishlist/:tourId', 'DELETE /wishlist/:tourId',
]);

const source = fs.readFileSync(path.join(__dirname, '../src/app.js'), 'utf8');
const files = Object.fromEntries([...source.matchAll(/const (\w+) = require\(['"]\.\/routes\/([\w-]+)(?:\.js)?['"]\)/g)].map((m) => [m[1], m[2]]));
const routes = [...source.matchAll(/app\.use\('\/api\/v1\/([\w-]+)', (\w+)\)/g)].filter((m) => files[m[2]]).flatMap(([, mount, name]) => (
    require(`../src/routes/${files[name]}`).stack.filter((l) => l.route).flatMap((l) => (
        Object.keys(l.route.methods).map((m) => ({ method: m.toUpperCase(), path: `/${mount}${l.route.path === '/' ? '' : l.route.path}` }))
    ))
));
const nameOf = (r) => `${r.method} ${r.path}`;
const hit = (r, cookie) => {
    const req = request(app)[r.method.toLowerCase()](`/api/v1${r.path.replace(/:\w+/g, '64b000000000000000000000')}`);
    if (cookie) req.set('Cookie', cookie);
    return r.method === 'GET' ? req : req.send({});
};

let traveller; let fakeAdmin;
beforeAll(async () => {
    await h.connect();
    await h.reset();
    for (const [email, role] of [['traveller@outside.example', 'user'], ['fake@outside.example', 'admin']]) {
        await User.insert({ displayName: 'Test', email, password: await User.hashPassword('violet-kite-42'), authProvider: 'local', role, isEmailVerified: true });
        const res = await request(app).post('/api/v1/auth/login').send({ email, password: 'violet-kite-42' });
        const cookie = res.headers['set-cookie'].map((c) => c.split(';')[0]).find((c) => c.startsWith(`${config.auth.cookieName}=`));
        if (role === 'admin') fakeAdmin = cookie; else traveller = cookie;
    }
});
afterAll(h.disconnect);

it('finds every route file', () => {
    expect(new Set(routes.map((r) => r.path.split('/')[1])).size).toBe(fs.readdirSync(path.join(__dirname, '../src/routes')).length);
    expect(routes.length).toBeGreaterThanOrEqual(105);
});

it('strangers get no further than the open endpoints', async () => {
    const leaks = [];
    for (const r of routes.filter((x) => !OPEN.has(nameOf(x)))) {
        const { status } = await hit(r);
        // Flights and hotels that are switched off answer 404 to everyone
        if (status !== 401 && !(status === 404 && r.path.startsWith('/travel-orders'))) leaks.push(`${nameOf(r)} → ${status}`);
    }
    expect(leaks).toEqual([]);
});

it.each([['a traveller', () => traveller], ['an "admin" who is not the owner', () => fakeAdmin]])('%s cannot use staff endpoints', async (_who, cookie) => {
    const staff = routes.filter((r) => !OPEN.has(nameOf(r)) && !TRAVELLER.has(nameOf(r)));
    const leaks = [];
    for (const r of staff) {
        const { status } = await hit(r, cookie());
        if (status !== 403) leaks.push(`${nameOf(r)} → ${status}`);
    }
    expect(leaks).toEqual([]);
    expect(staff.length).toBeGreaterThan(40);
});

it('no endpoint answers an empty request with a server error', async () => {
    const broken = [];
    for (const r of routes.filter((x) => OPEN.has(nameOf(x)) || TRAVELLER.has(nameOf(x)))) {
        if (nameOf(r) === 'GET /auth/login' || nameOf(r) === 'GET /auth/signup') continue; // needs Google keys
        const { status } = await hit(r, traveller);
        if (status === 500) broken.push(nameOf(r));
    }
    expect(broken).toEqual([]);
});

module.exports = { routes };
