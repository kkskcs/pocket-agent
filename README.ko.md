# Pocket Agent

**30초 만에 세팅하고 화면에 뜬 QR 코드를 폰으로 찍으면 끝. 다음번부터는 `./start.sh`만 실행하면 됩니다.**

공유기 포트포워딩 없음. 도메인 없음. VPN 없음. 회원가입 없음.
밖에서 스마트폰·태블릿으로 집 PC 터미널, 로컬 AI 코딩 에이전트(Claude Code, Codex, Antigravity 등), 파일, 로컬 개발 서버를 바로 제어하세요.

[English README](./README.md)

<table align="center">
  <tr>
    <td align="center">
      <img src="./docs/screenshots/mobile-terminal.png" width="240" alt="Pocket Agent 모바일 터미널 화면" /><br />
      <sub><b>1. 모바일 터미널 &amp; 특수키 패널</b><br />멀티 세션 탭, 출력 상태 점, 2줄 특수키 바</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-preview.png" width="240" alt="Pocket Agent 인앱 파일 미리보기 화면" /><br />
      <sub><b>2. 경로 탭 → 파일 미리보기 &amp; 저장</b><br />터미널 경로를 탭해 코드·텍스트·미디어 바로 보기</sub>
    </td>
    <td align="center">
      <img src="./docs/screenshots/mobile-proxy.png" width="240" alt="Pocket Agent 리버스 프록시 화면" /><br />
      <sub><b>3. 로컬 서버 리버스 프록시</b><br /><code>localhost:3000</code>을 로그인 세션 안에서 안전하게 열기</sub>
    </td>
  </tr>
</table>

---

## 30초 시작하기 (Zero-Config)

```bash
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
./setup.sh
./start.sh
```

> **다음번부터는 `./start.sh`만 실행하면 됩니다.**
> *(`git`이 없다면 GitHub 우측 상단 **Code → Download ZIP**으로 받아 압축 해제 후, 해당 폴더에서 `./setup.sh` → `./start.sh`를 실행하세요.)*

1. **`./setup.sh`**: `python3`, `node`, `cloudflared` 확인(미설치 시 `sudo` 없이 `./.bin/` 폴더 내 격리 설치 지원), `npm install`, `config/pocket.config` 생성을 처리합니다. 그냥 Enter만 누르면 랜덤 비밀번호 등 기본값으로 바로 세팅됩니다.
2. **`./start.sh`**: 서버와 Cloudflare 암호화 HTTPS 터널을 띄우고 **콘솔에 QR 코드와 비밀번호를 출력**합니다.
3. 폰 카메라로 QR 코드를 찍고 로그인하면 바로 연결됩니다.

---

## 명령어

| 명령어 | 설명 |
| --- | --- |
| `./setup.sh` | **최초 1회 설치/초기 설정** (이후 포트·비밀번호·메신저 알림을 바꿀 때도 재실행) |
| `./start.sh` | 포그라운드 실행 및 QR 코드 출력 (`Ctrl+C`로 종료) |
| `./start-daemon.sh` | 백그라운드(데몬)로 실행 (`./start.sh --daemon`과 동일) |
| `./reload.sh` | 실행 중인 Cloudflare 터널 URL은 유지한 채 서버(`server.mjs`)만 재시작 |
| `./stop.sh` | 백그라운드 서버 및 터널 종료 |
| `./status.sh` | 서버·터널 실행 상태 및 현재 접속 URL 확인 (`--qr`로 QR 코드 재출력) |

---

## 동작 원리

<p align="center">
  <img src="./docs/architecture.png" width="820" alt="Pocket Agent 동작 구조도" />
</p>

