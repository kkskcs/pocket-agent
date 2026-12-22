# Pocket Agent

공유기 포트포워딩, 도메인, VPN, 회원가입 없이 스마트폰이나 태블릿에서 집 PC 터미널, 로컬 AI 코딩 에이전트(Claude Code, Codex, Antigravity 등), 파일, 로컬 개발 서버에 접속하는 도구입니다.

[English README](./README.md)

<table align="center">
  <tr>
    <td align="center">
      <img src="./docs/screenshots/mobile-terminal.png" width="240" alt="Pocket Agent 모바일 터미널 화면" /><br />
      <sub>1. 모바일 터미널 및 특수키 패널<br />멀티 세션 탭, 출력 상태 점, 2줄 특수키 바</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-preview.png" width="240" alt="Pocket Agent 인앱 파일 미리보기 화면" /><br />
      <sub>2. 인앱 파일 미리보기<br />터미널 경로를 탭해 코드·텍스트·미디어 확인 및 저장</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-proxy.png" width="240" alt="Pocket Agent 리버스 프록시 화면" /><br />
      <sub>3. 로컬 서버 리버스 프록시<br />인증된 세션 안에서 <code>localhost:3000</code> 열기</sub>
    </td>
  </tr>
</table>

## 빠른 시작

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

`git`이 없다면 GitHub 우측 상단의 Code, Download ZIP으로 받아 압축을 푼 뒤 해당 폴더에서 실행하면 됩니다. 스크립트 실행이 막히는 경우(특히 Windows에서 ZIP 압축을 푼 직후)는 아래 [실행 권한 설정 및 우회 실행](#실행-권한-설정-및-우회-실행)을 참고하세요.

1. `./setup.sh`(Windows에서는 `.\setup.ps1`)가 `python3`, `node`, `cloudflared`(Windows에서는 `pywinpty` 포함)를 확인하고, 미설치 도구가 있으면 `sudo`나 관리자 권한 없이 `./.bin/`에 격리 설치를 제안합니다. 이후 `npm install`과 `config/pocket.config` 생성을 진행합니다. 질문에서 Enter만 누르면 랜덤 비밀번호와 기본값으로 설정되며, 필요하면 알림 채널도 고를 수 있습니다.
2. `./start.sh`(또는 `.\start.ps1`)가 서버와 Cloudflare HTTPS 암호화 터널을 띄우고 터미널에 QR 코드와 비밀번호를 출력합니다.
3. 폰 카메라로 QR 코드를 찍고 로그인합니다. 다음번부터는 `./start.sh` 또는 `.\start.ps1`만 실행하면 됩니다.

## 명령어

| macOS / Linux / WSL2 | Windows (PowerShell) | 설명 |
| --- | --- | --- |
| `./setup.sh` | `.\setup.ps1` | 최초 설치 및 초기 설정 (포트·비밀번호·메신저 알림 변경 시 재실행) |
| `./start.sh` | `.\start.ps1` | 포그라운드 실행 및 QR 코드 출력 (`Ctrl+C`로 종료) |
| `./start-daemon.sh` | `.\start-daemon.ps1` | 백그라운드(데몬) 실행 (`--daemon` / `-Daemon`과 동일) |
| `./reload.sh` | `.\reload.ps1` | 실행 중인 Cloudflare 터널 URL은 유지한 채 `server.mjs`만 재시작 |
| `./stop.sh` | `.\stop.ps1` | 백그라운드 서버 및 터널 종료 |
| `./status.sh` | `.\status.ps1` | 서버·터널 상태 및 현재 접속 URL 확인 (`--qr` / `-Qr`로 QR 코드 재출력) |

### 실행 권한 설정 및 우회 실행

#### macOS / Linux / WSL2

모든 `.sh` 파일은 git에 실행 권한(`100755`)이 포함되어 있어 `git clone`이나 일반적인 GitHub ZIP 압축 해제 시 별도 `chmod` 없이 바로 실행됩니다. 만약 압축 해제 도구에 의해 실행 권한이 빠져 `Permission denied`가 뜨면 한 번만 권한을 주거나:

```bash
chmod +x *.sh
```

권한 변경 없이 `bash`로 직접 실행할 수 있습니다.

```bash
bash setup.sh
bash start.sh
bash start-daemon.sh
bash reload.sh
bash stop.sh
bash status.sh        # 또는: bash status.sh --qr
```

#### Windows (PowerShell)

Windows PowerShell은 기본 보안 정책(`ExecutionPolicy`)으로 `.ps1` 실행이 막혀 있으며, 브라우저로 받은 ZIP 파일은 인터넷 다운로드 차단 표시가 추가로 붙습니다. 관리자 권한 없이 현재 사용자 계정에 한 번만 허용해 `.\*.ps1`을 바로 실행하려면 아래 두 줄을 실행하세요.

```powershell
Unblock-File *.ps1
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

시스템 실행 정책을 건드리지 않고 매번 직접 우회 실행하려면 아래처럼 실행하면 됩니다.

```powershell
powershell -ExecutionPolicy Bypass -File .\setup.ps1
powershell -ExecutionPolicy Bypass -File .\start.ps1
powershell -ExecutionPolicy Bypass -File .\start-daemon.ps1
powershell -ExecutionPolicy Bypass -File .\reload.ps1
powershell -ExecutionPolicy Bypass -File .\stop.ps1
powershell -ExecutionPolicy Bypass -File .\status.ps1        # 또는: ... -File .\status.ps1 -Qr
```

## 동작 원리

<p align="center">
  <img src="./docs/architecture.png" width="820" alt="Pocket Agent 동작 구조도" />
</p>

1. 아웃바운드 Cloudflare 터널: `cloudflared`가 PC에서 Cloudflare Edge로 나가는 암호화 터널을 열어 임시 `*.trycloudflare.com` HTTPS 주소를 발급받습니다. 내부에서 밖으로 연결하므로 공유기 포트포워딩이나 NAT, CGNAT, 방화벽 설정 없이 동작합니다.
2. WebSocket 기반 로컬 PTY: `server.mjs`가 `pty/pty_helper.py`로 실제 로컬 셸(`zsh`, `bash`, `pwsh`, `powershell`, Claude Code, Codex)의 PTY를 띄우고 입출력을 `WSS`로 폰 브라우저나 PWA에 스트리밍합니다. `sshd`, SSH 키, 별도 모바일 SSH 앱이 필요 없습니다.
3. 로컬 전용 단일 게이트웨이 (`127.0.0.1`): `server.mjs`는 `0.0.0.0`이 아닌 `127.0.0.1`에만 바인딩됩니다. `config/pocket.config` 비밀번호로 로그인하면 HMAC-SHA256 서명 `HttpOnly` 쿠키가 발급되며, 멀티 탭 터미널 WebSocket, 로컬 파일 미리보기 및 업로드(`/api/file`, `/api/upload`, `$HOME`과 `UPLOAD_DIR` 내부로 제한), 로컬 서버 리버스 프록시(`/<subpath>`에서 `localhost:3000`, `:8000` 등으로 HTTP 및 WebSocket 전달)가 모두 이 세션 안에서 보호됩니다.
4. 백그라운드 데몬: `./start-daemon.sh`는 `server.mjs`와 `cloudflared`를 백그라운드로 실행하고 PID와 로그를 `.run/`에 저장합니다. 알림 채널을 설정해 두면 시작할 때마다 새 HTTPS URL을 메신저로 받을 수 있고, `./reload.sh`, `./status.sh`, `./stop.sh`로 관리합니다.

## 모바일 터미널

로컬 포트에 PC용 터미널만 그대로 띄우는 기존 웹 터미널(`ttyd`, `Wetty` 등)과 달리, 모바일 브라우저 조작에 필요한 기능을 포함합니다.

- 켜고 끌 수 있는 2줄 특수키 바(`Esc`, `Tab`, `Clear`, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Enter`, 방향키, `Home/End`, `PgUp/PgDn`), 한글/CJK IME 입력창, 터미널 텍스트 선택·복사 뷰어를 제공합니다. PC 브라우저에서는 상단 메뉴에서 특수키 바를 숨길 수 있습니다.
- 백그라운드 탭이 출력 중인지 유휴 상태인지 세션 점 색상으로 구분하며, 탭을 전환했다 돌아오면 놓친 출력만 증분 수신합니다.

