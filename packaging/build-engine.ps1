<#
.SYNOPSIS
    Build the frozen Jeq engine: packaging/dist/jeq-engine.exe.

.DESCRIPTION
    Uses the engine's uv environment and the pinned dev group (PyInstaller
    6.22.3 from engine/uv.lock). After one successful build, `uv run --frozen`
    reuses the existing venv and needs no network.

    The output is a one-file console executable. stdout carries exactly the
    ready handshake line; logs go to stderr. The desktop shell launches it
    hidden with CREATE_NO_WINDOW.

.PARAMETER Clean
    Delete packaging/build and packaging/dist first and pass --clean to
    PyInstaller. Slower, but proves a from-scratch build.
#>
[CmdletBinding()]
param([switch]$Clean)

$ErrorActionPreference = "Stop"

$packaging = $PSScriptRoot
$repo = Split-Path -Parent $packaging
$engine = Join-Path $repo "engine"
$spec = Join-Path $packaging "engine.spec"
$dist = Join-Path $packaging "dist"
$work = Join-Path $packaging "build"
$serve = Join-Path $engine "app\serve.py"

if (-not (Test-Path $serve)) {
    throw "engine/app/serve.py is missing; the frozen engine needs the M1 entrypoint."
}

if ($Clean) {
    Remove-Item -Recurse -Force $work, $dist -ErrorAction SilentlyContinue
}

$pyinstallerArgs = @(
    $spec
    "--noconfirm"
    "--distpath", $dist
    "--workpath", $work
    "--log-level", "INFO"
)
if ($Clean) {
    $pyinstallerArgs += "--clean"
}

Push-Location $engine
try {
    Write-Host "Building jeq-engine.exe from $spec"
    & uv run --frozen pyinstaller @pyinstallerArgs
    if ($LASTEXITCODE -ne 0) {
        throw "PyInstaller failed with exit code $LASTEXITCODE"
    }
}
finally {
    Pop-Location
}

$exe = Join-Path $dist "jeq-engine.exe"
if (-not (Test-Path $exe)) {
    throw "Build finished but $exe does not exist."
}

$item = Get-Item $exe
$hash = (Get-FileHash $exe -Algorithm SHA256).Hash
Write-Host ("built {0} ({1:N1} MB)" -f $item.FullName, ($item.Length / 1MB))
Write-Host "sha256 $hash"
