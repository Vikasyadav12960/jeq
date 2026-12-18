//! Engine sidecar supervisor for the Jeq desktop shell.
//!
//! Contract: ARCHITECTURE.md §2 ("Process model"). The shell generates a
//! per-launch bearer token, passes it to the engine through the environment
//! (never argv, never disk), reads one ready JSON line from stdout, and
//! health-polls `GET /health`. On exit it asks the engine to shut down
//! gracefully and then kills whatever is left of the process tree.
//!
//! Debugging aid: set `JEQ_DEBUG_LOG=<path>` to append lifecycle lines to a
//! file. The token is never written to that log.

use std::{
    io::{BufRead, BufReader, Read, Write},
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc::{self, RecvTimeoutError},
        Arc, Mutex, MutexGuard,
    },
    thread,
    time::{Duration, Instant},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

/// Overall startup budget: handshake and health poll both fit inside it.
const READY_DEADLINE: Duration = Duration::from_secs(10);
/// Sub-budget for `GET /health` after the handshake line arrives.
const HEALTH_BUDGET: Duration = Duration::from_secs(2);
/// Bytes of engine stderr kept for failure reporting.
const STDERR_TAIL_BYTES: usize = 8 * 1024;
const SHUTDOWN_HTTP_TIMEOUT: Duration = Duration::from_secs(1);
const SHUTDOWN_CHILD_WAIT: Duration = Duration::from_secs(3);
/// Liveness cadence after startup.
const WATCHDOG_TICK: Duration = Duration::from_secs(2);
/// Check `/health` once every N ticks (~6 s) while the engine is ready.
const WATCHDOG_HEALTH_EVERY: u32 = 3;
const WATCHDOG_MAX_MISSES: u32 = 3;
/// `CREATE_NO_WINDOW` from the Win32 process creation flags.
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum EngineStatus {
    Starting,
    Ready,
    Failed,
    Stopped,
}

/// Payload of the `engine_info` command and the `engine-status` event.
#[derive(Debug, Clone, Serialize)]
pub struct EngineInfo {
    pub status: EngineStatus,
    pub port: Option<u16>,
    pub version: Option<String>,
    /// Only exposed to the webview once the engine is ready.
    pub token: Option<String>,
    pub error: Option<String>,
}

#[derive(Clone)]
pub struct EngineState {
    inner: Arc<Inner>,
}

struct Inner {
    status: Mutex<EngineStatus>,
    port: Mutex<Option<u16>>,
    version: Mutex<Option<String>>,
    token: Mutex<Option<String>>,
    error: Mutex<Option<String>>,
    child: Mutex<Option<Child>>,
    stderr_tail: Mutex<Vec<u8>>,
    shutting_down: AtomicBool,
}

impl EngineState {
    pub fn new() -> Self {
        Self {
            inner: Arc::new(Inner {
                status: Mutex::new(EngineStatus::Starting),
                port: Mutex::new(None),
                version: Mutex::new(None),
                token: Mutex::new(None),
                error: Mutex::new(None),
                child: Mutex::new(None),
                stderr_tail: Mutex::new(Vec::new()),
                shutting_down: AtomicBool::new(false),
            }),
        }
    }

    fn info(&self) -> EngineInfo {
        let status = *lock(&self.inner.status);
        EngineInfo {
            status,
            port: *lock(&self.inner.port),
            version: lock(&self.inner.version).clone(),
            token: if status == EngineStatus::Ready {
                lock(&self.inner.token).clone()
            } else {
                None
            },
            error: lock(&self.inner.error).clone(),
        }
    }

    fn set_status(&self, status: EngineStatus) {
        *lock(&self.inner.status) = status;
    }

    fn stderr_tail(&self) -> String {
        let tail = lock(&self.inner.stderr_tail);
        String::from_utf8_lossy(&tail).trim().to_string()
    }
}

