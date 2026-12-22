const ResponseHandler = require('../utils/response-handler');
const logger = require('../utils/logger');
const { redactUrl } = require('../utils/redact');

/**
 * Answers any request that is still unanswered after `ms` with a 503, so no request
 * can hang forever (a stuck database call, a slow outside service…). Uploads get longer.
 */
module.exports = function requestTimeout(ms = 25_000, { slowPaths = [], slowMs = 120_000 } = {}) {
    return (req, res, next) => {
        const limit = slowPaths.some((p) => req.originalUrl.startsWith(p)) ? slowMs : ms;
        const timer = setTimeout(() => {
            if (res.headersSent) return;
            logger.warn('Request took too long', { method: req.method, url: redactUrl(req.originalUrl), ms: limit });
            ResponseHandler.fail(res, 503, 'This is taking too long. Please try again in a moment.');
        }, limit);
        const clear = () => clearTimeout(timer);
        res.on('finish', clear);
        res.on('close', clear);
        next();
    };
};
