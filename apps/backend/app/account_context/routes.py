from fastapi import APIRouter

from app.account_context.repository import find_account_context
from app.account_context.schemas import AccountContext, ProfileSummary, SiteTheme
from app.auth.schemas import PublicUser
from app.auth.session import CurrentUser
from app.errors import AppError
from app.profile.avatar import avatar_url_for

router = APIRouter(prefix="/api")


def to_profile(row: dict) -> ProfileSummary | None:
    if not row["profile_completed_at"]:
        return None
    avatar_updated_at = row["avatar_updated_at"]
    return ProfileSummary(
        first_name=row["first_name"],
        last_name=row["last_name"],
        username=row["username"],
        avatar_url=avatar_url_for(row["id"], avatar_updated_at) if avatar_updated_at else None,
    )


def to_site(row: dict) -> SiteTheme | None:
    return SiteTheme(color_id=row["color_id"], font_id=row["font_id"]) if row["color_id"] else None


# The signed-in user. profile and site are null until those steps are finished.
@router.get("/me")
def get_account_context(user_id: CurrentUser) -> AccountContext:
    row = find_account_context(user_id)
    if not row:
        raise AppError(401, "UNAUTHENTICATED")
    return AccountContext(
        user=PublicUser(id=row["id"], email=row["email"], phone=row["phone"]),
        profile=to_profile(row),
        site=to_site(row),
    )
