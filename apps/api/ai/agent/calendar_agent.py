import json
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated, Any, Literal, Union

from pydantic import BaseModel, Field, StringConstraints, create_model

from ai.agent.calendar_toolbox import CalendarToolbox
from ai.agent.describe_tools import describe_tools
from ai.agent.ist_time import WEEKDAYS, to_india_date, to_india_time, weekday_of
from ai.agent.tool import Tool
from ai.model.llm_client import ChatMessage, LlmClient, ModelReply, Prompt
from ai.model.post_json import ModelUnavailableError, WrongFormatError


@dataclass
class AgentTurn:
    message: str
    reply: str


@dataclass
class AgentResult:
    reply: str
    rounds: int
    tokens: int
    is_finished: bool  # False when it had to stop early. What it changed until then is saved.


MAX_ROUNDS = 8
MAX_SECONDS = 110  # no new round after this, so a request always ends

STOPPED = "I had to stop before I was finished. Below is what I changed, if anything. You can undo it, or ask me again."

RULES = """You are the calendar assistant of a creator. Each time, you choose one step: use a tool, or use "answer" to \
finish.
You see the result of each step before you choose the next one.
Rules:
- When the request is clear, do it right away. Do not ask for permission.
- For DAY and PERIOD, copy the words of the creator. Never work out dates yourself.
- DAY is today, tomorrow, a weekday such as "friday" or "next friday", or YYYY-MM-DD. It is "unknown" when the \
creator names no day.
- PERIOD is a DAY, "this week", "next week", "this weekend", "next weekend", "this month", "next month", a month such \
as "january", or "YYYY-MM-DD to YYYY-MM-DD". It is "unknown" when the creator names none.
- WEEKDAY is a day such as sunday, or "weekend" for saturday and sunday, or "weekday" for monday to friday.
- If the creator gives no title, use a short one, such as "Shoot".
- To move or cancel something, use its title as the name. You do not have to list the schedule first.
- Do not repeat a step. When everything the creator asked for is done, use "answer".
- "answer" is one to three short sentences in plain English, for the creator. Say only what the results show. Mention \
clashes and anything that moved. Never write names such as "event-1".
- If something important is missing, such as the day, use "answer" to ask for it.
- If the request is not about the calendar, use "answer" with exactly this text: I can only help with your calendar."""


class CalendarAgent:
    """The agent loop: the model chooses a step, our code runs it, and the model sees the result."""

    def __init__(self, llm: LlmClient):
        self.llm = llm

    def run(
        self, message: str, toolbox: CalendarToolbox, previous: AgentTurn | None = None, now: datetime | None = None
    ) -> AgentResult:
        instructions = f"{RULES}\n\nTools:\n{describe_tools(toolbox.tools)}\n\n{describe_now(now or datetime.now(UTC))}"
        step_type = make_step_type(toolbox.tools)
        stop_at = time.monotonic() + MAX_SECONDS
        done = set()
        tokens = 0
        rounds = 0
        written = ""  # exactly what the model wrote in this round

        def remember_reply(reply: ModelReply) -> None:
            nonlocal written, tokens  # so this changes the variables of run, and not its own
            written = reply.text
            tokens += reply.tokens

        # The conversation with the model. We only add to the end, so it doesn't have to read the start again.
        earlier = as_messages(previous.message, previous.reply) if previous else []
        next_message = message

        while rounds < MAX_ROUNDS and time.monotonic() < stop_at:
            rounds += 1
            written = ""
            try:
                step = self.llm.ask(Prompt(instructions, next_message, list(earlier)), step_type, remember_reply)
            except WrongFormatError as error:
                earlier += as_messages(next_message, written)
                next_message = f"This step could not be used. {error}"
                continue
            except ModelUnavailableError:
                # Something may be saved already, so the creator has to hear about it.
                if done:
                    break
                raise

            if step.tool == "answer":
                return AgentResult(reply=step.input.text, rounds=rounds, tokens=tokens, is_finished=True)

            earlier += as_messages(next_message, written)
            step_as_text = step.model_dump_json()
            if step_as_text in done:
                # Small models sometimes repeat a finished step. It doesn't run again, and now the model can only answer.
                step_type = AnswerStep
                next_message = "Every step is done. Use answer to tell the creator the result."
                continue
            done.add(step_as_text)
            next_message = f"Result: {to_json(toolbox.run(step.tool, step.input.model_dump()))}"

        return AgentResult(reply=STOPPED, rounds=rounds, tokens=tokens, is_finished=False)


class AnswerInput(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class AnswerStep(BaseModel):
    tool: Literal["answer"]
    input: AnswerInput


def make_step_type(tools: list[Tool]) -> Any:
    """The model can only write one of these shapes: the final answer, or a tool with its input."""
    # create_model makes a class while the program runs, like AnswerStep but for a tool.
    tool_steps = [
        create_model(f"{tool.name}_step", tool=(Literal[tool.name], ...), input=(tool.input_type, ...))
        for tool in tools
    ]
    # "tool" tells Pydantic which of the shapes to check, so the model only hears about mistakes in that one.
    return Annotated[Union[AnswerStep, *tool_steps], Field(discriminator="tool")]


def as_messages(user_message: str, assistant_message: str) -> list[ChatMessage]:
    return [ChatMessage("user", user_message), ChatMessage("assistant", assistant_message)]


def to_json(result: Any) -> str:
    """Without extra spaces, and with signs such as ₹ as they are. Every token costs time."""
    return json.dumps(result, ensure_ascii=False, separators=(",", ":"))


def describe_now(now: datetime) -> str:
    today = to_india_date(now)
    return f"Now it is {WEEKDAYS[weekday_of(today)]} {today}, {to_india_time(now)}."
