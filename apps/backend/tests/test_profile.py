import json

import pytest

from app.db import query

PNG = bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000049454e44ae426082")
JPEG = b"\xff\xd8\xff\xe0" + bytes(20)
MAX_BYTES = 5 * 1024 * 1024
PROFILE = {"firstName": "Aanya", "lastName": "Kapoor", "username": "aanya"}

INVALID_REQUEST = {"code": "VALIDATION_FAILED", "message": "Invalid request."}
PHOTO_REQUIRED = {"code": "VALIDATION_FAILED", "message": "A profile photo is required"}
TOO_LARGE = {"code": "AVATAR_TOO_LARGE", "message": "This file is too large. Please use a PNG or JPG under 5MB."}
WRONG_TYPE = {"code": "AVATAR_WRONG_TYPE", "message": "Please use a PNG or JPG under 5MB."}


def png_bytes(total_size=0):
    return PNG + bytes(max(total_size - len(PNG), 0))


def signed_in(new_client, email="aanya@example.com"):
    client = new_client()
    client.post("/api/auth/register", json={"email": email, "password": "Creator@123"})
    return client


def upload(client, content=PNG, field="avatar", filename="photo.png"):
    return client.post("/api/profile/avatar", files={field: (filename, content, "image/png")})


def assert_error(res, status, error):
    assert res.status_code == status
    assert res.json() == {"error": error}


def test_username_check_needs_auth(new_client):
    res = new_client().get("/api/username/check", params={"u": "aanya"})
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "UNAUTHENTICATED"


def test_username_check_reports_availability_for_a_signed_in_user(new_client):
    client = signed_in(new_client)
    res = client.get("/api/username/check", params={"u": "aanya", "first": "Aanya", "last": "Kapoor"})
    assert res.status_code == 200
    assert res.json() == {"username": "aanya", "available": True, "suggestions": []}


def test_username_check_accepts_any_text_and_needs_only_u(new_client):
    res = signed_in(new_client).get("/api/username/check", params={"u": "  Not A Username! "})
    assert res.json() == {"username": "not a username!", "available": True, "suggestions": []}


def test_username_check_without_u_is_400(new_client):
    res = signed_in(new_client).get("/api/username/check")
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "VALIDATION_FAILED"


def test_avatar_png_upload_returns_an_avatar_url_and_the_image_is_served(new_client):
    client = signed_in(new_client)
    res = upload(client)
    assert res.status_code == 200
    avatar_url = res.json()["avatarUrl"]
    user_id = client.get("/api/me").json()["user"]["id"]
    assert avatar_url.startswith(f"/api/avatars/{user_id}?v=")
    assert avatar_url.split("?v=")[1].isdigit()

    image = new_client().get(avatar_url)  # no sign-in needed
    assert image.status_code == 200
    assert image.content == PNG
    assert image.headers["content-type"] == "image/png"
    assert image.headers["cache-control"] == "public, max-age=31536000, immutable"
    assert image.headers["cross-origin-resource-policy"] == "same-site"


def test_a_jpeg_is_served_as_a_jpeg_even_when_it_is_named_png(new_client):
    client = signed_in(new_client)
    avatar_url = upload(client, JPEG).json()["avatarUrl"]
    assert client.get(avatar_url).headers["content-type"] == "image/jpeg"


def test_a_new_photo_replaces_the_old_one(new_client):
    client = signed_in(new_client)
    upload(client)
    avatar_url = upload(client, JPEG).json()["avatarUrl"]
    assert client.get(avatar_url).content == JPEG
    assert query("SELECT size FROM avatars") == [{"size": len(JPEG)}]


def test_the_upload_needs_auth(new_client):
    res = upload(new_client())
    assert res.status_code == 401
    assert res.json()["error"]["code"] == "UNAUTHENTICATED"


def test_sign_in_is_checked_before_the_file(new_client):
    assert upload(new_client(), field="wrong").status_code == 401
    assert upload(new_client(), png_bytes(MAX_BYTES + 1)).status_code == 401


def test_an_upload_under_the_wrong_field_name_is_400(new_client):
    assert_error(upload(signed_in(new_client), field="wrong"), 400, INVALID_REQUEST)


def test_a_large_file_under_the_wrong_field_name_is_400_not_413(new_client):
    res = upload(signed_in(new_client), png_bytes(MAX_BYTES + 1), field="wrong")
    assert_error(res, 400, INVALID_REQUEST)


@pytest.mark.parametrize("second_field", ["avatar", "other"])
def test_more_than_one_file_is_400(new_client, second_field):
    files = [("avatar", ("a.png", PNG)), (second_field, ("b.png", PNG))]
    res = signed_in(new_client).post("/api/profile/avatar", files=files)
    assert_error(res, 400, INVALID_REQUEST)
    assert query("SELECT 1 FROM avatars") == []


def test_a_large_first_file_is_413_even_with_a_second_file(new_client):
    files = [("avatar", ("a.png", png_bytes(MAX_BYTES + 1))), ("avatar", ("b.png", PNG))]
    res = signed_in(new_client).post("/api/profile/avatar", files=files)
    assert_error(res, 413, TOO_LARGE)


def test_no_file_is_400_photo_required(new_client):
    client = signed_in(new_client)
    for res in [
        client.post("/api/profile/avatar"),
        client.post("/api/profile/avatar", json={"avatar": "x"}),
        client.post("/api/profile/avatar", data={"avatar": "just text"}),
    ]:
        assert_error(res, 400, PHOTO_REQUIRED)


