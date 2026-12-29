"""Sign-in with email and password. Phone codes and forgot password are switched off, so they are not here."""

from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Response

from app.auth import service
from app.auth.schemas import LoginBody, LookupBody, LookupResponse, RegisterBody, UserResponse, read_form
from app.auth.session import end_session
from app.rate_limits import limit_auth
from app.session_cookie import clear_session_cookie, set_session_cookie

router = APIRouter(prefix="/api/auth")

# The three forms share one rate limit. It is checked before the body.
LIMITED = [Depends(limit_auth)]


# Does this email already have an account?
@router.post("/lookup", dependencies=LIMITED)
def lookup(body: Annotated[LookupBody, read_form(LookupBody)]) -> LookupResponse:
    email, exists = service.lookup(body.email)
    return LookupResponse(email=email, exists=exists)


@router.post("/register", status_code=201, dependencies=LIMITED)
def register(body: Annotated[RegisterBody, read_form(RegisterBody)], response: Response) -> UserResponse:
    user, (token, expires_at) = service.register(body.email, body.password)
    set_session_cookie(response, token, expires_at)
    return UserResponse(user=user)


@router.post("/login", dependencies=LIMITED)
def login(body: Annotated[LoginBody, read_form(LoginBody)], response: Response) -> UserResponse:
    user, (token, expires_at) = service.login(body.email, body.password)
    set_session_cookie(response, token, expires_at)
    return UserResponse(user=user)


@router.post("/logout", status_code=204)
def logout(creatorapp_session: Annotated[str | None, Cookie()] = None) -> Response:
    if creatorapp_session:
        end_session(creatorapp_session)
    response = Response(status_code=204)
    clear_session_cookie(response)
    return response
