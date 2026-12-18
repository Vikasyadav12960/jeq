"""PyInstaller entry point for the frozen Jeq engine.

Thin wrapper around the same ``app.serve.main`` that ``python -m app.serve``
runs, so frozen and dev behavior stay identical.
"""

import asyncio
import inspect

from app.serve import main


def _run() -> int:
    result = main()
    if inspect.isawaitable(result):
        result = asyncio.run(result)
    return 0 if result is None else int(result)


if __name__ == "__main__":
    raise SystemExit(_run())
