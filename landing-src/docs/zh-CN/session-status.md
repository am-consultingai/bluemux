---
title: 会话状态
description: bluemux 如何知道 Claude 或 Codex 是在工作、在等你,还是已经完成。
eyebrow: Claude Code & Codex
permalink: /zh-CN/docs/session-status/index.html
---
{% from "docs/callouts.njk" import callout %}

每个运行 Claude 的标签和每个 Codex 标签都让你一眼看出它在做什么,所在的工作区则汇总显示:"1 个等待您"、"2 个运行中"、"1 个已完成"。本页解释这些状态从哪来。

## 四种状态

| 状态 | 指示 | 含义 |
|---|---|---|
| **Idle** | 标签上无标记,侧边栏中为灰色圆环 | Claude 在等待你的下一条提示。 |
| **Busy** | 加载图标 | Claude 在处理 — 读、改、跑工具。 |
| **Needs input** | 琥珀色脉冲 | 有权限提示或问题在等你回应。 |
| **Review** | 紫色脉冲 | Claude 完成了,有东西需要你检查。 |

第五个值 **unknown** 会短暂出现在那些服务器重启时还在 `busy` 状态的标签上。一旦 bluemux 能够重新校验,它会自行解析。

## 状态从哪来

**Claude** 会为每个运行中的会话在 `~/.claude/sessions/` 下写一个小文件,记录它的状态和所在的终端。bluemux 读取这些文件,所以无论你是从 bluemux 启动 Claude,还是自己输入 `claude`,效果都一样。对于不在那里报告状态的较旧 Claude 版本,bluemux 改为通过 hook 跟踪,而只有从 bluemux 启动的 Claude 才带有这些 hook。

**Codex** 通过 hook 报告状态,这些 hook 由 bluemux 在启动 Codex 时添加。

"Review" 表示 Claude 或 Codex 确实给出了回复。如果你按下 <kbd>Esc</kbd>,或者运行了没有回复的命令,标签会回到 idle,不发通知。

另有一项较慢的检查每 30–60 秒运行一次,补上漏掉的变化,并发现进程已被杀掉的会话。

## 服务器重启之后

在 bluemux 关闭期间完成的会话会显示为 **review**。这期间发生的事都不会触发推送;只有*新的*事件才会通知你。

## 状态出现在哪

- 侧边栏中的工作区,以文字显示;有会话需要你时以琥珀色突出显示,当前打开的工作区除外
- 每个标签上的圆点
- 铃铛图标计数和通知面板
- 浏览器标签页标题(计入需关注项)
- 针对 `needs-input` 和 `ready-for-review` 的 Web Push 与桌面通知

## 下一步

- **[权限提示](/bluemux/zh-CN/docs/permission-prompts/)** — 会话需要你时该怎么做。
- **[实时会话视图](/bluemux/zh-CN/docs/live-session-view/)** — Claude 和 Codex 在标签里如何呈现。
- **[第一个会话](/bluemux/zh-CN/docs/first-session/)** — 在上下文中浏览仪表盘。
