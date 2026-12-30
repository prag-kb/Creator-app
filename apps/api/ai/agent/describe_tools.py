from ai.agent.tool import Tool
from ai.model.model_schema import to_model_schema


def describe_tools(tools: list[Tool]) -> str:
    """One line for each tool, such as: move_event(name, date: DAY, start: HH:MM) - Moves an event...

    The full JSON schemas say the same in three times as many tokens, and a small model reads slowly.
    """
    return "\n".join(
        f"{tool.name}({describe_fields(to_model_schema(tool.input_type))}) - {tool.description}" for tool in tools
    )


def describe_fields(schema: dict) -> str:
    required = schema.get("required", [])
    fields = []
    for name, field in schema["properties"].items():
        optional_mark = "" if name in required else "?"
        details = describe_field(field)
        fields.append(f"{name}{optional_mark}: {details}" if details else f"{name}{optional_mark}")
    return ", ".join(fields)


def describe_field(field: dict) -> str:
    description = field.get("description")
    if "enum" in field:
        choices = "|".join(field["enum"])
        return f"{choices} ({description})" if description else choices
    if field["type"] == "array":
        return f"list of {describe_list_item(field['items'])}"
    if description:
        return description
    return "number" if field["type"] == "integer" else ""


def describe_list_item(item: dict) -> str:
    return f"{{{describe_fields(item)}}}" if "properties" in item else describe_field(item)
