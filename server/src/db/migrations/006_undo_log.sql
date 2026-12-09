-- Copies of rows taken just before an admin delete, so the delete can be undone for a
-- couple of minutes. Each entry holds every row the delete touched, as it was.
CREATE TABLE undo_log (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    label TEXT,
    rows TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
);
