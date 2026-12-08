---
type: TestReport
title: EPIC #16 縦型動画フィードの総合試験（3 回目）
description: f008c1e（m4/phase3）で、EPIC #16 の 4 つの受け入れ条件をヘッドレスの Google Chrome 158 でやり直した（ADR-0048、ADR-0096、ADR-0097）。全て満たし、結果は PASS。
tags: [epic-test]
---

# EPIC #16 縦型動画フィードの総合試験（3 回目）

## 対象

- EPIC: [#16](https://github.com/ohta-rh/insta-modoki/issues/16)（子 PBI #53、バグ #143）。前回: [epic-0016-reels-r2.md](epic-0016-reels-r2.md)（PASS）
- 試験した commit: `f008c1e3b0f929fbe4624a0bc98c3d12abecec0a`（統合ブランチ `m4/phase3`、ブランチ `epic-test/batch-a`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)）。EPIC #5・#13・#15・#16 を 1 回のビルド・1 回のアプリ起動で続けて試験した（[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）
- 日付: 2026-12-08
- スロット: 1（`http://localhost:3101`、`pnpm build`（`node scripts/heavy.mjs pnpm build`、`rc=0`）→ `PORT=3101 pnpm start --var APP_ENV:local`、初期化した空のスロット。E2E_HARNESS なし）
- OS: macOS 26.2
- ブラウザ: Google Chrome `158.0.8127.108`（`browser.version()`）、headless（`chromium.launch({ channel: 'chrome', headless: true })`、使い捨てのプロファイル。画面は出ていない）。幅は 1280（高さ 900）・768（1024）・375（812）
- 手前のアプリ（front-most app）: EPIC #5 の報告の「見つけた問題」の注を参照（全 EPIC の駆動で Google Chrome → Slack。利用者自身の切り替えと見ている）
- 再試験の要否: `node scripts/retest-needed.mjs e429c6f HEAD` の 1 行目は `retest-needed: 99 個の製品のファイルが変わりました`（終了コード 1）
- CI: `gh run list --commit f008c1e --json databaseId,conclusion,status` は `[{"conclusion":"success","databaseId":47996998516,"status":"completed"}]`（`rc=0`）
- データ: 利用者の作成・投稿・フォローなどは全て UI（サインアップは本物の画面。パスワードは実行時に作り、記録していない）
- 項目ごとの数値とコンソール・通信の記録: [summary.json](evidence/epic-0016-r3/summary.json)、操作の記録: [driver.log](evidence/epic-0016-r3/driver.log)

## 結果

PASS。EPIC の 4 つの AC が全て満たされた。コンソールのエラー・警告は 0、状態 400 以上の応答は 0。動画は ffmpeg の libx264（H.264）360x640 の 3 秒・60 秒・61 秒を作って使った（`e2e/fixtures` の VP9 は使っていない）。

## 受け入れ条件

