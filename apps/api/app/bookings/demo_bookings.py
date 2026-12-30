from datetime import UTC, datetime, timedelta

from app.bookings.repository import NewBooking
from app.bookings.schemas import BookingStats, WeeklyChange
from app.ist_time import ist_month_label, ist_wall_clock

FIVE_MINUTES = timedelta(minutes=5)
START_OF_COUNTING = datetime(1970, 1, 1, tzinfo=UTC)


def kabir_starts_at(now: datetime) -> datetime:
    """The next 5-minute mark that is at least 15 minutes away, so you can see a call that is about to start."""
    in_fifteen_minutes = now + timedelta(minutes=15)
    past_the_mark = (in_fifteen_minutes - START_OF_COUNTING) % FIVE_MINUTES
    if past_the_mark:
        return in_fifteen_minutes + FIVE_MINUTES - past_the_mark
    return in_fifteen_minutes


def build_demo_bookings(now: datetime) -> list[NewBooking]:
    # Accepted calls don't show these details.
    no_details = {
        "person_avatar_url": None,
        "history": "",
        "fan_since": "",
        "requested_at": now,
        "message": "",
        "full_message": "",
        "other_requests_for_slot": 0,
    }

    return [
        NewBooking(
            status="pending",
            booker="fan",
            person_name="Priya Sharma",
            person_handle="@priya.wellness",
            person_avatar_url=None,
            history="First-time booking",
            fan_since=f"Fan since {ist_month_label(now, 2)}",
            mode="video",
            duration_min=30,
            price=1500,
            starts_at=ist_wall_clock(now, 3, "16:00"),
            requested_at=now - timedelta(hours=26),
            message="Excited to chat about my wellness routine — first time booking!",
            full_message=(
                "Excited to chat about my wellness routine — first time booking! "
                "I’d love tips on building a morning habit."
            ),
            other_requests_for_slot=1,
        ),
        NewBooking(
            status="pending",
            booker="fan",
            person_name="Rohan Mehta",
            person_handle="@rohan.lifts",
            person_avatar_url=None,
            history="Booked 2 calls before",
            fan_since=f"Fan since {ist_month_label(now, 7)}",
            mode="voice",
            duration_min=15,
            price=800,
            starts_at=ist_wall_clock(now, 4, "11:00"),
            requested_at=now - timedelta(hours=8),
            message="Quick fitness Q&A, following up on your last reel.",
            full_message="Quick fitness Q&A, following up on your last reel.",
            other_requests_for_slot=0,
        ),
        NewBooking(
            **no_details,
            status="accepted",
            booker="fan",
            person_name="Kabir Singh",
            person_handle="@kabir.singh",
            mode="video",
            duration_min=30,
            price=1500,
            starts_at=kabir_starts_at(now),
        ),
        NewBooking(
            **no_details,
            status="accepted",
            booker="fan",
            person_name="Ananya Rao",
            person_handle="@ananya.rao",
            mode="voice",
            duration_min=15,
            price=800,
            starts_at=ist_wall_clock(now, 2, "18:00"),
        ),
        NewBooking(
            **no_details,
            status="accepted",
            booker="fan",
            person_name="Meera Iyer",
            person_handle="@meera.iyer",
            mode="video",
            duration_min=30,
            price=1500,
            starts_at=ist_wall_clock(now, 5, "12:00"),
        ),
    ]


DEMO_STATS = BookingStats(
    total_audio_calls=1000,
    total_bookings=1240,
    total_video_calls=212,
    total_live_streams=28,
    weekly_change=WeeklyChange(audio=12, bookings=18, video=5, live=2),
    earned_this_month=24300,
    earned_change_pct=18,
)
