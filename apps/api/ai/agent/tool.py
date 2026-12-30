from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from pydantic import BaseModel, ValidationError


class ToolError(Exception):
    """A mistake the model can correct, such as a time in the past. The model gets the message as the result."""


@dataclass
class Tool:
    """A function the model may ask us to run. The model sees the name, the description and the input shape."""

    name: str
    description: str
    input_type: type[BaseModel]
    action: Callable[..., Any]  # gets each field of the input as an argument with the same name

    def run(self, tool_input: dict) -> Any:
        """Checks the model's input before the tool runs, like any other input we don't trust."""
        try:
            checked = self.input_type.model_validate(tool_input)
        except ValidationError as error:
            raise ToolError(f"Wrong input. {describe_mistakes(error)}") from error
        # ** makes each field an argument: {"date": "friday", "start": "15:00"} becomes action(date="friday", start="15:00").
        return self.action(**dict(checked))


def describe_mistakes(error: ValidationError) -> str:
    """Such as "date: This date does not exist; start: Use HH:MM"."""
    return "; ".join(
        f"{'.'.join(str(step) for step in mistake['loc'])}: {mistake['msg']}" for mistake in error.errors()
    )
