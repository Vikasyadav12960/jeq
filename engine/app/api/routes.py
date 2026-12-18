"""HTTP routes for the engine.

``/health`` is the unauthenticated M0 liveness probe. The ``/api/v1`` routes
below are the M1 additions: the settings store and the graceful shutdown hook.
See docs/API.md for the full contract.
"""

from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Body, Request

from app import __version__
from app.core.settings_store import AppSettings, SettingsStore

router = APIRouter()
api_router = APIRouter(prefix="/api/v1")


@router.get("/health")
async def health() -> dict[str, str]:
    """Liveness probe. No auth, no database, no network."""
    return {"status": "ok", "service": "jeq-engine", "version": __version__}


def _settings_store(request: Request) -> SettingsStore:
    return request.app.state.settings_store


@api_router.get("/settings", response_model=AppSettings)
async def read_settings(request: Request) -> AppSettings:
    """Return the non-secret app settings, filling in defaults for a fresh install."""
    return _settings_store(request).load()


@api_router.patch("/settings", response_model=AppSettings)
async def update_settings(
    request: Request,
    payload: Annotated[dict[str, Any], Body()],
) -> AppSettings:
    """Apply a partial settings update. Unknown or secret-looking fields are a 422."""
    return _settings_store(request).patch(payload)


@api_router.post("/engine/shutdown", status_code=202)
async def shutdown_engine(request: Request, background_tasks: BackgroundTasks) -> dict[str, str]:
    """Ask the host process to exit gracefully, after this response is sent.

    The serve runner installs ``app.state.shutdown_callback``; tests and
    embedders can inject their own.
    """
    callback = getattr(request.app.state, "shutdown_callback", None)
    if callback is not None:
        background_tasks.add_task(callback)
    return {"status": "shutting_down"}
