# Pocket Agent

**Set up in 30 seconds. Scan the QR code on your phone. From next time on, just run `./start.sh`.**

No router port-forwarding. No domain. No VPN. No account signup.
Control your home PC terminal, local AI coding agents (Claude Code, Codex, Antigravity, etc.), files, and localhost dev servers directly from your phone or tablet.

[한국어 문서 (Korean)](./README.ko.md)

<table align="center">
  <tr>
    <td align="center">
      <img src="./docs/screenshots/mobile-terminal.png" width="240" alt="Pocket Agent Mobile Terminal" /><br />
      <sub><b>1. Mobile Terminal &amp; Key Bar</b><br />Multi-session tabs, activity dots, 2-row key bar</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-preview.png" width="240" alt="Pocket Agent In-App File Preview" /><br />
      <sub><b>2. Tap Any Path → File Preview</b><br />In-app code/text/media viewer &amp; 1-tap Save</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-proxy.png" width="240" alt="Pocket Agent Reverse Proxy" /><br />
      <sub><b>3. Localhost Reverse Proxy</b><br />Expose <code>localhost:3000</code> safely under your session</sub>
    </td>
  </tr>
</table>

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
| `./reload.sh` | Restart only the server while keeping the running Cloudflare tunnel URL intact |
| `./stop.sh` | Stop background server and tunnel |
| `./status.sh` | Check server/tunnel status and current URL (add `--qr` to reprint QR code) |

---

## How It Works

<p align="center">
  <img src="./docs/architecture.png" width="820" alt="Pocket Agent Architecture" />
</p>

1. **Outbound Cloudflare Tunnel (No Port-Forwarding, No VPN)**: `cloudflared` opens an *outbound-only* encrypted tunnel from your PC to Cloudflare Edge and issues a temporary `*.trycloudflare.com` HTTPS URL. Because the connection goes outward, it works behind home routers, NAT, CGNAT, and firewalls without opening any ports.
2. **Real Local PTY (No SSH / `sshd` Needed)**: Instead of requiring an SSH server, SSH keys, or a mobile SSH app, `server.mjs` spawns your real local shell (`zsh` / `bash` / Claude Code / Codex) through `pty_bridge.py` and streams I/O directly over WebSockets (`WSS`) to your phone browser or PWA.
3. **Single Localhost-Only Gateway (`127.0.0.1`)**: `server.mjs` never binds to `0.0.0.0`. Authenticating once with your `config/pocket.config` password issues an HMAC-SHA256 `HttpOnly` cookie that protects all three capabilities behind one session:
   - **Multi-tab terminal WebSockets**
   - **Local file preview & upload** (`/api/file`, `/api/upload`, bounded to `$HOME` and `UPLOAD_DIR`)
   - **Localhost reverse proxies** (`/<subpath>` → `localhost:3000`, `:8000`, etc., HTTP + WebSocket)
4. **Background Daemon**: `./start-daemon.sh` runs `server.mjs` and `cloudflared` in the background, stores PIDs and logs in `.run/`, optionally sends the new HTTPS URL to your messenger, and is managed anytime via `./reload.sh`, `./status.sh`, and `./stop.sh`.

---

## Built for Real Mobile Use

Most web terminals (`ttyd`, `Wetty`) only expose a bare desktop terminal on a local port. Pocket Agent is built specifically for controlling a PC from an iPhone, iPad, or Android phone:

