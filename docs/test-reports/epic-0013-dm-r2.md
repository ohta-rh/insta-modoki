---
type: TestReport
title: EPIC #13 DM の総合試験（2 回目）
description: f008c1e（m4/phase3）で、EPIC #13 の 6 つの受け入れ条件を利用者 A・B・C・D の別セッションで、ヘッドレスの Google Chrome 158 でやり直した（ADR-0048、ADR-0096、ADR-0097）。全て満たし、結果は PASS。
tags: [epic-test]
---

# EPIC #13 DM の総合試験（2 回目）

## 対象

- EPIC: [#13](https://github.com/ohta-rh/insta-modoki/issues/13)（子 PBI #60・#102・#62・#104・#63・#148・#152）。前回: [epic-0013-dm.md](epic-0013-dm.md)（PASS）
- 試験した commit: `f008c1e3b0f929fbe4624a0bc98c3d12abecec0a`（統合ブランチ `m4/phase3`、ブランチ `epic-test/batch-a`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)）。EPIC #5・#13・#15・#16 を 1 回のビルド・1 回のアプリ起動で続けて試験した（[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）
- 日付: 2026-12-08
- スロット: 1（`http://localhost:3101`、`pnpm build`（`node scripts/heavy.mjs pnpm build`、`rc=0`）→ `PORT=3101 pnpm start --var APP_ENV:local`、初期化した空のスロット。E2E_HARNESS なし）
- OS: macOS 26.2
- ブラウザ: Google Chrome `158.0.8127.108`（`browser.version()`）、headless（`chromium.launch({ channel: 'chrome', headless: true })`、使い捨てのプロファイル。画面は出ていない）。幅は 1280（高さ 900）・768（1024）・375（812）
- 手前のアプリ（front-most app）: EPIC #5 の報告の「見つけた問題」の注を参照（全 EPIC の駆動で Google Chrome → Slack。利用者自身の切り替えと見ている）
- 再試験の要否: `node scripts/retest-needed.mjs 5988cb2 HEAD` の 1 行目は `retest-needed: 12 個の製品のファイルが変わりました`（終了コード 1）
- CI: `gh run list --commit f008c1e --json databaseId,conclusion,status` は `[{"conclusion":"success","databaseId":47996998516,"status":"completed"}]`（`rc=0`）
- データ: 利用者の作成・投稿・フォローなどは全て UI（サインアップは本物の画面。パスワードは実行時に作り、記録していない）
- 項目ごとの数値とコンソール・通信の記録: [summary.json](evidence/epic-0013-r2/summary.json)、操作の記録: [driver.log](evidence/epic-0013-r2/driver.log)

## 結果

PASS。EPIC の 6 つの AC が全て満たされた。コンソールのエラー・警告と失敗した通信は、想定した 404 と中断した SSE を除いて 0。

## 受け入れ条件

