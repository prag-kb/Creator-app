import time
from datetime import UTC, datetime
from typing import Annotated, Literal

import pytest
from pydantic import BaseModel, Field, StrictInt, TypeAdapter, ValidationError

from ai.agent.calendar_agent import AgentResult, AgentTurn, CalendarAgent
from ai.agent.describe_tools import describe_tools
from ai.agent.ist_time import read_day, read_period
from ai.agent.tool import Tool
from ai.model.llm_client import ChatMessage, ModelReply
from ai.model.post_json import ModelUnavailableError, WrongFormatError

NOW = datetime(2026, 12, 28, 10, tzinfo=UTC)  # a Monday, 15:30 in India


def add(title: str) -> str:
    return f'{{"tool":"add","input":{{"title":"{title}"}}}}'


def answer(text: str) -> str:
    return f'{{"tool":"answer","input":{{"text":"{text}"}}}}'


class FakeLlm:
    """Writes the steps we choose, one after the other. An error in the list is raised.

    A pair is a text that the model wrote, and the error it led to.
    """

    def __init__(self, steps: list):
        self.steps = steps
        self.prompts = []

    def ask(self, prompt, answer_type, on_reply=None):
        step = self.steps[len(self.prompts)]
        self.prompts.append(prompt)
        if isinstance(step, tuple):
            written, step = step
            on_reply(ModelReply(text=written, tokens=100))
        if isinstance(step, Exception):
            raise step
        on_reply(ModelReply(text=step, tokens=100))
        return TypeAdapter(answer_type).validate_json(step)


class AddInput(BaseModel):
    title: str


class FakeToolbox:
    """Has one tool, and remembers what was added."""

    def __init__(self):
        self.tools = [Tool(name="add", description="Adds one", input_type=AddInput, action=lambda title: None)]
        self.added = []

    def run(self, name, tool_input):
        self.added.append(tool_input["title"])
        return {"saved": tool_input["title"]}


@pytest.fixture
def toolbox():
    return FakeToolbox()


def run_with(toolbox, steps: list, previous: AgentTurn | None = None) -> tuple[FakeLlm, AgentResult]:
    llm = FakeLlm(steps)
    return llm, CalendarAgent(llm).run("Add a shoot", toolbox, previous, NOW)


def test_it_runs_a_tool_shows_the_model_the_result_and_returns_its_answer(toolbox):
    llm, result = run_with(toolbox, [add("Shoot"), answer("I added it.")])
    assert result == AgentResult(reply="I added it.", rounds=2, tokens=200, is_finished=True)
    assert toolbox.added == ["Shoot"]
    assert "add(title) - Adds one" in llm.prompts[0].instructions
    assert "Now it is monday 2026-12-28, 15:30." in llm.prompts[0].instructions
    assert llm.prompts[0].earlier == []
    assert llm.prompts[1].message == 'Result: {"saved":"Shoot"}'
    assert llm.prompts[1].earlier == [ChatMessage("user", "Add a shoot"), ChatMessage("assistant", add("Shoot"))]


def test_it_does_not_run_the_same_step_twice_and_then_only_accepts_an_answer(toolbox):
    llm, result = run_with(toolbox, [add("Shoot"), add("Shoot"), answer("Done.")])
    assert (result.reply, result.rounds) == ("Done.", 3)
    assert toolbox.added == ["Shoot"]
    assert llm.prompts[2].message == "Every step is done. Use answer to tell the creator the result."
    with pytest.raises(ValidationError):
        run_with(toolbox, [add("Shoot"), add("Shoot"), add("Other")])


def test_it_lets_the_model_correct_a_step_in_the_wrong_format(toolbox):
    llm, result = run_with(toolbox, [WrongFormatError("title is missing"), add("Shoot"), answer("Done.")])
    assert (result.reply, result.rounds) == ("Done.", 3)
    assert llm.prompts[1].message == "This step could not be used. title is missing"


def test_the_wrong_step_stays_in_the_conversation(toolbox):
    llm, result = run_with(toolbox, [("add a shoot", WrongFormatError("not JSON")), add("Shoot"), answer("Done.")])
    wrong_turn = [ChatMessage("user", "Add a shoot"), ChatMessage("assistant", "add a shoot")]
    assert llm.prompts[1].earlier == wrong_turn
    assert llm.prompts[2].earlier == [
        *wrong_turn,
        ChatMessage("user", "This step could not be used. not JSON"),
        ChatMessage("assistant", add("Shoot")),
    ]
    assert result.tokens == 300  # a wrong step costs tokens too


def test_a_round_without_a_text_does_not_repeat_the_text_of_the_round_before(toolbox):
    llm, _ = run_with(toolbox, [add("Shoot"), WrongFormatError("no text"), answer("Done.")])
    assert llm.prompts[2].earlier[-1] == ChatMessage("assistant", "")


def test_the_model_can_read_every_sign_in_a_result(toolbox):
    llm, _ = run_with(toolbox, [add("Shoot for ₹500 – “café”"), answer("Done.")])
    assert llm.prompts[1].message == 'Result: {"saved":"Shoot for ₹500 – “café”"}'


