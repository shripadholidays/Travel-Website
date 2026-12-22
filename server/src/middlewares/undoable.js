const crypto = require('crypto');
const { all, run, batch } = require('../db');
const logger = require('../utils/logger');

// How long a delete can be undone
const UNDO_WINDOW_MS = 2 * 60 * 1000;
// Tables an undo may write back to (never anything else, whatever is stored)
const TABLES = new Set(['tours', 'collections', 'destinations', 'coupons', 'reviews', 'newsletter_subscribers', 'users', 'blog_posts']);

/**
 * Makes a delete route undoable. `pick(req)` lists the rows the delete may touch as
 * [{ table, where, args }]; they are copied before the handler runs. When the handler
 * succeeds, the copy is kept for UNDO_WINDOW_MS and the response gets
 * data.undo = { token, expiresAt }. Nothing is kept when the delete fails.
 */
function undoable(pick) {
    return async (req, res, next) => {
        let snapshot = [];
        try {
            for (const { table, where, args } of pick(req) || []) {
                if (!TABLES.has(table)) continue;
                const rows = await all(`SELECT * FROM ${table} WHERE ${where}`, args);
                if (rows.length) snapshot.push({ table, rows });
            }
        } catch (err) {
            logger.error('Undo snapshot failed', { error: err.message });
            snapshot = [];
        }

        const json = res.json.bind(res);
        res.json = (body) => {
            if (res.statusCode >= 300 || !snapshot.length || !req.user) return json(body);
            const token = crypto.randomBytes(18).toString('base64url');
            const now = Date.now();
            const expiresAt = new Date(now + UNDO_WINDOW_MS).toISOString();
            const label = body?.message || 'Deleted';
            batch([
                { sql: 'DELETE FROM undo_log WHERE expires_at < ?', args: [new Date(now).toISOString()] },
                { sql: 'INSERT INTO undo_log (token, user_id, label, rows, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
                    args: [token, String(req.user._id), label, JSON.stringify(snapshot), new Date(now).toISOString(), expiresAt] },
            ])
                .then(() => {
                    const data = body?.data && typeof body.data === 'object' ? body.data : {};
                    json({ ...body, data: { ...data, undo: { token, expiresAt } } });
                })
                .catch((err) => {
                    logger.error('Saving undo copy failed', { error: err.message });
                    json(body);
                });
            return res;
        };
        next();
    };
}

/** Puts back every row the delete touched. Returns the label, or null when it can no longer be undone. */
async function restore(token, userId) {
    const [entry] = await all('SELECT * FROM undo_log WHERE token = ? AND user_id = ?', [String(token), String(userId)]);
    if (!entry || entry.expires_at < new Date().toISOString()) return null;

    const statements = [];
    const tours = new Set();
    for (const { table, rows } of JSON.parse(entry.rows)) {
        if (!TABLES.has(table)) continue;
        for (const row of rows) {
            const cols = Object.keys(row).filter((c) => /^[a-z_][a-z0-9_]*$/i.test(c));
            // Only the same row may be overwritten. If its web address or email now belongs to a newer
            // record, this fails instead of deleting that record.
            statements.push({
                sql: `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
                      ON CONFLICT(id) DO UPDATE SET ${cols.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ')}`,
                args: cols.map((c) => row[c]),
            });
            if (table === 'reviews' && row.tour_id) tours.add(row.tour_id);
        }
    }
    statements.push({ sql: 'DELETE FROM undo_log WHERE token = ?', args: [entry.token] });
    await batch(statements);

    // A restored review counts towards its tour's rating again
    if (tours.size) {
        const { recomputeTourRating } = require('../services/rating-service');
        for (const id of tours) await recomputeTourRating(id);
    }
    return entry.label;
}

module.exports = { undoable, restore, UNDO_WINDOW_MS };
