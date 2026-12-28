import type { PoolClient } from "pg";
import { query } from "../../db/pool.js";

// A saved row of the calendar, with the column names of its table.
export type EventState = { title: string; starts_at: string; ends_at: string; edited_at: string };
export type CallState = { title: string; starts_at: string; ends_at: string; new_time_to_confirm: boolean };

export type Item =
  | { kind: "event"; itemId: string; state: EventState }
  | { kind: "call"; itemId: string; state: CallState }
  | { kind: "availability"; itemId: string; state: object };

export type Action =
  | { kind: "event"; itemId: string; before: EventState | null; after: EventState }
  | { kind: "call"; itemId: string; before: CallState; after: CallState }
  | { kind: "availability"; itemId: string; before: object | null; after: object };

export const AVAILABILITY_TITLE = "Your weekly hours and days off"; // the only item without a title of its own

// Everything the agent can change, directly or through the clash rules.
export async function findItems(userId: string) {
  return query<Item>(
    `SELECT 'event' AS kind, id AS "itemId", to_jsonb(events) AS state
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
       FROM availability WHERE user_id = $1`,
    [userId],
  );
}

export async function saveActions(userId: string, requestId: string, actions: Action[]) {
  for (const { kind, itemId, before, after } of actions) {
    await query(
      "INSERT INTO agent_actions (creator_id, request_id, kind, item_id, before, after) VALUES ($1, $2, $3, $4, $5, $6)",
      [userId, requestId, kind, itemId, before, after],
    );
  }
}

// What one request changed, in time order.
export async function findActions(userId: string, requestId: string) {
  return query<Action>(
    `SELECT kind, item_id AS "itemId", before, after FROM agent_actions
      WHERE creator_id = $1 AND request_id = $2 ORDER BY id`,
    [userId, requestId],
  );
}

// Marks a request as undone and returns its actions, the last one first.
// Pressing Undo twice is safe: the second press waits for the first and then finds nothing.
export async function takeActions(userId: string, requestId: string, now: Date, client: PoolClient) {
  return query<Action>(
    `WITH taken AS (
       UPDATE agent_actions SET undone_at = $3
        WHERE creator_id = $1 AND request_id = $2 AND undone_at IS NULL
        RETURNING id, kind, item_id AS "itemId", before, after
     )
     SELECT * FROM taken ORDER BY id DESC`,
    [userId, requestId, now],
    client,
  );
}

// The functions below return false when the creator changed the item after the agent did.

export async function deleteAddedEvent(userId: string, id: string, after: EventState, client: PoolClient) {
  const rows = await query(
    "DELETE FROM events WHERE creator_id = $1 AND id = $2 AND edited_at = $3 RETURNING id",
    [userId, id, after.edited_at],
    client,
  );
  return rows.length > 0;
}

export async function restoreEvent(userId: string, id: string, before: EventState, after: EventState, client: PoolClient) {
  const rows = await query(
    `UPDATE events
        SET title = old.title, type = old.type, priority = old.priority, starts_at = old.starts_at, ends_at = old.ends_at,
            moved_from = old.moved_from, time_set_at = old.time_set_at, edited_at = old.edited_at
       FROM jsonb_populate_record(NULL::events, $3) AS old
      WHERE events.creator_id = $1 AND events.id = $2 AND events.edited_at = $4
      RETURNING events.id`,
    [userId, id, before, after.edited_at],
    client,
  );
  return rows.length > 0;
}

// The agent only moves calls through the clash rules, and then the new time waits to be confirmed.
// Once it is confirmed or the call is cancelled, it stays as it is.
export async function restoreCall(userId: string, id: string, before: CallState, client: PoolClient) {
  const rows = await query(
    `UPDATE bookings SET starts_at = $3, new_time_to_confirm = $4
      WHERE creator_id = $1 AND id = $2 AND status = 'accepted' AND new_time_to_confirm
      RETURNING id`,
    [userId, id, before.starts_at, before.new_time_to_confirm],
    client,
  );
  return rows.length > 0;
}

export async function restoreAvailability(userId: string, before: object | null, after: object, client: PoolClient) {
  const rows = before
    ? await query(
        `UPDATE availability
            SET time_zone = old.time_zone, weekly = old.weekly, unavailable = old.unavailable,
                break_min = old.break_min, notice_hours = old.notice_hours, book_ahead_days = old.book_ahead_days
           FROM jsonb_populate_record(NULL::availability, $3) AS old
          WHERE availability.user_id = $1 AND to_jsonb(availability) - 'updated_at' = $2
          RETURNING availability.user_id`,
        [userId, after, before],
        client,
      )
    : await query(
        "DELETE FROM availability WHERE user_id = $1 AND to_jsonb(availability) - 'updated_at' = $2 RETURNING user_id",
        [userId, after],
        client,
      );
  return rows.length > 0;
}
