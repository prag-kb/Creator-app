from datetime import datetime

from app.auth.passwords import DUMMY_PASSWORD_HASH, hash_password, verify_password
from app.auth.repository import create_user_with_email, find_user_by_email
from app.auth.schemas import INCORRECT_PASSWORD, PublicUser
from app.auth.session import start_session
from app.errors import AppError

# The session token and when it stops working.
Session = tuple[str, datetime]


def clean_email(email: str) -> str:
    return email.strip().lower()


def to_public_user(user: dict) -> PublicUser:
    return PublicUser(id=user["id"], email=user["email"], phone=user["phone"])


def lookup(raw_email: str) -> tuple[str, bool]:
    email = clean_email(raw_email)
    return email, find_user_by_email(email) is not None


def register(raw_email: str, password: str) -> tuple[PublicUser, Session]:
    password_hash = hash_password(password)
    user = create_user_with_email(clean_email(raw_email), password_hash)
    return to_public_user(user), start_session(user["id"])


def login(raw_email: str, password: str) -> tuple[PublicUser, Session]:
    user = find_user_by_email(clean_email(raw_email))
    password_hash = user["password_hash"] if user else None
    is_correct = verify_password(password_hash or DUMMY_PASSWORD_HASH, password)

    if not password_hash or not is_correct:
        raise AppError(401, "INCORRECT_PASSWORD", INCORRECT_PASSWORD)

    return to_public_user(user), start_session(user["id"])
