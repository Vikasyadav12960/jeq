"""Registry of provider adapter classes keyed by provider id."""

from app.models.base import ProviderAdapter

PROVIDER_REGISTRY: dict[str, type[ProviderAdapter]] = {}


def register_provider(adapter: type[ProviderAdapter]) -> type[ProviderAdapter]:
    """Register an adapter class under its ``id``; usable as a class decorator.

    Raises ``TypeError`` if ``adapter`` is not a ``ProviderAdapter`` subclass,
    ``ValueError`` if it has no ``id`` or the id is already registered.
    """
    if not (isinstance(adapter, type) and issubclass(adapter, ProviderAdapter)):
        raise TypeError(f"{adapter!r} is not a ProviderAdapter subclass")
    provider_id = getattr(adapter, "id", None)
    if not isinstance(provider_id, str) or not provider_id:
        raise ValueError(f"{adapter.__name__} must define a non-empty 'id'")
    if provider_id in PROVIDER_REGISTRY:
        raise ValueError(f"Provider {provider_id!r} is already registered")
    PROVIDER_REGISTRY[provider_id] = adapter
    return adapter
