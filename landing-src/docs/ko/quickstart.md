---
title: 빠른 시작
description: Node.js와 tmux만 있으면 1분 안에 bluemux를 실행할 수 있습니다.
eyebrow: 시작하기
permalink: /ko/docs/quickstart/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux는 웹 기반 터미널 멀티플렉서입니다. 모든 Claude Code 세션을 하나의 대시보드에서 관리하고, `tmux`로 세션을 유지하며, 책상에서도 휴대폰에서도 바로 이어서 작업할 수 있습니다.

## 시작하기 전에

실행할 머신에 두 가지가 필요합니다.

- **Node.js 20 이상** — `node -v`로 확인
- **tmux** — `tmux -V`로 확인. 3.0 이상이면 OK

{% call callout('note', 'macOS / Linux 전용') %}
Windows는 공식 지원하지 않습니다. `node-pty`와 tmux가 Windows 네이티브로 동작하지 않기 때문입니다. WSL2에서는 대체로 동작하지만 테스트 범위 밖입니다.
{% endcall %}

## 실행

명령어 하나. 글로벌 설치도 필요 없습니다.

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

`28022` 포트에서 서버가 뜹니다. 브라우저로 열어보세요.

```
http://localhost:28022
```

처음 실행 시 초기 설정과 첫 워크스페이스 생성 절차가 안내됩니다. 비밀번호를 설정할 수도 있고 [비밀번호 없이](/bluemux/ko/docs/security-auth/#이-컴퓨터에서는-비밀번호-없이-사용) 쓸 수도 있습니다.

{% call callout('tip') %}
영구 설치를 원하시면 `pnpm add -g bluemux && bluemux`로 쓸 수도 있습니다. 업데이트는 `pnpm up -g bluemux` 한 번이면 됩니다.
{% endcall %}

## Claude 세션 열기

대시보드에서:

1. 원하는 워크스페이스에서 **새 탭**을 누릅니다.
2. **Claude**를 선택하거나, 일반 터미널에서 `claude`를 직접 실행해도 됩니다.
3. bluemux가 탭과 워크스페이스에 상태를 표시하고, 작업이 끝나거나 사용자를 기다릴 때 알려줍니다.

브라우저를 닫아도 세션은 유지됩니다 — tmux가 프로세스를 계속 살려두기 때문입니다. 재부팅 후에는 열려 있던 Claude 대화 중 무엇을 복원할지 bluemux가 물어봅니다.

## 휴대폰에서 접근

기본값으로 bluemux는 `localhost`에만 바인드합니다. 외부에서 안전하게 접근하려면 Tailscale Serve를 쓰세요 (WireGuard + 자동 HTTPS, 포트 포워딩 불필요):

```bash
tailscale serve --bg 28022
```

휴대폰에서 `https://<machine>.<tailnet>.ts.net`를 열고 **공유 → 홈 화면에 추가**하면 PWA로 설치되고, 백그라운드에서도 Web Push 알림을 받을 수 있습니다.

자세한 설정은 [Tailscale 접속](/bluemux/ko/docs/tailscale/), iOS/Android 구체 방법은 [PWA 설정](/bluemux/ko/docs/pwa-setup/)을 참고하세요.

## 다음으로

- **[설치](/bluemux/ko/docs/installation/)** — 플랫폼별 세부 사항, macOS 네이티브 앱, 자동 시작
- **[브라우저 지원](/bluemux/ko/docs/browser-support/)** — 데스크탑/모바일 호환성 매트릭스
- **[첫 세션](/bluemux/ko/docs/first-session/)** — 대시보드 투어
- **[키보드 단축키](/bluemux/ko/docs/keyboard-shortcuts/)** — 전체 바인딩 한눈에
