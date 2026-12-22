// Links that act as keys (password reset, email confirmation, undo) and Google's sign-in codes
const SECRET_PATHS = /(\/(?:reset-password|verify-email|undo)\/)[^/?#]+/gi;
const SECRET_PARAMS = /([?&](?:code|state|token|credential|password)=)[^&#]*/gi;

/** A request address that is safe to write to the logs. */
const redactUrl = (url) => String(url || '').replace(SECRET_PATHS, '$1[hidden]').replace(SECRET_PARAMS, '$1[hidden]');

/** "asha@example.com" as "a***@example.com": enough to spot a pattern, not to identify someone. */
const maskEmail = (email) => String(email || '').slice(0, 254).replace(/[\r\n]/g, '').replace(/^(.)[^@]*/, '$1***');

module.exports = { redactUrl, maskEmail };
