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
