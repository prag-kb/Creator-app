from app.auth.schemas import PublicUser
from app.schemas import ApiModel


class ProfileSummary(ApiModel):
    first_name: str | None
    last_name: str | None
    username: str | None
    avatar_url: str | None


class SiteTheme(ApiModel):
    color_id: str
    font_id: str


class AccountContext(ApiModel):
    user: PublicUser
    profile: ProfileSummary | None
    site: SiteTheme | None
