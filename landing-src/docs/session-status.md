---
title: Session status
description: How bluemux knows whether Claude or Codex is working, waiting for you, or finished.
eyebrow: Claude Code & Codex
permalink: /docs/session-status/index.html
---
{% from "docs/callouts.njk" import callout %}

Every tab with Claude, and every Codex tab, tells you at a glance what it is doing, and its workspace adds it up: "1 needs you", "2 working", "1 finished". This page explains where those states come from.

## The four states

| State | Indicator | Meaning |
|---|---|---|
| **Idle** | none on the tab, gray ring in the sidebar | Claude is waiting for your next prompt. |
| **Busy** | spinner | Claude is processing — reading, editing, running tools. |
| **Needs input** | amber pulse | A permission prompt or question is waiting on you. |
| **Review** | purple pulse | Claude finished and there's something for you to check. |

A fifth value, **unknown**, briefly appears for tabs that were `busy` when the server restarted. It resolves on its own once bluemux can re-verify the session.

## Where the states come from

**Claude** writes a small file for each running session under `~/.claude/sessions/`, with its status and the terminal it runs in. bluemux reads these files, so it makes no difference whether you started Claude from bluemux or typed `claude` yourself. Older Claude versions that don't report a status there are followed through hooks instead, which only Claude started from bluemux has.

**Codex** reports through hooks that bluemux adds when it starts Codex.

"Review" means that Claude or Codex actually replied. If you press <kbd>Esc</kbd>, or run a command that has no reply, the tab goes back to idle without a notification.

A slower check every 30–60 seconds repairs missed changes, and notices sessions whose process was killed.

## After a server restart

A session that finished while bluemux was down shows up as **review**. Nothing that happened in the meantime sends a push; you're only notified about *new* events.

## Where the state shows up

- Workspace in the sidebar, in words; highlighted in amber while something needs you, unless it's the open one
- Dot on each tab
- Bell icon counts and the notification sheet
- Browser tab title (counts attention items)
- Web Push and desktop notifications for `needs-input` and `ready-for-review`

## How full Claude's context is

A number such as `312K` on a tab says how many tokens Claude's context holds, from 10% on. It turns amber at half full and red at 80%. A workspace shows its fullest Claude, for example `312K / 1M`.

Point at the number on a tab for the details: the context, and what the session has used so far (**in** is new input including cache writes, **cache** is input read again from the cache). After compacting, the number is gone until Claude's next reply. On the phone, tap the number in the list of tabs.

If you have limited the context with `/autocompact` (or `autoCompactWindow` in `~/.claude/settings.json`), colours and percentage count towards that limit. bluemux doesn't see a limit set elsewhere, for example in an environment variable. If Claude doesn't report the size of the context window, bluemux goes by the model.

You can turn the numbers off in **Settings → Agent → Show Context Size**.

## What's next

- **[Permission prompts](/bluemux/docs/permission-prompts/)** — what to do when a session needs you.
- **[Live session view](/bluemux/docs/live-session-view/)** — how Claude and Codex appear in a tab.
- **[First session](/bluemux/docs/first-session/)** — the dashboard tour, in context.
