---
title: 보안과 인증
description: bluemux가 대시보드를 보호하는 방식 — scrypt 해시 비밀번호, 로컬 전용 데이터, 외부 접속 시 HTTPS.
eyebrow: 모바일 & 원격
permalink: /ko/docs/security-auth/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux는 셀프 호스팅 방식이며 모든 데이터가 사용자의 머신에 머무릅니다. 외부 서버도, 텔레메트리도, 클라우드 계정도 없습니다. 아래는 대시보드를 실제로 지키는 몇 안 되는 장치들입니다.

## 비밀번호 설정

처음 bluemux를 `localhost`로 열면 온보딩 화면에서 비밀번호를 사용할지, [이 컴퓨터에서는 비밀번호 없이 사용](#이-컴퓨터에서는-비밀번호-없이-사용)할지 고를 수 있습니다. 다른 주소에서는 항상 비밀번호를 설정해야 합니다. 비밀번호를 정하면:

- 비밀번호는 **scrypt**로 해싱됩니다 (랜덤 16바이트 salt, 64바이트 derived key).
- 해시는 `~/.bluemux/config.json`에 `scrypt:{salt}:{hash}` 형태로 저장됩니다 — 평문은 어디에도 저장되지 않습니다.
- 별도의 `authSecret`(랜덤 hex)이 함께 생성되며, 로그인 후 발급되는 세션 쿠키 서명에 사용됩니다.

이후 접속에는 로그인 화면이 나타나고, `crypto.timingSafeEqual`로 저장된 해시와 비교합니다.

{% call callout('note', '비밀번호 길이') %}
최소 길이는 짧게(4자) 잡혀 있어 localhost 전용 환경에서는 부담이 없습니다. 테일넷이든 어디든 외부에 노출한다면 더 강한 비밀번호를 사용하세요. 로그인 실패는 프로세스당 15분에 16회로 rate-limit이 걸려 있습니다.
{% endcall %}

## 이 컴퓨터에서는 비밀번호 없이 사용

bluemux가 실행 중인 컴퓨터에서만 쓴다면 비밀번호가 없어도 됩니다. 처음 실행할 때 **이 컴퓨터에서만, 비밀번호 없이 사용**을 선택하거나, 나중에 **설정 → 인증 → 이 컴퓨터에서는 비밀번호 없이 사용**을 켜세요. 그러면 `localhost`나 `127.0.0.1`로 연 페이지는 자동으로 로그인됩니다.

- **이 컴퓨터를 사용할 수 있는 사람은 누구나** bluemux와 그 터미널을 열 수 있습니다. 이 컴퓨터에 로그인한 다른 사용자도 포함됩니다.
- **다른 기기**에서는 여전히 비밀번호가 필요합니다. 비밀번호를 설정하지 않았다면 다른 기기에서는 들어올 수 없고, 설정하기 전에는 bluemux를 네트워크에 열 수도 없습니다. 이미 설정한 비밀번호는 그대로 유지되며, 다른 주소로 열 때만 묻습니다.

{% call callout('warning', '터널이나 리버스 프록시와 함께 쓰지 마세요') %}
같은 컴퓨터의 터널이나 프록시를 거쳐 온 요청은 사용자 본인의 요청처럼 보입니다. bluemux는 이런 요청 대부분을 추가된 헤더로 알아보고 비밀번호를 묻습니다. 하지만 헤더를 전혀 추가하지 않고 주소로 `localhost`를 전달하는 터널이나 프록시가 있으면 누구나 들어올 수 있게 됩니다.
{% endcall %}

`localhost`를 쓸 수 없는 등의 이유로 들어갈 수 없게 되었다면, 환경 변수 `INIT_PASSWORD=<비밀번호>`를 지정해 bluemux를 한 번 시작하세요. 다음에 시작할 때까지 그 비밀번호로 로그인할 수 있으니, 그동안 설정에서 비밀번호를 설정하면 됩니다. 다른 기기에서 접속한다면 `HOST=tailscale` 또는 `HOST=lan`도 함께 지정하세요.

## 비밀번호 재설정

잊어버렸다면 호스트에 셸 접근만 있으면 됩니다.

```bash
rm ~/.bluemux/config.json
```

bluemux를 재시작하면 (`pnpm start`, `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` 등 평소 실행 방법) 온보딩 화면이 다시 나타나 새 비밀번호를 설정할 수 있습니다.

이 작업은 같은 파일에 저장된 다른 설정(테마, 언어, 폰트 크기, 알림 토글 등)도 함께 초기화합니다. 워크스페이스와 탭은 `workspaces.json`과 `workspaces/` 디렉토리에 들어 있으니 레이아웃은 영향받지 않습니다.

## 다른 사이트에서 온 요청

같은 컴퓨터의 다른 포트에 있는 페이지가 bluemux를 호출할 때도 브라우저는 세션 쿠키를 함께 보냅니다. 그래서 bluemux는 요청이 어디서 왔는지 확인합니다. WebSocket과 무언가를 변경하는 요청은 bluemux 자체 페이지에서 온 것만 받아들입니다. CLI와 훅은 대신 토큰을 사용합니다.

다른 사이트가 자기 페이지 안에(프레임으로) bluemux를 표시할 수도 없습니다.

nginx의 `$host`처럼 리버스 프록시가 호스트를 포트 없이 전달하면 이름만 비교하므로, 같은 이름을 쓰는 다른 서비스의 요청이 통과할 수 있습니다. `$http_host`를 사용하세요.

초기 설정을 마치기 전에는 `localhost`, IP 주소 또는 `.ts.net` 이름으로 bluemux를 열었을 때만 초기 설정을 할 수 있습니다. `INIT_PASSWORD`로 시작한 서버에서는 그 비밀번호로 로그인하면 어떤 주소에서든 초기 설정을 할 수 있습니다.

## 터미널에서 여는 파일

터미널에 출력되는 내용은 믿을 수 없습니다. 그래서 <kbd>Ctrl</kbd> + 클릭은 정해진 종류의 파일만 열고, 실행될 수 있는 파일은 폴더에서 보여 주기만 합니다. 웹 페이지(`html`)는 열 수 있는 종류에 들어 있으며, 그 안의 스크립트는 다운로드한 여느 페이지와 마찬가지로 브라우저에서 실행됩니다. [에디터 연동](/bluemux/ko/docs/editor-integration/) 참고.

## 외부 접속에는 HTTPS

기본 바인드는 `localhost`이고 평문 HTTP로 서빙됩니다. 같은 머신에서 쓸 때는 문제가 없지만, 다른 기기에서 접근하는 순간부터는 HTTPS가 기본입니다.

- **Tailscale Serve** 권장 — WireGuard 암호화에 Let's Encrypt 인증서 자동 발급. [Tailscale 접속](/bluemux/ko/docs/tailscale/) 참고.
- **리버스 프록시** (Nginx, Caddy 등)도 가능 — WebSocket의 `Upgrade`, `Connection` 헤더와 원래 `Host`를 반드시 포워딩해야 합니다.

iOS Safari는 PWA 설치와 Web Push 등록에 HTTPS를 추가로 요구합니다. [PWA 설정](/bluemux/ko/docs/pwa-setup/), [웹 푸시](/bluemux/ko/docs/web-push/) 참고.

## `~/.bluemux/`에 있는 것

모두 로컬에 있습니다. 민감 파일의 권한은 `0600`입니다.

| 파일 | 내용 |
|---|---|
| `config.json` | scrypt 비밀번호 해시, 세션 secret, 앱 환경 설정 |
| `workspaces.json` + `workspaces/` | 워크스페이스 목록과 워크스페이스별 pane/탭 레이아웃 |
| `vapid-keys.json` | Web Push VAPID 키페어 (자동 생성) |
| `push-subscriptions.json` | 기기별 푸시 구독 정보 |
| `cli-token` | 훅과 CLI가 로컬 서버와 통신할 때 쓰는 공유 토큰 |
| `pmux.lock` | 단일 인스턴스 락 (`pid`, `port`, `startedAt`, `procId`) |
| `logs/` | pino-roll 로그 파일 |

전체 목록과 리셋 표는 source-of-truth인 [docs/DATA-DIR.md](https://github.com/am-consultingai/bluemux/blob/main/docs/DATA-DIR.md)에 정리되어 있습니다.

## 텔레메트리 없음

bluemux 자체가 외부로 보내는 요청은 없습니다. 발생하는 네트워크 호출은 다음뿐입니다.

- 사용자가 구독한 Web Push 알림 — OS 푸시 서비스로 전달됩니다.
- Claude CLI 자체가 하는 통신 — Anthropic과 사용자 사이의 일이며 bluemux와 무관합니다.

코드와 세션 데이터는 머신을 벗어나지 않습니다.

## 다음으로

- **[Tailscale 접속](/bluemux/ko/docs/tailscale/)** — 외부 HTTPS의 안전한 경로
- **[PWA 설정](/bluemux/ko/docs/pwa-setup/)** — 인증 정리 후 홈 화면에 설치
- **[웹 푸시 알림](/bluemux/ko/docs/web-push/)** — 백그라운드 알림
