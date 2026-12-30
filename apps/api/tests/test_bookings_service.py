"""The rules of the bookings. Each test passes its own time, so no test has to wait."""

from datetime import UTC, datetime, timedelta

import pytest

from app.availability.defaults import build_default_availability
from app.availability.repository import save_availability
from app.bookings.demo_bookings import build_demo_bookings
from app.bookings.repository import change_status, find_booking
from app.bookings.schemas import DeclineInput
from app.bookings.service import (
    accept_request,
    cancel_call,
    cancel_upcoming,
    confirm_time,
    decline_request,
    get_overview,
    reset_demo,
    undo_decline,
)
from app.db import query
from app.errors import AppError

NOW = datetime(2026, 12, 19, 6, 2, 30, tzinfo=UTC)
AFTER_THE_DEADLINE = NOW + timedelta(hours=40, milliseconds=1)  # of Rohan's request, made 8 hours before NOW
DECLINE = DeclineInput(reason="not-available", message="", send_booking_link=True)
UNKNOWN_ID = "00000000-0000-7000-8000-000000000000"


def create_user(email="creator@example.com"):
    return query("INSERT INTO users (email) VALUES ($1) RETURNING id", [email])[0]["id"]


@pytest.fixture
def user_id():
    return create_user()


def ids(calls):
    return [call.id for call in calls]


def names(calls):
    return [call.person.name for call in calls]


def assert_error(raised, status, code):
    assert (raised.value.status, raised.value.code) == (status, code)


def test_the_first_overview_adds_2_requests_and_3_upcoming_calls(user_id):
    overview = get_overview(user_id, NOW)
    assert names(overview.requests) == ["Priya Sharma", "Rohan Mehta"]
    assert names(overview.upcoming) == ["Kabir Singh", "Ananya Rao", "Meera Iyer"]
    assert overview.is_set_up is False
    assert overview.requests[0].other_requests_for_slot == 1
    for call in overview.requests + overview.upcoming:
        assert (call.priority, call.new_time_to_confirm) == ("normal", False)


@pytest.mark.parametrize(
    ("now", "starts_at"),
    [
        pytest.param("06:02:30", "06:20:00", id="rounds up to the next mark"),
        pytest.param("06:05:00", "06:20:00", id="a mark stays"),
        pytest.param("06:05:01", "06:25:00", id="never less than 15 minutes"),
    ],
)
def test_kabir_starts_on_a_5_minute_mark_at_least_15_minutes_from_now(now, starts_at):
    kabir = build_demo_bookings(datetime.fromisoformat(f"2026-12-19T{now}Z"))[2]
    assert kabir.person_name == "Kabir Singh"
    assert kabir.starts_at == datetime.fromisoformat(f"2026-12-19T{starts_at}Z")


def test_accept_moves_a_request_to_upcoming(user_id):
    priya = get_overview(user_id, NOW).requests[0]
    accept_request(user_id, priya.id, NOW)
    after = get_overview(user_id, NOW)
    assert priya.id not in ids(after.requests)
    assert priya.id in ids(after.upcoming)


def test_decline_then_undo_restores_the_request(user_id):
    rohan = get_overview(user_id, NOW).requests[1]
    decline_request(user_id, rohan.id, DECLINE, NOW)
    assert rohan.id not in ids(get_overview(user_id, NOW).requests)
    undo_decline(user_id, rohan.id, NOW)
    assert rohan.id in ids(get_overview(user_id, NOW).requests)


def test_undo_brings_a_request_back_as_it_was_even_after_its_deadline(user_id):
    rohan = get_overview(user_id, NOW).requests[1]
    decline_request(user_id, rohan.id, DECLINE, NOW)
    undo_decline(user_id, rohan.id, AFTER_THE_DEADLINE)
    assert rohan in get_overview(user_id, AFTER_THE_DEADLINE).requests
    accept_request(user_id, rohan.id, AFTER_THE_DEADLINE)
    assert rohan.id in ids(get_overview(user_id, AFTER_THE_DEADLINE).upcoming)


def test_undo_clears_the_answer(user_id):
    rohan = get_overview(user_id, NOW).requests[1]
    decline_request(user_id, rohan.id, DECLINE, NOW)
    undo_decline(user_id, rohan.id, NOW)
    [row] = query("SELECT decline_reason, decline_message, send_booking_link FROM bookings WHERE id = $1", [rohan.id])
    assert row == {"decline_reason": None, "decline_message": None, "send_booking_link": None}


