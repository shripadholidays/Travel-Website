const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');
const TravelDestination = require('../src/models/TravelDestination');
const { slugify, ensureTourSlugs } = require('../src/services/tour-slugs');
const { connect, disconnect, reset, createUser, cookieFor } = require('./helpers');

beforeAll(connect);
afterAll(disconnect);
beforeEach(reset);

const tour = (title, extra = {}) => TravelDestination.insert({
    title, location: 'Rajasthan, India', price: 15999, currency: 'INR', duration: { days: 5, nights: 4 },
    validity: new Date(Date.now() + 365 * 864e5), imageURL: '/images/trips/udaipur.webp',
    overview: { about: 'City of lakes and a hill station.' }, ...extra,
});

describe('readable tour addresses', () => {
    it('makes short, plain slugs from titles', () => {
        expect(slugify('Udaipur & Mount Abu')).toBe('udaipur-and-mount-abu');
        expect(slugify("Kerala Complete: God's Own Country")).toBe('kerala-complete-gods-own-country');
        expect(slugify('Jaipur, Ajmer, Pushkar, Salasar, Khatu Shyam & Mehandipur Balaji, the long way round and back').length).toBeLessThanOrEqual(70);
        expect(slugify('***')).toBe('tour');
    });

    it('gives a new tour a slug and opens it by slug or by its old id', async () => {
        const t = await tour('Udaipur & Mount Abu');
        expect(t.slug).toBe('udaipur-and-mount-abu');
        const bySlug = await request(app).get('/api/v1/tours/udaipur-and-mount-abu');
        expect(bySlug.status).toBe(200);
        expect(bySlug.body.data.tour._id).toBe(t._id);
        const byId = await request(app).get(`/api/v1/tours/${t._id}`);
        expect(byId.body.data.tour.slug).toBe('udaipur-and-mount-abu');
        expect((await request(app).get('/api/v1/tours/no-such-tour')).status).toBe(404);
    });

    it('keeps the slug when the title changes, so shared links keep working', async () => {
        const admin = await createUser('admin');
        const t = await tour('Goa Beach Escape');
        const res = await request(app).put(`/api/v1/tours/${t._id}`).set('Cookie', cookieFor(admin)).send({ title: 'Goa Beaches & Forts', slug: 'hacked' });
        expect(res.status).toBe(200);
        expect((await TravelDestination.findById(t._id)).slug).toBe('goa-beach-escape');
    });

    it('never gives two tours the same slug, also for copies', async () => {
        const admin = await createUser('admin');
        const a = await tour('Shimla & Manali');
        const b = await tour('Shimla & Manali');
        expect(b.slug).not.toBe(a.slug);
        expect(b.slug).toMatch(/^shimla-and-manali-/);
        const copy = await request(app).post(`/api/v1/tours/${a._id}/duplicate`).set('Cookie', cookieFor(admin));
        expect(copy.body.data.tour.slug).toBe('copy-of-shimla-and-manali');
    });

    it('fills slugs for older tours that have none', async () => {
        const t = await tour('Varanasi, Prayagraj & Ayodhya');
        await db.run('UPDATE tours SET slug = NULL WHERE id = ?', [t._id]);
        expect(await ensureTourSlugs()).toBe(1);
        expect((await TravelDestination.findById(t._id)).slug).toBe('varanasi-prayagraj-and-ayodhya');
        expect(await ensureTourSlugs()).toBe(0);
    });
});
