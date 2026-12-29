-- 004: Remembers the time an event had before the app moved it, so the creator can see the change.
-- It is empty again once the creator edits the event.
ALTER TABLE events ADD COLUMN moved_from TIMESTAMPTZ;
