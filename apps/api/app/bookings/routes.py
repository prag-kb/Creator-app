"""Every action answers with the full, updated overview, so the page can show it right away."""

from uuid import UUID

from fastapi import APIRouter

from app.auth.session import CurrentUser
from app.bookings import service
from app.bookings.schemas import BookingsOverview, DeclineInput

router = APIRouter(prefix="/bookings")


@router.get("")
def get_bookings(user_id: CurrentUser) -> BookingsOverview:
    return service.get_overview(user_id)


@router.post("/cancel-upcoming")
def cancel_upcoming(user_id: CurrentUser) -> BookingsOverview:
    service.cancel_upcoming(user_id)
    return service.get_overview(user_id)


@router.post("/reset-demo")
def reset_demo(user_id: CurrentUser) -> BookingsOverview:
    service.reset_demo(user_id)
    return service.get_overview(user_id)


@router.post("/{booking_id}/accept")
def accept_request(booking_id: UUID, user_id: CurrentUser) -> BookingsOverview:
    service.accept_request(user_id, str(booking_id))
    return service.get_overview(user_id)


@router.post("/{booking_id}/decline")
def decline_request(booking_id: UUID, body: DeclineInput, user_id: CurrentUser) -> BookingsOverview:
    service.decline_request(user_id, str(booking_id), body)
    return service.get_overview(user_id)


@router.post("/{booking_id}/undo-decline")
def undo_decline(booking_id: UUID, user_id: CurrentUser) -> BookingsOverview:
    service.undo_decline(user_id, str(booking_id))
    return service.get_overview(user_id)


@router.post("/{booking_id}/confirm-time")
def confirm_time(booking_id: UUID, user_id: CurrentUser) -> BookingsOverview:
    service.confirm_time(user_id, str(booking_id))
    return service.get_overview(user_id)


@router.post("/{booking_id}/cancel")
def cancel_call(booking_id: UUID, user_id: CurrentUser) -> BookingsOverview:
    service.cancel_call(user_id, str(booking_id))
    return service.get_overview(user_id)
