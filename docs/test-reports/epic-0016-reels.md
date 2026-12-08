---
type: TestReport
title: EPIC #16 縦型動画フィードの総合試験
description: 統合ブランチ m4/phase3 の 2e3ceba で、EPIC #16 の 4 つの受け入れ条件を実ブラウザ（Google Chrome 158）で確かめた。4 つとも PASS。軽微な指摘が 1 件（短い表示名の作者リンクが幅 36px）。
tags: [epic-test]
---

# EPIC #16 縦型動画フィードの総合試験

## 対象

- EPIC: [#16](https://github.com/ohta-rh/insta-modoki/issues/16)（子 PBI #53）
- 試験した commit: `2e3ceba`（統合ブランチ `m4/phase3`、[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md) により `main` の代わり）
- 日付: 2026-12-03
- スロット: 3（`http://localhost:3103`。`pnpm build` → `PORT=3103 pnpm start --var APP_ENV:local`、空のスロット）
- OS: macOS 26.2
- ブラウザ: Google Chrome 158.0.8127.89（安定版、画面あり）
- 操作の手段: chrome-devtools の MCP は `list_pages` が 2 回とも失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。そのため [ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` の使い捨てプロファイルの Chrome を操作した。幅は 1280（高さ 900）・768（1024）・375（812）。
- データ: 利用者のサインアップ、動画の投稿（60 秒 1 本・3 秒 6 本）は全て UI。動画は ffmpeg の libx264（H.264）で作った 360x640 のテストパターン（3・60・61 秒）。
- 項目ごとの結果・Tab の順・ブラウザの状態: [summary.json](evidence/epic-0016/summary.json)、[summary2.json](evidence/epic-0016/summary2.json)

## 結果

PASS。EPIC の 4 つの AC が全て満たされた。軽微な指摘が 1 件ある（下の「見つけた問題」）。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | ナビの「リール」から `/reels`（空）→ `/reels/create`。61 秒の H.264 を選ぶ。3 秒の動画を 6 本投稿したあと、60 秒の動画を選んで説明・キャプションを入れて投稿 | PASS。61 秒は選んだ時点で「動画は 60 秒までです」が出て「投稿」は無効（`isDisabled` = true）、通信なし。60 秒は投稿でき `/reels` に移り、先頭（1 本目）が「六十秒の動画」。未ログインの `/reels` は `/accounts/login` に移る。動画の投稿はプロフィールのグリッドにポスター画像として出る（7 枚全て読み込み済み） | 空 [1280](evidence/epic-0016/AC1-empty-feed-1280.png)・[768](evidence/epic-0016/AC1-empty-feed-768.png)・[375](evidence/epic-0016/AC1-empty-feed-375.png)、作成 [1280](evidence/epic-0016/AC1-create-empty-1280.png)・[768](evidence/epic-0016/AC1-create-empty-768.png)・[375](evidence/epic-0016/AC1-create-empty-375.png)、61 秒（失敗の経路）[1280](evidence/epic-0016/AC1-61s-refused-1280.png)・[768](evidence/epic-0016/AC1-61s-refused-768.png)・[375](evidence/epic-0016/AC1-61s-refused-375.png)、60 秒を選択 [1280](evidence/epic-0016/AC1-60s-selected-1280.png)・[768](evidence/epic-0016/AC1-60s-selected-768.png)・[375](evidence/epic-0016/AC1-60s-selected-375.png)、先頭 [1280](evidence/epic-0016/AC1-60s-first-in-feed-1280.png)・[768](evidence/epic-0016/AC1-60s-first-in-feed-768.png)・[375](evidence/epic-0016/AC1-60s-first-in-feed-375.png)、未ログイン [1280](evidence/epic-0016/AC1-unauth-redirect-1280.png)・[768](evidence/epic-0016/AC1-unauth-redirect-768.png)・[375](evidence/epic-0016/AC1-unauth-redirect-375.png)、グリッド [1280](evidence/epic-0016/AC1-profile-grid-poster-1280.png)・[768](evidence/epic-0016/AC1-profile-grid-poster-768.png)・[375](evidence/epic-0016/AC1-profile-grid-poster-375.png) |
| AC-2 | 7 本ある `/reels` を開き、スナップのコンテナを 1 画面ぶんずつ 6 回下へスクロール | PASS。スナップのコンテナは `snap-y snap-mandatory`、各動画の高さは画面と同じ（900px）で 1 本ずつ止まる。開いた直後は先頭だけが再生（muted）。6 回とも、再生中は画面に入った 1 本だけ（muted）で他は一時停止。動画の数は 5 → 7 に増え（3 回目のスクロールで 2 ページ目を読み込み）、7 本全てに到達。動画の取得は全て 206 | [先頭 1280](evidence/epic-0016/AC2-first-playing-1280.png)・[768](evidence/epic-0016/AC2-first-playing-768.png)・[375](evidence/epic-0016/AC2-first-playing-375.png)、3 本目 [1280](evidence/epic-0016/AC2-scroll-3-1280.png)・[768](evidence/epic-0016/AC2-scroll-3-768.png)・[375](evidence/epic-0016/AC2-scroll-3-375.png)、7 本目 [1280](evidence/epic-0016/AC2-scroll-6-1280.png)・[768](evidence/epic-0016/AC2-scroll-6-768.png)・[375](evidence/epic-0016/AC2-scroll-6-375.png) |
| AC-3 | `reducedMotion: 'reduce'` で `/reels`。通常設定でキーボード（↓・j・↑・k・Space・m）と Tab の順 | PASS。視差効果を減らす設定では 5 本とも一時停止のままで「再生」ボタンが 5 個。押すと再生が始まる。キーボード: ↓ と j で次、↑ と k で前、Space で再生と一時停止、m で「音声」の `aria-pressed` が false → true → false。Tab は ナビ → 「音声」→「リールを投稿」→ 作者 → 一時停止 の順で全てに届く | [設定あり 1280](evidence/epic-0016/AC3-reduced-motion-1280.png)・[768](evidence/epic-0016/AC3-reduced-motion-768.png)・[375](evidence/epic-0016/AC3-reduced-motion-375.png)、キーボードの後 [1280](evidence/epic-0016/AC3-keyboard-after-1280.png)・[768](evidence/epic-0016/AC3-keyboard-after-768.png)・[375](evidence/epic-0016/AC3-keyboard-after-375.png)、Tab のフォーカス [1280](evidence/epic-0016/AC3-tab-focus-1280.png) |
| AC-4 | 全ての画面でコンソール・通信を数える。`/reels` と `/reels/create` を 375・1024・1280px で axe | PASS。コンソールのエラー・警告・`pageerror` は 0、状態 400 以上の応答は 0。axe の重大・深刻は 6 通りとも 0 件 | 別の利用者の `/reels` [1280](evidence/epic-0016/AC4-viewer-b-1280.png)、[summary2.json](evidence/epic-0016/summary2.json) |

## ブラウザの状態

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ、作成（61 秒の失敗の経路・3 秒 6 本・60 秒）、`/reels`（スクロール・キーボード・視差効果）、未ログイン、プロフィール、別の利用者の `/reels`・axe の 6 画面 | 0 | 状態 400 以上の応答は 0。`requestfailed` は全て `net::ERR_ABORTED`（画面遷移で中断された通知の SSE `GET /api/notifications/stream`、投稿のあとで外れたプレビューの `blob:`、プロフィールを閉じる時に中断された画像）。アプリの失敗ではない |
| CSP | `media-src` の `blob:` と保存先の動画でコンソールの CSP の違反は 0 | |

## 回帰

| 確認 | 終了コード・結果 |
|---|---|
| `PORT=3103 node scripts/heavy.mjs pnpm exec playwright test e2e/reels.spec.ts --project=chromium`（#53 の E2E） | `rc=0`、`13 passed (17.2s)`。記録: [e2e-reels.txt](evidence/epic-0016/e2e-reels.txt) |
| `PORT=3103 node scripts/verify.mjs`（全ての確認。e2e 439 件） | `rc=0`、`439 passed (1.8m)`、`verify: OK 2e3ceba`、初期 JS 161,282 バイト（上限 170,000）。記録: [verify.txt](evidence/epic-0016/verify.txt) |

## 見つけた問題

軽微 1 件（EPIC の AC の判定は変えない。PBI #53 の AC-7「操作できる要素は 44 × 44px 以上」に関わる）。

- 再現: 表示名が短い（例「表示a」）利用者のリールを `/reels` で見る（375・1024・1280px のどれでも）。
- 期待: 操作できる要素は 44 × 44px 以上。
- 実際: 各リールの作者のリンク（`<a href="/<username>">`）が幅 36 × 高さ 44px（5 本とも）。[summary2.json](evidence/epic-0016/summary2.json) の `small`。`e2e/reels.spec.ts` の `expectTapTargets` は通る（同じ試験は長い表示名で測るため、短い名前を測っていない可能性がある）。画面の写真: [AC2-scroll-3-375.png](evidence/epic-0016/AC2-scroll-3-375.png)（左下の「表示a」）。
- 補足: 「本文へ移動」（スキップリンク、1 × 1px）は フォーカス時だけ出る部品のため数えない。
