"""Asks the agent through the API. Only the language model is fake: it takes the steps that a test gives it."""

import json
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta

import pytest
from anyio.from_thread import start_blocking_portal

from ai.agent.calendar_agent import STOPPED
from ai.model.llm_client import ChatMessage, ModelReply
from ai.model.open_ai_style_client import read_answer
from ai.model.post_json import ModelUnavailableError
from app.agent import service
from app.db import query
from app.ist_time import ist_date_string, ist_wall_clock
from app.schemas import to_js_time

URL = "/api/agent/requests"
DAY = ist_date_string(datetime.now(UTC), 20)
ADD_SHOOT = {"tool": "create_event", "input": {"title": "Shoot", "type": "shoot", "date": DAY, "start": "15:00"}}


def answer(text):
    return {"tool": "answer", "input": {"text": text}}


def add(**changes):
    return {"tool": "create_event", "input": ADD_SHOOT["input"] | changes}


class FakeLlm:
    """Writes the steps we choose, one after the other. An error in the list is raised."""

    def __init__(self, steps):
        self.steps = list(steps)
        self.prompts = []

    def ask(self, prompt, answer_type, on_reply=None):
        self.prompts.append(prompt)
        step = self.steps.pop(0)
        if isinstance(step, Exception):
            raise step
        text = json.dumps(step)
        on_reply(ModelReply(text=text, tokens=50))
        return read_answer(text, answer_type)  # the real check, so a wrong step gives the real error


@pytest.fixture
def model_takes(monkeypatch):
    def start(*steps):
        llm = FakeLlm(steps)
        monkeypatch.setattr(service.agent, "llm", llm)
        return llm

    return start


def sign_up(client, email="creator@example.com"):
    client.post("/api/auth/register", json={"email": email, "password": "Creator@123"})
    return client


@pytest.fixture
def signed_in(new_client):
    return sign_up(new_client())


def ask(client, message=f"Add a shoot on {DAY} at 3 PM", **more):
    return client.post(URL, json={"message": message, **more})


def at(time_of_day):
    return to_js_time(datetime.fromisoformat(f"{DAY}T{time_of_day}:00+05:30"))


def times(start, end):
    return {"startsAt": at(start), "endsAt": at(end)}


def saved_runs():
    return query("SELECT status, rounds, tokens FROM agent_runs ORDER BY id")


def test_it_needs_a_session_and_a_message_and_does_not_call_the_model_without_them(new_client, signed_in, model_takes):
    llm = model_takes()
    assert ask(new_client()).status_code == 401
    turn = {"message": "Add a shoot", "reply": "Which day?"}
    for response in (
        ask(signed_in, " "),
        ask(signed_in, "a" * 301),
        ask(signed_in, 5),
        signed_in.post(URL, json={}),
        ask(signed_in, previous=None),
        ask(signed_in, previous={"message": "Add a shoot"}),
        ask(signed_in, previous=turn | {"message": "a" * 301}),
        ask(signed_in, previous=turn | {"reply": "a" * 2001}),
    ):
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "VALIDATION_FAILED"
    assert llm.prompts == []
    assert saved_runs() == []


def test_it_adds_an_event_of_one_hour_reports_it_and_undo_removes_it(signed_in, model_takes):
    model_takes(ADD_SHOOT, answer("I added your shoot."))
    response = ask(signed_in)
    assert response.status_code == 200
    body = response.json()
    assert body == {
        "requestId": body["requestId"],
        "reply": "I added your shoot.",
        "changes": [{"kind": "event", "title": "Shoot", "before": None, "after": times("15:00", "16:00")}],
        "clashes": [],
        "confirmations": [],
    }
    assert saved_runs() == [{"status": "finished", "rounds": 2, "tokens": 100}]

    undone = signed_in.post(f"{URL}/{body['requestId']}/undo")
    assert undone.status_code == 200
    assert undone.json() == {"leftAlone": []}
    assert signed_in.get("/api/events").json()["events"] == []


def test_it_flags_a_clash_and_shows_one_line_for_an_event_that_changed_twice(signed_in, model_takes):
    model_takes(ADD_SHOOT, answer("Added."))
    ask(signed_in)

    model_takes(
        {"tool": "list_schedule", "input": {"period": DAY}},
        {"tool": "move_event", "input": {"name": "event-1", "date": DAY, "start": "10:00"}},
        add(title="Dentist", start="10:30"),
        {"tool": "move_event", "input": {"name": "event-1", "date": DAY, "start": "10:15"}},
        {"tool": "cancel", "input": {"name": "event-1"}},
        answer("Done."),
    )
    body = ask(signed_in).json()
    assert body["changes"] == [
        {"kind": "event", "title": "Shoot", "before": times("15:00", "16:00"), "after": times("10:15", "11:15")},
        {"kind": "event", "title": "Dentist", "before": None, "after": times("10:30", "11:30")},
    ]
    [shoot, _] = signed_in.get("/api/events").json()["events"]  # nothing is deleted before the Yes
    [clash] = body["clashes"]
    assert (clash["id"], clash["title"], clash["withTitle"]) == (shoot["id"], "Shoot", "Dentist")
    assert body["confirmations"] == [
        {"action": "delete_event", "id": shoot["id"], "title": "Shoot", **times("10:15", "11:15")}
    ]


def test_only_clashes_about_this_request_are_in_the_answer(signed_in, model_takes):
    for title in ["Reel", "Dentist"]:
        signed_in.post("/api/events", json={"title": title, "type": "shoot", **times("10:00", "11:00")})
    assert len(signed_in.get("/api/events").json()["clashes"]) == 1
    model_takes(ADD_SHOOT, answer("Added."))
    assert ask(signed_in).json()["clashes"] == []


