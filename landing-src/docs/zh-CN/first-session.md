---
title: 第一个会话
description: 仪表盘导览 — 从空白工作区到第一个正在运行并被监控的 Claude 会话。
eyebrow: 入门
permalink: /zh-CN/docs/first-session/index.html
---
{% from "docs/callouts.njk" import callout %}

假设 bluemux 已经在运行(还没有的话见 [快速开始](/bluemux/zh-CN/docs/quickstart/))。这页讲讲 UI 实际上能做什么,让最初几分钟少一点抽象感。

## 仪表盘

打开 `http://localhost:28022`,你会进入一个 **工作区**。把工作区想成一组相关标签页 — 一个用于你正在做 Claude 编码的项目,另一个用于你在写的文档,再一个用于临时 shell 工作。

布局:

- **左侧栏** — 工作区和会话、Claude 状态徽章、配额组件、笔记、统计
- **主区域** — 当前工作区内的窗格;每个窗格可以有多个标签页
- **顶栏** — 工作区名称、分割控制、设置

随时按 <kbd>⌘B</kbd> 切换侧边栏。在侧边栏中按 <kbd>⌘⇧B</kbd> 切换 工作区 / 会话 模式。

## 创建工作区

首次启动时会有一个默认工作区。再加一个:

1. 点击侧边栏中的 **+ Workspace**,或按 <kbd>⌘N</kbd>。
2. 选择一个文件夹。输入时会列出匹配的文件夹;按 <kbd>Tab</kbd> 可以像在终端里一样补全名称,以前用过的文件夹排在最上面。
3. **打开 Claude**(<kbd>Enter</kbd>)会在该文件夹中启动 Claude;**打开终端**(<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>Enter</kbd>)会打开一个普通 shell。

之后可以在侧边栏里拖动来重新排序和重命名工作区。

## 打开第一个标签页

工作区打开时只有这一个标签页。按 <kbd>⌘T</kbd> 或点击标签栏上的 **+** 按钮添加更多标签页。

选择要运行的内容:

- **Terminal** — 一个空白 shell。适合 `vim`、`docker`、脚本。
- **Claude** — 一个已经在运行 `claude` 的终端。

{% call callout('tip', '直接输入 claude 也行') %}
如果你在 Terminal 标签里自己运行 `claude`,bluemux 会注意到并以同样的方式显示它的状态。
{% endcall %}

## 阅读会话状态

在 **侧边栏** 里看一眼你的工作区。它会显示有多少会话在等你、正在运行或已经完成。每个标签页会显示下面其中一种状态:

| 状态 | 含义 |
|---|---|
| **Idle**(无圆点;侧边栏中为灰色圆环) | Claude 在等你输入。 |
| **Busy**(加载图标) | Claude 正在工作 — 读文件、运行工具。 |
| **Needs input**(琥珀色) | Claude 触发了权限提示或在问问题。 |
| **Review**(紫色) | 工作完成,Claude 已停下;有东西需要你检查。 |

转换几乎是即时的。检测原理见 [会话状态](/bluemux/zh-CN/docs/session-status/)。

## 响应权限提示

当 Claude 请求运行工具或修改文件时,标签页及其工作区会变成琥珀色。如果你开启了通知,而且没有任何屏幕正开着 bluemux,手机会提醒你。在 Claude 的终端里用数字键回答。详见 [权限提示](/bluemux/zh-CN/docs/permission-prompts/)。

## 分割与切换

跑起一个标签页之后,可以试试:

- <kbd>⌘D</kbd> — 把当前窗格向右分割
- <kbd>⌘⇧D</kbd> — 向下分割
- <kbd>⌘⌥←/→/↑/↓</kbd> — 在分割之间移动焦点
- <kbd>⌘⇧[</kbd> / <kbd>⌘⇧]</kbd> — 上一个 / 下一个标签页

完整列表见 [键盘快捷键](/bluemux/zh-CN/docs/keyboard-shortcuts/) 页面。

## 保存与恢复

关掉浏览器吧。你的标签页不会消失 — tmux 在服务端保持它们存活。一小时(或一周)之后刷新,bluemux 会恢复完全相同的布局,包括分割比例和工作目录。

即便服务器重启也能恢复:重启时,bluemux 会从 `~/.bluemux/workspaces.json` 读取保存的布局,在正确的目录下重启 shell,并询问要恢复哪些之前打开的 Claude 对话。

## 从手机上访问

运行:

```bash
tailscale serve --bg 28022
```

在手机上打开 `https://<machine>.<tailnet>.ts.net`,点 **分享 → 添加到主屏幕**,并允许通知权限。即使标签页已关闭,你也能在 **needs-input** 和 **review** 状态时收到推送提醒。

完整教程:[PWA 设置](/bluemux/zh-CN/docs/pwa-setup/) · [Web Push](/bluemux/zh-CN/docs/web-push/) · [Tailscale](/bluemux/zh-CN/docs/tailscale/)。

## 下一步

- **[键盘快捷键](/bluemux/zh-CN/docs/keyboard-shortcuts/)** — 所有按键绑定一览。
- **[浏览器支持](/bluemux/zh-CN/docs/browser-support/)** — 兼容性矩阵,特别是 iOS Safari 16.4+。
- 探索侧边栏:**笔记**(<kbd>⌘⇧E</kbd>)用于 AI 每日报告,**统计**(<kbd>⌘⇧U</kbd>)用于使用分析。
