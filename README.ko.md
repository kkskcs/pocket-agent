# Pocket Agent

공유기 포트포워딩, 도메인, VPN, 회원가입 없이 스마트폰이나 태블릿에서 집 PC 터미널, 로컬 AI 코딩 에이전트(Claude Code, Codex, Antigravity 등), 파일, 로컬 개발 서버에 접속하는 도구입니다.

![Platform: macOS, Linux, Windows](https://img.shields.io/badge/Platform-macOS%20%7C%20Linux%20%7C%20Windows-1E293B?style=flat)
![Network: Zero Port-Forwarding](https://img.shields.io/badge/Network-Zero%20Port--Forwarding-0F766E?style=flat)
![Tunnel: Cloudflare HTTPS](https://img.shields.io/badge/Tunnel-Cloudflare%20HTTPS-F38020?style=flat)
![App: Full-Screen PWA](https://img.shields.io/badge/App-Full--Screen%20PWA-4F46E5?style=flat)
[![License: MIT](https://img.shields.io/badge/License-MIT-334155?style=flat)](./LICENSE)

[English README](./README.md)

[빠른 시작](#빠른-시작) | [명령어](#명령어) | [주요 기능](#주요-기능) | [설정](#설정) | [동작 구조](#동작-구조) | [보안](#보안) | [문제 해결](#문제-해결)

<table align="center">
  <tr>
    <td align="center">
      <img src="./docs/screenshots/mobile-terminal.png" width="260" alt="Pocket Agent 모바일 터미널 화면" /><br />
      <sub>1. 모바일 터미널 및 특수키 패널<br />멀티 세션 탭, 완료 토스트, 2줄 특수키 바</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-settings.png" width="260" alt="Pocket Agent 테마 및 폰트 설정" /><br />
      <sub>2. 컬러 테마 및 폰트 설정<br />UI 연동 테마 37종과 주문형 폰트·폴백 선택</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="./docs/screenshots/mobile-preview.png" width="260" alt="Pocket Agent 인앱 파일 미리보기 화면" /><br />
      <sub>3. 인앱 파일 미리보기<br />터미널 경로를 탭해 코드·텍스트·미디어 확인 및 저장</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-proxy.png" width="260" alt="Pocket Agent 리버스 프록시 화면" /><br />
      <sub>4. 로컬 서버 리버스 프록시<br />인증된 세션 안에서 <code>localhost:3000</code> 열기</sub>
    </td>
  </tr>
</table>

## 빠른 시작

**macOS / Linux / WSL2**

```bash
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
./pocket setup
./pocket start
```

**Windows (CMD 또는 PowerShell)**

```powershell
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
.\pocket.cmd setup
.\pocket.cmd start
```

> [!TIP]
> `git`이 없다면 GitHub 우측 상단의 Code, Download ZIP으로 받아 압축을 푼 뒤 실행하세요. 압축 해제 후 `./pocket` 실행 권한이 빠진 경우 등은 [실행 권한 및 직접 실행](#실행-권한-및-직접-실행)을 확인하세요.

1. `./pocket setup`(Windows에서는 `.\pocket.cmd setup`)이 `python3`, `node`, `cloudflared`(Windows에서는 `pywinpty` 포함)를 확인해 없는 도구를 `sudo`나 관리자 권한 없이 `./.bin/`에 격리 설치하고, `npm install`과 `config/pocket.config` 생성을 마칩니다.
2. `./pocket start`(또는 `.\pocket.cmd start`)가 로컬 서버와 Cloudflare HTTPS 암호화 터널을 띄우고 터미널에 QR 코드와 비밀번호를 출력합니다.
3. 폰으로 QR 코드를 찍고 로그인합니다. 다음번부터는 `./pocket start` 또는 `.\pocket.cmd start`만 실행하면 됩니다.

## 명령어

| macOS / Linux / WSL2 | Windows (CMD / PowerShell) | 설명 |
| --- | --- | --- |
| `./pocket setup` | `.\pocket.cmd setup` | 최초 설치 및 초기 설정 (포트·비밀번호·알림 변경 시 재실행) |
| `./pocket start` | `.\pocket.cmd start` | 포그라운드 실행 및 QR 코드 출력 (`Ctrl+C`로 종료) |
| `./pocket daemon` | `.\pocket.cmd daemon` | 백그라운드(데몬) 실행 |
| `./pocket reload` | `.\pocket.cmd reload` | 실행 중인 Cloudflare 터널 URL은 유지한 채 `server.mjs`만 재시작 |
| `./pocket stop` | `.\pocket.cmd stop` | 백그라운드 서버 및 터널 종료 |
| `./pocket status` | `.\pocket.cmd status` | 서버·터널 상태 및 현재 접속 URL 확인 (`--qr` / `-Qr`로 QR 코드 재출력) |
| `./pocket help` | `.\pocket.cmd help` | 사용 가능한 명령어 및 옵션 안내 출력 |

Node.js가 이미 설치된 환경에서는 npm 스크립트(`npm run setup`, `npm run tunnel`, `npm run daemon`, `npm run reload`, `npm run stop`, `npm run status`)로도 같은 명령을 실행할 수 있습니다.

실행 권한 오류가 나면 [실행 권한 및 직접 실행](#실행-권한-및-직접-실행)을 확인하세요.

## 주요 기능

### 모바일 터미널

![2-Row Touch Keybar](https://img.shields.io/badge/2--Row%20Touch%20Keybar-2563EB?style=flat)
![Korean & CJK IME](https://img.shields.io/badge/Korean%20%26%20CJK%20IME-1D4ED8?style=flat)
![Multi-Session Tabs](https://img.shields.io/badge/Multi--Session%20Tabs-4F46E5?style=flat)
![37 UI-Synced Themes](https://img.shields.io/badge/37%20UI--Synced%20Themes-6366F1?style=flat)
![On-Demand Nerd & CJK Fonts](https://img.shields.io/badge/On--Demand%20Nerd%20%26%20CJK%20Fonts-0284C7?style=flat)
![Text Copy Viewer](https://img.shields.io/badge/Text%20Copy%20Viewer-0891B2?style=flat)
![Full-Screen PWA](https://img.shields.io/badge/Full--Screen%20PWA-3B82F6?style=flat)

- 2줄 특수키 바(`Esc`, `Ctrl`, `Alt`, 줄 삭제, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Tab`, 방향키, `Home/End`, `PgUp/PgDn`, 최하단 이동), 한글/CJK IME 입력창, 텍스트 선택·복사 뷰어(상단 메뉴 문서 아이콘으로 최근 출력을 열어 모바일 기본 선택·복사 사용)를 제공하며 PC 브라우저에서는 상단 메뉴에서 특수키 바를 숨길 수 있습니다.
- 멀티 세션 탭, 활성·미확인 출력 상태 점, 백그라운드 탭 완료 토스트 알림, 탭 복귀 시 증분 WebSocket 수신, 롱프레스 드래그 및 탭 목록 드롭다운 위/아래 순서 이동, 서버 재시작 시 열려 있던 탭 자동 복원(`config/sessions.json`)을 지원합니다.
- `+` 버튼에서 최근에 연 세션 목록(`config/session-history.json`)을 먼저 보여주고 한 번의 탭으로 다시 열 수 있으며, 설정 창에서 새 세션 기본 폴더(`config/settings.json`)를 지정할 수 있습니다.
- UI 톤과 연동되는 37가지 터미널 컬러 프리셋, 주문형 오픈소스 모노스페이스·Nerd Font·CJK·아랍어 폰트 및 폴백 폰트 선택을 지원합니다.
- iOS Safari나 Android Chrome에서 '홈 화면에 추가'를 누르면 주소창 없는 전체화면 PWA로 실행됩니다.

### 파일 미리보기 및 업로드

![Tap-to-Preview Paths](https://img.shields.io/badge/Tap--to--Preview%20Paths-059669?style=flat)
![Image & Media Player](https://img.shields.io/badge/Image%20%26%20Media%20Player-0D9488?style=flat)
![PDF & Sandboxed HTML](https://img.shields.io/badge/PDF%20%26%20Sandboxed%20HTML-10B981?style=flat)
![Drag & Drop Upload](https://img.shields.io/badge/Drag%20%26%20Drop%20Upload-047857?style=flat)
![iOS Share Sheet Export](https://img.shields.io/badge/iOS%20Share%20Sheet%20Export-0F766E?style=flat)

- 터미널에 출력된 파일 경로를 탭하면 이미지, 미디어, PDF, HTML, 코드, 로그를 인앱 뷰어로 확인하고 PWA를 벗어나지 않고 사진첩이나 파일로 저장할 수 있습니다.
- 하단 확대 오버레이에서 배율을 조절하거나(이미지는 `화면 맞춤`/`너비 맞춤`/`자유 배율` 드롭다운, 세로가 긴 이미지 자동 `너비 맞춤`, 핀치·`Ctrl/Cmd`+휠·더블클릭으로 최대 500% 확대; 텍스트는 글자 크기 조절 및 `줄바꿈` 토글; PDF/HTML은 배율 조절), 상단 `↗` 버튼으로 뒤로 버튼이 포함된 `/api/viewer` 새 창 뷰어로 열 수 있습니다.
- 클립 아이콘을 탭하거나 파일을 드래그 앤 드롭하면 `UPLOAD_DIR`에 저장되고, 셸 이스케이프된 경로가 현재 터미널 입력창에 자동 입력됩니다.

<details>
<summary>지원 경로 형식, 파일 형식별 동작, 사용 예시</summary>

#### 경로 형식

| 형태 | 예시 | 동작 방식 |
| --- | --- | --- |
| 절대경로 | `/Users/you/project/report.png`, `C:\Users\you\report.png` | 해당 경로 열기 (`$HOME`, `UPLOAD_DIR` 또는 임시 폴더 내부) |
| 홈 상대경로 | `~/Downloads/spec.pdf`, `~/notes/summary.md` | `$HOME` 기준으로 확장해 열기 |
| 현재 셸 `cwd` 상대경로 | `src/app.tsx`, `docs/보고서.md`, `./My\ Docs/chart.png` | 현재 셸의 실시간 `cwd` 기준, 없으면 세션 루트 폴백 (비영어 및 `\ ` 이스케이프 공백 지원) |
| 따옴표·백틱 감싼 경로 (공백 / 비영어) | `"/Users/you/My Docs/보고서 1.pdf"`, `` `./내 폴더/Makefile` ``, `"요약 최종.pdf"` | 따옴표/백틱을 벗겨 열기 지원 (`/` 또는 `\` 포함 경로는 폴더·무확장자 포함, 단일 파일명은 확장자 포함 시 인식) |
| 줄·컬럼 번호 포함 | `src/server.ts:42`, `src/app.js:128:15` | `:줄:컬럼`을 제거한 뒤 파일 열기 |
| `file://` URL | `file:///Users/you/project/index.html` | 로컬 파일 경로로 변환해 열기 |

#### 파일 형식별 동작

| 파일 종류 | 동작 |
| --- | --- |
| 이미지 (`png`, `jpg`, `webp`, `gif`, `svg`, ...) | 인앱 이미지 뷰어 (`화면 맞춤`/`너비 맞춤`/`자유 배율` 최대 500% 확대, `/api/viewer` 새 창 보기, iOS 공유 시트 사진첩 저장) |
| 영상 / 오디오 (`mp4`, `mov`, `webm`, `mp3`, `wav`, `m4a`, ...) | 인앱 미디어 플레이어 (HTTP `Range` 탐색 지원, 영상은 `/api/viewer` 새 창 보기 지원) |
| PDF / HTML (`pdf`, `html`, `htm`) | 인앱 뷰어 (배율 조절 및 `/api/viewer` 새 창 보기 지원, HTML은 샌드박스에서 실행) |
| 텍스트·코드·설정·로그 (`.ts`, `.py`, `.md`, `.config`, `.log`, 확장자 없는 `Makefile` 등) | 기본 UTF-8 텍스트로 열기 (최대 512 KB 미리보기, 글자 크기 조절, `줄바꿈` 토글, `/api/viewer` 새 창 보기 지원) |
| 바이너리 파일 (`.zip`, `.dmg`, `.sqlite`, 실행파일, 자동 감지된 바이너리) | 다운로드 화면 표시 |

#### 사용 예시

띄어쓰기나 한글이 포함된 경로는 에이전트에게 `"..."` 또는 백틱으로 감싸서 출력해 달라고 하면 경로 전체가 한 번에 링크로 잡힙니다.

```text
"벤치마크 돌리고 차트 이미지를 ./out/bench.png 에 저장한 뒤 경로를 출력해줘."
"요약본을 \"./out/월간 보고서.pdf\" 에 저장하고 따옴표로 감싼 경로를 출력해줘."
"/tmp/pocket-agent-uploads/IMG_4821.PNG 이 화면에서 헤더 겹치는 문제 고쳐줘"
"/tmp/pocket-agent-uploads/sales.csv 분석해서 차트를 ./out/sales.png 에 저장하고 경로 출력해줘"
```

</details>

### 로컬 서버 리버스 프록시

![Auth-Protected Proxy](https://img.shields.io/badge/Auth--Protected%20Proxy-D97706?style=flat)
![Strip Prefix](https://img.shields.io/badge/Strip%20Prefix-EA580C?style=flat)
![In-App Web Viewer](https://img.shields.io/badge/In--App%20Web%20Viewer-7C3AED?style=flat)

상단 Proxy 메뉴(`/proxies`)에서 `localhost:3000` 같은 로컬 서버를 기존 로그인 세션 아래 하위 경로로 연결할 수 있습니다(`config/proxies.json` 저장). 목록에서 인라인 수정, 위/아래 순서 변경, URL 바로 복사를 지원합니다. 내장 전체화면 뷰어(뒤로가기, URL 복사, 새로고침)로 PWA 안에서 바로 확인할 수 있으며, Strip Prefix가 기본으로 켜져 있어 `/app/users`를 `localhost:3000/users`로 전달합니다(`basePath: '/app'`을 쓰는 앱은 체크 해제).

| Subpath | 로컬 포트 | 용도 예시 |
| --- | --- | --- |
| `/app` | `3000` | Next.js / React / Vite 프론트엔드 |
| `/backend` | `8000` | FastAPI / Express / Swagger 문서 |
| `/storybook` | `6006` | Storybook 컴포넌트 미리보기 |
| `/db` | `5555` | Prisma Studio / 로컬 관리자 대시보드 |

## 설정

`./pocket setup` 또는 `.\pocket.cmd setup`을 다시 실행하거나 `config/pocket.config`를 직접 수정해 설정을 바꿀 수 있습니다([`config/pocket.config.example`](./config/pocket.config.example) 참고).

### `config/pocket.config` 항목

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `PORT` | `3789` | 로컬 서버 포트 (`127.0.0.1`) |
| `POCKET_AGENT_PASSWORD` | *(자동 생성)* | 접속 비밀번호 |
| `POCKET_AGENT_SESSION_SECRET` | *(자동 생성)* | 세션 쿠키 서명용 시크릿 |
| `DEFAULT_CWD` | `$HOME` | 새 세션 시작 시 기본 작업 폴더 |
| `UPLOAD_DIR` | `/tmp/pocket-agent-uploads` (Windows: `%TEMP%\pocket-agent-uploads`) | 업로드된 파일 저장 경로 |
| `NOTIFY_SEND_PASSWORD` | `0` | `1`로 설정 시 알림 메시지에 비밀번호도 함께 전송 |

### 시작 시 접속 URL 알림

`./pocket setup`·`.\pocket.cmd setup` 또는 `config/pocket.config`에 채널을 설정하면 데몬 시작 시 새 HTTPS URL을 메신저로 받을 수 있습니다.

| 채널 | 설정 변수 |
| --- | --- |
| ![Slack](https://img.shields.io/badge/Slack-4A154B?style=flat) | `SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...` (또는 `SLACK_BOT_TOKEN`, `SLACK_CHANNEL`) |
| ![Discord](https://img.shields.io/badge/Discord-5865F2?style=flat) | `DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...` |
| ![Telegram](https://img.shields.io/badge/Telegram-26A5E4?style=flat) | `TELEGRAM_BOT_TOKEN=...`, `TELEGRAM_CHAT_ID=...` |
| ![ntfy](https://img.shields.io/badge/ntfy-317F6F?style=flat) | `NTFY_URL=https://ntfy.sh/나만의토픽` (선택: `NTFY_TOKEN`) |

<details>
<summary>백업·이전 및 새 UI 언어 추가</summary>

사용자 설정은 `.gitignore`에 포함된 `config/` 안 파일에 저장됩니다.

- `config/pocket.config` (필수): 포트, 로그인 비밀번호, `POCKET_AGENT_SESSION_SECRET`(유지 시 기존 브라우저 로그인 상태 유지), `DEFAULT_CWD`, `UPLOAD_DIR`, 알림 키 저장
- `config/proxies.json` (선택): `/proxies`에서 등록한 리버스 프록시 목록
- `config/settings.json` (선택): 설정 창에서 지정한 새 세션 기본 폴더 저장
- `config/session-history.json` (선택): `+` 모달에 표시되는 최근 세션 목록 저장
- `config/sessions.json` (런타임 상태): 서버 재시작 시 자동 복원되는 열린 탭 목록 저장

새 PC로 옮길 때는 `config/pocket.config`와 필요한 설정 파일을 새 `pocket-agent/config/`에 복사한 뒤 `./pocket setup` 또는 `.\pocket.cmd setup`(재설정 질문에서 기존 파일 유지)을 실행하면 됩니다.

새 UI 언어를 추가하려면 [`public/locales/en.json`](./public/locales/en.json)을 `public/locales/<코드>.json`(예: `ja.json`)으로 복사하고 `"_meta": { "name": "日本語" }`와 문구를 번역한 뒤 새로고침하세요.

</details>

## 동작 구조

<p align="center">
  <img src="./docs/architecture.png" width="820" alt="Pocket Agent 동작 구조도" />
</p>

| 구성 요소 | 역할 |
| --- | --- |
| `cloudflared` | PC에서 Cloudflare Edge로 아웃바운드 암호화 터널을 열어 NAT, CGNAT, 방화벽 뒤에서도 인바운드 포트 없이 임시 `*.trycloudflare.com` HTTPS URL 발급 |
| `pty/pty_helper.py` | macOS/Linux에서는 POSIX PTY, Windows에서는 `pywinpty` ConPTY로 로컬 셸(`zsh`, `bash`, `pwsh`, `powershell`) 실행 |
| `server.mjs` | `127.0.0.1`에만 바인딩되어 인증된 터미널 WebSocket, 파일 미리보기·업로드(`/api/file`, `/api/upload`), 로컬 리버스 프록시 제공 |
| 데몬 스크립트 | `./pocket daemon` / `.\pocket.cmd daemon`이 `.run/`에 PID와 로그를 기록하고 알림 전송, `reload`·`status`·`stop`으로 관리 |

## 보안

| 항목 | 구현 내용 |
| --- | --- |
| 네트워크 바인딩 | `127.0.0.1`에만 열리며 공인 IP에 인바운드 포트를 열지 않음 |
| 전송 암호화 | 폰과 Cloudflare Edge 구간 HTTPS/WSS(TLS), Cloudflare Edge와 PC 구간 암호화 아웃바운드 터널 |
| 인증 및 세션 | `timingSafeEqual` 비밀번호 검증, HMAC-SHA256 `HttpOnly; SameSite=Strict; Secure` 쿠키, IP당(5분 5회)·전체(5분 20회) 실패 제한, WebSocket `Origin` 검증 |
| 파일 접근 제어 | `realpathSync`로 `$HOME`·`UPLOAD_DIR`·임시 폴더 외부 차단, 인라인 HTML/SVG에 `X-Content-Type-Options: nosniff` 및 `Content-Security-Policy` 샌드박스 적용 |
| 리버스 프록시 | 로컬 업스트림 전달 전 `pa_session` 쿠키 제거 (브라우저 Origin은 공유하므로 신뢰할 수 있는 로컬 서버만 등록) |

호스트에 인바운드 포트를 열지 않고 모든 트래픽이 HTTPS/WSS와 암호화 아웃바운드 터널로 오가므로, 공용 Wi-Fi나 통신사 같은 중간 네트워크에서 비밀번호, 터미널 입출력, 전송 파일을 볼 수 없고 인터넷 자동화 포트 스캔에도 직접 노출되지 않습니다.

> [!NOTE]
> Cloudflare Edge가 TLS를 중계하는 구조이므로 중계 없는 종단간 암호화(E2EE)는 제공하지 않습니다. 추측하기 어려운 비밀번호와 `NOTIFY_SEND_PASSWORD=0`을 유지하고, 고정 도메인이나 SSO/2FA가 필요하면 `node server.mjs` 앞에 Cloudflare Named Tunnel과 Cloudflare Access를 붙여 확장할 수 있습니다.

## 문제 해결

### 실행 권한 및 직접 실행

`pocket`과 `scripts/unix/` 안의 파일은 git에 실행 권한(`100755`)이 포함되어 있어 macOS와 Linux에서는 `git clone`과 일반적인 ZIP 해제 모두 별도 `chmod` 없이 실행됩니다. 압축 도구에 의해 권한이 빠져 `Permission denied`가 뜨면 `chmod +x pocket scripts/unix/*.sh`를 한 번 실행하거나 `bash pocket <명령>`으로 바로 실행할 수 있습니다.

Windows에서는 `.\pocket.cmd`가 내부적으로 `powershell.exe -NoProfile -ExecutionPolicy Bypass`로 실행하므로 `Set-ExecutionPolicy`나 `Unblock-File` 설정 없이 CMD·PowerShell 어느 쪽에서도 바로 동작합니다(ZIP 압축 해제 폴더 포함).

<details>
<summary>scripts/ 아래 개별 스크립트 직접 실행하기</summary>

macOS / Linux / WSL2 (`scripts/unix/`):

```bash
bash scripts/unix/setup.sh
bash scripts/unix/start.sh
bash scripts/unix/start-daemon.sh
bash scripts/unix/reload.sh
bash scripts/unix/stop.sh
bash scripts/unix/status.sh        # 또는: bash scripts/unix/status.sh --qr
```

Windows (`scripts/windows/`):

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\windows\setup.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\start-daemon.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\reload.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\stop.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\windows\status.ps1        # 또는: ... -Qr
```

</details>

### 시작 직후 접속 시 서버를 찾을 수 없을 때

새로 발급된 `*.trycloudflare.com` 서브도메인은 DNS 전파에 10~20초 정도 걸릴 수 있습니다. 폰에서 "서버를 찾을 수 없습니다"가 뜨면 잠시 기다린 뒤 Wi-Fi/셀룰러(또는 비행기 모드)를 전환해 폰 DNS 캐시를 갱신하고, `./pocket status` 또는 `.\pocket.cmd status`로 서버와 터널이 모두 `running`인지 확인하세요.

### PC 절전으로 세션이 멈출 때

Pocket Agent는 OS 전원 정책을 임의로 바꾸지 않습니다. PC가 유휴 절전에 들어가면 터널과 활성 세션도 함께 멈춥니다.

| 환경 | 설정 또는 실행 방법 |
| --- | --- |
| macOS | 시스템 설정 > 배터리 또는 에너지 > "전원 어댑터 사용 시 디스플레이가 꺼져 있을 때 자동으로 잠자기 방지" 켜기 (상시 서버는 `sudo pmset -c sleep 0`, 일회성 실행은 `caffeinate -i ./pocket start` 또는 `caffeinate -s ./pocket start`) |
| Linux | 전원 설정에서 자동 절전 끄기 또는 `systemd-inhibit --what=idle ./pocket start`로 실행 |
| Windows / WSL2 | 전원 및 절전 설정에서 전원 연결 시 절전 모드를 '안 함'으로 설정 |

## 라이선스

[MIT License](./LICENSE)로 배포됩니다. 서드파티 라이브러리, 폰트, 컬러 프리셋 출처는 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)에 정리되어 있습니다.
