-- Cancellation charges depend on the package, so travellers ask and the team decides the refund.
-- A booking keeps when the traveller asked and their reason until the team cancels it.
ALTER TABLE bookings ADD COLUMN cancellation_requested_at TEXT;
ALTER TABLE bookings ADD COLUMN cancellation_reason TEXT;
