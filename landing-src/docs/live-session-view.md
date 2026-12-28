---
title: Live session view
description: Claude runs in a terminal tab with live status; Codex tabs add a chat view with messages, tool calls, and prompts laid out as events.
eyebrow: Claude Code & Codex
permalink: /docs/live-session-view/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude and Codex both run in tmux on the server. What you see of them in the browser differs.

## Claude

Claude runs in a normal terminal tab, with its own interface. bluemux adds what a terminal can't show: the [status](/bluemux/docs/session-status/) on the tab and the workspace, and a notification when Claude finishes or needs you.

It makes no difference whether you start Claude from the new-tab menu or type `claude` in a shell.

## Codex tabs

A Codex tab replaces the raw terminal with a chat view of the same session:

| Type | What it shows |
|---|---|
| **User message** | Your prompt as a chat bubble. |
| **Assistant message** | The reply, rendered as Markdown. |
| **Tool call** | The tool name, key arguments, and the response. |
| **Permission prompt** | The options Codex offers, to answer with a click. |

New entries appear as Codex writes them. The view scrolls along while you're at the bottom and stays put when you scroll up; older entries load on demand.

The terminal is still there: on a desktop it sits below the chat, and you can switch the tab to **Terminal** in its mode menu. Switching doesn't restart anything.

{% call callout('tip', 'Jump to the input') %}
Press <kbd>⌘I</kbd> to focus the input bar at the bottom. To interrupt Codex, click the stop button in it.
{% endcall %}

## What's next

- **[Permission prompts](/bluemux/docs/permission-prompts/)** — how you're told, and where you answer.
- **[Session status](/bluemux/docs/session-status/)** — where the status comes from.
- **[Quick prompts & attachments](/bluemux/docs/quick-prompts-attachments/)** — what the input bar can do.