### 홈 화면에 앱(PWA)으로 추가

아이폰 Safari나 안드로이드 Chrome에서 접속한 뒤 공유 또는 메뉴에서 '홈 화면에 추가'를 선택하면 주소창 없는 전체화면 앱처럼 사용할 수 있습니다.

## 로컬 파일 미리보기 및 전송

### 폰에서 PC 파일 보기

터미널이나 코딩 에이전트가 파일 경로를 출력하면 탭할 수 있는 링크로 바뀝니다. `scp`, AirDrop, 클라우드 드라이브 없이 폰에서 바로 확인하고 저장할 수 있습니다.

#### 지원 경로 형식

| 형태 | 예시 | 동작 방식 |
| --- | --- | --- |
| 절대경로 | `/Users/you/project/report.png`, `/tmp/pocket-agent-uploads/IMG_1234.png` | 해당 경로 열기 (`$HOME` 또는 `UPLOAD_DIR` 내부) |
| 홈 상대경로 | `~/Downloads/spec.pdf`, `~/notes/summary.md` | `$HOME` 기준으로 확장해 열기 |
| 현재 셸 `cwd` 상대경로 | `src/app.tsx`, `config/pocket.config.example`, `README.ko.md`, `.gitignore`, `.run/server.log` | 현재 셸의 실시간 `cwd` 기준 (`cd` 후 `ls` 결과 클릭 가능, 없으면 세션 루트 폴백) |
| 줄·컬럼 번호 포함 | `src/server.ts:42`, `src/app.js:128:15` | `:줄:컬럼`을 제거한 뒤 파일 열기 |
| `file://` URL | `file:///Users/you/project/index.html` | 로컬 파일 경로로 변환해 열기 |

