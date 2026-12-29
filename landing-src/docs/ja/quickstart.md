---
title: クイックスタート
description: Node.js と tmux があれば 1 分で bluemux を起動できます。
eyebrow: はじめに
permalink: /ja/docs/quickstart/index.html
---
{% from "docs/callouts.njk" import callout %}

bluemux はウェブネイティブのマルチプレクサです。すべての Claude Code セッションを 1 つのダッシュボードで管理し、`tmux` でセッションを永続化し、デスクからでもスマートフォンからでも使えるよう設計されています。

## 始める前に

bluemux をホストするマシンには 2 つのものが必要です。

- **Node.js 20 以上** — `node -v` で確認。
- **tmux** — `tmux -V` で確認。3.0 以上であれば OK。

{% call callout('note', 'macOS / Linux のみ') %}
Windows は公式にはサポートしていません。bluemux は `node-pty` と tmux に依存しており、これらは Windows ネイティブでは動作しないためです。WSL2 では大抵動きますが、テスト対象外です。
{% endcall %}

## 実行

コマンド 1 つ。グローバルインストールも不要です。

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

`28022` ポートで bluemux が起動します。ブラウザで開いてください。

```
http://localhost:28022
```

初回起動では、セットアップと最初のワークスペース作成までが案内されます。パスワードは設定することも、[なしで使う](/bluemux/ja/docs/security-auth/#このコンピュータではパスワードなし)こともできます。

{% call callout('tip') %}
永続的にインストールしたい場合は `pnpm add -g bluemux && bluemux` でも同じように動きます。アップデートは `pnpm up -g bluemux` 1 回で済みます。
{% endcall %}

## Claude セッションを開く

ダッシュボードで:

1. 任意のワークスペースで **新しいタブ** をクリックします。
2. **Claude** を選ぶか、普通のターミナルで `claude` を実行します。
3. bluemux がタブとワークスペースにステータスを表示し、完了したときや対応が必要なときに通知します。

ブラウザを閉じてもセッションは維持されます — tmux がサーバ上でプロセスを生かし続けるためです。マシンの再起動後は、開いていた Claude の会話のうちどれを復元するかを bluemux が確認します。

## スマートフォンから接続する

デフォルトでは bluemux は `localhost` のみで待ち受けます。安全に外部からアクセスするには Tailscale Serve を使ってください (WireGuard + 自動 HTTPS、ポートフォワーディング不要):

```bash
tailscale serve --bg 28022
```

スマートフォンで `https://<machine>.<tailnet>.ts.net` を開き、**共有 → ホーム画面に追加** をタップすれば、bluemux が PWA としてインストールされ、バックグラウンドでも Web Push 通知を受け取れます。

詳細は [Tailscale アクセス](/bluemux/ja/docs/tailscale/) を、iOS / Android 固有の手順は [PWA セットアップ](/bluemux/ja/docs/pwa-setup/) を参照してください。

## 次のステップ

- **[インストール](/bluemux/ja/docs/installation/)** — プラットフォーム別の詳細、macOS ネイティブアプリ、自動起動。
- **[ブラウザサポート](/bluemux/ja/docs/browser-support/)** — デスクトップ / モバイルの互換性マトリクス。
- **[最初のセッション](/bluemux/ja/docs/first-session/)** — ダッシュボードのガイドツアー。
- **[キーボードショートカット](/bluemux/ja/docs/keyboard-shortcuts/)** — すべてのバインディングを 1 つの表で。
