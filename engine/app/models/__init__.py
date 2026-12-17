"""Model gateway: provider adapters and the provider registry.

Interfaces only in M0. Concrete adapters (Ollama, LM Studio / OpenAI-compatible,
OpenAI, Anthropic, Gemini) land in M3.
"""

from app.models.base import (
    ChatChunk,
    ChatRequest,
    EmbedRequest,
    EmbedResult,
    HealthResult,
    Message,
    ModelInfo,
    ProviderAdapter,
    ProviderCapabilities,
    ProviderError,
    ToolSpec,
    Usage,
)
from app.models.registry import PROVIDER_REGISTRY, register_provider

__all__ = [
    "PROVIDER_REGISTRY",
    "ChatChunk",
    "ChatRequest",
    "EmbedRequest",
    "EmbedResult",
    "HealthResult",
    "Message",
    "ModelInfo",
    "ProviderAdapter",
    "ProviderCapabilities",
    "ProviderError",
    "ToolSpec",
    "Usage",
    "register_provider",
]
