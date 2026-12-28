---
title: 即時工作階段檢視
description: Claude 在終端機分頁中執行，並即時顯示狀態；Codex 分頁另有聊天檢視，把訊息、工具呼叫與提示以事件形式呈現。
eyebrow: Claude Code & Codex
permalink: /zh-TW/docs/live-session-view/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude 與 Codex 都在伺服器上的 tmux 裡執行，差別在於你在瀏覽器中看到的樣子。

## Claude

Claude 在一般的終端機分頁中執行，使用它自己的介面。bluemux 補上終端機無法顯示的部分：分頁與工作區上的[狀態](/bluemux/zh-TW/docs/session-status/)，以及 Claude 完成或需要你時的通知。

不論你是從新分頁選單啟動 Claude，還是在 shell 中輸入 `claude`，結果都一樣。

## Codex 分頁

Codex 分頁以聊天檢視取代純終端機，呈現的是同一個工作階段：

| 類型 | 顯示內容 |
|---|---|
| **使用者訊息** | 你的 prompt，以聊天氣泡呈現。 |
| **助理訊息** | 回覆內容，以 Markdown 渲染。 |
| **工具呼叫** | 工具名稱、關鍵參數與回應。 |
| **權限提示** | Codex 提供的選項，點一下就能回應。 |

Codex 一寫入新條目，就會顯示在畫面上。停在底部時，檢視會跟著捲動；往上捲時則停在原處。較舊的條目會按需載入。

終端機仍然在：在桌面上，它位於聊天檢視下方；你也可以從分頁的模式選單切換到 **Terminal**。切換不會重新啟動任何東西。

{% call callout('tip', '跳到輸入框') %}
按 <kbd>⌘I</kbd> 即可聚焦底部的輸入列。要中斷 Codex，請點選輸入列中的停止按鈕。
{% endcall %}

## 下一步

- **[權限提示](/bluemux/zh-TW/docs/permission-prompts/)** — 你會如何收到通知，以及在哪裡回應。
- **[工作階段狀態](/bluemux/zh-TW/docs/session-status/)** — 狀態從何而來。
- **[快速 prompts 與附件](/bluemux/zh-TW/docs/quick-prompts-attachments/)** — 輸入列能做什麼。
