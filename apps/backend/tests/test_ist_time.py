from datetime import UTC, date, datetime

from app.ist_time import ist_date_string, ist_month_label, ist_wall_clock, sunday_based_weekday


def test_seed_uses_the_ist_calendar_day_at_19_00_utc():
    assert ist_date_string(datetime(2026, 12, 19, 19, 0, tzinfo=UTC)) == "2026-12-20"
    assert ist_date_string(datetime(2026, 12, 19, 18, 0, tzinfo=UTC)) == "2026-12-19"


def test_wall_clock_times_are_ist_not_server_time():
    at = datetime(2026, 12, 19, 10, 0, tzinfo=UTC)
    assert ist_wall_clock(at, 3, "16:00") == datetime(2026, 12, 22, 10, 30, tzinfo=UTC)


def test_month_labels_count_back_in_ist_months():
    assert ist_month_label(datetime(2026, 10, 5, 6, 0, tzinfo=UTC), 2) == "Aug 2026"
    assert ist_month_label(datetime(2026, 1, 15, 6, 0, tzinfo=UTC), 2) == "Nov 2025"


def test_late_evening_utc_is_the_next_day_in_india():
    assert ist_date_string(datetime(2026, 12, 29, 18, 29, tzinfo=UTC)) == "2026-12-29"
    assert ist_date_string(datetime(2026, 12, 29, 18, 30, tzinfo=UTC)) == "2026-12-30"


def test_sunday_is_0():
    assert sunday_based_weekday(date(2027, 1, 3)) == 0  # a Sunday
    assert sunday_based_weekday(date(2027, 1, 4)) == 1
