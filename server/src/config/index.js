'use strict';
/**
 * Central configuration — every tuneable value lives here.
 * All values read from process.env with documented defaults.
 * Never scatter process.env reads across the codebase.
 */
const e = process.env;

const isProd = e.NODE_ENV === 'production';
const origins = (v) => String(v || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);

const config = {
    app: {
        port:               Number(e.PORT)                     || 7654,
        nodeEnv:            e.NODE_ENV                         || 'development',
        bodyLimit:          e.BODY_LIMIT                       || '10kb',
        gracefulShutdownMs: Number(e.GRACEFUL_SHUTDOWN_MS)     || 10_000,
        apiPrefix:          e.API_PREFIX                       || '/api/v1',
        // Render puts Cloudflare in front of every service (see utils/client-ip.js)
        behindCloudflare:   e.BEHIND_CLOUDFLARE ? e.BEHIND_CLOUDFLARE === 'true' : e.RENDER === 'true',
    },

    // Turso (libSQL). Locally a SQLite file; in production the libsql:// URL and token from the Turso dashboard
    db: {
        url:       e.TURSO_DATABASE_URL || e.DATABASE_URL         || 'file:data/wandeazy.db',
        authToken: e.TURSO_AUTH_TOKEN                             || '',
    },

    auth: {
        jwtSecret:          e.JWT_SECRET                       || 'dev-only-insecure-secret',
        tokenMaxAgeDays:    Number(e.JWT_TOKEN_MAX_AGE_DAYS)   || 7,
        // The admin area holds everyone's data, so its sign-in lasts a day
        staffTokenMaxAgeDays: Number(e.JWT_STAFF_MAX_AGE_DAYS) || 1,
        cookieName:         e.AUTH_COOKIE_NAME                 || 'wandeazy.token',
        sidCookieName:      e.AUTH_SID_COOKIE_NAME             || 'wandeazy.sid',
        cookieSameSite:     e.COOKIE_SAME_SITE                 || 'lax',
    },

    google: {
        clientId:     e.GOOGLE_CLIENT_ID,
        clientSecret: e.GOOGLE_CLIENT_SECRET,
        callbackUrl:  e.GOOGLE_CALLBACK_URL,
    },

    cors: {
        localOrigin:      e.LOCAL_FRONTEND_ORIGIN      || 'http://localhost:4321',
        // The site's address(es), comma-separated; the first is used in email links. A trailing slash is ignored.
        productionOrigins: origins(e.PRODUCTION_FRONTEND_ORIGIN),
        productionOrigin:  origins(e.PRODUCTION_FRONTEND_ORIGIN)[0] || '',
    },

    rateLimit: {
        api: {
            windowMs: Number(e.RATE_LIMIT_API_WINDOW_MS) || 15 * 60_000,
            // A full page load makes 6-8 API calls, so 100 locked visitors out after ~15 pages.
            max:      Number(e.RATE_LIMIT_API_MAX)        || 1000,
        },
        auth: {
            windowMs: Number(e.RATE_LIMIT_AUTH_WINDOW_MS) || 15 * 60_000,
            max:      Number(e.RATE_LIMIT_AUTH_MAX)        || 20,
        },
        strict: {
            windowMs: Number(e.RATE_LIMIT_STRICT_WINDOW_MS) || 60 * 60_000,
            max:      Number(e.RATE_LIMIT_STRICT_MAX)        || 10,
        },
        // Forms anyone can send: sign-up, messages, newsletter, password reset
        form: {
            windowMs: Number(e.RATE_LIMIT_FORM_WINDOW_MS) || 60 * 60_000,
            max:      Number(e.RATE_LIMIT_FORM_MAX)        || 30,
        },
        // Emails one address can be sent through those forms, whoever is asking
        inbox: {
            windowMs: Number(e.RATE_LIMIT_INBOX_WINDOW_MS) || 60 * 60_000,
            max:      Number(e.RATE_LIMIT_INBOX_MAX)        || 5,
        },
        search: {
            windowMs: Number(e.RATE_LIMIT_SEARCH_WINDOW_MS) || 60_000,
            max:      Number(e.RATE_LIMIT_SEARCH_MAX)        || 30,
        },
    },

    // Sent through Resend (resend.com → API Keys). No key = emails are skipped and logged.
    email: {
        host:        'smtp.resend.com',
        port:        465,
        secure:      true,
        user:        'resend',
        apiKey:      e.RESEND_API_KEY,
        fromName:    'Plan Your Tours', // fixed: the site's name, not a host setting
        // Must be on the domain verified in Resend
        fromAddress: e.EMAIL_FROM_ADDRESS    || 'noreply@planyourtours.com',
        // Where customer replies go (a real inbox). Blank = replies go to the from address.
        replyTo:     e.EMAIL_REPLY_TO        || '',
        brandColor:  e.EMAIL_BRAND_COLOR     || '#0F172A',
        accentColor: e.EMAIL_ACCENT_COLOR    || '#F97316',
        copyrightYear: e.EMAIL_COPYRIGHT_YEAR || new Date().getFullYear().toString(),
        // Where new inquiries / confirmed bookings are announced (optional)
        adminNotifyAddress: e.ADMIN_NOTIFY_EMAIL || '',
    },

    payments: {
        // Without a payment gateway, bookings confirm at once on a developer's computer. On the live site they
        // wait for the team instead: a missing key must never turn into free, confirmed trips.
        confirmWithoutGateway: !isProd,
    },

    // Razorpay (Dashboard → Account & Settings → API Keys / Webhooks). Blank = no gateway: bookings confirm at once (dev only)
    razorpay: {
        keyId:         e.RAZORPAY_KEY_ID          || '',
        keySecret:     e.RAZORPAY_KEY_SECRET      || '',
        webhookSecret: e.RAZORPAY_WEBHOOK_SECRET  || '',
        // Shown at the top of the Razorpay payment window
        brandName:     'Plan Your Tours',
    },

    // Stripe (Developers → API keys / Webhooks). The publishable key reaches the browser through the API.
    stripe: {
        secretKey:      e.STRIPE_SECRET_KEY                                   || '',
        publishableKey: e.STRIPE_PUBLISHABLE_KEY || e.VITE_STRIPE_PUBLISHABLE_KEY || '',
        webhookSecret:  e.STRIPE_WEBHOOK_SECRET                               || '',
    },

    pagination: {
        defaultLimit:        Number(e.PAGINATION_DEFAULT_LIMIT)         || 10,
        adminDefaultLimit:   Number(e.PAGINATION_ADMIN_DEFAULT_LIMIT)   || 20,
        subscribersLimit:    Number(e.PAGINATION_SUBSCRIBERS_LIMIT)      || 50,
        dashboardRecentLimit:Number(e.DASHBOARD_RECENT_LIMIT)           || 5,
    },

    tours: {
        recommendedFeaturedLimit: Number(e.TOURS_FEATURED_LIMIT)        || 12,
        recommendedFallbackLimit: Number(e.TOURS_FALLBACK_LIMIT)        || 6,
    },

    // Uploaded images: Cloudflare R2 when all five R2 values are set, otherwise the server's own uploads/ folder
    storage: {
        r2AccountId:       e.R2_ACCOUNT_ID         || '',
        r2AccessKeyId:     e.R2_ACCESS_KEY_ID      || '',
        r2SecretAccessKey: e.R2_SECRET_ACCESS_KEY  || '',
        r2Bucket:          e.R2_BUCKET_NAME        || '',
        r2PublicUrl:       (e.R2_PUBLIC_URL        || '').replace(/\/$/, ''),
        // Public address of this API, used for local-disk upload URLs (Render sets RENDER_EXTERNAL_URL)
        publicApiUrl:      (e.PUBLIC_API_URL || e.RENDER_EXTERNAL_URL || '').replace(/\/$/, ''),
        maxUploadMb:       Number(e.MAX_UPLOAD_MB) || 10,
    },

    // How long the landing page's public answers are remembered (0 turns it off). Changes made through
    // the API clear it at once, so this only limits how stale outside changes can get.
    publicCache: {
        ttlMs: e.PUBLIC_CACHE_TTL_MS === undefined ? 5 * 60_000 : Number(e.PUBLIC_CACHE_TTL_MS),
    },

    // Deploy hook of the frontend host (Vercel → Settings → Git → Deploy Hooks). Called after public content
    // changes so prerendered pages and the sitemap stay current. Blank = never called.
    siteRebuild: {
        hookUrl:   e.SITE_REBUILD_HOOK_URL                || '',
        delayMs:   Number(e.SITE_REBUILD_DELAY_MS)        || 120_000,
        maxWaitMs: Number(e.SITE_REBUILD_MAX_WAIT_MS)     || 15 * 60_000,
    },

    mock: {
        userId:      e.MOCK_USER_ID           || 'mock-user-id',
        email:       e.MOCK_USER_EMAIL        || 'test@planyourtours.com',
        displayName: e.MOCK_USER_DISPLAY_NAME || 'Test User',
        googleId:    e.MOCK_GOOGLE_ID         || 'mock-google-id',
    },
};

module.exports = config;
