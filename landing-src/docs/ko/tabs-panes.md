---
title: 탭 & 창
description: 워크스페이스 안에서 탭이 동작하는 방식, 창을 분할하는 법, 그리고 그 사이를 오가는 단축키.
eyebrow: 워크스페이스 & 터미널
permalink: /ko/docs/tabs-panes/index.html
---
{% from "docs/callouts.njk" import callout %}

워크스페이스는 **창(pane)**으로 나뉘고, 각 창은 여러 **탭**을 쌓아 가집니다. 분할은 동시에 여러 화면을 보기 위한 것이고, 탭은 한 창 안에서 여러 쉘을 화면 면적을 빼앗기지 않고 유지하기 위한 것입니다.

## 탭

모든 탭은 tmux 세션에 붙은 실제 쉘입니다. 탭 제목은 포어그라운드 프로세스에서 따옵니다 — `vim`을 실행하면 탭 이름이 바뀌고, 종료하면 디렉토리 이름으로 돌아옵니다.

| 동작 | macOS | Linux / Windows |
|---|---|---|
| 새 탭 | <kbd>⌘T</kbd> | <kbd>Ctrl+T</kbd> |
| 탭 닫기 | <kbd>⌘W</kbd> | <kbd>Ctrl+W</kbd> |
| 이전 탭 | <kbd>⌘⇧[</kbd> | <kbd>Ctrl+Shift+[</kbd> |
| 다음 탭 | <kbd>⌘⇧]</kbd> | <kbd>Ctrl+Shift+]</kbd> |
| 1–9번 탭으로 이동 | <kbd>⌃1</kbd> – <kbd>⌃9</kbd> | <kbd>Alt+1</kbd> – <kbd>Alt+9</kbd> |

탭 바에서 탭을 드래그하면 순서가 바뀝니다. 탭 바 끝의 **+** 버튼은 <kbd>⌘T</kbd>와 같은 새 탭 메뉴를 엽니다.

{% call callout('tip', '터미널만 있는 것이 아닙니다') %}
새 탭 메뉴에서는 **Claude**, **Codex**, **세션 목록**, **Terminal**, **Web Browser** 중에서 고를 수 있습니다. 모두 탭이므로 한 창 안에 섞어두고 위 단축키로 자유롭게 전환할 수 있습니다.
{% endcall %}

## 탭과 Claude 이름 바꾸기

탭을 더블클릭하면 이름을 바꿀 수 있습니다. 탭에서 Claude가 실행 중이면 그 세션도 같은 이름이 되므로, 세션 목록과 `claude --resume`에서 그 이름으로 찾을 수 있습니다. 반대로 Claude에서 `/rename`을 쓰면 탭 이름이 바뀝니다.

- bluemux는 Claude가 쉬고 있고, 입력창이 비어 있고, 몇 초 동안 키 입력이 없을 때만 Claude에 명령을 입력합니다. 그전까지는 기다리며, 입력 중인 내용은 건드리지 않습니다.
- Claude가 스스로 지은 이름으로는 탭 이름이 바뀌지 않습니다.
- Claude에서 온 이름은 그 탭에서 다른 대화를 시작하면 사라집니다. 직접 붙인 탭 이름은 그대로 남습니다.
- 실행 중인 두 세션의 이름이 같으면 Claude가 두 번째 세션의 이름 뒤에 무언가를 덧붙입니다. 탭에는 직접 붙인 이름이 그대로 유지됩니다.

**설정 → 에이전트 → 워크스페이스, 탭, Claude에 같은 이름 사용**에서 끌 수 있습니다.

워크스페이스, 그 탭 또는 안의 Claude 세션(/rename) 이름을 바꾸면 셋 다 바뀝니다. 탭이 여러 개인 워크스페이스는 자체 이름을 유지합니다.

**Remote Control로 Claude 시작**: bluemux가 시작한 세션을 Claude 계정으로 Claude 앱과 claude.ai에서 이어갈 수 있습니다.

## 창 분할

탭은 화면을 공유합니다. 동시에 두 개를 보고 싶으면 창을 분할하세요.

| 동작 | macOS | Linux / Windows |
|---|---|---|
| 오른쪽으로 분할 | <kbd>⌘D</kbd> | <kbd>Ctrl+D</kbd> |
| 아래로 분할 | <kbd>⌘⇧D</kbd> | <kbd>Ctrl+Shift+D</kbd> |

