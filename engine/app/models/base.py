"""Provider adapter interface.

Shapes follow ARCHITECTURE.md section 3. The gateway — not the adapter — owns
retries, queueing, and how failures surface. Adapters normalize provider
payloads and raise ``ProviderError`` for transport, auth, and HTTP failures.
"""

from abc import ABC, abstractmethod
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True, slots=True)
class ProviderCapabilities:
    chat: bool
    embeddings: bool
    tools: bool
    vision: bool
    streaming: bool
    context_window: int | None


@dataclass(frozen=True, slots=True)
class Message:
    role: str  # "system" | "user" | "assistant" | "tool"
    content: str


@dataclass(frozen=True, slots=True)
class ToolSpec:
    name: str
    description: str
    parameters: dict[str, Any]


@dataclass(frozen=True, slots=True)
class Usage:
    tokens_in: int | None = None
    tokens_out: int | None = None


@dataclass(frozen=True, slots=True)
class ModelInfo:
    id: str
    label: str
    context_window: int | None
    size_bytes: int | None
    quantization: str | None
    supports: frozenset[str]  # subset of {"chat", "embeddings", "tools", "vision"}


@dataclass(frozen=True, slots=True)
class ChatRequest:
    model: str
    messages: list[Message]
    temperature: float = 0.7
    max_tokens: int | None = None
    stop: list[str] = field(default_factory=list)
    tools: list[ToolSpec] | None = None
    timeout_s: float = 60.0
    request_id: str = ""


@dataclass(frozen=True, slots=True)
class ChatChunk:
    delta_text: str = ""
    tool_call_delta: dict[str, Any] | None = None
    finish_reason: str | None = None  # "stop" | "length" | "tool_calls" | None
    usage: Usage | None = None
    provider_request_id: str | None = None


@dataclass(frozen=True, slots=True)
class EmbedRequest:
    model: str
    texts: list[str]
    timeout_s: float = 60.0
    request_id: str = ""


@dataclass(frozen=True, slots=True)
class EmbedResult:
    vectors: list[list[float]]
    usage: Usage | None = None
    provider_request_id: str | None = None


@dataclass(frozen=True, slots=True)
class HealthResult:
    reachable: bool
    latency_ms: float | None = None
    error: str | None = None


class ProviderError(Exception):
    """Normalized provider failure raised by adapters.

    ``code`` is stable and machine-readable: "auth_failed" | "model_missing" |
    "rate_limited" | "timeout" | "unreachable" | "bad_response" | "cancelled".
    """

    def __init__(
        self,
        code: str,
        message: str,
        *,
        retryable: bool = False,
        status: int | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.retryable = retryable
        self.status = status


class ProviderAdapter(ABC):
    """Contract every model provider adapter implements."""

    id: str
    capabilities: ProviderCapabilities

    @abstractmethod
    async def health(self) -> HealthResult:
        """Check whether the provider is reachable."""

    @abstractmethod
    async def list_models(self) -> list[ModelInfo]:
        """Return the models available from this provider."""

    @abstractmethod
    async def chat_stream(self, req: ChatRequest) -> AsyncIterator[ChatChunk]:
        """Stream a chat completion.

        Implementations are async generators: consume with
        ``async for chunk in adapter.chat_stream(req)``.
        """

    @abstractmethod
    async def embed(self, req: EmbedRequest) -> EmbedResult:
        """Embed ``req.texts``. Only called when ``capabilities.embeddings`` is set."""
