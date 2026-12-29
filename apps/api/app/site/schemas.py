"""The same rules as packages/shared/src/site.ts."""

from typing import Literal

from app.schemas import ApiModel


class SiteThemeBody(ApiModel):
    color_id: Literal["purple", "charcoal", "orange", "red"]
    font_id: Literal["geist", "figtree", "dm-sans", "urbanist"]
