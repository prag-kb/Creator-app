"""The same checks and messages as packages/shared/src/auth.schema.ts."""

import re
from typing import Annotated, Any

from fastapi import Body, Depends
from fastapi.exceptions import RequestValidationError
from pydantic import BeforeValidator, Field, ValidationError

from app.errors import AppError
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

# What JavaScript's trim() removes. Python's strip() alone has a slightly different list.
JS_SPACES = (
    "\t\n\v\f\r \xa0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a"
    "\u2028\u2029\u202f\u205f\u3000\ufeff"
)

# The value of a field that was not sent. null is different: it arrives as None.
MISSING = object()


def js_type_name(value: Any) -> str:
    """What Zod calls the type of a JSON value."""
    if value is MISSING:
        return "undefined"
    if value is None:
        return "null"
    if isinstance(value, bool):  # before numbers, because a bool is also an int in Python
        return "boolean"
    names = {str: "string", int: "number", float: "number", list: "array", dict: "object"}
    return names[type(value)]


def require_string(value: Any) -> str:
    if isinstance(value, str):
        return value
    # A ValueError, because Pydantic turns only that into a 400.
    raise ValueError(f"Invalid input: expected string, received {js_type_name(value)}")


def check_email(value: Any) -> str:
    # Register and login answer with this message for a wrong type too.
    if not isinstance(value, str) or not re.fullmatch(EMAIL_PATTERN, value):
        raise ValueError(INVALID_EMAIL)
    return value


def check_lookup_email(value: Any) -> str:
    # Only the first form trims the email.
    return check_email(require_string(value).strip(JS_SPACES))


def check_login_password(value: Any) -> str:
    password = require_string(value)
    if not password:
        raise ValueError(PASSWORD_REQUIRED)
    if len(password) > PASSWORD_MAX_LENGTH:
        raise ValueError(f"Too big: expected string to have <={PASSWORD_MAX_LENGTH} characters")
    return password


def is_strong_password(password: str) -> bool:
    # JavaScript counts an emoji as 2 characters, so count the same way.
    length = len(password.encode("utf-16-le", "surrogatepass")) // 2
    return bool(
        re.search("[A-Za-z]", password)
        and re.search("[0-9]", password)
        and re.search("[^A-Za-z0-9]", password)
        and PASSWORD_MIN_LENGTH <= length <= PASSWORD_MAX_LENGTH
    )


def check_new_password(value: Any) -> str:
    password = require_string(value)
    if not is_strong_password(password):
        raise ValueError(PASSWORD_RULES)
    return password


def form_field(check):
    """A field that runs its check even when it was not sent."""
    return Annotated[str, BeforeValidator(check), Field(default=MISSING, validate_default=True)]


class LookupBody(ApiModel):
    email: form_field(check_lookup_email)


class LoginBody(ApiModel):
    email: form_field(check_email)
    password: form_field(check_login_password)


class RegisterBody(ApiModel):
    email: form_field(check_email)
    password: form_field(check_new_password)


def read_form(model: type[ApiModel]):
    """Checks the body as the old API did. No JSON body counts as an empty one."""

    def read(body: Annotated[Any, Body()] = None):
        if body is None or isinstance(body, bytes):  # nothing sent, or not sent as JSON
            body = {}
        if isinstance(body, list):
            raise AppError(400, "VALIDATION_FAILED", "Invalid input: expected object, received array")
        if not isinstance(body, dict):
            raise AppError(400, "VALIDATION_FAILED", "Invalid request.")
        try:
            return model.model_validate(body)
        except ValidationError as error:
            raise RequestValidationError(error.errors()) from error

    return Depends(read)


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
