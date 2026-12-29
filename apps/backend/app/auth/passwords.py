import secrets

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error, InvalidHashError

# Argon2id with the same settings as the old API's argon2 library.
hasher = PasswordHasher()


def as_text(password: str) -> str:
    # JSON can carry half an emoji, which Python can't hash. Node swaps it for "\ufffd", so do the same.
    return password.encode("utf-16", "surrogatepass").decode("utf-16", "replace")


def hash_password(password: str) -> str:
    return hasher.hash(as_text(password))


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return hasher.verify(password_hash, as_text(password))  # raises for a wrong password
    except (Argon2Error, InvalidHashError):
        return False


# Compared when an email has no account, so a wrong email takes as long as a wrong password.
DUMMY_PASSWORD_HASH = hash_password(secrets.token_urlsafe(32))
