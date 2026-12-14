# Pocket Agent

**Zero-config, 1-command tunneling web terminal** to control your home PC, local AI coding agents, files, and dev servers from your phone or tablet.

[한국어 문서 (Korean)](./README.ko.md)

---

## Why Pocket Agent?

Existing web terminals (`ttyd`, `Wetty`, etc.) only open a local port—you still have to configure port forwarding, domains, SSL, VPNs, and struggle with broken mobile keyboards.

**Pocket Agent** bundles everything into one lightweight command:
- **1-Command HTTPS Tunnel**: Launches a local server (`127.0.0.1`) + free Cloudflare Quick Tunnel (`trycloudflare.com`) with no router port-forwarding or account setup.
- **Mobile & iOS PWA Ready**: 2-row shortcut bar (`Esc`, `Clear`, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Enter`, arrows, `Home/End`, `PgUp/PgDn`), Korean/IME input helper, custom touch scrollbar, and font settings.
- **In-App File Viewer & Upload**: Tap any file path in terminal output to preview (images, video, audio, code, PDF, HTML) and save via the iOS Share Sheet without leaving the PWA. Upload photos/files/folders straight into `/tmp/pocket-agent-uploads` and auto-insert their paths.
- **Authenticated Reverse Proxy**: Expose local web/API servers (`localhost:3000`, etc.) under `/proxy/<subpath>/` behind the same login session.
- **Multi-Channel Notifications**: Automatically send your new tunnel URL to Slack, Discord, Telegram, ntfy, or macOS iMessage.

---

## Quick Start

### Requirements
- **macOS** or **Linux** (including **WSL2**)
- **Python 3** (pre-installed on macOS/most Linux distros; used for the thin PTY bridge)
- **Node.js (>= 18)** and **cloudflared** — if missing, `./start.sh` will show manual install commands *or* offer to download them locally into `./.bin/` (keeping your system clean).

### 1. Clone & Run

```bash
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
./start.sh
```

On first run, `./start.sh` will:
1. Check `python3`, `node`, and `cloudflared` (offering local `./.bin/` install if `node` or `cloudflared` is missing, or pass `--auto-install`).
2. Run `npm install` if `node_modules` is missing.
3. Generate `config.env` with a random password and session secret (`chmod 600`).
4. Start `server.mjs` on `127.0.0.1` and open a Cloudflare HTTPS tunnel, printing your **Public URL** and **Password**.

### 2. Useful Commands

| Command | Description |
| --- | --- |
| `./start.sh` | Start server + tunnel in foreground (`Ctrl+C` to stop) |
| `./start.sh --daemon` | Start server + tunnel in background |
| `./start.sh --auto-install` | Auto-install missing `node`/`cloudflared` into `./.bin/` without prompting |
| `./stop.sh` | Stop server and tunnel |

---

## Configuration (`config.env`)

`config.env` is auto-created on first run (see `config.env.example` for all options). Because it has no leading dot, you can open and edit it directly in Finder/Explorer.

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3789` | Local HTTP/WebSocket port (`127.0.0.1`) |
| `POCKET_AGENT_PASSWORD` | *(auto-generated)* | Login password |
| `POCKET_AGENT_SESSION_SECRET` | *(auto-generated)* | HMAC secret for signing session cookies |
| `NOTIFY_SEND_PASSWORD` | `0` | Set `1` to also send the password in startup notifications |
| `UPLOAD_DIR` | `/tmp/pocket-agent-uploads` | Directory for uploaded files/photos |

---

## Notification Channels (Optional)

Configure any combination in `config.env` to receive the Public URL whenever `./start.sh` starts:

### 1. Slack
- **Webhook**: Create an Incoming Webhook in your Slack App and set:
  ```env
  SLACK_WEBHOOK_URL=https://hooks.slack.com/services/XXX/YYY/ZZZ
  ```
- **Bot Token**: Or use a Bot Token (`chat:write` scope) + Channel ID:
  ```env
  SLACK_BOT_TOKEN=xoxb-your-bot-token
  SLACK_CHANNEL=C0123456789
  ```

### 2. Discord
- In your Discord channel: **Edit Channel → Integrations → Webhooks → New Webhook → Copy Webhook URL**:
  ```env
  DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/XXX/YYY
  ```

### 3. Telegram
- Create a bot via `@BotFather` to get `TELEGRAM_BOT_TOKEN`, send a message to your bot, then get your `chat.id` from `https://api.telegram.org/bot<TOKEN>/getUpdates`:
  ```env
  TELEGRAM_BOT_TOKEN=123456:ABC-DEF
  TELEGRAM_CHAT_ID=123456789
  ```

### 4. ntfy
- Install the ntfy app on iOS/Android, pick a secret topic name, and set:
  ```env
  NTFY_URL=https://ntfy.sh/your-secret-topic
  # NTFY_TOKEN=tk_...   # optional if using a private server/topic
  ```

### 5. macOS iMessage (macOS only)
- Uses the signed-in **Messages** app on your Mac:
  ```env
  IMESSAGE_TO=you@icloud.com
  ```

---

## iOS / iPadOS PWA Setup

1. Open the **Public URL** in Safari on iPhone or iPad and log in.
2. Tap **Share → Add to Home Screen**.
3. Launch **Pocket Agent** from your Home Screen for a full-screen terminal experience.
4. Use the **top-right `⌄` button** to reveal connection status, refresh (`↻`), settings (`⚙`), keyboard toggle, Proxy, and Logout.

---

## Reverse Proxy

Open **Proxy** from the top menu (`/proxies`) to expose local dev servers (e.g., `localhost:3000` → `/app/`):
- Protected by the same Pocket Agent login cookie (both HTTP and WebSocket upgrades).
- Enable **Strip Prefix** if your upstream app expects `/` instead of `/app/`.

---

## Adding a New Language (i18n)

Pocket Agent supports file-based localization in `public/locales/`:
1. Copy `public/locales/en.json` to `public/locales/<code>.json` (e.g., `ja.json`).
2. Update `"_meta": { "name": "日本語" }` and translate the values.
3. Reload the page—`server.mjs` automatically discovers `public/locales/*.json` and adds it to **Settings → Language**.

---

## Security Notes

- **Local-only binding**: `server.mjs` binds strictly to `127.0.0.1` and is only exposed via Cloudflare's encrypted HTTPS tunnel.
- **Auth & Sessions**: `timingSafeEqual` password check, HMAC-SHA256 signed `HttpOnly; SameSite=Strict; Secure` cookies, per-IP login rate limiting (5 failures / 5 min), and WebSocket `Origin` verification.
- **Path isolation**: File viewer and uploads enforce `realpathSync` boundary checks within `$HOME` and `UPLOAD_DIR`.
- **Recommendations**:
  - Use a strong, random `POCKET_AGENT_PASSWORD` (keep `NOTIFY_SEND_PASSWORD=0` if using shared chat channels).
  - Quick Tunnels (`trycloudflare.com`) are great for personal ad-hoc use (URL changes on restart). For a permanent URL or extra SSO/2FA, pair `node server.mjs` with a **Cloudflare Named Tunnel** and **Cloudflare Access**.

---

## License

[MIT](./LICENSE)
