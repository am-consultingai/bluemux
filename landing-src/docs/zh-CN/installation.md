---
title: 安装
description: 安装方式 — npx、全局安装、macOS 原生应用,或从源码运行。
eyebrow: 入门
permalink: /zh-CN/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

如果你按 [快速开始](/bluemux/zh-CN/docs/quickstart/) 跑了 `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` 就够用了,本页可以跳过。这页面是给那些想要永久安装、桌面应用,或者从源码运行的人看的。

## 系统要求

- **macOS 13+ 或 Linux** — 不支持 Windows。WSL2 通常能用,但不在我们的测试范围。
- **[Node.js](https://nodejs.org) 20 或更新版本** — 用 `node -v` 检查。
- **[tmux](https://github.com/tmux/tmux)** — 任何 3.0 以上版本均可。

## 安装方式

### npx(无需安装)

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

首次运行时下载 bluemux 并缓存到 `~/.npm/_npx/`。最适合用来体验,或在远程机器上临时运行。每次运行都使用最新发布的版本。

### 全局安装

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

pnpm 和 yarn 用法相同(`pnpm add -g bluemux` / `yarn global add bluemux`)。后续启动更快,因为不需要再解析依赖。用 `cd ~/bluemux && git pull && ./setup.sh` 升级。

为了简短,二进制文件还有一个别名 `pmux`。

### macOS 原生应用

从 [Releases](https://github.com/am-consultingai/bluemux/releases/latest) 下载最新的 `.dmg` — 同时提供 Apple Silicon 和 Intel 版本。内置自动更新。

应用打包了 Node、tmux 和 bluemux 服务端,并加入了:

- 显示服务状态的菜单栏图标
- 原生通知(独立于 Web Push)
- 登录时自动启动(在 **设置 → 通用** 中切换)

### 从源码运行

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

开发模式(支持热重载):

```bash
pnpm dev
```

## 端口与环境变量

bluemux 监听 **28022**(web + ssh,纯属玩梗)。用 `PORT` 覆盖:

```bash
PORT=9000 bluemux
```

日志通过 `LOG_LEVEL`(默认 `info`)控制,`LOG_LEVELS` 用于按模块单独覆盖:

```bash
LOG_LEVEL=debug bluemux
# 只对 Claude hook 模块开启 debug
LOG_LEVELS=hooks=debug bluemux
# 同时对多个模块设置
LOG_LEVELS=hooks=debug,status=warn bluemux
```

可用级别:`trace` · `debug` · `info` · `warn` · `error` · `fatal`。未在 `LOG_LEVELS` 中列出的模块会回退到 `LOG_LEVEL`。

完整列表见 [端口与环境变量](/bluemux/zh-CN/docs/ports-env-vars/)。

## 开机自启动

{% call callout('tip', '最简单的做法') %}
如果你用的是 macOS 原生应用,启用 **设置 → 通用 → 登录时启动** 即可。无需写任何脚本。
{% endcall %}

在使用 systemd 的 Linux 和 WSL 中,一条命令就能搞定。它需要全局安装,不能用 `npx`。如果用的是源码检出,请先运行 `pnpm build`,并用 `node bin/bluemux.js` 代替 `bluemux`:

```bash
bluemux service install
```

之后 bluemux 会随电脑启动,注销后也会继续运行。如果运行命令时设置了 `PORT` 和 `HOST`,它们会被保存下来。重启或停止该服务时,你的终端会继续运行。

在 WSL 中,这条命令还会把一个小脚本 `bluemux-<distribution>.vbs` 放进 Windows 的“启动”文件夹。WSL 不会自行启动,也不会一直开着,所以这个脚本会在你登录 Windows 时在后台打开 WSL。

| 命令 | 作用 |
|---|---|
| `bluemux service status` | 显示是否已安装、是否在运行 |
| `bluemux service uninstall` | 撤销安装;终端和数据会保留 |
| `systemctl --user restart bluemux` | 重启 bluemux |

升级 bluemux 或切换到另一个 Node.js 版本后,请重新运行 `bluemux service install`。它会重启 bluemux,并保留已保存的 `PORT` 和 `HOST`。执行 `wsl --shutdown` 后,请打开“启动”文件夹中的脚本,或重新登录 Windows。

在 macOS 上如果不用原生应用,可以用 launchd 包装 `bluemux`。

## 升级

| 方式 | 命令 |
|---|---|
| npx | 自动(每次运行都是最新) |
| 全局 npm | `cd ~/bluemux && git pull && ./setup.sh` |
| macOS 应用 | 自动(启动时检查更新) |
| 从源码 | `git pull && pnpm install && pnpm start` |

## 卸载

```bash
bluemux service uninstall         # 如果设置了开机自启动
npm uninstall -g bluemux          # 或 pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # 清除设置和会话数据
```

原生应用直接拖到回收站即可。`~/.bluemux/` 下到底放了什么,见 [数据目录](/bluemux/zh-CN/docs/data-directory/)。
