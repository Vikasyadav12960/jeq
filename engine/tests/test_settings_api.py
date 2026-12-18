"""GET/PATCH /api/v1/settings: auth, envelope errors, persistence, store injection."""

import json

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.settings_store import SettingsStore
from app.main import create_app

TOKEN = "test-token-123"
AUTH = {"Authorization": f"Bearer {TOKEN}"}


def make_client(tmp_path, *, store: SettingsStore | None = None) -> TestClient:
    settings = Settings(_env_file=None, auth_token=TOKEN, data_dir=tmp_path)
    return TestClient(create_app(settings, settings_store=store))


def test_settings_require_bearer_token(tmp_path) -> None:
    with make_client(tmp_path) as client:
        read = client.get("/api/v1/settings")
        write = client.patch("/api/v1/settings", json={"theme": "dark"})

    for response in (read, write):
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "unauthorized"
        assert response.headers["www-authenticate"] == "Bearer"


def test_get_settings_returns_defaults(tmp_path) -> None:
    with make_client(tmp_path) as client:
        response = client.get("/api/v1/settings", headers=AUTH)

    assert response.status_code == 200
    assert response.json() == {
        "default_provider": "ollama",
        "default_model": None,
        "workspace_root": str(tmp_path / "workspace"),
        "theme": "system",
        "onboarding_complete": False,
    }


def test_patch_settings_updates_and_persists(tmp_path) -> None:
    with make_client(tmp_path) as client:
        response = client.patch(
            "/api/v1/settings",
            headers=AUTH,
            json={"theme": "dark", "onboarding_complete": True, "default_model": "llama3.2:3b"},
        )

    assert response.status_code == 200
    assert response.json() == {
        "default_provider": "ollama",
        "default_model": "llama3.2:3b",
        "workspace_root": str(tmp_path / "workspace"),
        "theme": "dark",
        "onboarding_complete": True,
    }
    on_disk = json.loads((tmp_path / "config.json").read_text(encoding="utf-8"))
    assert on_disk["theme"] == "dark"

    # A fresh app pointed at the same data dir sees the stored values.
    with make_client(tmp_path) as client:
        reloaded = client.get("/api/v1/settings", headers=AUTH)
    assert reloaded.json()["theme"] == "dark"
    assert reloaded.json()["onboarding_complete"] is True


def test_patch_settings_rejects_invalid_theme(tmp_path) -> None:
    with make_client(tmp_path) as client:
        response = client.patch("/api/v1/settings", headers=AUTH, json={"theme": "neon"})

    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "validation_failed"
    assert body["error"]["details"]["errors"][0]["loc"] == "theme"
    assert not (tmp_path / "config.json").exists()


def test_patch_settings_rejects_unknown_fields(tmp_path) -> None:
    with make_client(tmp_path) as client:
        response = client.patch("/api/v1/settings", headers=AUTH, json={"colour": "blue"})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_failed"


def test_patch_settings_rejects_secret_fields(tmp_path) -> None:
    with make_client(tmp_path) as client:
        response = client.patch(
            "/api/v1/settings", headers=AUTH, json={"api_key": "sk-live-do-not-store"}
        )

    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "validation_failed"
    assert body["error"]["details"]["errors"][0]["type"] == "secret_field"
    assert "sk-live-do-not-store" not in response.text
    assert not (tmp_path / "config.json").exists()


def test_patch_settings_rejects_non_object_body(tmp_path) -> None:
    with make_client(tmp_path) as client:
        response = client.patch("/api/v1/settings", headers=AUTH, json=["theme"])

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_failed"


def test_injected_settings_store_is_used(tmp_path) -> None:
    store = SettingsStore(tmp_path / "injected")
    with make_client(tmp_path, store=store) as client:
        response = client.patch("/api/v1/settings", headers=AUTH, json={"theme": "light"})

    assert response.status_code == 200
    assert store.load().theme == "light"
    assert (tmp_path / "injected" / "config.json").exists()
    assert not (tmp_path / "config.json").exists()
