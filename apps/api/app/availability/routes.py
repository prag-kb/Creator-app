from datetime import UTC, datetime

from fastapi import APIRouter

from app.auth.session import CurrentUser
from app.availability.defaults import build_default_availability
from app.availability.repository import find_availability, save_availability
from app.availability.schemas import Availability

router = APIRouter()


# Before the first save, the creator sees the default hours.
@router.get("/availability")
def get_availability(user_id: CurrentUser) -> Availability:
    return find_availability(user_id) or build_default_availability(datetime.now(UTC))


@router.put("/availability")
def put_availability(body: Availability, user_id: CurrentUser) -> Availability:
    save_availability(user_id, body)
    return body