利用者: 表示名「あ」（動画の投稿者）と「表示a」。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | 空の `/reels` → `/reels/create`。61 秒の H.264 を選ぶ。3 秒 6 本（「表示a」3 本・「あ」3 本）を投稿したあと 60 秒を選び、説明・キャプションを入れて投稿。ログアウト中の `/reels`。プロフィールのグリッド | PASS。空は「まだリールがありません」。61 秒は選んだ時点で「動画は 60 秒までです」が出て「投稿」は無効、PUT は 0 件。60 秒は警告なしで投稿でき `/reels` の先頭（「あ はじめての #リール」）に出る。ログアウト中の `/reels` は `/accounts/login` に移る。プロフィールのグリッドのポスター 4 枚は全て読み込み済み | 空 [1280](evidence/epic-0016-r3/AC1-empty-feed-1280.png)・[768](evidence/epic-0016-r3/AC1-empty-feed-768.png)・[375](evidence/epic-0016-r3/AC1-empty-feed-375.png)、作成 [1280](evidence/epic-0016-r3/AC1-create-empty-1280.png)・[768](evidence/epic-0016-r3/AC1-create-empty-768.png)・[375](evidence/epic-0016-r3/AC1-create-empty-375.png)、61 秒（失敗） [1280](evidence/epic-0016-r3/AC1-61s-refused-1280.png)・[768](evidence/epic-0016-r3/AC1-61s-refused-768.png)・[375](evidence/epic-0016-r3/AC1-61s-refused-375.png)、60 秒を選択 [1280](evidence/epic-0016-r3/AC1-60s-selected-1280.png)・[768](evidence/epic-0016-r3/AC1-60s-selected-768.png)・[375](evidence/epic-0016-r3/AC1-60s-selected-375.png)、先頭 [1280](evidence/epic-0016-r3/AC1-60s-first-in-feed-1280.png)・[768](evidence/epic-0016-r3/AC1-60s-first-in-feed-768.png)・[375](evidence/epic-0016-r3/AC1-60s-first-in-feed-375.png)、未ログイン [1280](evidence/epic-0016-r3/AC1-unauth-redirect-1280.png)・[768](evidence/epic-0016-r3/AC1-unauth-redirect-768.png)・[375](evidence/epic-0016-r3/AC1-unauth-redirect-375.png)、グリッド [1280](evidence/epic-0016-r3/AC1-profile-grid-poster-1280.png)・[768](evidence/epic-0016-r3/AC1-profile-grid-poster-768.png)・[375](evidence/epic-0016-r3/AC1-profile-grid-poster-375.png) |
| AC-2 | 7 本ある `/reels` で、スナップのコンテナを 1 画面ぶんずつ 6 回下へスクロール | PASS。コンテナは `scroll-snap-type: y mandatory`、各動画の高さは画面と同じ 900px。開いた直後は先頭だけ再生（muted）。6 回とも、再生中は画面内の 1 本だけ（`muted: true`）。3 回目で 5 → 7 本に増え（2 ページ目）、7 本目まで届いた | 先頭 [1280](evidence/epic-0016-r3/AC2-first-playing-1280.png)・[768](evidence/epic-0016-r3/AC2-first-playing-768.png)・[375](evidence/epic-0016-r3/AC2-first-playing-375.png)、3 回目 [1280](evidence/epic-0016-r3/AC2-scroll-3-1280.png)・[768](evidence/epic-0016-r3/AC2-scroll-3-768.png)・[375](evidence/epic-0016-r3/AC2-scroll-3-375.png)、7 本目 [1280](evidence/epic-0016-r3/AC2-scroll-6-1280.png)・[768](evidence/epic-0016-r3/AC2-scroll-6-768.png)・[375](evidence/epic-0016-r3/AC2-scroll-6-375.png) |
| AC-3 | `reducedMotion: 'reduce'` で `/reels`。通常設定でキーボード（j・↓・k・↑・Space・m・M）と Tab | PASS。視差効果を減らす設定では 5 本とも一時停止で「再生」ボタンが 5 個、押すと再生が始まる。j と ↓ で次（0→1→2）、k と ↑ で前（2→1→0）、Space で再生 → 一時停止 → 再生、m / M で「音声」の `aria-pressed` が false → true → false。Tab は ナビ → 「その他」→「音声」→「リールを投稿」→ 作者「あ」→「一時停止」の順で全てに届く | 設定あり [1280](evidence/epic-0016-r3/AC3-reduced-motion-1280.png)・[768](evidence/epic-0016-r3/AC3-reduced-motion-768.png)・[375](evidence/epic-0016-r3/AC3-reduced-motion-375.png)、キーボードの後 [1280](evidence/epic-0016-r3/AC3-keyboard-after-1280.png)・[768](evidence/epic-0016-r3/AC3-keyboard-after-768.png)・[375](evidence/epic-0016-r3/AC3-keyboard-after-375.png)、[Tab のフォーカス 1280](evidence/epic-0016-r3/AC3-tab-focus-1280.png) |
| AC-4 | 全画面でコンソール・通信を数える。`/reels` と `/reels/create` を 375・1024・1280px で axe。作者リンクの寸法 | PASS。コンソールのエラー・警告・`pageerror` は 0、状態 400 以上の応答は 0。axe は 6 通りとも違反 0 件。作者リンクは「表示a」の `/reels` に出た 5 本（「あ」4 本・「表示a」1 本）全て 44 × 44px、`scrollWidth` は 375 / 1024 / 1280 とも幅と同じ | 別の利用者 [1280](evidence/epic-0016-r3/AC4-viewer-b-1280.png)・[768](evidence/epic-0016-r3/AC4-viewer-b-768.png)・[375](evidence/epic-0016-r3/AC4-viewer-b-375.png)、作者リンク [375](evidence/epic-0016-r3/LINK-375.png)・[1024](evidence/epic-0016-r3/LINK-1024.png)・[1280](evidence/epic-0016-r3/LINK-1280.png)、[summary.json](evidence/epic-0016-r3/summary.json) の `AC4` |

### `link[rel=preload][as=image]` の数

| 画面 | 数 | 期待 |
|---|---|---|
| プロフィールのグリッド | 0 | 0 |
| `/reels`（グリッドではない） | 0 | – |

## ブラウザの状態

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ 2 人、作成（61 秒・3 秒 6 本・60 秒）、`/reels`（スクロール・キーボード・視差効果）、未ログイン、プロフィール、別の利用者の `/reels` | 0（`pageerror` も 0） | 状態 400 以上の応答は 0。`requestfailed` は全て `net::ERR_ABORTED`（画面遷移で中断された通知の SSE、移動で中断された画像 `w640.webp` 8 件・動画 `orig.mp4` 6 件、投稿のあとで外れたプレビューの `blob:` 3 件、チャンク 1 件、favicon 1 件）。アプリの失敗ではない（前回と同じ扱い） |

## 回帰

回帰の証拠は CI（[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）。試験した sha `f008c1e` の CI は run 47996998516、`conclusion: success`、`status: completed`。verify と各 PBI の E2E はこの試験では再実行していない（`未実行`: CI が同じ sha で実行済みのため）。

後始末: `node scripts/slot.mjs drop 1` は `rc=0`、`slot 1 のポート 3101 のプロセスを 0 個止めました`（試験用のサーバーは駆動スクリプトが自分で止めたため。記録: [slot-drop.txt](evidence/epic-0005-r4/slot-drop.txt)）。`lsof -ti tcp:3101` は何も出さなかった（`rc=1`）。

## 見つけた問題

なし。
