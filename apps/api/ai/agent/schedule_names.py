import re

from ai.agent.creator_calendar import ItemClash, ItemKind, ScheduleItem
from ai.agent.ist_time import describe_time
from ai.agent.tool import ToolError

MAX_LISTED = 30  # a small model can only read a few thousand words at once
IGNORED_WORDS = ["my", "the", "a", "an", "event", "appointment", "with"]  # so "my dentist appointment" finds "Dentist"


class ScheduleNames:
    """Gives the items short names such as "event-1", and finds them again.

    The model never sees a real id, and can only use names we gave it.
    """

    def __init__(self):
        self.ids = {}  # the real id for each name

    def name_for(self, item: ScheduleItem) -> str:
        for name, known_id in self.ids.items():
            if known_id == item.id:
                return name
        name = f"{item.kind}-{len(self.ids) + 1}"
        self.ids[name] = item.id
        return name

    def describe(self, item: ScheduleItem) -> dict:
        """What the model sees of an item."""
        details = {
            "name": self.name_for(item),
            "title": item.title,
            "when": describe_time(item.starts_at, item.ends_at),
        }
        if item.priority != "normal":
            details["priority"] = item.priority
        if item.clash:
            details["clash"] = describe_clash(item.clash)
        return details

    def describe_all(self, items: list[ScheduleItem]) -> list[dict]:
        return [self.describe(item) for item in items]

    def find(self, name: str, kinds: list[ItemKind], schedule: list[ScheduleItem]) -> ScheduleItem:
        """Finds an item by the name we gave it, or by a part of its title."""
        named = self.find_named(name, schedule)
        found = [item for item in named if item.kind in kinds]
        if len(found) == 1:
            return found[0]

        # The model gets the choices, so it can correct itself or ask the creator.
        if found:
            raise ToolError(f"More than one matches: {self.list_items(found)}. Ask the creator which one")
        if named:
            raise ToolError(f"{name} is a {named[0].kind}, and this tool only works with: {', '.join(kinds)}")
        choices = [item for item in schedule if item.kind in kinds]
        raise ToolError(f"There is nothing named {name}. There is: {self.list_items(choices) or 'nothing'}")

    def find_named(self, name: str, schedule: list[ScheduleItem]) -> list[ScheduleItem]:
        known_id = self.ids.get(name.lower())
        if known_id:
            return [item for item in schedule if item.id == known_id]

        # Split at everything that is not a letter or a digit, of any alphabet.
        words = [word for word in re.split(r"[\W_]+", name.lower()) if word and word not in IGNORED_WORDS]
        if not words:
            return []
        return [item for item in schedule if all(word in item.title.lower() for word in words)]

    def list_items(self, items: list[ScheduleItem]) -> str:
        return "; ".join(
            f"{self.name_for(item)} ({item.title}, {describe_time(item.starts_at, item.ends_at)})"
            for item in items[:MAX_LISTED]
        )


def describe_clash(clash: ItemClash) -> str:
    """A full sentence, because the model sometimes said that the event had already moved."""
    if clash.free_slot:
        new_time = describe_time(clash.free_slot.starts_at, clash.free_slot.ends_at)
        later = f"If the creator changes nothing in 30 minutes, it moves to {new_time}"
    else:
        later = "There is no free time to move it to"
    return f"Clashes with {clash.with_title}. It has not moved yet. {later}"