1. **아웃바운드 Cloudflare 터널 (포트포워딩·VPN 불필요)**: `cloudflared`가 PC에서 바깥(Cloudflare Edge)으로 암호화 터널을 열어 임시 `*.trycloudflare.com` HTTPS 주소를 발급받습니다. 내부에서 밖으로 나가는 연결이므로 공유기 포트포워딩이나 NAT/CGNAT·방화벽 설정 없이 바로 접속됩니다.
2. **로컬 PTY 직접 연결 (SSH / `sshd` 불필요)**: SSH 서버(`sshd`)를 켜거나 SSH 키를 발급하고 모바일 SSH 앱을 따로 쓸 필요가 없습니다. `server.mjs`가 `pty_bridge.py`로 실제 로컬 셸(`zsh` / `bash` / Claude Code / Codex)의 PTY를 띄우고, 입출력을 WebSocket(`WSS`)으로 폰 브라우저·PWA에 직접 스트리밍합니다.
3. **로컬 전용 단일 게이트웨이 (`127.0.0.1`)**: `server.mjs`는 `0.0.0.0`이 아닌 `127.0.0.1`에만 바인딩됩니다. `config/pocket.config` 비밀번호로 한 번 로그인하면 HMAC-SHA256 서명된 `HttpOnly` 쿠키가 발급되어 아래 세 가지를 하나의 세션으로 보호합니다:
   - **멀티 탭 터미널 WebSocket**
   - **로컬 파일 미리보기 & 업로드** (`/api/file`, `/api/upload` — `$HOME`과 `UPLOAD_DIR` 내부로 경로 격리)
   - **로컬 서버 리버스 프록시** (`/<subpath>` → `localhost:3000`, `:8000` 등 HTTP + WebSocket 전달)
4. **백그라운드 데몬**: `./start-daemon.sh`로 띄우면 `server.mjs`와 `cloudflared`가 백그라운드로 실행되며, PID·로그는 `.run/`에 저장되고 메신저로 새 접속 URL을 받아 `./reload.sh`·`./status.sh`·`./stop.sh`로 언제든 재시작·확인·종료할 수 있습니다.

---

## 모바일 실사용에 맞춘 터미널 UX

기존 웹 터미널(`ttyd`, `Wetty` 등)은 로컬 포트에 PC용 터미널만 띄워줄 뿐입니다. Pocket Agent는 처음부터 **아이폰·아이패드·안드로이드에서 집 PC를 실제로 굴리기 위해** 만들어졌습니다.

