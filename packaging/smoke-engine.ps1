<#
.SYNOPSIS
    Standalone smoke test for packaging/dist/jeq-engine.exe.

.DESCRIPTION
    Exercises the ARCHITECTURE.md §2 contract without the desktop shell:

      1. start with JEQ_ENGINE_TOKEN + JEQ_PORT=0 + a temp JEQ_DATA_DIR
      2. read exactly one ready JSON line from stdout
      3. GET /health -> 200
      4. GET /api/v1/settings without a token -> 401
      5. GET /api/v1/settings with the token -> 200
      6. POST /api/v1/engine/shutdown with the token -> 202, exit within 5 s
      7. start without a token -> non-zero exit and a stderr message

    Exits non-zero if any check fails. Temporary data is removed unless
    -KeepArtifacts is passed.

.PARAMETER Exe
    Engine executable. Defaults to packaging/dist/jeq-engine.exe.

.PARAMETER KeepArtifacts
    Keep the temp stdout/stderr logs for inspection.
#>
[CmdletBinding()]
param(
    [string]$Exe = "",
    [switch]$KeepArtifacts
)

$ErrorActionPreference = "Stop"

# Windows PowerShell 5.1 does not populate $PSScriptRoot in param defaults.
if (-not $Exe) {
    $Exe = Join-Path $PSScriptRoot "dist\jeq-engine.exe"
}

$failures = New-Object System.Collections.Generic.List[string]

function Check([bool]$Condition, [string]$Message) {
    if ($Condition) {
        Write-Host "PASS  $Message" -ForegroundColor Green
    }
    else {
        Write-Host "FAIL  $Message" -ForegroundColor Red
        $script:failures.Add($Message)
    }
}

function Get-HttpStatus {
    param(
        [string]$Uri,
        [string]$Token,
        [string]$Method = "Get"
    )
    $headers = @{}
    if ($Token) { $headers["Authorization"] = "Bearer $Token" }
    $params = @{
        Uri                = $Uri
        Method             = $Method
        Headers            = $headers
        UseBasicParsing    = $true
        TimeoutSec         = 5
        ErrorAction        = "Stop"
    }
    if ($Method -eq "Post") {
        $params["Body"] = "{}"
        $params["ContentType"] = "application/json"
    }
    try {
        $response = Invoke-WebRequest @params
        return [int]$response.StatusCode
    }
    catch {
        if ($_.Exception.Response) {
            return [int]$_.Exception.Response.StatusCode
        }
        return -1
    }
}

function Start-Engine {
    param([hashtable]$Environment)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $Exe
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true
    $psi.WorkingDirectory = $root
    foreach ($key in $Environment.Keys) {
        $psi.EnvironmentVariables[$key] = [string]$Environment[$key]
    }
    return [System.Diagnostics.Process]::Start($psi)
}

if (-not (Test-Path $Exe)) {
    throw "Engine executable not found: $Exe (run packaging/build-engine.ps1 first)"
}

$root = Join-Path ([System.IO.Path]::GetTempPath()) ("jeq-smoke-" + [guid]::NewGuid().ToString("N"))
$dataDir = Join-Path $root "data"
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
$token = "smoke-" + [guid]::NewGuid().ToString("N")
$process = $null

