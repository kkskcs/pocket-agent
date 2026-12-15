#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

DAEMON_MODE=false
AUTO_RETRY=false
for arg in "$@"; do
  case "$arg" in
    --daemon) DAEMON_MODE=true ;;
    --retry) AUTO_RETRY=true ;;
  esac
done

LOCAL_BIN_DIR="$(pwd)/.bin"
export PATH="${LOCAL_BIN_DIR}/node/bin:${LOCAL_BIN_DIR}:${PATH}"

NEED_SETUP=false
if ! command -v python3 >/dev/null 2>&1 || ! command -v node >/dev/null 2>&1 || ! command -v cloudflared >/dev/null 2>&1; then
  NEED_SETUP=true
else
  NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  [[ "${NODE_MAJOR:-0}" -lt 18 ]] && NEED_SETUP=true
fi
[[ ! -d "node_modules" || ! -f "config/pocket.config" ]] && NEED_SETUP=true

if [[ "$NEED_SETUP" == "true" ]]; then
  echo "Error: Initial setup is not complete. Please run ./setup.sh first." >&2
  exit 1
fi

CLI_PORT="${PORT:-}"
ENV_FILE="config/pocket.config"

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

PORT="${CLI_PORT:-${PORT:-3789}}"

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

send_discord_message() {
  local text="$1"
  local payload
  payload="$(python3 -c 'import json, sys; print(json.dumps({"content": sys.argv[1]}))' "$text")"
  curl -fsS -X POST -H "Content-Type: application/json" -d "$payload" "$DISCORD_WEBHOOK_URL" >/dev/null
}

send_telegram_message() {
  local text="$1"
  local payload
  payload="$(python3 -c 'import json, sys; print(json.dumps({"chat_id": sys.argv[1], "text": sys.argv[2]}))' "$TELEGRAM_CHAT_ID" "$text")"
  curl -fsS -X POST -H "Content-Type: application/json" -d "$payload" "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" >/dev/null
}

send_ntfy_message() {
  local text="$1"
  if [[ -n "${NTFY_TOKEN:-}" ]]; then
    curl -fsS -H "Authorization: Bearer ${NTFY_TOKEN}" -d "$text" "$NTFY_URL" >/dev/null
  else
    curl -fsS -d "$text" "$NTFY_URL" >/dev/null
  fi
}

send_imessage() {
  local text="$1"
  osascript - "$IMESSAGE_TO" "$text" <<'APPLESCRIPT' >/dev/null
on run argv
  set targetBuddy to item 1 of argv
  set msgText to item 2 of argv
  tell application "Messages"
    set targetService to 1st account whose service type = iMessage
    set targetChat to participant targetBuddy of targetService
    send msgText to targetChat
  end tell
end run
APPLESCRIPT
}

notify_all() {
  local public_url="$1"
  local host_name active_pw msg_url sent_any=false
  host_name="$(hostname -s 2>/dev/null || hostname)"
  active_pw="${POCKET_AGENT_PASSWORD:-}"
  msg_url="🖥️ Pocket Agent (${host_name}, port ${PORT})
${public_url}"

  if [[ -n "${SLACK_WEBHOOK_URL:-}" || ( -n "${SLACK_BOT_TOKEN:-}" && -n "${SLACK_CHANNEL:-}" ) ]]; then
    sent_any=true
    if send_slack_message "$msg_url" && { [[ "${NOTIFY_SEND_PASSWORD:-0}" != "1" ]] || send_slack_message "$active_pw"; }; then
      echo "[start.sh] Slack notification sent."
    else
      echo "[start.sh] Warning: Failed to send Slack notification." >&2
    fi
  fi

  if [[ -n "${DISCORD_WEBHOOK_URL:-}" ]]; then
    sent_any=true
    if send_discord_message "$msg_url" && { [[ "${NOTIFY_SEND_PASSWORD:-0}" != "1" ]] || send_discord_message "$active_pw"; }; then
      echo "[start.sh] Discord notification sent."
    else
      echo "[start.sh] Warning: Failed to send Discord notification." >&2
    fi
  fi

  if [[ -n "${TELEGRAM_BOT_TOKEN:-}" && -n "${TELEGRAM_CHAT_ID:-}" ]]; then
    sent_any=true
    if send_telegram_message "$msg_url" && { [[ "${NOTIFY_SEND_PASSWORD:-0}" != "1" ]] || send_telegram_message "$active_pw"; }; then
      echo "[start.sh] Telegram notification sent."
    else
      echo "[start.sh] Warning: Failed to send Telegram notification." >&2
    fi
  fi

  if [[ -n "${NTFY_URL:-}" ]]; then
    sent_any=true
    if send_ntfy_message "$msg_url" && { [[ "${NOTIFY_SEND_PASSWORD:-0}" != "1" ]] || send_ntfy_message "$active_pw"; }; then
      echo "[start.sh] ntfy notification sent."
    else
      echo "[start.sh] Warning: Failed to send ntfy notification." >&2
    fi
  fi

  if [[ -n "${IMESSAGE_TO:-}" && "$(uname -s)" == "Darwin" ]]; then
    sent_any=true
    if send_imessage "$msg_url" && { [[ "${NOTIFY_SEND_PASSWORD:-0}" != "1" ]] || send_imessage "$active_pw"; }; then
      echo "[start.sh] iMessage notification sent."
    else
      echo "[start.sh] Warning: Failed to send iMessage notification." >&2
    fi
  fi

  if [[ "$sent_any" == "false" ]]; then
    echo "[start.sh] Notifications skipped (configure Slack, Discord, Telegram, ntfy, or iMessage in ${ENV_FILE})."
  fi
}

