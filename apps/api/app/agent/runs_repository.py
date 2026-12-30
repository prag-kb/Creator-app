"""One row for each request to the agent. It counts the daily limit, and shows what a request costs."""

from typing import Literal

from app.db import query, transaction


def start_run(user_id: str, limit_per_day: int) -> str | None:
    """Starts a request and returns its id, or None when this creator has used all requests of today (India time)."""
    with transaction() as conn:
        # This lock makes two requests at once wait for each other, so both can't take the last place.
        query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [user_id], conn)
        rows = query(
            """INSERT INTO agent_runs (creator_id)
               SELECT $1
                WHERE (SELECT count(*) FROM agent_runs
                        WHERE creator_id = $1 AND status <> 'failed'
                          AND started_at >= date_trunc('day', now(), 'Asia/Kolkata')) < $2
               RETURNING id""",
            [user_id, limit_per_day],
            conn,
        )
    return rows[0]["id"] if rows else None


def finish_run(
    run_id: str, status: Literal["finished", "stopped", "failed"], rounds: int | None = None, tokens: int | None = None
) -> None:
    query(
        "UPDATE agent_runs SET status = $2, rounds = $3, tokens = $4, finished_at = now() WHERE id = $1",
        [run_id, status, rounds, tokens],
    )
