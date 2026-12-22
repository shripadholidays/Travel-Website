// Password guessing: the attacker is stopped, everyone else can still sign in
process.env.BEHIND_CLOUDFLARE = 'true';
const request = require('supertest');
const h = require('./helpers');
const app = require('../src/app');
const User = require('../src/models/User');

beforeAll(h.connect);
afterAll(h.disconnect);

it('stops password guessing from one visitor without locking out others', async () => {
    await User.insert({ displayName: 'Asha', email: 'asha@example.com', authProvider: 'local', password: await User.hashPassword('violet-kite-42') });
    const from = (ip, password) => request(app).post('/api/v1/auth/login').set('CF-Connecting-IP', ip).send({ email: 'asha@example.com', password });
    const codes = [];
    for (let i = 0; i < 22; i++) codes.push((await from('203.0.113.5', `guess-${i}`)).status);
    expect(codes.slice(0, 20).every((c) => c === 401)).toBe(true);
    expect(codes.slice(20)).toEqual([429, 429]);
    await from('203.0.113.5', 'violet-kite-42').expect(429);
    await from('198.51.100.7', 'violet-kite-42').expect(200);
});
