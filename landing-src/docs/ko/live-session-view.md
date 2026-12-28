---
title: 라이브 세션 뷰
description: Claude는 터미널 탭에서 실행되며 상태가 실시간으로 표시됩니다. Codex 탭에는 메시지, 툴 호출, 프롬프트를 이벤트 단위로 정리한 채팅 뷰가 더해집니다.
eyebrow: Claude Code & Codex
permalink: /ko/docs/live-session-view/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude와 Codex는 모두 서버의 tmux에서 실행됩니다. 다른 점은 브라우저에 보이는 모습입니다.

## Claude

Claude는 일반 터미널 탭에서 Claude 고유의 화면 그대로 실행됩니다. bluemux는 터미널만으로는 알 수 없는 것을 더해줍니다. 탭과 워크스페이스에 [상태](/bluemux/ko/docs/session-status/)를 표시하고, Claude가 작업을 마치거나 사용자를 기다릴 때 알림을 보냅니다.

새 탭 메뉴에서 Claude를 시작하든 쉘에서 `claude`를 직접 입력하든 차이는 없습니다.

## Codex 탭

Codex 탭은 raw 터미널 대신 같은 세션을 채팅 뷰로 보여줍니다:

| 타입 | 내용 |
|---|---|
| **사용자 메시지** | 작성한 프롬프트가 채팅 버블로 |
| **어시스턴트 메시지** | 답변, Markdown으로 렌더링 |
| **툴 호출** | 툴 이름·핵심 인자·응답 |
| **권한 프롬프트** | Codex가 제시하는 옵션, 클릭으로 응답 |

Codex가 새 항목을 기록하면 바로 나타납니다. 하단에 있을 때는 자동으로 따라 스크롤되고, 위로 스크롤하면 그 자리에 머무릅니다. 오래된 항목은 필요할 때 로드됩니다.

터미널도 그대로 있습니다. 데스크탑에서는 채팅 아래에 표시되며, 탭의 모드 메뉴에서 **Terminal**로 전환할 수도 있습니다. 전환해도 아무것도 재시작되지 않습니다.

{% call callout('tip', '입력으로 이동') %}
<kbd>⌘I</kbd>로 하단의 입력 바에 포커스를 줄 수 있습니다. Codex를 중단하려면 입력 바의 중단 버튼을 클릭하세요.
{% endcall %}

## 다음으로

- **[권한 프롬프트](/bluemux/ko/docs/permission-prompts/)** — 알림을 받는 방식과 응답하는 곳
- **[세션 상태](/bluemux/ko/docs/session-status/)** — 상태 정보의 출처
- **[퀵 프롬프트 & 첨부](/bluemux/ko/docs/quick-prompts-attachments/)** — 입력 바로 할 수 있는 일들
