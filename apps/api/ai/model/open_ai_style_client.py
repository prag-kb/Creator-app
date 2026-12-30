from collections.abc import Callable
from dataclasses import asdict
from typing import Any

from pydantic import TypeAdapter, ValidationError

from ai.model.llm_client import ModelReply, Prompt
from ai.model.model_schema import to_model_schema
from ai.model.post_json import WrongFormatError, post_json


class OpenAiStyleClient:
    """Works with every service that copies OpenAI's request format, such as Ollama and Gemini."""

    def __init__(self, base_url: str, model: str, api_key: str):
        self.base_url = base_url
        self.model = model
        self.api_key = api_key

    def ask(self, prompt: Prompt, answer_type: Any, on_reply: Callable[[ModelReply], None] | None = None) -> Any:
        url = f"{self.base_url}/chat/completions"
        reply = read_reply(post_json(url, self.request_body(prompt, answer_type), self.api_key))
        if on_reply:
            on_reply(reply)
        return read_answer(reply.text, answer_type)

    def request_body(self, prompt: Prompt, answer_type: Any) -> dict:
        return {
            "model": self.model,
            "temperature": 0,  # the most likely words each time, so answers change as little as possible
            "max_tokens": 500,
            "reasoning_effort": "none",  # no long "thinking" before the answer
            "messages": [
                {"role": "system", "content": prompt.instructions},
                *[asdict(message) for message in prompt.earlier],
                {"role": "user", "content": prompt.message},
            ],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": "answer", "strict": True, "schema": to_model_schema(answer_type)},
            },
        }


def read_reply(response: dict) -> ModelReply:
    choices = response["choices"]
    text = choices[0]["message"].get("content") if choices else None
    usage = response.get("usage") or {}
    return ModelReply(text=text or "", tokens=usage.get("total_tokens") or 0)


def read_answer(text: str, answer_type: Any) -> Any:
    """The model usually keeps to the schema, but its answer is still checked like any other input."""
    try:
        return TypeAdapter(answer_type).validate_json(text)
    except ValidationError as error:
        problem = describe_problems(error, to_model_schema(answer_type))
        raise WrongFormatError(f"The AI model gave an answer in the wrong format. {problem}") from error


def describe_problems(error: ValidationError, schema: dict) -> str:
    """Short lines, because the agent sends them back to the model."""
    problems = error.errors()
    if problems[0]["type"] == "json_invalid":
        return "It is not complete JSON"

    steps = schema.get("oneOf")  # only there when the model chooses one of several steps, as in the agent
    if problems[0]["type"] in ("union_tag_not_found", "union_tag_invalid"):
        names = " | ".join(f"'{step['properties']['tool']['const']}'" for step in steps)
        return f"✖ Invalid discriminator value. Expected {names}\n  → at tool"

    lines = []
    for problem in problems:
        # With several steps, Pydantic puts the name of the step in front, but that is not a place in the model's JSON.
        path = problem["loc"][1:] if steps else problem["loc"]
        lines.append(f"✖ {problem['msg']}{describe_place(path)}")
    return "\n".join(lines)


def describe_place(path: tuple) -> str:
    return f"\n  → at {'.'.join(str(step) for step in path)}" if path else ""
