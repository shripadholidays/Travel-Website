import { describe, expect, it } from 'vitest';
import type { BlogPost, Tour } from '@/types';
import {
    MAX_TITLE, SITE_URL, aboutDescription, articleJsonLd, canonicalUrl, destinationJsonLd, fullTitle, headTags, jsonLdText,
    organizationJsonLd, summarize, tourDescription, tourJsonLd, tourPath, tourTitle,
} from './seo';
import type { Destination } from '@/types';

const tour = (overrides: Partial<Tour> = {}): Tour => ({
    _id: 't1', title: 'Discover Tokyo', location: 'Tokyo, Japan', price: 1000, currency: 'USD',
    duration: { days: 6, nights: 5 }, validity: '2099-12-31T00:00:00.000Z', inclusions: [], itinerary: [],
    imageURL: 'https://img.example/tokyo.jpg', images: [], categories: ['City'],
    overview: { about: 'Neon streets and quiet temples.', gallery: [] },
    reviews: { rating: 0, basedOn: 0, individualReviews: [] },
    status: 'active', createdAt: '', updatedAt: '',
    ...overrides,
});

const tags = (meta: Parameters<typeof headTags>[0]) =>
    Object.fromEntries(headTags(meta).map((t) => [t.keyValue, t.value]));

describe('canonicalUrl', () => {
    it('drops the query, hash and trailing slash', () => {
        expect(canonicalUrl('/tour/t1/?utm_source=x#top')).toBe(`${SITE_URL}/tour/t1`);
        expect(canonicalUrl('/')).toBe(`${SITE_URL}/`);
    });
});

describe('headTags', () => {
    it('gives indexable pages a canonical link and a share image', () => {
        const t = tags({ title: 'FAQ', path: '/faq' });
        expect(t.canonical).toBe(`${SITE_URL}/faq`);
        expect(t['og:url']).toBe(`${SITE_URL}/faq`);
        expect(t['og:image']).toBe(`${SITE_URL}/og-image.png`);
        expect(t.robots).toMatch(/^index/);
    });

    it('keeps noindex pages out of search with no canonical', () => {
        const t = tags({ title: 'Login', path: '/login', noIndex: true });
        expect(t.robots).toBe('noindex, follow');
        expect(t.canonical).toBeUndefined();
    });
});

describe('summarize', () => {
    it('cuts at a word boundary and strips markup', () => {
        const text = summarize(`<p>${'word '.repeat(60)}</p>`, 50);
        expect(text.length).toBeLessThanOrEqual(50);
        expect(text).toMatch(/word…$/);
        expect(text).not.toContain('<');
    });
});

describe('tour structured data', () => {
    it('has no rating without traveller reviews', () => {
        expect(tourJsonLd(tour())).not.toHaveProperty('aggregateRating');
        expect(tourJsonLd(tour({ reviews: { rating: 4.5, basedOn: 3, individualReviews: [] } })).aggregateRating)
            .toMatchObject({ ratingValue: 4.5, reviewCount: 3 });
    });

    it('marks hidden or expired tours as not bookable', () => {
        const offer = (t: Tour) => (tourJsonLd(t).offers as { availability: string }).availability;
        expect(offer(tour())).toBe('https://schema.org/InStock');
        expect(offer(tour({ status: 'draft' }))).toBe('https://schema.org/Discontinued');
        expect(offer(tour({ validity: '2000-01-01T00:00:00.000Z' }))).toBe('https://schema.org/Discontinued');
    });

    it('builds a title even when the duration is missing', () => {
        expect(tourTitle(tour({ title: 'Neon Nights', location: 'Kyoto & Tokyo, Japan' }))).toBe('Neon Nights: 6-Day Kyoto & Tokyo Tour');
        expect(tourTitle(tour({ title: 'Darjeeling & Sikkim', location: 'Darjeeling & Gangtok, India' }))).toBe('Darjeeling & Sikkim: 6-Day Tour');
        expect(tourTitle(tour({ duration: undefined as unknown as Tour['duration'] }))).toBe('Discover Tokyo');
        expect(() => tourJsonLd(tour({ duration: undefined as unknown as Tour['duration'], overview: undefined as unknown as Tour['overview'] }))).not.toThrow();
    });

    it('never repeats the places the title already names', () => {
        expect(tourTitle(tour())).toBe('Discover Tokyo: 6-Day Tour');
        expect(tourTitle(tour({ title: 'Udaipur & Mount Abu', location: 'Udaipur & Mount Abu, Rajasthan, India', duration: { days: 5, nights: 4 } })))
            .toBe('Udaipur & Mount Abu: 5-Day Tour');
        // A title with its own colon gets a comma, not a second colon
        expect(tourTitle(tour({ title: 'Kashmir: Paradise on Earth', location: 'Srinagar, Kashmir' }))).toBe('Kashmir: Paradise on Earth, 6-Day Srinagar Tour');
    });

    it('keeps tour titles short enough for search results', () => {
        const long = tour({ title: 'Jaipur, Ajmer, Pushkar, Salasar, Khatu Shyam & Mehandipur Balaji', location: 'Jaipur & Shekhawati, Rajasthan' });
        expect(tourTitle(long)).toBe(long.title);
        expect(fullTitle(tourTitle(long))).toBe(long.title); // brand dropped rather than cut off
        const medium = tour({ title: 'Kashmir & Vaishno Devi Pilgrimage', location: 'Kashmir & Katra, India', duration: { days: 8, nights: 7 } });
        expect(fullTitle(tourTitle(medium))).toBe('Kashmir & Vaishno Devi Pilgrimage: 8-Day Tour | Plan Your Tours');
        expect(fullTitle(tourTitle(medium)).length).toBeLessThanOrEqual(MAX_TITLE);
    });

    it('gives images as full URLs', () => {
        const ld = tourJsonLd(tour({ imageURL: '/images/trips/pichola.webp', images: ['https://img.example/a.jpg'] }));
        expect(ld.image).toEqual([`${SITE_URL}/images/trips/pichola.webp`, 'https://img.example/a.jpg']);
        const place = destinationJsonLd({ name: 'Nepal', slug: 'nepal', coverImage: '/images/trips/boudhanath.webp', images: [] } as unknown as Destination);
        expect(place.image).toEqual([`${SITE_URL}/images/trips/boudhanath.webp`]);
    });

    it('describes a tour with a short overview by its facts', () => {
        expect(tourDescription(tour())).toBe('6-day tour in Tokyo, Japan: Discover Tokyo. Neon streets and quiet temples.');
    });
});

