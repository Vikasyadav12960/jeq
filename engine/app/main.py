"""FastAPI application factory for Jeq Engine."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.api.routes import router
from app.core.config import Settings, get_settings
from app.core.security import BearerAuthMiddleware

ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
ALLOWED_HEADERS = ["Authorization", "Content-Type"]


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build a configured FastAPI app.

    Bearer auth is registered before CORS so CORS wraps it: 401 responses and
    preflight requests from the desktop webview still carry CORS headers.
    """
    settings = settings or get_settings()

    app = FastAPI(title="Jeq Engine", version=__version__)
    app.state.settings = settings

    app.add_middleware(BearerAuthMiddleware, token=settings.auth_token)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=False,
        allow_methods=ALLOWED_METHODS,
        allow_headers=ALLOWED_HEADERS,
    )

    app.include_router(router)
    return app


app = create_app()
