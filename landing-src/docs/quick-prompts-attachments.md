---
title: Quick prompts & attachments
description: A saved prompt library, drag-drop images, file attachments, and a reusable message history — all from the input bar of Codex tabs.
eyebrow: Codex
permalink: /docs/quick-prompts-attachments/index.html
---
{% from "docs/callouts.njk" import callout %}

This page is about **Codex tabs**. Claude runs in a terminal tab and has its own input; on a desktop you can drop images onto that terminal.

The input bar under the chat view is more than a textarea. It's where saved prompts, attachments, and message history live, so the things you type ten times a day stop costing you ten typings a day.

## Quick prompts

Quick prompts are short, named entries stored in `~/.bluemux/quick-prompts.json`. They appear as chips below the input bar — one click puts the prompt in the input, ready to send.

Two built-ins ship out of the box and can be disabled at any time:

- **Commit**
- **Simplify**

Add your own from **Settings → Quick prompts**:

1. Click **Add prompt**.
2. Give it a name (the chip label) and a body (the text to insert).
3. Drag to reorder. Toggle off to hide without deleting.

Anything you type in the body is inserted as is — including multi-line prompts or templated requests like "Explain the file open in the editor and suggest one improvement."

## Drag and drop images

Drop an image file (PNG, JPG, WebP, etc.) anywhere on the input bar to attach it. bluemux uploads the file to a temp path on the server and inserts a reference into your prompt automatically.

You can also:

- **Paste** an image directly from the clipboard
- **Click the paperclip** to pick from a file dialog
- Attach **up to 20 files** per message

A thumbnail strip appears above the input while attachments are pending. Each thumbnail has an X to remove it before sending.

## Other file attachments

The same paperclip works for non-image files too — markdown, JSON, CSV, source files, anything. bluemux puts them in a temp directory and inserts the path so Codex can read them as part of the request.

This is the easiest way to share something Codex can't reach by itself, like a stack trace pasted from another machine or a config file from a different project.

## Mobile-friendly

Attachments and the paperclip are full-size on phones. Drop a screenshot from the iOS share sheet, or use the camera button (Android) to attach a photo straight from the camera roll.

The input bar reflows for narrow screens — the chips become a horizontal scroller, the textarea grows up to five lines before scrolling.

## Message history

Every prompt you've sent in a workspace is kept in a per-workspace history. To reuse one, open the **History** picker, a searchable list.

Old entries can be deleted from the picker. History is stored alongside other workspace data under `~/.bluemux/`, never sent off-machine.

## Keyboard

| Key | Action |
|---|---|
| <kbd>⌘I</kbd> | Focus the input from anywhere in the session view |
| <kbd>Enter</kbd> | Send |
| <kbd>⇧Enter</kbd> | Insert a newline |
| <kbd>Esc</kbd> | Leave the input bar and focus the terminal |

## What's next

- **[Live session view](/bluemux/docs/live-session-view/)** — where your prompts and the replies show up.
- **[Keyboard shortcuts](/bluemux/docs/keyboard-shortcuts/)** — the full binding table.
- **[Permission prompts](/bluemux/docs/permission-prompts/)** — what happens after you send a request that needs approval.
