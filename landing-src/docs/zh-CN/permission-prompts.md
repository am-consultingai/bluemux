---
title: 权限提示
description: Claude Code 或 Codex 等待你授权时,bluemux 会在你的每台设备上提醒你,不让任务悄悄停在那里。
eyebrow: Claude Code & Codex
permalink: /zh-CN/docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude Code 和 Codex 需要你授权时会停下来等待,例如运行命令或写入文件之前。bluemux 确保你能注意到。

## 你会怎样收到提醒

- 标签及其工作区会切换到 **needs input**(琥珀色),工作区上显示 "1 个等待您"。
- 开启通知后,即使浏览器已关闭,你的设备也会收到推送。点击推送会打开正在等待的标签。只要你正在任何一台设备上看着 bluemux,就不会发送推送。

## 回答 Claude

Claude 在它的终端里提问,所以你也在那里回答:用数字键,或者用方向键加 <kbd>Enter</kbd>。在手机上,使用终端下方的按键栏。

回答之后,状态会自动回到 **busy**。

## 回答 Codex

在 Codex 标签里,提示显示在聊天视图中,点击选项即可回答。如果读取不到选项,把标签切换到 **Terminal**,在那里回答。

{% call callout('tip', '用手机批准') %}
配置好 [Tailscale + PWA](/bluemux/zh-CN/docs/quickstart/),不在桌前也能收到推送并回答。
{% endcall %}

## 下一步

- **[会话状态](/bluemux/zh-CN/docs/session-status/)** — **needs input** 的含义和检测方式。
- **[Web Push 通知](/bluemux/zh-CN/docs/web-push/)** — 为每台设备开启提醒。
- **[浏览器支持](/bluemux/zh-CN/docs/browser-support/)** — Web Push 要求(尤其 iOS Safari 16.4+)。
