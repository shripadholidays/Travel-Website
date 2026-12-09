const express = require('express');
const request = require('supertest');
const requestTimeout = require('../src/middlewares/request-timeout');

describe('request time limit', () => {
    it('answers a request that never finishes, instead of hanging', async () => {
        const app = express();
        app.use(requestTimeout(50, { slowPaths: ['/slow'], slowMs: 300 }));
        app.get('/stuck', () => { /* never answers */ });
        app.get('/fast', (req, res) => res.json({ ok: true }));
        const stuck = await request(app).get('/stuck');
        expect(stuck.status).toBe(503);
        expect(stuck.body.message).toMatch(/too long/);
        expect((await request(app).get('/fast')).status).toBe(200);
    });
});
