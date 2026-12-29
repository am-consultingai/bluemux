---
title: 安裝
description: 各種安裝方式 — npx、全域安裝、macOS 原生 App，或從原始碼建置。
eyebrow: 開始上手
permalink: /zh-TW/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

如果你已經透過 [快速開始](/bluemux/zh-TW/docs/quickstart/) 執行了 `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` 並且足夠用了，那就到此為止。本頁是給想要永久安裝、桌面應用程式，或是從原始碼執行的人。

## 系統需求

- **macOS 13+ 或 Linux** — 不支援 Windows。WSL2 通常可以運作，但不在測試範圍內。
- **[Node.js](https://nodejs.org) 20 或更新版本** — 用 `node -v` 檢查。
- **[tmux](https://github.com/tmux/tmux)** — 任何 3.0+ 版本皆可。

## 安裝方式

### npx（免安裝）

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

第一次執行時會下載 bluemux 並快取到 `~/.npm/_npx/`。最適合用來嘗試或在遠端機器上臨時執行，每次執行都會使用最新發行版。

### 全域安裝

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

pnpm 與 yarn 同樣可用（`pnpm add -g bluemux` / `yarn global add bluemux`）。後續啟動會更快，因為不需要再解析。升級指令是 `cd ~/bluemux && git pull && ./setup.sh`。

執行檔也可用 `pmux` 這個簡短別名。

### macOS 原生 App

從 [Releases](https://github.com/am-consultingai/bluemux/releases/latest) 下載最新的 `.dmg` — 同時提供 Apple Silicon 與 Intel 版本，內建自動更新。

這個 App 內建了 Node、tmux 和 bluemux 伺服器，並另外提供：

- 顯示伺服器狀態的選單列圖示
- 原生通知（與 Web Push 是分開的）
- 登入時自動啟動（在 **設定 → 一般** 切換）

### 從原始碼執行

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

開發模式（熱重載）：

```bash
pnpm dev
```

## 連接埠與環境變數

bluemux 監聽 **28022**（取自 web + ssh，純屬玩笑）。可透過 `PORT` 覆寫：

```bash
PORT=9000 bluemux
```

日誌等級由 `LOG_LEVEL`（預設 `info`）控制，並可透過 `LOG_LEVELS` 對個別模組覆寫：

```bash
LOG_LEVEL=debug bluemux
# 只對 Claude hook 模組除錯
LOG_LEVELS=hooks=debug bluemux
# 一次調整多個模組
LOG_LEVELS=hooks=debug,status=warn bluemux
```

可用等級：`trace` · `debug` · `info` · `warn` · `error` · `fatal`。未在 `LOG_LEVELS` 列出的模組會回退到 `LOG_LEVEL`。

完整清單請見 [連接埠與環境變數](/bluemux/zh-TW/docs/ports-env-vars/)。

## 開機自動啟動

{% call callout('tip', '最簡單的方式') %}
若使用 macOS App，啟用 **設定 → 一般 → 登入時啟動** 即可，不需要寫任何指令稿。
{% endcall %}

在使用 systemd 的 Linux 與 WSL 中，只要一行指令。它需要全域安裝，不能用 `npx`。若使用原始碼 checkout，請先執行 `pnpm build`，並以 `node bin/bluemux.js` 取代 `bluemux`：

```bash
bluemux service install
```

之後 bluemux 會隨電腦啟動，登出後也會繼續執行。如果執行指令時已設定 `PORT` 與 `HOST`，這些值會儲存下來。重新啟動或停止這個服務時，你的終端機會繼續執行。

在 WSL 中，這個指令還會把一個小指令稿 `bluemux-<distribution>.vbs` 放進 Windows 的「啟動」資料夾。WSL 不會自行啟動，也不會一直開著，所以這個指令稿會在你登入 Windows 時於背景開啟 WSL。

| 指令 | 作用 |
|---|---|
| `bluemux service status` | 顯示是否已安裝、是否執行中 |
| `bluemux service uninstall` | 移除這個服務；終端機與資料會保留 |
| `systemctl --user restart bluemux` | 重新啟動 bluemux |

更新 bluemux 或切換到另一個 Node.js 版本後，請重新執行 `bluemux service install`。它會重新啟動 bluemux，並保留已儲存的 `PORT` 與 `HOST`。執行 `wsl --shutdown` 後，請開啟「啟動」資料夾中的指令稿，或重新登入 Windows。

在 macOS 上若不使用 App，可用 launchd 包裝 `bluemux`。

## 更新

| 安裝方式 | 指令 |
|---|---|
| npx | 自動（每次執行都是最新版） |
| 全域 npm | `cd ~/bluemux && git pull && ./setup.sh` |
| macOS App | 自動（啟動時更新） |
| 從原始碼 | `git pull && pnpm install && pnpm start` |

## 解除安裝

```bash
bluemux service uninstall         # 若已設定開機自動啟動
npm uninstall -g bluemux          # 或 pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # 清除設定與工作階段資料
```

原生 App 直接拖到垃圾桶即可。`~/.bluemux/` 內到底儲存了什麼，請見 [資料目錄](/bluemux/zh-TW/docs/data-directory/)。
