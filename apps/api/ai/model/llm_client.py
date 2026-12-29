from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any, Literal, Protocol


@dataclass
class ChatMessage:
    role: Literal["user", "assistant"]
    content: str


@dataclass
class Prompt:
    instructions: str  # our rules for the model
    message: str  # what it should answer
    earlier: list[ChatMessage] = field(default_factory=list)  # the conversation before the message


@dataclass
class ModelReply:
    text: str  # exactly what the model wrote
    tokens: int  # used by the question and the answer together


class LlmClient(Protocol):
    """A language model: text in, text out. The app uses a real one and the tests use a fake one."""

    def ask(self, prompt: Prompt, answer_type: Any, on_reply: Callable[[ModelReply], None] | None = None) -> Any:
        """Gives an answer in the shape of answer_type: a Pydantic model, or a union of models.

        on_reply gets the text before it is checked, so it also hears about a wrong answer.
        """
