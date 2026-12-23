#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
cd "$ROOT_DIR"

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
      echo "[stop.sh] Error: Failed to stop PID $pid ($pid_file)." >&2
      FAILED=true
      return 1
    fi
  fi
  rm -f "$pid_file"
}

kill_pattern() {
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
  echo "[stop.sh] Error: Failed to stop processes matching '$pattern'." >&2
  FAILED=true
  return 1
}

kill_pid_file "$TUNNEL_PID_FILE" || true
kill_pid_file "$SERVER_PID_FILE" || true

kill_pattern "cloudflared tunnel --url" || true
kill_pattern "node server.mjs" || true

if [[ "$FAILED" == "true" ]]; then
  exit 1
fi

echo "[stop.sh] Stopped server and cloudflared tunnel."
