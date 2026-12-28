---
title: 工作階段狀態
description: bluemux 如何得知 Claude 或 Codex 正在工作、正在等你，還是已經完成。
eyebrow: Claude Code & Codex
permalink: /zh-TW/docs/session-status/index.html
---
{% from "docs/callouts.njk" import callout %}

每個執行 Claude 的分頁與每個 Codex 分頁，都能讓你一眼看出它在做什麼，所屬工作區則會彙總顯示：「1 個等待您」、「2 個執行中」、「1 個已完成」。本頁解釋這些狀態從何而來。

## 四種狀態

| 狀態 | 指示 | 含義 |
|---|---|---|
| **閒置** | 分頁上無標示，側邊欄中為灰色圓環 | Claude 正在等待你的下一個 prompt。 |
| **執行中** | spinner | Claude 正在處理 — 讀取、編輯、執行工具。 |
| **需要輸入** | 琥珀色脈動 | 有權限提示或問題在等你。 |
| **待檢視** | 紫色脈動 | Claude 完成了，有東西要你檢查。 |

第五個值 **unknown**，會短暫出現在伺服器重啟時還處於 `busy` 的分頁上。一旦 bluemux 能重新驗證工作階段，這個狀態會自行解決。

## 狀態從何而來

**Claude** 會為每個執行中的工作階段，在 `~/.claude/sessions/` 下寫入一個小檔案，記錄其狀態與所在的終端機。bluemux 會讀取這些檔案，所以不論你是從 bluemux 啟動 Claude，還是自己輸入 `claude`，結果都一樣。對於不在那裡回報狀態的較舊 Claude 版本，bluemux 會改用 hooks 追蹤，而只有從 bluemux 啟動的 Claude 才有這些 hooks。

**Codex** 透過 hooks 回報狀態，這些 hooks 由 bluemux 在啟動 Codex 時加入。

「待檢視」代表 Claude 或 Codex 確實有回覆。如果你按下 <kbd>Esc</kbd>，或執行了沒有回覆的指令，分頁會回到閒置，不會發出通知。

另有一項較慢的檢查每 30–60 秒執行一次，補上遺漏的變化，並找出程序已被終止的工作階段。

## 伺服器重啟之後

在 bluemux 停機期間完成的工作階段會顯示為 **待檢視**。這段期間發生的事都不會觸發推播；只有*新的*事件才會通知你。

## 狀態出現在哪裡

- 側邊欄中的工作區，以文字顯示；有工作階段需要你時會以琥珀色醒目顯示，目前開啟的工作區除外
- 每個分頁上的圓點
- 鈴鐺圖示計數與通知面板
- 瀏覽器分頁標題（計算需要注意的項目）
- `needs-input` 與 `ready-for-review` 的 Web Push 與桌面通知

## Claude 的上下文用了多少

分頁上類似 `312K` 的數字，表示 Claude 的上下文裡有多少 token，從 10% 起顯示。用到一半時變成琥珀色，到 80% 時變成紅色。工作區會顯示其中上下文用量比例最高的 Claude，例如 `312K / 1M`。

將游標移到分頁的數字上，即可查看詳細資訊：上下文的使用量，以及該工作階段到目前為止的用量（**輸入** 是新的輸入，包含快取寫入；**快取** 是從快取再次讀取的輸入）。壓縮之後，數字會消失，直到 Claude 下一次回覆。在手機上，點按分頁清單中的數字。

如果用 `/autocompact`（或 `~/.claude/settings.json` 中的 `autoCompactWindow`）限制了上下文，顏色與百分比會以該上限計算。在其他地方（例如環境變數）設定的上限，bluemux 看不到。如果 Claude 沒有回報上下文視窗的大小，bluemux 會依模型判斷。

你可以在 **設定 → 代理 → 顯示上下文大小** 中關閉這些數字。

## 下一步

- **[權限提示](/bluemux/zh-TW/docs/permission-prompts/)** — 工作階段需要你時該怎麼做。
- **[即時工作階段檢視](/bluemux/zh-TW/docs/live-session-view/)** — Claude 與 Codex 在分頁中如何呈現。
- **[第一個工作階段](/bluemux/zh-TW/docs/first-session/)** — 帶上下文的儀表板導覽。
