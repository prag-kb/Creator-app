from datetime import UTC, datetime

from app.schemas import to_js_time


def test_an_unknown_address_is_404_not_found(new_client):
    res = new_client().get("/api/nope")
    assert res.status_code == 404
    assert res.json() == {"error": {"code": "NOT_FOUND", "message": "Not found."}}


def test_a_json_body_over_100_kb_is_413(new_client):
    res = new_client().post("/api/nope", json={"pad": "x" * (150 * 1024)})
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "VALIDATION_FAILED"


def test_times_look_like_javascript_times():
    assert to_js_time(datetime(2026, 12, 29, 10, 0, tzinfo=UTC)) == "2026-12-29T10:00:00.000Z"


def send_broken_json(client, body="{not json"):
    return client.post("/api/auth/lookup", content=body, headers={"content-type": "application/json"})


def test_malformed_json_is_400_validation_failed(new_client):
    res = send_broken_json(new_client())
    assert res.status_code == 400
    assert res.json() == {"error": {"code": "VALIDATION_FAILED", "message": "Invalid request."}}


def test_no_error_body_contains_a_stack(new_client):
    client = new_client()
    responses = [
        client.get("/api/nope"),
        send_broken_json(client, "{bad"),
        client.post("/api/auth/lookup", json={"email": "not-an-email"}),
        client.get("/api/me"),
        client.post("/api/auth/login", json={"email": "x@example.com", "password": "Wrong@1234"}),
    ]
    for res in responses:
        assert res.status_code >= 400
        assert "stack" not in res.text
        assert list(res.json()) == ["error"]


def test_the_size_check_ignores_the_case_of_the_content_type(new_client):
    body = b'"' + b"x" * (150 * 1024) + b'"'
    res = new_client().post("/api/nope", content=body, headers={"content-type": "Application/JSON"})
    assert res.status_code == 413


def test_a_big_json_body_sent_in_chunks_is_413(new_client):
    def chunks():  # sent this way, a request has no Content-Length
        yield b'"'
        for _ in range(150):
            yield b"x" * 1024
        yield b'"'

    res = new_client().post("/api/auth/lookup", content=chunks(), headers={"content-type": "application/json"})
    assert "content-length" not in res.request.headers
    assert res.status_code == 413
    assert res.json()["error"]["code"] == "VALIDATION_FAILED"