def test_moves_from_the_wrong_status_are_conflicts(user_id):
    priya = get_overview(user_id, NOW).requests[0]
    with pytest.raises(AppError) as not_declined:
        undo_decline(user_id, priya.id, NOW)
    assert_error(not_declined, 409, "BOOKING_STATUS_CONFLICT")

    decline_request(user_id, priya.id, DECLINE, NOW)
    with pytest.raises(AppError) as already_declined:
        accept_request(user_id, priya.id, NOW)
    assert_error(already_declined, 409, "BOOKING_STATUS_CONFLICT")


def test_the_update_checks_the_status_again(user_id):
    """The status can change after the service has read it."""
    priya = get_overview(user_id, NOW).requests[0]
    assert change_status(user_id, priya.id, "pending", "accepted", NOW) is True
    assert change_status(user_id, priya.id, "pending", "declined", NOW) is False
    assert find_booking(user_id, priya.id).status == "accepted"


def test_an_unknown_booking_and_one_of_another_creator_are_not_found(user_id):
    priya = get_overview(user_id, NOW).requests[0]
    other_user_id = create_user("other@example.com")
    for owner, booking_id in [(user_id, UNKNOWN_ID), (other_user_id, priya.id)]:
        with pytest.raises(AppError) as not_found:
            accept_request(owner, booking_id, NOW)
        assert_error(not_found, 404, "NOT_FOUND")
        with pytest.raises(AppError) as not_found:
            confirm_time(owner, booking_id)
        assert_error(not_found, 404, "NOT_FOUND")


def test_a_request_expires_48_hours_after_it_was_made(user_id):
    rohan = get_overview(user_id, NOW).requests[1]
    deadline = NOW + timedelta(hours=40)
    assert rohan.id in ids(get_overview(user_id, deadline - timedelta(milliseconds=1)).requests)
    assert rohan.id not in ids(get_overview(user_id, deadline).requests)
    with pytest.raises(AppError) as expired:
        accept_request(user_id, rohan.id, deadline)
    assert_error(expired, 409, "BOOKING_STATUS_CONFLICT")


def test_a_request_expires_2_hours_before_the_call_if_that_is_sooner(user_id):
    rohan = get_overview(user_id, NOW).requests[1]
    query("UPDATE bookings SET starts_at = $2 WHERE id = $1", [rohan.id, NOW + timedelta(hours=5)])
    deadline = NOW + timedelta(hours=3)
    assert rohan.id in ids(get_overview(user_id, deadline - timedelta(milliseconds=1)).requests)
    assert rohan.id not in ids(get_overview(user_id, deadline).requests)


def test_a_call_leaves_the_overview_when_it_ends_and_cannot_be_cancelled_then(user_id):
    kabir = get_overview(user_id, NOW).upcoming[0]
    end = kabir.starts_at + timedelta(minutes=30)
    assert kabir.id in ids(get_overview(user_id, end - timedelta(milliseconds=1)).upcoming)
    assert kabir.id not in ids(get_overview(user_id, end).upcoming)
    with pytest.raises(AppError) as ended:
        cancel_call(user_id, kabir.id, end)
    assert_error(ended, 409, "BOOKING_STATUS_CONFLICT")


def test_changes_are_still_there_the_next_day(user_id):
    priya = get_overview(user_id, NOW).requests[0]
    accept_request(user_id, priya.id, NOW)
    next_day = get_overview(user_id, NOW + timedelta(days=1))
    assert priya.id in ids(next_day.upcoming)
    assert "Kabir Singh" not in names(next_day.upcoming)


def test_reset_demo_brings_the_demo_back_for_this_creator_only(user_id):
    other_user_id = create_user("other@example.com")
    others = get_overview(other_user_id, NOW)
    get_overview(user_id, NOW)
    cancel_upcoming(user_id, NOW)
    reset_demo(user_id, NOW)
    reset = get_overview(user_id, NOW)
    assert (len(reset.requests), len(reset.upcoming)) == (2, 3)
    assert get_overview(other_user_id, NOW) == others


def test_cancel_upcoming_leaves_requests_ended_calls_and_other_creators_alone(user_id):
    other_user_id = create_user("other@example.com")
    others = get_overview(other_user_id, NOW)
    first = get_overview(user_id, NOW)
    kabir = first.upcoming[0]
    after_kabir = kabir.starts_at + timedelta(minutes=30)

    cancel_upcoming(user_id, after_kabir)
    after = get_overview(user_id, after_kabir)
    assert after.upcoming == []
    assert after.requests == first.requests
    assert find_booking(user_id, kabir.id).status == "accepted"
    assert get_overview(other_user_id, NOW) == others


def test_is_set_up_follows_the_saved_availability(user_id):
    assert get_overview(user_id, NOW).is_set_up is False
    save_availability(user_id, build_default_availability(NOW))
    assert get_overview(user_id, NOW).is_set_up is True
