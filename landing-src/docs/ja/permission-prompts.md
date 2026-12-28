---
title: 権限プロンプト
description: Claude Code や Codex があなたの許可を待っていると、bluemux がすべてのデバイスで知らせます。気づかないうちにタスクが止まったままになることはありません。
eyebrow: Claude Code & Codex
permalink: /ja/docs/permission-prompts/index.html
---
{% from "docs/callouts.njk" import callout %}

Claude Code と Codex は、コマンドの実行やファイルの書き込みなどで許可が必要になると、停止して待ちます。bluemux は、あなたがそれに気づけるようにします。

## 通知の届き方

- タブとそのワークスペースが **入力待ち** (アンバー) に切り替わり、ワークスペースに「1件 要対応」と表示されます。
- 通知を有効にしていれば、ブラウザを閉じていてもデバイスにプッシュ通知が届きます。タップすると、待機中のタブが開きます。いずれかのデバイスで bluemux を画面に表示している間は、プッシュ通知は送られません。

## Claude に回答する

Claude はターミナル内で質問するので、回答もそこで行います。数字キー、または矢印キーと <kbd>Enter</kbd> を使います。スマートフォンでは、ターミナルの下にあるキーバーを使ってください。

回答すると、ステータスは自動的に **ビジー** に戻ります。

## Codex に回答する

Codex タブでは、プロンプトがチャットビューに表示されます。選択肢をクリックして回答します。選択肢を読み取れない場合は、タブを **Terminal** に切り替えて、そこで回答してください。

{% call callout('tip', 'スマートフォンから承認する') %}
[Tailscale + PWA](/bluemux/ja/docs/quickstart/) をセットアップすると、デスクを離れていてもプッシュ通知を受け取って回答できます。
{% endcall %}

## 次のステップ

- **[セッションステータス](/bluemux/ja/docs/session-status/)** — **入力待ち** の意味と検出方法。
- **[Web Push 通知](/bluemux/ja/docs/web-push/)** — デバイスごとに通知を有効にする方法。
- **[ブラウザサポート](/bluemux/ja/docs/browser-support/)** — Web Push の要件 (特に iOS Safari 16.4+)。
