"""Exception handlers that render every failure as the docs/API.md error envelope."""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.errors import error_response
from app.core.settings_store import SettingsValidationError


def _request_validation_details(exc: RequestValidationError) -> dict[str, Any]:
    errors = [
        {
            "loc": ".".join(str(part) for part in error.get("loc", ())),
            "type": error.get("type", ""),
            "msg": error.get("msg", ""),
        }
        for error in exc.errors()
    ]
    return {"errors": errors}


def install_exception_handlers(app: FastAPI) -> None:
    """Register envelope-shaped handlers for request and settings validation."""

    @app.exception_handler(RequestValidationError)
    async def _handle_request_validation(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return error_response(
            422,
            "validation_failed",
            "Request validation failed.",
            details=_request_validation_details(exc),
        )

    @app.exception_handler(SettingsValidationError)
    async def _handle_settings_validation(
        request: Request, exc: SettingsValidationError
    ) -> JSONResponse:
        return error_response(422, "validation_failed", exc.message, details=exc.details)
