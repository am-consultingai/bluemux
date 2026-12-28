---
title: CLI リファレンス
description: bluemux と pmux バイナリのすべてのサブコマンドとフラグ。
eyebrow: リファレンス
permalink: /ja/docs/cli-reference/index.html
---
{% from "docs/callouts.njk" import callout %}

`bluemux` バイナリには 2 つの使い方があります: サーバスタータ (`bluemux` / `bluemux start`) として、そして実行中のサーバと話す HTTP API ラッパー (`bluemux <subcommand>`) として。短いエイリアス `pmux` は同一のものです。

## 1 つのバイナリ、2 つの役割

| 形式 | 動作 |
|---|---|
| `bluemux` | サーバを起動。`bluemux start` と同じ。 |
| `bluemux <subcommand>` | 実行中のサーバの CLI HTTP API と話す。 |
| `pmux ...` | `bluemux ...` のエイリアス。 |

`bin/bluemux.js` のディスパッチャは最初の引数を取り出します: 既知のサブコマンドは `bin/cli.js` にルーティング、それ以外 (または引数なし) はサーバを起動します。

## サーバを起動する

```bash
bluemux              # デフォルト
bluemux start        # 同じ、明示的に
PORT=9000 bluemux    # カスタムポート
HOST=all bluemux     # どこからでもバインド
```

完全な env サーフェスは [ポート & 環境変数](/bluemux/ja/docs/ports-env-vars/) を参照。

サーバはバインドした URL、モード、認証ステータスを表示します:

```
  ⚡ bluemux  v0.x.x
  ➜  Available on:
       http://127.0.0.1:28022
       http://192.168.1.42:28022
  ➜  Mode:   production
  ➜  Auth:   configured
```

`28022` がすでに使用中の場合、サーバはエラーで終了します。

## サブコマンド

`service` を除くすべてのサブコマンドは実行中のサーバを必要とします。ポートは `~/.bluemux/port` から、認証トークンは `~/.bluemux/cli-token` から読み、いずれもサーバ起動時に自動で書き込まれます。

