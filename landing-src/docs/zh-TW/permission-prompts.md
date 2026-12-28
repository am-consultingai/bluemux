---
title: 權限提示
description: Claude Code 或 Codex 等待你授權時，bluemux 會在你的每台裝置上通知你，不讓任務默默卡住。
eyebrow: Claude Code & Codex
permalink: /zh-TW/docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude Code 與 Codex 需要你授權時會停下來等待，例如要執行指令或寫入檔案時。bluemux 會確保你注意到。

## 你會如何收到通知

- 分頁與所屬工作區會切換為 **需要輸入**（琥珀色），工作區會顯示「1 個等待您」。
- 開啟通知後，即使瀏覽器已關閉，你的裝置也會收到推播。點選推播會打開正在等待的分頁。只要你正在任何一台裝置上看著 bluemux，就不會送出推播。

## 回應 Claude

Claude 會在它的終端機中詢問，所以你也在那裡回應：用數字鍵，或用方向鍵加 <kbd>Enter</kbd>。在手機上，請使用終端機下方的按鍵列。

回應之後，狀態會自動回到 **執行中**。

## 回應 Codex

在 Codex 分頁中，提示會出現在聊天檢視裡，點選選項即可回應。如果無法讀取選項，請把分頁切換到 **Terminal**，在那裡回應。

{% call callout('tip', '用手機核可') %}
設定好 [Tailscale + PWA](/bluemux/zh-TW/docs/quickstart/)，離開書桌也能收到推播並回應。
{% endcall %}

## 下一步

- **[工作階段狀態](/bluemux/zh-TW/docs/session-status/)** — **需要輸入** 的意義與偵測方式。
- **[Web Push 通知](/bluemux/zh-TW/docs/web-push/)** — 為每台裝置開啟通知。
- **[瀏覽器支援](/bluemux/zh-TW/docs/browser-support/)** — Web Push 需求（特別是 iOS Safari 16.4+）。