#### 파일 형식별 동작

| 파일 종류 | 동작 |
| --- | --- |
| 이미지 (`png`, `jpg`, `webp`, `gif`, `svg`, ...) | 인앱 이미지 뷰어, 저장 및 iOS 공유 시트로 사진첩 저장 |
| 영상 / 오디오 (`mp4`, `mov`, `webm`, `mp3`, `wav`, `m4a`, ...) | 인앱 미디어 플레이어 (HTTP `Range` 탐색 지원) |
| PDF / HTML (`pdf`, `html`, `htm`) | 인앱 뷰어 (HTML은 샌드박스에서 실행) |
| 텍스트·코드·설정·로그 (`.ts`, `.py`, `.md`, `.config`, `.example`, `.log`, 확장자 없는 `Makefile` 등) | 기본 UTF-8 텍스트로 열기 (최대 512 KB 미리보기) |
| 바이너리 파일 (`.zip`, `.dmg`, `.sqlite`, 실행파일, 자동 감지된 바이너리) | 다운로드 화면 표시 |

#### 사용 예시

Claude Code, Codex, Antigravity 등에 결과물을 파일로 저장하고 경로를 출력하도록 요청합니다.

```text
"벤치마크 돌리고 차트 이미지를 ./out/bench.png 에 저장한 뒤 경로를 출력해줘."
"PR 리뷰 요약을 ~/review.md 에 저장하고 파일 경로를 알려줘."
```

터미널에 출력된 경로를 탭하면 인앱 뷰어로 열리고, 저장 버튼을 눌러 PWA를 벗어나지 않고 iOS 공유 시트로 사진첩이나 메모 앱에 보낼 수 있습니다.

### 폰에서 PC로 파일 올리기

입력창의 클립 아이콘을 탭하거나 파일을 드래그 앤 드롭해 사진, 스크린샷, PDF, CSV를 올리면 PC의 `UPLOAD_DIR`(`/tmp/pocket-agent-uploads`)에 저장되고 셸 이스케이프된 경로가 현재 터미널 입력창에 자동으로 입력됩니다. 뒤에 지시사항을 이어서 쓰고 Enter를 누르면 됩니다.

- UI 버그 스크린샷 전달:
  ```text
  /tmp/pocket-agent-uploads/IMG_4821.PNG 이 화면에서 헤더 겹치는 문제 고쳐줘
  ```
- 문서나 디자인 시안 전달:
  ```text
  /tmp/pocket-agent-uploads/api-spec.pdf 읽고 TypeScript 클라이언트 코드 생성해줘
  ```
- 업로드 후 결과 차트까지 폰에서 확인(응답에 출력된 `./out/sales.png`를 탭해 미리보기 및 저장):
  ```text
  /tmp/pocket-agent-uploads/sales.csv 분석해서 차트를 ./out/sales.png 에 저장하고 경로 출력해줘
  ```

## 로컬 서버 리버스 프록시

