---
type: TestReport
title: EPIC #14 安全の総合試験（4 回目）
description: 統合ブランチ m4/phase3 の 1217917 で、EPIC #14 の 5 つの受け入れ条件を実ブラウザ（Google Chrome）で、利用者 5 人の別セッションで通しを 2 回やり直した。#156（グリッドを picture で包む）の後、/explore の preload の警告は 2 回の通しとも 0 件、グリッドの preload のリンクも 30 回全て 0 本で、5 つの AC が全て PASS。
tags: [epic-test]
---

# EPIC #14 安全の総合試験（4 回目）

## 対象

- EPIC: [#14](https://github.com/ohta-rh/insta-modoki/issues/14)。1 回目: [epic-0014-safety.md](epic-0014-safety.md)（FAIL、`/admin` の水和エラー）。2 回目: [epic-0014-safety-r2.md](epic-0014-safety-r2.md)（FAIL、AC-5 の preload の警告）。3 回目: [epic-0014-safety-r3.md](epic-0014-safety-r3.md)（FAIL、AC-5 の preload の警告 3 件）
- 試験した commit: `121791766bf50cdcf8080d7d68465eedfec5a5e4`（統合ブランチ `m4/phase3` = `origin/m4/phase3`、ブランチ `epic-test/14-r4`）。#156（[ADR-0092](../adr/0092-grid-images-are-wrapped-in-picture-to-skip-auto-preload.md)）と #154（[ADR-0091](../adr/0091-copy-opennext-cloudflare-node-wrapper-to-drop-late-chunks.md)）を含む。レポートと写真を足した commit は git の履歴で見る
- 日付: 2026-12-08
- スロット: 4（`http://localhost:3104`。`pnpm build` → `PORT=3104 pnpm start --var E2E_HARNESS:1 --var APP_ENV:local`。管理者を作るためにハーネスを有効にした。試験の前にスロットは `reset` 済み）
- OS: macOS 26.2。ブラウザのタイムゾーン: JST（`Asia/Tokyo`）。pnpm 12.18.0
- ブラウザ: Google Chrome 158.0.8127.108（安定版、画面あり。`browser.version()`）。画素比は 1（Playwright の既定）
- 操作の手段: chrome-devtools の MCP は `list_pages` が 2 回失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` の使い捨てプロファイルの Chrome を、利用者ごとに別のブラウザコンテキストで操作した。幅は 1280・768・375
- データ: アキ（A）・ビー（B）・カイ（管理者、サインアップ後にハーネスの `makeAdmin`）・パン（P、非公開にする人）・キュー（Q、P の非フォロワー）のサインアップ、投稿、ストーリー、フォロー、いいね、DM、通報、ブロック、承認は全て UI（3 回目と同じ全 22 手順）。D1 の確認だけ読み取りで直接見た
- 通しは 2 回やった。**通し 1**（[summary.json](evidence/epic-0014-r4/summary.json)、写真 198 枚）と、続けて**通し 2**（[summary-rerun.json](evidence/epic-0014-r4/summary-rerun.json)、写真なし）。通し 2 は、最初に新しいデータなしでやったところ、私のスクリプトの数え方（`reports` の `dismissed` を全体で数える）が通し 1 の行を含んで 2 になり、`AC2-admin-list-dismiss-delete` で止まった（製品の不具合ではない）。スロットを `reset 4` して、サーバーを起動し直し、通し 2 をやり直した（止めた通しの記録は残していない。サーバーのログは `server-log-summary.txt` に数だけ）。判定は 2 回の通しの結果から行う
- 警告の記録（3 回目と同じ計測）: preload の警告が出たらその場で `link[rel=preload][as=image]`・グリッドの `<img>`（`currentSrc`・`complete`・`naturalWidth`・画面内か）・失敗した画像の通信・`visibilityState`・`hasFocus()` を残す。今回は警告が 1 件も出なかったので、その記録は 0 件。`/explore` を開くたびに 1.2 秒後に同じ記録（`trigger: probe-explore`）を取り、`link[rel=preload][as=image]` の数を数えた

## 結果

PASS。AC-1〜AC-5 の全てが、2 回の通しとも通った。`pageerror` は 2 回の通しとも 0 件、コンソールの警告は 0 件（3 回目は 3 件）、グリッドの preload のリンクは `/explore` の 30 回の記録（各通し 15 回）で全て 0 本。補助の回帰では、`e2e/block-everywhere.spec.ts` が、指定した 7 つの spec を並列で一緒に走らせると 2 回とも失敗した（`--workers=1` と単独では通る。「見つけた問題」の 1。ブラウザの画面の試験の判定には入れない）。

## 受け入れ条件

写真は `<名前>-1280.png`・`-768.png`・`-375.png`（通し 1）。下の表は 1280px へのリンクで、他の幅は末尾を替える。198 枚全てで `scrollWidth` は幅以下だった（`summary.json` の `scroll`。通し 2 は 201 回の測定で 0 件）。

| AC-1 | A と B は互いにフォローし、投稿・ストーリー・DM・いいねがある。A が B のプロフィールの「その他のオプション」から「ブロック」。確認のダイアログで一度キャンセル（行は 0 のまま）、次に「ブロックする」。A と B がそれぞれ、相手のプロフィール・投稿詳細・ホームフィード・ユーザー検索・発見を見る。そのあと A が `/accounts/blocked` で解除。失敗の経路: キャンセル、ブロックされた相手の URL を直接開く | PASS（2 回の通しとも）。ブロック中は、互いのプロフィールと `/p/<id>` が 404 の「ページが見つかりません」、ホームフィードに相手の投稿が無く、検索は「一致するユーザーはいません」、発見に相手の投稿が無い。`follows` の行は両方向とも 0。解除すると 4 つとも見え（発見に相手の投稿が 1 件出る）、ボタンは両側とも「フォローする」で、フォローは戻らず、A のホームに B の投稿は出ない | 前 [フィード](evidence/epic-0014-r4/AC1-A-feed-before-1280.png)・[プロフィール](evidence/epic-0014-r4/AC1-A-sees-B-profile-before-1280.png)、[確認ダイアログ](evidence/epic-0014-r4/AC1-block-dialog-1280.png)、[ブロック済み一覧](evidence/epic-0014-r4/AC1-blocked-list-1280.png)、A から [プロフィール](evidence/epic-0014-r4/AC1-A-profile-of-B-notfound-1280.png)・[投稿](evidence/epic-0014-r4/AC1-A-post-of-B-notfound-1280.png)・[フィード](evidence/epic-0014-r4/AC1-A-feed-blocked-1280.png)・[検索](evidence/epic-0014-r4/AC1-A-search-blocked-1280.png)・[発見](evidence/epic-0014-r4/AC1-A-discover-blocked-1280.png)、B から [プロフィール](evidence/epic-0014-r4/AC1-B-profile-of-A-notfound-1280.png)・[投稿](evidence/epic-0014-r4/AC1-B-post-of-A-notfound-1280.png)・[フィード](evidence/epic-0014-r4/AC1-B-feed-blocked-1280.png)・[検索](evidence/epic-0014-r4/AC1-B-search-blocked-1280.png)・[発見](evidence/epic-0014-r4/AC1-B-discover-blocked-1280.png)、解除 [一覧](evidence/epic-0014-r4/AC1-blocked-list-before-unblock-1280.png)・[空](evidence/epic-0014-r4/AC1-blocked-list-empty-1280.png)、解除後 [A](evidence/epic-0014-r4/AC1-A-sees-B-after-unblock-1280.png)・[B](evidence/epic-0014-r4/AC1-B-sees-A-post-after-unblock-1280.png)・[検索](evidence/epic-0014-r4/AC1-A-search-after-unblock-1280.png)・[発見](evidence/epic-0014-r4/AC1-A-discover-after-unblock-1280.png) |
| AC-2 | B が A の投稿 2 件を「その他の操作」→「通報」で通報（理由なしでは「送信」が無効、「スパム」と「その他」）。投稿者本人のメニューに「通報」は無い。B（管理者でない）と未ログインが `/admin` を開く。管理者のカイが `/admin` の「通報」タブで、「スパム」を「却下」、「その他」の「投稿を削除」を確認のダイアログで実行 | PASS（2 回の通しとも）。一覧に 2 件（理由・通報者・投稿者が出る）。「却下」はその行だけ消え、投稿は残り（B から 200）、`reports.status = dismissed`。「投稿を削除」は行が消えて「未対応の通報はありません」、投稿の行が 0、`/p/<id>` は 404 の「ページが見つかりません」。B の `/admin` は 404、未ログインは `/accounts/login` | [通報ダイアログ](evidence/epic-0014-r4/AC2-report-dialog-empty-1280.png)・[送信後](evidence/epic-0014-r4/AC2-report-sent-1-1280.png)、[本人のメニュー](evidence/epic-0014-r4/AC2-author-menu-no-report-1280.png)、[B の /admin](evidence/epic-0014-r4/AC2-non-admin-admin-1280.png)、[未ログイン](evidence/epic-0014-r4/AC2-guest-admin-1280.png)、[一覧](evidence/epic-0014-r4/AC2-admin-report-list-1280.png)、[却下後](evidence/epic-0014-r4/AC2-admin-after-dismiss-1280.png)・[投稿は残る](evidence/epic-0014-r4/AC2-post-after-dismiss-1280.png)、[削除の確認](evidence/epic-0014-r4/AC2-admin-delete-confirm-1280.png)・[削除後](evidence/epic-0014-r4/AC2-admin-after-delete-1280.png)・[404](evidence/epic-0014-r4/AC2-post-after-delete-notfound-1280.png) |
| AC-3 | P が `/accounts/edit` で「非公開アカウント」を入れる（自己紹介つき）。Q（非フォロワー）が `/<P>` と `/p/<id>`、検索、発見、ホームを見る。未ログインも `/p/<id>`。Q が「フォローをリクエスト」→ P が `/accounts/requests` で「承認」。Q が見る。Q が「フォロー中」を押して外す。失敗の経路: リクエストの取り消し（「リクエスト済み」）、P による「削除」 | PASS（2 回の通しとも）。非公開の間、Q には名前「パン」・自己紹介・投稿 1・フォロワー 0・フォロー中 0 が見え、投稿のグリッドは 0、鍵の「非公開」と案内、ボタンは「フォローをリクエスト」。`/p/<id>` は 404（キャプションの文字は 0 件）、未ログインも 404。検索には P の行が出る。発見・ホームに P の投稿は無い（公開のときは発見に 1 件あった）。承認すると Q に投稿のグリッド・投稿詳細・ホームの投稿・ストーリーが見え、ボタンは「フォロー中」。外すとグリッドが消え、`/p/<id>` は 404、ホームに出ず、ボタンは「フォローをリクエスト」。取り消しも削除も、投稿は見えないまま | [公開のとき発見](evidence/epic-0014-r4/AC3-Q-discover-while-public-1280.png)、[スイッチ](evidence/epic-0014-r4/AC3-P-private-switch-1280.png)、[プロフィール](evidence/epic-0014-r4/AC3-Q-P-profile-private-1280.png)、[投稿 404](evidence/epic-0014-r4/AC3-Q-P-post-notfound-1280.png)、[未ログイン](evidence/epic-0014-r4/AC3-guest-P-post-notfound-1280.png)、[検索](evidence/epic-0014-r4/AC3-Q-search-P-1280.png)、[発見](evidence/epic-0014-r4/AC3-Q-discover-1280.png)、[リクエスト済み](evidence/epic-0014-r4/AC3-Q-requested-1280.png)、P の [プロフィール](evidence/epic-0014-r4/AC3-P-own-profile-with-requests-1280.png)・[リクエスト一覧](evidence/epic-0014-r4/AC3-P-requests-list-1280.png)・[承認後](evidence/epic-0014-r4/AC3-P-requests-empty-1280.png)、承認後の Q [プロフィール](evidence/epic-0014-r4/AC3-Q-P-profile-approved-1280.png)・[投稿](evidence/epic-0014-r4/AC3-Q-P-post-approved-1280.png)・[ホーム](evidence/epic-0014-r4/AC3-Q-feed-approved-1280.png)、外した後 [プロフィール](evidence/epic-0014-r4/AC3-Q-P-profile-revoked-1280.png)・[投稿](evidence/epic-0014-r4/AC3-Q-P-post-revoked-1280.png)、失敗の経路 [取り消し](evidence/epic-0014-r4/AC3-fail-withdrawn-1280.png)・[削除](evidence/epic-0014-r4/AC3-fail-rejected-1280.png) |
| AC-4 | ブロック中（AC-1 のブロックのあいだ）の A と B が、ストーリーのトレイと `/stories/<相手>`、`/notifications`、`/direct` と `/direct/<会話>` を開く。非公開の P に対する Q が、`/stories/<P>`、ストーリーのトレイ、A が Q に共有した P の投稿のカード、`/notifications` を開く | PASS（2 回の通しとも）。ブロック: トレイに相手は 0、`/stories/<相手>` と `/direct/<会話>` は 404 の「ページが見つかりません」、通知に相手の行は 0、会話の一覧に相手は 0。解除すると会話・通知・ストーリーが戻る。非公開: Q には `/stories/<P>` が 404、トレイに P は 0、共有カードは公開のときは P の投稿へのリンクだったが、非公開にすると「この投稿は表示できません」になりリンクは 0。注記（2 回目と同じ）: Q が持つ「P さんがあなたの投稿にいいねしました」の通知（Q 自身の投稿への通知）は P が非公開になっても残る。P の投稿・ストーリーに触れる通知ではなく、[ADR-0087](../adr/0087-private-accounts-in-the-visibility-condition.md) の範囲の外と読み、FAIL にしていない | ブロック [A ストーリー](evidence/epic-0014-r4/AC4-A-story-blocked-1280.png)・[A 通知](evidence/epic-0014-r4/AC4-A-notifications-blocked-1280.png)・[A メッセージ](evidence/epic-0014-r4/AC4-A-direct-blocked-1280.png)・[A 会話](evidence/epic-0014-r4/AC4-A-conversation-blocked-1280.png)、[B ストーリー](evidence/epic-0014-r4/AC4-B-story-blocked-1280.png)・[B 通知](evidence/epic-0014-r4/AC4-B-notifications-blocked-1280.png)・[B メッセージ](evidence/epic-0014-r4/AC4-B-direct-blocked-1280.png)・[B 会話](evidence/epic-0014-r4/AC4-B-conversation-blocked-1280.png)、解除後 [会話](evidence/epic-0014-r4/AC4-A-conversation-after-unblock-1280.png)・[通知](evidence/epic-0014-r4/AC4-A-notifications-after-unblock-1280.png)、非公開 [公開のとき ストーリー](evidence/epic-0014-r4/AC4-Q-sees-P-story-while-public-1280.png)・[公開のとき カード](evidence/epic-0014-r4/AC4-Q-DM-card-while-public-1280.png)・[ストーリー](evidence/epic-0014-r4/AC4-Q-P-story-private-1280.png)・[トレイ](evidence/epic-0014-r4/AC4-Q-tray-private-1280.png)・[カード](evidence/epic-0014-r4/AC4-Q-DM-card-private-1280.png)・[通知](evidence/epic-0014-r4/AC4-Q-notifications-private-1280.png) |
| AC-5 | 全画面（未ログインを含む 6 つのコンテキスト）でコンソールと通信を数える。`/admin` は管理者が 2 つのタブで開く。`/explore` は全員が開き、preload の警告が出たら画像の状態を記録し、グリッドの `link[rel=preload][as=image]` の数を数える | PASS（2 回の通しとも）。`pageerror` は 0 件（`/admin` でも 0）。コンソールの警告は 0 件。コンソールのエラーは想定した 404 の 18 件だけ（`Failed to load resource`）。`/explore` の記録（`probe-explore`）は各通し 15 回（A 5・B 5・Q 3・K 1・P 1）で、グリッドの preload のリンクは全て 0 本。全 5 人が `/explore` を 7 秒開いたままにした手順（`AC5-explore-dwell`）も警告 0 件。`requestfailed` は中断された SSE と画像（`w640.webp` の `net::ERR_ABORTED`）だけ。`/admin` の 2 つのタブも 0 件 | [summary.json](evidence/epic-0014-r4/summary.json)・[summary-rerun.json](evidence/epic-0014-r4/summary-rerun.json)、[B の発見（ブロック中）](evidence/epic-0014-r4/AC1-B-discover-blocked-1280.png)、[Q の発見（非公開のあと）](evidence/epic-0014-r4/AC3-Q-discover-1280.png) |

キーボード: 通し 1 のあとの同じデータで 3 回目と同じ確認（[kbd.json](evidence/epic-0014-r4/kbd.json)・[写真](evidence/epic-0014-r4/KBD-report-dialog-1280.png)・[ブロックのダイアログ](evidence/epic-0014-r4/KBD-block-dialog-1280.png)）。ブロックのメニューは Tab 13 回で「その他のオプション」に届き、Enter で開くと「ブロック」にフォーカスがあり、ダイアログの中にフォーカスが入る。通報のメニューも Tab 13 回、開くと「通報」にフォーカス、ダイアログ内で「スパム」まで 0 回、理由なしでは「送信」は無効。このあいだのコンソールの警告・エラー・`pageerror`・400 以上の応答は 0 件（`events: []`）。通し 2 の `KBD-screens` は全て通り（`/accounts/requests` の「承認」へ Tab 12 回、`/admin` の「通報」タブ 0 回、プロフィールのメニュー 13 回、投稿のメニュー 13 回、通報の項目と「スパム」は 0 回）、通し 1 の `KBD-screens` は 3 回目と同じ私のスクリプトの待ち不足（`menu item focused`）で止まった。製品の不具合ではない。

## ブラウザの状態

全ページの記録（`summary*.json` の `events`）。

| 種類 | 通し 1 | 通し 2 |
|---|---|---|
| `pageerror` | 0 | 0 |
| コンソールの警告 | 0 | 0 |
| コンソールのエラー | 18（全て 404 の `Failed to load resource`、想定した NOT_FOUND） | 18（同じ） |
| 状態 400 以上の応答 | 18（想定した 404: ブロックされた相手のプロフィール 4・`/p/<id>` 8・`/stories/<相手>` 3・`/direct/<会話>` 2・B の `/admin` 1） | 18（同じ） |
| `requestfailed` | 131: `net::ERR_ABORTED` の `/api/notifications/stream` 118・`/api/direct/stream` 7・画像（`w640.webp`）6 | 130: 同じ形（`/api/notifications/stream` 119・`/api/direct/stream` 7・`w640.webp` 4） |
| 画像の 400 以上の応答 | 0 | 0 |
| `/explore` の `link[rel=preload][as=image]` | 0 本（15 回の記録の全て） | 0 本（15 回の記録の全て） |

### 3 回目と同じ形の画像は出たが警告は出なかった

3 回目に警告が出た手順と同じ `AC3-AC4-prepare-comment-share-before-private`（P が公開のとき、Q が P の投稿 `/p/<id>` を見た直後の `/explore`）で、Q のグリッドの 1 枚だけが今回も `w640` を選んだ（`naturalWidth` 291、画面内、`complete: true`。2 回の通しとも）。3 回目はこの 1 枚が先読みの `w320` と食い違って警告になった。今回は先読みのリンクが 0 本なので、食い違う相手が無く、警告は 0 件（`visibilityState` は全て `visible`、`hasFocus()` は全て `true`）。`/explore` の全ての記録で、`complete: false` の画像は 0 枚。これで、3 回目に記録した原因（React の自動の先読みのリンクと、キャッシュの `w640` を選ぶタイルの食い違い）が #156 で除かれたことが、画面の側から確かめられた。

サーバーのログ（[server-log-summary.txt](evidence/epic-0014-r4/server-log-summary.txt)）: `Unable to enqueue` は 0 件（#154 の修正が効いている。3 回目は 206 件・248 件、1 回目の通しで worker が落ちた）。通し 1 の側のサーバーは `reset` で止め、worker の失敗は 0 件だった。通し 2 の側のサーバーは、通しが終わって 26 秒後に `drop` で止めたとき、最後のリクエストの後に `Uncaught TypeError: This ReadableStream is closed.` が 238 件と `Wrangler dev command failed`（SIGTERM の結果）が 1 件出た。止める時の記録で、通しの最中ではなく、ブラウザの画面には影響しない。記録のみ。

## 回帰

| 確認 | 終了コード・結果 |
|---|---|
| `PORT=3104 node scripts/heavy.mjs pnpm exec playwright test e2e/block.spec.ts e2e/block-everywhere.spec.ts e2e/report.spec.ts e2e/admin-delete.spec.ts e2e/admin-time.spec.ts e2e/private-account.spec.ts e2e/explore-preload.spec.ts --project=chromium > "$LOG" 2>&1; echo "rc=$?"`（並列、1 回目。#64・#105・#65・#66・#145・#146・#150・#151・#155・#156 の E2E） | `rc=1`、`1 failed`: `[chromium] › e2e/block-everywhere.spec.ts:43:1 › ブロックすると、発見・ハッシュタグ・ストーリー・通知・DM から相手が見えなくなる`、`25 passed (28.1s)`。記録: [e2e-safety-parallel-1.txt](evidence/epic-0014-r4/e2e-safety-parallel-1.txt) |
| 同じコマンド（並列、データを `reset 4` してやり直した 2 回目） | `rc=1`、同じ 1 件が失敗、`25 passed (30.9s)`。記録: [e2e-safety-parallel-2.txt](evidence/epic-0014-r4/e2e-safety-parallel-2.txt) |
| 同じコマンドに `--workers=1`（`reset 4` のあと） | `rc=0`、`26 passed (1.4m)`。記録: [e2e-safety-workers1.txt](evidence/epic-0014-r4/e2e-safety-workers1.txt) |
| `PORT=3104 node scripts/heavy.mjs pnpm exec playwright test e2e/block-everywhere.spec.ts --project=chromium`（単独、`reset 4` のあと） | `rc=0`、`1 passed (11.2s)`。記録: [e2e-block-everywhere-solo.txt](evidence/epic-0014-r4/e2e-block-everywhere-solo.txt) |
| `PORT=3104 node scripts/verify.mjs > "$LOG" 2>&1; echo "rc=$?"`（レポートと写真を commit した ded90ce の上で実行。`verify: HEAD ded90ce epic-test/14-r4`） | `rc=0`、`verify: OK ded90ce`、単体 `920 passed`、結合 `619 passed | 4 skipped`、結合（seed）`14 passed`、E2E `472 passed (3.6m)`（`block-everywhere.spec.ts` を含む全体が並列で通った）。記録: [verify.txt](evidence/epic-0014-r4/verify.txt)。なお最初の 1 回は、私が直前に `drop 4` でバケットを消したまま `prepare` を忘れたため、結合で `PUT …: 404` の失敗（`verify: FAIL integration`、`rc=1`）になった。`prepare 4` をして 2 回目をやり直した。製品とは無関係 |

`e2e/explore-preload.spec.ts`（「投稿を開いてから発見に戻っても、グリッドは先読みのリンクを作らず警告も出ない」を含む）は、並列の 2 回とも通った。`e2e/block.spec.ts`・`e2e/report.spec.ts`・`e2e/admin-delete.spec.ts`・`e2e/admin-time.spec.ts`・`e2e/private-account.spec.ts` も全て通った。

## 見つけた問題

1. **E2E の並列での干渉（補助の回帰、ブラウザの画面の試験の判定には入れない）。** 指定した 7 つの spec を既定の並列で一緒に走らせると、`e2e/block-everywhere.spec.ts:159` の `expect(explored, label).toContain(\`/p/${carolPost.id}\`)` が 2 回とも落ちた（`e2e_… が e2e_… を`、発見の 24 件の中にカロルの投稿が無い）。再現: 上の 1 行目のコマンド。期待: 通る。実際: 失敗。`--workers=1` と単独では通る。読み取れる原因（確かめていない仮説）: 発見は「いいね数の多い順の 24 件」（[routes.md](../architecture/routes.md) の `listExplorePosts`）で、並列の `e2e/explore-preload.spec.ts` が「スロットのどの投稿よりもいいねが多い」投稿をグリッドの 1 行目に入れるため、`block-everywhere` のカロルの投稿が 24 件から押し出される。3 回目の同じ 7 つの spec は並列で 23 件通っていた。ブラウザでの AC の判定（AC-1 の発見は両側とも PASS）には影響しない。verify の E2E 全体（472 件）では同じ spec を含めて全部通った（並列の組み合わせが違う）。今回の 7 つの spec だけの並列の組み合わせで落ちる、という条件つきの干渉で、Director が `explore-preload.spec.ts`（#155・#156）の高いいねの投稿の作り方を見直すか判断する。

後片付け: 最後の `node scripts/slot.mjs drop 4` の結果は `slot 4 のポート 3104 のプロセスを 0 個止めました`（`rc=0`。verify のサーバーは自分で終わっていた。通しの途中・回帰の前の `drop`・`reset` では 5 個ずつ止めた）。`lsof -ti tcp:3104` は何も出さなかった（`rc=1`）。通しの最中に `drop` は使っていない（`reset 4` で新しいデータから始めた）。
