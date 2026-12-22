/**
 * Central client configuration — every tuneable value lives here.
 * Values come from the build environment as VITE_NAME or plain NAME (see vite.config.ts), with defaults.
 */

export type Currency = 'USD' | 'INR' | 'EUR' | 'GBP' | 'AED';

const vite = import.meta.env as unknown as Record<string, string | undefined>;
// Plain names (API_URL…) whitelisted in vite.config.ts; empty in tests
const plain: Record<string, string> = typeof __PUBLIC_ENV__ === 'undefined' ? {} : __PUBLIC_ENV__;
// VITE_API_URL or API_URL, whichever is set
const read = (name: string): string | undefined => vite[`VITE_${name}`] || plain[name] || undefined;

export const config = {
    api: {
        baseUrl:   read('API_URL')      || 'http://localhost:7654/api/v1',
    },

    app: {
        // Fixed in code on purpose: an old APP_NAME / LOGO_TEXT setting on the host must never rename the site
        name:      'Plan Your Tours',
        logoText:  'Plan Your Tours',
    },

    /** WhatsApp chat button (bottom right of public pages): number with country code, digits only */
    whatsapp: {
        number:    (read('WHATSAPP_NUMBER') || '919406841345').replace(/\D/g, ''),
        message:   read('WHATSAPP_MESSAGE') || 'Hi! I would like help planning a trip. Please share the details and price.',
    },

    /** Public address of the site, used for canonical links, the sitemap and structured data (no trailing slash) */
    site: {
        url:       (read('SITE_URL')    || 'https://planyourtours.com').replace(/\/+$/, ''),
    },

    /** Country the business is registered in (ISO code), for its address in structured data */
    business: {
        country:   read('BUSINESS_COUNTRY') || 'IN',
    },

    auth: {
        cookieName:    read('AUTH_COOKIE_NAME') || 'wandeazy.token',
        sidCookieName: read('SID_COOKIE_NAME')  || 'wandeazy.sid',
    },

    currency: {
        default: (read('DEFAULT_CURRENCY') || 'INR') as Currency,
        rates: {
            USD: 1,
            INR: Number(read('RATE_INR'))  || 83.5,
            EUR: Number(read('RATE_EUR'))  || 0.92,
            GBP: Number(read('RATE_GBP'))  || 0.79,
            AED: Number(read('RATE_AED'))  || 3.67,
        } satisfies Record<Currency, number>,
    },

    /**
     * Google sign-in client ID. It is public (every browser sees it), so it lives in code and
     * must match GOOGLE_CLIENT_ID on the API server. A stale GOOGLE_CLIENT_ID on the website
     * host is deliberately ignored; GOOGLE_OAUTH_CLIENT_ID can still override this one.
     */
    googleClientId: read('GOOGLE_OAUTH_CLIENT_ID') || '95524988595-oe6if5dcrrd2qq4odje51sfjablhs8c2.apps.googleusercontent.com',

    query: {
        staleTimeMs: Number(read('QUERY_STALE_MS')) || 5 * 60_000,
    },
} as const;