describe('tour addresses', () => {
    it('uses the readable name, and the id only for tours without one', () => {
        expect(tourPath({ _id: 't1', slug: 'udaipur-and-mount-abu' })).toBe('/tour/udaipur-and-mount-abu');
        expect(tourPath({ _id: 't1' })).toBe('/tour/t1');
        expect(tourJsonLd(tour({ slug: 'discover-tokyo' })).url).toBe(`${SITE_URL}/tour/discover-tokyo`);
    });
});

describe('organization structured data', () => {
    it('lists only social profiles that are actually set', () => {
        expect(organizationJsonLd({ socialLinks: { facebook: '', instagram: '' } })).not.toHaveProperty('sameAs');
        expect(organizationJsonLd({ socialLinks: { instagram: 'https://instagram.com/real' } }).sameAs).toEqual(['https://instagram.com/real']);
    });
});

describe('the business', () => {
    it('gives the address with its country, and describes the business in its own words', () => {
        const org = organizationJsonLd({ address: 'E-58, Mahashakti Nagar, Ujjain', description: '<p>Run by a team in Ujjain since 2005.</p>' });
        expect(org.address).toEqual({ '@type': 'PostalAddress', streetAddress: 'E-58, Mahashakti Nagar, Ujjain', addressCountry: 'IN' });
        expect(org.description).toBe('Run by a team in Ujjain since 2005.');
        expect(organizationJsonLd({})).not.toHaveProperty('address');
    });

    it('uses the About intro as the About page description when there is one', () => {
        expect(aboutDescription({ heroSubtext: 'Plan Your Tours is run by a family team in Ujjain, planning trips across India and abroad since 2005.' }))
            .toMatch(/^Plan Your Tours is run by/);
        expect(aboutDescription({ heroSubtext: 'Hi' })).toMatch(/^Who we are/);
    });

    it('uses Indian English for social previews', () => {
        expect(tags({ title: 'FAQ', path: '/faq' })['og:locale']).toBe('en_IN');
    });
});

describe('article structured data', () => {
    it('credits the site, not a made-up person, when there is no author', () => {
        const post = { _id: 'p', title: 'Packing', slug: 'packing', content: '', excerpt: 'Tips', coverImage: '', tags: [], status: 'published', createdAt: '2026-01-01' } as unknown as BlogPost;
        expect(articleJsonLd(post).author).toEqual({ '@id': `${SITE_URL}/#organization` });
    });
});

describe('jsonLdText', () => {
    it('cannot close the script tag it sits in', () => {
        expect(jsonLdText({ name: '</script><script>alert(1)</script>' })).not.toContain('</script>');
    });
});
