---
title: インストール
description: インストール方法 — npx、グローバル、macOS ネイティブアプリ、ソースから。
eyebrow: はじめに
permalink: /ja/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

[クイックスタート](/bluemux/ja/docs/quickstart/) で `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh` を実行してそれで十分なら、もう終わりです。このページは、永続的なインストール、デスクトップアプリ、ソースからの実行をしたい人向けです。

## 必要要件

- **macOS 13+ または Linux** — Windows はサポートしていません。WSL2 はだいたい動きますが、テスト対象外です。
- **[Node.js](https://nodejs.org) 20 以上** — `node -v` で確認。
- **[tmux](https://github.com/tmux/tmux)** — 3.0 以上のリリース。

## インストール方法

### npx (インストールなし)

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

初回実行時に bluemux をダウンロードし、`~/.npm/_npx/` の下にキャッシュします。試用やリモートマシンでのアドホック実行に最適です。実行のたびに最新版が使われます。

### グローバルインストール

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

pnpm や yarn でも同様に動作します (`pnpm add -g bluemux` / `yarn global add bluemux`)。2 回目以降は解決処理が不要なため起動が速くなります。アップデートは `cd ~/bluemux && git pull && ./setup.sh` で。

短縮形として `pmux` バイナリも使えます。

### macOS ネイティブアプリ

最新の `.dmg` を [リリース](https://github.com/am-consultingai/bluemux/releases/latest) からダウンロードしてください — Apple Silicon と Intel のビルドを提供しています。自動アップデート対応です。

このアプリは Node、tmux、bluemux サーバを同梱し、さらに以下を追加します:

- サーバステータスを表示するメニューバーアイコン
- ネイティブ通知 (Web Push とは別)
- ログイン時の自動起動 (**設定 → 一般** で切り替え)

### ソースから実行

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

開発用 (ホットリロード):

```bash
pnpm dev
```

## ポートと環境変数

bluemux は **28022** で待ち受けます (web + ssh の語呂合わせ)。`PORT` で上書き可能です:

```bash
PORT=9000 bluemux
```

ロギングは `LOG_LEVEL` (デフォルト `info`) と、モジュール単位の上書き用 `LOG_LEVELS` で制御します:

```bash
LOG_LEVEL=debug bluemux
# Claude フックモジュールだけをデバッグ
LOG_LEVELS=hooks=debug bluemux
# 複数モジュールを同時に
LOG_LEVELS=hooks=debug,status=warn bluemux
```

利用可能なレベル: `trace` · `debug` · `info` · `warn` · `error` · `fatal`。`LOG_LEVELS` に列挙されていないモジュールは `LOG_LEVEL` にフォールバックします。

すべてのリストは [ポート & 環境変数](/bluemux/ja/docs/ports-env-vars/) を参照してください。

## 起動時に開始する

{% call callout('tip', '一番楽な方法') %}
macOS アプリを使っているなら、**設定 → 一般 → ログイン時に起動** を有効にしてください。スクリプトを書く必要はありません。
{% endcall %}

systemd を使う Linux と WSL では、コマンド 1 つで設定できます。`npx` ではなく、グローバルインストールが必要です。ソースのチェックアウトでは、先に `pnpm build` を実行し、`bluemux` の代わりに `node bin/bluemux.js` を使ってください:

```bash
bluemux service install
```

これで bluemux はコンピュータの起動時に開始し、ログアウトしても動き続けます。コマンドの実行時に `PORT` と `HOST` が設定されていれば、その値が保存されます。サービスを再起動したり停止したりしても、ターミナルは動き続けます。

WSL では、このコマンドは Windows のスタートアップフォルダに小さなスクリプト `bluemux-<distribution>.vbs` も置きます。WSL は自動では起動せず、開いたままにもならないため、このスクリプトが Windows へのログイン時に WSL をバックグラウンドで開きます。

| コマンド | 内容 |
|---|---|
| `bluemux service status` | インストール済みか、実行中かを表示 |
| `bluemux service uninstall` | インストールを取り消す。ターミナルとデータは残る |
| `systemctl --user restart bluemux` | bluemux を再起動 |

bluemux をアップデートしたり、Node.js のバージョンを切り替えたりしたら、`bluemux service install` をもう一度実行してください。bluemux が再起動し、保存済みの `PORT` と `HOST` はそのまま残ります。`wsl --shutdown` のあとは、スタートアップフォルダのスクリプトを開くか、Windows にログインし直してください。

macOS でアプリを使わない場合は、`bluemux` を launchd でラップしてください。

## アップデート

| 方法 | コマンド |
|---|---|
| npx | 自動 (毎回最新) |
| グローバル npm | `cd ~/bluemux && git pull && ./setup.sh` |
| macOS アプリ | 自動 (起動時に更新) |
| ソースから | `git pull && pnpm install && pnpm start` |

## アンインストール

```bash
bluemux service uninstall         # コンピュータの起動時に開始する設定にしている場合
npm uninstall -g bluemux          # または pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # 設定とセッションデータを消去
```

ネイティブアプリは通常通りゴミ箱にドラッグしてください。`~/.bluemux/` に何が保存されているかは [データディレクトリ](/bluemux/ja/docs/data-directory/) を参照してください。
