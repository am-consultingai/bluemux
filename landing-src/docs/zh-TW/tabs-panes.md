---
title: 分頁與窗格
description: 工作區內分頁的運作方式、分割窗格的方法，以及在窗格之間移動焦點的快速鍵。
eyebrow: 工作區與終端機
permalink: /zh-TW/docs/tabs-panes/index.html
---
{% from "docs/callouts.njk" import callout %}

工作區會被切分為多個 **窗格**（pane），每個窗格內又包含一疊 **分頁**（tab）。分割可以讓你並排檢視多個內容；分頁則允許單一窗格容納多個 shell，又不會搶占螢幕空間。

## 分頁

每個分頁都是真實的 shell，連到一個 tmux 工作階段。分頁標題來自前景程序 — 輸入 `vim`，分頁就會自動更名；離開 vim 後又會回到目錄名稱。

| 動作 | macOS | Linux / Windows |
|---|---|---|
| 新分頁 | <kbd>⌘T</kbd> | <kbd>Ctrl+T</kbd> |
| 關閉分頁 | <kbd>⌘W</kbd> | <kbd>Ctrl+W</kbd> |
| 上一個分頁 | <kbd>⌘⇧[</kbd> | <kbd>Ctrl+Shift+[</kbd> |
| 下一個分頁 | <kbd>⌘⇧]</kbd> | <kbd>Ctrl+Shift+]</kbd> |
| 切換到分頁 1–9 | <kbd>⌃1</kbd> – <kbd>⌃9</kbd> | <kbd>Alt+1</kbd> – <kbd>Alt+9</kbd> |

直接在分頁列上拖曳分頁即可重新排序。分頁列尾端的 **+** 按鈕會打開與 <kbd>⌘T</kbd> 相同的新分頁選單。

{% call callout('tip', '不只是終端機') %}
新分頁選單可以選擇 **Claude**、**Codex**、**工作階段列表**、**Terminal** 或 **Web Browser**。它們都是分頁 — 可以混用在同一個窗格中，並用上述快速鍵在它們之間切換。
{% endcall %}

## 重新命名分頁與其中的 Claude

按兩下分頁即可重新命名。如果裡面正在執行 Claude，它的工作階段也會改成相同的名稱，因此在工作階段列表和 `claude --resume` 中都能用這個名稱找到它。反過來，在 Claude 中使用 `/rename` 也會重新命名分頁。

- 只有當 Claude 閒置、輸入框是空的，而且你有幾秒鐘沒有按鍵時，bluemux 才會對 Claude 輸入指令。在那之前它會一直等待，不會動到你正在輸入的內容。
- Claude 自己想出的名稱不會改變分頁的名稱。
- 在分頁中開始另一個對話後，來自 Claude 的名稱就會消失；你自己為分頁取的名稱則會保留。
- 如果兩個執行中的工作階段同名，Claude 會在第二個工作階段的名稱上加點內容。分頁仍保留你取的名稱。

可以在 **設定 → 代理 → 工作區、分頁與 Claude 使用同一名稱** 中關閉此功能。

重新命名工作區、其分頁或其中的 Claude 工作階段（/rename）時，三者會一起變更。包含多個分頁的工作區保留自己的名稱。

**啟動 Claude 時開啟 Remote Control**: 可使用您的 Claude 帳號，在 Claude 應用程式和 claude.ai 上繼續由 bluemux 啟動的工作階段。

## 分割窗格

分頁會共用螢幕空間。若想同時看到兩件事，就分割窗格。

| 動作 | macOS | Linux / Windows |
|---|---|---|
| 往右分割 | <kbd>⌘D</kbd> | <kbd>Ctrl+D</kbd> |
| 往下分割 | <kbd>⌘⇧D</kbd> | <kbd>Ctrl+Shift+D</kbd> |

新分割會繼承工作區的預設目錄，並從一個空的終端機分頁開始。每個窗格都有自己的分頁列，因此右側窗格可以放 diff 檢視，左側窗格則執行 `claude`。

## 在窗格間移動焦點

使用方向鍵的快速鍵 — 它會走訪分割樹，所以從一個深層巢狀的窗格按 <kbd>⌘⌥→</kbd>，仍會落到視覺上相鄰的那一個。

| 動作 | macOS | Linux / Windows |
|---|---|---|
| 焦點往左 | <kbd>⌘⌥←</kbd> | <kbd>Ctrl+Alt+←</kbd> |
| 焦點往右 | <kbd>⌘⌥→</kbd> | <kbd>Ctrl+Alt+→</kbd> |
| 焦點往上 | <kbd>⌘⌥↑</kbd> | <kbd>Ctrl+Alt+↑</kbd> |
| 焦點往下 | <kbd>⌘⌥↓</kbd> | <kbd>Ctrl+Alt+↓</kbd> |

## 調整大小與平均

直接拖曳窗格之間的分隔條可做精細控制，也能用鍵盤。

| 動作 | macOS | Linux / Windows |
|---|---|---|
| 縮小左側 | <kbd>⌘⌃⇧←</kbd> | <kbd>Ctrl+Alt+Shift+←</kbd> |
| 縮小右側 | <kbd>⌘⌃⇧→</kbd> | <kbd>Ctrl+Alt+Shift+→</kbd> |
| 縮小上方 | <kbd>⌘⌃⇧↑</kbd> | <kbd>Ctrl+Alt+Shift+↑</kbd> |
| 縮小下方 | <kbd>⌘⌃⇧↓</kbd> | <kbd>Ctrl+Alt+Shift+↓</kbd> |
| 平均分割 | <kbd>⌘⌥=</kbd> | <kbd>Ctrl+Alt+=</kbd> |

當版面被拉到難以使用的極端時，平均分割是最快的重置方式。

## 清除畫面

<kbd>⌘K</kbd> 會清除目前窗格的終端機畫面，與大多數原生終端機相同。shell 程序仍會持續執行；只有可見的緩衝區被清空。

| 動作 | macOS | Linux / Windows |
|---|---|---|
| 清除畫面 | <kbd>⌘K</kbd> | <kbd>Ctrl+K</kbd> |

## 貼上

在 Linux 和 Windows 上，<kbd>Ctrl+V</kbd> 會貼上文字。如果剪貼簿裡沒有文字，例如只有一張圖片，按鍵會直接傳給程式，Claude Code 就能自行讀取圖片。在 vim 中，請用 <kbd>Ctrl+Q</kbd> 開始區塊選取。

## 分頁能撐過任何情況

關閉分頁會終止它對應的 tmux 工作階段。但是關閉 *瀏覽器*、重新整理、網路斷線都不會 — 每個分頁會繼續在伺服器上運作。重新打開後，相同的窗格、分割與分頁都會回來。

伺服器重啟時的還原機制請見 [儲存與還原版面](/bluemux/zh-TW/docs/save-restore/)。

## 下一步

- **[儲存與還原版面](/bluemux/zh-TW/docs/save-restore/)** — 版面是如何保留下來的。
- **[鍵盤快速鍵](/bluemux/zh-TW/docs/keyboard-shortcuts/)** — 所有繫結一覽表。
- **[Git 工作流面板](/bluemux/zh-TW/docs/git-workflow/)** — 一個值得擺進分割視窗的好用分頁類型。
