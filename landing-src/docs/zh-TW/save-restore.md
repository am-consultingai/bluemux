---
title: 儲存與還原版面
description: 為什麼即使伺服器重啟，分頁也會回到你離開時的位置。
eyebrow: 工作區與終端機
permalink: /zh-TW/docs/save-restore/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux 的核心理念之一就是：在瀏覽器關閉一個分頁不應該結束工作階段。兩個機制協同運作 — tmux 維持 shell 持續運行，而 `~/.bluemux/workspaces.json` 記住版面配置。

## 哪些東西會被保留

任何在工作區看得見的內容：

- 分頁與其順序
- 窗格分割與比例
- 每個分頁顯示的內容 — Terminal、Codex、Diff、Web browser
- 每個 shell 的工作目錄
- 工作區群組、名稱與順序

`workspaces.json` 會在每次版面變更時以交易方式更新，因此檔案永遠反映目前狀態。完整的磁碟檔案地圖請見 [資料目錄](/bluemux/zh-TW/docs/data-directory/)。

## 關閉瀏覽器

關掉分頁、重新整理、闔上筆電 — 都不會結束工作階段。

每個 shell 都活在 `purple` 專屬 socket 上的 tmux 工作階段裡，與你個人的 `~/.tmux.conf` 完全隔離。一小時後再打開 `http://localhost:28022`，WebSocket 會重新連到同一個 tmux 工作階段，重播 scrollback，把仍在運作的 PTY 交還給 xterm.js。

你不是在還原任何東西，而是在重新連線。

{% call callout('tip', '手機也一樣') %}
手機上同樣適用。關掉 PWA、鎖屏、隔天再回來 — 儀表板會帶著一切重新連上。
{% endcall %}

## 從伺服器重啟中恢復

重啟確實會殺掉 tmux 程序 — 它們只是普通的 OS 程序。bluemux 在下次啟動時會處理這件事：

1. **讀取版面** — `workspaces.json` 描述每一個工作區、窗格與分頁。
2. **詢問 Claude 對話** — 開啟 bluemux 時，*要還原上次的工作階段嗎？* 會列出先前開啟的 Claude 對話，不論是從選單啟動，還是你輸入 `claude` 啟動的。可以全部還原，也可以只還原一部分；每個對話都會以 `claude --resume {sessionId}` 在原本的資料夾與分頁中繼續。
3. **重建終端機** — 一般終端機會在你開啟其分頁時，於儲存的工作目錄中重新啟動。

選擇 **暫時不要** 不會遺失任何內容：這些分頁各自都會提供 **還原對話**，下次啟動時也會再次詢問。選擇 **不還原** 則不再提示還原這些對話，但它們仍會保留在工作階段列表中。重新開機前你已經離開的對話不會列出。

在 **設定 → 代理 → 重新開機後的對話** 中，也可以設為不經詢問全部重新開啟，或者一個都不開啟。

Claude 會以 bluemux 自己的選項還原。你自己輸入的選項（例如指定其他模型）不會被記住。

## 哪些東西無法還原

有少數東西無法持久化：

- **記憶體中的 shell 狀態** — 你設定的環境變數、背景作業、思考一半的 REPL。
- **`claude` 以外的前景程序** — `vim` 緩衝區、`htop`、`docker logs -f`。shell 會回到相同目錄，但程序不會。

這就是 tmux 的標準合約：shell 會存活，但其中的程序不一定。

## 手動控制

平常不需要碰，但若你好奇：

- tmux socket 名稱是 `purple`。可用 `tmux -L bluemux ls` 檢視。
- 工作階段命名格式為 `pt-{workspaceId}-{paneId}-{tabId}`。
- 在 bluemux 執行中時編輯 `workspaces.json` 並不安全 — 伺服器會持續打開並寫入。

更深入的說明（二進位協定、背壓、JSONL 監看）請見著陸頁的 [How it works](/bluemux/#how)。

## 下一步

- **[工作區與群組](/bluemux/zh-TW/docs/workspaces-groups/)** — 工作區會儲存什麼。
- **[分頁與窗格](/bluemux/zh-TW/docs/tabs-panes/)** — 分頁會儲存什麼。
- **[瀏覽器支援](/bluemux/zh-TW/docs/browser-support/)** — 行動裝置背景分頁與重新連線的已知差異。
