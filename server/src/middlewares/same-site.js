const ResponseHandler = require('../utils/response-handler');

const READS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Refuses changes that a browser sends from any website but ours. The sign-in cookie already stays off
 * such requests (SameSite=Lax); this holds even if that setting is ever loosened. Payment gateways call
 * from their servers, which send no Origin.
 */
module.exports = function sameSite(allowedOrigins) {
    return (req, res, next) => {
        const { origin } = req.headers;
        if (READS.has(req.method) || !origin || allowedOrigins.includes(origin)) return next();
        return ResponseHandler.fail(res, 403, 'This request did not come from our website.');
    };
};
