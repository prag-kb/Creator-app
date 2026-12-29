import pytest

from app.db import query
from app.errors import AppError
from app.profile.avatar import detect_image_type
from app.profile.schemas import ProfileBody
from app.profile.service import check_username, update_profile


def create_user(email, username=None):
    rows = query("INSERT INTO users (email, username) VALUES ($1, $2) RETURNING id", [email, username])
    return rows[0]["id"]


def check(user_id):
    return check_username(user_id, "aanya", "Aanya", "Kapoor").model_dump()


def test_a_taken_username_gets_three_suggestions():
    user_id = create_user("me@example.com")
    create_user("other@example.com", "aanya")
    assert check(user_id) == {
        "username": "aanya",
        "available": False,
        "suggestions": ["aanya.kapoor", "aanya_k", "itsaanya"],
    }


def test_suggestions_that_are_also_taken_are_removed():
    user_id = create_user("me@example.com")
    create_user("other@example.com", "aanya")
    create_user("another@example.com", "aanya_k")
    result = check(user_id)
    assert result["available"] is False
    assert result["suggestions"] == ["aanya.kapoor", "itsaanya"]


def test_your_own_username_counts_as_available():
    user_id = create_user("aanya@example.com", "aanya")
    assert check(user_id) == {"username": "aanya", "available": True, "suggestions": []}


def test_without_names_the_suggestions_come_from_the_username():
    user_id = create_user("me@example.com")
    create_user("other@example.com", "aanya")
    suggestions = check_username(user_id, " AANYA ", "  ", "!!").suggestions
    assert suggestions == ["aanya.creator", "aanya_1", "itsaanya"]


def test_saving_a_profile_without_a_photo_is_refused():
    user_id = create_user("me@example.com")
    with pytest.raises(AppError) as error:
        update_profile(user_id, ProfileBody(first_name="Aanya", last_name="Kapoor", username="aanya"))
    assert (error.value.status, error.value.code) == (400, "AVATAR_REQUIRED")


def test_the_image_type_comes_from_the_first_bytes():
    assert detect_image_type(bytes.fromhex("89504e470d0a1a0a00")) == "image/png"
    assert detect_image_type(bytes.fromhex("ffd8ffe0")) == "image/jpeg"
    assert detect_image_type(b"GIF89a") is None
    assert detect_image_type(bytes.fromhex("89504e47")) is None
    assert detect_image_type(b"") is None
