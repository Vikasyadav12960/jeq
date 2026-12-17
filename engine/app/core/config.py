"""Engine runtime settings, loaded from ``JEQ_*`` environment variables and ``.env``."""

import os
from functools import lru_cache
from pathlib import Path
from typing import ClassVar

from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Locked to the local Tauri shell and Vite dev server. Never widen to "*".
LOCALHOST_CORS_ORIGINS: tuple[str, ...] = (
    "tauri://localhost",
    "http://localhost:1420",
    "https://tauri.localhost",
)


def default_data_dir() -> Path:
    """Return ``%APPDATA%/jeq`` on Windows, with an XDG-style fallback."""
    appdata = os.environ.get("APPDATA")
    if appdata:
        return Path(appdata) / "jeq"
    return Path.home() / ".local" / "share" / "jeq"


class Settings(BaseSettings):
    """Runtime configuration for the engine.

    Override with ``JEQ_``-prefixed environment variables, e.g. ``JEQ_PORT=9000``.
    The bearer token is read from ``JEQ_ENGINE_TOKEN`` (the name the Tauri shell
    passes per ARCHITECTURE.md); ``JEQ_AUTH_TOKEN`` is accepted as an alias.
    When no token is configured, ``/api`` routes are not gated (standalone dev).
    """

    model_config: ClassVar[SettingsConfigDict] = SettingsConfigDict(
        env_prefix="JEQ_",
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    host: str = "127.0.0.1"
    port: int = 8765
    data_dir: Path = Field(default_factory=default_data_dir)
    auth_token: str | None = Field(
        default=None,
        validation_alias=AliasChoices("JEQ_ENGINE_TOKEN", "JEQ_AUTH_TOKEN"),
    )
    cors_origins: tuple[str, ...] = LOCALHOST_CORS_ORIGINS

    @field_validator("auth_token")
    @classmethod
    def _normalize_token(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


@lru_cache
def get_settings() -> Settings:
    """Return the process-wide settings instance."""
    return Settings()
