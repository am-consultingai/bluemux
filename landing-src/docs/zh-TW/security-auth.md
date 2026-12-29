---
title: 安全與認證
description: bluemux 如何保護你的儀表板 — scrypt 雜湊密碼、純本地資料、對外存取的 HTTPS。
eyebrow: 行動與遠端
permalink: /zh-TW/docs/security-auth/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux 是自架的，留在你自己的機器上。沒有外部伺服器、沒有遙測、沒有雲端帳號。以下說明的是真正用來守住儀表板的那幾個機制。

## 密碼設定

第一次透過 `localhost` 打開 bluemux 時，引導畫面會讓你選擇使用密碼，或是[在這台電腦上不使用密碼](#在這台電腦上不使用密碼)。在其他位址開啟時，一律會要求設定密碼。設定密碼後：

- 密碼會用 **scrypt** 雜湊（隨機 16 位元組 salt、64 位元組 derived key）。
- 雜湊以 `scrypt:{salt}:{hash}` 寫入 `~/.bluemux/config.json` — 純文字永遠不會被儲存。
- 同時會產生一個獨立的 `authSecret`（隨機 hex）並一起儲存。bluemux 會用它來簽署登入後發出的 session cookie。

之後的造訪會顯示登入畫面，使用 `crypto.timingSafeEqual` 與儲存的雜湊比對。

{% call callout('note', '密碼長度') %}
最低長度很短（4 個字元），讓純 localhost 設定不至於麻煩。如果你把 bluemux 公開到 tailnet — 或任何其他地方 — 請選擇更強的密碼。失敗的登入會被限制為每個程序每 15 分鐘 16 次。
{% endcall %}

## 在這台電腦上不使用密碼

如果你只在執行 bluemux 的電腦上使用它，可以不設密碼：第一次啟動時選擇 **僅在這台電腦上使用，不設密碼**，或之後再開啟 **設定 → 認證 → 在這台電腦上不使用密碼**。之後，透過 `localhost` 或 `127.0.0.1` 開啟的頁面會自動登入。

- **任何能使用這台電腦的人**都可以開啟 bluemux 及其終端機，包括登入這台電腦的其他使用者。
- **其他裝置**仍然需要密碼。如果你沒有設定密碼，其他裝置就無法進入，而且在設定密碼之前，bluemux 也不能對網路開放。既有的密碼會保留，只在透過其他位址開啟時才需要輸入。

{% call callout('warning', '不要與通道或反向代理一起使用') %}
經由同一台電腦上的通道或代理傳來的請求，看起來就像是你自己發出的。bluemux 能透過它們加上的 headers 辨識出其中大多數，並要求輸入密碼；但如果某個通道或代理不加上任何 header，又把 `localhost` 當作位址傳過來，所有人就都能進入。
{% endcall %}

進不去了，例如因為你無法使用 `localhost`？在環境變數中設定 `INIT_PASSWORD=<密碼>`，啟動一次 bluemux。在下次啟動之前，它都會接受這個密碼，你可以趁這段時間在設定中設好密碼。如果從其他裝置存取，請同時設定 `HOST=tailscale` 或 `HOST=lan`。

## 重設密碼

忘記了？只需要對主機的 shell 存取：

```bash
rm ~/.bluemux/config.json
```

重啟 bluemux（`pnpm start`、`git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh`，或你啟動它的方式），引導畫面會再次出現讓你選新密碼。

這會清掉同一檔案中的其他設定（主題、語系、字級、通知切換等）。你的工作區與分頁存在 `workspaces.json` 與 `workspaces/` 目錄中，所以版面不受影響。

## 來自其他網站的請求

同一台電腦上其他連接埠的頁面呼叫 bluemux 時，瀏覽器也會送出 session cookie。因此 bluemux 會檢查請求來自哪裡：WebSocket 連線與所有會變更內容的請求，只接受來自 bluemux 自己頁面的。CLI 與 hook 則改用權杖。

其他網站也無法在自己的頁面中（以框架形式）嵌入 bluemux。

如果反向代理轉送主機名稱時不帶連接埠（nginx 的 `$host` 就是這樣），就只會比對名稱，同一名稱下的其他服務可能會被放行。請使用 `$http_host`。

完成初始設定之前，只有透過 `localhost`、IP 位址或 `.ts.net` 名稱開啟 bluemux 才能進行設定。如果伺服器啟動時帶有 `INIT_PASSWORD`，用該密碼登入後，在任何位址都可以完成設定。

## 從終端機開啟的檔案

終端機輸出的內容不可信任，所以 <kbd>Ctrl</kbd> + 點擊只會開啟固定幾種類型的檔案；任何可能執行的檔案都只會在所在資料夾中顯示。網頁（`html`）也在可開啟之列，其中的指令碼會在你的瀏覽器中執行，就像你下載的任何網頁一樣。請見 [編輯器整合](/bluemux/zh-TW/docs/editor-integration/)。

## 外部存取的 HTTPS

預設綁定為 `localhost`，以純 HTTP 提供。同機使用沒問題 — 但只要你從另一台裝置存取 bluemux，就應該走 HTTPS。

- **Tailscale Serve** 是建議路徑：WireGuard 加密加上自動 Let's Encrypt 憑證。請見 [Tailscale 存取](/bluemux/zh-TW/docs/tailscale/)。
- **反向代理**（Nginx、Caddy 等）也可以，前提是要轉送 WebSocket 的 `Upgrade` 與 `Connection` headers，以及原始的 `Host`。

iOS Safari 額外要求 PWA 安裝與 Web Push 註冊都需要 HTTPS。請見 [PWA 設定](/bluemux/zh-TW/docs/pwa-setup/) 與 [Web Push](/bluemux/zh-TW/docs/web-push/)。

## `~/.bluemux/` 裡放什麼

全部都在本機。敏感檔案的權限為 `0600`。

| 檔案 | 內容 |
|---|---|
| `config.json` | scrypt 密碼雜湊、session secret、應用程式偏好設定 |
| `workspaces.json` + `workspaces/` | 工作區清單與每工作區窗格/分頁版面 |
| `vapid-keys.json` | Web Push VAPID 金鑰對（自動產生） |
| `push-subscriptions.json` | 各裝置推播訂閱 |
| `cli-token` | hooks/CLI 與本機伺服器通訊的共用權杖 |
| `pmux.lock` | 單例鎖（`pid`、`port`、`startedAt`、`procId`） |
| `logs/` | 滾動的 pino log 檔案 |

完整清單與重設表，請見 repo 中作為真實來源的 [docs/DATA-DIR.md](https://github.com/am-consultingai/bluemux/blob/main/docs/DATA-DIR.md)。

## 沒有遙測

bluemux 自己不會發出對外請求。它主動發起的網路呼叫只有：

- 你訂閱的 Web Push 通知，透過 OS 推播服務送出。
- Claude CLI 自己做的事 — 那是你跟 Anthropic 之間的事，與 bluemux 無關。

程式碼與工作階段資料永遠不離開你的機器。

## 下一步

- **[Tailscale 存取](/bluemux/zh-TW/docs/tailscale/)** — 對外 HTTPS 的安全路徑。
- **[PWA 設定](/bluemux/zh-TW/docs/pwa-setup/)** — 認證搞定後，安裝到主畫面。
- **[Web Push 通知](/bluemux/zh-TW/docs/web-push/)** — 背景提醒。