impl Default for EngineState {
    fn default() -> Self {
        Self::new()
    }
}

#[tauri::command]
pub fn engine_info(state: tauri::State<'_, EngineState>) -> EngineInfo {
    state.info()
}

/// Spawn the engine and supervise it on a background thread.
pub fn start(app: AppHandle) {
    let state = app.state::<EngineState>().inner().clone();
    thread::spawn(move || {
        if let Err(message) = launch(&app, &state) {
            let tail = state.stderr_tail();
            fail(&app, &state, message, &tail);
        }
    });
}

/// Graceful shutdown, bounded so app exit is never blocked for long.
/// Safe to call more than once and from the exit callback.
pub fn shutdown(app: &AppHandle) {
    let state = app.state::<EngineState>();
    if state.inner.shutting_down.swap(true, Ordering::SeqCst) {
        return;
    }
    let has_child = lock(&state.inner.child).is_some();
    let port = *lock(&state.inner.port);
    let token = lock(&state.inner.token).clone();
    debug_log(&format!("shutdown: begin port={port:?} has_child={has_child}"));
    if !has_child {
        state.set_status(EngineStatus::Stopped);
        return;
    }

    if let (Some(port), Some(token)) = (port, token) {
        let agent = ureq::AgentBuilder::new()
            .timeout(SHUTDOWN_HTTP_TIMEOUT)
            .build();
        let url = format!("http://127.0.0.1:{port}/api/v1/engine/shutdown");
        let result = agent
            .post(&url)
            .set("Authorization", &format!("Bearer {token}"))
            .set("Content-Type", "application/json")
            .send_string("{}");
        match result {
            Ok(response) => debug_log(&format!("shutdown: POST returned {}", response.status())),
            Err(error) => debug_log(&format!("shutdown: POST failed: {error}")),
        }
    }

    let deadline = Instant::now() + SHUTDOWN_CHILD_WAIT;
    let mut exited = false;
    while Instant::now() < deadline {
        if let Some(status) = child_exit_status(&state) {
            debug_log(&format!("shutdown: engine exited ({status})"));
            exited = true;
            break;
        }
        thread::sleep(Duration::from_millis(100));
    }
    if !exited {
        debug_log("shutdown: graceful exit timed out, killing process tree");
    }

    kill_child_tree(&state);
    state.set_status(EngineStatus::Stopped);
    debug_log("shutdown: done");
}

#[derive(Debug, Deserialize)]
struct ReadyLine {
    event: String,
    port: u16,
    #[serde(default)]
    version: Option<String>,
    #[serde(default)]
    pid: Option<u32>,
}

