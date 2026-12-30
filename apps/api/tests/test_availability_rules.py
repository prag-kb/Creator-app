"""The default hours and the checks on a saved week. No database is needed."""

from datetime import UTC, datetime

import pytest
from pydantic import ValidationError
from pydantic.alias_generators import to_snake

from app.availability.defaults import build_default_availability
from app.availability.schemas import RECOMMENDED_RULES, RULE_OPTIONS, Availability


def valid() -> dict:
    """The default week as the website sends it: text keys and "from"."""
    default = build_default_availability(datetime(2026, 12, 19, 10, 0, tzinfo=UTC))
    return default.model_dump(mode="json", by_alias=True)


def is_accepted(value: dict) -> bool:
    try:
        Availability.model_validate(value)
    except ValidationError:
        return False
    return True


def with_monday(*ranges: tuple[str, str]) -> dict:
    value = valid()
    value["weekly"]["1"] = [{"start": start, "end": end} for start, end in ranges]
    return value


def with_days_off(**changes) -> dict:
    days = {"id": "x", "from": "2026-12-20", "to": "2026-12-21", "note": ""} | changes
    return valid() | {"unavailable": [days]}


def test_the_default_is_figmas_hours_travelling_and_the_recommended_rules():
    value = build_default_availability(datetime(2026, 12, 18, 10, 0, tzinfo=UTC))
    dumped = value.model_dump(mode="json", by_alias=True)
    assert dumped == {
        "timeZone": "Asia/Kolkata",
        "weekly": {
            "0": [],
            "1": [{"start": "10:00", "end": "13:00"}, {"start": "15:00", "end": "18:00"}],
            "2": [{"start": "10:00", "end": "13:00"}, {"start": "14:00", "end": "18:00"}],
            "3": [{"start": "10:00", "end": "18:00"}],
            "4": [{"start": "11:00", "end": "13:00"}, {"start": "14:00", "end": "18:00"}],
            "5": [{"start": "10:00", "end": "16:00"}],
            "6": [{"start": "11:00", "end": "14:00"}],
        },
        "unavailable": [{"id": "off-travelling", "from": "2026-12-28", "to": "2026-12-31", "note": "Travelling"}],
        "rules": {"breakMin": 15, "noticeHours": 24, "bookAheadDays": 30},
    }
    assert value.rules == RECOMMENDED_RULES
    assert list(value.weekly) == [0, 1, 2, 3, 4, 5, 6]


def test_the_default_dates_follow_the_day_in_india():
    # 20:00 UTC is already the next day in India.
    days = build_default_availability(datetime(2026, 12, 18, 20, 0, tzinfo=UTC)).unavailable[0]
    assert (days.from_, days.to) == ("2026-12-29", "2027-01-01")


def test_each_default_is_a_new_copy():
    now = datetime(2026, 12, 18, 10, 0, tzinfo=UTC)
    build_default_availability(now).rules.break_min = 5
    assert build_default_availability(now).rules.break_min == 15
    assert RECOMMENDED_RULES.break_min == 15


def test_it_accepts_the_default_availability():
    assert is_accepted(valid())


@pytest.mark.parametrize(
    "ranges",
    [
        [("10:00", "13:00"), ("13:00", "15:00")],  # touching
        [("13:00", "15:00"), ("10:00", "13:00")],  # touching, given in the other order
        [("10:00", "13:00"), ("12:00", "15:00")],  # overlapping
        [("10:00", "18:00"), ("11:00", "12:00")],  # one inside the other
        [("12:00", "12:00")],  # does not end after it starts
        [("13:00", "12:00")],
        [("24:00", "24:30")],
        [("9:00", "10:00")],
        [("10:60", "11:00")],
        [("10:00", "11:00\n")],
        [("१०:00", "11:00")],  # digits of another alphabet
    ],
)
def test_it_rejects_bad_hours(ranges):
    assert not is_accepted(with_monday(*ranges))


def test_it_accepts_ranges_in_any_order_and_any_number_of_them():
    ranges = [(f"{hour:02}:00", f"{hour:02}:30") for hour in reversed(range(24))]
    assert is_accepted(with_monday(*ranges))
    assert is_accepted(with_monday(("00:00", "23:59")))


@pytest.mark.parametrize("day", ["0", "3", "6"])
def test_all_seven_days_must_be_there(day):
    value = valid()
    del value["weekly"][day]
    assert not is_accepted(value)


def test_other_keys_in_the_week_are_dropped():
    value = valid()
    value["weekly"] |= {"7": "nonsense", "monday": []}
    assert list(Availability.model_validate(value).weekly) == [0, 1, 2, 3, 4, 5, 6]


@pytest.mark.parametrize("weekly", [None, [], "week", {"00": []}])
def test_a_week_that_is_not_seven_days_is_rejected(weekly):
    assert not is_accepted(valid() | {"weekly": weekly})


def test_days_off_may_be_a_single_day():
    assert is_accepted(with_days_off(to="2026-12-20"))


@pytest.mark.parametrize(
    "changes",
    [
        {"to": "2026-12-19"},  # ends before it starts
        {"to": "2026-12-32"},  # only the last day does not exist
        {"id": ""},
        {"id": 5},
        {"note": None},
        {"from": "20-12-2026"},
        {"from": "2026-12-20\n"},
        {"to": "2026-1-1"},
    ],
)
def test_it_rejects_bad_days_off(changes):
    assert not is_accepted(with_days_off(**changes))


@pytest.mark.parametrize("day", ["2026-02-31", "2026-04-31", "2026-13-01", "2026-12-00", "2027-02-29"])
def test_it_rejects_a_date_that_does_not_exist(day):
    assert not is_accepted(with_days_off(**{"from": day, "to": day}))


def test_it_accepts_29_february_in_a_leap_year():
    assert is_accepted(with_days_off(**{"from": "2028-02-29", "to": "2028-02-29"}))


def test_a_note_is_trimmed_and_has_no_length_limit():
    value = Availability.model_validate(with_days_off(note="  " + "a" * 5000 + " \n"))
    assert value.unavailable[0].note == "a" * 5000


@pytest.mark.parametrize("name", ["breakMin", "noticeHours", "bookAheadDays"])
def test_each_rule_accepts_its_dropdown_choices_only(name):
    def with_rule(rule_value):
        value = valid()
        value["rules"][name] = rule_value
        return value

    choices = RULE_OPTIONS[to_snake(name)]
    assert all(is_accepted(with_rule(choice)) for choice in choices)
    for bad in [choices[0] + 1, 0, -choices[0], str(choices[0]), True, None]:
        assert not is_accepted(with_rule(bad)), bad


def test_the_dropdown_choices_are_the_websites():
    assert RULE_OPTIONS == {
        "break_min": [5, 10, 15, 30],
        "notice_hours": [2, 12, 24, 48],
        "book_ahead_days": [7, 14, 30, 60, 90],
    }


@pytest.mark.parametrize("time_zone", ["UTC", "asia/kolkata", "", None])
def test_it_rejects_any_other_time_zone(time_zone):
    assert not is_accepted(valid() | {"timeZone": time_zone})
