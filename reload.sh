#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

LOCAL_BIN_DIR="$(pwd)/.bin"
export PATH="${LOCAL_BIN_DIR}/node/bin:${LOCAL_BIN_DIR}:${PATH}"

RUN_DIR=".run"
mkdir -p "$RUN_DIR"

if [[ "${RELOAD_DETACHED:-0}" != "1" ]]; then
  python3 -c '
import os, subprocess
env = os.environ.copy()
env["RELOAD_DETACHED"] = "1"
with open(".run/reload.log", "w") as log:
    subprocess.Popen(
        ["bash", "./reload.sh"],
        env=env,
        stdin=subprocess.DEVNULL,
        stdout=log,
        stderr=subprocess.STDOUT,
        start_new_session=True,
    )
'
  echo "[reload.sh] Reloading server in detached session (log: .run/reload.log)..."
  exit 0
fi

sleep 0.2

CLI_PORT="${PORT:-}"
ENV_FILE="config.env"
if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi
PORT="${CLI_PORT:-${PORT:-3789}}"

SERVER_PID_FILE="$RUN_DIR/server.pid"
SERVER_LOG="$RUN_DIR/server.log"

if [[ -f "$SERVER_PID_FILE" ]]; then
  OLD_PID="$(cat "$SERVER_PID_FILE" 2>/dev/null || true)"
  if [[ -n "$OLD_PID" ]] && kill -0 "$OLD_PID" 2>/dev/null; then
    kill "$OLD_PID" 2>/dev/null || true
    for _ in $(seq 1 25); do
      if ! kill -0 "$OLD_PID" 2>/dev/null; then
        break
      fi
      sleep 0.1
    done
    if kill -0 "$OLD_PID" 2>/dev/null; then
      kill -9 "$OLD_PID" 2>/dev/null || true
    fi
  fi
  rm -f "$SERVER_PID_FILE"
fi

pkill -f "node server.mjs" 2>/dev/null || true
for _ in $(seq 1 20); do
  if ! curl -fsS "http://127.0.0.1:${PORT}/api/auth/status" >/dev/null 2>&1; then
    break
  fi
  sleep 0.1
done

if command -v caffeinate >/dev/null 2>&1; then
  nohup caffeinate -i node server.mjs </dev/null >>"$SERVER_LOG" 2>&1 &
else
  nohup node server.mjs </dev/null >>"$SERVER_LOG" 2>&1 &
fi
NEW_PID=$!
echo "$NEW_PID" >"$SERVER_PID_FILE"

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/auth/status" >/dev/null 2>&1; then
    echo "[reload.sh] Server reloaded on http://127.0.0.1:${PORT} (PID: ${NEW_PID}, Cloudflare URL unchanged)"
    exit 0
  fi
  sleep 0.25
done

echo "Error: Server failed to reload on 127.0.0.1:${PORT}" >&2
exit 1
