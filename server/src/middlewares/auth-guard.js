const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ResponseHandler = require('../utils/response-handler');
const logger = require('../utils/logger');
const config = require('../config');
const { roleOf } = require('../config/permissions');

const client = new OAuth2Client(config.google.clientId);
const JWT_SECRET = config.auth.jwtSecret;
const SUSPENDED = 'This account has been suspended. Contact support if you think this is a mistake.';

module.exports = async function isLoggedIn(req, res, next) {
    const token = req.cookies?.[config.auth.cookieName];
    if (!token) return ResponseHandler.fail(res, 401, 'Unauthorized: No token provided');

    // 1) Try our own JWT (manual email/password sessions)
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded?.email) {
            const user = await User.findByEmail(decoded.email);
            if (!user) return ResponseHandler.fail(res, 401, 'Unauthorized: User not found');
            if (user.isSuspended) return ResponseHandler.fail(res, 403, SUSPENDED);
            // Only the owner's password session keeps a staff role
            user.role = decoded.provider === 'local' ? roleOf(user) : 'user';
            req.user = user;
            return next();
        }
    } catch {
        // Not our JWT — fall through to Google verification.
    }

    // 2) Fall back to Google ID token verification
    try {
        const ticket = await client.verifyIdToken({
            idToken: token,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        const email = payload?.email;
        if (!email) return ResponseHandler.fail(res, 401, 'Unauthorized: Token missing email');

        const user = await User.findByEmail(email);
        if (!user) return ResponseHandler.fail(res, 401, 'Unauthorized: User not found');
        if (user.isSuspended) return ResponseHandler.fail(res, 403, SUSPENDED);

        // Google sign-in is for travellers only: the admin area needs the email + password login,
        // even for the owner's own address
        user.role = 'user';
        req.user = user;
        return next();
    } catch (err) {
        logger.error(`[Worker ${process.pid}] Token verification failed`, { error: err.message });
        return ResponseHandler.fail(res, 401, 'Unauthorized: Invalid token');
    }
};
