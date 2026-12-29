import re

from app.errors import AppError
from app.profile.avatar import avatar_url_for, detect_image_type
from app.profile.repository import find_avatar, find_taken_usernames, save_avatar, save_profile
from app.profile.schemas import PHOTO_REQUIRED, PHOTO_WRONG_TYPE, ProfileBody, UsernameCheck


def letters_and_digits(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.strip().lower())


# Says if a username is free. If it isn't, suggests up to three free ones.
def check_username(user_id: str, raw_username: str, first_name: str, last_name: str) -> UsernameCheck:
    username = raw_username.strip().lower()
    first = letters_and_digits(first_name) or username
    last = letters_and_digits(last_name)

    ideas = [f"{first}.creator", f"{first}_1", f"its{first}"]
    if last:
        ideas = [f"{first}.{last}", f"{first}_{last[0]}", f"its{first}"]

    taken = find_taken_usernames([username, *ideas], user_id)
    if username not in taken:
        return UsernameCheck(username=username, available=True, suggestions=[])

    suggestions = [idea for idea in ideas if idea not in taken]
    return UsernameCheck(username=username, available=False, suggestions=suggestions)


def upload_avatar(user_id: str, photo: bytes) -> str:
    mime = detect_image_type(photo)
    if not mime:
        raise AppError(415, "AVATAR_WRONG_TYPE", PHOTO_WRONG_TYPE)

    updated_at = save_avatar(user_id, mime, photo)
    return avatar_url_for(user_id, updated_at)


def update_profile(user_id: str, profile: ProfileBody) -> None:
    if not find_avatar(user_id):
        raise AppError(400, "AVATAR_REQUIRED", PHOTO_REQUIRED)

    save_profile(user_id, profile)
