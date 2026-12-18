"""``python -m app`` runs the engine sidecar, same as ``python -m app.serve``."""

from app.serve import main

if __name__ == "__main__":
    raise SystemExit(main())
