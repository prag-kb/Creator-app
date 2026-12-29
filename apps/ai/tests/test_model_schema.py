import json
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from creatorapp_ai.model.model_schema import to_model_schema
from creatorapp_ai.rag.document_chatbot import ModelAnswer

GOLDEN = json.loads((Path(__file__).parent / "golden" / "prompts.json").read_text(encoding="utf-8"))
LARGEST_JS_NUMBER = 9007199254740991


def without_js_limits(part):
    """Zod adds the largest whole number of JavaScript to every whole number. Python has no such limit."""
    if isinstance(part, list):
        return [without_js_limits(one) for one in part]
    if not isinstance(part, dict):
        return part
    return {key: without_js_limits(value) for key, value in part.items() if value not in JS_LIMITS}


JS_LIMITS = (LARGEST_JS_NUMBER, -LARGEST_JS_NUMBER)


def field_names(part) -> list[list[str]]:
    """The field names of every object, in order. == ignores the order, but the model writes in this order."""
    if isinstance(part, list):
        return [names for one in part for names in field_names(one)]
    if not isinstance(part, dict):
        return []
    own_names = [list(part["properties"])] if "properties" in part else []
    return own_names + [names for value in part.values() for names in field_names(value)]


def assert_same_schema(answer_type, old_schema: dict):
    new_schema = to_model_schema(answer_type)
    assert new_schema == old_schema
    assert field_names(new_schema) == field_names(old_schema)


def test_the_documents_schema_is_the_same_as_before():
    old_schema = without_js_limits(GOLDEN["documents"]["schema"])
    old_schema.pop("$schema")
    assert_same_schema(ModelAnswer, old_schema)


# Two of the agent's tools, to prove that its schemas will work too. The patterns come from the old schema.
OLD_TOOLS = {tool["properties"]["tool"]["const"]: tool for tool in GOLDEN["agent"]["schema"]["oneOf"]}


def old_pattern(tool: str, field: str) -> str:
    return OLD_TOOLS[tool]["properties"]["input"]["properties"][field]["pattern"]


Period = Annotated[str, Field(pattern=old_pattern("list_schedule", "period"), description="PERIOD")]
Day = Annotated[str, Field(pattern=old_pattern("create_event", "date"), description="DAY")]
Time = Annotated[str, Field(pattern=old_pattern("create_event", "start"), description="HH:MM")]
Minutes = Annotated[int, Field(ge=15, le=780)]


class ListScheduleInput(BaseModel):
    """This note is for us, so the model must not get it."""

    period: Period | None = None


class CreateEventInput(BaseModel):
    title: str = Field(min_length=1, max_length=80)
    type: Literal["shoot", "appointment", "blocked"]
    priority: Literal["low", "normal", "high"] = Field(
        default="normal", description="normal, unless the creator says how important it is"
    )
    date: Day
    start: Time
    end: Time | None = None
    minutes: Minutes | None = None


class ListScheduleStep(BaseModel):
    tool: Literal["list_schedule"]
    input: ListScheduleInput


class CreateEventStep(BaseModel):
    tool: Literal["create_event"]
    input: CreateEventInput


Step = Annotated[ListScheduleStep | CreateEventStep, Field(discriminator="tool")]


def test_a_choice_between_tools_is_the_same_as_before():
    assert_same_schema(Step, {"oneOf": [OLD_TOOLS["list_schedule"], OLD_TOOLS["create_event"]]})


def test_a_list_of_objects_is_written_out_in_full():
    class TimeRange(BaseModel):
        start: str
        end: str

    class WeeklyHours(BaseModel):
        ranges: list[TimeRange] = Field(max_length=5)

    text = {"type": "string"}
    time_range = {
        "type": "object",
        "properties": {"start": text, "end": text},
        "required": ["start", "end"],
        "additionalProperties": False,
    }
    assert to_model_schema(WeeklyHours) == {
        "type": "object",
        "properties": {"ranges": {"type": "array", "items": time_range, "maxItems": 5}},
        "required": ["ranges"],
        "additionalProperties": False,
    }


def test_a_field_may_have_the_name_of_a_schema_word():
    class Event(BaseModel):
        title: str
        description: str
        default: str

    assert list(to_model_schema(Event)["properties"]) == ["title", "description", "default"]