def test_it_stops_after_8_rounds(toolbox):
    _, result = run_with(toolbox, [add(f"Shoot {number}") for number in range(20)])
    assert (result.rounds, result.is_finished) == (8, False)
    assert len(toolbox.added) == 8


def test_it_starts_no_new_round_after_110_seconds(toolbox, monkeypatch):
    clock = iter([0, 109, 110])  # at the start, before the first round and before the second one
    monkeypatch.setattr(time, "monotonic", lambda: next(clock))
    _, result = run_with(toolbox, [add("Shoot")])
    assert (result.rounds, result.is_finished) == (1, False)


def test_it_tells_the_creator_when_the_model_fails_after_a_change_and_fails_when_nothing_was_done(toolbox):
    _, result = run_with(toolbox, [add("Shoot"), ModelUnavailableError("off")])
    assert not result.is_finished
    assert "undo" in result.reply
    with pytest.raises(ModelUnavailableError, match="off"):
        run_with(toolbox, [ModelUnavailableError("off")])


def test_it_gives_the_previous_message_and_reply_to_the_model(toolbox):
    llm, _ = run_with(toolbox, [answer("Ok.")], AgentTurn(message="Add a shoot", reply="Which day?"))
    assert llm.prompts[0].earlier == [ChatMessage("user", "Add a shoot"), ChatMessage("assistant", "Which day?")]


def test_it_describes_a_tool_in_one_line():
    class TimeRange(BaseModel):
        start: Annotated[str, Field(description="HH:MM")]

    class PlanInput(BaseModel):
        days: list[Literal["monday", "friday"]] | None = None
        ranges: list[TimeRange]
        count: StrictInt

    plan = Tool(name="plan", description="Plans", input_type=PlanInput, action=lambda **fields: None)
    assert describe_tools([plan]) == (
        "plan(days?: list of monday|friday, ranges: list of {start: HH:MM}, count: number) - Plans"
    )


@pytest.mark.parametrize(
    ("word", "day"),
    [
        ("today", "2026-12-28"),
        ("tomorrow", "2026-12-29"),
        ("tuesday", "2026-12-29"),
        ("friday", "2027-01-01"),
        ("monday", "2027-01-04"),
        ("next tuesday", "2027-01-05"),
        ("2027-02-03", "2027-02-03"),
    ],
)
def test_it_works_out_the_date_for_a_word(word, day):
    assert read_day(word, NOW) == day  # NOW is Monday 28 December


def test_the_day_is_the_one_in_india():
    # Late on Sunday evening in London it is already Monday in India.
    assert read_day("tuesday", datetime(2026, 12, 27, 20, tzinfo=UTC)) == "2026-12-29"


def test_it_corrects_a_year_that_is_clearly_wrong():
    assert read_day("2026-01-05", NOW) == "2027-01-05"
    assert read_day("2025-12-30", NOW) == "2026-12-30"
    assert read_day("2026-12-20", NOW) == "2026-12-20"  # last week stays, and the tool says that it is over
    assert read_period("2026-01-05 to 2026-01-09", NOW) == ("2027-01-05", "2027-01-09")
    assert read_period("2026-12-30 to 2026-01-02", NOW) == ("2026-12-30", "2027-01-02")


def test_a_year_is_wrong_when_the_date_is_183_days_ago_or_more():
    # 183 days before 28 December is 28 June.
    assert read_day("2026-06-29", NOW) == "2026-06-29"
    assert read_day("2026-06-28", NOW) == "2027-06-28"


def test_29_february_becomes_1_march_when_the_corrected_year_does_not_have_it():
    assert read_day("2024-02-29", NOW) == "2027-03-01"


@pytest.mark.parametrize(
    ("words", "first", "last"),
    [
        ("friday", "2027-01-01", "2027-01-01"),
        ("this week", "2026-12-28", "2027-01-03"),
        ("next week", "2027-01-04", "2027-01-10"),
        ("this weekend", "2027-01-02", "2027-01-03"),
        ("next weekend", "2027-01-09", "2027-01-10"),
        ("this month", "2026-12-28", "2026-12-31"),
        ("next month", "2027-01-01", "2027-01-31"),
        ("february", "2027-02-01", "2027-02-28"),
        ("december", "2026-12-28", "2026-12-31"),
        ("2027-01-05 to 2027-01-09", "2027-01-05", "2027-01-09"),
    ],
)
def test_it_works_out_the_dates_for_a_period(words, first, last):
    assert read_period(words, NOW) == (first, last)


@pytest.mark.parametrize(
    ("words", "first", "last"),
    [
        ("this week", "2027-01-03", "2027-01-03"),
        ("this weekend", "2027-01-03", "2027-01-03"),
        ("next week", "2027-01-04", "2027-01-10"),
    ],
)
def test_a_week_ends_on_sunday(words, first, last):
    sunday = datetime(2027, 1, 3, 10, tzinfo=UTC)
    assert read_period(words, sunday) == (first, last)
