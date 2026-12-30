from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest

from app.db import query
from app.schemas import to_js_time

URL = "/api/events"
BOOKINGS_URL = "/api/bookings"
UNKNOWN_ID = "00000000-0000-7000-8000-000000000000"


def sign_up(client, email="creator@example.com"):
    client.post("/api/auth/register", json={"email": email, "password": "Creator@123"})
    return client


@pytest.fixture
def signed_in(new_client):
    return sign_up(new_client())


def in_hours(hours):
    return to_js_time(datetime.now(UTC) + timedelta(hours=hours))


def shoot(**changes):
    event = {"title": "Studio shoot", "type": "shoot", "startsAt": in_hours(200), "endsAt": in_hours(202)}
    return event | changes


def test_it_needs_a_session(new_client):
    client = new_client()
    assert client.get(URL).status_code == 401
    assert client.post(URL, json=shoot()).status_code == 401
    assert client.put(f"{URL}/{UNKNOWN_ID}", json=shoot()).status_code == 401
    assert client.delete(f"{URL}/{UNKNOWN_ID}").status_code == 401


def test_sign_in_is_checked_before_the_id_and_the_body(new_client):
    assert new_client().put(f"{URL}/not-an-id", json={}).status_code == 401


def test_it_adds_changes_and_deletes_an_event(signed_in):
    sent = shoot()
    added = signed_in.post(URL, json=sent)
    assert added.status_code == 201
    [event] = added.json()["events"]
    assert event == sent | {"id": event["id"], "priority": "normal", "movedFrom": None}

    changed = signed_in.put(f"{URL}/{event['id']}", json=shoot(title="Beach shoot", priority="high"))
    assert changed.status_code == 200
    [after] = changed.json()["events"]
    assert (after["id"], after["title"], after["priority"]) == (event["id"], "Beach shoot", "high")
    assert signed_in.get(URL).json() == changed.json()

    deleted = signed_in.delete(f"{URL}/{event['id']}")
    assert deleted.status_code == 200
    assert deleted.json() == {"events": [], "clashes": []}


def assert_refused(res):
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "VALIDATION_FAILED"


@pytest.mark.parametrize(
    "change",
    [
        {"title": " "},
        {"title": "x" * 81},
        {"title": 5},
        {"type": "party"},
        {"priority": "urgent"},
        {"priority": None},
        {"startsAt": "tomorrow"},
        {"endsAt": None},
    ],
)
def test_it_refuses_wrong_values(signed_in, change):
    assert_refused(signed_in.post(URL, json=shoot(**change)))
    assert query("SELECT id FROM events") == []


def test_it_refuses_an_event_that_ends_as_it_starts_or_is_over(signed_in):
    start = in_hours(200)
    assert_refused(signed_in.post(URL, json=shoot(startsAt=start, endsAt=start)))
    over = signed_in.post(URL, json=shoot(startsAt=in_hours(-3), endsAt=in_hours(-1)))
    assert_refused(over)
    assert over.json()["error"]["message"] == "This event is already over"


def test_an_id_that_is_not_an_id_is_400(signed_in):
    assert_refused(signed_in.delete(f"{URL}/not-an-id"))
    assert_refused(signed_in.put(f"{URL}/not-an-id", json=shoot()))


@pytest.mark.parametrize("starts_at", ["2027-01-05T10:00:00", 1799143200, "tomorrow"])
def test_a_time_needs_a_date_a_time_and_a_zone(signed_in, starts_at):
    event = {"title": "Shoot", "type": "shoot", "startsAt": starts_at, "endsAt": "2027-01-05T12:00:00Z"}
    assert signed_in.post("/api/events", json=event).status_code == 400


# The website's own check (Zod) refuses these too.
@pytest.mark.parametrize(
    "starts_at",
    [
        "1799143200",
        "2097-01-05",
        "2097-01-05 10:00:00Z",
        "2097-01-05T10:00Z",
        "2097-01-05T10:00:00z",
        "2097-01-05T10:00:00+0530",
        "2097-01-05T10:00:00Z\n",
        "2097-02-29T10:00:00Z",
        "2097-01-05T24:00:00Z",
        "2097-01-05T10:00:60Z",
        "2097-01-05T10:00:00+05:60",
        "2097-01-05T10:00:00+24:00",
    ],
)
def test_a_time_in_another_format_is_refused(signed_in, starts_at):
    assert_refused(signed_in.post(URL, json=shoot(startsAt=starts_at, endsAt="2097-03-05T12:00:00Z")))