fn launch(app: &AppHandle, state: &EngineState) -> Result<(), String> {
    let token = random_token_hex()?;
    let mut command = engine_command()?;
    let label = format!(
        "{:?} {:?}",
        command.get_program(),
        command.get_args().collect::<Vec<_>>()
    );

    command
        .env("JEQ_ENGINE_TOKEN", &token)
        .env("JEQ_PARENT_PID", std::process::id().to_string())
        .env("JEQ_PORT", "0")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    debug_log(&format!("spawn: {label}"));

    let mut child = command
        .spawn()
        .map_err(|error| format!("could not start the engine ({label}): {error}"))?;
    let stdout = child
        .stdout
        .take()
        .ok_or("engine stdout pipe was not created")?;
    let stderr = child
        .stderr
        .take()
        .ok_or("engine stderr pipe was not created")?;
    let pid = child.id();

    *lock(&state.inner.token) = Some(token);
    *lock(&state.inner.port) = None;
    *lock(&state.inner.version) = None;
    *lock(&state.inner.error) = None;
    state.set_status(EngineStatus::Starting);
    *lock(&state.inner.child) = Some(child);
    debug_log(&format!("spawned engine pid={pid}"));
    publish(app, state);

    let (tx, rx) = mpsc::channel::<Result<ReadyLine, String>>();
    thread::spawn(move || read_stdout(stdout, tx));
    spawn_stderr_reader(stderr, state.clone());

    let started = Instant::now();
    let ready = match rx.recv_timeout(READY_DEADLINE) {
        Ok(Ok(line)) => line,
        Ok(Err(message)) => return Err(message),
        Err(RecvTimeoutError::Timeout) => {
            return Err(format!(
                "engine did not print a ready handshake within {}s",
                READY_DEADLINE.as_secs()
            ));
        }
        Err(RecvTimeoutError::Disconnected) => {
            return Err("engine stdout closed before reporting ready".to_string());
        }
    };
    debug_log(&format!(
        "handshake: port={} version={:?} pid={:?}",
        ready.port, ready.version, ready.pid
    ));

    // Health-poll within a short budget, still inside the overall deadline.
    let poll_deadline = (Instant::now() + HEALTH_BUDGET).min(started + READY_DEADLINE);
    loop {
        if check_health(ready.port, Duration::from_millis(500)) {
            break;
        }
        if let Some(status) = child_exit_status(state) {
            return Err(format!(
                "engine exited before /health became ready ({status})"
            ));
        }
        if Instant::now() >= poll_deadline {
            return Err(format!(
                "engine reported ready on port {} but /health did not return 200 in time",
                ready.port
            ));
        }
        thread::sleep(Duration::from_millis(100));
    }

    if state.inner.shutting_down.load(Ordering::SeqCst) {
        debug_log("shutdown requested during startup; leaving shutdown to the exit handler");
        return Ok(());
    }

    *lock(&state.inner.port) = Some(ready.port);
    *lock(&state.inner.version) = ready.version.clone();
    state.set_status(EngineStatus::Ready);
    publish(app, state);
    debug_log(&format!(
        "ready: port={} version={:?}",
        ready.port, ready.version
    ));

    watchdog(app, state);
    Ok(())
}

/// Watch a ready engine: detect a dead child or a `/health` outage.
fn watchdog(app: &AppHandle, state: &EngineState) {
    let mut ticks: u32 = 0;
    let mut misses: u32 = 0;
    loop {
        thread::sleep(WATCHDOG_TICK);
        if state.inner.shutting_down.load(Ordering::SeqCst) {
            return;
        }
        if let Some(status) = child_exit_status(state) {
            let tail = state.stderr_tail();
            fail(
                app,
                state,
                format!("engine exited unexpectedly ({status})"),
                &tail,
            );
            return;
        }
        ticks += 1;
        if !ticks.is_multiple_of(WATCHDOG_HEALTH_EVERY) {
            continue;
        }
        let Some(port) = *lock(&state.inner.port) else {
            continue;
        };
        if check_health(port, Duration::from_millis(800)) {
            misses = 0;
            continue;
        }
        misses += 1;
        debug_log(&format!("health miss {misses}/{WATCHDOG_MAX_MISSES}"));
        if misses >= WATCHDOG_MAX_MISSES {
            let tail = state.stderr_tail();
            fail(
                app,
                state,
                format!("engine stopped answering /health on port {port}"),
                &tail,
            );
            return;
        }
    }
}

fn fail(app: &AppHandle, state: &EngineState, message: String, stderr: &str) {
    if state.inner.shutting_down.load(Ordering::SeqCst) {
        return;
    }
    let mut detail = message;
    if let Some(status) = child_exit_status(state) {
        detail.push_str(&format!(" ({status})"));
    }
    if !stderr.is_empty() {
        detail.push_str("\n\nengine stderr (tail):\n");
        detail.push_str(stderr);
    }
    debug_log(&format!("failed: {detail}"));
    state.set_status(EngineStatus::Failed);
    *lock(&state.inner.error) = Some(detail);
    kill_child_tree(state);
    publish(app, state);
}

