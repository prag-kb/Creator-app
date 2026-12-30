"""The clash rules. No database is needed."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from itertools import count

import pytest

from app.availability.schemas import RECOMMENDED_RULES, TIME_ZONE, Availability, TimeRange, UnavailableDays
from app.events.clash import (
    CalendarItem,
    Decision,
    Move,
    Slot,
    WaitingClash,
    arrange_calendar,
    decide_clash,
    find_clashes,
    find_free_slot,
    find_free_stretches,
    next_quarter,
)


def at(day: int, time: str) -> datetime:
    """A time in January 2027, in India. The 8th is a Friday."""
    return datetime.fromisoformat(f"2027-01-{day:02}T{time}:00+05:30")


NOW = at(7, "10:00")
ids = count()


def item(start: datetime, end: datetime, **changes) -> CalendarItem:
    normal = CalendarItem(
        id=f"item-{next(ids)}",
        kind="event",
        title="Shoot",
        starts_at=start,
        ends_at=end,
        priority="normal",
        time_set_at=at(1, "09:00"),
    )
    return replace(normal, **changes)


NO_HOURS = {day: [] for day in range(7)}
AVAILABILITY = Availability(
    time_zone=TIME_ZONE,
    weekly=NO_HOURS
    | {
        1: [TimeRange(start="10:00", end="13:00")],
        # not in order on purpose
        5: [TimeRange(start="15:00", end="18:00"), TimeRange(start="10:00", end="13:00")],
    },
    unavailable=[],
    rules=RECOMMENDED_RULES,
)


def with_days_off(first: str, last: str) -> Availability:
    days = UnavailableDays(id="1", from_=first, to=last, note="")
    return AVAILABILITY.model_copy(update={"unavailable": [days]})


# find_clashes


@pytest.mark.parametrize(
    ("start", "end", "is_clash"),
    [
        pytest.param("16:00", "18:00", True, id="starts during it"),
        pytest.param("14:00", "15:30", True, id="ends during it"),
        pytest.param("15:30", "16:00", True, id="sits inside it"),
        pytest.param("14:00", "18:00", True, id="covers it"),
        pytest.param("15:00", "17:00", True, id="has the same time"),
        pytest.param("14:00", "15:00", False, id="ends as it starts"),
        pytest.param("17:00", "18:00", False, id="starts as it ends"),
    ],
)
def test_two_things_clash_when_they_overlap(start, end, is_clash):
    shoot = item(at(8, "15:00"), at(8, "17:00"))
    other = item(at(8, start), at(8, end))
    assert find_clashes(shoot, [other]) == ([other] if is_clash else [])


def test_it_never_clashes_with_itself_so_an_event_can_move_by_a_few_minutes():
    shoot = item(at(8, "15:00"), at(8, "17:00"))
    moved = replace(shoot, starts_at=at(8, "15:30"), ends_at=at(8, "17:30"))
    assert find_clashes(moved, [shoot]) == []


# decide_clash


def test_the_higher_priority_keeps_its_time_even_when_it_was_booked_later():
    time = (at(8, "15:00"), at(8, "17:00"))
    normal = item(*time, time_set_at=at(1, "09:00"), priority="normal")
    high = item(*time, time_set_at=at(2, "09:00"), priority="high")
    low = item(*time, time_set_at=at(1, "09:00"), priority="low")
    assert decide_clash(normal, high) == Decision(keeps=high, moves=normal, is_tie=False)
    assert decide_clash(high, normal) == Decision(keeps=high, moves=normal, is_tie=False)
    assert decide_clash(low, normal) == Decision(keeps=normal, moves=low, is_tie=False)


def test_with_equal_priorities_the_one_booked_first_keeps_its_time():
    time = (at(8, "15:00"), at(8, "17:00"))
    first = item(*time, time_set_at=at(1, "09:00"))
    second = item(*time, time_set_at=at(2, "09:00"))
    assert decide_clash(first, second) == Decision(keeps=first, moves=second, is_tie=True)
    assert decide_clash(second, first) == Decision(keeps=first, moves=second, is_tie=True)


def test_the_ids_decide_when_the_booking_times_are_equal_too():
    a = item(at(8, "15:00"), at(8, "17:00"), id="a")
    b = replace(a, id="b")
    assert decide_clash(b, a) == Decision(keeps=a, moves=b, is_tie=True)


# find_free_slot


CALL = item(at(8, "11:00"), at(8, "11:30"), kind="call")


def test_an_event_moves_to_30_minutes_after_the_end_of_what_is_in_the_way():
    shoot = item(at(8, "15:00"), at(8, "17:00"))
    other = item(at(8, "16:00"), at(8, "17:30"))
    expected = Slot(at(8, "18:00"), at(8, "20:00"))
    assert find_free_slot(shoot, [shoot, other], AVAILABILITY, NOW) == expected


def test_when_something_else_is_there_too_it_goes_30_minutes_after_the_end_of_that_one():
    dentist = item(at(8, "10:00"), at(8, "11:00"))
    shoot = item(at(8, "10:00"), at(8, "11:00"))
    next_call = item(at(8, "12:00"), at(8, "12:30"), kind="call")
    expected = Slot(at(8, "13:00"), at(8, "14:00"))
    assert find_free_slot(dentist, [dentist, shoot, next_call], AVAILABILITY, NOW) == expected


def test_an_event_that_does_not_fit_before_9_pm_goes_to_8_am_the_next_day():
    shoot = item(at(8, "18:00"), at(8, "20:00"))
    other = item(at(8, "18:00"), at(8, "20:00"))
    assert find_free_slot(shoot, [other], AVAILABILITY, NOW) == Slot(at(9, "08:00"), at(9, "10:00"))


def test_a_call_stays_inside_the_weekly_hours():
    morning = item(at(8, "11:00"), at(8, "13:00"))
    assert find_free_slot(CALL, [morning], AVAILABILITY, NOW).starts_at == at(8, "15:00")
    all_friday = item(at(8, "08:00"), at(8, "21:00"))
    assert find_free_slot(CALL, [all_friday], AVAILABILITY, NOW).starts_at == at(11, "10:00")


def test_it_skips_days_off():
    days_off = with_days_off("2027-01-08", "2027-01-11")
    shoot = item(at(8, "15:00"), at(8, "17:00"))
    assert find_free_slot(shoot, [], days_off, NOW).starts_at == at(12, "08:00")
    assert find_free_slot(CALL, [], days_off, NOW).starts_at == at(15, "10:00")


def test_it_never_offers_a_time_in_the_past():
    now = at(8, "16:05")
    shoot = item(at(8, "15:00"), at(8, "16:00"))
    assert find_free_slot(shoot, [], AVAILABILITY, now).starts_at == now


def test_it_uses_the_date_in_india_also_when_it_is_still_the_day_before_in_utc():
    late_night = at(9, "00:30").astimezone(UTC)  # 7 PM on the 8th in UTC
    shoot = item(at(8, "23:00"), at(9, "00:00"))
    assert find_free_slot(shoot, [], AVAILABILITY, late_night).starts_at == at(9, "08:00")


def test_it_returns_none_when_nothing_fits():
    too_long = item(at(8, "08:00"), at(8, "22:00"))
    assert find_free_slot(too_long, [], AVAILABILITY, NOW) is None
    no_hours = AVAILABILITY.model_copy(update={"weekly": NO_HOURS})
    assert find_free_slot(CALL, [], no_hours, NOW) is None


def test_an_event_of_thousands_of_years_fits_nowhere_and_does_not_break_the_search():
    until_year_9998 = item(at(8, "15:00"), datetime(9998, 12, 31, tzinfo=UTC))
    other = item(at(8, "15:00"), datetime(5000, 1, 1, tzinfo=UTC))
    assert find_free_slot(until_year_9998, [other], AVAILABILITY, NOW) is None


def test_it_looks_for_30_days_and_no_longer():
    shoot = item(at(8, "15:00"), at(8, "17:00"))
    free_on_day_30 = with_days_off("2027-01-08", "2027-02-06")
    opens = datetime.fromisoformat("2027-02-07T08:00:00+05:30")
    assert find_free_slot(shoot, [], free_on_day_30, NOW).starts_at == opens

    free_on_day_31 = with_days_off("2027-01-08", "2027-02-07")
    assert find_free_slot(shoot, [], free_on_day_31, NOW) is None


# find_free_stretches


def test_the_free_stretches_are_what_is_left_between_8_am_and_9_pm():
    calendar = [
        item(at(8, "17:00"), at(8, "18:00")),  # not in order on purpose
        item(at(8, "09:00"), at(8, "10:20")),
        item(at(8, "18:30"), at(8, "20:00"), kind="call"),
    ]
    assert find_free_stretches("2027-01-08", 60, calendar, AVAILABILITY, NOW) == [
        Slot(at(8, "08:00"), at(8, "09:00")),
        Slot(at(8, "10:30"), at(8, "17:00")),  # starts on a quarter. 18:00 to 18:30 is too short
        Slot(at(8, "20:00"), at(8, "21:00")),
    ]


def test_free_stretches_start_from_now_and_leave_out_days_off():
    now = at(8, "16:05")
    assert find_free_stretches("2027-01-08", 60, [], AVAILABILITY, now) == [Slot(at(8, "16:15"), at(8, "21:00"))]
    assert find_free_stretches("2027-01-07", 60, [], AVAILABILITY, now) == []
    assert find_free_stretches("2027-01-08", 60, [], with_days_off("2027-01-08", "2027-01-08"), NOW) == []


@pytest.mark.parametrize(
    ("time", "rounded"), [("10:00", "10:00"), ("10:01", "10:15"), ("10:15", "10:15"), ("10:46", "11:00")]
)
def test_next_quarter_rounds_up_and_a_quarter_stays(time, rounded):
    assert next_quarter(at(8, time)) == at(8, rounded)


# arrange_calendar


EARLY = item(at(8, "15:00"), at(8, "17:00"), time_set_at=NOW - timedelta(hours=10))
SLOT_AFTER_EARLY = Slot(at(8, "17:30"), at(8, "19:30"))


def test_it_does_nothing_when_nothing_clashes():
    other = item(at(8, "17:00"), at(8, "18:00"))
    assert arrange_calendar([EARLY, other], AVAILABILITY, NOW) == ([], [])


def test_it_moves_the_lower_priority_at_once():
    high = item(at(8, "15:00"), at(8, "17:00"), priority="high", time_set_at=NOW)
    moves, clashes = arrange_calendar([EARLY, high], AVAILABILITY, NOW)
    assert moves == [Move(EARLY, SLOT_AFTER_EARLY)]
    assert clashes == []


def test_same_priority_the_later_one_waits_30_minutes_then_moves():
    later = item(at(8, "15:00"), at(8, "17:00"), time_set_at=NOW)
    moves_at = NOW + timedelta(minutes=30)
    waiting = WaitingClash(item=later, other=EARLY, slot=SLOT_AFTER_EARLY, moves_at=moves_at)
    assert arrange_calendar([later, EARLY], AVAILABILITY, NOW) == ([], [waiting])

    just_before = moves_at - timedelta(milliseconds=1)
    assert arrange_calendar([later, EARLY], AVAILABILITY, just_before) == ([], [waiting])
    assert arrange_calendar([later, EARLY], AVAILABILITY, moves_at) == ([Move(later, SLOT_AFTER_EARLY)], [])


def test_it_does_not_wait_when_only_one_of_the_two_in_the_way_has_the_same_priority():
    high = item(at(8, "15:00"), at(8, "16:00"), priority="high")
    same = item(at(8, "16:00"), at(8, "17:00"))
    later = item(at(8, "15:00"), at(8, "17:00"), time_set_at=NOW)
    assert arrange_calendar([high, same, later], AVAILABILITY, NOW) == ([Move(later, SLOT_AFTER_EARLY)], [])


def test_it_waits_less_when_the_event_starts_soon():
    now = at(8, "14:40")
    later = item(at(8, "15:00"), at(8, "17:00"), time_set_at=now)
    _, clashes = arrange_calendar([EARLY, later], AVAILABILITY, now)
    assert clashes[0].moves_at == at(8, "14:50")


def test_something_that_has_started_never_moves():
    now = at(8, "15:10")
    high = item(at(8, "15:30"), at(8, "17:30"), priority="high", time_set_at=now)
    moves, _ = arrange_calendar([EARLY, high], AVAILABILITY, now)
    assert moves == [Move(high, SLOT_AFTER_EARLY)]


def test_it_changes_nothing_when_there_is_no_free_time():
    all_day = item(at(8, "06:00"), at(8, "22:00"), priority="low")
    waiting = WaitingClash(item=all_day, other=EARLY, slot=None, moves_at=None)
    assert arrange_calendar([EARLY, all_day], AVAILABILITY, NOW) == ([], [waiting])


def test_two_moved_events_do_not_land_on_each_other():
    high = item(at(8, "15:00"), at(8, "17:00"), priority="high")
    lows = [item(at(8, "15:00"), at(8, "16:00"), priority="low") for _ in range(2)]
    moves, _ = arrange_calendar([*lows, high], AVAILABILITY, NOW)
    assert [move.slot.starts_at for move in moves] == [at(8, "17:30"), at(8, "19:00")]


def test_it_does_not_suggest_a_time_that_was_just_taken():
    time = (at(8, "11:00"), at(8, "12:00"))
    high = item(*time, priority="high")
    low = item(*time, priority="low", time_set_at=NOW - timedelta(hours=10))
    tie_high = item(*time, priority="high", time_set_at=NOW)
    moves, clashes = arrange_calendar([high, low, tie_high], AVAILABILITY, NOW)
    assert clashes[0].slot.starts_at != moves[0].slot.starts_at
