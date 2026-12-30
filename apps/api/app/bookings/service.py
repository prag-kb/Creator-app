"""The rules of the bookings. Leave `now` out to use the current time. The tests pass their own.

Bookings use the events, but the events never import anything from here, so there is no import circle.
"""

from datetime import UTC, datetime, timedelta

from app.availability.repository import find_availability
from app.bookings.demo_bookings import DEMO_STATS, build_demo_bookings
from app.bookings.repository import (
    Booking,
    add_demo_bookings_once,
    cancel_upcoming_bookings,
    change_status,
    confirm_new_time,
    find_booking,
    find_open_bookings,
    reset_demo_bookings,
)
from app.bookings.schemas import (
    BookingsOverview,
    BookingStatus,
    CallPerson,
    CallRequest,
    DeclineInput,
    UpcomingCall,
)
from app.errors import AppError
from app.events.setup import events_service

TIME_TO_ANSWER = timedelta(hours=48)  # how long a request waits for an answer
LAST_CHANCE = timedelta(hours=2)  # before the call. After that, it is too late to accept


def get_overview(user_id: str, now: datetime | None = None) -> BookingsOverview:
    """Everything the bookings page shows."""
    now = now or datetime.now(UTC)
    add_demo_bookings_once(user_id, now, build_demo_bookings(now))

    events_service.arrange(user_id, now)  # a call may have to move because of a clash

    bookings = find_open_bookings(user_id)
    requests = [booking for booking in bookings if booking.status == "pending" and not is_expired(booking, now)]
    upcoming = [booking for booking in bookings if booking.status == "accepted" and not has_ended(booking, now)]

    return BookingsOverview(
        is_set_up=find_availability(user_id) is not None,
        requests=[to_call_request(booking) for booking in requests],
        upcoming=[to_upcoming_call(booking) for booking in upcoming],
        stats=DEMO_STATS,
    )


def accept_request(user_id: str, booking_id: str, now: datetime | None = None) -> None:
    move_booking(user_id, booking_id, "pending", "accepted", now)


def decline_request(user_id: str, booking_id: str, answer: DeclineInput, now: datetime | None = None) -> None:
    move_booking(user_id, booking_id, "pending", "declined", now, answer)


def undo_decline(user_id: str, booking_id: str, now: datetime | None = None) -> None:
    move_booking(user_id, booking_id, "declined", "pending", now)


def confirm_time(user_id: str, booking_id: str) -> None:
    """The creator pressed "Mark as confirmed" on a call that the app moved."""
    if not confirm_new_time(user_id, booking_id):
        raise AppError(404, "NOT_FOUND")


def cancel_call(user_id: str, booking_id: str, now: datetime | None = None) -> None:
    move_booking(user_id, booking_id, "accepted", "cancelled", now)


def cancel_upcoming(user_id: str, now: datetime | None = None) -> None:
    cancel_upcoming_bookings(user_id, now or datetime.now(UTC))


def reset_demo(user_id: str, now: datetime | None = None) -> None:
    now = now or datetime.now(UTC)
    reset_demo_bookings(user_id, now, build_demo_bookings(now))


def move_booking(
    user_id: str,
    booking_id: str,
    from_status: BookingStatus,
    to_status: BookingStatus,
    now: datetime | None,
    answer: DeclineInput | None = None,
) -> None:
    """Moves a booking to a new status, but only if it still has the status we expect."""
    now = now or datetime.now(UTC)
    booking = find_booking(user_id, booking_id)
    if booking is None:
        raise AppError(404, "NOT_FOUND")
    if booking.status != from_status or is_too_late(booking, now):
        raise AppError(409, "BOOKING_STATUS_CONFLICT")

    # The status can change between the check above and this update, so the update checks it again.
    if not change_status(user_id, booking_id, from_status, to_status, now, answer):
        raise AppError(409, "BOOKING_STATUS_CONFLICT")


def is_too_late(booking: Booking, now: datetime) -> bool:
    if booking.status == "pending":
        return is_expired(booking, now)
    if booking.status == "accepted":
        return has_ended(booking, now)
    return False


def is_expired(booking: Booking, now: datetime) -> bool:
    # A request the creator already answered (declined, then undone) doesn't expire.
    if booking.status_changed_at:
        return False
    return request_expires_at(booking.requested_at, booking.starts_at) <= now


def request_expires_at(requested_at: datetime, starts_at: datetime) -> datetime:
    """48 hours after the request was made, or 2 hours before the call if that is sooner."""
    return min(requested_at + TIME_TO_ANSWER, starts_at - LAST_CHANCE)


def has_ended(booking: Booking, now: datetime) -> bool:
    return booking.starts_at + timedelta(minutes=booking.duration_min) <= now


def to_upcoming_call(booking: Booking) -> UpcomingCall:
    return UpcomingCall(**shared_fields(booking))


def to_call_request(booking: Booking) -> CallRequest:
    return CallRequest(
        **shared_fields(booking),
        history=booking.history,
        fan_since=booking.fan_since,
        requested_at=booking.requested_at,
        message=booking.message,
        full_message=booking.full_message,
        other_requests_for_slot=booking.other_requests_for_slot,
    )


def shared_fields(booking: Booking) -> dict:
    """What a request and an upcoming call both show."""
    return {
        "id": booking.id,
        "booker": booking.booker,
        "person": CallPerson(
            name=booking.person_name, handle=booking.person_handle, avatar_url=booking.person_avatar_url
        ),
        "mode": booking.mode,
        "duration_min": booking.duration_min,
        "price": booking.price,
        "starts_at": booking.starts_at,
        "priority": booking.priority,
        "new_time_to_confirm": booking.new_time_to_confirm,
    }
