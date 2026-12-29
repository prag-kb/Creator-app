-- 003: Events the creator adds: shoots, appointments and blocked time.
-- An event and a booked call can clash, so both have a priority.

CREATE TYPE event_type AS ENUM ('shoot', 'appointment', 'blocked');
-- PostgreSQL compares these in the order written here, so 'high' > 'normal' > 'low'.
CREATE TYPE priority   AS ENUM ('low', 'normal', 'high');

CREATE TABLE events (
  id          UUID PRIMARY KEY DEFAULT uuidv7(),
  creator_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  type        event_type NOT NULL,
  priority    priority NOT NULL DEFAULT 'normal',
  starts_at   TIMESTAMPTZ NOT NULL,
  ends_at     TIMESTAMPTZ NOT NULL,
  -- When the event got its current time. Between equal priorities, the older one keeps its slot,
  -- and the 30 minutes to answer a clash are counted from here.
  time_set_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT events_end_after_start CHECK (ends_at > starts_at)
);
CREATE INDEX events_creator_starts ON events (creator_id, starts_at);

ALTER TABLE bookings
  ADD COLUMN priority            priority NOT NULL DEFAULT 'normal',
  -- True after the app moves a call: the other person still has to agree to the new time.
  ADD COLUMN new_time_to_confirm BOOLEAN NOT NULL DEFAULT false;
