"""The SQL behind Undo: what each request changed, and how to put it back.

A `state` is a saved row of the calendar as a dict, with the column names of its table.
Its times are texts, exactly as PostgreSQL writes them.
"""

from dataclasses import dataclass
from datetime import datetime

from psycopg.types.json import Jsonb

from app.agent.schemas import ActionKind
from app.db import query


@dataclass(frozen=True)
class Item:
    """Something in the calendar, as it is now."""

    kind: ActionKind
    item_id: str
    state: dict


@dataclass(frozen=True)
class Action:
    """One thing the agent changed."""

    kind: ActionKind
    item_id: str
    before: dict | None  # None when the agent added it
    after: dict


# Everything the agent can change, directly or through the clash rules.
def find_items(user_id: str) -> list[Item]:
    rows = query(
        """SELECT 'event' AS kind, id AS item_id, to_jsonb(events) AS state
             FROM events WHERE creator_id = $1
           UNION ALL
           SELECT 'call', id, jsonb_build_object(
                    'title', 'Call with ' || person_name,
                    'starts_at', starts_at,
                    'ends_at', starts_at + duration_min * interval '1 minute',
                    'new_time_to_confirm', new_time_to_confirm)
             FROM bookings WHERE creator_id = $1 AND status = 'accepted'
           UNION ALL
           SELECT 'availability', user_id, to_jsonb(availability) - 'updated_at'
             FROM availability WHERE user_id = $1""",
        [user_id],
    )
    return [Item(**row) for row in rows]


def save_actions(user_id: str, request_id: str, actions: list[Action]) -> None:
    for action in actions:
        # None must stay None. Jsonb(None) would save a JSON null, and that is not the same as "there was nothing".
        before = Jsonb(action.before) if action.before else None
        query(
            """INSERT INTO agent_actions (creator_id, request_id, kind, item_id, before, after)
               VALUES ($1, $2, $3, $4, $5, $6)""",
            [user_id, request_id, action.kind, action.item_id, before, Jsonb(action.after)],
        )


# What one request changed, in time order.
def find_actions(user_id: str, request_id: str) -> list[Action]:
    rows = query(
        """SELECT kind, item_id, before, after FROM agent_actions
            WHERE creator_id = $1 AND request_id = $2 ORDER BY id""",
        [user_id, request_id],
    )
    return [Action(**row) for row in rows]


# Marks a request as undone and returns its actions, the last one first.
# Pressing Undo twice is safe: the second press waits for the first and then finds nothing.
def take_actions(user_id: str, request_id: str, now: datetime, conn) -> list[Action]:
    rows = query(
        """WITH taken AS (
             UPDATE agent_actions SET undone_at = $3
              WHERE creator_id = $1 AND request_id = $2 AND undone_at IS NULL
              RETURNING id, kind, item_id, before, after
           )
           SELECT kind, item_id, before, after FROM taken ORDER BY id DESC""",
        [user_id, request_id, now],
        conn,
    )
    return [Action(**row) for row in rows]


# The functions below return False when the creator changed the item after the agent did.


def delete_added_event(user_id: str, event_id: str, after: dict, conn) -> bool:
    rows = query(
        "DELETE FROM events WHERE creator_id = $1 AND id = $2 AND edited_at = $3 RETURNING id",
        [user_id, event_id, after["edited_at"]],
        conn,
    )
    return len(rows) > 0


def restore_event(user_id: str, event_id: str, before: dict, after: dict, conn) -> bool:
    # jsonb_populate_record turns the saved JSON back into a row of the table.
    rows = query(
        """UPDATE events
              SET title = old.title, type = old.type, priority = old.priority, starts_at = old.starts_at,
                  ends_at = old.ends_at, moved_from = old.moved_from, time_set_at = old.time_set_at,
                  edited_at = old.edited_at
             FROM jsonb_populate_record(NULL::events, $3) AS old
            WHERE events.creator_id = $1 AND events.id = $2 AND events.edited_at = $4
            RETURNING events.id""",
        [user_id, event_id, Jsonb(before), after["edited_at"]],
        conn,
    )
    return len(rows) > 0


# The agent only moves calls through the clash rules, and then the new time waits to be confirmed.
# Once it is confirmed or the call is cancelled, it stays as it is.
def restore_call(user_id: str, call_id: str, before: dict, conn) -> bool:
    rows = query(
        """UPDATE bookings SET starts_at = $3, new_time_to_confirm = $4
            WHERE creator_id = $1 AND id = $2 AND status = 'accepted' AND new_time_to_confirm
            RETURNING id""",
        [user_id, call_id, before["starts_at"], before["new_time_to_confirm"]],
        conn,
    )
    return len(rows) > 0


def restore_availability(user_id: str, before: dict | None, after: dict, conn) -> bool:
    if before is None:
        rows = query(
            """DELETE FROM availability WHERE user_id = $1 AND to_jsonb(availability) - 'updated_at' = $2
               RETURNING user_id""",
            [user_id, Jsonb(after)],
            conn,
        )
    else:
        rows = query(
            """UPDATE availability
                  SET time_zone = old.time_zone, weekly = old.weekly, unavailable = old.unavailable,
                      break_min = old.break_min, notice_hours = old.notice_hours, book_ahead_days = old.book_ahead_days
                 FROM jsonb_populate_record(NULL::availability, $3) AS old
                WHERE availability.user_id = $1 AND to_jsonb(availability) - 'updated_at' = $2
                RETURNING availability.user_id""",
            [user_id, Jsonb(after), Jsonb(before)],
            conn,
        )
    return len(rows) > 0
