"""M0 smoke tests: health probe, bearer auth on /api, and locked CORS origins."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

TOKEN = "test-token-123"


def make_app(auth_token: str = "") -> FastAPI:
    # Empty token normalizes to None, so env vars on the host cannot leak in.
    return create_app(Settings(_env_file=None, auth_token=auth_token))


def make_client_with_probe(auth_token: str = "") -> TestClient:
    """App with a throwaway /api route so auth success is observable as 200."""
    app = make_app(auth_token)

    @app.get("/api/probe")
    async def probe() -> dict[str, bool]:
        return {"ok": True}

    return TestClient(app)


def test_health_returns_ok() -> None:
    with TestClient(make_app()) as client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "jeq-engine",
        "version": "0.1.0",
    }


def test_health_stays_open_when_auth_token_configured() -> None:
    with make_client_with_probe(TOKEN) as client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_api_requires_bearer_token_when_configured() -> None:
    with make_client_with_probe(TOKEN) as client:
        missing = client.get("/api/probe")
        wrong_scheme = client.get("/api/probe", headers={"Authorization": "Basic abc"})
        wrong_token = client.get("/api/probe", headers={"Authorization": "Bearer nope"})
        valid = client.get("/api/probe", headers={"Authorization": f"Bearer {TOKEN}"})

    assert missing.status_code == 401
    assert missing.headers["www-authenticate"] == "Bearer"
    assert wrong_scheme.status_code == 401
    assert wrong_token.status_code == 401
    assert valid.status_code == 200
    assert valid.json() == {"ok": True}


def test_api_is_open_when_no_token_configured() -> None:
    with make_client_with_probe("") as client:
        response = client.get("/api/probe")
    assert response.status_code == 200


def test_cors_allows_only_localhost_origins() -> None:
    with TestClient(make_app()) as client:
        allowed = client.options(
            "/health",
            headers={"Origin": "tauri://localhost", "Access-Control-Request-Method": "GET"},
        )
        blocked = client.options(
            "/health",
            headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
        )

    assert allowed.status_code == 200
    assert allowed.headers["access-control-allow-origin"] == "tauri://localhost"
    assert "access-control-allow-origin" not in blocked.headers