# Python can't count past the year 9999, and one such event would break the page for good.
@pytest.mark.parametrize("ends_at", ["9999-12-31T23:59:00Z", "9999-12-31T23:59:00-05:30"])
def test_a_year_that_python_cannot_count_with_is_refused(signed_in, ends_at):
    assert_refused(signed_in.post(URL, json=shoot(endsAt=ends_at)))
    assert_refused(signed_in.post(URL, json=shoot(startsAt="0001-01-01T00:00:00+05:30")))


def test_very_long_events_do_not_break_the_page(signed_in):
    forever = shoot(startsAt="0002-01-01T00:00:00Z", endsAt="9998-12-31T00:00:00Z")
    signed_in.post(URL, json=forever)
    assert signed_in.post(URL, json=forever | {"title": "Too"}).status_code == 201
    [clash] = signed_in.get(URL).json()["clashes"]
    assert (clash["freeSlot"], clash["movesAt"]) == (None, None)


def test_times_are_answered_in_utc_and_the_title_is_trimmed(signed_in):
    sent = shoot(title="  Shoot ", startsAt="2097-01-05T10:00:00+05:30", endsAt="2097-01-05T12:00:00.5+05:30")
    [event] = signed_in.post(URL, json=sent).json()["events"]
    assert event["title"] == "Shoot"
    assert event["startsAt"] == "2097-01-05T04:30:00.000Z"
    assert event["endsAt"] == "2097-01-05T06:30:00.500Z"


def test_one_creator_cannot_see_change_delete_or_move_anothers_events(new_client):
    owner = sign_up(new_client(), "owner@example.com")
    other = sign_up(new_client(), "other@example.com")
    owners = owner.post(URL, json=shoot()).json()
    address = f"{URL}/{owners['events'][0]['id']}"

    assert other.get(URL).json()["events"] == []
    assert other.put(address, json=shoot(title="Mine now")).status_code == 404
    assert other.delete(address).status_code == 404
    assert other.post(URL, json=shoot(priority="high")).json()["clashes"] == []
    assert owner.get(URL).json() == owners


def test_changing_only_the_title_keeps_its_place_in_the_queue(signed_in):
    event = shoot()
    first = signed_in.post(URL, json=event).json()["events"][0]
    signed_in.post(URL, json=event | {"title": "Dentist"})
    changed = signed_in.put(f"{URL}/{first['id']}", json=event | {"title": "Renamed"})
    [clash] = changed.json()["clashes"]
    assert (clash["title"], clash["withTitle"]) == ("Dentist", "Renamed")


def test_changing_the_time_puts_it_at_the_end_of_the_queue(signed_in):
    event = shoot()
    first = signed_in.post(URL, json=event).json()["events"][0]
    signed_in.post(URL, json=event | {"title": "Dentist"})
    changed = signed_in.put(f"{URL}/{first['id']}", json=event | {"endsAt": in_hours(203)})
    [clash] = changed.json()["clashes"]
    assert (clash["title"], clash["withTitle"]) == ("Studio shoot", "Dentist")


def test_an_unanswered_clash_is_settled_once_even_with_two_page_loads(signed_in):
    event = shoot()
    signed_in.post(URL, json=event)
    [clash] = signed_in.post(URL, json=event | {"title": "Dentist"}).json()["clashes"]
    query("UPDATE events SET time_set_at = time_set_at - interval '31 minutes'")

    with ThreadPoolExecutor() as threads:
        list(threads.map(signed_in.get, [BOOKINGS_URL, URL]))
    after = signed_in.get(URL).json()
    assert after["clashes"] == []
    [dentist] = [one for one in after["events"] if one["title"] == "Dentist"]
    assert dentist["startsAt"] == clash["freeSlot"]["startsAt"]
    assert dentist["endsAt"] == clash["freeSlot"]["endsAt"]
    assert dentist["movedFrom"] == event["startsAt"]


