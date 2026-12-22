-- Readable tour addresses (/tour/udaipur-mount-abu) instead of the database id.
-- Filled for existing tours when the server starts (services/tour-slugs.js); new tours get one on save.
ALTER TABLE tours ADD COLUMN slug TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_tours_slug ON tours(slug);
