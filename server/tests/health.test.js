const request = require('supertest');
const app = require('../src/app');

describe('app', () => {
    it('responds on the root route', async () => {
        const res = await request(app).get('/');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('success');
    });
});

// The API's JSON is data for the website, never a search result
describe('search engines', () => {
    it('asks them not to index API answers', async () => {
        const res = await request(app).get('/');
        expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
    });
});
