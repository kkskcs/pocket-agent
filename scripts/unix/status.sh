#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/../.." && pwd)"
cd "$ROOT_DIR"

LOCAL_BIN_DIR="$(pwd)/.bin"
export PATH="${LOCAL_BIN_DIR}/node/bin:${LOCAL_BIN_DIR}:${PATH}"

SHOW_QR=false
for arg in "$@"; do
  case "$arg" in
    --qr)
      SHOW_QR=true
      ;;
    -h|--help)
      echo "Usage: ./pocket status [--qr]"
      exit 0
      ;;
    *)
      echo "Error: Unknown option '$arg'" >&2
      echo "Usage: ./pocket status [--qr]" >&2
      exit 2
      ;;
  esac
done

CLI_PORT="${PORT:-}"
ENV_FILE="config/pocket.config"
if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi
PORT="${CLI_PORT:-${PORT:-3789}}"

RUN_DIR=".run"
SERVER_PID_FILE="$RUN_DIR/server.pid"
TUNNEL_PID_FILE="$RUN_DIR/tunnel.pid"
TUNNEL_LOG="$RUN_DIR/tunnel.log"

find_running_pid() {
  local pid_file="$1"
  local pgrep_pattern="$2"
  local pid=""

  if [[ -f "$pid_file" ]]; then
    pid="$(cat "$pid_file" 2>/dev/null || true)"
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      echo "$pid"
      return 0
    fi
  fi

  pid="$(pgrep -f "$pgrep_pattern" 2>/dev/null | head -n 1 || true)"
  if [[ -n "$pid" ]]; then
    echo "$pid"
    return 0
  fi

  return 1
}

pid_uptime() {
  local pid="$1"
  ps -o etime= -p "$pid" 2>/dev/null | tr -d '[:space:]' || true
}

SERVER_PID=""
if SERVER_PID="$(find_running_pid "$SERVER_PID_FILE" "node server.mjs")"; then
  :
else
  SERVER_PID=""
fi

HTTP_OK=false
if curl -fsS --max-time 2 "http://127.0.0.1:${PORT}/api/auth/status" >/dev/null 2>&1; then
  HTTP_OK=true
fi

TUNNEL_PID=""
if TUNNEL_PID="$(find_running_pid "$TUNNEL_PID_FILE" "cloudflared tunnel --url")"; then
  :
else
  TUNNEL_PID=""
fi

PUBLIC_URL=""
if [[ -n "$TUNNEL_PID" && -f "$TUNNEL_LOG" ]]; then
  PUBLIC_URL="$(grep -Eo 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" | tail -n 1 || true)"
fi

if [[ -n "$SERVER_PID" && -n "$TUNNEL_PID" && "$HTTP_OK" == "true" ]]; then
  OVERALL_STATUS="running"
  EXIT_CODE=0
elif [[ -z "$SERVER_PID" && -z "$TUNNEL_PID" && "$HTTP_OK" == "false" ]]; then
  OVERALL_STATUS="stopped"
  EXIT_CODE=1
else
  OVERALL_STATUS="degraded"
  EXIT_CODE=1
fi

if [[ -n "$SERVER_PID" ]]; then
  SERVER_UPTIME="$(pid_uptime "$SERVER_PID")"
  HTTP_LABEL="HTTP unreachable"
  if [[ "$HTTP_OK" == "true" ]]; then
    HTTP_LABEL="HTTP ok"
  fi
  SERVER_LINE="running (PID ${SERVER_PID}, uptime ${SERVER_UPTIME:-unknown}, ${HTTP_LABEL})"
elif [[ "$HTTP_OK" == "true" ]]; then
  SERVER_LINE="stopped (PID not found, but HTTP ok on port ${PORT})"
else
  SERVER_LINE="stopped"
fi

if [[ -n "$TUNNEL_PID" ]]; then
  TUNNEL_UPTIME="$(pid_uptime "$TUNNEL_PID")"
  TUNNEL_LINE="running (PID ${TUNNEL_PID}, uptime ${TUNNEL_UPTIME:-unknown})"
else
  TUNNEL_LINE="stopped"
fi

echo "=========================================================="
echo "  Status     : ${OVERALL_STATUS}"
echo "  Server     : ${SERVER_LINE}"
echo "  Tunnel     : ${TUNNEL_LINE}"
if [[ -n "$SERVER_PID" || "$HTTP_OK" == "true" ]]; then
  echo "  Local URL  : http://127.0.0.1:${PORT}"
fi
if [[ -n "$TUNNEL_PID" ]]; then
  echo "  Public URL : ${PUBLIC_URL:-'(waiting... check .run/tunnel.log)'}"
fi
echo "=========================================================="

if [[ "$SHOW_QR" == "true" ]]; then
  if [[ -n "$PUBLIC_URL" ]]; then
    echo "  Scan with your phone:"
    node -e 'import("qrcode-terminal").then((m) => m.default.generate(process.argv[1], { small: true })).catch(() => {})' "$PUBLIC_URL" || true
  else
    echo "[status.sh] Public URL is not available; cannot generate QR code." >&2
  fi
fi

exit "$EXIT_CODE"
