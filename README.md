# Pocket Agent

Access your local terminal, CLI coding agents (Claude Code, Codex, Antigravity, etc.), files, and localhost dev servers from a phone or tablet without router port-forwarding, a domain, a VPN, or an account.

![Platform: macOS, Linux, Windows](https://img.shields.io/badge/Platform-macOS%20%7C%20Linux%20%7C%20Windows-1E293B?style=flat)
![Network: Zero Port-Forwarding](https://img.shields.io/badge/Network-Zero%20Port--Forwarding-0F766E?style=flat)
![Tunnel: Cloudflare HTTPS](https://img.shields.io/badge/Tunnel-Cloudflare%20HTTPS-F38020?style=flat)
![App: Full-Screen PWA](https://img.shields.io/badge/App-Full--Screen%20PWA-4F46E5?style=flat)
[![License: MIT](https://img.shields.io/badge/License-MIT-334155?style=flat)](./LICENSE)

[한국어 문서 (Korean)](./README.ko.md)

[Quick start](#quick-start) | [Commands](#commands) | [Features](#features) | [Configuration](#configuration) | [Architecture](#architecture) | [Security](#security) | [Troubleshooting](#troubleshooting)

<table align="center">
  <tr>
    <td align="center">
      <img src="./docs/screenshots/mobile-terminal.png" width="260" alt="Pocket Agent Mobile Terminal" /><br />
      <sub>1. Mobile terminal and key bar<br />Multi-session tabs, ready toast, 2-row key bar</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-settings.png" width="260" alt="Pocket Agent Themes and Fonts" /><br />
      <sub>2. Themes and fonts<br />37 UI-synced themes and on-demand fonts</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="./docs/screenshots/mobile-preview.png" width="260" alt="Pocket Agent In-App File Preview" /><br />
      <sub>3. In-app file preview<br />Tap a path to view code, text, or media and save</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-proxy.png" width="260" alt="Pocket Agent Reverse Proxy" /><br />
      <sub>4. Localhost reverse proxy<br />Open <code>localhost:3000</code> inside the authenticated session</sub>
    </td>
  </tr>
</table>

## Quick start

**macOS / Linux / WSL2**

```bash
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
./pocket setup
./pocket start
```

**Windows (CMD or PowerShell)**

```powershell
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
.\pocket.cmd setup
.\pocket.cmd start
```

> [!TIP]
> If `git` is not installed, download the repository ZIP from GitHub (Code, then Download ZIP) and extract it. If `./pocket` lacks execute permissions after extracting a ZIP, see [Script permissions and direct execution](#script-permissions-and-direct-execution).

1. `./pocket setup` (or `.\pocket.cmd setup` on Windows) checks for `python3`, `node`, and `cloudflared` (plus `pywinpty` on Windows), installs any missing dependencies locally inside `./.bin/` without `sudo` or admin privileges, runs `npm install`, and creates `config/pocket.config`.
2. `./pocket start` (or `.\pocket.cmd start`) starts the local server and an encrypted Cloudflare HTTPS tunnel, then prints a QR code and login password in your terminal.
3. Scan the QR code on your phone and sign in; on later runs, start directly with `./pocket start` or `.\pocket.cmd start`.

## Commands

| macOS / Linux / WSL2 | Windows (CMD / PowerShell) | Description |
| --- | --- | --- |
| `./pocket setup` | `.\pocket.cmd setup` | Initial setup, or re-run to change port, password, or notifications |
| `./pocket start` | `.\pocket.cmd start` | Start server and tunnel in the foreground and print a QR code (`Ctrl+C` to stop) |
| `./pocket daemon` | `.\pocket.cmd daemon` | Start server and tunnel in the background |
| `./pocket reload` | `.\pocket.cmd reload` | Restart `server.mjs` while keeping the running Cloudflare tunnel URL |
| `./pocket stop` | `.\pocket.cmd stop` | Stop the background server and tunnel |
| `./pocket status` | `.\pocket.cmd status` | Show server/tunnel status and current URL (`--qr` / `-Qr` reprints the QR code) |
| `./pocket help` | `.\pocket.cmd help` | Print available commands and options |

If Node.js is already installed, you can also run the same commands with npm (`npm run setup`, `npm run tunnel`, `npm run daemon`, `npm run reload`, `npm run stop`, `npm run status`).

If `./pocket` cannot run after extracting a ZIP, see [Script permissions and direct execution](#script-permissions-and-direct-execution).

## Features

### Mobile terminal

![2-Row Touch Keybar](https://img.shields.io/badge/2--Row%20Touch%20Keybar-2563EB?style=flat)
![Korean & CJK IME](https://img.shields.io/badge/Korean%20%26%20CJK%20IME-1D4ED8?style=flat)
![Multi-Session Tabs](https://img.shields.io/badge/Multi--Session%20Tabs-4F46E5?style=flat)
![37 UI-Synced Themes](https://img.shields.io/badge/37%20UI--Synced%20Themes-6366F1?style=flat)
![On-Demand Nerd & CJK Fonts](https://img.shields.io/badge/On--Demand%20Nerd%20%26%20CJK%20Fonts-0284C7?style=flat)
![Text Copy Viewer](https://img.shields.io/badge/Text%20Copy%20Viewer-0891B2?style=flat)
![Full-Screen PWA](https://img.shields.io/badge/Full--Screen%20PWA-3B82F6?style=flat)

- Touch key bar with 2 rows (`Esc`, `Ctrl`, `Alt`, line-clear, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Tab`, arrow keys, `Home/End`, `PgUp/PgDn`, jump-to-latest), a dedicated Korean/CJK input bar, and a plain-text copy view (open recent terminal output from the top menu's document icon to select and copy natively on mobile). Desktop browsers can hide the key bar from the top menu.
- Multi-session tabs with activity and unread-completion status dots, background tab ready toasts, incremental WebSocket replay when switching tabs, long-press drag reordering, a tab-list dropdown with up/down reorder buttons, and automatic tab restoration across server restarts (`config/sessions.json`).
- Recent Sessions history (`config/session-history.json`, shown first when tapping `+` for one-click reopen) and a configurable Default Session Folder in Settings (`config/settings.json` with an inline folder browser).
- 37 built-in terminal color themes synced with the UI chrome, plus on-demand open-source monospace, Nerd Font, CJK, and Arabic fonts with a fallback font selector.
- Full-screen PWA mode via Share or Menu, then Add to Home Screen in Safari (iOS) or Chrome (Android).

### File preview and upload

![Tap-to-Preview Paths](https://img.shields.io/badge/Tap--to--Preview%20Paths-059669?style=flat)
![Image & Media Player](https://img.shields.io/badge/Image%20%26%20Media%20Player-0D9488?style=flat)
![PDF & Sandboxed HTML](https://img.shields.io/badge/PDF%20%26%20Sandboxed%20HTML-10B981?style=flat)
![Drag & Drop Upload](https://img.shields.io/badge/Drag%20%26%20Drop%20Upload-047857?style=flat)
![iOS Share Sheet Export](https://img.shields.io/badge/iOS%20Share%20Sheet%20Export-0F766E?style=flat)

- Tap any printed file path in the terminal to open images, media, PDFs, HTML, code, or logs in the in-app viewer and export to Photos or Files without leaving the PWA.
- Use the bottom zoom overlay to adjust scale (images: `Fit`, `Fit Width`, and `Custom` modes with automatic `Fit Width` for tall images, plus pinch, `Ctrl/Cmd`+wheel, and double-click zoom up to 500%; text: font scaling and line-wrap toggle; PDF/HTML: zoom) or tap `↗` to open the standalone `/api/viewer` page with a top Back button.
- Tap the paperclip button or drag and drop a file to save it under `UPLOAD_DIR` and insert its shell-escaped path into the active terminal prompt.

<details>
<summary>Supported path formats, file types, and workflow examples</summary>

#### Path formats

| Format | Examples | How it resolves |
| --- | --- | --- |
| Absolute path | `/Users/you/project/report.png`, `C:\Users\you\report.png` | Direct path inside `$HOME`, `UPLOAD_DIR`, or temp directory |
| Home-relative | `~/Downloads/spec.pdf`, `~/notes/summary.md` | Expanded from `$HOME` |
| Live shell `cwd` relative | `src/app.tsx`, `docs/보고서.md`, `./My\ Docs/chart.png` | Resolved against the shell's current `cwd`, falling back to session root (supports Unicode and `\ ` escaped spaces) |
| Quoted or backtick paths (spaces / Unicode) | `"/Users/you/My Docs/report 1.pdf"`, `` `./my folder/Makefile` ``, `"summary final.pdf"` | Strips quotes/backticks; supports spaces and non-English names for paths with `/` or `\` (including folders or extensionless files) and single filenames with an extension |
| Line / column suffix | `src/server.ts:42`, `src/app.js:128:15` | Strips `:line:col` before opening |
| `file://` URL | `file:///Users/you/project/index.html` | Converts to a local file path |

#### File types

| File type | Behavior |
| --- | --- |
| Images (`png`, `jpg`, `webp`, `gif`, `svg`, ...) | In-app viewer with `Fit`/`Fit Width`/`Custom` zoom up to 500%, `/api/viewer` new-tab view, and iOS Share Sheet export to Photos |
| Video / Audio (`mp4`, `mov`, `webm`, `mp3`, `wav`, `m4a`, ...) | In-app media player with HTTP `Range` seeking (`/api/viewer` new-tab support for video) |
| PDF / HTML (`pdf`, `html`, `htm`) | In-app viewer with zoom controls and `/api/viewer` new-tab view (HTML renders inside a sandbox) |
| Text, code, config, logs (`.ts`, `.py`, `.md`, `.config`, `.log`, extensionless `Makefile`, ...) | Opens as UTF-8 text (up to 512 KB preview) with font zoom, line-wrap toggle, and `/api/viewer` new-tab view |
| Binary files (`.zip`, `.dmg`, `.sqlite`, executables, auto-detected binaries) | Direct download screen |

#### Example prompts

When asking an agent to print paths that contain spaces or non-English characters, ask it to wrap them in `"..."` or backticks so tapping opens the full path cleanly:

```text
"Run the benchmark, save a PNG chart to ./out/bench.png, and print the file path."
"Save the summary to \"./out/monthly report.pdf\" and print the quoted path."
"Fix the overlapping header in /tmp/pocket-agent-uploads/IMG_4821.PNG"
"Analyze /tmp/pocket-agent-uploads/sales.csv, save a chart to ./out/sales.png, and print the path"
```

</details>

### Localhost reverse proxy

![Auth-Protected Proxy](https://img.shields.io/badge/Auth--Protected%20Proxy-D97706?style=flat)
![Strip Prefix](https://img.shields.io/badge/Strip%20Prefix-EA580C?style=flat)
![In-App Web Viewer](https://img.shields.io/badge/In--App%20Web%20Viewer-7C3AED?style=flat)

Open Proxy (`/proxies`) in the top bar to expose local servers such as `localhost:3000` under your existing login session (`config/proxies.json`). The proxy list supports inline editing, up/down reordering, and one-tap URL copying. The built-in full-screen frame provides Back, Copy URL, and Reload controls inside the PWA, and Strip Prefix forwards `/app/users` to `localhost:3000/users` by default (uncheck it for apps configured with `basePath: '/app'`).

| Subpath | Local port | Example |
| --- | --- | --- |
| `/app` | `3000` | Next.js / React / Vite frontend |
| `/backend` | `8000` | FastAPI / Express / Swagger docs |
| `/storybook` | `6006` | Component library preview |
| `/db` | `5555` | Prisma Studio / local admin dashboard |

## Configuration

Re-run `./pocket setup` (or `.\pocket.cmd setup`) or edit `config/pocket.config` (see [`config/pocket.config.example`](./config/pocket.config.example)).

### Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3789` | Local server port (`127.0.0.1`) |
| `POCKET_AGENT_PASSWORD` | *(random)* | Login password |
| `POCKET_AGENT_SESSION_SECRET` | *(random)* | HMAC secret for session cookies |
| `DEFAULT_CWD` | `$HOME` | Default starting folder for new terminal sessions |
| `UPLOAD_DIR` | `/tmp/pocket-agent-uploads` (Windows: `%TEMP%\pocket-agent-uploads`) | Folder where uploaded files are saved |
| `NOTIFY_SEND_PASSWORD` | `0` | Set to `1` to include the password in startup notifications |

### Startup URL notifications

Configure a channel in `./pocket setup` / `.\pocket.cmd setup` or `config/pocket.config` to receive the new HTTPS URL when running in daemon mode:

| Channel | Config variables |
| --- | --- |
| ![Slack](https://img.shields.io/badge/Slack-4A154B?style=flat) | `SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...` (or `SLACK_BOT_TOKEN` and `SLACK_CHANNEL`) |
| ![Discord](https://img.shields.io/badge/Discord-5865F2?style=flat) | `DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...` |
| ![Telegram](https://img.shields.io/badge/Telegram-26A5E4?style=flat) | `TELEGRAM_BOT_TOKEN=...` and `TELEGRAM_CHAT_ID=...` |
| ![ntfy](https://img.shields.io/badge/ntfy-317F6F?style=flat) | `NTFY_URL=https://ntfy.sh/your-secret-topic` (optional `NTFY_TOKEN`) |

<details>
<summary>Backup, migration, and adding a UI language</summary>

User settings are stored in git-ignored files inside `config/`:

- `config/pocket.config` (required): port, login password, `POCKET_AGENT_SESSION_SECRET` (keeping this preserves signed-in browser sessions), `DEFAULT_CWD`, `UPLOAD_DIR`, and notification keys.
- `config/proxies.json` (optional): reverse proxy routes added in `/proxies`.
- `config/settings.json` (optional): Default Session Folder saved in Settings.
- `config/session-history.json` (optional): Recent Sessions list shown when opening `+`.
- `config/sessions.json` (runtime state): open terminal tabs restored automatically on server restart.

To migrate to another machine, copy `config/pocket.config` and the optional config files into the new `pocket-agent/config/` directory, run `./pocket setup` or `.\pocket.cmd setup` (keeping the existing config when prompted), and start the server.

To add a UI language, copy [`public/locales/en.json`](./public/locales/en.json) to `public/locales/<code>.json` (for example `ja.json`), set `"_meta": { "name": "日本語" }`, and reload.

</details>

## Architecture

<p align="center">
  <img src="./docs/architecture.png" width="820" alt="Pocket Agent Architecture" />
</p>

| Component | Role |
| --- | --- |
| `cloudflared` | Opens an outbound encrypted tunnel to Cloudflare Edge and issues a temporary `*.trycloudflare.com` HTTPS URL behind NAT, CGNAT, and firewalls without inbound ports |
| `pty/pty_helper.py` | Spawns local shells (`zsh`, `bash`, `pwsh`, `powershell`) using POSIX PTY on macOS/Linux and `pywinpty` ConPTY on Windows |
| `server.mjs` | Binds only to `127.0.0.1` and serves authenticated WebSockets, file preview/upload (`/api/file`, `/api/upload`), and localhost reverse proxies |
| `Daemon scripts` | `./pocket daemon` / `.\pocket.cmd daemon` write PIDs and logs to `.run/` and send optional startup notifications; manage with `reload`, `status`, and `stop` |

## Security

| Area | Implementation |
| --- | --- |
| Network binding | Listens on `127.0.0.1` only with no inbound ports opened on your public IP |
| Transport | HTTPS/WSS (TLS) from phone to Cloudflare Edge, encrypted outbound tunnel from Edge to your PC |
| Authentication | `timingSafeEqual` password check, HMAC-SHA256 `HttpOnly; SameSite=Strict; Secure` cookie, per-IP (5 failures / 5 min) and global (20 failures / 5 min) rate limits, WebSocket `Origin` check |
| File access | `realpathSync` confines `/api/file` to `$HOME`, `UPLOAD_DIR`, and temp directories (uploads stay in `UPLOAD_DIR`); inline HTML/SVG previews send `X-Content-Type-Options: nosniff` and `Content-Security-Policy` sandboxes |
| Reverse proxy | Strips the `pa_session` cookie before forwarding to local upstream servers; proxied pages still share the Pocket Agent browser origin, so expose trusted dev servers only |

Because the host opens no inbound ports and all traffic travels over HTTPS/WSS through an encrypted outbound tunnel, intermediate networks such as public Wi-Fi or ISPs cannot inspect passwords, terminal I/O, or transferred files, and automated port scanners cannot reach your machine.

> [!NOTE]
> Cloudflare Edge terminates TLS before relaying traffic into the tunnel, so this setup does not provide relay-free end-to-end encryption (E2EE). Use a strong password and keep `NOTIFY_SEND_PASSWORD=0` on shared channels; if you want a fixed domain or SSO/2FA, place a Cloudflare Named Tunnel with Cloudflare Access in front of `node server.mjs`.

## Troubleshooting

### Script permissions and direct execution

`pocket` and all files in `scripts/unix/` are committed with executable permissions (`100755`), so `git clone` and standard GitHub ZIP extraction run directly on macOS and Linux. If an archive tool strips execute bits (`Permission denied`), run `chmod +x pocket scripts/unix/*.sh` once, or run `bash pocket <command>`.

On Windows, `.\pocket.cmd` invokes PowerShell with `-NoProfile -ExecutionPolicy Bypass` automatically, so it works from both Command Prompt and PowerShell without `Set-ExecutionPolicy` or `Unblock-File`, even on extracted ZIP folders.

<details>
<summary>Run the underlying scripts in scripts/ directly</summary>

macOS / Linux / WSL2 (`scripts/unix/`):

```bash
bash scripts/unix/setup.sh
bash scripts/unix/start.sh
bash scripts/unix/start-daemon.sh
bash scripts/unix/reload.sh
bash scripts/unix/stop.sh
bash scripts/unix/status.sh        # or: bash scripts/unix/status.sh --qr
```

Windows (`scripts/windows/`):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\windows\setup.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-daemon.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\reload.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\status.ps1        # or: ... -Qr
```

</details>

### Quick Tunnel URL cannot be reached right after startup

Newly issued `*.trycloudflare.com` subdomains can take 10 to 20 seconds for DNS propagation. If your phone shows "server not found", wait briefly and toggle Wi-Fi or cellular (or airplane mode) to clear the phone's DNS cache, and confirm both server and tunnel are running with `./pocket status` or `.\pocket.cmd status`.

### Host sleep pauses active sessions

Pocket Agent does not override OS power settings. If the host enters sleep while you are away, the tunnel and active sessions pause until it wakes.

| Platform | Setting or command |
| --- | --- |
| macOS | System Settings > Battery or Energy > enable "Prevent automatic sleeping on power adapter when the display is off" (`sudo pmset -c sleep 0` on always-on hosts, or `caffeinate -i ./pocket start` / `caffeinate -s ./pocket start` per run) |
| Linux | Disable auto-suspend in Power Settings or wrap a run with `systemd-inhibit --what=idle ./pocket start` |
| Windows / WSL2 | Set Power and Sleep to Never when plugged in so Windows does not suspend the host or WSL2 VM |

## License

Released under the [MIT License](./LICENSE). Third-party libraries, fonts, and color preset attributions are listed in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
