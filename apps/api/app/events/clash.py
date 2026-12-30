"""The clash rules. These functions don't touch the database, so they are easy to test."""

from dataclasses import dataclass, replace
from datetime import UTC, date, datetime, timedelta
from functools import cmp_to_key
from typing import Literal

from app.availability.schemas import Availability, TimeRange
from app.events.schemas import Priority
from app.ist_time import ist_date_string, ist_wall_clock, sunday_based_weekday

RANK = {"low": 1, "normal": 2, "high": 3}
EVENT_HOURS = [TimeRange(start="08:00", end="21:00")]
QUARTER = timedelta(minutes=15)
TIME_TO_ANSWER = timedelta(minutes=30)  # how long the creator has to answer a clash
LAST_CHANCE = timedelta(minutes=10)  # don't wait longer than this before the start
BREAK = timedelta(minutes=30)  # between the end of one thing and the start of the one that moves
DAYS_TO_SEARCH = 30
START_OF_COUNTING = datetime(1970, 1, 1, tzinfo=UTC)


# frozen: nobody can change an item by accident. replace() makes a changed copy.
@dataclass(frozen=True)
class CalendarItem:
    """An event or an accepted call, with only what the rules need."""

    id: str
    kind: Literal["event", "call"]
    title: str
    starts_at: datetime
    ends_at: datetime
    priority: Priority
    time_set_at: datetime  # when it got its current time


@dataclass(frozen=True)
class Slot:
    starts_at: datetime
    ends_at: datetime


@dataclass(frozen=True)
class Decision:
    keeps: CalendarItem
    moves: CalendarItem
    is_tie: bool


@dataclass(frozen=True)
class Move:
    item: CalendarItem
    slot: Slot


@dataclass(frozen=True)
class WaitingClash:
    """A clash that waits for the creator. `item` is the one that has to move."""

    item: CalendarItem
    other: CalendarItem
    slot: Slot | None
    moves_at: datetime | None


def find_clashes(item: CalendarItem, calendar: list[CalendarItem]) -> list[CalendarItem]:
    """Two things overlap when each one starts before the other ends.

    One that starts exactly when the other ends is fine.
    """
    return [
        other
        for other in calendar
        if other.id != item.id and item.starts_at < other.ends_at and other.starts_at < item.ends_at
    ]


def decide_clash(a: CalendarItem, b: CalendarItem) -> Decision:
    """The higher priority keeps its time. When they are equal, the one booked first keeps it."""
    is_tie = a.priority == b.priority
    if is_tie:
        # The ids decide in the rare case that both times are equal, so the answer is always the same.
        a_keeps = (a.time_set_at, a.id) < (b.time_set_at, b.id)
    else:
        a_keeps = RANK[a.priority] > RANK[b.priority]

    if a_keeps:
        return Decision(keeps=a, moves=b, is_tie=is_tie)
    return Decision(keeps=b, moves=a, is_tie=is_tie)


def find_free_slot(
    item: CalendarItem, calendar: list[CalendarItem], availability: Availability, now: datetime
) -> Slot | None:
    """The next free time that is long enough, or None when there is none in the next 30 days.

    It starts 30 minutes after the end of what is in the way.
    If something else is there too, 30 minutes after that one.
    """
    if item.ends_at - item.starts_at > timedelta(days=1):
        return None  # it fits in no day, and adding thousands of years to a date is an error in Python

    earliest = push_past_clashes(item, max(item.starts_at, now), calendar).starts_at
    for day in range(DAYS_TO_SEARCH + 1):
        for hours in allowed_hours(item, ist_date_string(earliest, day), availability):
            opens = ist_wall_clock(earliest, day, hours.start)
            closes = ist_wall_clock(earliest, day, hours.end)
            slot = push_past_clashes(item, max(opens, earliest), calendar)
            if slot.ends_at <= closes:
                return slot
    return None


def push_past_clashes(item: CalendarItem, start: datetime, calendar: list[CalendarItem]) -> Slot:
    """The first time from `start` on where the item clashes with nothing."""
    length = whole_minutes(item.ends_at - item.starts_at)
    moved = replace(item, starts_at=start, ends_at=start + length)
    # := gives the list a name and also checks it: the loop ends when nothing clashes any more.
    while clashes := find_clashes(moved, calendar):
        start = max(clash.ends_at for clash in clashes) + BREAK
        moved = replace(item, starts_at=start, ends_at=start + length)
    return Slot(moved.starts_at, moved.ends_at)


