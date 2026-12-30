"""The model must get exactly what the old app sent. The old prompts are saved in golden/prompts.json."""

import json
from dataclasses import asdict
from datetime import UTC, datetime
from pathlib import Path

import pytest
from test_model_schema import assert_same_schema, without_js_limits

from ai.agent.calendar_agent import AgentTurn, CalendarAgent
from ai.agent.calendar_toolbox import CalendarToolbox
from ai.agent.creator_words import CreatorRequest

GOLDEN = json.loads((Path(__file__).parent / "golden" / "prompts.json").read_text(encoding="utf-8"))
NOW = datetime(2026, 12, 29, 10, tzinfo=UTC)


class FirstRequest(Exception):
    """Stops the agent as soon as it asks the model something."""


class FakeLlm:
    def ask(self, prompt, answer_type, on_reply=None):
        self.prompt = prompt
        self.answer_type = answer_type
        raise FirstRequest


def assert_same_request(old: dict, request: CreatorRequest | None, previous: AgentTurn | None = None):
    llm = FakeLlm()
    toolbox = CalendarToolbox(calendar=None, now=NOW, request=request)  # no tool runs, so it needs no calendar
    with pytest.raises(FirstRequest):
        CalendarAgent(llm).run(old["prompt"]["message"], toolbox, previous, NOW)

    assert llm.prompt.instructions == old["prompt"]["instructions"]
    assert [asdict(message) for message in llm.prompt.earlier] == old["prompt"]["earlier"]
    assert llm.prompt.message == old["prompt"]["message"]
    old_schema = without_js_limits(old["schema"])
    old_schema.pop("$schema")
    assert_same_schema(llm.answer_type, old_schema)


def test_without_a_request_every_word_is_allowed():
    assert_same_request(GOLDEN["agent"], request=None)


def test_all_the_old_messages_are_here():
    assert len(GOLDEN["agentByMessage"]) == 17


@pytest.mark.parametrize("message", GOLDEN["agentByMessage"])
def test_the_model_gets_the_same_request_for_a_message(message):
    old = GOLDEN["agentByMessage"][message]
    assert old["prompt"]["message"] == message
    assert_same_request(old, CreatorRequest(message, is_follow_up=False))


def test_the_model_gets_the_same_request_for_a_follow_up():
    old = GOLDEN["agentFollowUp"]
    question, reply = old["prompt"]["earlier"]
    previous = AgentTurn(message=question["content"], reply=reply["content"])
    assert_same_request(old, CreatorRequest(old["prompt"]["message"], is_follow_up=True), previous)
