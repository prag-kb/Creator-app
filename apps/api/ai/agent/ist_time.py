"""The model works with plain India dates and times. The app stores exact moments. These convert between them.

A date is a text such as "2027-01-08". Such texts sort in date order, so < and > work on them.
Every datetime passed in must have a time zone.
"""

from calendar import monthrange
from datetime import UTC, date, datetime, timedelta, timezone

# India is 5 hours 30 minutes ahead of UTC.
IST = timezone(timedelta(hours=5, minutes=30))

WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
MONTHS = [
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
]


def to_moment(day: str, time: str) -> datetime:
    return datetime.fromisoformat(f"{day}T{time}:00+05:30").astimezone(UTC)


def to_india_date(moment: datetime) -> str:
    return moment.astimezone(IST).date().isoformat()


def to_india_time(moment: datetime) -> str:
    return moment.astimezone(IST).strftime("%H:%M")


def weekday_of(day: str) -> int:
    """0 is Sunday, as the app saves it. Python's weekday() starts on Monday."""
    return (date.fromisoformat(day).weekday() + 1) % 7


def count_days(first: str, last: str) -> int:
    """The number of days from the first to the last, both included."""
    return (date.fromisoformat(last) - date.fromisoformat(first)).days + 1


def dates_between(first: str, last: str) -> list[str]:
    """Every date from the first to the last, both included."""
    return [add_days(first, days) for days in range(count_days(first, last))]


def add_days(day: str, days: int) -> str:
    return (date.fromisoformat(day) + timedelta(days=days)).isoformat()


def read_day(word: str, now: datetime) -> str:
    """The date for a word: "today", "tomorrow", "friday" (the first one after today) or "next friday" (a week later).

    A date comes back as it is, except for its year when that is clearly wrong.
    """
    today = to_india_date(now)
    if word == "today":
        return today
    if word == "tomorrow":
        return add_days(today, 1)

    weekday = word.removeprefix("next ")
    if weekday not in WEEKDAYS:
        return fix_year(word, today)
    # From 1 to 7: on a Friday, "friday" means the one next week.
    days_ahead = (WEEKDAYS.index(weekday) - weekday_of(today)) % 7 or 7
    return add_days(today, days_ahead + 7 if word.startswith("next ") else days_ahead)


def fix_year(day: str, today: str) -> str:
    """In December, models often write "5 January" with the year that is ending.
    More than half a year ago means the next one."""
    half_a_year_ago = add_days(today, -183)
    if day > half_a_year_ago:
        return day
    year = int(today[:4])
    this_year = f"{year}{day[4:]}"
    return real_date(this_year if this_year > half_a_year_ago else f"{year + 1}{day[4:]}")


def real_date(day: str) -> str:
    """29 February becomes 1 March in a year that does not have it. JavaScript did this by itself."""
    try:
        return date.fromisoformat(day).isoformat()
    except ValueError:
        return f"{day[:4]}-03-01"


def read_period(words: str, now: datetime) -> tuple[str, str]:
    """The first and last date for words such as "friday", "next week", "this month" or "january",
    or for "2027-01-05 to 2027-01-09".

    Weeks run from Monday to Sunday, and a period that has started begins today.
    """
    if " to " in words:
        first, last = words.split(" to ")
        return read_day(first, now), read_day(last, now)

    today = to_india_date(now)
    days_to_sunday = (7 - weekday_of(today)) % 7
    if words == "this week":
        return today, add_days(today, days_to_sunday)
    if words == "next week":
        return add_days(today, days_to_sunday + 1), add_days(today, days_to_sunday + 7)
    if words == "this weekend":
        saturday = add_days(today, days_to_sunday - 1)
        return max(saturday, today), add_days(today, days_to_sunday)  # on a Sunday, only today is left
    if words == "next weekend":
        return add_days(today, days_to_sunday + 6), add_days(today, days_to_sunday + 7)
    if words in ("this month", "next month") or words in MONTHS:
        return read_month(words, today)

    day = read_day(words, now)
    return day, day


def read_month(words: str, today: str) -> tuple[str, str]:
    year, this_month = int(today[:4]), int(today[5:7])
    if words == "this month":
        month = this_month
    elif words == "next month":
        month = this_month % 12 + 1  # after December comes January
    else:
        month = MONTHS.index(words) + 1

    # A month that is over means the one next year.
    if month < this_month:
        year += 1
    first_day = date(year, month, 1).isoformat()
    last_day = date(year, month, monthrange(year, month)[1]).isoformat()
    return max(first_day, today), last_day


def describe_time(starts_at: datetime, ends_at: datetime) -> str:
    """Such as "friday 2027-01-08, 3:00 PM to 5:00 PM". The weekday is there because models often get it wrong."""
    day = to_india_date(starts_at)
    return f"{WEEKDAYS[weekday_of(day)]} {day}, {to_clock_time(starts_at)} to {to_clock_time(ends_at)}"


def to_clock_time(moment: datetime) -> str:
    """ "3:00 PM", because the model makes mistakes when it has to convert "15:00" itself."""
    in_india = moment.astimezone(IST)
    half = "AM" if in_india.hour < 12 else "PM"
    return f"{in_india.hour % 12 or 12}:{in_india.minute:02} {half}"
