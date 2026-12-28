---
title: First session
description: A guided tour of the dashboard — from a blank workspace to your first Claude session, running and monitored.
eyebrow: Getting Started
permalink: /docs/first-session/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux is already running (if not, see [Quickstart](/bluemux/docs/quickstart/)). This page walks through what the UI actually does so the first few minutes feel less abstract.

## The dashboard

When you open `http://localhost:28022` you land on a **workspace**. Think of a workspace as a folder of related tabs — one for the project you're Claude-coding, another for the docs you're writing, another for ad-hoc shell work.

The layout:

- **Left sidebar** — workspaces and sessions, Claude status badges, rate-limit widget, notes, stats
- **Main area** — panes inside the current workspace; each pane can have multiple tabs
- **Top bar** — workspace name, split controls, settings

Toggle the sidebar any time with <kbd>⌘B</kbd>. Switch Workspace/Sessions mode in the sidebar with <kbd>⌘⇧B</kbd>.

## Create a workspace

First run gives you one default workspace. To add another:

1. Click **+ Workspace** in the sidebar, or press <kbd>⌘N</kbd>.
2. Choose a folder. Matching folders are listed while you type; <kbd>Tab</kbd> completes the name as in a terminal, and folders you used before are at the top.
3. **Open Claude** (<kbd>Enter</kbd>) starts Claude there; **Open terminal** (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>) opens a plain shell.

You can reorder and rename workspaces later by dragging in the sidebar.

## Open your first tab

The workspace opens with that one tab. Add more with <kbd>⌘T</kbd> or the **+** button on the tab bar.

Pick what it should run:

- **Terminal** — a blank shell. Good for `vim`, `docker`, scripts.
- **Claude** — a terminal with `claude` already running.

{% call callout('tip', 'Typing claude works too') %}
If you run `claude` yourself in a Terminal tab, bluemux notices and shows its status the same way.
{% endcall %}

## Read the session status

Look at your workspace in the **sidebar**. It says how many sessions need you, are working, or have finished. Each tab shows one of these:

| State | Meaning |
|---|---|
| **Idle** (no dot; a gray ring in the sidebar) | Claude is waiting for your input. |
| **Busy** (spinner) | Claude is working — reading files, running tools. |
| **Needs input** (amber) | Claude hit a permission prompt or asked a question. |
| **Review** (purple) | Work done, Claude stopped; there's something to check. |

Transitions are near-instant. See [Session status](/bluemux/docs/session-status/) for how this is detected.

## Respond to a permission prompt

When Claude asks to run a tool or edit a file, the tab and its workspace turn amber. If you've turned notifications on and bluemux isn't open on any screen, your phone tells you. Answer in Claude's terminal with the number keys. More in [Permission prompts](/bluemux/docs/permission-prompts/).

## Split and switch

Once you have a tab running, try:

- <kbd>⌘D</kbd> — split the current pane to the right
- <kbd>⌘⇧D</kbd> — split downward
- <kbd>⌘⌥←/→/↑/↓</kbd> — move focus between splits
- <kbd>⌘⇧[</kbd> / <kbd>⌘⇧]</kbd> — previous / next tab

Full list on the [Keyboard shortcuts](/bluemux/docs/keyboard-shortcuts/) page.

## Save and restore

Close the browser. Your tabs don't go anywhere — tmux holds them open on the server. Refresh in an hour (or a week) and bluemux restores the exact layout, including split ratios and working directories.

Even a server reboot is recoverable: on restart, bluemux reads the saved layout from `~/.bluemux/workspaces.json`, relaunches shells in the right directories, and asks which of the open Claude conversations to restore.

## Reach it from your phone

Run:

```bash
tailscale serve --bg 28022
```

On your phone, open `https://<machine>.<tailnet>.ts.net`, tap **Share → Add to Home Screen**, and grant notification permission. You now get push alerts for **needs-input** and **review** states even when the tab is closed.

Full walkthrough: [PWA setup](/bluemux/docs/pwa-setup/) · [Web Push](/bluemux/docs/web-push/) · [Tailscale](/bluemux/docs/tailscale/).

## What's next

- **[Keyboard shortcuts](/bluemux/docs/keyboard-shortcuts/)** — every binding in one table.
- **[Browser support](/bluemux/docs/browser-support/)** — compatibility matrix, especially iOS Safari 16.4+.
- Explore the sidebar: **Notes** (<kbd>⌘⇧E</kbd>) for the AI daily report, **Stats** (<kbd>⌘⇧U</kbd>) for usage analytics.
