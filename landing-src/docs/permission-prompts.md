---
title: Permission prompts
description: bluemux tells you on every device when Claude Code or Codex waits for your permission, so no task stalls unnoticed.
eyebrow: Claude Code & Codex
permalink: /docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude Code and Codex stop and wait when they need your permission, for example to run a command or write a file. bluemux makes sure you notice.

## How you're told

- The tab and its workspace switch to **needs input** (amber), and the workspace shows "1 needs you".
- With notifications on, your devices get a push, even if the browser is closed. Tapping it opens the tab that's waiting. While you have bluemux open in front of you on any device, no push is sent.

## Answering Claude

Claude asks in its terminal, so you answer there: with the number keys, or the arrow keys and <kbd>Enter</kbd>. On a phone, use the key bar below the terminal.

Once you've answered, the status goes back to **busy** by itself.

## Answering Codex

In a Codex tab the prompt appears in the chat view. Click an option to answer. If the options can't be read, switch the tab to **Terminal** and answer there.

{% call callout('tip', 'Approve from your phone') %}
Set up [Tailscale + PWA](/bluemux/docs/quickstart/#reach-it-from-your-phone) to get the push and answer away from your desk.
{% endcall %}

## What's next

- **[Session status](/bluemux/docs/session-status/)** — what **needs input** means and how it's detected.
- **[Web Push notifications](/bluemux/docs/web-push/)** — turn on alerts for each device.
- **[Browser support](/bluemux/docs/browser-support/)** — Web Push requirements (especially iOS Safari 16.4+).