| コマンド | 目的 |
|---|---|
| `bluemux workspaces` | ワークスペース一覧 |
| `bluemux tab list [-w WS]` | タブ一覧 (任意でワークスペーススコープ) |
| `bluemux tab create -w WS [-n NAME] [-t TYPE]` | 新しいタブを作成 |
| `bluemux tab send -w WS TAB_ID CONTENT...` | タブに入力を送る |
| `bluemux tab status -w WS TAB_ID` | タブのステータスを確認 |
| `bluemux tab result -w WS TAB_ID` | タブペインの現在の内容をキャプチャ |
| `bluemux tab close -w WS TAB_ID` | タブを閉じる |
| `bluemux tab browser ...` | `web-browser` タブを操作 (Electron のみ) |
| `bluemux api-guide` | 完全な HTTP API リファレンスを表示 |
| `bluemux service install \| uninstall \| status` | [コンピュータの起動時に bluemux を開始する](/bluemux/ja/docs/installation/#start-on-boot) (systemd を使う Linux、WSL) |
| `bluemux help` | 使い方を表示 |

特に明記がなければ出力は JSON です。`--workspace` と `-w` は同義です。

### `tab create` のパネルタイプ

`-t` / `--type` フラグでパネルタイプを選びます。有効な値:

| 値 | パネル |
|---|---|
| `terminal` | 素のシェル |
| `claude-code` | `claude` がすでに動作しているターミナルタブ |
| `codex-cli` | Codex タブ |
| `agent-sessions` | 最近の Claude と Codex セッションの一覧 |
| `web-browser` | 組み込みブラウザ (Electron のみ) |
| `diff` | Git diff パネル |

`-t` なしでは素のターミナルになります。

### `tab browser` のサブコマンド

これらはタブのパネルタイプが `web-browser` のとき、しかも macOS Electron アプリ内でのみ動作します — そうでない場合ブリッジは 503 を返します。

| サブコマンド | 返り値 |
|---|---|
| `bluemux tab browser url -w WS TAB_ID` | 現在の URL + ページタイトル |
| `bluemux tab browser screenshot -w WS TAB_ID [-o FILE] [--full]` | PNG。`-o` でディスクに保存、なしなら base64 を返す。`--full` でフルページキャプチャ。 |
| `bluemux tab browser console -w WS TAB_ID [--since MS] [--level LEVEL]` | 直近のコンソールエントリ (リングバッファ、500 件) |
| `bluemux tab browser network -w WS TAB_ID [--since MS] [--method M] [--url SUBSTR] [--status CODE] [--request ID]` | 直近のネットワークエントリ。`--request ID` で 1 つのボディを取得 |
| `bluemux tab browser eval -w WS TAB_ID EXPR` | JS 式を評価し、結果をシリアライズ |

## 例

```bash
# ワークスペースを見つける
bluemux workspaces

# ワークスペース ws-MMKl07 の新しいタブで Claude を起動
bluemux tab create -w ws-MMKl07 -t claude-code -n "refactor auth"

# プロンプトを送る (TAB_ID は `tab list` から)
bluemux tab send -w ws-MMKl07 tb-abc "Refactor src/lib/auth.ts to remove the cookie path"

# 状態を確認
bluemux tab status -w ws-MMKl07 tb-abc

# ペインのスナップショット
bluemux tab result -w ws-MMKl07 tb-abc

# web-browser タブのフルページスクリーンショット
bluemux tab browser screenshot -w ws-MMKl07 tb-xyz -o page.png --full
```

## 認証

すべてのサブコマンドは `x-pmux-token: $(cat ~/.bluemux/cli-token)` を送り、サーバ側で `timingSafeEqual` で検証されます。`~/.bluemux/cli-token` ファイルは初回サーバ起動時に `randomBytes(32)` で生成され、モード `0600` で保存されます。

`~/.bluemux/` を見られない別のシェルやスクリプトから CLI を駆動する必要がある場合、env で渡してください:

| 変数 | デフォルト | 効果 |
|---|---|---|
| `PMUX_PORT` | `~/.bluemux/port` の内容 | CLI が話すポート |
| `PMUX_TOKEN` | `~/.bluemux/cli-token` の内容 | `x-pmux-token` として送られる Bearer トークン |

```bash
PMUX_PORT=28022 PMUX_TOKEN=$(cat ~/.bluemux/cli-token) bluemux workspaces
```

{% call callout('warning') %}
CLI トークンはサーバへの完全なアクセスを与えます。パスワードのように扱ってください。チャットに貼ったり、コミットしたり、ビルドの env 変数に出したりしないでください。ローテートするには `~/.bluemux/cli-token` を削除してサーバを再起動します。
{% endcall %}

## update-notifier

`bluemux` は (起動のたびに) `update-notifier` で npm に新しいバージョンがないか確認し、あればバナーを表示します。`NO_UPDATE_NOTIFIER=1` または [標準的な `update-notifier` のオプトアウト](https://github.com/yeoman/update-notifier#user-settings) で無効化できます。

## 完全な HTTP API

`bluemux api-guide` はすべての `/api/cli/*` エンドポイントの完全な HTTP API リファレンスを (リクエストボディとレスポンスシェイプを含めて) 出力します。`curl` や別のランタイムから直接 bluemux を駆動したいときに便利です。

## 次のステップ

- **[ポート & 環境変数](/bluemux/ja/docs/ports-env-vars/)** — 広い env サーフェスでの `PMUX_PORT` / `PMUX_TOKEN`。
- **[アーキテクチャ](/bluemux/ja/docs/architecture/)** — CLI が実際に話している相手。
- **[トラブルシューティング](/bluemux/ja/docs/troubleshooting/)** — CLI が「サーバは起動していますか?」と言うとき。
