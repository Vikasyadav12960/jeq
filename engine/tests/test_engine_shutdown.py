"""POST /api/v1/engine/shutdown: auth, 202 body, and callback dispatch."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

TOKEN = "test-token-123"
AUTH = {"Authorization": f"Bearer {TOKEN}"}


def make_app(tmp_path) -> FastAPI:
    return create_app(Settings(_env_file=None, auth_token=TOKEN, data_dir=tmp_path))


def test_shutdown_requires_bearer_token(tmp_path) -> None:
    with TestClient(make_app(tmp_path)) as client:
        response = client.post("/api/v1/engine/shutdown")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "unauthorized"


def test_shutdown_returns_202_and_invokes_callback(tmp_path) -> None:
    app = make_app(tmp_path)
    calls: list[str] = []
    app.state.shutdown_callback = lambda: calls.append("shutdown")

    with TestClient(app) as client:
        response = client.post("/api/v1/engine/shutdown", headers=AUTH)

    assert response.status_code == 202
    assert response.json() == {"status": "shutting_down"}
    assert calls == ["shutdown"]


def test_shutdown_supports_async_callback(tmp_path) -> None:
    app = make_app(tmp_path)
    calls: list[str] = []

    async def stop() -> None:
        calls.append("shutdown")

    app.state.shutdown_callback = stop
    with TestClient(app) as client:
        response = client.post("/api/v1/engine/shutdown", headers=AUTH)

    assert response.status_code == 202
    assert calls == ["shutdown"]


def test_shutdown_without_callback_still_returns_202(tmp_path) -> None:
    """Embedders and tests may run without a serve runner; the route stays honest."""
    with TestClient(make_app(tmp_path)) as client:
        response = client.post("/api/v1/engine/shutdown", headers=AUTH)

    assert response.status_code == 202
    assert response.json() == {"status": "shutting_down"}
