const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ResponseHandler = require('../utils/response-handler');
const config = require('../config');
const { roleOf } = require('../config/permissions');

const JWT_SECRET = config.auth.jwtSecret;
const SUSPENDED = 'This account has been suspended. Contact support if you think this is a mistake.';

module.exports = async function isLoggedIn(req, res, next) {
    const token = req.cookies?.[config.auth.cookieName];
    if (!token) return ResponseHandler.fail(res, 401, 'Unauthorized: No token provided');

    let session;
    try {
        session = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
        return ResponseHandler.fail(res, 401, 'Unauthorized: Invalid token');
    }
    if (!session?.email) return ResponseHandler.fail(res, 401, 'Unauthorized: Invalid token');

    let user;
    try {
        user = await User.findByEmail(session.email);
    } catch (err) {
        return next(err);
    }
    // The same person, and no password change since this sign-in
    const current = user && (!session.sub || session.sub === user._id) && (session.sv || 0) === (user.sessionVersion || 0);
    if (!current) return ResponseHandler.fail(res, 401, 'Unauthorized: Please sign in again');
    if (user.isSuspended) return ResponseHandler.fail(res, 403, SUSPENDED);

    // Only the owner's password session keeps a staff role: Google sign-in is for travellers,
    // even with the owner's own address
    user.role = session.provider === 'local' ? roleOf(user) : 'user';
    req.user = user;
    // Answers for a signed-in person are theirs alone: never kept by browsers or proxies
    req.res?.set('Cache-Control', 'no-store');
    return next();
};
