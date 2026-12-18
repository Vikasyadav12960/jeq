"""FastAPI application factory for Jeq Engine."""

import secrets

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.api.errors import install_exception_handlers
from app.api.routes import api_router, router
from app.core.config import Settings, get_settings
from app.core.security import BearerAuthMiddleware
from app.core.settings_store import SettingsStore

ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
ALLOWED_HEADERS = ["Authorization", "Content-Type"]


def create_app(
    settings: Settings | None = None,
    *,
    settings_store: SettingsStore | None = None,
) -> FastAPI:
    """Build a configured FastAPI app.

    Every ``/api/*`` route requires a bearer token; there is no unauthenticated
    mode. When ``settings.auth_token`` is unset a per-launch token is generated
    with ``secrets.token_hex(32)`` and written back to ``settings.auth_token``,
    so the active token is reachable as ``app.state.engine_token``.

    ``settings_store`` lets tests point at a temp directory; it defaults to
    ``<settings.data_dir>/config.json``.

    Bearer auth is registered before CORS so CORS wraps it: 401 responses and
    preflight requests from the desktop webview still carry CORS headers.
    """
    settings = settings or get_settings()
    token = settings.auth_token or secrets.token_hex(32)
    settings.auth_token = token

    app = FastAPI(title="Jeq Engine", version=__version__)
    app.state.settings = settings
    app.state.engine_token = token
    app.state.settings_store = settings_store or SettingsStore(settings.data_dir)
    app.state.shutdown_callback = None

    install_exception_handlers(app)
    app.add_middleware(BearerAuthMiddleware, token=token)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=ALLOWED_METHODS,
        allow_headers=ALLOWED_HEADERS,
    )

    app.include_router(router)
    app.include_router(api_router)
    return app


app = create_app()