`localhost:3000` 같은 로컬 웹·API 서버를 외부에서 확인할 때 `ngrok`이나 공유기 포트포워딩을 따로 띄우지 않고 기존 로그인 세션 아래의 하위 경로로 연결할 수 있습니다. 등록한 규칙은 `config/proxies.json`에 저장됩니다.

### 모바일에서 개발 서버 확인하기

1. 터미널에서 에이전트에게 3000번 포트로 개발 서버를 띄우도록 요청합니다.
2. 상단 Proxy 메뉴(`/proxies`)에서 Subpath에 `/app`, Localhost Port에 `3000`을 입력하고 Add를 누릅니다.
3. Open을 누르면 내장 전체화면 뷰어(뒤로가기, URL 복사, 새로고침)로 열리며, iOS PWA에서도 외부 Safari로 나가지 않고 앱 안에서 동작합니다.
4. UI 문제를 발견하면 스크린샷을 찍고 뒤로가기를 누른 뒤, 터미널에서 클립 아이콘으로 업로드해 수정을 요청하고 다시 `/app`을 열어 확인합니다.

### 프록시 설정 예시

| Subpath | 로컬 포트 | 용도 예시 |
| --- | --- | --- |
| `/app` | `3000` | Next.js / React / Vite 프론트엔드 |
| `/api` | `8000` | FastAPI / Express / Swagger 문서 |
| `/storybook` | `6006` | Storybook 컴포넌트 미리보기 |
| `/db` | `5555` | Prisma Studio / 로컬 관리자 대시보드 |

Strip Prefix는 기본으로 켜져 있으며 `/app/users` 요청을 `localhost:3000/users`로 전달합니다(앱이 `/` 루트 기준일 때 사용). 앱 자체에 `basePath: '/app'` 설정이 있다면 체크를 해제해 `/app/users`가 `localhost:3000/app/users`로 전달되게 합니다.

## 설정

기본값 그대로 사용할 수 있고, 비밀번호·포트·알림을 바꾸고 싶을 때 `./setup.sh`를 다시 실행하거나 텍스트 편집기로 `config/pocket.config`를 수정하면 됩니다([`config/pocket.config.example`](./config/pocket.config.example) 참고).

### `config/pocket.config` 항목

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `PORT` | `3789` | 로컬 서버 포트 (`127.0.0.1`) |
| `POCKET_AGENT_PASSWORD` | *(자동 생성)* | 접속 비밀번호 |
| `POCKET_AGENT_SESSION_SECRET` | *(자동 생성)* | 세션 쿠키 서명용 시크릿 |
| `DEFAULT_CWD` | `$HOME` | 새 세션 시작 시 기본 작업 폴더 |
| `UPLOAD_DIR` | `/tmp/pocket-agent-uploads` | 업로드된 파일 저장 경로 |
| `NOTIFY_SEND_PASSWORD` | `0` | `1`로 설정 시 알림 메시지에 비밀번호도 함께 전송 |

### 백업 및 이전

사용자 설정은 프로젝트 루트의 `config/` 폴더 안 두 파일에만 저장되며, 둘 다 `.gitignore`에 포함되어 있습니다.

- `config/pocket.config` (필수): 포트, 로그인 비밀번호, 세션 서명키(유지 시 기존 브라우저 로그인 상태가 그대로 유지됨), 기본 폴더, 업로드 경로, 알림 웹훅/토큰을 저장합니다.
- `config/proxies.json` (선택): `/proxies`에서 등록한 리버스 프록시 규칙 목록입니다.

다른 폴더나 새 PC로 옮길 때는 새 `pocket-agent/config/` 폴더에 `config/pocket.config`(프록시를 썼다면 `config/proxies.json`도 함께)를 복사한 뒤 `./setup.sh`(재설정 질문에서 Enter로 기존 파일 유지)와 `./start.sh`를 실행하면 됩니다.

### 시작 시 접속 URL 알림

`./start-daemon.sh`를 모니터 없이 띄울 때 유용합니다. `./setup.sh`에서 선택하거나 `config/pocket.config`에 채널을 설정하면 시작할 때마다 새 HTTPS URL을 전송합니다.

- Slack: `SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...` (또는 `SLACK_BOT_TOKEN` 및 `SLACK_CHANNEL`)
- Discord: `DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...`
- Telegram: `TELEGRAM_BOT_TOKEN=...` 및 `TELEGRAM_CHAT_ID=...`
- ntfy: `NTFY_URL=https://ntfy.sh/나만의토픽` (선택: `NTFY_TOKEN`)

