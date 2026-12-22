# Pocket Agent

Access your local terminal, CLI coding agents (Claude Code, Codex, Antigravity, etc.), files, and localhost dev servers from a phone or tablet without router port-forwarding, a domain, a VPN, or an account.

[한국어 문서 (Korean)](./README.ko.md)

<table align="center">
  <tr>
    <td align="center">
      <img src="./docs/screenshots/mobile-terminal.png" width="240" alt="Pocket Agent Mobile Terminal" /><br />
      <sub>1. Mobile terminal and key bar<br />Multi-session tabs, activity dots, 2-row key bar</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-preview.png" width="240" alt="Pocket Agent In-App File Preview" /><br />
      <sub>2. In-app file preview<br />Tap a path to view code, text, or media and save</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-proxy.png" width="240" alt="Pocket Agent Reverse Proxy" /><br />
      <sub>3. Localhost reverse proxy<br />Open <code>localhost:3000</code> inside the authenticated session</sub>
    </td>
  </tr>
</table>

## Quick start

macOS / Linux / WSL2:

```bash
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
./setup.sh
./start.sh
```

Windows (PowerShell):

```powershell
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
.\setup.ps1
.\start.ps1
```

If `git` is not installed, download the repository ZIP from GitHub (Code, then Download ZIP) and extract it. If script execution is blocked on your system (especially on Windows after extracting a ZIP), see [Script permissions and direct execution](#script-permissions-and-direct-execution) below.

1. `./setup.sh` (or `.\setup.ps1` on Windows) checks for `python3`, `node`, and `cloudflared` (plus `pywinpty` on Windows). If any are missing, it offers an isolated local install inside `./.bin/` with no `sudo` or admin required. It then runs `npm install` and writes `config/pocket.config`. Press Enter at the prompts to use defaults and a generated password, or configure a notification channel.
2. `./start.sh` (or `.\start.ps1`) starts the server and an encrypted Cloudflare HTTPS tunnel, then prints a QR code and the password in your terminal.
3. Scan the QR code on your phone and sign in. On later runs, start directly with `./start.sh` or `.\start.ps1`.

## Commands

| macOS / Linux / WSL2 | Windows (PowerShell) | Description |
| --- | --- | --- |
| `./setup.sh` | `.\setup.ps1` | Initial setup, or re-run to change port, password, or notifications |
| `./start.sh` | `.\start.ps1` | Start server and tunnel in the foreground and print a QR code (`Ctrl+C` to stop) |
| `./start-daemon.sh` | `.\start-daemon.ps1` | Start server and tunnel in the background (`--daemon` / `-Daemon`) |
| `./reload.sh` | `.\reload.ps1` | Restart `server.mjs` while keeping the running Cloudflare tunnel URL |
| `./stop.sh` | `.\stop.ps1` | Stop the background server and tunnel |
| `./status.sh` | `.\status.ps1` | Show server/tunnel status and current URL (pass `--qr` / `-Qr` to reprint the QR code) |

### Script permissions and direct execution

#### macOS / Linux / WSL2

All `.sh` files are committed with executable permissions (`100755`), so `git clone` and standard GitHub ZIP extraction do not require `chmod`. If an archive tool strips execute permissions (`Permission denied`), either restore them once:

```bash
chmod +x *.sh
```

Or run any script directly with `bash`:

```bash
bash setup.sh
bash start.sh
bash start-daemon.sh
bash reload.sh
bash stop.sh
bash status.sh        # or: bash status.sh --qr
```

#### Windows (PowerShell)

Windows PowerShell blocks `.ps1` scripts by default, and browser-downloaded ZIP files add an internet block attribute. To allow `.\*.ps1` scripts once for your user account (no admin required):

```powershell
Unblock-File *.ps1
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Or run any script directly without changing system execution policy:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1
powershell -ExecutionPolicy Bypass -File .\start.ps1
powershell -ExecutionPolicy Bypass -File .\start-daemon.ps1
powershell -ExecutionPolicy Bypass -File .\reload.ps1
powershell -ExecutionPolicy Bypass -File .\stop.ps1
powershell -ExecutionPolicy Bypass -File .\status.ps1        # or: ... -File .\status.ps1 -Qr
```

## How it works

<p align="center">
  <img src="./docs/architecture.png" width="820" alt="Pocket Agent Architecture" />
</p>

1. Outbound Cloudflare tunnel: `cloudflared` opens an outbound encrypted tunnel to Cloudflare Edge and returns a temporary `*.trycloudflare.com` HTTPS URL. Because traffic originates from inside your network, it works behind home routers, NAT, CGNAT, and firewalls without opening inbound ports.
2. Local PTY over WebSockets: `server.mjs` spawns your local shell (`zsh`, `bash`, `pwsh`, `powershell`, Claude Code, Codex) through `pty/pty_helper.py` and streams I/O over `WSS` to your phone browser or PWA. You do not need `sshd`, SSH keys, or a separate SSH client.
3. Localhost-only gateway (`127.0.0.1`): `server.mjs` binds to `127.0.0.1` and never listens on `0.0.0.0`. Signing in with the password from `config/pocket.config` sets an HMAC-SHA256 `HttpOnly` cookie that covers terminal WebSockets, file preview and upload (`/api/file`, `/api/upload`, restricted to `$HOME` and `UPLOAD_DIR`), and localhost reverse proxies (`/<subpath>` to ports like `localhost:3000` or `:8000`, HTTP and WebSocket).
4. Background daemon: `./start-daemon.sh` runs `server.mjs` and `cloudflared` in the background, writes PIDs and logs to `.run/`, and can send the new HTTPS URL to a configured messenger. Manage it with `./reload.sh`, `./status.sh`, and `./stop.sh`.

## Mobile terminal

Unlike basic web terminals (`ttyd`, `Wetty`) that forward a desktop terminal as-is, Pocket Agent includes touch controls for phones and tablets:

- A toggleable 2-row key bar (`Esc`, `Tab`, `Clear`, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Enter`, arrow keys, `Home/End`, `PgUp/PgDn`), a dedicated Korean/CJK input bar, and a plain-text selection/copy view. On desktop browsers, you can hide the key bar from the top menu.
- Per-session activity dots that distinguish tabs with active output from idle ones, plus incremental WebSocket replay when switching back to a tab.

### Installing as a PWA

Open the tunnel URL in Safari (iOS) or Chrome (Android) and use Share or Menu, then Add to Home Screen, to run it full screen without browser chrome.

## Local file preview and transfer

### Viewing files on your phone

File paths printed by your shell or coding agent become tappable links in the terminal, so you can open and save outputs without `scp`, AirDrop, or cloud storage.

#### Supported path formats

| Format | Examples | How it resolves |
| --- | --- | --- |
| Absolute path | `/Users/you/project/report.png`, `/tmp/pocket-agent-uploads/IMG_1234.png` | Direct path inside `$HOME` or `UPLOAD_DIR` |
| Home-relative | `~/Downloads/spec.pdf`, `~/notes/summary.md` | Expanded from `$HOME` |
| Live shell `cwd` relative | `src/app.tsx`, `config/pocket.config.example`, `README.ko.md`, `.gitignore`, `.run/server.log` | Resolved against the shell's current `cwd` (works after `cd` and `ls`, falling back to session root) |
| Line / column suffix | `src/server.ts:42`, `src/app.js:128:15` | Strips `:line:col` before opening |
| `file://` URL | `file:///Users/you/project/index.html` | Converts to a local file path |

#### File types

| File type | Behavior |
| --- | --- |
| Images (`png`, `jpg`, `webp`, `gif`, `svg`, ...) | In-app viewer with Save and iOS Share Sheet export to Photos |
| Video / Audio (`mp4`, `mov`, `webm`, `mp3`, `wav`, `m4a`, ...) | In-app media player with HTTP `Range` seeking |
| PDF / HTML (`pdf`, `html`, `htm`) | In-app viewer (HTML renders inside a sandbox) |
| Text, code, config, logs (`.ts`, `.py`, `.md`, `.config`, `.example`, `.log`, extensionless `Makefile`, ...) | Opens as UTF-8 text by default (up to 512 KB preview) |
| Binary files (`.zip`, `.dmg`, `.sqlite`, executables, auto-detected binaries) | Direct download screen |

#### Example workflow

Ask Claude Code, Codex, or Antigravity to write output to a file and print its path:

```text
"Run the benchmark, save a PNG chart to ./out/bench.png, and print the file path."
"Write a PR review summary to ~/review.md and print the path."
```

Tap the path in the terminal to inspect the chart or markdown in the viewer, then tap Save to export it through the iOS Share Sheet without leaving the PWA.

### Uploading files from your phone

Tap the paperclip button (or drag and drop) to upload photos, screenshots, PDFs, or CSVs. Pocket Agent saves the file under `UPLOAD_DIR` (`/tmp/pocket-agent-uploads`) and inserts the shell-escaped path into the active terminal prompt so you can add an instruction right after it:

- UI bug screenshot:
  ```text
  Fix the overlapping header in /tmp/pocket-agent-uploads/IMG_4821.PNG
  ```
- Spec or mockup:
  ```text
  Read /tmp/pocket-agent-uploads/api-spec.pdf and generate the TypeScript client
  ```
- Round-trip upload and preview (tap `./out/sales.png` in the reply to view and save the chart):
  ```text
  Analyze /tmp/pocket-agent-uploads/sales.csv, save a chart to ./out/sales.png, and print the path
  ```

## Localhost reverse proxy

To preview a local web app or API (such as `localhost:3000`) from your phone without `ngrok`, port-forwarding, or a second tunnel, expose it as a subpath under your existing login session. Saved routes are stored in `config/proxies.json`.

### Using with a mobile dev loop

1. Tell your agent in the terminal to start the dev server on port 3000.
2. Open Proxy in the top bar (`/proxies`), enter `/app` for Subpath and `3000` for Localhost Port, and tap Add.
3. Tap Open to view the app in the built-in full-screen frame (with Back, Copy URL, and Reload controls that stay inside the iOS PWA instead of jumping to Safari).
4. If you spot a bug, take a screenshot, tap Back, upload the screenshot with the paperclip button in the terminal, ask the agent to fix it, and reopen `/app` to check the result.

### Example proxy routes

| Subpath | Local port | Example |
| --- | --- | --- |
| `/app` | `3000` | Next.js / React / Vite frontend |
| `/api` | `8000` | FastAPI / Express / Swagger docs |
| `/storybook` | `6006` | Component library preview |
| `/db` | `5555` | Prisma Studio / local admin dashboard |

Strip Prefix is enabled by default and forwards `/app/users` to `localhost:3000/users` (for apps served at `/`). Uncheck it if your app already uses `basePath: '/app'` so `/app/users` goes to `localhost:3000/app/users`.

## Configuration

The defaults work without manual edits. To change settings later, re-run `./setup.sh` or edit `config/pocket.config` in any text editor (see [`config/pocket.config.example`](./config/pocket.config.example)).

### Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3789` | Local server port (`127.0.0.1`) |
| `POCKET_AGENT_PASSWORD` | *(random)* | Login password |
| `POCKET_AGENT_SESSION_SECRET` | *(random)* | HMAC secret for session cookies |
| `DEFAULT_CWD` | `$HOME` | Default starting folder for new terminal sessions |
| `UPLOAD_DIR` | `/tmp/pocket-agent-uploads` | Folder where uploaded files are saved |
| `NOTIFY_SEND_PASSWORD` | `0` | Set to `1` to include the password in startup notifications |

### Backup and migration

Local state lives in two git-ignored files inside `config/`:

- `config/pocket.config` (required): stores `PORT`, `POCKET_AGENT_PASSWORD`, `POCKET_AGENT_SESSION_SECRET` (preserving this keeps existing browser sessions signed in), `DEFAULT_CWD`, `UPLOAD_DIR`, and notification credentials.
- `config/proxies.json` (optional): stores reverse proxy routes added in `/proxies`.

To move to another directory or machine, copy `config/pocket.config` (and `config/proxies.json` if present) into the new `pocket-agent/config/` directory, run `./setup.sh` (keeping the existing config when prompted), and run `./start.sh`.

### Startup URL notifications

When running `./start-daemon.sh` headless, configure any of these channels via `./setup.sh` or `config/pocket.config` to receive the new HTTPS URL on startup:

- Slack: `SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...` (or `SLACK_BOT_TOKEN` and `SLACK_CHANNEL`)
- Discord: `DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...`
- Telegram: `TELEGRAM_BOT_TOKEN=...` and `TELEGRAM_CHAT_ID=...`
- ntfy: `NTFY_URL=https://ntfy.sh/your-secret-topic` (optional `NTFY_TOKEN`)

### Keeping the host awake

Pocket Agent does not override OS power settings. If your machine enters idle sleep while you are away, the tunnel and active terminal sessions pause until the machine wakes up.

- macOS: In System Settings, go to Battery or Energy and enable "Prevent automatic sleeping on power adapter when the display is off" (or run `sudo pmset -c sleep 0` on an always-on host like a Mac mini). For a one-off foreground run without changing system settings, use `caffeinate -i ./start.sh` (or `caffeinate -s ./start.sh` on AC power).
- Linux: Headless servers usually have sleep disabled. On desktop Linux, disable auto-suspend in Power Settings or wrap a run with `systemd-inhibit --what=idle ./start.sh`.
- Windows (WSL2): Set Power and Sleep to Never when plugged in so Windows does not suspend the WSL2 VM.

### Adding a language

UI strings live in [`public/locales/`](./public/locales/) (`en.json`, `ko.json`). Copy `en.json` to `public/locales/<code>.json` (for example `ja.json`), set `"_meta": { "name": "日本語" }`, and reload. The new language appears under Settings, then Language.

## Security

- The server binds only to `127.0.0.1` with no inbound ports opened on your home IP. Combined with temporary random Quick Tunnel URLs, the host is not directly exposed to automated internet port scans the way a public DDNS + SSH port is.
- Traffic between your phone and Cloudflare Edge uses HTTPS/WSS (TLS), and Cloudflare Edge to your PC uses an encrypted outbound tunnel, so intermediate networks such as cafe Wi-Fi or ISPs cannot read passwords, terminal I/O, or files. Because Cloudflare terminates TLS before relaying into the tunnel, use Tailscale or WireGuard with SSH if you require end-to-end encryption without a relay.
- Password checks use `timingSafeEqual`, sessions use HMAC-SHA256 `HttpOnly; SameSite=Strict; Secure` cookies, logins are rate-limited both per IP (5 failures per 5 minutes) and globally (20 failures per 5 minutes), and WebSocket upgrades check `Origin`.
- File previews and uploads verify paths with `realpathSync` to stay inside `$HOME` and `UPLOAD_DIR`, and inline HTML/SVG previews send `X-Content-Type-Options: nosniff` and `Content-Security-Policy` sandboxing headers.
- Reverse proxy requests strip the `pa_session` cookie before forwarding to local upstream servers. Because proxied pages still share the same browser origin as Pocket Agent, only expose local dev servers you trust.
- Use a strong password and keep `NOTIFY_SEND_PASSWORD=0` on shared channels. If you need a fixed custom domain or SSO/2FA, run `node server.mjs` behind a Cloudflare Named Tunnel with Cloudflare Access.

Requires macOS, Linux/WSL2, or Windows. `./setup.sh` and `.\setup.ps1` install missing dependencies locally into `./.bin/` when needed.

## License

[MIT](./LICENSE)

Third-party library and terminal color preset attributions are listed in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
