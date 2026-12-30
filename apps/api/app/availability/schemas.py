"""The shapes and rules of packages/shared/src/availability.ts. Here, a date must also exist."""

import re
from datetime import date
from itertools import pairwise
from typing import Annotated, Literal

from pydantic import AfterValidator, BeforeValidator, Field, StrictInt, model_validator

from app.schemas import ApiModel

# The only time zone the page offers.
TIME_ZONE = "Asia/Kolkata"

# The dropdown choices for each rule.
RULE_OPTIONS = {
    "break_min": [5, 10, 15, 30],
    "notice_hours": [2, 12, 24, 48],
    "book_ahead_days": [7, 14, 30, 60, 90],
}


def check_time_of_day(time: str) -> str:
    """ "HH:MM" on a 24-hour clock."""
    if not re.fullmatch(r"([01][0-9]|2[0-3]):[0-5][0-9]", time):
        raise ValueError("A time must look like 09:30.")
    return time


def check_date(day: str) -> str:
    """ "YYYY-MM-DD", for a day that exists."""
    if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", day):
        raise ValueError("A date must look like 2026-12-31.")
    date.fromisoformat(day)  # raises a ValueError for a day such as 31 February
    return day


TimeOfDay = Annotated[str, AfterValidator(check_time_of_day)]
IsoDate = Annotated[str, AfterValidator(check_date)]


class TimeRange(ApiModel):
    start: TimeOfDay
    end: TimeOfDay


def check_day_ranges(ranges: list[TimeRange]) -> list[TimeRange]:
    """Each range ends after it starts, and no two overlap or touch."""
    if any(one.end <= one.start for one in ranges):
        raise ValueError("Each range must end after it starts.")
    # "HH:MM" texts sort in time order. In that order, each range must start after the one before it ends.
    in_order = sorted(ranges, key=lambda one: one.start)
    if any(later.start <= earlier.end for earlier, later in pairwise(in_order)):
        raise ValueError("Ranges on one day can't overlap or touch.")
    return ranges


def pick_the_seven_days(weekly):
    """Takes the days 0 (Sunday) to 6 and drops any other key. The JSON has "0", Python code has 0."""
    if not isinstance(weekly, dict):
        return weekly  # Pydantic then refuses it
    days = {}
    for day in range(7):
        key = day if day in weekly else str(day)
        if key not in weekly:
            raise ValueError("All seven days are needed.")
        days[day] = weekly[key]
    return days


DayRanges = Annotated[list[TimeRange], AfterValidator(check_day_ranges)]
# An empty list means the creator is off that day.
WeeklyHours = Annotated[dict[int, DayRanges], BeforeValidator(pick_the_seven_days)]


class UnavailableDays(ApiModel):
    id: Annotated[str, Field(min_length=1)]
    # "from" is a Python word, so the name here is from_. The JSON still says "from".
    from_: IsoDate = Field(alias="from")
    to: IsoDate  # this day is off too
    note: Annotated[str, AfterValidator(str.strip)]

    @model_validator(mode="after")
    def check_order(self):
        if self.to < self.from_:
            raise ValueError("The last day can't be before the first.")
        return self


def one_of(options: list[int]):
    """A whole number from a dropdown. StrictInt refuses "15" and true."""

    def check(value: int) -> int:
        if value not in options:
            raise ValueError(f"Choose one of {options}.")
        return value

    return Annotated[StrictInt, AfterValidator(check)]


class BookingRules(ApiModel):
    break_min: one_of(RULE_OPTIONS["break_min"])
    notice_hours: one_of(RULE_OPTIONS["notice_hours"])
    book_ahead_days: one_of(RULE_OPTIONS["book_ahead_days"])


# What "Reset to recommended" sets.
RECOMMENDED_RULES = BookingRules(break_min=15, notice_hours=24, book_ahead_days=30)


class Availability(ApiModel):
    """The whole availability page. It is loaded and saved in one piece."""

    time_zone: Literal[TIME_ZONE]
    weekly: WeeklyHours
    unavailable: list[UnavailableDays]
    rules: BookingRules
