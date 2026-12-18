"""SettingsStore: defaults, atomic writes, validation, secret rejection, corruption."""

import json
import os

import pytest

from app.core.settings_store import (
    AppSettings,
    SettingsStore,
    SettingsValidationError,
)


def test_defaults_when_file_is_missing(tmp_path) -> None:
    data_dir = tmp_path / "data"
    store = SettingsStore(data_dir)

    settings = store.load()

    assert settings == AppSettings(
        default_provider="ollama",
        default_model=None,
        workspace_root=str(data_dir / "workspace"),
        theme="system",
        onboarding_complete=False,
    )
    assert not (data_dir / "config.json").exists()
    assert not data_dir.exists(), "reads must not create the data directory"


def test_patch_persists_and_reloads(tmp_path) -> None:
    store = SettingsStore(tmp_path)

    updated = store.patch(
        {"theme": "dark", "onboarding_complete": True, "default_model": "llama3.2:3b"}
    )

    assert updated.theme == "dark"
    assert updated.onboarding_complete is True
    assert updated.default_model == "llama3.2:3b"
    on_disk = json.loads((tmp_path / "config.json").read_text(encoding="utf-8"))
    assert on_disk == updated.model_dump()
    assert SettingsStore(tmp_path).load() == updated


def test_patch_is_partial_and_keeps_other_fields(tmp_path) -> None:
    store = SettingsStore(tmp_path)
    store.patch({"default_provider": "lmstudio", "theme": "light"})

    updated = store.patch({"onboarding_complete": True})

    assert updated.default_provider == "lmstudio"
    assert updated.theme == "light"
    assert updated.onboarding_complete is True


def test_patch_explicit_null_clears_default_model(tmp_path) -> None:
    store = SettingsStore(tmp_path)
    store.patch({"default_model": "qwen2.5-coder:3b"})

    updated = store.patch({"default_model": None})

    assert updated.default_model is None


def test_workspace_root_defaults_under_data_dir(tmp_path) -> None:
    store = SettingsStore(tmp_path / "jeq")
    assert store.load().workspace_root == str(tmp_path / "jeq" / "workspace")

    store.patch({"workspace_root": str(tmp_path / "elsewhere")})
    assert store.load().workspace_root == str(tmp_path / "elsewhere")


def test_patch_rejects_unknown_fields(tmp_path) -> None:
    store = SettingsStore(tmp_path)

    with pytest.raises(SettingsValidationError) as excinfo:
        store.patch({"theme": "dark", "colour": "blue"})

    assert excinfo.value.message == "Invalid settings patch."
    assert excinfo.value.details["errors"][0]["type"] == "extra_forbidden"
    assert not (tmp_path / "config.json").exists()


def test_patch_rejects_invalid_theme(tmp_path) -> None:
    store = SettingsStore(tmp_path)

    with pytest.raises(SettingsValidationError):
        store.patch({"theme": "neon"})

    assert store.load().theme == "system"


@pytest.mark.parametrize(
    "field",
    ["api_key", "token", "secret", "password", "openai_api_key", "Authorization", "bearer"],
)
def test_patch_rejects_secret_looking_fields(tmp_path, field) -> None:
    store = SettingsStore(tmp_path)

    with pytest.raises(SettingsValidationError) as excinfo:
        store.patch({field: "sk-do-not-store-me"})

    assert excinfo.value.details["errors"][0]["type"] == "secret_field"
    assert not (tmp_path / "config.json").exists()


def test_secret_values_never_reach_disk(tmp_path) -> None:
    store = SettingsStore(tmp_path)
    store.patch({"theme": "dark"})

    with pytest.raises(SettingsValidationError):
        store.patch({"api_key": "sk-live-1234"})

    assert "sk-live-1234" not in (tmp_path / "config.json").read_text(encoding="utf-8")


def test_patch_rejects_non_object_payload(tmp_path) -> None:
    store = SettingsStore(tmp_path)
    with pytest.raises(SettingsValidationError):
        store.patch(["theme"])  # type: ignore[arg-type]


@pytest.mark.parametrize(
    "payload",
    [{"theme": 5}, {"default_provider": 42}, {"workspace_root": 42}],
)
def test_patch_rejects_wrong_types(tmp_path, payload) -> None:
    store = SettingsStore(tmp_path)
    with pytest.raises(SettingsValidationError):
        store.patch(payload)
    assert not (tmp_path / "config.json").exists()


def test_corrupt_file_falls_back_to_defaults(tmp_path, caplog) -> None:
    (tmp_path / "config.json").write_text("{not json", encoding="utf-8")
    store = SettingsStore(tmp_path)

    with caplog.at_level("WARNING"):
        settings = store.load()

    assert settings == store.defaults()
    assert any("using defaults" in record.message for record in caplog.records)


@pytest.mark.parametrize(
    "contents",
    ['["theme", "dark"]', '{"theme": "neon"}', '{"workspace_root": 5}'],
)
def test_invalid_file_shapes_fall_back_to_defaults(tmp_path, contents) -> None:
    (tmp_path / "config.json").write_text(contents, encoding="utf-8")
    store = SettingsStore(tmp_path)
    assert store.load() == store.defaults()


def test_corrupt_file_is_replaced_on_next_patch(tmp_path) -> None:
    (tmp_path / "config.json").write_text("{not json", encoding="utf-8")
    store = SettingsStore(tmp_path)

    updated = store.patch({"theme": "light"})

    assert updated.theme == "light"
    assert json.loads((tmp_path / "config.json").read_text(encoding="utf-8"))["theme"] == "light"


def test_save_is_atomic_and_leaves_no_temp_files(tmp_path) -> None:
    store = SettingsStore(tmp_path)
    store.patch({"theme": "dark"})

    assert sorted(path.name for path in tmp_path.iterdir()) == ["config.json"]


def test_failed_replace_keeps_previous_file(tmp_path, monkeypatch) -> None:
    store = SettingsStore(tmp_path)
    store.patch({"theme": "dark"})

    def explode(src, dst) -> None:
        raise OSError("disk full")

    monkeypatch.setattr(os, "replace", explode)
    with pytest.raises(OSError):
        store.patch({"theme": "light"})

    assert store.load().theme == "dark"
    assert sorted(path.name for path in tmp_path.iterdir()) == ["config.json"]
