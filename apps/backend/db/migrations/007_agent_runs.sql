-- 007: One row for each request to the AI agent. It counts the daily limit and shows what a request costs.
-- The messages are not saved.
CREATE TYPE agent_run_status AS ENUM (
  'running',
  'finished',
  'stopped',  -- it reached the limit of rounds or time
  'failed'    -- the model never answered, so it doesn't count for the daily limit
);

CREATE TABLE agent_runs (
  id          UUID PRIMARY KEY DEFAULT uuidv7(),   -- agent_actions.request_id has the same id
  creator_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status      agent_run_status NOT NULL DEFAULT 'running',
  rounds      INTEGER,
  tokens      INTEGER,
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);
CREATE INDEX agent_runs_creator_started ON agent_runs (creator_id, started_at);
