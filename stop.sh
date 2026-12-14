#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

RUN_DIR=".run"
SERVER_PID_FILE="$RUN_DIR/server.pid"
TUNNEL_PID_FILE="$RUN_DIR/tunnel.pid"
FAILED=false

kill_pid_file() {
  local pid_file="$1"
  if [[ ! -f "$pid_file" ]]; then
    return 0
  fi
  local pid
  pid="$(cat "$pid_file" 2>/dev/null || true)"
  if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
    kill -- -"$pid" 2>/dev/null || kill "$pid" 2>/dev/null || true
    for _ in $(seq 1 20); do
      if ! kill -0 "$pid" 2>/dev/null; then
        break
      fi
      sleep 0.1
    done
    if kill -0 "$pid" 2>/dev/null; then
      kill -9 -- -"$pid" 2>/dev/null || kill -9 "$pid" 2>/dev/null || true
      sleep 0.1
    fi
    if kill -0 "$pid" 2>/dev/null; then
      echo "[stop.sh] Error: Failed to stop PID $pid ($pid_file)." >&2
      FAILED=true
      return 1
    fi
  fi
  rm -f "$pid_file"
}

kill_pid_file "$TUNNEL_PID_FILE" || true
kill_pid_file "$SERVER_PID_FILE" || true

pkill -f "node server.mjs" 2>/dev/null || true
pkill -f "cloudflared tunnel --url" 2>/dev/null || true

if pgrep -f "node server.mjs" >/dev/null 2>&1 || pgrep -f "cloudflared tunnel --url" >/dev/null 2>&1; then
  echo "[stop.sh] Error: Some processes are still running." >&2
  FAILED=true
fi

if [[ "$FAILED" == "true" ]]; then
  exit 1
fi

echo "[stop.sh] Stopped server and cloudflared tunnel."
