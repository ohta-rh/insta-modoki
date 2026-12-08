---
type: TestReport
title: EPIC #9 ストーリーの総合試験（4 回目・r3）
description: ADR-0048 のやり直し。f008c1e（m4/phase3）で、EPIC #9 の 5 つの受け入れ条件を ヘッドレスの Google Chrome 158 で確かめ直した。全て PASS。
tags: [epic-test]
---

# EPIC #9 ストーリーの総合試験（r3）

## 対象

- EPIC: [#9](https://github.com/ohta-rh/insta-modoki/issues/9)。過去: [1 回目](epic-0009-stories.md)、[r2](epic-0009-stories-r2.md)（80aa192、PASS）
- 試験した commit: `f008c1e`（`origin/m4/phase3`、ブランチ `epic-test/batch-c`）
- 日付: 2026-12-08。スロット: 4（`http://localhost:3104`、本番ビルド `pnpm build` → Playwright の `webServer` が `pnpm start --test-scheduled --var E2E_HARNESS:1 --var APP_ENV:local`。空のスロットから）。pnpm 12.18.0
- OS: macOS 26.2（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（`browser.version()`）、**ヘッドレス**（`channel: 'chrome'`、`headless: true`、使い捨てのプロファイル。[pw.config.ts.txt](evidence/epic-0009-r3/pw.config.ts.txt)）
- 手前のアプリ（front-most app）: 手順の前 `Slack`、後 `Slack`（同じ）。窓は出ていない
- CI（回帰の証拠、[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）: `gh run list --commit f008c1e3b0f929fbe4624a0bc98c3d12abecec0a --json databaseId,conclusion,status` → 実行 47996998516 `success`（`completed`）。verify と回帰の E2E はこの回で流していない
- 前回: r2（試験した commit `80aa192`）。`node scripts/retest-needed.mjs 80aa192 HEAD` の最初の行: `retest-needed: 384 個の製品のファイルが変わりました`（rc=1: 製品のコードが変わった）
- 操作の手段: `@playwright/test` の実行器に `channel: 'chrome'`・`headless: true` を設定し、`node scripts/heavy.mjs pnpm exec playwright test -c .tmp_c/pw.config.ts <手順>` で流した（verify の鍵の下）。手順の台本は証拠のディレクトリに `.txt` で置いた。アプリは EPIC ごとの実行のたびに起こし直した（台本の修正の繰り返しのため、1 回の起動にはまとめていない）。ビルドは 1 回（`node scripts/heavy.mjs pnpm build`、rc=0）。幅は 1280×800・768×1024・375×812（`setViewportSize`）
- データ: 作者 A・C・D・E、見る人 B、F、H の 7 人は E2E ハーネス（`seedSession`、実装の `signInViaHarness`）で入れた。A の写真と動画のストーリー、F の 15 秒の動画、H の写真は画面から投稿した。C・D・E のストーリーと期限切れの E は DB に直接（ハーネス）。パスワードは実行時に生成し、記録に残していない
- 記録: [r3-results.json](evidence/epic-0009-r3/r3-results.json)（測定 36 行、不合格 0）、[r3-a11y.json](evidence/epic-0009-r3/r3-a11y.json)、[browser.txt](evidence/epic-0009-r3/browser.txt)、[ac2-replay.txt](evidence/epic-0009-r3/ac2-replay.txt)、[ac3-job-story-cleanup.txt](evidence/epic-0009-r3/ac3-job-story-cleanup.txt)、[ac5-tab-order-viewer.txt](evidence/epic-0009-r3/ac5-tab-order-viewer.txt)、台本 [epic9.spec.ts.txt](evidence/epic-0009-r3/epic9.spec.ts.txt)

## 結果

PASS。5 つの AC が全て満たされた。コンソールのエラー・警告と失敗した通信は、起こした 404 と画面遷移で中断される通知の配信を除いて 0。

## 受け入れ条件

各行の写真は 1280・768・375px の 3 枚（`-1280` を `-768`・`-375` に替える）。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A が写真と 5 秒の動画を画面から投稿。B が A・C をフォロー。B がホームを開き、A を押して、自動進行で最後まで。存在しない人の URL（失敗の経路） | PASS。トレイは「追加 → A（未視聴）→ C（未視聴）」。写真は 5,249 ms、動画は再生のあと次の人（C）へ（5,286 ms）。C は「ストーリー 1 / 1」で最後まで進むと `/` に閉じ、ダイアログは残らない。存在しない人は 404「ページが見つかりません」。axe 0 | [AC-1-create-photo](evidence/epic-0009-r3/AC-1-create-photo-1280.png)、[AC-1-create-video](evidence/epic-0009-r3/AC-1-create-video-1280.png)、[AC-1-home-tray](evidence/epic-0009-r3/AC-1-home-tray-1280.png)、[AC-1-viewer-photo](evidence/epic-0009-r3/AC-1-viewer-photo-1280.png)、[AC-1-viewer-video](evidence/epic-0009-r3/AC-1-viewer-video-1280.png)、[AC-1-viewer-next-person](evidence/epic-0009-r3/AC-1-viewer-next-person-1280.png)、[AC-1-closed-home](evidence/epic-0009-r3/AC-1-closed-home-1280.png)、[AC-1-story-missing](evidence/epic-0009-r3/AC-1-story-missing-1280.png) |
| AC-2 | B が全て見たあと、未読の D を足してホームを見る。D を開いて Esc で閉じる。A が閲覧者の一覧を開く。B の画面にボタンが無いこと。A の Server Action の要求を B と未ログインで再送 | PASS。トレイは「追加 → D（未視聴）→ A・C（視聴済み）」。A のリングは背景なしの灰色、D は自前のグラデーション。D を閉じると再読み込みなしで視聴済みになる。A の一覧に B が出る。B の画面にボタン 0。再送は B で `FORBIDDEN`、未ログインで `UNAUTHENTICATED`。axe 0 | [AC-2-tray-after-seen](evidence/epic-0009-r3/AC-2-tray-after-seen-1280.png)、[AC-2-tray-after-close](evidence/epic-0009-r3/AC-2-tray-after-close-1280.png)、[AC-2-viewers-list-author](evidence/epic-0009-r3/AC-2-viewers-list-author-1280.png)、[AC-2-viewer-no-button-b](evidence/epic-0009-r3/AC-2-viewer-no-button-b-1280.png) |
| AC-3 | 25 時間前の E のストーリー（行と 4 ファイル）を DB に直接。B がホームと `/stories/E` を開く。`pnpm jobs:run story-cleanup`。存在しないジョブ名（失敗の経路） | PASS。トレイに E は出ない（0 件）。URL は 404「ページが見つかりません」。ジョブは rc=0 で E の行と 4 ファイルが消え、生きている A の 2 行は残る。存在しないジョブ名は rc=2。ジョブのあともホームは 200 | [AC-3-home-without-expired](evidence/epic-0009-r3/AC-3-home-without-expired-1280.png)、[AC-3-expired-viewer-404](evidence/epic-0009-r3/AC-3-expired-viewer-404-1280.png) |
| AC-4 | 16 秒の動画、GIF、15 秒ちょうどの動画 | PASS。16 秒は選んだ時点で「動画は 15 秒までです」、「投稿」は押せず、非 GET の通信 0 件・行 0。GIF は形式の説明。15 秒は `story-15s.mp4（0:15）` で投稿でき `duration_ms=15000`。axe 0 | [AC-4-16s-refused](evidence/epic-0009-r3/AC-4-16s-refused-1280.png)、[AC-4-gif-refused](evidence/epic-0009-r3/AC-4-gif-refused-1280.png)、[AC-4-15s-accepted](evidence/epic-0009-r3/AC-4-15s-accepted-1280.png) |
| AC-5 | 視差効果を減らす設定の H が、Tab・Enter・Space だけで投稿し、トレイから A のビューアを開く。7 秒待つ。← / →・Esc。axe | PASS。Tab でピッカー → Enter → 代替テキスト → 投稿 → Space で投稿できた。ビューアは 7 秒後も「1 / 2」、動画の「2 / 2」も 7 秒後に進まない。← → で動き、Esc で閉じてトレイの項目に focus が戻る。ビューア内の Tab は「前へ → 次へ → ストーリーに返信 → 一時停止 → 閉じる」。axe は作成・トレイ・ビューアで重大・深刻 0 件 | [AC-5-create-submit-focus](evidence/epic-0009-r3/AC-5-create-submit-focus-1280.png)、[AC-5-home-tray](evidence/epic-0009-r3/AC-5-home-tray-1280.png)、[AC-5-viewer-reduced](evidence/epic-0009-r3/AC-5-viewer-reduced-1280.png) |

## ブラウザの状態

各ブラウザ文脈でコンソール（error・warning）、`pageerror`、`requestfailed`、状態 400 以上の応答を数えた（[r3-results.json](evidence/epic-0009-r3/r3-results.json) の `health`）。

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| 作成、ホーム、トレイ、ビューア、閲覧者の一覧、キーボード、axe | 0 | 0 |
| 失敗の経路（存在しない人・期限切れの `/stories/...`） | `Failed to load resource: 404` 2 件（起こした分） | 404 応答 2 件 |
| 全ての画面 | 0 | `/api/notifications/stream` の `net::ERR_ABORTED` が遷移のたびに出る（A 2 件、B 6 件。配信を遷移で中断した分で、`sse` に分けて数えた。アプリの失敗ではない） |

`link[rel=preload][as=image]`: この EPIC の画面にグリッドは無い。グリッドは [EPIC #87 r5](epic-0087-visual-r5.md) で数えた（全て 0）。

## 回帰

| 確認 | 結果 |
|---|---|
| CI 実行 47996998516（f008c1e） | `success`（`completed`）。verify と回帰の E2E はこの回で流していない |

## 見つけた問題

なし。