利用者 4 人（アキ = A、ビー = B、シー = C、ディー = D）。B のページは 2 枚（B と B2）で、一方が `/direct`、他方が会話画面を開いて待った。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A が B のプロフィールの「メッセージ」から会話を始め、「こんにちは、ビーさん」を送る。失敗: 1,001 字、空 | PASS。A の画面に 26ms で出て、B の会話画面に 2,818ms、B の `/direct` の一覧に 2,830ms で出た（5 秒以内）。1,001 字は「1,000 字までです（1,001 字）」が出て「送信」は無効、空も無効 | 空の一覧 [1280](evidence/epic-0013-r2/AC1-inbox-empty-1280.png)・[768](evidence/epic-0013-r2/AC1-inbox-empty-768.png)・[375](evidence/epic-0013-r2/AC1-inbox-empty-375.png)、ボタン [1280](evidence/epic-0013-r2/AC1-profile-message-button-1280.png)・[768](evidence/epic-0013-r2/AC1-profile-message-button-768.png)・[375](evidence/epic-0013-r2/AC1-profile-message-button-375.png)、空の会話 [1280](evidence/epic-0013-r2/AC1-conversation-empty-1280.png)・[768](evidence/epic-0013-r2/AC1-conversation-empty-768.png)・[375](evidence/epic-0013-r2/AC1-conversation-empty-375.png)、A 送信後 [1280](evidence/epic-0013-r2/AC1-A-after-send-1280.png)・[768](evidence/epic-0013-r2/AC1-A-after-send-768.png)・[375](evidence/epic-0013-r2/AC1-A-after-send-375.png)、B の会話 [1280](evidence/epic-0013-r2/AC1-B-conversation-1280.png)・[768](evidence/epic-0013-r2/AC1-B-conversation-768.png)・[375](evidence/epic-0013-r2/AC1-B-conversation-375.png)、B の一覧 [1280](evidence/epic-0013-r2/AC1-B-inbox-after-1280.png)・[768](evidence/epic-0013-r2/AC1-B-inbox-after-768.png)・[375](evidence/epic-0013-r2/AC1-B-inbox-after-375.png)、1,001 字 [1280](evidence/epic-0013-r2/AC1-fail-toolong-1280.png)・[768](evidence/epic-0013-r2/AC1-fail-toolong-768.png)・[375](evidence/epic-0013-r2/AC1-fail-toolong-375.png)、空 [1280](evidence/epic-0013-r2/AC1-fail-empty-1280.png)・[768](evidence/epic-0013-r2/AC1-fail-empty-768.png)・[375](evidence/epic-0013-r2/AC1-fail-empty-375.png) |
| AC-2 | A が 3MB の JPEG を送る。A が B の投稿詳細の「共有」から B に送り、B がカードを押す。失敗: 10MB + 1 バイトの写真、会話が無い C の「共有」 | PASS。写真は B の会話に 1,792ms で出て読み込み済み。`src` は `/api/direct/media/<id>/w640`（保存先の URL は出ない）。共有は B の会話に投稿のカード（投稿者名・キャプション・画像 1 枚）が 807ms で出て、押すと元の投稿詳細 `/p/<id>` に移った。10MB 超は送信前に「ファイルが大きすぎます（1 枚 10MB まで）」で拒まれ、保存先（3910）への通信は 0 件。C の共有ダイアログは「会話がありません」で「送信」ボタンが 0 個 | A 写真 [1280](evidence/epic-0013-r2/AC2-A-photo-sent-1280.png)・[768](evidence/epic-0013-r2/AC2-A-photo-sent-768.png)・[375](evidence/epic-0013-r2/AC2-A-photo-sent-375.png)、B 写真 [1280](evidence/epic-0013-r2/AC2-B-photo-1280.png)・[768](evidence/epic-0013-r2/AC2-B-photo-768.png)・[375](evidence/epic-0013-r2/AC2-B-photo-375.png)、10MB 超 [1280](evidence/epic-0013-r2/AC2-fail-over10mb-1280.png)・[768](evidence/epic-0013-r2/AC2-fail-over10mb-768.png)・[375](evidence/epic-0013-r2/AC2-fail-over10mb-375.png)、共有ダイアログ [1280](evidence/epic-0013-r2/AC2-share-dialog-1280.png)・[768](evidence/epic-0013-r2/AC2-share-dialog-768.png)・[375](evidence/epic-0013-r2/AC2-share-dialog-375.png)、送信後 [1280](evidence/epic-0013-r2/AC2-share-sent-1280.png)・[768](evidence/epic-0013-r2/AC2-share-sent-768.png)・[375](evidence/epic-0013-r2/AC2-share-sent-375.png)、カード [1280](evidence/epic-0013-r2/AC2-B-card-1280.png)・[768](evidence/epic-0013-r2/AC2-B-card-768.png)・[375](evidence/epic-0013-r2/AC2-B-card-375.png)、開いた投稿 [1280](evidence/epic-0013-r2/AC2-B-card-opened-post-1280.png)・[768](evidence/epic-0013-r2/AC2-B-card-opened-post-768.png)・[375](evidence/epic-0013-r2/AC2-B-card-opened-post-375.png)、会話なし [1280](evidence/epic-0013-r2/AC2-fail-share-no-conversation-1280.png)・[768](evidence/epic-0013-r2/AC2-fail-share-no-conversation-768.png)・[375](evidence/epic-0013-r2/AC2-fail-share-no-conversation-375.png) |
| AC-3 | A が D との新しい会話で「既読の試験です」を送る（D は開いていない）。D が会話を開く。続けて A がもう 1 通送る | PASS。D が開く前は「既読」が 0 個。D が開いてから 1,860ms で A の画面の最後のメッセージの下に「既読」が 1 つ出た。A がもう 1 通送ると「既読」は 0 個に戻った | 前 [1280](evidence/epic-0013-r2/AC3-A-before-read-1280.png)・[768](evidence/epic-0013-r2/AC3-A-before-read-768.png)・[375](evidence/epic-0013-r2/AC3-A-before-read-375.png)、D の一覧 [1280](evidence/epic-0013-r2/AC3-D-inbox-unread-1280.png)・[768](evidence/epic-0013-r2/AC3-D-inbox-unread-768.png)・[375](evidence/epic-0013-r2/AC3-D-inbox-unread-375.png)、既読 [1280](evidence/epic-0013-r2/AC3-A-read-1280.png)・[768](evidence/epic-0013-r2/AC3-A-read-768.png)・[375](evidence/epic-0013-r2/AC3-A-read-375.png)、D の会話 [1280](evidence/epic-0013-r2/AC3-D-conversation-1280.png)・[768](evidence/epic-0013-r2/AC3-D-conversation-768.png)・[375](evidence/epic-0013-r2/AC3-D-conversation-375.png)、再送後 [1280](evidence/epic-0013-r2/AC3-A-after-new-message-1280.png)・[768](evidence/epic-0013-r2/AC3-A-after-new-message-768.png)・[375](evidence/epic-0013-r2/AC3-A-after-new-message-375.png) |
| AC-4 | A が写真のストーリーを投稿。B が `/stories/<A>` の返信欄に「すてきなストーリー！」を送る。A が `/direct` から開く。失敗: 空の返信、ストーリーが無い C の `/stories/<C>` | PASS。空では「送信」が無効。送信後に「送信しました」。A の一覧の先頭は「ビー すてきなストーリー！ 未読 1 件」、開くと A と B の会話（AC-1 と同じ id）に「ビー さんがストーリーに返信しました」と本文が出た。ストーリーが無い利用者は「ページが見つかりません」（HTTP 404、想定） | 空 [1280](evidence/epic-0013-r2/AC4-fail-empty-reply-1280.png)・[768](evidence/epic-0013-r2/AC4-fail-empty-reply-768.png)・[375](evidence/epic-0013-r2/AC4-fail-empty-reply-375.png)、入力 [1280](evidence/epic-0013-r2/AC4-B-story-reply-typed-1280.png)・[768](evidence/epic-0013-r2/AC4-B-story-reply-typed-768.png)・[375](evidence/epic-0013-r2/AC4-B-story-reply-typed-375.png)、送信後 [1280](evidence/epic-0013-r2/AC4-B-story-reply-sent-1280.png)・[768](evidence/epic-0013-r2/AC4-B-story-reply-sent-768.png)・[375](evidence/epic-0013-r2/AC4-B-story-reply-sent-375.png)、A の一覧 [1280](evidence/epic-0013-r2/AC4-A-inbox-1280.png)・[768](evidence/epic-0013-r2/AC4-A-inbox-768.png)・[375](evidence/epic-0013-r2/AC4-A-inbox-375.png)、A の会話 [1280](evidence/epic-0013-r2/AC4-A-conversation-story-reply-1280.png)・[768](evidence/epic-0013-r2/AC4-A-conversation-story-reply-768.png)・[375](evidence/epic-0013-r2/AC4-A-conversation-story-reply-375.png)、ストーリー無し [1280](evidence/epic-0013-r2/AC4-fail-no-story-1280.png)・[768](evidence/epic-0013-r2/AC4-fail-no-story-768.png)・[375](evidence/epic-0013-r2/AC4-fail-no-story-375.png) |
| AC-5 | 参加者でない C が A と B の会話の `/direct/<id>` を開く。ほかに、存在しない id、C による写真の URL、ログアウト中 | PASS。C は HTTP 404 と「ページが見つかりません」。会話の本文・投稿・ストーリーの文字は 0 件、「送信された写真」は 0 枚。写真の URL は C が 404、B が 200。存在しない id も 404。ログアウト中は `/accounts/login` に移る | C [1280](evidence/epic-0013-r2/AC5-C-not-found-1280.png)・[768](evidence/epic-0013-r2/AC5-C-not-found-768.png)・[375](evidence/epic-0013-r2/AC5-C-not-found-375.png)、存在しない id [1280](evidence/epic-0013-r2/AC5-C-random-id-1280.png)・[768](evidence/epic-0013-r2/AC5-C-random-id-768.png)・[375](evidence/epic-0013-r2/AC5-C-random-id-375.png)、ログアウト中 [1280](evidence/epic-0013-r2/AC5-guest-redirect-1280.png)・[768](evidence/epic-0013-r2/AC5-guest-redirect-768.png)・[375](evidence/epic-0013-r2/AC5-guest-redirect-375.png) |
| AC-6 | 全画面でコンソールと通信を数える | PASS。下の「ブラウザの状態」。エラー・警告・失敗は想定した 404 と中断した SSE だけ | [summary.json](evidence/epic-0013-r2/summary.json) |

