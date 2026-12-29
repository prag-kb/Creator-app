-- 002: Bookings (1:1 calls) and Availability.
-- One bookings table: a request and the call it becomes are the same row; buttons change `status`.
-- One availability row per creator: the page is loaded and saved whole, so weekly hours and days off are JSON.

CREATE TYPE booking_status AS ENUM ('pending', 'accepted', 'declined', 'cancelled');
CREATE TYPE call_mode      AS ENUM ('video', 'voice');
CREATE TYPE booker         AS ENUM ('fan', 'brand');

CREATE TABLE bookings (
  id                      UUID PRIMARY KEY DEFAULT uuidv7(),
  creator_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  booker                  booker NOT NULL,
  person_name             TEXT NOT NULL,          -- fans aren't users, so their details live on the booking
  person_handle           TEXT NOT NULL,
  person_avatar_url       TEXT,
  history                 TEXT NOT NULL,          -- "First-time booking"
  fan_since               TEXT NOT NULL,          -- "Fan since Aug 2026"
  mode                    call_mode NOT NULL,
  duration_min            INTEGER NOT NULL,
  price                   INTEGER NOT NULL,       -- rupees
  starts_at               TIMESTAMPTZ NOT NULL,
  requested_at            TIMESTAMPTZ NOT NULL,
  message                 TEXT NOT NULL,
  full_message            TEXT NOT NULL,
  other_requests_for_slot INTEGER NOT NULL DEFAULT 0,
  status                  booking_status NOT NULL DEFAULT 'pending',
  decline_reason          TEXT,
  decline_message         TEXT,
  send_booking_link       BOOLEAN,
  status_changed_at       TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX bookings_creator_status_starts ON bookings (creator_id, status, starts_at);

CREATE TABLE availability (
  user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  time_zone   TEXT NOT NULL,
  weekly      JSONB NOT NULL,   -- { "0": [], "1": [{ "start": "10:00", "end": "13:00" }], … }
  unavailable JSONB NOT NULL,   -- [{ "id", "from", "to", "note" }]
  -- Booking rules: three fixed numbers, so plain columns (only the variable-length lists are JSON).
  break_min       INTEGER NOT NULL,
  notice_hours    INTEGER NOT NULL,
  book_ahead_days INTEGER NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER availability_updated_at BEFORE UPDATE ON availability FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- When this creator's demo bookings were last created (refreshed after 2 hours).
ALTER TABLE users ADD COLUMN bookings_seeded_at TIMESTAMPTZ;
