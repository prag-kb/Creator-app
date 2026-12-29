import pytest

from app.auth.passwords import DUMMY_PASSWORD_HASH, verify_password
from app.db import query

# Made by the old API's hashPassword("Creator@123"), so existing accounts keep working.
HASH_FROM_NODE = "$argon2id$v=19$m=65536,t=3,p=4$ToU9Mf0fOLGBX+Bu8Pgmsg$8Xh3u1Bc7bi3skiLLjRFEOYyWgqLkQzLg1NlYdZ+BPQ"

EMAIL = "aanya@example.com"
PASSWORD = "Creator@123"
INVALID_EMAIL = "Please enter a valid email address."
PASSWORD_RULES = "Password must be 8+ characters and include a letter, a number, and a symbol."
COOKIE_CLEARED = "creatorapp_session=;"


def register(client, email=EMAIL, password=PASSWORD):
    return client.post("/api/auth/register", json={"email": email, "password": password})


def lookup(client, email=EMAIL):
    return client.post("/api/auth/lookup", json={"email": email})


def log_in(client, email=EMAIL, password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def expire_sessions():
    query("UPDATE sessions SET expires_at = now() - interval '1 minute'")


def test_lookup_reports_an_unknown_email_as_not_existing(new_client):
    res = lookup(new_client(), "nobody@example.com")
    assert res.status_code == 200
    assert res.json() == {"email": "nobody@example.com", "exists": False}


def test_lookup_reports_a_registered_email_as_existing(new_client):
    register(new_client())
    res = lookup(new_client())
    assert res.status_code == 200
    assert res.json()["exists"] is True


def test_lookup_trims_the_email_and_ignores_capital_letters(new_client):
    register(new_client())
    res = lookup(new_client(), "  AANYA@Example.com \n")
    assert res.json() == {"email": EMAIL, "exists": True}


def test_register_returns_201_and_sets_an_http_only_cookie(new_client):
    res = register(new_client())
    assert res.status_code == 201
    user = res.json()["user"]
    assert user == {"id": user["id"], "email": EMAIL, "phone": None}
    cookie = res.headers["set-cookie"]
    assert cookie.startswith("creatorapp_session=")
    assert "HttpOnly" in cookie
    assert "samesite=lax" in cookie.lower()
    assert "Path=/" in cookie
    assert "expires=" in cookie.lower()
    assert "domain=" not in cookie.lower()
    assert "secure" not in cookie.lower()


def test_register_saves_the_email_in_small_letters(new_client):
    assert register(new_client(), "Aanya@Example.COM").json()["user"]["email"] == EMAIL


def test_register_twice_is_409_email_taken(new_client):
    register(new_client())
    res = register(new_client(), "AANYA@example.com")
    assert res.status_code == 409
    assert res.json() == {"error": {"code": "EMAIL_TAKEN", "message": "EMAIL_TAKEN"}}


@pytest.mark.parametrize("path", ["register", "login"])
def test_spaces_around_the_email_are_refused_when_signing_in(new_client, path):
    res = new_client().post(f"/api/auth/{path}", json={"email": f" {EMAIL} ", "password": PASSWORD})
    assert res.status_code == 400
    assert res.json()["error"]["message"] == INVALID_EMAIL


def test_login_works_with_the_right_password(new_client):
    register(new_client())
    client = new_client()
    res = log_in(client, "AANYA@example.com")
    assert res.status_code == 200
    assert res.json()["user"]["email"] == EMAIL
    assert client.get("/api/me").status_code == 200


@pytest.mark.parametrize("email", [EMAIL, "nobody@example.com"])
def test_a_wrong_password_and_an_unknown_email_answer_the_same(new_client, email):
    register(new_client())
    res = log_in(new_client(), email, "Wrong@1234")
    assert res.status_code == 401
    assert res.json() == {
        "error": {"code": "INCORRECT_PASSWORD", "message": "Incorrect password. Try again or reset it."}
    }


def test_login_with_an_unknown_email_still_checks_a_password(new_client, monkeypatch):
    # So that it takes as long as a wrong password, and nobody can tell which emails have an account.
    checked = []

    def fake_verify_password(password_hash, password):
        checked.append((password_hash, password))
        return False

    monkeypatch.setattr("app.auth.service.verify_password", fake_verify_password)
    assert log_in(new_client(), "nobody@example.com").status_code == 401
    assert checked == [(DUMMY_PASSWORD_HASH, PASSWORD)]


def test_an_account_without_a_password_cannot_log_in(new_client):
    query("INSERT INTO users (email) VALUES ($1)", [EMAIL])
    assert log_in(new_client()).status_code == 401


def test_logout_returns_204_and_signs_out(new_client):
    client = new_client()
    register(client)
    assert client.get("/api/me").status_code == 200
    res = client.post("/api/auth/logout")
    assert res.status_code == 204
    assert res.headers["set-cookie"].startswith(COOKIE_CLEARED)
    assert query("SELECT 1 FROM sessions") == []
    after = client.get("/api/me")
    assert after.status_code == 401
    assert after.json()["error"]["code"] == "UNAUTHENTICATED"


def test_logout_without_a_session_still_answers_204(new_client):
    res = new_client().post("/api/auth/logout")
    assert res.status_code == 204
    assert res.headers["set-cookie"].startswith(COOKIE_CLEARED)


def test_an_expired_session_is_401_and_clears_the_cookie(new_client):
    client = new_client()
    register(client)
    expire_sessions()
    res = client.get("/api/me")
    assert res.status_code == 401
    assert res.json() == {"error": {"code": "UNAUTHENTICATED", "message": "Please sign in."}}
    assert res.headers["set-cookie"].startswith(COOKIE_CLEARED)
    assert "Expires=Thu, 01 Jan 1970" in res.headers["set-cookie"]


def test_logout_clears_the_cookie_of_an_expired_session(new_client):
    client = new_client()
    register(client)
    expire_sessions()
    res = client.post("/api/auth/logout")
    assert res.status_code == 204
    assert res.headers["set-cookie"].startswith(COOKIE_CLEARED)
    assert "Expires=Thu, 01 Jan 1970" in res.headers["set-cookie"]


def test_the_11th_lookup_in_a_minute_is_429_rate_limited(new_client):
    client = new_client()
    for _ in range(10):
        assert lookup(client).status_code == 200
    res = lookup(client)
    assert res.status_code == 429
    assert res.json() == {"error": {"code": "RATE_LIMITED", "message": "Too many requests. Please try again shortly."}}


def test_lookup_register_and_login_share_one_count(new_client):
    client = new_client()
    for _ in range(4):
        lookup(client)
    for _ in range(3):
        register(client)
    for _ in range(3):
        log_in(client)
    for res in (lookup(client), register(client), log_in(client)):
        assert res.status_code == 429
    # The limit is checked before the body, and logout has no limit.
    assert client.post("/api/auth/login", json={}).status_code == 429
    assert client.post("/api/auth/logout").status_code == 204


# A message is checked only when we wrote it. None means Pydantic words it, and the website reads only the code.
BAD_BODIES = [
    ("lookup", {}, None),
    ("lookup", {"email": None}, None),
    ("lookup", {"email": 5}, None),
    ("lookup", {"email": True}, None),
    ("lookup", {"email": []}, None),
    ("lookup", {"email": {}}, None),
    ("lookup", {"email": ""}, INVALID_EMAIL),
    ("lookup", {"email": "not-an-email"}, INVALID_EMAIL),
    ("lookup", {"email": "a..@example.com."}, INVALID_EMAIL),
    ("lookup", [], None),
    ("lookup", "text", None),
    ("lookup", 5, None),
    ("register", {}, None),
    ("register", {"email": 5, "password": 5}, None),
    ("register", {"email": EMAIL}, None),
    ("register", {"email": EMAIL, "password": None}, None),
    ("register", {"email": EMAIL, "password": ""}, PASSWORD_RULES),
    ("register", {"email": EMAIL, "password": "Abc@123"}, PASSWORD_RULES),
    ("register", {"email": EMAIL, "password": "Creator@123456789"}, PASSWORD_RULES),
    ("register", {"email": EMAIL, "password": "12345678@"}, PASSWORD_RULES),
    ("register", {"email": EMAIL, "password": "Creator@abc"}, PASSWORD_RULES),
    ("register", {"email": EMAIL, "password": "Creator123"}, PASSWORD_RULES),
    ("login", {}, None),
    ("login", {"email": EMAIL}, None),
    ("login", {"email": EMAIL, "password": 5}, None),
    ("login", {"email": EMAIL, "password": ""}, "Enter your password."),
    ("login", {"email": EMAIL, "password": "x" * 17}, None),
]


def assert_refused(res, message=None):
    assert res.status_code == 400
    error = res.json()["error"]
    assert error["code"] == "VALIDATION_FAILED"
    if message:
        assert error["message"] == message


@pytest.mark.parametrize(("path", "body", "message"), BAD_BODIES)
def test_a_bad_body_is_400(new_client, path, body, message):
    assert_refused(new_client().post(f"/api/auth/{path}", json=body), message)


# No body at all, the word null, and a body that is not sent as JSON.
@pytest.mark.parametrize(
    ("content", "content_type"),
    [(None, None), ("null", "application/json"), ("email=a@example.com", "text/plain")],
)
def test_a_request_without_a_json_object_is_400(new_client, content, content_type):
    headers = {"content-type": content_type} if content_type else {}
    assert_refused(new_client().post("/api/auth/lookup", content=content, headers=headers))


def test_extra_fields_are_ignored(new_client):
    res = new_client().post("/api/auth/lookup", json={"email": EMAIL, "admin": True})
    assert res.status_code == 200


def test_a_password_hash_from_the_old_api_still_works():
    assert verify_password(HASH_FROM_NODE, PASSWORD)
    assert not verify_password(HASH_FROM_NODE, "Wrong@1234")
    assert not verify_password("not a hash", PASSWORD)


@pytest.mark.parametrize("path", ["register", "login"])
def test_half_an_emoji_in_a_password_is_400(new_client, path):
    body = b'{"email": "aanya@example.com", "password": "Abc@1234\\ud800"}'
    headers = {"content-type": "application/json"}
    assert_refused(new_client().post(f"/api/auth/{path}", content=body, headers=headers))


def test_an_emoji_counts_as_one_character(new_client):
    assert register(new_client(), password="Abcdefg1234567\U0001f600@").status_code == 201


def test_a_16_character_password_can_sign_in(new_client):
    password = "Creator@12345678"
    assert len(password) == 16
    register(new_client(), password=password)
    assert log_in(new_client(), password=password).status_code == 200