- **Mobile Shortcut Bar & IME**: Toggleable 2-row key bar (`Esc`, `Tab`, `Clear`, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Enter`, arrows, `Home/End`, `PgUp/PgDn`) + dedicated Korean/CJK input bar + 1-tap plain-text select/copy view.
- **Session Activity Dots & Instant Reconnect**: Live indicator dots show at a glance which background tabs are actively streaming output vs. idle, with incremental WebSocket replay when switching back.

### Tip: Install as an iOS / Android App (PWA)
Open the tunnel URL in Safari (iOS) or Chrome (Android) → **Share / Menu → Add to Home Screen** for a full-screen native-app feel.

---

## Instant Local File Access & Phone ↔ PC Transfer

### PC → Phone: Tap Any Path to Preview & Save
Whenever your terminal or AI coding agent prints a file path, it automatically becomes a **tappable link**—no `scp`, AirDrop, or cloud drive needed.

#### Supported Path Formats
| Format | Examples | How it resolves |
| --- | --- | --- |
| Absolute path | `/Users/you/project/report.png`, `/tmp/pocket-agent-uploads/IMG_1234.png` | Direct path (must stay inside `$HOME` or `UPLOAD_DIR`) |
| Home-relative | `~/Downloads/spec.pdf`, `~/notes/summary.md` | Expanded from `$HOME` |
| Live shell `cwd` relative | `src/app.tsx`, `config/pocket.config.example`, `README.ko.md`, `.gitignore`, `.run/server.log` | Resolved against your shell's **current `cwd`** (works right after `cd` + `ls`, with fallback to session root) |
| Line / column suffix | `src/server.ts:42`, `src/app.js:128:15` | Strips `:line:col` and opens the file cleanly |
| `file://` URL | `file:///Users/you/project/index.html` | Opens the local file path |

#### How Each File Type Opens
| File Type | Behavior |
| --- | --- |
| **Images** (`png`, `jpg`, `webp`, `gif`, `svg`, ...) | In-app image viewer + 1-tap **Save** / iOS Share Sheet to Photos |
| **Video / Audio** (`mp4`, `mov`, `webm`, `mp3`, `wav`, `m4a`, ...) | In-app media player with HTTP `Range` seeking |
| **PDF / HTML** (`pdf`, `html`, `htm`) | In-app viewer (HTML runs inside a sandbox) |
| **Any text / code / config / log** (`.ts`, `.py`, `.md`, `.config`, `.example`, `.log`, extensionless `Makefile`, ...) | Opens as UTF-8 text **by default** (up to 512 KB preview) |
| **Binary files** (`.zip`, `.dmg`, `.sqlite`, executables, or auto-detected binary) | Clean 1-tap download screen |

#### Playbook 1: Inspect AI Harness Outputs on Your Phone
Ask Claude Code, Codex, or Antigravity to write outputs to a file and print its path:

```text
"Run the benchmark, save a PNG chart to ./out/bench.png, and print the file path."
"Write a PR review summary to ~/review.md and print the path."
```

Tap the printed path in the terminal → inspect the chart or markdown right in-app → tap **Save** to export via the **iOS Share Sheet** without leaving the PWA.

### Phone → PC: Upload & Auto-Insert Path
Tap the **paperclip (`📎`) icon** (or drag & drop) to upload photos, screenshots, PDFs, or CSVs from your phone. Pocket Agent saves the file to `UPLOAD_DIR` (`/tmp/pocket-agent-uploads`) and **automatically inserts the shell-escaped path into your active terminal or agent prompt**—just type your instruction after it and hit Enter:

- **Fix a mobile UI bug**: Tap `📎` → upload screenshot → type:
  ```text
  Fix the overlapping header in /tmp/pocket-agent-uploads/IMG_4821.PNG
  ```
- **Implement from a spec/mockup**: Tap `📎` → upload PDF or design image → type:
  ```text
  Read /tmp/pocket-agent-uploads/api-spec.pdf and generate the TypeScript client
  ```
- **Full round-trip (Phone → PC → Phone)**:
  ```text
  Analyze /tmp/pocket-agent-uploads/sales.csv, save a chart to ./out/sales.png, and print the path
  ```
  *(Then tap `./out/sales.png` in the agent's reply to view and save the chart on your phone.)*

---

## Localhost Reverse Proxy (Preview Local Dev Servers on Mobile)

Building a web app or API on `localhost:3000`? You don't need `ngrok`, router port-forwarding, or a second tunnel. Pocket Agent exposes any local port under a subpath protected by your **existing login session** (routes persist in `config/proxies.json`).

### Playbook 1: Mobile Vibe-Coding Loop
1. In Terminal, tell your agent: `"Start the dev server on port 3000"`.
2. Tap **Proxy** in the top bar (`/proxies`) → add **Subpath** `/app` → **Localhost Port** `3000` → tap **Add**.
3. Tap **Open** to launch the built-in full-screen viewer (**Back / Copy URL / Reload**)—works inside the iOS PWA without opening external Safari tabs.
4. Spot a UI bug on your phone? Take a screenshot → tap **← Back** → tap `📎` in Terminal to upload the screenshot → tell your agent to fix it → tap **Open** on `/app` again to verify.

### Playbook 2: Access Local APIs & Dev Tools Anywhere
| Subpath | Local Port | Example Use Case |
| --- | --- | --- |
| `/app` | `3000` | Next.js / React / Vite frontend |
| `/api` | `8000` | FastAPI / Express / Swagger docs |
| `/storybook` | `6006` | Component library preview |
| `/db` | `5555` | Prisma Studio / local admin dashboard |

- **Strip Prefix** (checked by default): `/app/users` → `localhost:3000/users` (use for apps/APIs served at `/`). Uncheck it if your app already sets `basePath: '/app'` (`/app/users` → `localhost:3000/app/users`).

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

### Automatic URL Notifications (Slack / Discord / Telegram / ntfy)

Running `./start-daemon.sh` headless? Configure any channel via `./setup.sh` or `config/pocket.config` to receive the new HTTPS URL automatically on startup:

- **Slack**: `SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...` (or `SLACK_BOT_TOKEN` + `SLACK_CHANNEL`)
- **Discord**: `DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...`
- **Telegram**: `TELEGRAM_BOT_TOKEN=...` and `TELEGRAM_CHAT_ID=...`
- **ntfy**: `NTFY_URL=https://ntfy.sh/your-secret-topic` (optional `NTFY_TOKEN`)

### Keeping Your PC Awake (Unattended Access)

Pocket Agent does not override your OS power settings. If your PC enters idle sleep while you are away, the tunnel and active terminal sessions will pause until the machine wakes up.

- **macOS (Recommended)**: In **System Settings → Battery / Energy**, enable **"Prevent automatic sleeping on power adapter when the display is off"** (or run `sudo pmset -c sleep 0` for always-on machines like a Mac mini). For a one-off foreground session without changing system settings, run `caffeinate -i ./start.sh` (or `caffeinate -s ./start.sh` on AC power).
- **Linux**: Servers typically have sleep disabled already. On desktop Linux, disable automatic suspend in Power Settings or wrap a session with `systemd-inhibit --what=idle ./start.sh`.
- **Windows (WSL2)**: Set **Power & Sleep** to **Never** while plugged in so Windows does not suspend the WSL2 VM.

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
