from datetime import UTC, datetime

from app.db import query
from app.profile.avatar import avatar_url_for


def sign_up(client, email="aanya@example.com"):
    body = {"email": email, "password": "Creator@123"}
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


def finish_account(user_id, first_name, username, color_id):
    query(
        "UPDATE users SET first_name = $2, last_name = 'Rao', username = $3, profile_completed_at = now()"
        " WHERE id = $1",
        [user_id, first_name, username],
    )
    query("INSERT INTO sites (user_id, color_id, font_id) VALUES ($1, $2, 'serif')", [user_id, color_id])


def test_each_user_sees_only_their_own_account(new_client):
    first, second = new_client(), new_client()
    first_id = sign_up(first)
    second_id = sign_up(second, "vikram@example.com")
    finish_account(first_id, "Aanya", "aanya", "ocean")
    finish_account(second_id, "Vikram", "vikram", "forest")

    for client, user_id, username, color_id in [
        (first, first_id, "aanya", "ocean"),
        (second, second_id, "vikram", "forest"),
    ]:
        res = client.get("/api/me").json()
        assert res["user"]["id"] == user_id
        assert res["profile"]["username"] == username
        assert res["site"]["colorId"] == color_id


def test_the_avatar_address_ends_with_javascript_milliseconds():
    updated_at = datetime(1970, 1, 1, 0, 0, 1, 999999, tzinfo=UTC)
    assert avatar_url_for("abc", updated_at) == "/api/avatars/abc?v=1999"
