import pytest

from app.auth.service import login, lookup, register
from app.errors import AppError


def test_it_cleans_the_case_and_spaces_of_an_email():
    user, _session = register(" Aanya@Example.com ", "Creator@123")
    assert user.email == "aanya@example.com"
    assert lookup("aanya@example.com") == ("aanya@example.com", True)
    assert lookup("  AANYA@example.com ") == ("aanya@example.com", True)
    logged_in, _session = login(" Aanya@Example.com ", "Creator@123")
    assert logged_in.email == "aanya@example.com"


def test_login_with_an_unknown_email_is_incorrect_password():
    with pytest.raises(AppError) as error:
        login("nobody@example.com", "Creator@123")
    assert (error.value.status, error.value.code) == (401, "INCORRECT_PASSWORD")


def test_login_with_a_wrong_password_is_incorrect_password():
    register("aanya@example.com", "Creator@123")
    with pytest.raises(AppError) as error:
        login("aanya@example.com", "Wrong@1234")
    assert (error.value.status, error.value.code) == (401, "INCORRECT_PASSWORD")


def test_registering_the_same_email_is_email_taken():
    register("aanya@example.com", "Creator@123")
    with pytest.raises(AppError) as error:
        register("AANYA@example.com", "Creator@123")
    assert (error.value.status, error.value.code) == (409, "EMAIL_TAKEN")
