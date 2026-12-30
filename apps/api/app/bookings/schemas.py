"""The same shapes and rules as packages/shared/src/bookings.ts."""

from typing import Annotated, Literal

from pydantic import StrictBool, StringConstraints

from app.events.schemas import Priority
from app.schemas import ApiModel, JsTime

DECLINE_MESSAGE_MAX = 300

BookingStatus = Literal["pending", "accepted", "declined", "cancelled"]
Booker = Literal["fan", "brand"]
CallMode = Literal["video", "voice"]
DeclineReason = Literal["not-available", "not-offered", "fully-booked", "other"]


class DeclineInput(ApiModel):
    """What the creator answers when declining a request."""

    reason: DeclineReason
    message: Annotated[str, StringConstraints(strip_whitespace=True, max_length=DECLINE_MESSAGE_MAX)]
    send_booking_link: StrictBool  # a plain bool would also accept "true" and 1


class CallPerson(ApiModel):
    name: str
    handle: str
    avatar_url: str | None  # None shows the first letter of the name


class UpcomingCall(ApiModel):
    id: str
    booker: Booker
    person: CallPerson
    mode: CallMode
    duration_min: int
    price: int  # in rupees
    starts_at: JsTime
    priority: Priority
    new_time_to_confirm: bool  # True after the app moved the call: the other person still has to agree


class CallRequest(UpcomingCall):
    """A request has everything a call has, and these details too."""

    history: str  # "First-time booking"
    fan_since: str  # "Fan since Aug 2026"
    requested_at: JsTime
    message: str  # the short text on the card
    full_message: str
    other_requests_for_slot: int


class WeeklyChange(ApiModel):
    audio: int
    bookings: int
    video: int
    live: int


class BookingStats(ApiModel):
    total_audio_calls: int
    total_bookings: int
    total_video_calls: int
    total_live_streams: int
    weekly_change: WeeklyChange
    earned_this_month: int
    earned_change_pct: int


class BookingsOverview(ApiModel):
    """Everything the bookings page shows."""

    is_set_up: bool  # False until the creator saves the availability for the first time
    requests: list[CallRequest]
    upcoming: list[UpcomingCall]
    stats: BookingStats
