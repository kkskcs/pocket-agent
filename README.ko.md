# Pocket Agent

집 PC의 터미널, 로컬 AI 코딩 에이전트, 파일, 로컬 웹 서버를 **밖에서 폰·태블릿으로 바로 연결해 제어하는 Zero-Config 터널링 웹 터미널**입니다.

[English README](./README.md)

---

## 왜 Pocket Agent인가요?

기존 웹 터미널(`ttyd`, `Wetty` 등)은 로컬 포트만 열어줄 뿐이라 공유기 포트포워딩·도메인·SSL·VPN을 직접 엮어야 하고, 모바일에서는 한글 입력이나 단축키 사용이 어렵습니다.

**Pocket Agent**는 실행 한 번으로 모든 걸 묶어 제공합니다:
- **원커맨드 HTTPS 터널링**: 공유기 설정이나 계정 없이 로컬 서버(`127.0.0.1`) + 무료 Cloudflare Quick Tunnel(`trycloudflare.com`)을 바로 엽니다.
- **모바일 & iOS PWA 최적화**: 2줄 단축키 바(`Esc`, `Clear`, `Ctrl+W`, `Paste`, `Upload`, `Shift+Enter`, `Enter`, 방향키, `Home/End`, `PgUp/PgDn`), 한글 IME 입력기, 터치 스크롤바, 폰트 설정 지원.
- **인앱 파일 뷰어 & 업로드**: 터미널 출력의 파일 경로를 탭하면 PWA를 벗어나지 않고 팝업/전체화면으로 미리보기(이미지·영상·오디오·코드·PDF·HTML)하고 iOS 공유 시트로 저장할 수 있습니다. 폰 사진/파일/폴더 업로드 시 `/tmp/pocket-agent-uploads`에 저장 후 경로가 자동 입력됩니다.
- **인증된 리버스 프록시**: 로컬 웹/API 서버(`localhost:3000` 등)를 동일한 로그인 세션 뒤에서 `/proxy/<subpath>/`로 바로 열어볼 수 있습니다.
- **다중 알림 채널**: 서버 시작 시 접속 URL을 Slack, Discord, Telegram, ntfy, macOS iMessage로 자동 전송합니다.

---

## 빠른 시작

### 요구 사항
- **macOS** 또는 **Linux** (**WSL2** 포함)
- **Python 3** (macOS/대부분의 Linux에 기본 설치됨, PTY 터미널 브릿지용)
- **Node.js (>= 18)** 및 **cloudflared** — 설치되어 있지 않으면 `./start.sh` 실행 시 직접 설치 안내와 함께 **프로젝트 폴더 내(`./.bin/`) 자동 로컬 설치** 선택지를 제공합니다.

### 1. 설치 및 실행

```bash
git clone https://github.com/kkskcs/pocket-agent.git
cd pocket-agent
./start.sh
```

첫 실행 시 `./start.sh`가 자동으로:
1. `python3`, `node`, `cloudflared` 확인 (`node`/`cloudflared` 미설치 시 `./.bin/` 로컬 설치 여부 질문 또는 `--auto-install` 사용)
2. `node_modules`가 없으면 `npm install` 실행
3. 랜덤 비밀번호와 세션 시크릿이 담긴 `config.env` 생성 (`chmod 600`)
4. `server.mjs`와 Cloudflare HTTPS 터널을 실행하고 **Public URL**과 **Password** 출력

### 2. 주요 명령어

| 명령어 | 설명 |
| --- | --- |
| `./start.sh` | 포그라운드로 서버 + 터널 실행 (`Ctrl+C`로 종료) |
| `./start.sh --daemon` | 백그라운드(데몬)로 서버 + 터널 실행 |
| `./start.sh --auto-install` | 없는 `node`/`cloudflared`를 질문 없이 `./.bin/`에 자동 설치 |
| `./stop.sh` | 서버 및 터널 종료 |

---

## 설정 (`config.env`)

첫 실행 시 `config.env`가 자동 생성됩니다(전체 옵션은 `config.env.example` 참고). 앞에 점(`.`)이 없어 Finder나 탐색기에서 바로 열어 수정할 수 있습니다.

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `PORT` | `3789` | 로컬 HTTP/WebSocket 포트 (`127.0.0.1`) |
| `POCKET_AGENT_PASSWORD` | *(자동 생성)* | 로그인 비밀번호 |
| `POCKET_AGENT_SESSION_SECRET` | *(자동 생성)* | 세션 쿠키 서명용 HMAC 시크릿 |
| `NOTIFY_SEND_PASSWORD` | `0` | `1`로 설정 시 알림 메시지에 비밀번호도 함께 전송 |
| `UPLOAD_DIR` | `/tmp/pocket-agent-uploads` | 업로드된 파일/사진 저장 경로 |

