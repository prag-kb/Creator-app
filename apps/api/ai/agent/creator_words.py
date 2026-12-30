"""Decides which days, periods, weekdays and times the model may write for a request."""

import re
from dataclasses import dataclass, replace

from ai.agent.ist_time import MONTHS, WEEKDAYS


@dataclass
class CreatorRequest:
    message: str
    is_follow_up: bool  # then the day may be in the message before it


@dataclass
class WordPatterns:
    """The patterns for what the model may write.

    They are simple because Ollama uses them to steer the model while it writes.
    """

    day: str
    period: str
    weekday: str
    time: str
    names_weekdays: bool | None  # None when we don't know


def exactly(words: str) -> str:
    return f"^({words})$"


WEEKDAY_NAMES = "|".join(WEEKDAYS)
MONTH_NAMES = "|".join(MONTHS)
DATE = "[0-9]{4}-[0-9]{2}-[0-9]{2}"
DAY = f"today|tomorrow|(next )?({WEEKDAY_NAMES})"
PERIOD = f"(this|next) (weekend|week|month)|{MONTH_NAMES}|{DAY}"
WEEKDAY = f"{WEEKDAY_NAMES}|weekend|weekday"
HOUR = "([01][0-9]|2[0-3])"
WHOLE_HOURS = exactly(f"{HOUR}:00")

EVERYTHING = WordPatterns(
    day=exactly(f"{DAY}|{DATE}|unknown"),
    period=exactly(f"{PERIOD}|{DATE} to {DATE}|{DATE}|unknown"),
    weekday=exactly(WEEKDAY),
    time=exactly(f"{HOUR}:[0-5][05]"),
    names_weekdays=None,
)

# re.ASCII, here and below: \d and \b then only know English letters and digits, as in JavaScript.

# Such as "10:30", "1030", "half past ten" or "45 minutes". Without one of these, times are whole hours.
HAS_MINUTES = re.compile(
    r"\d[:.]\d|\d{3,4}|\b(half|quarter|min|mins|minute|minutes)\b|\d ?m",
    re.ASCII,
)

# Such as "5 January", "the 5th", "the first week of May" or "until Friday". The words alone don't say it all then.
NEEDS_MORE = re.compile(
    "|".join(
        [
            r"\d(st|nd|rd|th)\b",
            r"\d[-/]\d",
            rf"\d ?({MONTH_NAMES})",
            rf"({MONTH_NAMES}) \d",
            r"\b(first|second|third|last|until|till|through|between|except|before|after|rest|days|weeks|tonight)\b",
        ]
    ),
    re.ASCII,
)


def patterns_for(request: CreatorRequest | None = None) -> WordPatterns:
    """When the creator writes "friday", the model can only write "friday", and when there is no day, only "unknown".
    A small model often writes another day otherwise."""
    if request is None:
        return EVERYTHING

    text = request.message.lower()
    days = find_words(text, DAY)
    periods = find_words(text, PERIOD)
    weekdays = find_words(text, WEEKDAY, ending="s?")

    patterns = replace(EVERYTHING)  # a copy
    if weekdays:
        patterns.names_weekdays = True
    elif not request.is_follow_up:
        patterns.names_weekdays = False
    if not HAS_MINUTES.search(text) and not request.is_follow_up:
        patterns.time = WHOLE_HOURS
    if NEEDS_MORE.search(text):
        return patterns

    if days:
        patterns.day = exactly("|".join(days))
    elif not periods and not request.is_follow_up:  # "a shoot next week" has no day, but it isn't unknown either
        patterns.day = exactly("unknown")
    if periods:
        patterns.period = exactly("|".join(periods))
    elif not request.is_follow_up:
        patterns.period = exactly("unknown")
    if weekdays:
        patterns.weekday = exactly("|".join(weekdays))
    return patterns


def find_words(text: str, words: str, ending: str = "") -> list[str]:
    """Each word once, in the order of the text."""
    matches = re.finditer(rf"\b({words}){ending}\b", text, re.ASCII)
    return list(dict.fromkeys(match[1] for match in matches))
