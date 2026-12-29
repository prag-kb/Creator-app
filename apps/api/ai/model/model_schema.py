"""Turns a Pydantic model into the JSON schema that the language model gets.

Pydantic's own schema has extra names and references. The old app sent a plainer one, and a small
model is sensitive to such details, so this gives the same schema as before.
"""

from typing import Any

from pydantic import TypeAdapter

NOT_FOR_THE_MODEL = ("title", "discriminator")


def to_model_schema(answer_type: Any) -> dict:
    schema = TypeAdapter(answer_type).json_schema()
    shared = schema.pop("$defs", {})
    for model in [schema, *shared.values()]:
        model.pop("description", None)  # the docstring of a class is a note for us
    return clean(schema, shared)


def clean(part: dict, shared: dict) -> dict:
    """Cleans one part of the schema, and the parts inside it."""
    if "$ref" in part:
        # Pydantic writes a model once and then points to it. This puts the model itself in that place.
        details = {key: value for key, value in part.items() if key != "$ref"}
        name = part["$ref"].removeprefix("#/$defs/")
        # When both have the same key, the field's own details win.
        return clean({**shared[name], **details}, shared)

    part = {key: value for key, value in part.items() if key not in NOT_FOR_THE_MODEL}
    if "properties" in part:
        return clean_object(part, shared)
    if "items" in part:
        part["items"] = clean(part["items"], shared)
    for choices in ("oneOf", "anyOf"):
        if choices in part:
            part[choices] = [clean(choice, shared) for choice in part[choices]]
    return part


def clean_object(part: dict, shared: dict) -> dict:
    always_required = part.pop("required", [])  # Pydantic lists the fields that have no default
    fields = {}
    required = []
    for name, field in part["properties"].items():
        # A field with a real default, such as "normal", is still required: the model should always choose.
        if name in always_required or field.get("default") is not None:
            required.append(name)
        else:
            field = without_null_and_default(field)
        fields[name] = clean(field, shared)

    part["properties"] = fields
    if required:
        part["required"] = required
    part["additionalProperties"] = False  # the model may not add fields of its own
    return part


def without_null_and_default(field: dict) -> dict:
    """`end: str | None = None` means that the model may leave the field out, not that it may write null.

    Before: {"anyOf": [{"type": "string"}, {"type": "null"}], "default": None}
    After:  {"type": "string"}
    """
    details = {key: value for key, value in field.items() if key not in ("default", "anyOf")}
    choices = [choice for choice in field.get("anyOf", []) if choice != {"type": "null"}]
    if len(choices) == 1:
        return {**choices[0], **details}
    if choices:
        return {**details, "anyOf": choices}
    return details
