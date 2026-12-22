const { isIP } = require('net');
const config = require('../config');

/**
 * The visitor's own address. On Render every request arrives through Cloudflare and Render's shared
 * proxies, so req.ip is a proxy that many visitors share. Cloudflare sets CF-Connecting-IP itself
 * (replacing anything the visitor sent), so it is only believed when the host is known to sit behind it.
 */
function clientIp(req, behindCloudflare = config.app.behindCloudflare) {
    const ip = behindCloudflare ? String(req.headers['cf-connecting-ip'] || '') : '';
    return isIP(ip) ? ip : req.ip;
}

module.exports = { clientIp };
