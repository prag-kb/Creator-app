from concurrent.futures import ThreadPoolExecutor

import pytest

from app.db import query

URL = "/api/bookings"
UNKNOWN_ID = "00000000-0000-7000-8000-000000000000"
DECLINE = {"reason": "not-available", "message": "Travelling that day", "sendBookingLink": True}


def sign_up(client, email="creator@example.com"):
    client.post("/api/auth/register", json={"email": email, "password": "Creator@123"})
    return client


@pytest.fixture
def signed_in(new_client):
    return sign_up(new_client())


def ids(calls):
    return [call["id"] for call in calls]


def count_bookings():
    return query("SELECT count(*) AS count FROM bookings")[0]["count"]


def find_status(booking_id):
    return query("SELECT status FROM bookings WHERE id = $1", [booking_id])[0]["status"]


def assert_error(res, status, code):
    assert res.status_code == status
    assert res.json()["error"]["code"] == code


def test_it_needs_a_session(new_client):
    client = new_client()
    assert client.get(URL).status_code == 401
    for action in ["cancel-upcoming", "reset-demo"]:
        assert client.post(f"{URL}/{action}").status_code == 401
    for action in ["accept", "decline", "undo-decline", "confirm-time", "cancel"]:
        # The id is wrong too, but the session is checked first.
        assert client.post(f"{URL}/not-an-id/{action}").status_code == 401


def test_the_first_load_adds_the_demo_bookings_from_figma(signed_in):
    res = signed_in.get(URL)
    assert res.status_code == 200
    overview = res.json()
    assert overview["isSetUp"] is False
    assert [request["person"]["name"] for request in overview["requests"]] == ["Priya Sharma", "Rohan Mehta"]
    assert len(overview["upcoming"]) == 3
    assert overview["stats"]["earnedThisMonth"] == 24300


def test_the_answer_has_exactly_the_fields_the_website_expects(signed_in):
    overview = signed_in.get(URL).json()
    call_fields = ["id", "booker", "person", "mode", "durationMin", "price", "startsAt", "priority", "newTimeToConfirm"]
    request_fields = ["history", "fanSince", "requestedAt", "message", "fullMessage", "otherRequestsForSlot"]
    assert list(overview) == ["isSetUp", "requests", "upcoming", "stats"]
    assert list(overview["upcoming"][0]) == call_fields
    assert list(overview["requests"][0]) == call_fields + request_fields
    assert overview["requests"][0]["person"] == {
        "name": "Priya Sharma",
        "handle": "@priya.wellness",
        "avatarUrl": None,
    }
    assert overview["stats"] == {
        "totalAudioCalls": 1000,
        "totalBookings": 1240,
        "totalVideoCalls": 212,
        "totalLiveStreams": 28,
        "weeklyChange": {"audio": 12, "bookings": 18, "video": 5, "live": 2},
        "earnedThisMonth": 24300,
        "earnedChangePct": 18,
    }


def test_two_first_loads_at_once_add_the_demo_once(signed_in):
    with ThreadPoolExecutor() as threads:
        list(threads.map(signed_in.get, [URL, URL]))
    assert count_bookings() == 5


def test_accept_decline_undo_and_cancel_upcoming(signed_in):
    priya, rohan = signed_in.get(URL).json()["requests"]

    accepted = signed_in.post(f"{URL}/{priya['id']}/accept")
    assert accepted.status_code == 200
    assert priya["id"] in ids(accepted.json()["upcoming"])

    declined = signed_in.post(f"{URL}/{rohan['id']}/decline", json=DECLINE)
    assert declined.status_code == 200
    assert declined.json()["requests"] == []
    [stored] = query(
        "SELECT decline_reason, decline_message, send_booking_link FROM bookings WHERE id = $1", [rohan["id"]]
    )
    assert stored == {
        "decline_reason": "not-available",
        "decline_message": "Travelling that day",
        "send_booking_link": True,
    }

    undone = signed_in.post(f"{URL}/{rohan['id']}/undo-decline")
    assert undone.status_code == 200
    assert undone.json()["requests"] == [rohan]

    cancelled = signed_in.post(f"{URL}/cancel-upcoming")
    assert cancelled.status_code == 200
    assert cancelled.json()["upcoming"] == []