def test_a_change_of_the_weekly_hours_has_no_times(signed_in, model_takes):
    model_takes(
        {"tool": "set_weekly_hours", "input": {"weekdays": ["monday"], "ranges": []}},
        answer("You are off on Mondays."),
    )
    assert ask(signed_in, "I am off on Mondays").json()["changes"] == [
        {"kind": "availability", "title": "Your weekly hours and days off", "before": None, "after": None}
    ]


def test_a_failed_request_does_not_count(signed_in, model_takes):
    model_takes(ModelUnavailableError("off"))
    response = ask(signed_in)
    assert (response.status_code, response.json()["error"]["code"]) == (503, "AI_UNAVAILABLE")
    model_takes(RuntimeError("a bug"))
    assert ask(signed_in).status_code == 500
    assert saved_runs() == [{"status": "failed", "rounds": None, "tokens": None}] * 2


def test_when_the_model_fails_halfway_the_creator_sees_what_changed_and_can_undo_it(signed_in, model_takes):
    model_takes(ADD_SHOOT, ModelUnavailableError("off"))
    body = ask(signed_in).json()
    assert body["reply"] == STOPPED
    assert [change["title"] for change in body["changes"]] == ["Shoot"]
    assert saved_runs() == [{"status": "stopped", "rounds": 2, "tokens": 50}]

    signed_in.post(f"{URL}/{body['requestId']}/undo")
    assert signed_in.get("/api/events").json()["events"] == []


def test_20_requests_a_day_are_allowed_for_each_account(new_client, signed_in, model_takes):
    query("INSERT INTO agent_runs (creator_id, status) SELECT id, 'finished' FROM users, generate_series(1, 19)")
    query("INSERT INTO agent_runs (creator_id, status) SELECT id, 'failed' FROM users")

    # Two at once, but only one place is left.
    model_takes(answer("Hi."), answer("Hi."))
    with ThreadPoolExecutor() as threads:
        both = list(threads.map(ask, [signed_in, signed_in]))
    assert sorted(response.status_code for response in both) == [200, 429]
    [refused] = [response for response in both if response.status_code == 429]
    assert refused.json()["error"] == {
        "code": "DAILY_LIMIT",
        "message": "You have used your 20 requests for today. Please try again tomorrow.",
    }

    model_takes(answer("Hi."))
    assert ask(sign_up(new_client(), "other@example.com")).status_code == 200


@pytest.mark.parametrize(("since_midnight", "status"), [(timedelta(seconds=-1), 200), (timedelta(0), 429)])
def test_a_day_starts_at_midnight_in_india(signed_in, model_takes, since_midnight, status):
    midnight = ist_wall_clock(datetime.now(UTC), 0, "00:00")
    query(
        "INSERT INTO agent_runs (creator_id, started_at) SELECT id, $1 FROM users, generate_series(1, 20)",
        [midnight + since_midnight],
    )
    model_takes(answer("Hi."))
    assert ask(signed_in).status_code == status


def test_the_previous_message_gives_a_short_answer_its_meaning(signed_in, model_takes):
    llm = model_takes(ADD_SHOOT, answer("Added."))
    # "at 3 PM" names no day, so the model could only write "unknown" if this were not a follow-up.
    body = ask(signed_in, " at 3 PM ", previous={"message": f"Add a shoot on {DAY}", "reply": "What time?"}).json()
    assert len(body["changes"]) == 1
    assert llm.prompts[0].message == "at 3 PM"
    assert llm.prompts[0].earlier == [
        ChatMessage("user", f"Add a shoot on {DAY}"),
        ChatMessage("assistant", "What time?"),
    ]


def test_without_a_previous_message_the_model_keeps_to_the_words_of_this_one(signed_in, model_takes):
    model_takes(ADD_SHOOT, answer("Which day?"))  # the model makes up a day, and that is refused
    assert ask(signed_in, "Add a shoot at 3 PM").json()["changes"] == []


def test_10_messages_a_minute_are_allowed_together_with_the_documents_chat(new_client, signed_in, model_takes):
    model_takes(*[answer("Hi.")] * 9)
    # Signed-out visitors are refused before the limit, so they don't use it up.
    assert ask(new_client()).status_code == 401
    assert signed_in.post("/api/documents/ask", json={}).status_code == 400
    assert [ask(signed_in).status_code for _ in range(9)] == [200] * 9
    # The limit comes before the check of the body.
    assert ask(signed_in, "").status_code == 429


def test_a_slow_model_does_not_block_the_rest(signed_in, monkeypatch):
    class SlowLlm(FakeLlm):
        def ask(self, *args):
            step = super().ask(*args)
            time.sleep(2)
            return step

    llm = SlowLlm([answer("Hi.")])
    monkeypatch.setattr(service.agent, "llm", llm)
    # A portal is the event loop that answers the requests. Both share one here, as in a real server.
    # Otherwise the test client starts a new one for each request, and nothing could ever block.
    with start_blocking_portal() as portal, ThreadPoolExecutor() as threads:
        signed_in.portal = portal
        slow_answer = threads.submit(ask, signed_in)
        while not llm.prompts and not slow_answer.done():
            time.sleep(0.01)

        start = time.monotonic()
        assert signed_in.get("/api/me").status_code == 200
        assert time.monotonic() - start < 1
        assert not slow_answer.done()
        assert slow_answer.result().json()["reply"] == "Hi."
        signed_in.portal = None
