---
type: TestReport
title: EPIC #11 通知の総合試験（r3）
description: ADR-0048 のやり直し。f008c1e（m4/phase3）で、EPIC #11 の 5 つの受け入れ条件を ヘッドレスの Google Chrome 158 で確かめ直した。全て PASS。通知のパネルの新しい作りでも、バッジは 5 秒以内に増え、配信が使えなくても 10 秒以内（9.9 秒）に増えた。
tags: [epic-test]
---

# EPIC #11 通知の総合試験（r3）

## 対象

- EPIC: [#11](https://github.com/ohta-rh/insta-modoki/issues/11)。過去: [1 回目](epic-0011-notifications.md)、[r2](epic-0011-notifications-r2.md)（5807758、PASS）
- 試験した commit: `f008c1e`（`origin/m4/phase3`、ブランチ `epic-test/batch-c`）
- 日付: 2026-12-08。スロット: 4（`http://localhost:3104`、本番ビルド `pnpm build` → Playwright の `webServer` が `pnpm start --test-scheduled --var E2E_HARNESS:1 --var APP_ENV:local`。空のスロットから）。pnpm 12.18.0
- OS: macOS 26.2（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（`browser.version()`）、**ヘッドレス**（`channel: 'chrome'`、`headless: true`、使い捨てのプロファイル。[pw.config.ts.txt](evidence/epic-0009-r3/pw.config.ts.txt)）
- 手前のアプリ（front-most app）: 手順の前 `Slack`、後 `Slack`（同じ）。窓は出ていない
- CI（回帰の証拠、[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）: `gh run list --commit f008c1e3b0f929fbe4624a0bc98c3d12abecec0a --json databaseId,conclusion,status` → 実行 47996998516 `success`（`completed`）。verify と回帰の E2E はこの回で流していない
- 前回: r2（試験した commit `5807758`）。`node scripts/retest-needed.mjs 5807758 HEAD` の最初の行: `retest-needed: 384 個の製品のファイルが変わりました`（rc=1: 製品のコードが変わった）
- 操作の手段: `@playwright/test` の実行器に `channel: 'chrome'`・`headless: true` を設定し、`node scripts/heavy.mjs pnpm exec playwright test -c .tmp_c/pw.config.ts <手順>` で流した（verify の鍵の下）。手順の台本は証拠のディレクトリに `.txt` で置いた。アプリは EPIC ごとの実行のたびに起こし直した（台本の修正の繰り返しのため、1 回の起動にはまとめていない）。ビルドは 1 回（`node scripts/heavy.mjs pnpm build`、rc=0）。幅は 1280×800・768×1024・375×812（`setViewportSize`）
- データ: A（投稿 8 件の持ち主）・B・S の 3 人は E2E ハーネスで入れ、別々のブラウザ文脈で操作した。いいね・コメント・フォローは B の画面から行った。AC-4 の古い通知（91・89・1 日前）は DB に直接（ハーネス `seedNotification`）。パスワードは実行時に生成し、記録に残していない
- 記録: [r3-results.json](evidence/epic-0011-r3/r3-results.json)（測定 26 行、不合格 0）、[r3-a11y.json](evidence/epic-0011-r3/r3-a11y.json)、[browser.txt](evidence/epic-0011-r3/browser.txt)、[ac4-job-notification-cleanup.txt](evidence/epic-0011-r3/ac4-job-notification-cleanup.txt)、[ac4-job-rerun-and-bad-name.txt](evidence/epic-0011-r3/ac4-job-rerun-and-bad-name.txt)、[ac5-tab-order-a-list.txt](evidence/epic-0011-r3/ac5-tab-order-a-list.txt)、台本 [epic11.spec.ts.txt](evidence/epic-0011-r3/epic11.spec.ts.txt)

## 結果

PASS。5 つの AC が全て満たされた。コンソールのエラー・警告と失敗した通信は、起こした分（配信の遮断、未ログインの配信）と画面遷移の中断を除いて 0。

## 受け入れ条件

各行の写真は 1280・768・375px の 3 枚（`-1280` を `-768`・`-375` に替える）。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A が `/` を開いたまま、B が A の投稿にいいね（3 回）。バッジの名前が「通知（未読 n 件）」になるまでを MutationObserver で測る。A が通知を開く。未ログインで配信を開く（失敗の経路） | PASS。1,500 / 2,004 / 2,004 ms（全て 5 秒以内）。通知のパネルに「ビーさんがあなたの投稿にいいねしました」が 3 行、開くとバッジが消え DB の未読 0。未ログインの配信は 401。axe 0 | [AC-1-a-before](evidence/epic-0011-r3/AC-1-a-before-1280.png)、[AC-1-a-badge](evidence/epic-0011-r3/AC-1-a-badge-1280.png)、[AC-1-b-liked](evidence/epic-0011-r3/AC-1-b-liked-1280.png)、[AC-1-a-panel](evidence/epic-0011-r3/AC-1-a-panel-1280.png)、[AC-1-a-list-page](evidence/epic-0011-r3/AC-1-a-list-page-1280.png) |
| AC-2 | B が 30 字ほどのコメントとフォロー。B が自分の投稿にいいねとコメント（失敗の経路）。A が一覧を見て、行を押す | PASS。新しい順でフォロー → コメント → いいね。コメントの行は本文の先頭を含む。行を押すと `/p/<投稿>`・`/<B>` へ移る。B 宛ての通知は 0 行。axe 0 | [AC-2-a-list](evidence/epic-0011-r3/AC-2-a-list-1280.png)、[AC-2-b-own-post](evidence/epic-0011-r3/AC-2-b-own-post-1280.png)、[AC-2-a-post-opened](evidence/epic-0011-r3/AC-2-a-post-opened-1280.png)、[AC-2-a-profile-opened](evidence/epic-0011-r3/AC-2-a-profile-opened-1280.png) |
| AC-3 | (a) タブを隠し Offline にして B が 2 件いいね、戻す。(b) 配信 `/api/notifications/stream` を abort で塞いで B がいいね | PASS。(a) 切れている間バッジは増えず（DB は 2）、戻して 13 ms でバッジが DB と同じ「通知（未読 2 件）」、3 秒後も同じ。(b) 9,948 ms（10 秒以内。ポーリングの周期が 10 秒なので、位相によって 10 秒の近くまで使う） | [AC-3-a-offline](evidence/epic-0011-r3/AC-3-a-offline-1280.png)、[AC-3-a-recovered](evidence/epic-0011-r3/AC-3-a-recovered-1280.png)、[AC-3-a-sse-blocked](evidence/epic-0011-r3/AC-3-a-sse-blocked-1280.png) |
| AC-4 | 91・89・1 日前の通知を A 宛てに入れ、`pnpm jobs:run notification-cleanup`。再実行と存在しない名前（失敗の経路） | PASS。rc=0、91 日前の 1 件だけが消えた（11 → 10 行、90 日より古い 0）。再実行は何も消さず rc=0、存在しない名前は rc=2 | [AC-4-a-before-job](evidence/epic-0011-r3/AC-4-a-before-job-1280.png)、[AC-4-a-after-job](evidence/epic-0011-r3/AC-4-a-after-job-1280.png) |
| AC-5 | B の `/notifications` と配信の最初のイベント（`userId=A` を付けても）。Tab と Enter。axe（B・空の人・A）。未ログインの `/notifications`（失敗の経路） | PASS。B の一覧は A 宛て 0 行で B 宛ての 1 件（エーさんがあなたの投稿にいいね）だけ。最初のイベントは `{"unreadCount":0}`（query を付けても同じ）。Tab は A の一覧の 10 行全てに届き、Enter で投稿詳細へ移る。axe は B・空・A の 1280 と 375 で重大・深刻 0 件。未ログインは 307 で `/accounts/login` | [AC-5-b-list](evidence/epic-0011-r3/AC-5-b-list-1280.png)、[AC-5-s-empty](evidence/epic-0011-r3/AC-5-s-empty-1280.png)、[AC-5-a-list-keyboard](evidence/epic-0011-r3/AC-5-a-list-keyboard-1280.png) |

## ブラウザの状態

[r3-results.json](evidence/epic-0011-r3/r3-results.json) の `health`。配信の要求のページ移動による `ERR_ABORTED` は `sse` に分け、失敗には数えていない。

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ相当、ホーム、通知のパネルと一覧、投稿、プロフィール、キーボード、axe | 0 | 0 |
| AC-1 の失敗の経路（未ログインの配信） | 0 | 401 応答 1 件（想定。API の要求） |
| AC-3 の配信を塞いだ手順（A） | `net::ERR_FAILED` 5 件（abort で塞いだ分） | 同じ配信の要求 5 件 |
| B の投稿画面への遷移 | 0 | 画像 `w640.webp` の `net::ERR_ABORTED` 1 件（読み込み中の遷移で中断。アプリの失敗ではない） |
| 全ての画面 | 0 | 配信の `ERR_ABORTED`（A 12 件、B 11 件） |

## 回帰

| 確認 | 結果 |
|---|---|
| CI 実行 47996998516（f008c1e） | `success`（`completed`）。verify と回帰の E2E はこの回で流していない |

## 見つけた問題

なし。
