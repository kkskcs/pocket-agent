#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

DAEMON_MODE=false
AUTO_INSTALL=false
for arg in "$@"; do
  case "$arg" in
    --daemon) DAEMON_MODE=true ;;
    --auto-install) AUTO_INSTALL=true ;;
  esac
done

LOCAL_BIN_DIR="$(pwd)/.bin"
export PATH="${LOCAL_BIN_DIR}/node/bin:${LOCAL_BIN_DIR}:${PATH}"

# 1. Check python3 (required for PTY bridge)
if ! command -v python3 >/dev/null 2>&1; then
  echo "Error: python3 is required (used for PTY terminal bridge)." >&2
  echo "Install it manually:" >&2
  echo "  macOS : xcode-select --install   (or: brew install python)" >&2
  echo "  Ubuntu: sudo apt update && sudo apt install -y python3" >&2
  exit 1
fi

# 2. Check node (>= 18) and cloudflared
NEED_NODE=false
NEED_CF=false

if ! command -v node >/dev/null 2>&1; then
  NEED_NODE=true
else
  NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  if [[ "${NODE_MAJOR:-0}" -lt 18 ]]; then
    NEED_NODE=true
  fi
fi

if ! command -v cloudflared >/dev/null 2>&1; then
  NEED_CF=true
fi

install_node_local() {
  local os_name arch_name node_os node_arch ver="v22.14.0" url tmp_tgz
  os_name="$(uname -s)"
  arch_name="$(uname -m)"
  case "$os_name" in
    Darwin) node_os="darwin" ;;
    Linux)  node_os="linux" ;;
    *) echo "Unsupported OS for auto-install: $os_name" >&2; return 1 ;;
  esac
  case "$arch_name" in
    arm64|aarch64) node_arch="arm64" ;;
    x86_64|amd64)  node_arch="x64" ;;
    *) echo "Unsupported arch for auto-install: $arch_name" >&2; return 1 ;;
  esac
  url="https://nodejs.org/dist/${ver}/node-${ver}-${node_os}-${node_arch}.tar.gz"
  mkdir -p "${LOCAL_BIN_DIR}/node"
  tmp_tgz="${LOCAL_BIN_DIR}/node.tar.gz"
  echo "[start.sh] Downloading Node.js ${ver} (${node_os}-${node_arch}) into ./.bin/node ..."
  curl -fsSL "$url" -o "$tmp_tgz"
  tar -xzf "$tmp_tgz" -C "${LOCAL_BIN_DIR}/node" --strip-components=1
  rm -f "$tmp_tgz"
}

install_cloudflared_local() {
  local os_name arch_name url tmp_tgz
  os_name="$(uname -s)"
  arch_name="$(uname -m)"
  mkdir -p "${LOCAL_BIN_DIR}"
  if [[ "$os_name" == "Darwin" ]]; then
    case "$arch_name" in
      arm64)  url="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-arm64.tgz" ;;
      x86_64) url="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-amd64.tgz" ;;
      *) echo "Unsupported macOS arch: $arch_name" >&2; return 1 ;;
    esac
    tmp_tgz="${LOCAL_BIN_DIR}/cloudflared.tgz"
    echo "[start.sh] Downloading cloudflared into ./.bin/cloudflared ..."
    curl -fsSL "$url" -o "$tmp_tgz"
    tar -xzf "$tmp_tgz" -C "${LOCAL_BIN_DIR}"
    rm -f "$tmp_tgz"
  elif [[ "$os_name" == "Linux" ]]; then
    case "$arch_name" in
      arm64|aarch64) url="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64" ;;
      x86_64|amd64)  url="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64" ;;
      *) echo "Unsupported Linux arch: $arch_name" >&2; return 1 ;;
    esac
    echo "[start.sh] Downloading cloudflared into ./.bin/cloudflared ..."
    curl -fsSL "$url" -o "${LOCAL_BIN_DIR}/cloudflared"
  else
    echo "Unsupported OS for auto-install: $os_name" >&2
    return 1
  fi
  chmod +x "${LOCAL_BIN_DIR}/cloudflared"
}

if [[ "$NEED_NODE" == "true" || "$NEED_CF" == "true" ]]; then
  echo ""
  echo "Missing required tools:"
  [[ "$NEED_NODE" == "true" ]] && echo "  - node (>= 18)  : brew install node   (or https://nodejs.org)"
  [[ "$NEED_CF" == "true" ]] && echo "  - cloudflared   : brew install cloudflared"
  echo ""

  DO_LOCAL_INSTALL=false
  if [[ "$AUTO_INSTALL" == "true" ]]; then
    DO_LOCAL_INSTALL=true
  elif [[ -t 0 ]]; then
    read -r -p "Install missing tools locally into ./.bin/ instead? [y/N] " REPLY
    if [[ "$REPLY" =~ ^[Yy]$ ]]; then
      DO_LOCAL_INSTALL=true
    fi
  fi

  if [[ "$DO_LOCAL_INSTALL" == "true" ]]; then
    [[ "$NEED_NODE" == "true" ]] && install_node_local
    [[ "$NEED_CF" == "true" ]] && install_cloudflared_local
  else
    echo "Please install the missing tools above, or re-run with: ./start.sh --auto-install" >&2
    exit 1
  fi
fi

if [[ ! -d "node_modules" ]]; then
  echo "[start.sh] Installing npm dependencies..."
  npm install --no-audit --no-fund
fi

# 3. Load or create config.env
CLI_PORT="${PORT:-}"
PORT="${CLI_PORT:-3789}"
ENV_FILE="config.env"
if [[ ! -f "$ENV_FILE" ]]; then
  GEN_PASS="$(python3 -c 'import secrets; print(secrets.token_urlsafe(12))')"
  GEN_SECRET="$(python3 -c 'import secrets; print(secrets.token_hex(32))')"
  cat > "$ENV_FILE" <<EOF
PORT=$PORT
POCKET_AGENT_PASSWORD=$GEN_PASS
POCKET_AGENT_SESSION_SECRET=$GEN_SECRET
NOTIFY_SEND_PASSWORD=0
# SLACK_WEBHOOK_URL=
# DISCORD_WEBHOOK_URL=
# TELEGRAM_BOT_TOKEN=
# TELEGRAM_CHAT_ID=
# NTFY_URL=
# IMESSAGE_TO=
EOF
  chmod 600 "$ENV_FILE"
  echo "[start.sh] Created $ENV_FILE with generated credentials."
fi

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
  echo "$!" >"$SERVER_PID_FILE"
fi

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
  echo "$!" >"$TUNNEL_PID_FILE"
fi

PUBLIC_URL=""
for _ in $(seq 1 60); do
  PUBLIC_URL="$(grep -Eo 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" | head -n 1 || true)"
  if [[ -n "$PUBLIC_URL" ]]; then
    break
  fi
  sleep 0.5
done

if [[ -n "$PUBLIC_URL" ]]; then
  notify_all "$PUBLIC_URL"
fi

echo ""
echo "=========================================================="

if [[ -n "$PUBLIC_URL" ]]; then
  echo "  Scan with your phone:"
  node -e 'import("qrcode-terminal").then((m) => m.default.generate(process.argv[1], { small: true })).catch(() => {})' "$PUBLIC_URL" || true
fi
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
  exit 0
fi

wait
