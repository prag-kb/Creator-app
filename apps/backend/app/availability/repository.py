from psycopg.types.json import Jsonb

from app.availability.schemas import Availability
from app.db import query


def find_availability(user_id: str) -> Availability | None:
    rows = query(
        """SELECT time_zone, weekly, unavailable,
                  json_build_object(
                    'breakMin', break_min,
                    'noticeHours', notice_hours,
                    'bookAheadDays', book_ahead_days
                  ) AS rules
             FROM availability
            WHERE user_id = $1""",
        [user_id],
    )
    return Availability.model_validate(rows[0]) if rows else None


# Adds the row the first time, and replaces it after that.
def save_availability(user_id: str, availability: Availability) -> None:
    # by_alias writes "from", as the old API did. The day numbers become the text keys "0" to "6".
    saved = availability.model_dump(by_alias=True)
    rules = availability.rules
    query(
        """INSERT INTO availability
             (user_id, time_zone, weekly, unavailable, break_min, notice_hours, book_ahead_days)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (user_id) DO UPDATE
             SET time_zone = EXCLUDED.time_zone,
                 weekly = EXCLUDED.weekly,
                 unavailable = EXCLUDED.unavailable,
                 break_min = EXCLUDED.break_min,
                 notice_hours = EXCLUDED.notice_hours,
                 book_ahead_days = EXCLUDED.book_ahead_days""",
        [
            user_id,
            availability.time_zone,
            Jsonb(saved["weekly"]),
            Jsonb(saved["unavailable"]),
            rules.break_min,
            rules.notice_hours,
            rules.book_ahead_days,
        ],
    )
