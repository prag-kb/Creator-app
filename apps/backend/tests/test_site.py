import pytest

from app.db import query


def signed_in(new_client):
    client = new_client()
    client.post("/api/auth/register", json={"email": "aanya@example.com", "password": "Creator@123"})
    return client


def test_patch_shows_up_on_me(new_client):
    client = signed_in(new_client)
    res = client.patch("/api/site", json={"colorId": "orange", "fontId": "figtree", "extra": 1})
    assert res.status_code == 200
    assert res.json() == {"colorId": "orange", "fontId": "figtree"}
    assert client.get("/api/me").json()["site"] == {"colorId": "orange", "fontId": "figtree"}
    assert query("SELECT site_completed_at FROM users")[0]["site_completed_at"]


def test_the_theme_can_be_changed(new_client):
    client = signed_in(new_client)
    client.patch("/api/site", json={"colorId": "orange", "fontId": "figtree"})
    client.patch("/api/site", json={"colorId": "red", "fontId": "dm-sans"})
    assert query("SELECT color_id, font_id FROM sites") == [{"color_id": "red", "font_id": "dm-sans"}]


@pytest.mark.parametrize("body", [{"colorId": "teal", "fontId": "geist"}, {"colorId": "red", "fontId": "arial"}, {}])
def test_an_invalid_theme_is_400(new_client, body):
    res = signed_in(new_client).patch("/api/site", json=body)
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "VALIDATION_FAILED"


def test_patch_needs_auth(new_client):
    res = new_client().patch("/api/site", json={"colorId": "red", "fontId": "geist"})
    assert res.status_code == 401


def test_sign_in_is_checked_before_the_body(new_client):
    assert new_client().patch("/api/site", json={"colorId": "blue"}).status_code == 401
