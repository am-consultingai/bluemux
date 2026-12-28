---
title: Save & restore layouts
description: Why your tabs come back exactly where you left them, even after a server reboot.
eyebrow: Workspaces & Terminal
permalink: /docs/save-restore/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux is built around the idea that closing a tab in your browser shouldn't end a session. Two pieces work together: tmux keeps the shells running, and `~/.bluemux/workspaces.json` remembers the layout.

## What gets persisted

Anything you can see in a workspace:

- Tabs and their order
- Pane splits and their ratios
- What each tab shows — Terminal, Codex, Diff, Web browser
- Working directory of every shell
- Workspace groups, names, and order

`workspaces.json` is updated transactionally on every layout change, so the file always reflects the current state. See [Data directory](/bluemux/docs/data-directory/) for the on-disk file map.

## Closing the browser

Close the tab, refresh, or shut your laptop. None of it kills sessions.

Each shell lives in a tmux session on the dedicated `purple` socket — fully isolated from your personal `~/.tmux.conf`. Reopen `http://localhost:28022` an hour later and the WebSocket reattaches to the same tmux session, replays the scrollback, and hands the live PTY back to xterm.js.

You don't restore anything; you reconnect.

{% call callout('tip', 'Mobile too') %}
The same applies on your phone. Close the PWA, lock the device, come back tomorrow — the dashboard reattaches with everything in place.
{% endcall %}

## Recovering after a server reboot

A reboot does kill the tmux processes — they're just OS processes. bluemux handles this on next start:

1. **Read the layout** — `workspaces.json` describes every workspace, pane, and tab.
2. **Ask about Claude** — when you open bluemux, *Restore previous session?* lists the Claude conversations that were open, whether you started them from the menu or typed `claude`. Restore all or some of them; each continues with `claude --resume {sessionId}` in its own folder and tab.
3. **Recreate terminals** — a plain terminal starts again in its saved working directory when you open its tab.

Choose **Not now** and nothing is lost: each of those tabs offers **Restore conversation** itself, and the question comes back at the next start. **Don't restore** forgets them; they stay in the session list. A conversation you had left before the reboot isn't listed.

In **Settings → Agent → Conversations after a reboot** you can also have all of them reopened without a question, or none.

Claude is restored with bluemux's own options. Options you typed yourself, such as another model, aren't remembered.

## What doesn't come back

A handful of things can't be persisted:

- **In-memory shell state** — environment variables you set, background jobs, REPLs in the middle of a thought.
- **Foreground processes other than `claude`** — `vim` buffers, `htop`, `docker logs -f`. The shell is back in the same directory; the process is not.

This is the standard tmux contract: the shell survives, processes inside it don't necessarily.

## Manual control

You don't normally need to touch this, but for the curious:

- The tmux socket is named `purple`. Inspect with `tmux -L bluemux ls`.
- Sessions are named `pt-{workspaceId}-{paneId}-{tabId}`.
- Editing `workspaces.json` while bluemux is running is unsafe — the server holds it open and writes through.

For the deeper story (binary protocol, backpressure, JSONL watching) see [How it works](/bluemux/#how) on the landing page.

## What's next

- **[Workspaces & groups](/bluemux/docs/workspaces-groups/)** — what gets saved per workspace.
- **[Tabs & panes](/bluemux/docs/tabs-panes/)** — what gets saved per tab.
- **[Browser support](/bluemux/docs/browser-support/)** — known quirks around mobile background tabs and reconnects.
