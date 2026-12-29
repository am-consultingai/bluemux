---
title: 安全与认证
description: bluemux 如何保护你的仪表盘 — scrypt 哈希密码、纯本地数据、外部访问走 HTTPS。
eyebrow: 移动与远程
permalink: /zh-CN/docs/security-auth/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux 是自托管的,完全留在你的机器上。没有外部服务、没有遥测、没有云端账户。下面只描述真正用来守护仪表盘的那几块东西。

## 密码设置

第一次通过 `localhost` 打开 bluemux 时,引导界面会让你选择使用密码,还是[在这台电脑上不使用密码](#在这台电脑上不使用密码)。在其他地址打开时,始终要求设置密码。设好密码之后:

- 密码用 **scrypt** 哈希(随机 16 字节盐、64 字节派生密钥)。
- 哈希以 `scrypt:{salt}:{hash}` 形式写入 `~/.bluemux/config.json` — 明文从不存储。
- 同时生成一个独立的 `authSecret`(随机 hex)存放在旁边。bluemux 用它对登录后签发的会话 cookie 签名。

之后访问时显示登录界面,用 `crypto.timingSafeEqual` 把密码与存储的哈希比对。

{% call callout('note', '密码长度') %}
最小长度很短(4 字符)以免本地设置被打扰。如果你把 bluemux 暴露到 tailnet 或别处,选个更强的。失败登录每个进程每 15 分钟限制 16 次。
{% endcall %}

## 在这台电脑上不使用密码

如果你只在运行 bluemux 的电脑上使用它,可以不设密码:首次启动时选择 **仅在这台电脑上使用，不设密码**,或者之后打开 **设置 → 认证 → 在这台电脑上不使用密码**。之后,通过 `localhost` 或 `127.0.0.1` 打开的页面会自动登录。

- **任何能使用这台电脑的人**都可以打开 bluemux 及其终端,包括登录到这台电脑的其他用户。
- **其他设备**仍然需要密码。如果你没有设置密码,其他设备就无法进入,而且在设置密码之前,bluemux 也不能对网络开放。已有的密码会保留,只在通过其他地址打开时才需要输入。

{% call callout('warning', '不要与隧道或反向代理一起使用') %}
经由同一台电脑上的隧道或代理传来的请求,看起来就像是你自己发出的。bluemux 能通过它们添加的 header 识别出其中大多数,并要求输入密码;但如果某个隧道或代理不添加任何 header,又把 `localhost` 作为地址传过来,所有人就都能进入。
{% endcall %}

进不去了,比如因为你无法使用 `localhost`?在环境变量中设置 `INIT_PASSWORD=<密码>`,启动一次 bluemux。在下次启动之前,它都接受这个密码,你可以趁此在设置中设好密码。如果从其他设备访问,请同时设置 `HOST=tailscale` 或 `HOST=lan`。

## 重置密码

忘了?只要有主机的 shell 访问权限就够:

```bash
rm ~/.bluemux/config.json
```

重启 bluemux(`pnpm start`、`git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh`,或者你启动的方式),引导界面再次出现,可以选新密码。

这会清掉同一文件中存放的其他设置(主题、语言、字体大小、通知开关等)。工作区和标签页存放在 `workspaces.json` 和 `workspaces/` 目录下,布局不受影响。

## 来自其他网站的请求

同一台电脑上其他端口的页面调用 bluemux 时,浏览器也会带上会话 cookie。所以 bluemux 会检查请求来自哪里:WebSocket 连接和所有会改动内容的请求,只接受来自 bluemux 自己页面的。CLI 和 hook 则使用 token。

其他网站也无法在自己的页面中(以框架形式)嵌入 bluemux。

如果反向代理转发主机名时不带端口(nginx 的 `$host` 就是这样),就只会比较名称,同一名称下的其他服务可能会被放行。请使用 `$http_host`。

完成初始设置之前,只有通过 `localhost`、IP 地址或 `.ts.net` 名称打开 bluemux 才能进行设置。如果服务器启动时带有 `INIT_PASSWORD`,用该密码登录后,在任何地址都可以完成设置。

## 从终端打开的文件

终端输出的内容不可信,所以 <kbd>Ctrl</kbd> + 单击只会打开固定几种类型的文件;任何可能运行的文件都只会在所在文件夹中显示。网页(`html`)也在可打开之列,其中的脚本会在你的浏览器中运行,就像你下载的任何网页一样。见 [编辑器集成](/bluemux/zh-CN/docs/editor-integration/)。

## 外部访问的 HTTPS

默认绑到 `localhost`,通过纯 HTTP 提供。在同一台机器上没问题 — 但只要从另一台设备访问 bluemux,就该走 HTTPS。

- **Tailscale Serve** 是推荐路径:WireGuard 加密 + 自动 Let's Encrypt 证书。见 [Tailscale 访问](/bluemux/zh-CN/docs/tailscale/)。
- **反向代理**(Nginx、Caddy 等)也行,只要正确转发 WebSocket 的 `Upgrade` 和 `Connection` header 以及原始的 `Host`。

iOS Safari 还要求 HTTPS 才能装 PWA 和注册 Web Push。见 [PWA 设置](/bluemux/zh-CN/docs/pwa-setup/) 和 [Web Push](/bluemux/zh-CN/docs/web-push/)。

## `~/.bluemux/` 里有什么

一切都在本地。敏感文件的权限是 `0600`。

| 文件 | 内容 |
|---|---|
| `config.json` | scrypt 密码哈希、会话密钥、应用偏好 |
| `workspaces.json` + `workspaces/` | 工作区列表与每个工作区的窗格 / 标签页布局 |
| `vapid-keys.json` | Web Push VAPID 密钥对(自动生成) |
| `push-subscriptions.json` | 各设备的推送订阅 |
| `cli-token` | hook / CLI 与本地服务通信的共享 token |
| `pmux.lock` | 单实例锁(`pid`、`port`、`startedAt`、`procId`) |
| `logs/` | 滚动的 pino 日志文件 |

完整清单和重置表见仓库内的 [docs/DATA-DIR.md](https://github.com/am-consultingai/bluemux/blob/main/docs/DATA-DIR.md)。

## 没有遥测

bluemux 自己不发起任何外部请求。它发起的网络调用只有:

- 你订阅的 Web Push 通知,通过 OS 推送服务发送。
- Claude CLI 自己做的事 — 那是你和 Anthropic 之间的事,与 bluemux 无关。

代码和会话数据从不离开你的机器。

## 下一步

- **[Tailscale 访问](/bluemux/zh-CN/docs/tailscale/)** — 通向外部 HTTPS 的安全路径。
- **[PWA 设置](/bluemux/zh-CN/docs/pwa-setup/)** — 处理好认证之后,装到主屏幕。
- **[Web Push 通知](/bluemux/zh-CN/docs/web-push/)** — 后台提醒。