キーボード: `/direct/<id>` で Tab は ナビ → 「その他」→ 一覧の会話 → 投稿カード → メッセージ欄 → 「メッセージ」の順に届く（`KBD.order`）。全 3 幅で `scrollWidth` は幅と同じだった（`scrollWidth`）。

`link[rel=preload][as=image]` の数: 未計測（グリッドの画面が無い）。

## ブラウザの状態

5 つのコンテキスト（A・B・B2・C・D）の全ページの記録（`events` 35 件）。

| 種類 | 件数 | 内訳 |
|---|---|---|
| コンソールの警告・`pageerror` | 0 | – |
| コンソールのエラー | 3 | 全て 404 の `Failed to load resource`（下の想定した 404 に対応） |
| 状態 400 以上の応答 | 3 | 想定した 404 のみ: `/stories/<C>`（ストーリー無し、AC-4）、`/direct/<A と B の会話>`（C、AC-5）、`/direct/<存在しない id>`（C、AC-5） |
| `requestfailed` | 29 | 全て `net::ERR_ABORTED` の `GET /api/notifications/stream`（20）と `GET /api/direct/stream`（9）。画面遷移・閉じる時に中断された SSE。アプリの失敗ではない |

想定外のエラー・警告・失敗は 0 件。

## 回帰

回帰の証拠は CI（[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）。試験した sha `f008c1e` の CI は run 47996998516、`conclusion: success`、`status: completed`。verify と各 PBI の E2E はこの試験では再実行していない（`未実行`: CI が同じ sha で実行済みのため）。

後始末: `node scripts/slot.mjs drop 1` は `rc=0`、`slot 1 のポート 3101 のプロセスを 0 個止めました`（試験用のサーバーは駆動スクリプトが自分で止めたため。記録: [slot-drop.txt](evidence/epic-0005-r4/slot-drop.txt)）。`lsof -ti tcp:3101` は何も出さなかった（`rc=1`）。

## 見つけた問題

なし。
