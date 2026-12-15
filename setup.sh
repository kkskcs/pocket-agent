#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

AUTO_INSTALL=false
USE_DEFAULTS=false
for arg in "$@"; do
  case "$arg" in
    --auto-install) AUTO_INSTALL=true ;;
    --defaults) USE_DEFAULTS=true ;;
  esac
done

LOCAL_BIN_DIR="$(pwd)/.bin"
export PATH="${LOCAL_BIN_DIR}/node/bin:${LOCAL_BIN_DIR}:${PATH}"

echo "== Pocket Agent Setup =="

# 1. Check python3 (required for PTY bridge & secret generation)
if ! command -v python3 >/dev/null 2>&1; then
  echo "Error: python3 is required (used for the PTY terminal bridge)." >&2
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
  echo "[setup.sh] Downloading Node.js ${ver} (${node_os}-${node_arch}) into ./.bin/node ..."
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
    echo "[setup.sh] Downloading cloudflared into ./.bin/cloudflared ..."
    curl -fsSL "$url" -o "$tmp_tgz"
    tar -xzf "$tmp_tgz" -C "${LOCAL_BIN_DIR}"
    rm -f "$tmp_tgz"
  elif [[ "$os_name" == "Linux" ]]; then
    case "$arch_name" in
      arm64|aarch64) url="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64" ;;
      x86_64|amd64)  url="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64" ;;
      *) echo "Unsupported Linux arch: $arch_name" >&2; return 1 ;;
    esac
    echo "[setup.sh] Downloading cloudflared into ./.bin/cloudflared ..."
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
  [[ "$NEED_NODE" == "true" ]] && echo "  - node (>= 18)  (manual: brew install node  /  https://nodejs.org)"
  [[ "$NEED_CF" == "true" ]] && echo "  - cloudflared   (manual: brew install cloudflared)"
  echo ""

  DO_LOCAL_INSTALL=false
  if [[ "$AUTO_INSTALL" == "true" ]]; then
    DO_LOCAL_INSTALL=true
  elif [[ -t 0 ]]; then
    read -r -p "Install missing tools locally into ./.bin/ (no sudo, isolated)? [Y/n] " REPLY
    if [[ -z "$REPLY" || "$REPLY" =~ ^[Yy]$ ]]; then
      DO_LOCAL_INSTALL=true
    fi
  fi

  if [[ "$DO_LOCAL_INSTALL" == "true" ]]; then
    [[ "$NEED_NODE" == "true" ]] && install_node_local
    [[ "$NEED_CF" == "true" ]] && install_cloudflared_local
  else
    echo "Please install the missing tools manually, or run: ./setup.sh --auto-install" >&2
    exit 1
  fi
fi

echo "  [OK] python3     : $(command -v python3)"
echo "  [OK] node        : $(command -v node) ($(node -v))"
echo "  [OK] cloudflared : $(command -v cloudflared)"

# 3. Install npm packages
if [[ ! -d "node_modules" ]]; then
  echo "[setup.sh] Installing npm packages..."
  npm install --no-audit --no-fund
else
  echo "  [OK] node_modules: ready"
fi

# 4. Configure config/pocket.config
ENV_FILE="config/pocket.config"
WRITE_CONFIG=true

if [[ -f "$ENV_FILE" ]]; then
  if [[ "$USE_DEFAULTS" == "true" || ! -t 0 ]]; then
    WRITE_CONFIG=false
  else
    echo ""
    read -r -p "${ENV_FILE} already exists. Reconfigure it now? [y/N] " RECONF
    if [[ ! "$RECONF" =~ ^[Yy]$ ]]; then
      WRITE_CONFIG=false
    fi
  fi
fi

