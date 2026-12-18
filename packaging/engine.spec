# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller spec for the frozen Jeq engine (``jeq-engine.exe``).

Build via ``packaging/build-engine.ps1`` or directly:

    cd engine
    uv run --frozen pyinstaller ../packaging/engine.spec --noconfirm

Paths resolve from ``SPECPATH``, so the spec does not depend on the cwd.
The result is a one-file console executable: the desktop shell reads the
ready handshake from its stdout and launches it with CREATE_NO_WINDOW.
"""

from pathlib import Path

from PyInstaller.utils.hooks import collect_submodules

REPO_ROOT = Path(SPECPATH).resolve().parent
ENGINE_DIR = REPO_ROOT / "engine"
ENTRY_POINT = REPO_ROOT / "packaging" / "engine_entry.py"

# uvicorn picks loop/protocol/lifespan implementations at runtime, so the
# dynamic imports have to be named explicitly. ``app`` is collected wholesale
# because ``app.serve`` assembles the FastAPI app from submodules.
hiddenimports = [
    *collect_submodules("app"),
    *collect_submodules("uvicorn"),
    "pydantic_settings",
    "dotenv",
]

a = Analysis(
    [str(ENTRY_POINT)],
    pathex=[str(ENGINE_DIR)],
    binaries=[],
    datas=[],
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=["tkinter", "_pytest", "pytest"],
    noarchive=False,
    optimize=0,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name="jeq-engine",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
