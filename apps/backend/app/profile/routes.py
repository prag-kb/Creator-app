from uuid import UUID

from fastapi import APIRouter, Response, UploadFile

from app.auth.session import CurrentUser
from app.errors import AppError
from app.profile import service
from app.profile.repository import find_avatar
from app.profile.schemas import (
    AVATAR_MAX_BYTES,
    PHOTO_REQUIRED,
    PHOTO_TOO_LARGE,
    AvatarResponse,
    ProfileBody,
    ProfileResponse,
    UsernameCheck,
)

router = APIRouter()

# The photo can be cached for a year because its URL changes with every new photo.
PHOTO_HEADERS = {
    "Cache-Control": "public, max-age=31536000, immutable",
    "Cross-Origin-Resource-Policy": "same-site",
}


@router.get("/username/check")
def check_username(user_id: CurrentUser, u: str, first: str = "", last: str = "") -> UsernameCheck:
    return service.check_username(user_id, u, first, last)


@router.post("/profile/avatar")
def upload_avatar(user_id: CurrentUser, avatar: UploadFile | None = None) -> AvatarResponse:
    if not avatar:
        raise AppError(400, "VALIDATION_FAILED", PHOTO_REQUIRED)
    # One byte more than allowed is enough to know the file is too big.
    photo = avatar.file.read(AVATAR_MAX_BYTES + 1)
    if len(photo) > AVATAR_MAX_BYTES:
        raise AppError(413, "AVATAR_TOO_LARGE", PHOTO_TOO_LARGE)
    return AvatarResponse(avatar_url=service.upload_avatar(user_id, photo))


# No sign-in: the photo is public.
@router.get("/avatars/{user_id}")
def get_avatar(user_id: UUID) -> Response:
    avatar = find_avatar(str(user_id))
    if not avatar:
        raise AppError(404, "NOT_FOUND", "Not found.")
    return Response(avatar["bytes"], media_type=avatar["mime"], headers=PHOTO_HEADERS)


@router.patch("/profile")
def update_profile(body: ProfileBody, user_id: CurrentUser) -> ProfileResponse:
    service.update_profile(user_id, body)
    return ProfileResponse(username=body.username)
