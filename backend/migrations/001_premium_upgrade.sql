-- LeaseYourCar - additive upgrade migration
-- Safe: no DROP TABLE, no column renames, no data loss.
-- Every statement is idempotent so it can be re-run safely.

BEGIN;

-- ---------------------------------------------------------------------------
-- CARS: rich listing details (all nullable so existing rows stay valid)
-- ---------------------------------------------------------------------------
ALTER TABLE cars ADD COLUMN IF NOT EXISTS brand          VARCHAR(80);
ALTER TABLE cars ADD COLUMN IF NOT EXISTS category       VARCHAR(50);
ALTER TABLE cars ADD COLUMN IF NOT EXISTS description    TEXT;
ALTER TABLE cars ADD COLUMN IF NOT EXISTS fuel_type      VARCHAR(30);
ALTER TABLE cars ADD COLUMN IF NOT EXISTS transmission   VARCHAR(30);
ALTER TABLE cars ADD COLUMN IF NOT EXISTS seats          INTEGER;
ALTER TABLE cars ADD COLUMN IF NOT EXISTS is_active      BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE cars ADD COLUMN IF NOT EXISTS images         JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Guard: only add the seats check once.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'cars_seats_range'
  ) THEN
    ALTER TABLE cars ADD CONSTRAINT cars_seats_range CHECK (seats IS NULL OR (seats > 0 AND seats <= 60));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_cars_active       ON cars(is_active);
CREATE INDEX IF NOT EXISTS idx_cars_category     ON cars(category);
CREATE INDEX IF NOT EXISTS idx_cars_fuel         ON cars(fuel_type);
CREATE INDEX IF NOT EXISTS idx_cars_transmission ON cars(transmission);

-- ---------------------------------------------------------------------------
-- NOTIFICATIONS: allow any recipient (customers too) + typed notifications
-- Legacy owner_id column is preserved; user_id is the new canonical recipient.
-- ---------------------------------------------------------------------------
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS user_id INT REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS type    VARCHAR(50) NOT NULL DEFAULT 'general';
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link    VARCHAR(255);

-- Existing rows were all owner notifications.
UPDATE notifications SET user_id = owner_id WHERE user_id IS NULL;

-- General notifications are not tied to a booking, and customers have no owner_id.
ALTER TABLE notifications ALTER COLUMN owner_id   DROP NOT NULL;
ALTER TABLE notifications ALTER COLUMN booking_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);

-- ---------------------------------------------------------------------------
-- MESSAGES: read receipts
-- ---------------------------------------------------------------------------
ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_messages_booking_created ON messages(booking_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_receiver_read   ON messages(receiver_id, is_read);

-- ---------------------------------------------------------------------------
-- BOOKINGS: fast overlap lookups
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_bookings_car_dates ON bookings(car_id, start_date, end_date);

-- ---------------------------------------------------------------------------
-- SAVED CARS (wishlist) - new table, does not duplicate anything
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS saved_cars (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  car_id     INT NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, car_id)
);

CREATE INDEX IF NOT EXISTS idx_saved_cars_user ON saved_cars(user_id);

-- ---------------------------------------------------------------------------
-- Normalise existing booking status values (defensive, no-op if clean)
-- ---------------------------------------------------------------------------
UPDATE bookings SET status = 'pending' WHERE status IS NULL;

COMMIT;
