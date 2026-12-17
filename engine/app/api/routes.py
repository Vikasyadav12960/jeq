"""HTTP routes for the engine.

M0 exposes only the unauthenticated liveness probe. Versioned ``/api/v1``
routes arrive with their milestones (see docs/API.md).
"""

from fastapi import APIRouter

from app import __version__

router = APIRouter()


@router.get("/health")
async def health() -> dict[str, str]:
    """Liveness probe. No auth, no database, no network."""
    return {"status": "ok", "service": "jeq-engine", "version": __version__}
