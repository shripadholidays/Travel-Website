require('dotenv').config();
const config = require('./src/config');
const db = require('./src/db');
const { migrate } = require('./src/db/migrate');
const logger = require('./src/utils/logger');
const app = require('./src/app');
const { flushRebuild } = require('./src/services/site-rebuild');

const { port: PORT } = config.app;

// --- Start server ---
// Listen straight away so the host sees a running server even if the database is slow to answer.
// The database is then checked and migrated in the background, retrying instead of quitting:
// quitting on one slow answer would leave the host restarting a server that never comes up.
const { ensureTourSlugs } = require('./src/services/tour-slugs');

const server = app.listen(PORT, () => {
    logger.info(`Server running on http://localhost:${PORT}`);
});
(async function prepareDatabase(attempt = 1) {
    try {
        db.connect();
        await db.ping(10_000);
        await migrate();
        // Copies kept for "Undo" are only needed for two minutes
        const purge = () => db.run('DELETE FROM undo_log WHERE expires_at < ?', [new Date().toISOString()]).catch(() => {});
        purge();
        setInterval(purge, 60 * 60_000).unref();
        // Older tours get their readable address (/tour/<slug>); never blocks start-up
        await ensureTourSlugs().catch((err) => logger.error('Tour addresses not filled', { error: err.message }));
        logger.info(`Database ready (${config.db.url.startsWith('file:') ? config.db.url : 'Turso'})`);
    } catch (err) {
        const wait = Math.min(30_000, 2_000 * attempt);
        logger.error('Database not ready, trying again', { attempt, retryInMs: wait, error: err.message });
        setTimeout(() => prepareDatabase(attempt + 1), wait);
    }
})();

const gracefulShutdown = (signal) => {
    logger.info(`${signal} received. Starting graceful shutdown...`);
    const finish = () => flushRebuild().finally(() => db.close()).finally(() => {
        logger.info('Database connection closed');
        process.exit(0);
    });
    server.close(() => {
        logger.info('HTTP server closed');
        finish();
    });
    setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
    }, config.app.gracefulShutdownMs);
};
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