def test_one_call_is_cancelled_only_once_and_only_by_its_own_creator(new_client, signed_in):
    first, *others = signed_in.get(URL).json()["upcoming"]
    cancel = f"{URL}/{first['id']}/cancel"

    assert new_client().post(cancel).status_code == 401
    other = sign_up(new_client(), "other@example.com")
    assert other.post(cancel).status_code == 404

    cancelled = signed_in.post(cancel)
    assert cancelled.status_code == 200
    assert cancelled.json()["upcoming"] == others
    assert signed_in.post(cancel).status_code == 409


def test_undo_of_a_request_that_was_not_declined_is_409(signed_in):
    priya = signed_in.get(URL).json()["requests"][0]
    assert_error(signed_in.post(f"{URL}/{priya['id']}/undo-decline"), 409, "BOOKING_STATUS_CONFLICT")


def test_the_booking_of_another_creator_is_404(new_client):
    owner = sign_up(new_client(), "owner@example.com")
    other = sign_up(new_client(), "other@example.com")
    priya = owner.get(URL).json()["requests"][0]
    assert_error(other.post(f"{URL}/{priya['id']}/accept"), 404, "NOT_FOUND")
    assert find_status(priya["id"]) == "pending"


def test_an_id_that_is_not_an_id_is_400(signed_in):
    assert_error(signed_in.post(f"{URL}/not-an-id/accept"), 400, "VALIDATION_FAILED")


@pytest.mark.parametrize(
    "change",
    [
        {"message": "x" * 301},
        {"message": None},
        {"reason": "bored"},
        {"sendBookingLink": "true"},
        {"sendBookingLink": 1},
    ],
)
def test_a_wrong_answer_is_400_and_declines_nothing(signed_in, change):
    priya = signed_in.get(URL).json()["requests"][0]
    res = signed_in.post(f"{URL}/{priya['id']}/decline", json=DECLINE | change)
    assert_error(res, 400, "VALIDATION_FAILED")
    assert find_status(priya["id"]) == "pending"


def test_the_message_is_trimmed_before_it_is_counted(signed_in):
    priya = signed_in.get(URL).json()["requests"][0]
    answer = DECLINE | {"message": "  " + "x" * 300 + "  "}
    assert signed_in.post(f"{URL}/{priya['id']}/decline", json=answer).status_code == 200
    assert query("SELECT decline_message FROM bookings WHERE id = $1", [priya["id"]]) == [
        {"decline_message": "x" * 300}
    ]


def test_only_one_of_two_accepts_at_once_wins(signed_in):
    priya = signed_in.get(URL).json()["requests"][0]
    accept = f"{URL}/{priya['id']}/accept"
    with ThreadPoolExecutor() as threads:
        answers = list(threads.map(signed_in.post, [accept, accept]))
    assert sorted(res.status_code for res in answers) == [200, 409]


def test_reset_demo_adds_a_fresh_demo_once_even_when_clicked_twice(signed_in):
    first = signed_in.get(URL).json()
    signed_in.post(f"{URL}/cancel-upcoming")
    with ThreadPoolExecutor() as threads:
        reset, _ = threads.map(signed_in.post, [f"{URL}/reset-demo"] * 2)
    assert reset.status_code == 200
    assert len(reset.json()["upcoming"]) == 3
    assert reset.json()["upcoming"][0]["id"] != first["upcoming"][0]["id"]
    assert count_bookings() == 5


def test_confirming_the_time_of_a_request_that_is_not_accepted_yet_is_404(signed_in):
    priya = signed_in.get(URL).json()["requests"][0]
    assert_error(signed_in.post(f"{URL}/{priya['id']}/confirm-time"), 404, "NOT_FOUND")


def test_confirming_the_time_of_an_unknown_booking_is_404(signed_in):
    assert_error(signed_in.post(f"{URL}/{UNKNOWN_ID}/confirm-time"), 404, "NOT_FOUND")
