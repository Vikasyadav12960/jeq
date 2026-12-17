"""Bearer-token authentication for engine API routes."""

import secrets

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.types import ASGIApp

PROTECTED_PREFIXES: tuple[str, ...] = ("/api",)


def verify_bearer_token(authorization: str | None, expected_token: str) -> bool:
    """Return True if ``authorization`` carries ``expected_token`` as a bearer token.

    The comparison is constant-time so a wrong token cannot be recovered by
    timing. An empty ``expected_token`` never verifies.
    """
    if not authorization or not expected_token:
        return False
    scheme, _, credentials = authorization.partition(" ")
    if scheme.lower() != "bearer":
        return False
    candidate = credentials.strip().encode("utf-8")
    expected = expected_token.encode("utf-8")
    return secrets.compare_digest(candidate, expected)


def is_protected_path(path: str, prefixes: tuple[str, ...] = PROTECTED_PREFIXES) -> bool:
    """Return True if ``path`` is ``/api`` or sits under ``/api/``."""
    return any(path == prefix or path.startswith(f"{prefix}/") for prefix in prefixes)


class BearerAuthMiddleware(BaseHTTPMiddleware):
    """Reject unauthenticated requests to protected prefixes when a token is set.

    ``/health`` and other non-``/api`` routes stay open. When ``token`` is
    ``None`` or empty, authentication is disabled (standalone/headless runs
    without a configured token).
    """

    def __init__(
        self,
        app: ASGIApp,
        *,
        token: str | None,
        protected_prefixes: tuple[str, ...] = PROTECTED_PREFIXES,
    ) -> None:
        super().__init__(app)
        self._token = token
        self._protected_prefixes = protected_prefixes

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if (
            self._token
            and is_protected_path(request.url.path, self._protected_prefixes)
            and not verify_bearer_token(request.headers.get("authorization"), self._token)
        ):
            return JSONResponse(
                status_code=401,
                content={"detail": "Unauthorized"},
                headers={"WWW-Authenticate": "Bearer"},
            )
        return await call_next(request)