새로 만들어지는 분할은 워크스페이스의 기본 디렉토리를 상속받고 빈 터미널 탭으로 시작합니다. 각 창은 자체 탭 바를 가지므로 오른쪽 창에서는 diff 뷰어를, 왼쪽 창에서는 `claude`를 돌리는 식으로 쓸 수 있습니다.

## 창 사이 포커스 이동

방향 단축키로 이동합니다 — 분할 트리를 따라 걷기 때문에, 깊게 중첩된 창에서 <kbd>⌘⌥→</kbd>를 눌러도 화면상 인접한 창으로 정확히 이동합니다.

| 동작 | macOS | Linux / Windows |
|---|---|---|
| 왼쪽으로 포커스 | <kbd>⌘⌥←</kbd> | <kbd>Ctrl+Alt+←</kbd> |
| 오른쪽으로 포커스 | <kbd>⌘⌥→</kbd> | <kbd>Ctrl+Alt+→</kbd> |
| 위로 포커스 | <kbd>⌘⌥↑</kbd> | <kbd>Ctrl+Alt+↑</kbd> |
| 아래로 포커스 | <kbd>⌘⌥↓</kbd> | <kbd>Ctrl+Alt+↓</kbd> |

## 크기 조정과 균등화

창 사이의 분리선을 드래그하거나 키보드로 조정합니다.

| 동작 | macOS | Linux / Windows |
|---|---|---|
| 왼쪽 크기 조정 | <kbd>⌘⌃⇧←</kbd> | <kbd>Ctrl+Alt+Shift+←</kbd> |
| 오른쪽 크기 조정 | <kbd>⌘⌃⇧→</kbd> | <kbd>Ctrl+Alt+Shift+→</kbd> |
| 위쪽 크기 조정 | <kbd>⌘⌃⇧↑</kbd> | <kbd>Ctrl+Alt+Shift+↑</kbd> |
| 아래쪽 크기 조정 | <kbd>⌘⌃⇧↓</kbd> | <kbd>Ctrl+Alt+Shift+↓</kbd> |
| 분할 균등화 | <kbd>⌘⌥=</kbd> | <kbd>Ctrl+Alt+=</kbd> |

레이아웃이 한쪽으로 너무 치우쳐 못 쓸 정도가 됐을 때 균등화가 가장 빠른 리셋 방법입니다.

## 화면 비우기

<kbd>⌘K</kbd>는 현재 창의 터미널 화면을 비웁니다. 네이티브 터미널과 동일한 방식입니다. 쉘 프로세스는 계속 살아있고, 보이는 버퍼만 지워집니다.

| 동작 | macOS | Linux / Windows |
|---|---|---|
| 화면 비우기 | <kbd>⌘K</kbd> | <kbd>Ctrl+K</kbd> |

## 붙여넣기

Linux와 Windows에서는 <kbd>Ctrl+V</kbd>로 텍스트를 붙여넣습니다. 클립보드에 텍스트가 없으면(예: 이미지만 있을 때) 키가 프로그램으로 그대로 전달되어 Claude Code가 이미지를 직접 가져올 수 있습니다. vim에서 블록 선택을 시작하려면 <kbd>Ctrl+Q</kbd>를 사용하세요.

## 탭은 어떤 상황에서도 살아남습니다

탭을 닫으면 해당 tmux 세션이 종료됩니다. *브라우저*를 닫거나, 새로고침하거나, 네트워크가 끊어져도 탭은 종료되지 않고 서버에서 계속 돌아갑니다. 다시 열면 같은 창, 분할, 탭이 그대로 돌아옵니다.

서버 재부팅 이후의 복구 동작은 [레이아웃 저장 & 복원](/bluemux/ko/docs/save-restore/)에서 다룹니다.

## 다음으로

- **[레이아웃 저장 & 복원](/bluemux/ko/docs/save-restore/)** — 이 레이아웃이 어떻게 유지되는지
- **[키보드 단축키](/bluemux/ko/docs/keyboard-shortcuts/)** — 전체 바인딩
- **[Git 워크플로 패널](/bluemux/ko/docs/git-workflow/)** — 분할에 띄워두면 유용한 탭 타입