def whole_minutes(length: timedelta) -> timedelta:
    return length - length % timedelta(minutes=1)


def find_free_stretches(
    day: str, minutes: int, calendar: list[CalendarItem], availability: Availability, now: datetime
) -> list[Slot]:
    """The free stretches on one day ("YYYY-MM-DD") where an event of this length fits."""
    if is_day_off(day, availability):
        return []

    stretches = []
    for hours in EVENT_HOURS:
        opens = datetime.fromisoformat(f"{day}T{hours.start}:00+05:30")
        closes = datetime.fromisoformat(f"{day}T{hours.end}:00+05:30")
        free_from = next_quarter(max(opens, now))
        for item in sorted(calendar, key=lambda one: one.starts_at):
            if item.ends_at <= free_from or item.starts_at >= closes:
                continue
            stretches.append(Slot(free_from, item.starts_at))
            free_from = next_quarter(item.ends_at)
        stretches.append(Slot(free_from, closes))
    return [one for one in stretches if one.ends_at - one.starts_at >= timedelta(minutes=minutes)]


def next_quarter(at: datetime) -> datetime:
    """Rounds up to 15 minutes. A time that is already on a quarter stays."""
    past_the_quarter = (at - START_OF_COUNTING) % QUARTER
    if past_the_quarter:
        return at + QUARTER - past_the_quarter
    return at


def arrange_calendar(
    items: list[CalendarItem], availability: Availability, now: datetime
) -> tuple[list[Move], list[WaitingClash]]:
    """Goes through the whole calendar, the strongest first, and finds a place for each one.

    It changes nothing itself: it returns what to move, and which clashes wait for the creator.
    """
    calendar = items
    placed: list[CalendarItem] = []
    moves: list[Move] = []
    clashes: list[WaitingClash] = []

    for item in strongest_first(items, now):
        in_the_way = find_clashes(item, placed)
        if not in_the_way:
            placed.append(item)
            continue

        slot = None if has_started(item, now) else find_free_slot(item, calendar, availability, now)
        moves_at = answer_by(item)
        is_tie = all(other.priority == item.priority for other in in_the_way)

        if slot is None or (is_tie and now < moves_at):
            placed.append(item)
            clashes.append(WaitingClash(item, in_the_way[0], slot, moves_at if slot else None))
        else:
            moved = replace(item, starts_at=slot.starts_at, ends_at=slot.ends_at)
            calendar = [moved if one.id == item.id else one for one in calendar]
            placed.append(moved)
            moves.append(Move(item, slot))

    # Look for the free times again, because something else may have moved there meanwhile.
    waiting = [look_again(clash, calendar, availability, now) for clash in clashes]
    return moves, waiting


def look_again(
    clash: WaitingClash, calendar: list[CalendarItem], availability: Availability, now: datetime
) -> WaitingClash:
    slot = find_free_slot(clash.item, calendar, availability, now) if clash.slot else None
    return replace(clash, slot=slot, moves_at=clash.moves_at if slot else None)


def strongest_first(items: list[CalendarItem], now: datetime) -> list[CalendarItem]:
    def compare(a: CalendarItem, b: CalendarItem) -> int:
        """-1 puts a first, and 1 puts b first."""
        # Something that has started can't move any more, so it goes first.
        if has_started(a, now) != has_started(b, now):
            return -1 if has_started(a, now) else 1
        return -1 if decide_clash(a, b).keeps == a else 1

    return sorted(items, key=cmp_to_key(compare))


def has_started(item: CalendarItem, now: datetime) -> bool:
    return item.starts_at <= now


def answer_by(item: CalendarItem) -> datetime:
    """30 minutes after the clash began, or 10 minutes before the start if that is sooner."""
    return min(item.time_set_at + TIME_TO_ANSWER, item.starts_at - LAST_CHANCE)


def allowed_hours(item: CalendarItem, day: str, availability: Availability) -> list[TimeRange]:
    """Nothing moves to a day off. Calls stay inside the weekly hours, and events between 8 AM and 9 PM."""
    if is_day_off(day, availability):
        return []
    if item.kind == "event":
        return EVENT_HOURS
    weekday = sunday_based_weekday(date.fromisoformat(day))
    return sorted(availability.weekly[weekday], key=lambda hours: hours.start)


def is_day_off(day: str, availability: Availability) -> bool:
    # "YYYY-MM-DD" texts sort in date order.
    return any(days.from_ <= day <= days.to for days in availability.unavailable)
