from typing import Annotated

from anyio import from_thread
from fastapi import APIRouter, Depends, Request, Response
from starlette.datastructures import FormData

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
    UserId,
    UsernameCheck,
)

router = APIRouter()

# The photo can be cached for a year because its URL changes with every new photo.
PHOTO_HEADERS = {
    "Cache-Control": "public, max-age=31536000, immutable",
    "Cross-Origin-Resource-Policy": "same-site",
}


def read_form(request: Request) -> FormData:
    # Reading a form is async. This runs it from a normal function.
    return from_thread.run(request.form)


def photo_from(form: FormData) -> bytes:
    """The one file of the upload, which must be in the "avatar" field."""
    photo = None
    files = [(field, value) for field, value in form.multi_items() if not isinstance(value, str)]
    for position, (field, value) in enumerate(files):
        if position > 0:  # one file only, even if the other one is empty
            raise AppError(400, "VALIDATION_FAILED", "Invalid request.")
        if not value.filename:
            continue  # a file input left empty
        if field != "avatar":
            raise AppError(400, "VALIDATION_FAILED", "Invalid request.")
        # One byte more than allowed is enough to know the file is too big.
        photo = value.file.read(AVATAR_MAX_BYTES + 1)
        if len(photo) > AVATAR_MAX_BYTES:
            raise AppError(413, "AVATAR_TOO_LARGE", PHOTO_TOO_LARGE)
    if photo is None:
        raise AppError(400, "VALIDATION_FAILED", PHOTO_REQUIRED)
    return photo


@router.get("/username/check")
def check_username(user_id: CurrentUser, u: str, first: str = "", last: str = "") -> UsernameCheck:
    return service.check_username(user_id, u, first, last)


# The form comes before the user on purpose: the whole upload is read before a 401 is answered,
# because answering while the browser is still sending breaks the connection.
@router.post("/profile/avatar")
def upload_avatar(form: Annotated[FormData, Depends(read_form)], user_id: CurrentUser) -> AvatarResponse:
    return AvatarResponse(avatar_url=service.upload_avatar(user_id, photo_from(form)))


# No sign-in: the photo is public.
@router.get("/avatars/{user_id}")
def get_avatar(user_id: UserId) -> Response:
    avatar = find_avatar(user_id)
    if not avatar:
        raise AppError(404, "NOT_FOUND", "Not found.")
    return Response(avatar["bytes"], media_type=avatar["mime"], headers=PHOTO_HEADERS)


@router.patch("/profile")
def update_profile(body: ProfileBody, user_id: CurrentUser) -> ProfileResponse:
    service.update_profile(user_id, body)
    return ProfileResponse(username=body.username)