fn publish(app: &AppHandle, state: &EngineState) {
    let info = state.info();
    debug_log(&format!(
        "status={:?} port={:?} version={:?}",
        info.status, info.port, info.version
    ));
    let _ = app.emit("engine-status", &info);
}

fn read_stdout(stdout: impl Read, tx: mpsc::Sender<Result<ReadyLine, String>>) {
    let mut reader = BufReader::new(stdout);
    let mut line = String::new();
    let mut first = true;
    loop {
        line.clear();
        match reader.read_line(&mut line) {
            Ok(0) => {
                if first {
                    let _ = tx.send(Err(
                        "engine closed stdout before printing the ready handshake".to_string()
                    ));
                }
                return;
            }
            Ok(_) => {
                if first {
                    first = false;
                    let _ = tx.send(parse_ready(&line));
                }
                // Keep draining stdout after the handshake so the engine can
                // never block on a full pipe. Contract says stdout carries
                // exactly one line; anything else is ignored.
            }
            Err(error) => {
                if first {
                    let _ = tx.send(Err(format!("failed to read engine stdout: {error}")));
                }
                return;
            }
        }
    }
}

fn parse_ready(line: &str) -> Result<ReadyLine, String> {
    let trimmed = line.trim();
    let ready = serde_json::from_str::<ReadyLine>(trimmed)
        .map_err(|error| format!("invalid ready handshake on stdout: {error}: {trimmed}"))?;
    if ready.event != "ready" {
        return Err(format!(
            "unexpected engine handshake event: {:?}",
            ready.event
        ));
    }
    if ready.port == 0 {
        return Err("engine handshake reported port 0".to_string());
    }
    Ok(ready)
}

fn spawn_stderr_reader(mut stderr: impl Read + Send + 'static, state: EngineState) {
    thread::spawn(move || {
        let mut buffer = [0u8; 4096];
        loop {
            match stderr.read(&mut buffer) {
                Ok(0) | Err(_) => return,
                Ok(count) => {
                    let mut tail = lock(&state.inner.stderr_tail);
                    tail.extend_from_slice(&buffer[..count]);
                    if tail.len() > STDERR_TAIL_BYTES {
                        let excess = tail.len() - STDERR_TAIL_BYTES;
                        tail.drain(..excess);
                    }
                }
            }
        }
    });
}

/// Exit status of the child if it has already exited.
fn child_exit_status(state: &EngineState) -> Option<String> {
    let mut guard = lock(&state.inner.child);
    let child = guard.as_mut()?;
    match child.try_wait() {
        Ok(Some(status)) => Some(match status.code() {
            Some(code) => format!("exit code {code}"),
            None => "exit status unknown".to_string(),
        }),
        Ok(None) => None,
        Err(error) => Some(format!("wait failed: {error}")),
    }
}

/// Kill the engine process tree (Windows `taskkill /T /F`) and reap it.
fn kill_child_tree(state: &EngineState) {
    let mut guard = lock(&state.inner.child);
    let Some(child) = guard.as_mut() else {
        return;
    };
    if let Ok(Some(_)) = child.try_wait() {
        *guard = None;
        return;
    }
    let pid = child.id();
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let status = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW)
            .status();
        debug_log(&format!(
            "taskkill pid={pid} exit={:?}",
            status.map(|s| s.code())
        ));
    }
    let _ = child.kill();
    let _ = child.wait();
    *guard = None;
}

fn check_health(port: u16, timeout: Duration) -> bool {
    let agent = ureq::AgentBuilder::new().timeout(timeout).build();
    match agent
        .get(&format!("http://127.0.0.1:{port}/health"))
        .call()
    {
        Ok(response) => response.status() == 200,
        Err(_) => false,
    }
}

fn random_token_hex() -> Result<String, String> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(|error| format!("OS random source failed: {error}"))?;
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut token = String::with_capacity(bytes.len() * 2);
    for byte in bytes {
        token.push(HEX[(byte >> 4) as usize] as char);
        token.push(HEX[(byte & 0x0f) as usize] as char);
    }
    Ok(token)
}

