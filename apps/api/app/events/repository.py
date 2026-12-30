"""The SQL behind EventsService. Its functions are the ones that EventsRepository asks for."""

from datetime import datetime

from app.availability import repository as availability_repository
from app.db import query
from app.events.clash import CalendarItem, Slot
from app.events.schemas import CalendarEvent, EventInput

# The service asks its storage for the availability too, so it is passed on here.
find_availability = availability_repository.find_availability


# Events that are not over yet. The earliest is first.
def find_events(user_id: str, now: datetime) -> list[CalendarEvent]:
    rows = query(
        """SELECT id, title, type, priority, starts_at, ends_at, moved_from
             FROM events
            WHERE creator_id = $1 AND ends_at > $2
            ORDER BY starts_at, id""",
        [user_id, now],
    )
    return [CalendarEvent(**row) for row in rows]


# Events and accepted calls in one list, because they can clash with each other.
def find_calendar(user_id: str, now: datetime) -> list[CalendarItem]:
    rows = query(
        """SELECT id, 'event' AS kind, title, starts_at, ends_at, priority, time_set_at
             FROM events
            WHERE creator_id = $1 AND ends_at > $2
           UNION ALL
           SELECT id, 'call', 'Call with ' || person_name, starts_at, starts_at + duration_min * interval '1 minute',
                  priority, COALESCE(status_changed_at, requested_at)
             FROM bookings
            WHERE creator_id = $1 AND status = 'accepted' AND starts_at + duration_min * interval '1 minute' > $2""",
        [user_id, now],
    )
    return [CalendarItem(**row) for row in rows]


def add_event(user_id: str, event: EventInput, now: datetime) -> None:
    query(
        """INSERT INTO events (creator_id, title, type, priority, starts_at, ends_at, time_set_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)""",
        [user_id, event.title, event.type, event.priority, event.starts_at, event.ends_at, now],
    )


def update_event(user_id: str, event_id: str, event: EventInput, now: datetime) -> bool:
    # Changing only the title or priority doesn't make the event "newer".
    rows = query(
        """UPDATE events
              SET title = $3, type = $4, priority = $5, starts_at = $6, ends_at = $7, moved_from = NULL, edited_at = $8,
                  time_set_at = CASE WHEN starts_at = $6 AND ends_at = $7 THEN time_set_at ELSE $8 END
            WHERE creator_id = $1 AND id = $2
            RETURNING id""",
        [user_id, event_id, event.title, event.type, event.priority, event.starts_at, event.ends_at, now],
    )
    return len(rows) > 0


def delete_event(user_id: str, event_id: str) -> bool:
    rows = query("DELETE FROM events WHERE creator_id = $1 AND id = $2 RETURNING id", [user_id, event_id])
    return len(rows) > 0


# Only moves it when it still has the old time, in case the creator changed it meanwhile.
def move_item(user_id: str, item: CalendarItem, slot: Slot, now: datetime) -> None:
    if item.kind == "event":
        query(
            """UPDATE events SET starts_at = $4, ends_at = $5, moved_from = $3, time_set_at = $6
                WHERE creator_id = $1 AND id = $2 AND starts_at = $3""",
            [user_id, item.id, item.starts_at, slot.starts_at, slot.ends_at, now],
        )
    else:
        query(
            """UPDATE bookings SET starts_at = $4, new_time_to_confirm = true
                WHERE creator_id = $1 AND id = $2 AND starts_at = $3 AND status = 'accepted'""",
            [user_id, item.id, item.starts_at, slot.starts_at],
        )
