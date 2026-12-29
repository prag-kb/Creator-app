from datetime import UTC, datetime, timedelta

EPOCH = datetime(1970, 1, 1, tzinfo=UTC)


def avatar_url_for(user_id: str, updated_at: datetime) -> str:
    # v changes with every new photo, so the browser does not show the old one.
    # Whole milliseconds, like JavaScript's getTime().
    version = (updated_at - EPOCH) // timedelta(milliseconds=1)
    return f"/api/avatars/{user_id}?v={version}"


# Reads the first bytes of the file, because a file name or type can be faked.
def detect_image_type(photo: bytes) -> str | None:
    if photo.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if photo.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    return None
