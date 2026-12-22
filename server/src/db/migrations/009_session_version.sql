-- Goes up whenever a password changes; sign-ins made before that stop working.
ALTER TABLE users ADD COLUMN session_version INTEGER DEFAULT 0;
-- Reset and confirmation links are now stored as fingerprints only, so older plain ones are dropped
-- (people can ask for a new link).
UPDATE users SET reset_password_token = NULL, reset_password_expiry = NULL, email_verification_token = NULL, email_verification_token_expiry = NULL;
-- Copies of deleted records whose undo time is over
DELETE FROM undo_log;