---

## 알림 채널 설정 (선택)

`config.env`에 원하는 채널을 입력하면 `./start.sh` 실행 시 Public URL을 자동으로 보내줍니다.

### 1. Slack
- **Webhook**: Slack 앱에서 Incoming Webhook 생성 후 입력
  ```env
  SLACK_WEBHOOK_URL=https://hooks.slack.com/services/XXX/YYY/ZZZ
  ```
- **Bot Token**: 또는 Bot Token(`chat:write` 권한) + 채널 ID 입력
  ```env
  SLACK_BOT_TOKEN=xoxb-your-bot-token
  SLACK_CHANNEL=C0123456789
  ```

### 2. Discord
- 채널 설정 → **연동(Integrations) → 웹후크(Webhooks) → 새 웹후크 → URL 복사**
  ```env
  DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/XXX/YYY
  ```

### 3. Telegram
- `@BotFather`로 봇 생성 후 토큰 발급 → 봇에게 아무 메시지 전송 → `https://api.telegram.org/bot<TOKEN>/getUpdates`에서 `chat.id` 확인
  ```env
  TELEGRAM_BOT_TOKEN=123456:ABC-DEF
  TELEGRAM_CHAT_ID=123456789
  ```

### 4. ntfy
- iOS/Android에 `ntfy` 앱 설치 후 나만의 토픽 이름 지정
  ```env
  NTFY_URL=https://ntfy.sh/your-secret-topic
  # NTFY_TOKEN=tk_...   # 비공개 서버/토픽 사용 시 선택 입력
  ```

### 5. macOS iMessage (macOS 전용)
- Mac의 **메시지** 앱에 로그인된 계정으로 전송
  ```env
  IMESSAGE_TO=you@icloud.com
  ```

---

## iOS / iPadOS PWA 설치

1. 아이폰/아이패드 Safari로 **Public URL**에 접속해 로그인합니다.
2. **공유 버튼 → 홈 화면에 추가**를 누릅니다.
3. 홈 화면의 **Pocket Agent** 아이콘으로 실행하면 전체화면 앱처럼 동작합니다.
4. 우측 상단 **`⌄` 버튼**을 누르면 연결 상태, 새로고침(`↻`), 설정(`⚙`), 키보드 토글, Proxy, Logout 메뉴가 열립니다.

---

## 리버스 프록시

상단 메뉴의 **Proxy**(`/proxies`)에서 로컬 개발 서버(예: `localhost:3000` → `/app/`)를 등록할 수 있습니다.
- HTTP와 WebSocket 모두 Pocket Agent 로그인 쿠키로 보호됩니다.
- 대상 서버가 `/app/` 대신 `/` 경로를 기대한다면 **Strip Prefix**를 켜세요.

---

## 새 언어 추가 (i18n)

`public/locales/` 폴더에 언어별 JSON 파일을 두는 구조입니다:
1. `public/locales/en.json`을 `public/locales/<코드>.json`(예: `ja.json`)으로 복사합니다.
2. `"_meta": { "name": "日本語" }`와 각 문구를 번역합니다.
3. 새로고침하면 `server.mjs`가 자동으로 인식해 **설정 → 언어** 목록에 추가됩니다.

---

## 보안 안내

- **로컬 전용 바인딩**: `server.mjs`는 `127.0.0.1`에만 바인딩되며, 외부에는 Cloudflare의 암호화된 HTTPS 터널을 통해서만 노출됩니다.
- **인증 및 세션**: `timingSafeEqual` 비밀번호 검증, HMAC-SHA256 서명 쿠키(`HttpOnly; SameSite=Strict; Secure`), IP별 로그인 실패 횟수 제한(5분당 5회), WebSocket `Origin` 검증을 적용했습니다.
- **경로 격리**: 파일 뷰어와 업로드는 `realpathSync`로 `$HOME` 및 `UPLOAD_DIR` 경계 밖 접근을 차단합니다.
- **권장 사항**:
  - 길고 추측하기 어려운 `POCKET_AGENT_PASSWORD`를 사용하세요(공용 채팅방 알림 시 `NOTIFY_SEND_PASSWORD=0` 유지 권장).
  - Quick Tunnel(`trycloudflare.com`)은 재시작마다 주소가 바뀝니다. 고정 도메인이나 2차 인증(SSO)이 필요하면 `node server.mjs`에 **Cloudflare Named Tunnel + Cloudflare Access**를 연결해 사용하세요.

---

## 라이선스

[MIT](./LICENSE)
