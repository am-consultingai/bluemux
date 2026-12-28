---
title: 保存与恢复布局
description: 为什么你的标签页能精确回到离开时的位置 — 哪怕服务器重启之后。
eyebrow: 工作区与终端
permalink: /zh-CN/docs/save-restore/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux 的核心理念是:在浏览器里关掉标签页不应该结束会话。两块东西一起工作:tmux 让 shell 持续运行,`~/.bluemux/workspaces.json` 记住布局。

## 哪些东西被持久化

在工作区里能看到的所有东西:

- 标签页及其顺序
- 窗格分割及其比例
- 每个标签页显示的内容 — Terminal、Codex、Diff、Web 浏览器
- 每个 shell 的工作目录
- 工作区分组、名称和顺序

`workspaces.json` 在每次布局变更时事务性更新,所以文件始终反映当前状态。磁盘文件结构见 [数据目录](/bluemux/zh-CN/docs/data-directory/)。

## 关闭浏览器

关闭标签页、刷新、合上笔记本盖。它们都不会终止会话。

每个 shell 都跑在专用的 `purple` socket 上的 tmux 会话里 — 与你个人的 `~/.tmux.conf` 完全隔离。一小时后再次打开 `http://localhost:28022`,WebSocket 会重新接入同一个 tmux 会话,重放回滚缓冲,把活跃 PTY 交还给 xterm.js。

不是恢复任何东西;是重新连接。

{% call callout('tip', '手机也一样') %}
同样适用于你的手机。关闭 PWA、锁定设备、明天再回来 — 仪表盘会重新接入,一切照旧。
{% endcall %}

## 服务器重启后的恢复

重启确实会杀掉 tmux 进程 — 它们也只是普通的操作系统进程。bluemux 在下次启动时处理:

1. **读取布局** — `workspaces.json` 描述了每个工作区、窗格和标签页。
2. **询问 Claude 对话** — 打开 bluemux 时,*要恢复上次的会话吗？* 会列出之前打开的 Claude 对话,无论是从菜单启动的,还是你输入 `claude` 启动的。可以全部恢复,也可以只恢复一部分;每个对话都会用 `claude --resume {sessionId}` 在原来的文件夹和标签页里继续。
3. **重建终端** — 普通终端会在你打开它的标签页时,在保存的工作目录中重新启动。

选择 **暂不** 不会丢失任何内容:这些标签页各自都会提供 **恢复对话**,下次启动时也会再次询问。选择 **不恢复** 则不再提示恢复这些对话,但它们仍会保留在会话列表中。重启前你已经退出的对话不会列出。

在 **设置 → 智能体 → 重启后的对话** 中,也可以设为不经询问全部重新打开,或者一个都不打开。

Claude 会以 bluemux 自己的选项恢复。你自己输入的选项(例如指定其他模型)不会被记住。

## 不会回来的东西

有几样东西无法持久化:

- **内存中的 shell 状态** — 你设置的环境变量、后台任务、思路一半的 REPL。
- **`claude` 之外的前台进程** — `vim` 缓冲区、`htop`、`docker logs -f`。shell 仍在同一个目录,但进程已不在。

这是 tmux 的标准契约:shell 活下来,但里面的进程不一定。

## 手动控制

通常不需要碰这些,以下是好奇用:

- tmux socket 名为 `purple`。用 `tmux -L bluemux ls` 查看。
- 会话命名为 `pt-{workspaceId}-{paneId}-{tabId}`。
- 在 bluemux 运行时编辑 `workspaces.json` 不安全 — 服务持有它并写入。

更深的细节(二进制协议、背压、JSONL 监视)见落地页的 [工作原理](/bluemux/#how)。

## 下一步

- **[工作区与分组](/bluemux/zh-CN/docs/workspaces-groups/)** — 每个工作区都保存了什么。
- **[标签页与窗格](/bluemux/zh-CN/docs/tabs-panes/)** — 每个标签页都保存了什么。
- **[浏览器支持](/bluemux/zh-CN/docs/browser-support/)** — 关于移动后台标签页和重连的已知注意事项。
