---
type: TestReport
title: EPIC #13 DM の総合試験
description: 統合ブランチ m4/phase3 の 5988cb2 で、EPIC #13 の 6 つの受け入れ条件を実ブラウザ（Google Chrome）で、利用者 A・B・C・D の別セッションで確かめた。全て PASS。
tags: [epic-test]
---

# EPIC #13 DM の総合試験

## 対象

- EPIC: [#13](https://github.com/ohta-rh/insta-modoki/issues/13)（子 PBI #60・#102・#62・#104・#63）
- 試験した commit: `5988cb2`（統合ブランチ `m4/phase3`、ブランチ `epic-test/13`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)）
- 日付: 2026-12-08
- スロット: 2（`http://localhost:3102`。`pnpm build` → `PORT=3102 pnpm start --var APP_ENV:local`、初期化した空のスロット）
- OS: macOS 26.2
- ブラウザ: Google Chrome 158.0.8127.108（安定版、画面あり。`browser.version()`）
- 操作の手段: chrome-devtools の MCP は `list_pages` が 2 回とも失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` の使い捨てプロファイルの Chrome を、利用者ごとに別のブラウザコンテキスト（別セッション）で操作した。幅は 1280・768・375（高さ 900 / 800）。
- データ: 利用者 4 人（アキ = A、ビー = B、シー = C、ディー = D）のサインアップ、写真の投稿、ストーリーの投稿は全て UI（テスト用のハーネスは使っていない。サーバーは `E2E_HARNESS` なし）。
- 項目ごとの数値: [summary.json](evidence/epic-0013/summary.json)（`results` に時間と件数、`events` に全画面のコンソール・通信の記録）

## 結果

PASS。EPIC の 6 つの AC が全て満たされた。

## 受け入れ条件

幅ごとの写真は `<名前>-1280.png`・`-768.png`・`-375.png`。下の表は 1280px へのリンクで、他の幅は同じ名前の末尾を替える。全 3 幅で `scrollWidth` は幅以下だった（summary.json の `scrollWidth:*`）。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A が B のプロフィールの「メッセージ」から会話を始め、「こんにちは、ビーさん」を送る。B は別セッションで `/direct`（一覧）と会話画面を開いて待つ。失敗の経路: 1,001 字、空 | PASS。A の送信は 26ms で画面に出て、B の会話画面に 2,327ms、B の一覧に 2,338ms で出た（5 秒以内）。1,001 字は「1,000 字までです（1,001 字）」が出て「送信」は無効、空も無効 | 空の一覧 [1280](evidence/epic-0013/AC1-inbox-empty-1280.png)、ボタン [1280](evidence/epic-0013/AC1-profile-message-button-1280.png)、空の会話 [1280](evidence/epic-0013/AC1-conversation-empty-1280.png)、A 送信後 [1280](evidence/epic-0013/AC1-A-after-send-1280.png)、B の会話 [1280](evidence/epic-0013/AC1-B-conversation-1280.png)、B の一覧 [前](evidence/epic-0013/AC1-B-inbox-before-1280.png)・[後](evidence/epic-0013/AC1-B-inbox-after-1280.png)、1,001 字 [1280](evidence/epic-0013/AC1-fail-toolong-1280.png)・[375](evidence/epic-0013/AC1-fail-toolong-375.png)、空 [1280](evidence/epic-0013/AC1-fail-empty-1280.png) |
| AC-2 | A が 3MB の JPEG を送る。B が緑の写真を投稿し、A がその投稿詳細の「共有」から B に送る。B はカードを押す。失敗の経路: 10MB + 1 バイトの写真、会話が無い利用者 C の「共有」 | PASS。写真は B の会話に 3,294ms で出て読み込み済み（幅 320px）、`src` は `/api/direct/media/<id>/w640`（保存先の URL は出ない）。共有は B の会話に投稿のカード（投稿者・キャプション・画像）が 1,286ms で出て、押すと `/p/<投稿 id>` に移った。10MB 超は送信前に「ファイルが大きすぎます（1 枚 10MB まで）」で拒まれ、保存先（3910）への通信は 0 件。C の共有ダイアログは「会話がありません」で「送信」が無い | 写真 [A](evidence/epic-0013/AC2-A-photo-sent-1280.png)・[B](evidence/epic-0013/AC2-B-photo-1280.png)、10MB 超 [1280](evidence/epic-0013/AC2-fail-over10mb-1280.png)、共有ダイアログ [1280](evidence/epic-0013/AC2-share-dialog-1280.png)、送信後 [1280](evidence/epic-0013/AC2-share-sent-1280.png)、カード [1280](evidence/epic-0013/AC2-B-card-1280.png)・[768](evidence/epic-0013/AC2-B-card-768.png)、開いた投稿詳細 [1280](evidence/epic-0013/AC2-B-card-opened-post-1280.png)、会話なし [1280](evidence/epic-0013/AC2-fail-share-no-conversation-1280.png) |
| AC-3 | A が D との新しい会話で「既読の試験です」を送る（D は開いていない）。D が会話を開く。続けて A がもう 1 通送る | PASS。D が開く前は「既読」が 0 個。D が開いてから 3,360ms で A の画面の最後のメッセージの下に「既読」が 1 つ出た。A がもう 1 通送ると「既読」は 0 個に戻った | 前 [1280](evidence/epic-0013/AC3-A-before-read-1280.png)、D の一覧 [1280](evidence/epic-0013/AC3-D-inbox-unread-1280.png)、後 [1280](evidence/epic-0013/AC3-A-read-1280.png)、D の会話 [1280](evidence/epic-0013/AC3-D-conversation-1280.png)、再送後 [1280](evidence/epic-0013/AC3-A-after-new-message-1280.png) |
| AC-4 | A が写真のストーリーを投稿。B が `/stories/<A>` の返信欄に「すてきなストーリー！」を送る。A が `/direct` から開く。失敗の経路: 空の返信、ストーリーが無い利用者 C の `/stories/<C>` | PASS。空では「送信」が無効。送信後に「送信しました」。A の一覧の先頭に「すてきなストーリー！」があり、A と B の会話（A・B の会話と同じ id）に「ビー さんがストーリーに返信しました」と本文が出た。ストーリーが無い利用者は「ページが見つかりません」（404、想定） | 空 [1280](evidence/epic-0013/AC4-fail-empty-reply-1280.png)、入力 [1280](evidence/epic-0013/AC4-B-story-reply-typed-1280.png)、送信後 [1280](evidence/epic-0013/AC4-B-story-reply-sent-1280.png)、A の一覧 [1280](evidence/epic-0013/AC4-A-inbox-1280.png)、A の会話 [1280](evidence/epic-0013/AC4-A-conversation-story-reply-1280.png)、ストーリー無し [1280](evidence/epic-0013/AC4-fail-no-story-1280.png) |
| AC-5 | 参加者でない C が A と B の会話の `/direct/<id>` を開く。ほかに、存在しない id、C による写真の URL、未ログイン | PASS。C は 404 と「ページが見つかりません」。本文・投稿の文字は 0 件、「送信された写真」は 0 枚。写真の URL は C が 404、B が 200。存在しない id も 404。未ログインは `/accounts/login` に移る | C [1280](evidence/epic-0013/AC5-C-not-found-1280.png)、存在しない id [1280](evidence/epic-0013/AC5-C-random-id-1280.png)、未ログイン [1280](evidence/epic-0013/AC5-guest-redirect-1280.png) |
| AC-6 | 全画面でコンソールと通信を数える | PASS。下の「ブラウザの状態」。エラー・警告・失敗は想定した 404 だけ | [summary.json](evidence/epic-0013/summary.json) |

キーボード: `/direct/<id>` で Tab は ナビ 8 個 → 「その他」→ 一覧の 3 件 → 写真を送る → メッセージ欄の順に全てに届き、空のときの「送信」は無効のため飛ばされる（`results.KBD_conversation`）。

## ブラウザの状態

利用者 5 つのコンテキスト（A・B・B の 2 枚目・C・D）の全ページの記録（`events` 32 件）。

| 種類 | 件数 | 内訳 |
|---|---|---|
| コンソールの警告・`pageerror` | 0 | – |
| コンソールのエラー | 3 | 全て 404 の `Failed to load resource`（下の想定した NOT_FOUND に対応） |
| 状態 400 以上の応答 | 3 | 想定した 404 のみ: `/stories/<C>`（ストーリー無し、AC-4）、`/direct/<A と B の会話>`（C、AC-5）、`/direct/<存在しない id>`（C、AC-5） |
| `requestfailed` | 26 | 全て `net::ERR_ABORTED` の `GET /api/notifications/stream` と `GET /api/direct/stream`（画面遷移・閉じる時に中断された SSE）。アプリの失敗ではない（EPIC #16 の 2 回目と同じ） |

想定外のエラー・警告・失敗は 0 件。

## 回帰

| 確認 | 終了コード・結果 |
|---|---|
| `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/dm.spec.ts e2e/dm-live.spec.ts e2e/dm-media.spec.ts e2e/dm-read.spec.ts e2e/dm-share.spec.ts e2e/story-reply.spec.ts --project=chromium`（#60・#102・#62・#104・#63 の E2E） | `rc=0`、`30 passed (25.7s)`。記録: [e2e-dm.txt](evidence/epic-0013/e2e-dm.txt)（他の worktree の verify が終わるまで約 25 分待った） |
| `PORT=3102 node scripts/verify.mjs` | `rc=0`、`466 passed (2.4m)`（E2E）、結合 `616 passed \| 4 skipped`、`verify: OK 5988cb2`、初期 JS 161,489 バイト（上限 170,000）。記録: [verify.txt](evidence/epic-0013/verify.txt) |

## 見つけた問題

なし。

## 後始末

`node scripts/slot.mjs drop 2` は `rc=0`、`slot 2 のポート 3102 のプロセスを 0 個止めました`（回帰の Playwright が自分のサーバーを止めたあと、`slot.mjs reset 2` が試験用のサーバーを止めていたため）。`lsof -ti tcp:3102` は何も出さなかった。
