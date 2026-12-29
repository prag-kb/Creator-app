import logging

from creatorapp_ai.model.post_json import ModelUnavailableError
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg.errors import InvalidTextRepresentation
from starlette.exceptions import HTTPException

from app.session_cookie import clear_session_cookie

logger = logging.getLogger(__name__)


class AppError(Exception):
    def __init__(self, status: int, code: str, message: str = ""):
        super().__init__(message or code)
        self.status = status
        self.code = code
        self.message = message or code


def error_response(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


def add_error_handlers(app: FastAPI) -> None:
    """Every error becomes { error: { code, message } }."""

    @app.exception_handler(AppError)
    def handle_app_error(_request, error: AppError):
        response = error_response(error.status, error.code, error.message)
        if error.code == "UNAUTHENTICATED":
            clear_session_cookie(response)  # an expired cookie is no use to the browser
        return response

    @app.exception_handler(RequestValidationError)
    def handle_validation_error(_request, error: RequestValidationError):
        first = error.errors()[0]
        # Broken JSON gets the general message, not the parser's own.
        if first["type"] == "json_invalid":
            return error_response(400, "VALIDATION_FAILED", "Invalid request.")
        message = first["msg"].removeprefix("Value error, ")
        return error_response(400, "VALIDATION_FAILED", message)

    # An unknown address, a wrong method, or a request that FastAPI can't read.
    @app.exception_handler(HTTPException)
    def handle_http_error(_request, error: HTTPException):
        if error.status_code in (404, 405):
            return error_response(404, "NOT_FOUND", "Not found.")
        return error_response(400, "VALIDATION_FAILED", "Invalid request.")

    # The AI model is off, too slow or out of free requests.
    @app.exception_handler(ModelUnavailableError)
    def handle_model_unavailable(_request, error: ModelUnavailableError):
        logger.error(str(error))  # the real reason is for us, not for the visitor
        message = "The assistant can't answer right now. Please try again later."
        return error_response(503, "AI_UNAVAILABLE", message)

    # An id that PostgreSQL can't read.
    @app.exception_handler(InvalidTextRepresentation)
    def handle_bad_id(_request, _error):
        return error_response(400, "VALIDATION_FAILED", "Invalid request.")

    # Anything else is a bug on our side. Uvicorn prints the details in the terminal.
    @app.exception_handler(Exception)
    def handle_bug(_request, _error):
        return error_response(500, "INTERNAL", "Something went wrong.")
