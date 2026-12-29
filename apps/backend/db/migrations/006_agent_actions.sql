-- 006: Undo for the AI agent.

-- When someone last edited the event. The app's own clash moves don't change it,
-- so Undo can tell an edit by the creator from a move by the app.
ALTER TABLE events ADD COLUMN edited_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- One row for each thing the agent changed, with how it was before and after.
CREATE TABLE agent_actions (
  id          UUID PRIMARY KEY DEFAULT uuidv7(),   -- in time order, and Undo goes from the last to the first
  creator_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id  UUID NOT NULL,                       -- one message to the agent, so one Undo
  kind        TEXT NOT NULL CHECK (kind IN ('event', 'call', 'availability')),
  item_id     UUID NOT NULL,
  before      JSONB,                               -- NULL when the agent added it
  after       JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  undone_at   TIMESTAMPTZ
);
CREATE INDEX agent_actions_request ON agent_actions (creator_id, request_id);
