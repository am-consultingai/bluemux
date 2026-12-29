---
layout: layouts/doc.njk
title: Quickstart
description: Get bluemux running in under a minute with Node.js and tmux.
eyebrow: Getting Started
permalink: /docs/quickstart/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux is a web-native multiplexer that manages every Claude Code session on one dashboard, backed by `tmux` for persistence and built for use from both your desk and your phone.

## Before you start

You need two things on the machine that will host bluemux.

- **Node.js 20 or newer** — check with `node -v`.
- **tmux** — check with `tmux -V`. Any version 3.0+ is fine.

{% call callout('note', 'macOS / Linux only') %}
Windows is not officially supported. bluemux relies on `node-pty` and tmux, which don't run natively on Windows. WSL2 usually works but is outside our test matrix.
{% endcall %}

## Run it

One command. No global install required.

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

You'll see bluemux start on port `28022`. Open a browser:

```
http://localhost:28022
```

First launch walks you through the setup, with or [without a password](/bluemux/docs/security-auth/#no-password-on-this-computer), and creates your first workspace.

{% call callout('tip') %}
Prefer a persistent install? `pnpm add -g bluemux && bluemux` works the same way. Upgrades are one `pnpm up -g bluemux` away.
{% endcall %}

## Open a Claude session

From the dashboard:

1. Click **New tab** in any workspace.
2. Pick **Claude** (or just run `claude` in a plain terminal).
3. bluemux shows its status on the tab and the workspace, and notifies you when it finishes or needs you.

Your session now persists even if you close the browser — tmux keeps the process alive on the server. After a reboot, bluemux asks which of the open Claude conversations to restore.

## Reach it from your phone

By default bluemux only listens on `localhost`. For safe external access, use Tailscale Serve (WireGuard + automatic HTTPS, no port forwarding):

```bash
tailscale serve --bg 28022
```

Open `https://<machine>.<tailnet>.ts.net` on your phone, tap **Share → Add to Home Screen**, and bluemux becomes a PWA that receives Web Push notifications in the background.

See [Tailscale access](/bluemux/docs/tailscale/) for the full setup, or jump to [PWA setup](/bluemux/docs/pwa-setup/) for iOS and Android specifics.

## What's next

- **[Installation](/bluemux/docs/installation/)** — platform details, native macOS app, autostart.
- **[Browser support](/bluemux/docs/browser-support/)** — desktop and mobile compatibility matrix.
- **[First session](/bluemux/docs/first-session/)** — a guided tour of the dashboard.
- **[Keyboard shortcuts](/bluemux/docs/keyboard-shortcuts/)** — every binding in one table.