/// Resolve how to launch the engine: dev runs `uv run python -m app.serve`
/// from the repo's `engine/`; release runs the frozen `jeq-engine.exe`.
fn engine_command() -> Result<Command, String> {
    if let Ok(bin) = std::env::var("JEQ_ENGINE_BIN") {
        let path = PathBuf::from(&bin);
        if path.is_file() {
            return Ok(Command::new(path));
        }
        return Err(format!(
            "JEQ_ENGINE_BIN is set but does not point to a file: {bin}"
        ));
    }

    let repo = Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .and_then(Path::parent);

    if cfg!(debug_assertions) {
        let repo = repo.ok_or("could not resolve the repo root from CARGO_MANIFEST_DIR")?;
        let engine_dir = repo.join("engine");
        let mut command = Command::new("uv");
        command
            .args(["run", "python", "-m", "app.serve"])
            .current_dir(&engine_dir);
        return Ok(command);
    }

    let exe = std::env::current_exe()
        .map_err(|error| format!("could not locate the app executable: {error}"))?;
    let exe_dir = exe
        .parent()
        .ok_or("app executable has no parent directory")?;
    let mut candidates = vec![
        exe_dir.join("jeq-engine.exe"),
        exe_dir.join("jeq-engine"),
        exe_dir.join("../Resources/jeq-engine"),
    ];
    // Convenience for repo-local release builds (target/release -> packaging/dist).
    if let Some(repo) = repo {
        candidates.push(repo.join("packaging").join("dist").join("jeq-engine.exe"));
    }
    for candidate in &candidates {
        if candidate.is_file() {
            return Ok(Command::new(candidate));
        }
    }
    let tried = candidates
        .iter()
        .map(|path| path.display().to_string())
        .collect::<Vec<_>>()
        .join(", ");
    Err(format!("frozen engine not found; looked in: {tried}"))
}

/// Append a lifecycle line to `JEQ_DEBUG_LOG` when that env var is set.
/// Never receives the token: callers log ports, PIDs, and status only.
fn debug_log(message: &str) {
    let Ok(path) = std::env::var("JEQ_DEBUG_LOG") else {
        return;
    };
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis())
        .unwrap_or(0);
    if let Ok(mut file) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
    {
        let _ = writeln!(file, "[{stamp}] {message}");
    }
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn token_is_32_random_bytes_as_lowercase_hex() {
        let first = random_token_hex().unwrap();
        let second = random_token_hex().unwrap();
        assert_eq!(first.len(), 64);
        assert!(
            first
                .bytes()
                .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
        );
        assert_ne!(first, second);
    }

    #[test]
    fn parses_the_ready_handshake_line() {
        let ready =
            parse_ready(r#"{"event":"ready","port":51234,"version":"0.1.0","pid":12345}"#)
                .unwrap();
        assert_eq!(ready.port, 51234);
        assert_eq!(ready.version.as_deref(), Some("0.1.0"));
        assert_eq!(ready.pid, Some(12345));
    }

    #[test]
    fn rejects_non_handshake_stdout_lines() {
        assert!(parse_ready("INFO:     Started server process [1]").is_err());
        assert!(parse_ready(r#"{"event":"ready","port":0}"#).is_err());
        assert!(parse_ready(r#"{"event":"starting","port":51234}"#).is_err());
    }

    #[test]
    fn info_hides_the_token_until_ready() {
        let state = EngineState::new();
        *lock(&state.inner.token) = Some("test-token".to_string());
        assert_eq!(state.info().status, EngineStatus::Starting);
        assert_eq!(state.info().token, None);
        state.set_status(EngineStatus::Ready);
        assert_eq!(state.info().token.as_deref(), Some("test-token"));
        state.set_status(EngineStatus::Failed);
        assert_eq!(state.info().token, None);
    }
}
