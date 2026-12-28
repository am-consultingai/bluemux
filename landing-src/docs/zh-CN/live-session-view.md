---
title: 实时会话视图
description: Claude 在终端标签里运行,并实时显示状态;Codex 标签另有聊天视图,把消息、工具调用和提示按事件排列。
eyebrow: Claude Code & Codex
permalink: /zh-CN/docs/live-session-view/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude 和 Codex 都在服务器上的 tmux 里运行,只是在浏览器里看到的样子不同。

## Claude

Claude 在普通的终端标签里运行,用的是它自己的界面。bluemux 补上终端显示不了的东西:标签和工作区上的[状态](/bluemux/zh-CN/docs/session-status/),以及 Claude 完成或需要你时的通知。

从新标签菜单启动 Claude,还是在 shell 里输入 `claude`,效果都一样。

## Codex 标签

Codex 标签用聊天视图代替原始终端,显示的是同一个会话:

| 类型 | 显示 |
|---|---|
| **用户消息** | 你的提示,以聊天气泡呈现。 |
| **Assistant 消息** | 回复内容,以 Markdown 渲染。 |
| **工具调用** | 工具名、关键参数和响应。 |
| **权限提示** | Codex 提供的选项,点一下即可回答。 |

Codex 每写入一条新内容,视图就会显示出来。停在底部时视图会跟着滚动,向上滚动后则停在原处;更早的内容按需加载。

终端仍然在:在桌面上它位于聊天视图下方,你也可以在标签的模式菜单里切换到 **Terminal**。切换不会重启任何东西。

{% call callout('tip', '跳到输入框') %}
按 <kbd>⌘I</kbd> 即可聚焦底部的输入栏。要中断 Codex,点击输入栏里的停止按钮。
{% endcall %}

## 下一步

- **[权限提示](/bluemux/zh-CN/docs/permission-prompts/)** — 你会怎样收到提醒,又在哪里回答。
- **[会话状态](/bluemux/zh-CN/docs/session-status/)** — 状态从哪里来。
- **[快捷提示与附件](/bluemux/zh-CN/docs/quick-prompts-attachments/)** — 输入栏能做什么。