- **모바일 2줄 특수키 패널 & 한글 입력기**: 켜고 끌 수 있는 특수키 바(`Esc`, `Tab`, `Clear`, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Enter`, 방향키, `Home/End`, `PgUp/PgDn`) + 한글 IME 입력창 + 터미널 텍스트 영역 선택/복사 뷰어 제공 (PC 접속 시에는 상단 메뉴에서 특수키 바 숨김 가능).
- **세션 출력 상태 점 표시 & 즉시 재연결**: 백그라운드 탭이 출력 중인지 유휴 상태인지 점 색상으로 바로 구분하고, 화면 전환 후 돌아와도 놓친 출력만 증분 수신합니다.

### 팁: 홈 화면에 앱(PWA)으로 추가하기
아이폰 Safari(또는 안드로이드 Chrome)에서 접속 후 **공유/메뉴 → 홈 화면에 추가**를 누르면 주소창 없는 전체화면 앱처럼 쓸 수 있습니다.

---

## 로컬 파일 즉시 미리보기 & 폰 ↔ PC 파일 주고받기

### PC → 폰: 터미널 경로 탭해서 바로 보고 저장하기
터미널이나 AI 코딩 에이전트가 파일 경로를 출력하면 **자동으로 클릭 가능한 링크**가 됩니다. `scp`, AirDrop, 클라우드 드라이브 없이 폰에서 바로 열어볼 수 있습니다.

#### 클릭 가능한 경로 형태
| 형태 | 예시 | 동작 방식 |
| --- | --- | --- |
| 절대경로 | `/Users/you/project/report.png`, `/tmp/pocket-agent-uploads/IMG_1234.png` | 해당 경로 바로 열기 (`$HOME` 또는 `UPLOAD_DIR` 내부) |
| 홈 상대경로 | `~/Downloads/spec.pdf`, `~/notes/summary.md` | `$HOME` 기준으로 확장해 열기 |
| 현재 셸 `cwd` 상대경로 | `src/app.tsx`, `config/pocket.config.example`, `README.ko.md`, `.gitignore`, `.run/server.log` | **현재 셸의 실시간 `cwd`** 기준(`cd` 후 `ls` 결과 바로 클릭 가능, 없으면 세션 루트 폴백) |
| 줄·컬럼 번호 포함 | `src/server.ts:42`, `src/app.js:128:15` | `:줄:컬럼`을 자동 제거해 해당 파일 열기 |
| `file://` URL | `file:///Users/you/project/index.html` | 로컬 파일 경로로 변환해 열기 |

#### 파일 형식별 열기 방식
| 파일 종류 | 동작 |
| --- | --- |
| **이미지** (`png`, `jpg`, `webp`, `gif`, `svg`, ...) | 인앱 이미지 뷰어 + 원탭 **저장** / iOS 공유 시트로 사진첩 저장 |
| **영상 / 오디오** (`mp4`, `mov`, `webm`, `mp3`, `wav`, `m4a`, ...) | 인앱 미디어 플레이어 (HTTP `Range` 탐색 지원) |
| **PDF / HTML** (`pdf`, `html`, `htm`) | 인앱 뷰어 (HTML은 샌드박스 환경에서 안전하게 실행) |
| **모든 텍스트·코드·설정·로그** (`.ts`, `.py`, `.md`, `.config`, `.example`, `.log`, 확장자 없는 `Makefile` 등) | 확장자와 무관하게 **기본 UTF-8 텍스트**로 열기 (최대 512 KB 미리보기) |
| **바이너리 파일** (`.zip`, `.dmg`, `.sqlite`, 실행파일 또는 자동 감지된 바이너리) | 깔끔한 원탭 다운로드 화면 제공 |

#### 활용법 1: AI 하네스 결과물을 폰에서 바로 확인하기 (PC → 폰)
Claude Code, Codex, Antigravity 등에게 결과물을 파일로 저장하고 경로를 출력하라고 지시해 보세요:

```text
"벤치마크 돌리고 차트 이미지를 ./out/bench.png 에 저장한 뒤 경로를 출력해줘."
"PR 리뷰 요약을 ~/review.md 에 저장하고 파일 경로를 알려줘."
```

터미널에 찍힌 경로를 폰으로 탭하면 인앱 뷰어로 바로 열리고, **저장** 버튼을 눌러 **iOS 공유 시트**로 사진첩이나 메모 앱에 바로 보낼 수 있습니다.

### 폰 → PC: 파일 업로드 & 프롬프트 경로 자동 입력
입력창의 **클립(`📎`) 아이콘**을 탭(또는 드래그 앤 드롭)해 폰의 사진·스크린샷·PDF·CSV를 올리면 PC의 `UPLOAD_DIR`(`/tmp/pocket-agent-uploads`)에 저장되고, **셸 이스케이프된 경로가 현재 터미널/에이전트 입력창에 자동으로 들어갑니다**. 뒤에 지시사항만 이어서 입력하고 Enter를 누르면 됩니다:

- **모바일 UI 버그 바로 고치기**: `📎` 탭 → 버그 스크린샷 업로드 → 이어서 입력:
  ```text
  /tmp/pocket-agent-uploads/IMG_4821.PNG 이 화면에서 헤더 겹치는 문제 고쳐줘
  ```
- **문서·디자인 시안 전달**: `📎` 탭 → PDF나 시안 이미지 업로드 → 이어서 입력:
  ```text
  /tmp/pocket-agent-uploads/api-spec.pdf 읽고 TypeScript 클라이언트 코드 생성해줘
  ```
- **폰 → PC → 폰 왕복 워크플로우**:
  ```text
  /tmp/pocket-agent-uploads/sales.csv 분석해서 차트를 ./out/sales.png 에 저장하고 경로 출력해줘
  ```
  *(에이전트가 출력한 `./out/sales.png`를 탭하면 폰에서 바로 차트를 보고 저장할 수 있습니다.)*

---

## 로컬 서버 리버스 프록시 (어디서나 모바일로 개발 서버 확인)

`localhost:3000` 같은 로컬 웹/API 서버를 밖에서 확인하려고 `ngrok`이나 공유기 포트포워딩을 따로 띄울 필요가 없습니다. Pocket Agent의 **기존 로그인 세션으로 보호되는 하위 경로**로 바로 연결할 수 있습니다(설정은 `config/proxies.json`에 자동 저장).

### 활용법 1: 모바일 바이브 코딩 루프
1. 터미널에서 에이전트에게 `"3000번 포트로 개발 서버 띄워줘"`라고 지시합니다.
2. 상단 **Proxy** 메뉴(`/proxies`)로 이동해 **Subpath** `/app`, **Localhost Port** `3000`을 입력하고 **Add**를 누릅니다.
3. **Open**을 누르면 내장 전체화면 뷰어(**뒤로가기 / URL 복사 / 새로고침**)로 열립니다(iOS PWA에서도 외부 Safari로 튕기지 않고 앱 안에서 동작).
4. 폰에서 확인하다 UI가 이상하면 스크린샷 찍기 → **← 뒤로가기** → 터미널에서 `📎`로 업로드해 수정 지시 → 다시 `/app` **Open**으로 즉시 검증할 수 있습니다.

### 활용법 2: 로컬 API·개발 도구 원격 접속
| Subpath | 로컬 포트 | 활용 예시 |
| --- | --- | --- |
| `/app` | `3000` | Next.js / React / Vite 프론트엔드 |
| `/api` | `8000` | FastAPI / Express / Swagger 문서 |
| `/storybook` | `6006` | Storybook 컴포넌트 미리보기 |
| `/db` | `5555` | Prisma Studio / 로컬 관리자 대시보드 |

- **Strip Prefix** (기본 켜짐): `/app/users` 요청을 `localhost:3000/users`로 전달합니다(앱이 `/` 루트 기준일 때 사용). 앱 자체에 `basePath: '/app'` 설정이 있다면 체크를 해제하세요(`/app/users` → `localhost:3000/app/users`).

---

## 선택 설정 (필요할 때만)

별도 설정 없이 바로 쓸 수 있으며, 비밀번호·포트·알림을 바꾸고 싶을 때만 아래 대화형 마법사를 실행하거나 **`config/pocket.config`** 파일을 텍스트 편집기로 열면 됩니다(숨김 파일이 아니라 Finder에서 바로 보입니다).

```bash
./setup.sh
```

### `config/pocket.config` 주요 항목

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `PORT` | `3789` | 로컬 서버 포트 (`127.0.0.1`) |
| `POCKET_AGENT_PASSWORD` | *(자동 생성)* | 접속 비밀번호 |
| `POCKET_AGENT_SESSION_SECRET` | *(자동 생성)* | 세션 쿠키 서명용 시크릿 |
| `DEFAULT_CWD` | `$HOME` | 새 세션 시작 시 기본 작업 폴더 |
| `UPLOAD_DIR` | `/tmp/pocket-agent-uploads` | 업로드된 사진/파일 저장 경로 |
| `NOTIFY_SEND_PASSWORD` | `0` | `1`로 변경 시 알림 메시지에 비밀번호도 함께 전송 |

### 백업 · 폴더 이전 · 재설치 (`config/` 폴더)

Pocket Agent의 모든 사용자 상태는 프로젝트 루트의 **`config/`** 폴더 안 파일 2개에만 저장됩니다(둘 다 `.gitignore` 처리되어 실수로 커밋되지 않습니다).

- **`config/pocket.config`** *(핵심 설정 파일)*: 포트, 로그인 비밀번호, 세션 서명키(유지 시 기존 로그인 세션 그대로 유지), 기본 폴더, 업로드 경로, 메신저 알림 웹훅/토큰을 모두 담고 있습니다.
- **`config/proxies.json`** *(선택)*: `/proxies` 메뉴에서 등록해 둔 로컬 리버스 프록시 규칙 목록입니다.

**다른 폴더나 새 PC로 옮기거나 새로 클론 받아 재설치할 때:**
1. 새 `pocket-agent/config/` 폴더에 기존 **`config/pocket.config`**(프록시를 썼다면 **`config/proxies.json`**도 함께)만 복사해 넣습니다.
2. `./setup.sh` 실행(`config/pocket.config` 재설정 질문에서 Enter로 기존 파일 유지) → `./start.sh`만 실행하면 이전 환경 그대로 이어집니다.

### 시작 시 접속 URL 자동 알림 (Slack / Discord / Telegram / ntfy)

`./start-daemon.sh`으로 모니터 없이 띄울 때 유용합니다. `./setup.sh`에서 선택하거나 `config/pocket.config`에 원하는 채널만 적어두면 시작할 때마다 새 URL을 보내줍니다.

- **Slack**: `SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...` (또는 `SLACK_BOT_TOKEN` + `SLACK_CHANNEL`)
- **Discord**: `DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...`
- **Telegram**: `TELEGRAM_BOT_TOKEN=...` 및 `TELEGRAM_CHAT_ID=...`
- **ntfy**: `NTFY_URL=https://ntfy.sh/나만의토픽` (선택: `NTFY_TOKEN`)

### 장시간 원격 접속 시 절전 방지 팁

Pocket Agent는 호스트 OS의 전원 정책을 임의로 덮어쓰지 않습니다. 자리를 비운 사이 PC가 유휴 절전에 들어가면 터널과 활성 터미널 세션도 함께 멈추므로, 상시 원격 접속이 필요하면 OS 설정을 맞춰두세요.

- **macOS (권장)**: **시스템 설정 → 배터리 / 에너지**에서 **"전원 어댑터 사용 시 디스플레이가 꺼져 있을 때 자동으로 잠자기 방지"**를 켜세요(맥미니 등 상시 서버는 `sudo pmset -c sleep 0`). 시스템 설정을 바꾸지 않고 일회성으로만 유지하려면 `caffeinate -i ./start.sh`(전원 연결 시에만 유지하려면 `caffeinate -s ./start.sh`)로 실행할 수 있습니다.
- **Linux**: 서버 환경은 보통 절전이 꺼져 있습니다. 데스크톱 Linux라면 전원 설정에서 자동 절전을 끄거나 `systemd-inhibit --what=idle ./start.sh`로 실행하세요.
- **Windows (WSL2)**: Windows **전원 및 절전** 설정에서 전원 연결 시 절전 모드를 **안 함**으로 설정해 WSL2가 함께 일시정지되지 않도록 하세요.

### 새 언어 추가 (i18n)

[`public/locales/`](./public/locales/) 폴더의 `en.json`을 `public/locales/<코드>.json`(예: `ja.json`)으로 복사하고 `"_meta": { "name": "日本語" }`와 문구를 번역하면 **설정(`⚙`) → 언어** 목록에 자동으로 나타납니다.

---

## 보안 구조

- **로컬 전용 바인딩**: 서버는 `127.0.0.1`에만 열리며, 외부에서는 Cloudflare HTTPS 암호화 터널로만 접근됩니다.
- **인증·방어**: `timingSafeEqual` 비밀번호 검증, HMAC-SHA256 서명 쿠키(`HttpOnly; SameSite=Strict; Secure`), IP별 로그인 실패 제한(5분당 5회), WebSocket `Origin` 검증, HTML 미리보기 샌드박스 적용.
- **경로 격리**: 파일 열기/업로드 시 `realpathSync`로 `$HOME`과 `UPLOAD_DIR` 외부 접근을 차단합니다.
- **권장 사항**: 추측하기 어려운 비밀번호를 유지하고(공용 채널 알림 시 `NOTIFY_SEND_PASSWORD=0` 권장), 고정 도메인이나 2차 인증(SSO)이 필요한 경우 `node server.mjs`에 **Cloudflare Named Tunnel + Cloudflare Access**를 연결해 사용할 수 있습니다.

*(지원 환경: `python3`가 설치된 macOS 또는 Linux/WSL2 — macOS와 대부분의 Linux 배포판에 기본 내장)*

---

## 라이선스

[MIT](./LICENSE)
