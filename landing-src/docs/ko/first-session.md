---
title: 첫 세션
description: 대시보드 투어 — 빈 워크스페이스에서 Claude 세션을 만들고 모니터링하기까지.
eyebrow: 시작하기
permalink: /ko/docs/first-session/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux가 이미 실행 중입니다 (아니라면 [빠른 시작](/bluemux/ko/docs/quickstart/) 참고). 이 페이지는 UI가 실제로 무엇을 하는지 훑어서 처음 몇 분이 덜 낯설게 하는 것이 목표입니다.

## 대시보드

`http://localhost:28022`를 열면 **워크스페이스** 하나가 보입니다. 워크스페이스는 관련된 탭을 묶는 폴더 같은 개념입니다 — Claude로 코딩 중인 프로젝트 하나, 문서 쓰는 것 하나, 잡무용 쉘 하나 등으로 나누어 쓰면 좋습니다.

레이아웃:

- **좌측 사이드바** — 워크스페이스와 세션 목록, Claude 상태 배지, 사용량 위젯, 노트, 통계
- **중앙** — 현재 워크스페이스의 pane들, 각 pane은 여러 탭을 가질 수 있음
- **상단 바** — 워크스페이스 이름, 분할 컨트롤, 설정

사이드바는 <kbd>⌘B</kbd>로 토글. 사이드바 안에서 Workspace/Sessions 모드는 <kbd>⌘⇧B</kbd>로 전환합니다.

## 워크스페이스 만들기

첫 실행 시 기본 워크스페이스 하나가 주어집니다. 추가로 만들려면:

1. 사이드바의 **+ Workspace**를 클릭하거나 <kbd>⌘N</kbd>을 누릅니다
2. 폴더를 선택합니다. 입력하는 동안 일치하는 폴더가 목록에 표시됩니다. <kbd>Tab</kbd>을 누르면 터미널에서처럼 이름이 완성되고, 이전에 사용한 폴더는 맨 위에 나옵니다
3. **Claude 열기**(<kbd>Enter</kbd>)는 그 폴더에서 Claude를 시작하고, **터미널 열기**(<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>)는 일반 쉘을 엽니다

나중에 사이드바에서 드래그로 순서를 바꾸거나 이름을 수정할 수 있습니다.

## 첫 탭 열기

워크스페이스는 그 탭 하나만 있는 상태로 열립니다. <kbd>⌘T</kbd> 또는 탭 바의 **+** 버튼으로 탭을 더 추가하세요.

실행할 항목을 선택:

- **Terminal** — 빈 쉘. `vim`, `docker`, 스크립트에 유용
- **Claude** — `claude`가 이미 실행 중인 터미널

{% call callout('tip', 'claude를 직접 입력해도 됩니다') %}
Terminal 탭에서 `claude`를 직접 실행해도 bluemux가 감지해서 똑같이 상태를 보여줍니다.
{% endcall %}

## 세션 상태 읽기

**사이드바**에서 워크스페이스를 보세요. 입력이 필요한 세션, 작업 중인 세션, 완료된 세션이 몇 개인지 알려줍니다. 각 탭에는 다음 중 하나가 표시됩니다:

| 상태 | 의미 |
|---|---|
| **Idle** (점 없음, 사이드바에서는 회색 고리) | Claude가 입력을 기다리는 중 |
| **Busy** (스피너) | Claude가 작업 중 — 파일 읽기, 툴 실행 등 |
| **Needs input** (호박색) | 권한 프롬프트나 질문을 기다림 |
| **Review** (퍼플) | 작업 완료, 확인할 것이 있음 |

전환은 거의 실시간입니다. 탐지 원리는 [세션 상태](/bluemux/ko/docs/session-status/) 참고.

## 권한 프롬프트 응답

Claude가 도구 실행이나 파일 편집 권한을 요청하면 탭과 워크스페이스가 호박색으로 바뀝니다. 알림을 켜두었고 어떤 화면에도 bluemux가 열려 있지 않다면 휴대폰으로 알림이 옵니다. Claude의 터미널에서 숫자 키로 응답하세요. 자세한 내용은 [권한 프롬프트](/bluemux/ko/docs/permission-prompts/) 참고.

## 분할과 전환

탭이 하나 열렸다면 시도해보세요:

- <kbd>⌘D</kbd> — 현재 pane을 오른쪽으로 분할
- <kbd>⌘⇧D</kbd> — 아래로 분할
- <kbd>⌘⌥←/→/↑/↓</kbd> — 분할된 pane 간 포커스 이동
- <kbd>⌘⇧[</kbd> / <kbd>⌘⇧]</kbd> — 이전/다음 탭

전체 목록은 [키보드 단축키](/bluemux/ko/docs/keyboard-shortcuts/)에서.

## 저장과 복원

브라우저를 닫아도 탭은 사라지지 않습니다 — tmux가 서버에서 계속 유지합니다. 한 시간 후든 일주일 후든 다시 들어오면 정확한 레이아웃(분할 비율, 작업 디렉토리 포함)이 복원됩니다.

서버 재부팅도 복구됩니다: 시작 시 bluemux가 `~/.bluemux/workspaces.json`에서 레이아웃을 읽어 쉘을 올바른 디렉토리에서 재실행하고, 열려 있던 Claude 대화 중 무엇을 복원할지 물어봅니다.

## 휴대폰에서 접근

실행:

```bash
tailscale serve --bg 28022
```

휴대폰에서 `https://<machine>.<tailnet>.ts.net`를 열고 **공유 → 홈 화면에 추가**, 알림 권한 허용. 이제 탭이 닫힌 상태에서도 **needs-input**과 **review** 상태에 대한 푸시 알림이 옵니다.

자세한 안내: [PWA 설정](/bluemux/ko/docs/pwa-setup/) · [Web Push](/bluemux/ko/docs/web-push/) · [Tailscale](/bluemux/ko/docs/tailscale/).

## 다음으로

- **[키보드 단축키](/bluemux/ko/docs/keyboard-shortcuts/)** — 전체 바인딩 한눈에
- **[브라우저 지원](/bluemux/ko/docs/browser-support/)** — 특히 iOS Safari 16.4+ 요구사항
- 사이드바 탐험: **노트** (<kbd>⌘⇧E</kbd>) — AI 데일리 리포트, **통계** (<kbd>⌘⇧U</kbd>) — 사용량 분석
