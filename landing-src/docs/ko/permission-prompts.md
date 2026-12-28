---
title: 권한 프롬프트
description: Claude Code나 Codex가 권한 승인을 기다리면 bluemux가 모든 디바이스에서 알려주므로, 모르는 사이에 작업이 멈춰 있는 일이 없습니다.
eyebrow: Claude Code & Codex
permalink: /ko/docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude Code와 Codex는 명령 실행이나 파일 쓰기처럼 권한이 필요한 순간에 멈추고 기다립니다. bluemux는 사용자가 이를 놓치지 않게 해줍니다.

## 알림을 받는 방식

- 탭과 해당 워크스페이스가 **needs input**(호박색)으로 전환되고, 워크스페이스에 "1개 입력 필요"가 표시됩니다.
- 알림을 켜두면 브라우저가 닫혀 있어도 디바이스로 푸시가 옵니다. 푸시를 탭하면 기다리고 있는 탭이 열립니다. 어느 디바이스에서든 bluemux를 화면에 띄워 보고 있는 동안에는 푸시를 보내지 않습니다.

## Claude에 응답하기

Claude는 터미널 안에서 질문하므로 응답도 그곳에서 합니다. 숫자 키를 누르거나, 화살표 키와 <kbd>Enter</kbd>를 사용하세요. 휴대폰에서는 터미널 아래의 키 바를 사용합니다.

응답하면 상태는 자동으로 **busy**로 돌아갑니다.

## Codex에 응답하기

Codex 탭에서는 프롬프트가 채팅 뷰에 나타납니다. 옵션을 클릭해 응답하세요. 옵션을 읽을 수 없는 경우에는 탭을 **Terminal**로 전환해 그곳에서 응답하면 됩니다.

{% call callout('tip', '휴대폰에서 승인하기') %}
[Tailscale + PWA](/bluemux/ko/docs/quickstart/)를 설정하면 책상을 떠나 있어도 푸시를 받고 응답할 수 있습니다.
{% endcall %}

## 다음으로

- **[세션 상태](/bluemux/ko/docs/session-status/)** — **needs input**의 의미와 감지 방식
- **[웹 푸시 알림](/bluemux/ko/docs/web-push/)** — 디바이스별로 알림 켜기
- **[브라우저 지원](/bluemux/ko/docs/browser-support/)** — Web Push 요구사항 (특히 iOS Safari 16.4+)