if [[ "$WRITE_CONFIG" == "true" ]]; then
  CUR_PORT="${PORT:-3789}"
  CUR_SECRET=""
  if [[ -f "$ENV_FILE" ]]; then
    # shellcheck disable=SC1090
    source "$ENV_FILE" || true
    CUR_PORT="${PORT:-3789}"
    CUR_SECRET="${POCKET_AGENT_SESSION_SECRET:-}"
  fi

  GEN_PASS="$(python3 -c 'import secrets; print(secrets.token_urlsafe(12))')"
  GEN_SECRET="${CUR_SECRET:-$(python3 -c 'import secrets; print(secrets.token_hex(32))')}"

  CFG_PORT="$CUR_PORT"
  CFG_PASS="$GEN_PASS"
  CFG_CWD=""
  CFG_NOTIFY_PW="0"
  CFG_SLACK_WEBHOOK=""
  CFG_DISCORD_WEBHOOK=""
  CFG_TG_TOKEN=""
  CFG_TG_CHAT=""
  CFG_NTFY_URL=""
  CFG_IMESSAGE=""

  if [[ "$USE_DEFAULTS" == "false" && -t 0 ]]; then
    echo ""
    echo "--- Configuration (press Enter to accept defaults) ---"
    read -r -p "1) Local port [${CUR_PORT}]: " IN_PORT
    [[ -n "$IN_PORT" ]] && CFG_PORT="$IN_PORT"

    read -r -p "2) Access password [Enter = auto-generate random]: " IN_PASS
    [[ -n "$IN_PASS" ]] && CFG_PASS="$IN_PASS"

    read -r -p "3) Default starting folder [Enter = \$HOME]: " IN_CWD
    [[ -n "$IN_CWD" ]] && CFG_CWD="$IN_CWD"

    echo "4) Optional startup notification channel:"
    echo "     0) None — just scan QR code in terminal (default)"
    echo "     1) Slack (Incoming Webhook URL)"
    echo "     2) Discord (Webhook URL)"
    echo "     3) Telegram (Bot Token + Chat ID)"
    echo "     4) ntfy (Topic URL, e.g. https://ntfy.sh/my-topic)"
    if [[ "$(uname -s)" == "Darwin" ]]; then
      echo "     5) macOS iMessage (Apple ID email or phone)"
    fi
    read -r -p "   Select [0-5, Enter = 0]: " IN_CH
    case "${IN_CH:-0}" in
      1)
        read -r -p "   Slack Webhook URL: " CFG_SLACK_WEBHOOK
        ;;
      2)
        read -r -p "   Discord Webhook URL: " CFG_DISCORD_WEBHOOK
        ;;
      3)
        read -r -p "   Telegram Bot Token: " CFG_TG_TOKEN
        read -r -p "   Telegram Chat ID  : " CFG_TG_CHAT
        ;;
      4)
        read -r -p "   ntfy Topic URL: " CFG_NTFY_URL
        ;;
      5)
        read -r -p "   iMessage recipient (email/phone): " CFG_IMESSAGE
        ;;
    esac

    if [[ -n "$CFG_SLACK_WEBHOOK" || -n "$CFG_DISCORD_WEBHOOK" || -n "$CFG_TG_TOKEN" || -n "$CFG_NTFY_URL" || -n "$CFG_IMESSAGE" ]]; then
      read -r -p "   Also send password in notifications? [y/N]: " IN_NPW
      if [[ "$IN_NPW" =~ ^[Yy]$ ]]; then
        CFG_NOTIFY_PW="1"
      fi
    fi
  fi

  mkdir -p "$(dirname "$ENV_FILE")"
  {
    echo "PORT=${CFG_PORT}"
    echo "POCKET_AGENT_PASSWORD=${CFG_PASS}"
    echo "POCKET_AGENT_SESSION_SECRET=${GEN_SECRET}"
    echo "NOTIFY_SEND_PASSWORD=${CFG_NOTIFY_PW}"
    [[ -n "$CFG_CWD" ]] && echo "DEFAULT_CWD=${CFG_CWD}" || echo "# DEFAULT_CWD=~"
    [[ -n "$CFG_SLACK_WEBHOOK" ]] && echo "SLACK_WEBHOOK_URL=${CFG_SLACK_WEBHOOK}" || echo "# SLACK_WEBHOOK_URL="
    [[ -n "$CFG_DISCORD_WEBHOOK" ]] && echo "DISCORD_WEBHOOK_URL=${CFG_DISCORD_WEBHOOK}" || echo "# DISCORD_WEBHOOK_URL="
    [[ -n "$CFG_TG_TOKEN" ]] && echo "TELEGRAM_BOT_TOKEN=${CFG_TG_TOKEN}" || echo "# TELEGRAM_BOT_TOKEN="
    [[ -n "$CFG_TG_CHAT" ]] && echo "TELEGRAM_CHAT_ID=${CFG_TG_CHAT}" || echo "# TELEGRAM_CHAT_ID="
    [[ -n "$CFG_NTFY_URL" ]] && echo "NTFY_URL=${CFG_NTFY_URL}" || echo "# NTFY_URL="
    [[ -n "$CFG_IMESSAGE" ]] && echo "IMESSAGE_TO=${CFG_IMESSAGE}" || echo "# IMESSAGE_TO="
  } > "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  echo "[setup.sh] Saved ${ENV_FILE} (chmod 600)."
fi

echo ""
echo "Setup ready! Start anytime with: ./start.sh  (or ./start.sh --daemon)"