def test_reset_demo_deletes_the_events_of_this_creator_only(new_client, signed_in):
    other = sign_up(new_client(), "other@example.com")
    others = other.post(URL, json=shoot()).json()
    signed_in.post(URL, json=shoot())
    signed_in.post(f"{BOOKINGS_URL}/reset-demo")
    assert signed_in.get(URL).json() == {"events": [], "clashes": []}
    assert other.get(URL).json() == others


def find_call(overview, call_id):
    [call] = [one for one in overview["upcoming"] if one["id"] == call_id]
    return call


def hours_after(js_time, hours):
    return to_js_time(datetime.fromisoformat(js_time) + timedelta(hours=hours))


def test_a_high_priority_event_moves_a_booked_call_which_then_needs_a_new_yes(new_client, signed_in):
    upcoming = signed_in.get(BOOKINGS_URL).json()["upcoming"]
    [meera] = [call for call in upcoming if call["person"]["name"] == "Meera Iyer"]
    end = hours_after(meera["startsAt"], 1)
    added = signed_in.post(URL, json=shoot(priority="high", startsAt=meera["startsAt"], endsAt=end)).json()
    assert added["events"][0]["startsAt"] == meera["startsAt"]

    moved = find_call(signed_in.get(BOOKINGS_URL).json(), meera["id"])
    assert moved["newTimeToConfirm"] is True
    assert moved["startsAt"] >= end

    confirm = f"{BOOKINGS_URL}/{meera['id']}/confirm-time"
    other = sign_up(new_client(), "other@example.com")
    assert other.post(confirm).status_code == 404
    confirmed = signed_in.post(confirm)
    assert confirmed.status_code == 200
    assert find_call(confirmed.json(), meera["id"]) == moved | {"newTimeToConfirm": False}


def test_accepting_a_request_over_a_high_priority_event_moves_the_call_too(signed_in):
    priya = signed_in.get(BOOKINGS_URL).json()["requests"][0]
    end = hours_after(priya["startsAt"], 0.5)
    signed_in.post(URL, json=shoot(priority="high", startsAt=priya["startsAt"], endsAt=end))
    accepted = signed_in.post(f"{BOOKINGS_URL}/{priya['id']}/accept").json()
    call = find_call(accepted, priya["id"])
    assert call["newTimeToConfirm"] is True
    assert call["startsAt"] != priya["startsAt"]


def add_call(status="accepted"):
    """A call at the time of the shoot, straight into the table."""
    [row] = query(
        """INSERT INTO bookings (creator_id, booker, person_name, person_handle, history, fan_since, mode, duration_min,
                                 price, starts_at, requested_at, message, full_message, status)
           SELECT id, 'fan', 'Meera Iyer', '@meera', '', '', 'video', 30, 500, $1, now(), '', '', $2 FROM users
           RETURNING id, starts_at""",
        [datetime.now(UTC) + timedelta(hours=200), status],
    )
    return row


def test_a_high_priority_event_moves_an_accepted_call_which_then_needs_a_new_yes(signed_in):
    call = add_call()
    event = shoot(priority="high", startsAt=to_js_time(call["starts_at"]))
    added = signed_in.post(URL, json=event).json()
    assert added["events"][0]["startsAt"] == event["startsAt"]
    assert added["clashes"] == []

    [moved] = query("SELECT starts_at, new_time_to_confirm FROM bookings")
    assert moved["new_time_to_confirm"] is True
    assert moved["starts_at"] >= datetime.fromisoformat(event["endsAt"]) + timedelta(minutes=30)


def test_a_call_that_is_not_accepted_is_not_in_the_way(signed_in):
    call = add_call(status="pending")
    assert signed_in.post(URL, json=shoot(priority="high")).json()["clashes"] == []
    assert query("SELECT starts_at FROM bookings") == [{"starts_at": call["starts_at"]}]


def test_an_event_over_a_call_with_the_same_priority_waits_and_names_the_call(signed_in):
    add_call()
    [clash] = signed_in.post(URL, json=shoot()).json()["clashes"]
    assert (clash["title"], clash["withTitle"]) == ("Studio shoot", "Call with Meera Iyer")
