"""M1 smoke tests: health probe, always-on bearer auth, and locked CORS origins."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

TOKEN = "test-token-123"
UNAUTHORIZED_BODY = {
    "error": {
        "code": "unauthorized",
        "message": "Missing or invalid bearer token.",
        "details": {},
    }
}


def make_settings(tmp_path, auth_token: str = TOKEN) -> Settings:
    # Explicit fields plus ``_env_file=None`` keep host env vars from leaking in.
    return Settings(_env_file=None, auth_token=auth_token, data_dir=tmp_path)


def make_app(tmp_path, auth_token: str = TOKEN) -> FastAPI:
    return create_app(make_settings(tmp_path, auth_token))


def add_probe(app: FastAPI) -> FastAPI:
    """Add a throwaway /api route so auth success is observable as 200."""

    @app.get("/api/probe")
    async def probe() -> dict[str, bool]:
        return {"ok": True}

    return app


def make_client_with_probe(tmp_path, auth_token: str = TOKEN) -> TestClient:
    return TestClient(add_probe(make_app(tmp_path, auth_token)))


def test_health_returns_exact_ok_body(tmp_path) -> None:
    with TestClient(make_app(tmp_path)) as client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "jeq-engine",
        "version": "0.1.0",
    }


def test_health_stays_open_without_a_token(tmp_path) -> None:
    with TestClient(make_app(tmp_path)) as client:
        response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_api_always_requires_bearer_token(tmp_path) -> None:
    with make_client_with_probe(tmp_path) as client:
        missing = client.get("/api/probe")
        wrong_scheme = client.get("/api/probe", headers={"Authorization": "Basic abc"})
        wrong_token = client.get("/api/probe", headers={"Authorization": "Bearer nope"})
        valid = client.get("/api/probe", headers={"Authorization": f"Bearer {TOKEN}"})

    assert missing.status_code == 401
    assert missing.headers["www-authenticate"] == "Bearer"
    assert missing.json() == UNAUTHORIZED_BODY
    assert wrong_scheme.status_code == 401
    assert wrong_token.status_code == 401
    assert valid.status_code == 200
    assert valid.json() == {"ok": True}


def test_generated_token_gates_api_when_none_configured(tmp_path) -> None:
    app = add_probe(make_app(tmp_path, auth_token=""))
    token = app.state.engine_token
    assert isinstance(token, str)
    assert len(token) == 64
    assert app.state.settings.auth_token == token

    with TestClient(app) as client:
        missing = client.get("/api/probe")
        valid = client.get("/api/probe", headers={"Authorization": f"Bearer {token}"})

    assert missing.status_code == 401
    assert missing.json() == UNAUTHORIZED_BODY
    assert valid.status_code == 200


def test_each_app_generates_a_distinct_token(tmp_path) -> None:
    first = make_app(tmp_path, auth_token="")
    second = make_app(tmp_path, auth_token="")
    assert first.state.engine_token != second.state.engine_token


def test_cors_allows_only_localhost_origins(tmp_path) -> None:
    with TestClient(make_app(tmp_path)) as client:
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


def test_unauthorized_response_carries_cors_headers(tmp_path) -> None:
    """The webview must be able to read the 401 body, so CORS wraps auth."""
    with make_client_with_probe(tmp_path) as client:
        response = client.get("/api/probe", headers={"Origin": "tauri://localhost"})

    assert response.status_code == 401
    assert response.headers["access-control-allow-origin"] == "tauri://localhost"
