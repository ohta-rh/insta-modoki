---
type: TestReport
title: EPIC #16 縦型動画フィードの総合試験（2 回目）
description: 統合ブランチ m4/phase3 の e429c6f で、EPIC #16 の 4 つの受け入れ条件と、1 回目に見つけた作者リンクの幅（#143 の修正）を実ブラウザ（Google Chrome）で確かめた。全て PASS。
tags: [epic-test]
---

# EPIC #16 縦型動画フィードの総合試験（2 回目）

## 対象

- EPIC: [#16](https://github.com/ohta-rh/insta-modoki/issues/16)（子 PBI #53、バグ #143）。1 回目: [epic-0016-reels.md](epic-0016-reels.md)
- 試験した commit: `e429c6f`（統合ブランチ `m4/phase3`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)）。#143 の修正（`min-w-11`）を含む
- 日付: 2026-12-04
- スロット: 3（`http://localhost:3103`。`pnpm build` → `PORT=3103 pnpm start --var APP_ENV:local`、初期化した空のスロット）
- OS: macOS 26.2
- ブラウザ: Google Chrome（安定版、画面あり）。`browser.version()` は [summary.json](evidence/epic-0016-r2/summary.json) の `version`
- 操作の手段: chrome-devtools の MCP は `list_pages` が 2 回とも失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` の使い捨てプロファイルの Chrome を操作した。幅は 1280・768・375（高さ 900）。
- データ: 利用者（表示名「あ」「表示a」）のサインアップと動画の投稿（3 秒 6 本・60 秒 1 本）は全て UI。動画は ffmpeg の libx264（H.264）360x640（3・60・61 秒）。
- 項目ごとの数値: [summary.json](evidence/epic-0016-r2/summary.json)、[axe.json](evidence/epic-0016-r2/axe.json)

## 結果

PASS。EPIC の 4 つの AC が全て満たされ、1 回目の指摘（作者リンクが幅 36px）は直っていた。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | 空の `/reels` → `/reels/create`。61 秒の H.264 を選ぶ。3 秒 6 本（2 人）を投稿したあと 60 秒の動画を選び、説明・キャプションを入れて投稿 | PASS。空は「まだリールがありません」。61 秒は選んだ時点で「動画は 60 秒までです」が出て「投稿」は無効、PUT は 0 件。60 秒は警告なしで投稿でき `/reels` の先頭（「あ はじめての #リール」）に出る。未ログインの `/reels` は `/accounts/login` に移る。プロフィールのグリッドのポスター 4 枚が全て読み込み済み | 空 [1280](evidence/epic-0016-r2/AC1-empty-feed-1280.png)・[768](evidence/epic-0016-r2/AC1-empty-feed-768.png)・[375](evidence/epic-0016-r2/AC1-empty-feed-375.png)、作成 [1280](evidence/epic-0016-r2/AC1-create-empty-1280.png)・[768](evidence/epic-0016-r2/AC1-create-empty-768.png)・[375](evidence/epic-0016-r2/AC1-create-empty-375.png)、61 秒（失敗の経路）[1280](evidence/epic-0016-r2/AC1-61s-refused-1280.png)・[768](evidence/epic-0016-r2/AC1-61s-refused-768.png)・[375](evidence/epic-0016-r2/AC1-61s-refused-375.png)、60 秒を選択 [1280](evidence/epic-0016-r2/AC1-60s-selected-1280.png)・[768](evidence/epic-0016-r2/AC1-60s-selected-768.png)・[375](evidence/epic-0016-r2/AC1-60s-selected-375.png)、先頭 [1280](evidence/epic-0016-r2/AC1-60s-first-in-feed-1280.png)・[768](evidence/epic-0016-r2/AC1-60s-first-in-feed-768.png)・[375](evidence/epic-0016-r2/AC1-60s-first-in-feed-375.png)、未ログイン [1280](evidence/epic-0016-r2/AC1-unauth-redirect-1280.png)・[768](evidence/epic-0016-r2/AC1-unauth-redirect-768.png)・[375](evidence/epic-0016-r2/AC1-unauth-redirect-375.png)、グリッド [1280](evidence/epic-0016-r2/AC1-profile-grid-poster-1280.png)・[768](evidence/epic-0016-r2/AC1-profile-grid-poster-768.png)・[375](evidence/epic-0016-r2/AC1-profile-grid-poster-375.png) |
| AC-2 | 7 本ある `/reels` で、スナップのコンテナを 1 画面ぶんずつ 6 回下へスクロール | PASS。コンテナは `snap-y snap-mandatory`、各動画の高さは画面と同じ 900px。開いた直後は先頭だけ再生（muted）。6 回とも再生中は画面内の 1 本だけ（muted）。3 回目で 5 → 7 本に増え（2 ページ目）、7 本目まで届いた | 先頭 [1280](evidence/epic-0016-r2/AC2-first-playing-1280.png)・[768](evidence/epic-0016-r2/AC2-first-playing-768.png)・[375](evidence/epic-0016-r2/AC2-first-playing-375.png)、3 本目 [1280](evidence/epic-0016-r2/AC2-scroll-3-1280.png)・[768](evidence/epic-0016-r2/AC2-scroll-3-768.png)・[375](evidence/epic-0016-r2/AC2-scroll-3-375.png)、7 本目 [1280](evidence/epic-0016-r2/AC2-scroll-6-1280.png)・[768](evidence/epic-0016-r2/AC2-scroll-6-768.png)・[375](evidence/epic-0016-r2/AC2-scroll-6-375.png) |
| AC-3 | `reducedMotion: 'reduce'` で `/reels`。通常設定でキーボード（↓ j ↑ k Space m）と Tab | PASS。視差効果を減らす設定では 5 本とも一時停止で「再生」ボタンが 5 個、押すと再生が始まる。↓ j で次（1→2）、↑ k で前（1→0）、Space で再生 → 一時停止、m で「音声」の `aria-pressed` が false → true → false。Tab は ナビ → 「その他」→「音声」→「リールを投稿」→ 作者「あ」→「一時停止」の順で全てに届く | 設定あり [1280](evidence/epic-0016-r2/AC3-reduced-motion-1280.png)・[768](evidence/epic-0016-r2/AC3-reduced-motion-768.png)・[375](evidence/epic-0016-r2/AC3-reduced-motion-375.png)、キーボードの後 [1280](evidence/epic-0016-r2/AC3-keyboard-after-1280.png)・[768](evidence/epic-0016-r2/AC3-keyboard-after-768.png)・[375](evidence/epic-0016-r2/AC3-keyboard-after-375.png)、[Tab のフォーカス 1280](evidence/epic-0016-r2/AC3-tab-focus-1280.png) |
| AC-4 | 全画面でコンソール・通信を数える。`/reels` と `/reels/create` を 375・1024・1280px で axe | PASS。コンソールのエラー・警告・`pageerror` は 0、状態 400 以上の応答は 0。axe は 6 通りとも違反 0 件（重大・深刻 0）。別の利用者（表示名「表示a」）の `/reels` も 5 本表示、`scrollWidth` は幅と同じ | [1280](evidence/epic-0016-r2/AC4-viewer-b-1280.png)・[768](evidence/epic-0016-r2/AC4-viewer-b-768.png)・[375](evidence/epic-0016-r2/AC4-viewer-b-375.png)、[axe.json](evidence/epic-0016-r2/axe.json) |

### 作者リンクの寸法（#143 の確認）

7 本のリールにある作者リンクを全て測った（表示名「あ」= 1 字が 4 本、「表示a」が 3 本）。期待は 44×44px 以上、`document.documentElement.scrollWidth` が画面の幅以下。

| 画面の幅 | 「あ」（1 字） | 「表示a」 | scrollWidth | 判定 |
|---|---|---|---|---|
| 375px | 44 × 44 | 44 × 44 | 375 | PASS |
| 1024px | 44 × 44 | 44 × 44 | 1024 | PASS |
| 1280px | 44 × 44 | 44 × 44 | 1280 | PASS |

写真: [375](evidence/epic-0016-r2/LINK-375.png)・[1024](evidence/epic-0016-r2/LINK-1024.png)・[1280](evidence/epic-0016-r2/LINK-1280.png)（左下が作者リンク）。1 回目は「表示a」が 36 × 44px だった。

## ブラウザの状態

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ 2 人、作成（61 秒・3 秒 6 本・60 秒）、`/reels`（スクロール・キーボード・視差効果）、未ログイン、プロフィール、別の利用者の `/reels` | 0（`pageerror` も 0） | 状態 400 以上の応答は 0。`requestfailed` 16 件は全て `net::ERR_ABORTED`（画面遷移で中断された通知の SSE `GET /api/notifications/stream` 13、投稿のあとで外れたプレビューの `blob:` 1、プロフィールを離れる時に中断された画像 2）。アプリの失敗ではない（1 回目と同じ） |
| axe の確認用の別の利用者（`/reels`・`/reels/create` × 3 幅） | 0 | 0 |

## 回帰

| 確認 | 終了コード・結果 |
|---|---|
| `PORT=3103 node scripts/heavy.mjs pnpm exec playwright test e2e/reels.spec.ts --project=chromium`（#53 と #143 の E2E） | `rc=0`、`16 passed (19.0s)`（「表示名が 1 字でも書き手のリンクは 44px 以上」3 幅を含む）。記録: [e2e-reels.txt](evidence/epic-0016-r2/e2e-reels.txt) |
| `PORT=3103 node scripts/verify.mjs` | `rc=0`、`442 passed (1.8m)`、`verify: OK e429c6f`、初期 JS 161,285 バイト（上限 170,000）。記録: [verify.txt](evidence/epic-0016-r2/verify.txt) |

注: 最初の E2E は、UI で作った 7 本がスロットに残っていたため 1 件が落ち（`toHaveCount(3)` に 5 本）、残りは実行されなかった。この spec は「リールがあるのは自分だけ」を前提にする（spec の冒頭のコメント）。製品の不具合ではなくデータの残りなので、`slot.mjs reset 3` で空に戻して流し直し、上の結果を得た。

## 見つけた問題

なし。
