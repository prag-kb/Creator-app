from datetime import UTC, datetime

from app.db import query
from app.profile.avatar import avatar_url_for


def sign_up(client):
    body = {"email": "aanya@example.com", "password": "Creator@123"}
    return client.post("/api/auth/register", json=body).json()["user"]["id"]


def test_it_is_401_without_a_session(new_client):
    res = new_client().get("/api/me")
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "UNAUTHENTICATED"


def test_a_fresh_account_has_no_profile_and_no_site(new_client):
    client = new_client()
    user_id = sign_up(client)
    res = client.get("/api/me")
    assert res.status_code == 200
    assert res.json() == {
        "user": {"id": user_id, "email": "aanya@example.com", "phone": None},
        "profile": None,
        "site": None,
    }


def test_a_finished_account_has_a_profile_and_a_site(new_client):
    client = new_client()
    user_id = sign_up(client)
    query(
        "UPDATE users SET first_name = 'Aanya', last_name = 'Rao', username = 'aanya',"
        " profile_completed_at = now() WHERE id = $1",
        [user_id],
    )
    query("INSERT INTO sites (user_id, color_id, font_id) VALUES ($1, 'ocean', 'serif')", [user_id])
    res = client.get("/api/me").json()
    assert res["profile"] == {"firstName": "Aanya", "lastName": "Rao", "username": "aanya", "avatarUrl": None}
    assert res["site"] == {"colorId": "ocean", "fontId": "serif"}

    query(
        "INSERT INTO avatars (user_id, mime, bytes, size, updated_at) VALUES ($1, 'image/png', $2, 3, $3)",
        [user_id, b"png", datetime(2026, 12, 29, 10, 0, 0, 123987, tzinfo=UTC)],
    )
    avatar_url = client.get("/api/me").json()["profile"]["avatarUrl"]
    assert avatar_url == f"/api/avatars/{user_id}?v=1798538400123"


def test_the_avatar_address_ends_with_javascript_milliseconds():
    updated_at = datetime(1970, 1, 1, 0, 0, 1, 999999, tzinfo=UTC)
    assert avatar_url_for("abc", updated_at) == "/api/avatars/abc?v=1999"
