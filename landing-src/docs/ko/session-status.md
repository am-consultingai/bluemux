---
title: 세션 상태
description: Claude나 Codex가 작업 중인지, 사용자를 기다리는지, 작업을 마쳤는지 bluemux가 파악하는 방법.
eyebrow: Claude Code & Codex
permalink: /ko/docs/session-status/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude가 실행 중인 탭과 모든 Codex 탭은 무엇을 하고 있는지 한눈에 알려주고, 워크스페이스는 이를 모아 "1개 입력 필요", "2개 작업 중", "1개 완료"처럼 보여줍니다. 이 페이지는 이 상태들이 어디서 오는지 설명합니다.

## 4가지 상태

| 상태 | 인디케이터 | 의미 |
|---|---|---|
| **Idle** | 탭에는 없음, 사이드바에는 회색 고리 | Claude가 다음 입력을 기다리는 중 |
| **Busy** | 스피너 | Claude가 작업 중 — 파일 읽기, 편집, 툴 실행 |
| **Needs input** | 호박색 펄스 | 권한 프롬프트나 질문이 사용자를 기다리는 중 |
| **Review** | 퍼플 펄스 | Claude가 작업을 마쳤고 확인할 것이 있음 |

5번째 값인 **unknown**은 서버 재시작 시점에 `busy` 상태였던 탭에서 잠시 나타납니다. bluemux가 세션을 다시 검증하면 자동으로 해소됩니다.

## 상태는 어디서 오는가

**Claude**는 실행 중인 세션마다 `~/.claude/sessions/` 아래에 작은 파일을 기록합니다. 이 파일에는 상태와 세션이 실행 중인 터미널이 담겨 있습니다. bluemux는 이 파일을 읽으므로, Claude를 bluemux에서 시작했든 `claude`를 직접 입력했든 차이가 없습니다. 여기에 상태를 기록하지 않는 구버전 Claude는 대신 hook으로 추적하며, 이 hook은 bluemux에서 시작한 Claude에만 있습니다.

**Codex**는 bluemux가 Codex를 시작할 때 추가하는 hook으로 상태를 알립니다.

"Review"는 Claude나 Codex가 실제로 답변했다는 뜻입니다. <kbd>Esc</kbd>를 누르거나 답변이 없는 명령을 실행하면 탭은 알림 없이 idle로 돌아갑니다.

이와 별도로 30~60초마다 도는 느린 점검이 놓친 변경을 바로잡고, 프로세스가 강제 종료된 세션을 찾아냅니다.

## 서버 재시작 후

bluemux가 꺼져 있는 동안 끝난 세션은 **review**로 표시됩니다. 그 사이에 일어난 일로는 푸시를 보내지 않으며, **새로운** 이벤트에 대해서만 알림이 옵니다.

## 상태가 표시되는 곳

- 사이드바의 워크스페이스 (글자로 표시). 입력이 필요한 동안 호박색으로 강조되며, 현재 열려 있는 워크스페이스는 제외
- 각 탭의 점
- 벨 아이콘의 카운트와 알림 시트
- 브라우저 탭 타이틀 (attention 항목 카운트)
- `needs-input`과 `ready-for-review`에 대한 Web Push 및 데스크탑 알림

## 다음으로

- **[권한 프롬프트](/bluemux/ko/docs/permission-prompts/)** — 세션이 사용자를 기다릴 때 할 일
- **[라이브 세션 뷰](/bluemux/ko/docs/live-session-view/)** — Claude와 Codex가 탭에 표시되는 방식
- **[첫 세션](/bluemux/ko/docs/first-session/)** — 맥락 안에서의 대시보드 투어