DAEMON_STARTED=false
cleanup() {
  if [[ "$DAEMON_MODE" == "true" && "$DAEMON_STARTED" == "true" ]]; then
    return
  fi
  echo ""
  echo "[start.sh] Shutting down..."
  ./stop.sh >/dev/null 2>&1 || true
}
trap cleanup INT TERM EXIT

: >"$SERVER_LOG"
: >"$TUNNEL_LOG"

echo "[start.sh] Starting server on 127.0.0.1:${PORT}..."
if [[ "$DAEMON_MODE" == "true" ]]; then
  SERVER_PID="$(python3 -c '
import shutil, subprocess
cmd = ["caffeinate", "-i", "node", "server.mjs"] if shutil.which("caffeinate") else ["node", "server.mjs"]
with open(".run/server.log", "a") as log:
    p = subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
print(p.pid)
')"
  echo "$SERVER_PID" >"$SERVER_PID_FILE"
else
  if command -v caffeinate >/dev/null 2>&1; then
    caffeinate -i node server.mjs >>"$SERVER_LOG" 2>&1 &
  else
    node server.mjs >>"$SERVER_LOG" 2>&1 &
  fi
  SERVER_PID="$!"
  echo "$SERVER_PID" >"$SERVER_PID_FILE"
fi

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
  echo "Error: Server failed to start on 127.0.0.1:${PORT}" >&2
  if [[ -s "$SERVER_LOG" ]]; then
    tail -n 10 "$SERVER_LOG" >&2
  fi
  exit 1
fi

echo "[start.sh] Starting Cloudflare tunnel..."
PUBLIC_URL=""
RETRY_WAIT=10
while true; do
  : >"$TUNNEL_LOG"
  if [[ "$DAEMON_MODE" == "true" ]]; then
    TUNNEL_PID="$(python3 -c '
import subprocess, sys
port = sys.argv[1]
with open(".run/tunnel.log", "a") as log:
    p = subprocess.Popen(["cloudflared", "tunnel", "--url", f"http://127.0.0.1:{port}"], stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
print(p.pid)
' "$PORT")"
    echo "$TUNNEL_PID" >"$TUNNEL_PID_FILE"
  else
    cloudflared tunnel --url "http://127.0.0.1:${PORT}" >"$TUNNEL_LOG" 2>&1 &
    TUNNEL_PID="$!"
    echo "$TUNNEL_PID" >"$TUNNEL_PID_FILE"
  fi

  PUBLIC_URL=""
  TUNNEL_EXITED=false
  for _ in $(seq 1 60); do
    PUBLIC_URL="$(grep -Eo 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" | head -n 1 || true)"
    if [[ -n "$PUBLIC_URL" ]]; then
      break
    fi
    if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
      TUNNEL_EXITED=true
      break
    fi
    sleep 0.5
  done

  if [[ -n "$PUBLIC_URL" ]]; then
    break
  fi

  if [[ "$TUNNEL_EXITED" == "true" ]]; then
    if grep -qiE 'status 429|429 Too Many Requests' "$TUNNEL_LOG" 2>/dev/null; then
      if [[ "$AUTO_RETRY" == "false" ]]; then
        if [[ -t 0 ]]; then
          echo "[start.sh] Cloudflare Quick Tunnel rate-limited (429)."
          echo "[start.sh] Cloudflare temporarily limits quick tunnel creation when started repeatedly; waiting a moment usually resolves this."
          read -r -p "Retry automatically until available? [Y/n] " RETRY_ANS
          if [[ "${RETRY_ANS:-Y}" =~ ^[Yy]$ ]]; then
            AUTO_RETRY=true
          else
            exit 1
          fi
        else
          echo "[start.sh] Error: Cloudflare Quick Tunnel rate-limited (429)." >&2
          echo "[start.sh] Cloudflare temporarily limits quick tunnel creation when started repeatedly; waiting a moment usually resolves this." >&2
          if [[ -s "$TUNNEL_LOG" ]]; then
            tail -n 5 "$TUNNEL_LOG" >&2
          fi
          echo "[start.sh] Tip: pass --retry to wait and retry automatically." >&2
          exit 1
        fi
      fi
      echo "[start.sh] Retrying Cloudflare tunnel in ${RETRY_WAIT}s... (Press Ctrl+C to cancel)"
      sleep "$RETRY_WAIT"
      if [[ "$RETRY_WAIT" -lt 30 ]]; then
        RETRY_WAIT=$((RETRY_WAIT + 10))
      fi
      continue
    fi

    echo "[start.sh] Error: Cloudflare tunnel exited before providing a URL." >&2
    if [[ -s "$TUNNEL_LOG" ]]; then
      tail -n 5 "$TUNNEL_LOG" >&2
    fi
    exit 1
  fi

  break
done

if [[ -n "$PUBLIC_URL" ]]; then
  notify_all "$PUBLIC_URL"
fi

echo ""
echo "=========================================================="
echo "  Pocket Agent is running"
echo "  Config     : ${ENV_FILE}"
echo "  Public URL : ${PUBLIC_URL:-'(waiting... check log)'}"
echo "  Local URL  : http://127.0.0.1:${PORT}"
echo "  Password   : ${POCKET_AGENT_PASSWORD:-}"
if [[ "$DAEMON_MODE" == "true" ]]; then
  echo "  Mode       : background (--daemon)"
  echo "  Stop with  : ./stop.sh"
else
  echo "  Press Ctrl+C to stop"
fi
echo "=========================================================="

if [[ -n "$PUBLIC_URL" ]]; then
  echo "  Scan with your phone:"
  node -e 'import("qrcode-terminal").then((m) => m.default.generate(process.argv[1], { small: true })).catch(() => {})' "$PUBLIC_URL" || true
fi

if [[ "$DAEMON_MODE" == "true" ]]; then
  DAEMON_STARTED=true
  exit 0
fi

wait
