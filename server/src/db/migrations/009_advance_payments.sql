-- Pay an advance online and the rest in cash on the trip (or pay in full, as before).
ALTER TABLE bookings ADD COLUMN payment_plan TEXT DEFAULT 'full';
ALTER TABLE bookings ADD COLUMN advance_percent INTEGER;
ALTER TABLE bookings ADD COLUMN advance_amount REAL;
ALTER TABLE bookings ADD COLUMN balance_amount REAL DEFAULT 0;
ALTER TABLE bookings ADD COLUMN balance_paid_at TEXT;
