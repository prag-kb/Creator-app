from datetime import UTC, datetime, timedelta

EPOCH = datetime(1970, 1, 1, tzinfo=UTC)


def avatar_url_for(user_id: str, updated_at: datetime) -> str:
    # v changes with every new photo, so the browser does not show the old one.
    # Whole milliseconds, like JavaScript's getTime().
    version = (updated_at - EPOCH) // timedelta(milliseconds=1)
    return f"/api/avatars/{user_id}?v={version}"
