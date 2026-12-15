# Pocket Agent

**Set up in 30 seconds. Scan the QR code on your phone. From next time on, just run `./start.sh`.**

No router port-forwarding. No domain. No VPN. No account signup.
Control your home PC terminal, local AI coding agents (Claude Code, Codex, Antigravity, etc.), files, and localhost dev servers directly from your phone or tablet.

[한국어 문서 (Korean)](./README.ko.md)

<p align="center">
  <img src="./docs/screenshots/mobile-terminal.png" width="320" alt="Pocket Agent Mobile Terminal" />
  &nbsp;&nbsp;
  <img src="./docs/screenshots/mobile-preview.png" width="320" alt="Pocket Agent In-App File Preview" />
</p>

---

## 30-Second Start (Zero-Config)

```bash
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
./setup.sh
./start.sh
```

> **From next time on, just run `./start.sh`.**
> *(Don't have `git`? Click **Code → Download ZIP** on GitHub, unzip it, open Terminal in that folder, and run `./setup.sh` then `./start.sh`.)*

1. **`./setup.sh`**: Checks `python3`, `node`, and `cloudflared` (offering an isolated local install inside `./.bin/` with no `sudo`), installs `npm` packages, and creates `config/pocket.config` (just press Enter to accept random password & defaults, or pick a notification channel).
2. **`./start.sh`**: Launches the server + encrypted Cloudflare HTTPS tunnel and **prints a QR code + password right in your terminal**.
3. Point your phone camera at the QR code and log in.

---

## Commands

| Command | What it does |
| --- | --- |
| `./setup.sh` | **First-time setup** (or re-run anytime to reconfigure port, password, or messenger alerts) |
| `./start.sh` | Start server + tunnel in foreground and show QR code (`Ctrl+C` to stop) |
| `./start-daemon.sh` | Start server + tunnel in background (same as `./start.sh --daemon`) |
| `./stop.sh` | Stop background server and tunnel |
| `./status.sh` | Check server/tunnel status and current URL (add `--qr` to reprint QR code) |

---

## Built for Real Mobile Use

Most web terminals (`ttyd`, `Wetty`) only expose a bare desktop terminal on a local port. Pocket Agent is built specifically for controlling a PC from an iPhone, iPad, or Android phone:

- **Mobile Shortcut Bar & IME**: Toggleable 2-row key bar (`Esc`, `Tab`, `Clear`, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Enter`, arrows, `Home/End`, `PgUp/PgDn`) + dedicated Korean/CJK input bar + 1-tap plain-text select/copy view.
- **Session Activity Dots**: Live indicator dots show at a glance which background tabs are actively streaming output vs. idle, with instant incremental WebSocket reconnects.
- **Tap-to-Preview & iOS Share Save**: Tap any file path in terminal output (`/Users/...`, `/home/...`, `/tmp/...`, `~/...`, or relative paths) to preview images, video, audio, code, PDF, or HTML in-app—and save directly via the iOS Share Sheet without leaving the PWA.
- **Photo & File Upload**: Tap the paperclip icon (or drag & drop) to upload phone photos or files to your PC and auto-insert their shell-escaped paths into your prompt.
- **Localhost Reverse Proxy**: Expose any local dev server (`localhost:3000`, etc.) under a subpath from the **Proxy** menu, protected by the same login session (works seamlessly inside iOS PWA too).

### Tip: Install as an iOS / Android App (PWA)
Open the tunnel URL in Safari (iOS) or Chrome (Android) → **Share / Menu → Add to Home Screen** for a full-screen native-app feel.

---

## Optional Customization

You don't need to touch any config to use Pocket Agent. When you want to customize settings, either run the interactive wizard:

```bash
./setup.sh
```

or edit **`config/pocket.config`** directly in Finder / any text editor (see [`config/pocket.config.example`](./config/pocket.config.example)).

### `config/pocket.config` Options

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3789` | Local server port (`127.0.0.1`) |
| `POCKET_AGENT_PASSWORD` | *(random)* | Login password |
| `POCKET_AGENT_SESSION_SECRET` | *(random)* | HMAC secret for session cookies |
| `DEFAULT_CWD` | `$HOME` | Default starting folder for new terminal sessions |
| `UPLOAD_DIR` | `/tmp/pocket-agent-uploads` | Folder where uploaded photos/files are saved |
| `NOTIFY_SEND_PASSWORD` | `0` | Set `1` to also include the password in messenger alerts |

### Reinstalling, Moving, or Backing Up

Pocket Agent stores all of your local settings inside the **`config/`** directory (both files are git-ignored so they are never committed by accident):

- **`config/pocket.config`** *(required)*: Holds your `PORT`, `POCKET_AGENT_PASSWORD`, `POCKET_AGENT_SESSION_SECRET` (keeps existing browser logins valid), `DEFAULT_CWD`, `UPLOAD_DIR`, and notification webhooks/tokens.
- **`config/proxies.json`** *(optional)*: Holds your saved Reverse Proxy routes if you added any in `/proxies`.

To **move to another folder/machine or reinstall cleanly**:
1. Copy `config/pocket.config` (and `config/proxies.json`, if used) into the new `pocket-agent/config/` folder.
2. Run `./setup.sh` (keep your existing `config/pocket.config` when prompted) → `./start.sh`. Everything continues right where you left off.

### Automatic URL Notifications (Slack / Discord / Telegram / ntfy / iMessage)

Running `./start-daemon.sh` headless? Configure any channel via `./setup.sh` or `config/pocket.config` to receive the new HTTPS URL automatically on startup:

- **Slack**: `SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...` (or `SLACK_BOT_TOKEN` + `SLACK_CHANNEL`)
- **Discord**: `DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...`
- **Telegram**: `TELEGRAM_BOT_TOKEN=...` and `TELEGRAM_CHAT_ID=...`
- **ntfy**: `NTFY_URL=https://ntfy.sh/your-secret-topic` (optional `NTFY_TOKEN`)
- **macOS iMessage**: `IMESSAGE_TO=you@icloud.com`

### Adding a Language (i18n)

UI strings live in [`public/locales/`](./public/locales/) (`en.json`, `ko.json`). Copy `en.json` to `public/locales/<code>.json` (e.g., `ja.json`), set `"_meta": { "name": "日本語" }`, and reload—it appears automatically in **Settings (`⚙`) → Language**.

---

## Security Overview

- **Localhost-only server**: Binds strictly to `127.0.0.1`; external traffic enters only through Cloudflare's encrypted HTTPS tunnel.
- **Hardened auth**: `timingSafeEqual` password verification, HMAC-SHA256 `HttpOnly; SameSite=Strict; Secure` cookies, per-IP login rate limiting (5 failures / 5 min), WebSocket `Origin` checks, and sandboxed HTML previews.
- **Path boundaries**: File previews and uploads enforce `realpathSync` checks restricted to `$HOME` and `UPLOAD_DIR`.
- **Best practices**: Keep a strong password, leave `NOTIFY_SEND_PASSWORD=0` on shared channels, and if you want a permanent custom domain or SSO/2FA, run `node server.mjs` behind a **Cloudflare Named Tunnel + Cloudflare Access**.

*(Requirements note: macOS or Linux/WSL2 with `python3` installed—pre-installed on macOS and almost all Linux distros.)*

---

## License

[MIT](./LICENSE)
