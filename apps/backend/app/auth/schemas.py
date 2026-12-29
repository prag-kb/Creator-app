"""The same rules as packages/shared/src/auth.schema.ts."""

import re
from typing import Annotated

from pydantic import AfterValidator, Field

from app.schemas import ApiModel

# Copy taken from Figma.
INVALID_EMAIL = "Please enter a valid email address."
PASSWORD_RULES = "Password must be 8+ characters and include a letter, a number, and a symbol."
PASSWORD_REQUIRED = "Enter your password."
INCORRECT_PASSWORD = "Incorrect password. Try again or reset it."

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 16

# Zod's own email pattern. Pydantic's EmailStr refuses some addresses that Zod accepts.
EMAIL_PATTERN = r"(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}"


def check_email(email: str) -> str:
    if not re.fullmatch(EMAIL_PATTERN, email):
        raise ValueError(INVALID_EMAIL)
    return email


def check_characters(password: str) -> str:
    # Only for a new password: half an emoji can't be hashed, and encode() raises a ValueError for it,
    # so the answer is a 400. A login password needs no check, because its max_length already refuses it.
    password.encode()
    return password


def check_login_password(password: str) -> str:
    if not password:
        raise ValueError(PASSWORD_REQUIRED)
    return password


def check_new_password(password: str) -> str:
    is_strong = (
        PASSWORD_MIN_LENGTH <= len(password) <= PASSWORD_MAX_LENGTH
        and re.search("[A-Za-z]", password)
        and re.search("[0-9]", password)
        and re.search("[^A-Za-z0-9]", password)
    )
    if not is_strong:
        raise ValueError(PASSWORD_RULES)
    return password


Email = Annotated[str, AfterValidator(check_email)]
# Only the first form trims the email.
TrimmedEmail = Annotated[str, AfterValidator(str.strip), AfterValidator(check_email)]
LoginPassword = Annotated[str, Field(max_length=PASSWORD_MAX_LENGTH), AfterValidator(check_login_password)]
NewPassword = Annotated[str, AfterValidator(check_new_password), AfterValidator(check_characters)]


class LookupBody(ApiModel):
    email: TrimmedEmail


class LoginBody(ApiModel):
    email: Email
    password: LoginPassword


class RegisterBody(ApiModel):
    email: Email
    password: NewPassword


class PublicUser(ApiModel):
    """What the browser may see. The password hash stays out."""

    id: str
    email: str | None
    phone: str | None


class UserResponse(ApiModel):
    user: PublicUser


class LookupResponse(ApiModel):
    email: str
    exists: bool
