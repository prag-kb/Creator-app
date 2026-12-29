from datetime import datetime

from app.availability.schemas import RECOMMENDED_RULES, TIME_ZONE, Availability, TimeRange, UnavailableDays
from app.ist_time import ist_date_string


def hours(*ranges: tuple[str, str]) -> list[TimeRange]:
    return [TimeRange(start=start, end=end) for start, end in ranges]


def build_default_availability(now: datetime) -> Availability:
    """The hours from Figma, which a creator sees before the first save."""
    travelling = UnavailableDays(
        id="off-travelling", from_=ist_date_string(now, 10), to=ist_date_string(now, 13), note="Travelling"
    )
    return Availability(
        time_zone=TIME_ZONE,
        weekly={
            0: [],
            1: hours(("10:00", "13:00"), ("15:00", "18:00")),
            2: hours(("10:00", "13:00"), ("14:00", "18:00")),
            3: hours(("10:00", "18:00")),
            4: hours(("11:00", "13:00"), ("14:00", "18:00")),
            5: hours(("10:00", "16:00")),
            6: hours(("11:00", "14:00")),
        },
        unavailable=[travelling],
        rules=RECOMMENDED_RULES.model_copy(),
    )