def upload_parts(client, *parts):
    """Writes the upload by hand, because the client can't send a file with an empty name."""
    body = b"".join(
        f'--x\r\nContent-Disposition: form-data; name="{field}"; filename="{filename}"\r\n\r\n'.encode()
        + content
        + b"\r\n"
        for field, filename, content in parts
    )
    headers = {"Content-Type": "multipart/form-data; boundary=x"}
    return client.post("/api/profile/avatar", content=body + b"--x--\r\n", headers=headers)


def test_a_file_input_left_empty_is_400_photo_required(new_client):
    assert_error(upload_parts(signed_in(new_client), ("avatar", "", b"")), 400, PHOTO_REQUIRED)


def test_an_empty_file_input_still_counts_as_a_file(new_client):
    res = upload_parts(signed_in(new_client), ("other", "", b""), ("avatar", "a.png", PNG))
    assert_error(res, 400, INVALID_REQUEST)


def test_a_text_field_beside_the_photo_is_ignored(new_client):
    res = signed_in(new_client).post("/api/profile/avatar", data={"note": "hi"}, files={"avatar": ("a.png", PNG)})
    assert res.status_code == 200


def test_a_broken_upload_is_400(new_client):
    headers = {"Content-Type": "multipart/form-data"}  # no boundary
    res = signed_in(new_client).post("/api/profile/avatar", content=b"junk", headers=headers)
    assert_error(res, 400, INVALID_REQUEST)


def test_rejects_a_text_file_named_photo_png(new_client):
    res = upload(signed_in(new_client), b"just some text, not an image")
    assert_error(res, 415, WRONG_TYPE)


def test_an_empty_file_is_415(new_client):
    assert_error(upload(signed_in(new_client), b""), 415, WRONG_TYPE)


def test_a_file_of_exactly_5mb_is_accepted(new_client):
    assert upload(signed_in(new_client), png_bytes(MAX_BYTES)).status_code == 200


@pytest.mark.parametrize("size", [MAX_BYTES + 1, 6 * 1024 * 1024])
def test_rejects_a_file_over_5mb(new_client, size):
    assert_error(upload(signed_in(new_client), png_bytes(size)), 413, TOO_LARGE)


def test_patch_without_an_avatar_is_400_avatar_required(new_client):
    res = signed_in(new_client).patch("/api/profile", json=PROFILE)
    assert_error(res, 400, {"code": "AVATAR_REQUIRED", "message": "A profile photo is required"})


def test_patch_with_a_taken_username_is_409(new_client):
    first = signed_in(new_client, "first@example.com")
    upload(first)
    assert first.patch("/api/profile", json=PROFILE).status_code == 200

    second = signed_in(new_client, "second@example.com")
    upload(second)
    res = second.patch("/api/profile", json=PROFILE)
    assert_error(res, 409, {"code": "USERNAME_TAKEN", "message": "This username is already taken."})


def test_patch_shows_the_profile_on_me_and_your_own_username_can_be_saved_again(new_client):
    client = signed_in(new_client)
    avatar_url = upload(client).json()["avatarUrl"]
    res = client.patch("/api/profile", json=PROFILE)
    assert res.status_code == 200
    assert res.json() == {"username": "aanya"}

    profile = client.get("/api/me").json()["profile"]
    assert profile == {**PROFILE, "avatarUrl": avatar_url}

    check = client.get("/api/username/check", params={"u": "aanya", "first": "Aanya", "last": "Kapoor"})
    assert check.json()["available"] is True
    assert client.patch("/api/profile", json=PROFILE).status_code == 200


def test_patch_trims_the_names_and_the_username(new_client):
    client = signed_in(new_client)
    upload(client)
    body = {"firstName": "  Aanya ", "lastName": "\tKapoor\n", "username": " aanya.k_1 "}
    assert client.patch("/api/profile", json=body).json() == {"username": "aanya.k_1"}
    rows = query("SELECT first_name, last_name, username FROM users")
    assert rows == [{"first_name": "Aanya", "last_name": "Kapoor", "username": "aanya.k_1"}]


@pytest.mark.parametrize(
    "changed",
    [
        {"firstName": "   "},
        {"lastName": "x" * 51},
        {"username": "ab"},
        {"username": "a" * 31},
        {"username": "Aanya"},
        {"username": "aan ya"},
        {"username": "aanya\nx"},
        {"username": "aanya١"},
        {"username": 12345},
        {"firstName": None},
        {"firstName": "\ud800"},  # half an emoji can't be saved
    ],
)
def test_patch_refuses_bad_fields(new_client, changed):
    client = signed_in(new_client)
    upload(client)
    # Written by hand, because the client can't encode half an emoji itself.
    body = json.dumps({**PROFILE, **changed})
    res = client.patch("/api/profile", content=body, headers={"Content-Type": "application/json"})
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "VALIDATION_FAILED"


def test_patch_needs_auth_before_the_body_is_checked(new_client):
    assert new_client().patch("/api/profile", json={}).status_code == 401


def test_a_malformed_avatar_id_is_400_and_an_unknown_one_404(new_client):
    client = new_client()
    for bad in ["not-a-uuid", "0193d1a2000070008000000000000000", "0193d1a2-0000-0000-8000-000000000000"]:
        res = client.get(f"/api/avatars/{bad}")
        assert_error(res, 400, {"code": "VALIDATION_FAILED", "message": "Invalid UUID"})
    res = client.get("/api/avatars/0193d1a2-0000-7000-8000-000000000000")
    assert_error(res, 404, {"code": "NOT_FOUND", "message": "Not found."})
