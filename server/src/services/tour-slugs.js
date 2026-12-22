/**
 * Readable tour addresses: "Udaipur & Mount Abu" becomes /tour/udaipur-and-mount-abu.
 * A tour keeps its slug when its title changes later, so links already shared keep working.
 */
const { all } = require('../db');
const logger = require('../utils/logger');

const MAX = 70;

function slugify(title) {
    const words = String(title || '')
        .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/['\u2019]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    let slug = '';
    for (const w of words) {
        if (slug && slug.length + 1 + w.length > MAX) break;
        slug = slug ? `${slug}-${w}` : w;
    }
    return slug.slice(0, MAX) || 'tour';
}

// Slugs handed out moments ago but maybe not written yet (several tours saved in one import)
const recent = new Map();

/** A slug for this title that no other tour uses; a clash gets the end of the tour's id. */
async function uniqueTourSlug(title, id) {
    const base = slugify(title);
    const taken = async (slug) => {
        const claimedBy = recent.get(slug);
        if (claimedBy && claimedBy !== id) return true;
        const rows = await all('SELECT id FROM tours WHERE slug = ? AND id != ?', [slug, String(id || '')]);
        return rows.length > 0;
    };
    let slug = base;
    if (await taken(slug)) slug = `${base}-${String(id || '').slice(-6) || Date.now().toString(36)}`;
    recent.set(slug, id);
    if (recent.size > 500) recent.delete(recent.keys().next().value);
    return slug;
}

/** Gives every tour without a slug one, oldest first. Safe to run on every start. */
async function ensureTourSlugs() {
    const rows = await all("SELECT id, title FROM tours WHERE slug IS NULL OR slug = '' ORDER BY created_at ASC, id ASC");
    if (!rows.length) return 0;
    const TravelDestination = require('../models/TravelDestination');
    for (const row of rows) {
        const slug = await uniqueTourSlug(row.title, row.id);
        await TravelDestination.setWhere({ slug }, 'id = ?', [row.id]);
    }
    logger.info(`Gave ${rows.length} tour(s) a readable address`);
    return rows.length;
}

module.exports = { slugify, uniqueTourSlug, ensureTourSlugs };
