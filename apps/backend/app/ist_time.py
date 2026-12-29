"""India time helpers. Every datetime passed in must have a time zone."""

from datetime import UTC, date, datetime, timedelta, timezone

# India is 5 hours 30 minutes ahead of UTC.
IST = timezone(timedelta(hours=5, minutes=30))


def ist_date_string(at: datetime, add_days: int = 0) -> str:
    """The date in India as "YYYY-MM-DD". add_days moves it forward."""
    return (at.astimezone(IST) + timedelta(days=add_days)).date().isoformat()


def ist_wall_clock(at: datetime, add_days: int, time: str) -> datetime:
    """A time in India, such as "16:00", some days after a date."""
    return datetime.fromisoformat(f"{ist_date_string(at, add_days)}T{time}:00+05:30").astimezone(UTC)


def ist_month_label(at: datetime, months_ago: int) -> str:
    """A month in India, such as "Aug 2026"."""
    today = at.astimezone(IST)
    # Count months from year 0, so going back past January also changes the year.
    year, month_index = divmod(today.year * 12 + today.month - 1 - months_ago, 12)
    return date(year, month_index + 1, 1).strftime("%b %Y")


def ist_time_string(at: datetime) -> str:
    """The time in India as "HH:MM"."""
    return at.astimezone(IST).strftime("%H:%M")


def sunday_based_weekday(day: date) -> int:
    """0 is Sunday, as the app saves it. Python's weekday() starts on Monday."""
    return (day.weekday() + 1) % 7
