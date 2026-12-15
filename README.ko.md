# Pocket Agent

**30초 만에 세팅하고 화면에 뜬 QR 코드를 폰으로 찍으면 끝. 다음번부터는 `./start.sh`만 실행하면 됩니다.**

공유기 포트포워딩 없음. 도메인 없음. VPN 없음. 회원가입 없음.
밖에서 스마트폰·태블릿으로 집 PC 터미널, 로컬 AI 코딩 에이전트(Claude Code, Codex, Antigravity 등), 파일, 로컬 개발 서버를 바로 제어하세요.

[English README](./README.md)

<p align="center">
  <img src="./docs/screenshots/mobile-terminal.png" width="320" alt="Pocket Agent 모바일 터미널 화면" />
  &nbsp;&nbsp;
  <img src="./docs/screenshots/mobile-preview.png" width="320" alt="Pocket Agent 인앱 파일 미리보기 화면" />
</p>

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
| `./stop.sh` | 백그라운드 서버 및 터널 종료 |
| `./status.sh` | 서버·터널 실행 상태 및 현재 접속 URL 확인 (`--qr`로 QR 코드 재출력) |

---

## 모바일 실사용에 맞춘 기능

기존 웹 터미널(`ttyd`, `Wetty` 등)은 로컬 포트에 PC용 터미널만 띄워줄 뿐입니다. Pocket Agent는 처음부터 **아이폰·아이패드·안드로이드에서 집 PC를 실제로 굴리기 위해** 만들어졌습니다.

- **모바일 2줄 특수키 패널 & 한글 입력기**: 켜고 끌 수 있는 특수키 바(`Esc`, `Tab`, `Clear`, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Enter`, 방향키, `Home/End`, `PgUp/PgDn`) + 한글 IME 입력창 + 터미널 텍스트 영역 선택/복사 뷰어 제공 (PC 접속 시에는 상단 메뉴에서 특수키 바 숨김 가능).
- **세션 출력 상태 점 표시 & 즉시 재연결**: 백그라운드 탭이 출력 중인지 유휴 상태인지 점 색상으로 바로 구분하고, 화면 전환 후 돌아와도 놓친 출력만 증분 수신합니다.
- **경로 탭 미리보기 & iOS 공유 시트 저장**: 터미널에 찍힌 파일 경로(`/Users/...`, `/home/...`, `/tmp/...`, `~/...`, 상대 경로)를 탭하면 앱 안에서 이미지·영상·오디오·코드·PDF·HTML을 바로 보고 iOS 공유 시트로 저장합니다.
- **폰 사진·파일 바로 업로드**: 클립 아이콘 탭(또는 드래그 앤 드롭)으로 폰 사진이나 파일을 올리면 PC에 저장된 뒤 터미널에 경로가 자동 입력됩니다.
- **로컬 서버 리버스 프록시**: `localhost:3000` 같은 로컬 웹/API 서버를 **Proxy** 메뉴에서 등록해 동일한 로그인 세션 안에서 바로 열어볼 수 있습니다(iOS PWA 전체화면 뷰어 지원).

### 팁: 홈 화면에 앱(PWA)으로 추가하기
아이폰 Safari(또는 안드로이드 Chrome)에서 접속 후 **공유/메뉴 → 홈 화면에 추가**를 누르면 주소창 없는 전체화면 앱처럼 쓸 수 있습니다.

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

### 시작 시 접속 URL 자동 알림 (Slack / Discord / Telegram / ntfy / iMessage)

`./start-daemon.sh`으로 모니터 없이 띄울 때 유용합니다. `./setup.sh`에서 선택하거나 `config/pocket.config`에 원하는 채널만 적어두면 시작할 때마다 새 URL을 보내줍니다.

- **Slack**: `SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...` (또는 `SLACK_BOT_TOKEN` + `SLACK_CHANNEL`)
- **Discord**: `DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/...`
- **Telegram**: `TELEGRAM_BOT_TOKEN=...` 및 `TELEGRAM_CHAT_ID=...`
- **ntfy**: `NTFY_URL=https://ntfy.sh/나만의토픽` (선택: `NTFY_TOKEN`)
- **macOS iMessage**: `IMESSAGE_TO=you@icloud.com` (Mac 메시지 앱 연동)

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
