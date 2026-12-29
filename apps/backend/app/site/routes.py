from fastapi import APIRouter

from app.auth.session import CurrentUser
from app.site.repository import save_theme
from app.site.schemas import SiteThemeBody

router = APIRouter()


@router.patch("/site")
def update_site(body: SiteThemeBody, user_id: CurrentUser) -> SiteThemeBody:
    save_theme(user_id, body)
    return body
