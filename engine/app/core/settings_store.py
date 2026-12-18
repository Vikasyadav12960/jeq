"""Non-secret app settings persisted to ``<data_dir>/config.json``.

``config.json`` holds the settings the desktop app needs across launches
(default provider/model, theme, onboarding flag, workspace root). It never holds
secrets — API keys live in Windows Credential Manager (ARCHITECTURE.md §4).

Reads are forgiving: a missing or corrupt file falls back to defaults and logs a
warning instead of failing startup. Writes are atomic (temp file in the same
directory, then ``os.replace``), so a crash mid-write cannot truncate the file.
"""

from __future__ import annotations

import contextlib
import json
import logging
import os
import tempfile
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, ValidationError

logger = logging.getLogger(__name__)

Theme = Literal["system", "light", "dark"]

# Any field whose name contains one of these markers is rejected before it can
# reach disk. Keys go through Credential Manager, never through config.json.
SECRET_MARKERS: tuple[str, ...] = (
    "key",
    "token",
    "secret",
    "password",
    "credential",
    "bearer",
    "authorization",
)


class SettingsValidationError(ValueError):
    """A settings patch was rejected: invalid value, unknown field, or a secret."""

    def __init__(self, message: str, details: dict[str, Any] | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or {}


class AppSettings(BaseModel):
    """Shape of ``config.json`` and of the ``/api/v1/settings`` payloads.

    ``workspace_root`` is stored as an absolute path; the empty string is a
    sentinel meaning "use ``<data_dir>/workspace``" and is resolved by
    :class:`SettingsStore` before anything is returned or written.
    """

    model_config = ConfigDict(extra="ignore")

    default_provider: str = "ollama"
    default_model: str | None = None
    workspace_root: str = ""
    theme: Theme = "system"
    onboarding_complete: bool = False


class AppSettingsPatch(BaseModel):
    """Partial update accepted by ``PATCH /api/v1/settings``.

    ``extra="forbid"`` turns typo'd or unknown fields into a validation error
    instead of silently ignoring them.
    """

    model_config = ConfigDict(extra="forbid")

    default_provider: str | None = None
    default_model: str | None = None
    workspace_root: str | None = None
    theme: Theme | None = None
    onboarding_complete: bool | None = None


def _format_errors(exc: ValidationError) -> dict[str, Any]:
    errors = [
        {
            "loc": ".".join(str(part) for part in error.get("loc", ())),
            "type": error.get("type", ""),
            "msg": error.get("msg", ""),
        }
        for error in exc.errors()
    ]
    return {"errors": errors}


def _reject_secret_keys(payload: dict[str, Any]) -> None:
    for name in payload:
        lowered = name.lower()
        if any(marker in lowered for marker in SECRET_MARKERS):
            raise SettingsValidationError(
                f"Field '{name}' looks like a secret; secrets are never stored in config.json.",
                details={"errors": [{"loc": name, "type": "secret_field", "msg": "secret"}]},
            )


class SettingsStore:
    """Read and write ``<data_dir>/config.json``.

    The data directory is created lazily on the first write; reads of a missing
    directory just return defaults.
    """

    filename: str = "config.json"

    def __init__(self, data_dir: Path) -> None:
        self.data_dir = Path(data_dir)
        self.path = self.data_dir / self.filename

    def default_workspace_root(self) -> str:
        return str(self.data_dir / "workspace")

    def defaults(self) -> AppSettings:
        return AppSettings(workspace_root=self.default_workspace_root())

    def load(self) -> AppSettings:
        """Return stored settings, falling back to defaults if the file is unusable."""
        if not self.path.exists():
            return self.defaults()
        try:
            raw = json.loads(self.path.read_text(encoding="utf-8"))
            if not isinstance(raw, dict):
                raise ValueError("config.json must contain a JSON object")
            return self._normalize(AppSettings.model_validate(raw))
        except (OSError, ValueError, ValidationError) as exc:
            logger.warning("Ignoring unreadable %s (%s); using defaults.", self.path, exc)
            return self.defaults()

    def save(self, settings: AppSettings) -> None:
        """Write ``settings`` atomically, creating the data directory if needed."""
        self.data_dir.mkdir(parents=True, exist_ok=True)
        payload = json.dumps(settings.model_dump(), indent=2, ensure_ascii=False) + "\n"
        fd, tmp_name = tempfile.mkstemp(dir=self.data_dir, prefix=".config-", suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as handle:
                handle.write(payload)
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(tmp_name, self.path)
        except BaseException:
            with contextlib.suppress(OSError):
                os.unlink(tmp_name)
            raise

    def patch(self, payload: dict[str, Any]) -> AppSettings:
        """Validate a partial update against current settings, persist, return the result."""
        if not isinstance(payload, dict):
            raise SettingsValidationError("Settings patch must be a JSON object.")
        _reject_secret_keys(payload)
        try:
            updates = AppSettingsPatch.model_validate(payload)
        except ValidationError as exc:
            raise SettingsValidationError(
                "Invalid settings patch.", details=_format_errors(exc)
            ) from exc

        merged = {**self.load().model_dump(), **updates.model_dump(exclude_unset=True)}
        try:
            updated = AppSettings.model_validate(merged)
        except ValidationError as exc:
            raise SettingsValidationError(
                "Invalid settings patch.", details=_format_errors(exc)
            ) from exc

        updated = self._normalize(updated)
        self.save(updated)
        return updated

    def _normalize(self, settings: AppSettings) -> AppSettings:
        workspace = (settings.workspace_root or "").strip()
        root = workspace or self.default_workspace_root()
        return settings.model_copy(update={"workspace_root": root})
