#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
cd "$ROOT_DIR"

LOCAL_BIN_DIR="$(pwd)/.bin"
export PATH="${LOCAL_BIN_DIR}/python/bin:${LOCAL_BIN_DIR}/node/bin:${LOCAL_BIN_DIR}:${PATH}"

has_working_python3() {
  local py_path
  py_path="$(command -v python3 2>/dev/null || true)"
  [[ -n "$py_path" ]] || return 1
  if [[ "$(uname -s)" == "Darwin" && "$py_path" == "/usr/bin/python3" ]]; then
    xcode-select -p >/dev/null 2>&1 || return 1
  fi
  "$py_path" -c 'import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)' >/dev/null 2>&1
}

if ! has_working_python3 || ! command -v node >/dev/null 2>&1; then
  echo "Error: python3 and node are required. Please run ./pocket setup first." >&2
  exit 1
fi
if [[ ! -d "node_modules" || ! -f "config/pocket.config" ]]; then
  echo "Error: Initial setup is not complete. Please run ./pocket setup first." >&2
  exit 1
fi

CLI_PORT="${PORT:-}"
ENV_FILE="config/pocket.config"

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

PORT="${CLI_PORT:-${PORT:-3789}}"

DETACHED=0
if [[ "${1:-}" == "--detached" ]]; then
  DETACHED=1
fi

RUN_DIR=".run"
mkdir -p "$RUN_DIR"
SERVER_PID_FILE="$RUN_DIR/server.pid"
TUNNEL_PID_FILE="$RUN_DIR/tunnel.pid"
SERVER_LOG="$RUN_DIR/server.log"
TUNNEL_LOG="$RUN_DIR/tunnel.log"

is_descendant_of_server() {
  local server_pids=""
  if [[ -f "$SERVER_PID_FILE" ]]; then
    local file_pid
    file_pid="$(cat "$SERVER_PID_FILE" 2>/dev/null || true)"
    if [[ -n "$file_pid" ]]; then
      server_pids="$file_pid"
    fi
  fi
  local pg_pids
  pg_pids="$(pgrep -f "node server.mjs" 2>/dev/null || true)"
  if [[ -n "$pg_pids" ]]; then
    server_pids="${server_pids}"$'\n'"${pg_pids}"
  fi
  [[ -n "${server_pids//[[:space:]]/}" ]] || return 1

  local cur="$$"
  local hops=0
  while [[ -n "$cur" && "$cur" -gt 1 && "$hops" -lt 32 ]]; do
    if printf '%s\n' "$server_pids" | grep -qx "$cur"; then
      return 0
    fi
    cur="$(ps -o ppid= -p "$cur" 2>/dev/null | tr -d '[:space:]' || true)"
    hops=$((hops + 1))
  done
  return 1
}

if [[ "$DETACHED" -eq 0 ]] && is_descendant_of_server; then
  echo "[reload.sh] Running inside an active Pocket Agent session; detaching reload..."
  python3 -c '
import subprocess, sys
script_path = sys.argv[1]
with open(".run/reload.log", "w") as log:
    subprocess.Popen(
        ["bash", script_path, "--detached"],
        stdin=subprocess.DEVNULL,
        stdout=log,
        stderr=subprocess.STDOUT,
        start_new_session=True,
        close_fds=True,
    )
' "${SCRIPT_DIR}/reload.sh"
  echo "[reload.sh] Detached reload started (log: .run/reload.log). Reconnect in a few seconds."
  exit 0
fi

if [[ "$DETACHED" -eq 1 ]]; then
  trap '' HUP
  sleep 0.25
fi

stop_pid_file() {
  local pid_file="$1"
  if [[ ! -f "$pid_file" ]]; then
    return 0
  fi
  local pid
  pid="$(cat "$pid_file" 2>/dev/null || true)"
  if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
    pkill -TERM -P "$pid" 2>/dev/null || true
    kill -- -"$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
    for _ in $(seq 1 30); do
      if ! kill -0 "$pid" 2>/dev/null; then
        break
      fi
      sleep 0.1
    done
    if kill -0 "$pid" 2>/dev/null; then
      pkill -KILL -P "$pid" 2>/dev/null || true
      kill -9 -- -"$pid" 2>/dev/null || kill -9 "$pid" 2>/dev/null || true
      for _ in $(seq 1 10); do
        if ! kill -0 "$pid" 2>/dev/null; then
          break
        fi
        sleep 0.1
      done
    fi
    if kill -0 "$pid" 2>/dev/null; then
      echo "[reload.sh] Error: Failed to stop existing server PID $pid." >&2
      return 1
    fi
  fi
  rm -f "$pid_file"
}

stop_pattern() {
  local pattern="$1"
  if ! pgrep -f "$pattern" >/dev/null 2>&1; then
    return 0
  fi
  pkill -TERM -f "$pattern" 2>/dev/null || true
  for _ in $(seq 1 30); do
    if ! pgrep -f "$pattern" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.1
  done
  pkill -KILL -f "$pattern" 2>/dev/null || true
  for _ in $(seq 1 10); do
    if ! pgrep -f "$pattern" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.1
  done
  echo "[reload.sh] Error: Failed to stop processes matching '$pattern'." >&2
  return 1
}

echo "[reload.sh] Stopping server (keeping tunnel intact)..."
stop_pid_file "$SERVER_PID_FILE"
stop_pattern "node server.mjs"

: >"$SERVER_LOG"

echo "[reload.sh] Starting server on 127.0.0.1:${PORT}..."
SERVER_PID="$(python3 -c '
import subprocess
with open(".run/server.log", "a") as log:
    p = subprocess.Popen(["node", "server.mjs"], stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
print(p.pid)
')"
echo "$SERVER_PID" >"$SERVER_PID_FILE"

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/auth/status" >/dev/null 2>&1; then
    break
  fi
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then
    break
  fi
  sleep 0.25
done

if ! curl -fsS "http://127.0.0.1:${PORT}/api/auth/status" >/dev/null 2>&1; then
  echo "[reload.sh] Error: Server failed to start on 127.0.0.1:${PORT}" >&2
  if [[ -s "$SERVER_LOG" ]]; then
    tail -n 10 "$SERVER_LOG" >&2
  fi
  exit 1
fi

TUNNEL_PID=""
if [[ -f "$TUNNEL_PID_FILE" ]]; then
  CANDIDATE="$(cat "$TUNNEL_PID_FILE" 2>/dev/null || true)"
  if [[ -n "$CANDIDATE" ]] && kill -0 "$CANDIDATE" 2>/dev/null; then
    TUNNEL_PID="$CANDIDATE"
  fi
fi
if [[ -z "$TUNNEL_PID" ]]; then
  TUNNEL_PID="$(pgrep -f "cloudflared tunnel --url" 2>/dev/null | head -n 1 || true)"
fi

PUBLIC_URL=""
if [[ -n "$TUNNEL_PID" && -f "$TUNNEL_LOG" ]]; then
  PUBLIC_URL="$(grep -Eo 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" | tail -n 1 || true)"
fi

echo "=========================================================="
echo "  Server reloaded (PID ${SERVER_PID})"
echo "  Local URL  : http://127.0.0.1:${PORT}"
if [[ -n "$TUNNEL_PID" ]]; then
  echo "  Tunnel     : running (PID ${TUNNEL_PID}, untouched)"
  echo "  Public URL : ${PUBLIC_URL:-'(check .run/tunnel.log)'}"
else
  echo "  Tunnel     : not running (use ./pocket start or ./pocket daemon)"
fi
echo "=========================================================="