### 장시간 원격 접속 시 절전 방지

Pocket Agent는 호스트 OS의 전원 정책을 임의로 덮어쓰지 않습니다. 자리를 비운 사이 PC가 유휴 절전에 들어가면 터널과 활성 터미널 세션도 멈추므로, 상시 원격 접속이 필요하면 OS 설정을 맞춰두세요.

- macOS: 시스템 설정의 배터리 또는 에너지 항목에서 "전원 어댑터 사용 시 디스플레이가 꺼져 있을 때 자동으로 잠자기 방지"를 켭니다(맥미니 등 상시 서버는 `sudo pmset -c sleep 0`). 시스템 설정을 바꾸지 않고 일회성으로만 유지하려면 `caffeinate -i ./start.sh`(전원 연결 시에만 유지하려면 `caffeinate -s ./start.sh`)로 실행합니다.
- Linux: 서버 환경은 보통 절전이 꺼져 있습니다. 데스크톱 Linux라면 전원 설정에서 자동 절전을 끄거나 `systemd-inhibit --what=idle ./start.sh`로 실행합니다.
- Windows (WSL2): Windows 전원 및 절전 설정에서 전원 연결 시 절전 모드를 '안 함'으로 설정해 WSL2가 함께 일시정지되지 않게 합니다.

### 새 언어 추가

[`public/locales/`](./public/locales/)의 `en.json`을 `public/locales/<코드>.json`(예: `ja.json`)으로 복사하고 `"_meta": { "name": "日本語" }`와 문구를 번역한 뒤 새로고침하면 설정의 언어 목록에 나타납니다.

## 보안

- 서버는 `127.0.0.1`에만 열리며 집 IP에 인바운드 포트를 열지 않습니다. 임시 랜덤 Quick Tunnel URL과 맞물려 DDNS로 SSH 포트를 직접 열어둘 때처럼 인터넷 자동화 봇의 무작위 포트 스캔에 노출되지 않습니다.
- 폰과 Cloudflare Edge 구간은 HTTPS/WSS(TLS)로, Cloudflare Edge와 집 PC 구간은 암호화 터널로 보호되어 카페 Wi-Fi나 통신사 같은 중간 네트워크에서는 비밀번호, 터미널 입출력, 전송 파일 내용을 볼 수 없습니다. 다만 Cloudflare Edge가 TLS를 중계하는 구조이므로 중계 없는 종단간 암호화(E2EE)가 필요하면 Tailscale이나 WireGuard와 SSH 조합을 사용하세요.
- 비밀번호는 `timingSafeEqual`로 검증하고 세션은 HMAC-SHA256 서명 쿠키(`HttpOnly; SameSite=Strict; Secure`)를 사용합니다. 로그인 실패는 IP당 5분 5회 및 전체 5분 20회로 제한하며, WebSocket 업그레이드 시 `Origin`을 검증합니다.
- 파일 미리보기와 업로드는 `realpathSync`로 `$HOME`과 `UPLOAD_DIR` 외부 경로 접근을 차단하며, 인라인 HTML/SVG 응답에는 `X-Content-Type-Options: nosniff`와 `Content-Security-Policy` 샌드박스 헤더를 붙입니다.
- 리버스 프록시 요청은 로컬 서버로 전달하기 전에 `pa_session` 쿠키를 제거합니다. 다만 프록시로 띄운 페이지는 브라우저에서 Pocket Agent와 같은 Origin을 공유하므로 신뢰할 수 있는 로컬 개발 서버만 등록하세요.
- 추측하기 어려운 비밀번호를 사용하고, 공용 채널 알림에서는 `NOTIFY_SEND_PASSWORD=0`을 유지하세요. 고정 도메인이나 SSO/2FA가 필요하면 `node server.mjs` 앞에 Cloudflare Named Tunnel과 Cloudflare Access를 붙여 사용할 수 있습니다.

macOS, Linux/WSL2, Windows를 지원합니다. 필요한 도구가 없으면 `./setup.sh` 또는 `.\setup.ps1`이 `./.bin/`에 격리 설치합니다.

## 라이선스

[MIT](./LICENSE)

사용한 오픈소스 라이브러리와 터미널 컬러 프리셋 출처는 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)에 정리되어 있습니다.
