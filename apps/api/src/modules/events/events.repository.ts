import type { CalendarEvent, EventType, Priority } from "@creatorapp/shared";
import { query } from "../../db/pool.js";
import { findAvailability } from "../availability/availability.repository.js";
import type { CalendarItem } from "./clash.js";
import type { EventsRepository } from "./events.service.js";

type EventRow = {
  id: string;
  title: string;
  type: EventType;
  priority: Priority;
  startsAt: Date;
  endsAt: Date;
  movedFrom: Date | null;
};

function toCalendarEvent(row: EventRow): CalendarEvent {
  return {
    ...row,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    movedFrom: row.movedFrom && row.movedFrom.toISOString(),
  };
}

export const eventsRepository: EventsRepository = {
  findAvailability,

  // Events that are not over yet. The earliest is first.
  async findEvents(userId, now) {
    const rows = await query<EventRow>(
      `SELECT id, title, type, priority, starts_at AS "startsAt", ends_at AS "endsAt", moved_from AS "movedFrom"
         FROM events
        WHERE creator_id = $1 AND ends_at > $2
        ORDER BY starts_at, id`,
      [userId, now],
    );
    return rows.map(toCalendarEvent);
  },

  // Events and accepted calls in one list, because they can clash with each other.
  async findCalendar(userId, now) {
    return query<CalendarItem>(
      `SELECT id, 'event' AS kind, title, starts_at AS "startsAt", ends_at AS "endsAt",
              priority, time_set_at AS "timeSetAt"
         FROM events
        WHERE creator_id = $1 AND ends_at > $2
       UNION ALL
       SELECT id, 'call', 'Call with ' || person_name, starts_at, starts_at + duration_min * interval '1 minute',
              priority, COALESCE(status_changed_at, requested_at)
         FROM bookings
        WHERE creator_id = $1 AND status = 'accepted' AND starts_at + duration_min * interval '1 minute' > $2`,
      [userId, now],
    );
  },

  async addEvent(userId, event, now) {
    await query(
      `INSERT INTO events (creator_id, title, type, priority, starts_at, ends_at, time_set_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [userId, event.title, event.type, event.priority, event.startsAt, event.endsAt, now],
    );
  },

  async updateEvent(userId, id, event, now) {
    // Changing only the title or priority doesn't make the event "newer".
    const rows = await query(
      `UPDATE events
          SET title = $3, type = $4, priority = $5, starts_at = $6, ends_at = $7, moved_from = NULL, edited_at = $8,
              time_set_at = CASE WHEN starts_at = $6 AND ends_at = $7 THEN time_set_at ELSE $8 END
        WHERE creator_id = $1 AND id = $2
        RETURNING id`,
      [userId, id, event.title, event.type, event.priority, event.startsAt, event.endsAt, now],
    );
    return rows.length > 0;
  },

  async deleteEvent(userId, id) {
    const rows = await query("DELETE FROM events WHERE creator_id = $1 AND id = $2 RETURNING id", [userId, id]);
    return rows.length > 0;
  },

  // Only moves it when it still has the old time, in case the creator changed it meanwhile.
  async moveItem(userId, item, slot, now) {
    if (item.kind === "event") {
      await query(
        `UPDATE events SET starts_at = $4, ends_at = $5, moved_from = $3, time_set_at = $6
          WHERE creator_id = $1 AND id = $2 AND starts_at = $3`,
        [userId, item.id, item.startsAt, slot.startsAt, slot.endsAt, now],
      );
    } else {
      await query(
        `UPDATE bookings SET starts_at = $4, new_time_to_confirm = true
          WHERE creator_id = $1 AND id = $2 AND starts_at = $3 AND status = 'accepted'`,
        [userId, item.id, item.startsAt, slot.startsAt],
      );
    }
  },
};
