import json
from typing import Annotated, Literal

import httpx
import pytest
from pydantic import BaseModel, Field

from ai.model.llm_client import ChatMessage, ModelReply, Prompt
from ai.model.open_ai_style_client import OpenAiStyleClient
from ai.model.post_json import ModelUnavailableError, WrongFormatError, http


class Greeting(BaseModel):
    answer: str


client = OpenAiStyleClient(base_url="http://model.test/v1", model="test-model", api_key="key")


def ask(earlier=(), on_reply=None):
    return client.ask(Prompt(instructions="Be short", message="Hi", earlier=list(earlier)), Greeting, on_reply)


@pytest.fixture
def answer_with(monkeypatch):
    """Replaces the internet: every request gets this answer, and is remembered."""

    def start(answer) -> list[httpx.Request]:
        requests = []

        def handle(request: httpx.Request) -> httpx.Response:
            requests.append(request)
            if isinstance(answer, Exception):
                raise answer
            return answer

        fake = httpx.Client(transport=httpx.MockTransport(handle))
        monkeypatch.setattr("ai.model.post_json.http", fake)
        return requests

    return start


def model_writes(content, **more) -> httpx.Response:
    return httpx.Response(200, json={"choices": [{"message": {"content": content}}], **more})


def test_it_sends_the_rules_the_message_and_the_key_and_returns_the_checked_answer(answer_with):
    requests = answer_with(model_writes('{"answer":"Hello"}'))
    earlier = [ChatMessage(role="user", content="Hey"), ChatMessage(role="assistant", content="Yes?")]
    assert ask(earlier) == Greeting(answer="Hello")

    [request] = requests
    assert request.method == "POST"
    assert str(request.url) == "http://model.test/v1/chat/completions"
    assert request.headers["Authorization"] == "Bearer key"
    # Every field that the old OpenAiStyleClient.ts sent, and nothing else.
    assert json.loads(request.content) == {
        "model": "test-model",
        "temperature": 0,
        "max_tokens": 500,
        "reasoning_effort": "none",
        "messages": [
            {"role": "system", "content": "Be short"},
            {"role": "user", "content": "Hey"},
            {"role": "assistant", "content": "Yes?"},
            {"role": "user", "content": "Hi"},
        ],
        "response_format": {
            "type": "json_schema",
            "json_schema": {
                "name": "answer",
                "strict": True,
                "schema": {
                    "type": "object",
                    "properties": {"answer": {"type": "string"}},
                    "required": ["answer"],
                    "additionalProperties": False,
                },
            },
        },
    }


def test_it_waits_up_to_180_seconds():
    assert http.timeout == httpx.Timeout(180)


def test_it_reports_the_exact_text_and_the_tokens(answer_with):
    replies = []
    answer_with(model_writes('{"answer": "Hello"}', usage={"total_tokens": 42}))
    ask(on_reply=replies.append)
    answer_with(model_writes("not JSON"))
    with pytest.raises(WrongFormatError):
        ask(on_reply=replies.append)
    assert replies == [ModelReply(text='{"answer": "Hello"}', tokens=42), ModelReply(text="not JSON", tokens=0)]


@pytest.mark.parametrize("content", ["Hello", '{"text":"Hello"}', "", None])
def test_an_answer_in_the_wrong_format_fails(answer_with, content):
    answer_with(model_writes(content))
    with pytest.raises(WrongFormatError, match="The AI model gave an answer in the wrong format"):
        ask()


def test_the_error_says_what_is_wrong(answer_with):
    # The agent sends this text back to the model, so it must be short and clear.
    answer_with(model_writes('{"answer": 5}'))
    with pytest.raises(WrongFormatError) as error:
        ask()
    assert str(error.value).endswith("wrong format. ✖ Input should be a valid string\n  → at answer")

    answer_with(model_writes('{"answer": "Hel'))
    with pytest.raises(WrongFormatError, match="It is not complete JSON"):
        ask()


class AddStep(BaseModel):
    tool: Literal["add"]
    input: Greeting


class StopStep(BaseModel):
    tool: Literal["stop"]


@pytest.mark.parametrize(
    ("content", "problem"),
    [
        # Without a tool, or with an unknown one, the model gets the list again.
        ("{}", "✖ Invalid discriminator value. Expected 'add' | 'stop'\n  → at tool"),
        ('{"tool": "sing"}', "✖ Invalid discriminator value. Expected 'add' | 'stop'\n  → at tool"),
        # The place is where it is in the JSON of the model, so without the name of the tool in front.
        ('{"tool": "add", "input": {"answer": 5}}', "✖ Input should be a valid string\n  → at input.answer"),
        ('{"tool": "add"}', "✖ Field required\n  → at input"),
        ("5", "✖ Input should be an object"),
    ],
)
def test_the_error_is_clear_when_the_model_can_choose_a_step(answer_with, content, problem):
    answer_with(model_writes(content))
    step_type = Annotated[AddStep | StopStep, Field(discriminator="tool")]
    with pytest.raises(WrongFormatError) as error:
        client.ask(Prompt(instructions="Be short", message="Hi"), step_type)
    assert str(error.value) == f"The AI model gave an answer in the wrong format. {problem}"


@pytest.mark.parametrize("problem", [httpx.ConnectError("refused"), httpx.ReadTimeout("too slow")])
def test_a_model_that_can_not_be_reached_fails(answer_with, problem):
    answer_with(problem)
    with pytest.raises(ModelUnavailableError, match="The AI model did not answer. Is Ollama running?") as error:
        ask()
    assert not isinstance(error.value, WrongFormatError)


def test_a_refused_request_fails_with_the_reason(answer_with):
    answer_with(httpx.Response(429, text="no free requests left"))
    with pytest.raises(ModelUnavailableError, match="The AI model answered 429: no free requests left"):
        ask()
