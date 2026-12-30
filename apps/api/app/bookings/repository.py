from dataclasses import dataclass
from datetime import datetime

from app.bookings.schemas import Booker, BookingStatus, CallMode, DeclineInput
from app.db import query, transaction
from app.events.schemas import Priority


@dataclass(frozen=True)
class NewBooking:
    booker: Booker
    person_name: str
    person_handle: str
    person_avatar_url: str | None
    history: str
    fan_since: str
    mode: CallMode
    duration_min: int
    price: int
    starts_at: datetime
    requested_at: datetime
    message: str
    full_message: str
    other_requests_for_slot: int
    status: BookingStatus


@dataclass(frozen=True)
class Booking(NewBooking):
    """A saved booking: everything above, and what the database added."""

    id: str
    status_changed_at: datetime | None
    priority: Priority
    new_time_to_confirm: bool


BOOKING_COLUMNS = """
    id, booker, person_name, person_handle, person_avatar_url, history, fan_since, mode, duration_min, price,
    starts_at, requested_at, message, full_message, other_requests_for_slot, status, status_changed_at,
    priority, new_time_to_confirm"""


# Requests waiting for an answer, and accepted calls. The earliest is first.
def find_open_bookings(creator_id: str) -> list[Booking]:
    rows = query(
        f"""SELECT {BOOKING_COLUMNS} FROM bookings
             WHERE creator_id = $1 AND status IN ('pending', 'accepted')
             ORDER BY starts_at""",
        [creator_id],
    )
    return [Booking(**row) for row in rows]


def find_booking(creator_id: str, booking_id: str) -> Booking | None:
    rows = query(f"SELECT {BOOKING_COLUMNS} FROM bookings WHERE creator_id = $1 AND id = $2", [creator_id, booking_id])
    return Booking(**rows[0]) if rows else None


def change_status(
    creator_id: str,
    booking_id: str,
    from_status: BookingStatus,
    to_status: BookingStatus,
    now: datetime,
    answer: DeclineInput | None = None,
) -> bool:
    """Returns False when the booking no longer has the "from" status."""
    # Only a decline has an answer. Every other change empties these three columns.
    reason = answer.reason if answer else None
    message = answer.message if answer else None
    send_booking_link = answer.send_booking_link if answer else None
    rows = query(
        """UPDATE bookings
              SET status = $4, status_changed_at = $5,
                  decline_reason = $6, decline_message = $7, send_booking_link = $8
            WHERE creator_id = $1 AND id = $2 AND status = $3
            RETURNING id""",
        [creator_id, booking_id, from_status, to_status, now, reason, message, send_booking_link],
    )
    return len(rows) > 0


def confirm_new_time(creator_id: str, booking_id: str) -> bool:
    """Returns False when this creator has no such call."""
    rows = query(
        """UPDATE bookings SET new_time_to_confirm = false
            WHERE creator_id = $1 AND id = $2 AND status = 'accepted'
            RETURNING id""",
        [creator_id, booking_id],
    )
    return len(rows) > 0


def cancel_upcoming_bookings(creator_id: str, now: datetime) -> None:
    query(
        """UPDATE bookings SET status = 'cancelled', status_changed_at = $2
            WHERE creator_id = $1 AND status = 'accepted'
              AND starts_at + duration_min * interval '1 minute' > $2""",
        [creator_id, now],
    )


# Adds the demo bookings the first time only. After that, the account keeps its own changes.
def add_demo_bookings_once(creator_id: str, now: datetime, demo_bookings: list[NewBooking]) -> None:
    with transaction() as conn:
        # Only one request can win this update, so two page loads at once don't add the demo twice.
        is_first_time = query(
            "UPDATE users SET bookings_seeded_at = $2 WHERE id = $1 AND bookings_seeded_at IS NULL RETURNING id",
            [creator_id, now],
            conn,
        )
        if is_first_time:
            insert_bookings(creator_id, demo_bookings, conn)


# Deletes this creator's bookings and events, and adds fresh demo bookings.
def reset_demo_bookings(creator_id: str, now: datetime, demo_bookings: list[NewBooking]) -> None:
    with transaction() as conn:
        # This update makes a second reset wait for the first, so the demo isn't added twice.
        query("UPDATE users SET bookings_seeded_at = $2 WHERE id = $1", [creator_id, now], conn)
        query("DELETE FROM bookings WHERE creator_id = $1", [creator_id], conn)
        query("DELETE FROM events WHERE creator_id = $1", [creator_id], conn)
        insert_bookings(creator_id, demo_bookings, conn)


def insert_bookings(creator_id: str, bookings: list[NewBooking], conn) -> None:
    for booking in bookings:
        query(
            """INSERT INTO bookings (creator_id, booker, person_name, person_handle, person_avatar_url, history,
                                     fan_since, mode, duration_min, price, starts_at, requested_at, message,
                                     full_message, other_requests_for_slot, status)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)""",
            [
                creator_id,
                booking.booker,
                booking.person_name,
                booking.person_handle,
                booking.person_avatar_url,
                booking.history,
                booking.fan_since,
                booking.mode,
                booking.duration_min,
                booking.price,
                booking.starts_at,
                booking.requested_at,
                booking.message,
                booking.full_message,
                booking.other_requests_for_slot,
                booking.status,
            ],
            conn,
        )