try {
    Write-Host "== frozen engine smoke: $Exe"
    $process = Start-Engine @{
        JEQ_ENGINE_TOKEN = $token
        JEQ_PARENT_PID   = $PID
        JEQ_PORT         = "0"
        JEQ_DATA_DIR     = $dataDir
    }

    $stderrTask = $process.StandardError.ReadToEndAsync()
    $lineTask = $process.StandardOutput.ReadLineAsync()
    if (-not $lineTask.Wait(15000)) {
        throw "no ready handshake on stdout within 15s"
    }

    $line = $lineTask.Result
    Check ($null -ne $line) "stdout produced a handshake line"
    $ready = $null
    try { $ready = $line | ConvertFrom-Json } catch { }
    Check ($null -ne $ready) "handshake line is valid JSON"
    if ($null -eq $ready) {
        throw "handshake was not JSON: $line"
    }
    Check ($ready.event -eq "ready") "handshake event is 'ready' (got '$($ready.event)')"
    Check ([int]$ready.port -gt 0) "handshake port is ephemeral and non-zero ($($ready.port))"
    Check ([string]::IsNullOrEmpty($ready.version) -eq $false) "handshake carries a version ($($ready.version))"

    $port = [int]$ready.port
    $base = "http://127.0.0.1:$port"

    $health = -1
    $deadline = (Get-Date).AddSeconds(5)
    while ((Get-Date) -lt $deadline) {
        $health = Get-HttpStatus -Uri "$base/health"
        if ($health -eq 200) { break }
        Start-Sleep -Milliseconds 200
    }
    Check ($health -eq 200) "GET /health returns 200 without a token ($health)"

    $unauth = Get-HttpStatus -Uri "$base/api/v1/settings"
    Check ($unauth -eq 401) "GET /api/v1/settings without a token returns 401 ($unauth)"

    $auth = Get-HttpStatus -Uri "$base/api/v1/settings" -Token $token
    Check ($auth -eq 200) "GET /api/v1/settings with the token returns 200 ($auth)"

    $shutdown = Get-HttpStatus -Uri "$base/api/v1/engine/shutdown" -Token $token -Method "Post"
    Check ($shutdown -eq 202) "POST /api/v1/engine/shutdown returns 202 ($shutdown)"

    $exited = $process.WaitForExit(5000)
    Check $exited "engine exits within 5s of the shutdown call"
    if ($exited) {
        Check ($process.ExitCode -eq 0) "engine exit code is 0 (got $($process.ExitCode))"
    }

    $rest = ""
    if ($lineTask.IsCompleted) {
        $rest = $process.StandardOutput.ReadToEnd()
    }
    Check ([string]::IsNullOrWhiteSpace($rest)) "stdout contains only the handshake line"
    $stderr = $stderrTask.Result
    if ($stderr) {
        Write-Host "---- engine stderr (informational) ----"
        Write-Host $stderr.TrimEnd()
        Write-Host "---------------------------------------"
    }

    if (-not $exited) { $process.Kill() }

    Write-Host "== no-token refusal"
    $process2 = Start-Engine @{
        JEQ_PARENT_PID = $PID
        JEQ_PORT       = "0"
        JEQ_DATA_DIR   = $dataDir
    }
    $stderr2Task = $process2.StandardError.ReadToEndAsync()
    $stdout2Task = $process2.StandardOutput.ReadToEndAsync()
    $refused = $process2.WaitForExit(10000)
    Check $refused "engine without JEQ_ENGINE_TOKEN exits on its own"
    if ($refused) {
        Check ($process2.ExitCode -ne 0) "no-token exit code is non-zero (got $($process2.ExitCode))"
    }
    $stderr2 = $stderr2Task.Result
    Check ($stderr2 -match "(?i)token") "no-token stderr mentions the missing token"
    if ($stderr2) { Write-Host "no-token stderr: $($stderr2.Trim())" }
    if (-not $refused) { $process2.Kill() }
}
finally {
    if ($process -and -not $process.HasExited) {
        try { $process.Kill() } catch { }
    }
    if (-not $KeepArtifacts) {
        Remove-Item -Recurse -Force $root -ErrorAction SilentlyContinue
    }
    else {
        Write-Host "artifacts kept in $root"
    }
}

Write-Host ""
if ($failures.Count -gt 0) {
    Write-Host "$($failures.Count) check(s) failed:" -ForegroundColor Red
    foreach ($failure in $failures) { Write-Host " - $failure" -ForegroundColor Red }
    exit 1
}

Write-Host "All frozen-engine smoke checks passed." -ForegroundColor Green
exit 0
