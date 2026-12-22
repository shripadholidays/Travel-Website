const rateLimit = require('express-rate-limit');
const config = require('../config');
const { clientIp } = require('../utils/client-ip');

// One count per visitor (an IPv6 home network counts as one)
const keyGenerator = (req) => rateLimit.ipKeyGenerator(clientIp(req));

const apiLimiter = rateLimit({
    keyGenerator,
    windowMs: config.rateLimit.api.windowMs,
    max: config.rateLimit.api.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: 'fail', message: 'Too many requests, please try again later.' }
});

const authLimiter = rateLimit({
    keyGenerator,
    windowMs: config.rateLimit.auth.windowMs,
    max: config.rateLimit.auth.max,
    // Only failed attempts count, so brute-forcing is blocked but real sign-ins never are.
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: 'fail', message: 'Too many authentication attempts, please try again later.' }
});

const strictLimiter = rateLimit({
    keyGenerator,
    windowMs: config.rateLimit.strict.windowMs,
    max: config.rateLimit.strict.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: 'fail', message: 'Rate limit exceeded. Please try again later.' }
});

const searchLimiter = rateLimit({
    keyGenerator,
    windowMs: config.rateLimit.search.windowMs,
    max: config.rateLimit.search.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: 'fail', message: 'Too many searches, please slow down.' }
});

const formLimiter = rateLimit({
    keyGenerator,
    windowMs: config.rateLimit.form.windowMs,
    max: config.rateLimit.form.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: 'fail', message: 'Too many requests. Please try again in an hour.' }
});

// Counts by the address the email would go to, so nobody can use our forms to flood someone's inbox
const inboxLimiter = rateLimit({
    windowMs: config.rateLimit.inbox.windowMs,
    max: config.rateLimit.inbox.max,
    keyGenerator: (req) => `inbox:${String(req.user?.email || req.body?.email).toLowerCase().trim().slice(0, 254)}`,
    // A form that was turned down sent no email
    skipFailedRequests: true,
    skip: (req) => !(req.user?.email || req.body?.email),
    standardHeaders: false,
    legacyHeaders: false,
    message: { status: 'fail', message: 'We have already sent several emails to this address. Please try again in an hour.' }
});

module.exports = { apiLimiter, authLimiter, strictLimiter, searchLimiter, formLimiter, inboxLimiter };
