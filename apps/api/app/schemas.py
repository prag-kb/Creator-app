from datetime import UTC, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, PlainSerializer
from pydantic.alias_generators import to_camel


class ApiModel(BaseModel):
    """snake_case in Python, camelCase in the JSON."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


def to_js_time(at: datetime) -> str:
    """The same text as JavaScript's toISOString(), such as 2026-12-29T10:00:00.000Z."""
    return at.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


JsTime = Annotated[datetime, PlainSerializer(to_js_time)]
