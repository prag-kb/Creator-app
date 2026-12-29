"""The same rules as packages/shared/src/profile.schema.ts."""

import re
from typing import Annotated

from pydantic import AfterValidator, StringConstraints

from app.schemas import ApiModel

# Copy taken from Figma.
PHOTO_REQUIRED = "A profile photo is required"
PHOTO_TOO_LARGE = "This file is too large. Please use a PNG or JPG under 5MB."
PHOTO_WRONG_TYPE = "Please use a PNG or JPG under 5MB."
USERNAME_TAKEN = "This username is already taken."

AVATAR_MAX_BYTES = 5 * 1024 * 1024
NAME_MAX_LENGTH = 50
USERNAME_PATTERN = r"[a-z0-9._]{3,30}"
# The id pattern Zod uses. Python's UUID type also accepts other spellings.
UUID_PATTERN = (
    r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}"
    r"|0{8}-0{4}-0{4}-0{4}-0{12}|f{8}-f{4}-f{4}-f{4}-f{12}"
)


def check_username_characters(username: str) -> str:
    if not re.fullmatch(USERNAME_PATTERN, username):
        raise ValueError("Invalid username.")
    return username


def check_user_id(user_id: str) -> str:
    if not re.fullmatch(UUID_PATTERN, user_id):
        raise ValueError("Invalid UUID")
    return user_id


# The length is counted after the spaces are trimmed.
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=NAME_MAX_LENGTH)]
Username = Annotated[str, AfterValidator(str.strip), AfterValidator(check_username_characters)]
UserId = Annotated[str, AfterValidator(check_user_id)]


class ProfileBody(ApiModel):
    first_name: Name
    last_name: Name
    username: Username


class ProfileResponse(ApiModel):
    username: str


class AvatarResponse(ApiModel):
    avatar_url: str


class UsernameCheck(ApiModel):
    username: str
    available: bool
    suggestions: list[str]
