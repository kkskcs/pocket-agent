#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

DAEMON_MODE=false
if [[ "${1:-}" == "--daemon" ]]; then
  DAEMON_MODE=true
fi

CLI_PORT="${PORT:-}"
PORT="${CLI_PORT:-3789}"
ENV_FILE=".env"

if [[ ! -f "$ENV_FILE" ]]; then
  GEN_PASS="$(python3 -c 'import secrets; print(secrets.token_urlsafe(12))')"
  GEN_SECRET="$(python3 -c 'import secrets; print(secrets.token_hex(32))')"
  cat > "$ENV_FILE" <<EOF
PORT=$PORT
WEB_TERMINAL_PASSWORD=$GEN_PASS
WEB_TERMINAL_SESSION_SECRET=$GEN_SECRET
# SLACK_WEBHOOK_URL=
# SLACK_BOT_TOKEN=
# SLACK_CHANNEL=
EOF
  chmod 600 "$ENV_FILE"
  echo "[start.sh] Created $ENV_FILE with generated credentials."
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

PORT="${CLI_PORT:-${PORT:-3789}}"

if ! command -v cloudflared >/dev/null 2>&1; then
  echo "Error: cloudflared is not installed. Run: brew install cloudflared" >&2
  exit 1
fi

RUN_DIR=".run"
mkdir -p "$RUN_DIR"
SERVER_PID_FILE="$RUN_DIR/server.pid"
TUNNEL_PID_FILE="$RUN_DIR/tunnel.pid"
SERVER_LOG="$RUN_DIR/server.log"
TUNNEL_LOG="$RUN_DIR/tunnel.log"

send_slack_message() {
  local text="$1"
  if [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
    local payload
    payload="$(python3 -c 'import json, sys; print(json.dumps({"text": sys.argv[1]}))' "$text")"
    curl -fsS -X POST -H "Content-Type: application/json" -d "$payload" "$SLACK_WEBHOOK_URL" >/dev/null
  elif [[ -n "${SLACK_BOT_TOKEN:-}" && -n "${SLACK_CHANNEL:-}" ]]; then
    local payload resp
    payload="$(python3 -c 'import json, sys; print(json.dumps({"channel": sys.argv[1], "text": sys.argv[2]}))' "$SLACK_CHANNEL" "$text")"
    resp="$(curl -fsS -X POST -H "Content-Type: application/json; charset=utf-8" -H "Authorization: Bearer ${SLACK_BOT_TOKEN}" -d "$payload" "https://slack.com/api/chat.postMessage")"
    python3 -c 'import json, sys; d=json.loads(sys.argv[1]); sys.exit(0 if d.get("ok") else 1)' "$resp"
  else
    return 2
  fi
}

notify_slack() {
  local public_url="$1"
  local host_name
  host_name="$(hostname -s 2>/dev/null || hostname)"

  if [[ -z "${SLACK_WEBHOOK_URL:-}" && ( -z "${SLACK_BOT_TOKEN:-}" || -z "${SLACK_CHANNEL:-}" ) ]]; then
    echo "[start.sh] Slack notification skipped (set SLACK_WEBHOOK_URL in .env to enable)."
    return 0
  fi

  local msg_url
  local active_pw="${WEB_TERMINAL_PASSWORD:-${AGY_WEB_PASSWORD:-}}"
  msg_url="🖥️ *Pocket Agent* (${host_name}, port ${PORT})
${public_url}"

  if send_slack_message "$msg_url" && send_slack_message "${active_pw}"; then
    echo "[start.sh] Slack notifications sent (URL + password)."
  else
    echo "[start.sh] Warning: Failed to send Slack notification." >&2
  fi
}

cleanup() {
  if [[ "$DAEMON_MODE" == "true" ]]; then
    return
  fi
  echo ""
  echo "[start.sh] Shutting down..."
  ./stop.sh >/dev/null 2>&1 || true
}
if [[ "$DAEMON_MODE" == "false" ]]; then
  trap cleanup INT TERM EXIT
fi

: >"$SERVER_LOG"
: >"$TUNNEL_LOG"

if [[ "$DAEMON_MODE" == "true" ]]; then
  if command -v caffeinate >/dev/null 2>&1; then
    nohup caffeinate -i node server.mjs </dev/null >>"$SERVER_LOG" 2>&1 &
  else
    nohup node server.mjs </dev/null >>"$SERVER_LOG" 2>&1 &
  fi
else
  if command -v caffeinate >/dev/null 2>&1; then
    caffeinate -i node server.mjs >>"$SERVER_LOG" 2>&1 &
  else
    node server.mjs >>"$SERVER_LOG" 2>&1 &
  fi
fi
echo "$!" >"$SERVER_PID_FILE"

for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/auth/status" >/dev/null 2>&1; then
    break
  fi
  sleep 0.25
done

if ! curl -fsS "http://127.0.0.1:${PORT}/api/auth/status" >/dev/null 2>&1; then
  echo "Error: Server failed to start on 127.0.0.1:${PORT}" >&2
  exit 1
fi

if [[ "$DAEMON_MODE" == "true" ]]; then
  nohup cloudflared tunnel --url "http://127.0.0.1:${PORT}" </dev/null >"$TUNNEL_LOG" 2>&1 &
else
  cloudflared tunnel --url "http://127.0.0.1:${PORT}" >"$TUNNEL_LOG" 2>&1 &
fi
TUNNEL_PID=$!
echo "$TUNNEL_PID" >"$TUNNEL_PID_FILE"

PUBLIC_URL=""
for _ in $(seq 1 60); do
  PUBLIC_URL="$(grep -Eo 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" | head -n 1 || true)"
  if [[ -n "$PUBLIC_URL" ]]; then
    break
  fi
  sleep 0.5
done

if [[ -n "$PUBLIC_URL" ]]; then
  notify_slack "$PUBLIC_URL"
fi

echo ""
echo "=========================================================="
echo "  Pocket Agent is running"
echo "  Public URL : ${PUBLIC_URL:-'(waiting... check log)'}"
echo "  Local URL  : http://127.0.0.1:${PORT}"
echo "  Password   : ${WEB_TERMINAL_PASSWORD:-${AGY_WEB_PASSWORD:-}}"
if [[ "$DAEMON_MODE" == "true" ]]; then
  echo "  Mode       : background (--daemon)"
  echo "  Stop with  : ./stop.sh"
else
  echo "  Press Ctrl+C to stop"
fi
echo "=========================================================="
echo ""

if [[ "$DAEMON_MODE" == "false" ]]; then
  wait "$TUNNEL_PID"
fi
