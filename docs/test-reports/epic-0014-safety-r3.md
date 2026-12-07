---
type: TestReport
title: EPIC #14 安全の総合試験（3 回目）
description: 統合ブランチ m4/phase3 の a7d5449 で、EPIC #14 の 5 つの受け入れ条件を実ブラウザ（Google Chrome）で、利用者 5 人の別セッションで通しを 2 回やり直した。AC-1〜AC-4 は PASS。AC-5 は発見の画像の preload の警告が 2 回の通しで合わせて 3 件出て FAIL（B と Q の /explore。警告が出た時点の画像の状態を記録した）。
tags: [epic-test]
---

# EPIC #14 安全の総合試験（3 回目）

## 対象

- EPIC: [#14](https://github.com/ohta-rh/insta-modoki/issues/14)。1 回目: [epic-0014-safety.md](epic-0014-safety.md)（FAIL、`/admin` の水和エラー）。2 回目: [epic-0014-safety-r2.md](epic-0014-safety-r2.md)（FAIL、AC-5 の preload の警告 1 件）。#155 の調査: [explore-preload-warning.md](../research/explore-preload-warning.md)（単独の約 50 回の読み込みで再現せず）
- 試験した commit: `a7d5449f2501796ce82fe42530f93c07c2fc1072`（統合ブランチ `m4/phase3`、ブランチ `epic-test/14-r3`）。レポートと写真を足した commit は git の履歴で見る
- 日付: 2026-12-08
- スロット: 2（`http://localhost:3102`。`pnpm build` → `PORT=3102 pnpm start --var E2E_HARNESS:1 --var APP_ENV:local`。管理者を作るためにハーネスを有効にした。試験の前にスロットは `reset` 済み）
- OS: macOS 26.2。ブラウザのタイムゾーン: JST（`Asia/Tokyo`）。pnpm 12.18.0
- ブラウザ: Google Chrome 158.0.8127.108（安定版、画面あり。`browser.version()`）。画素比は 1（Playwright の既定。`devicePixelRatio` を `hypothesis.json` に記録）
- 操作の手段: chrome-devtools の MCP は `list_pages` が失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` の使い捨てプロファイルの Chrome を、利用者ごとに別のブラウザコンテキスト（別のウィンドウ）で操作した。幅は 1280・768・375
- データ: アキ（A）・ビー（B）・カイ（管理者、サインアップ後にハーネスの `makeAdmin`）・パン（P、非公開にする人）・キュー（Q、P の非フォロワー）のサインアップ、投稿、ストーリー、フォロー、いいね、DM、通報、ブロック、承認は全て UI。D1 の確認だけ読み取りで直接見た。手順は 2 回目と同じ全 20 手順
- 通しは 2 回やった。**通し 1**（[summary.json](evidence/epic-0014-r3/summary.json)、写真 198 枚）は途中の `AC5-explore-dwell` の手順の始めでサーバー（`wrangler`）が落ちた（下の「見つけた問題」の 2）ので、続けて**通し 2**（[summary-rerun.json](evidence/epic-0014-r3/summary-rerun.json)、写真なし、サーバーは最後まで生きた）を新しいデータでやった。判定は両方の結果から行う
- 警告の記録（依頼の追加の計測）: どのページでも、preload の警告が出たらその場で `link[rel=preload][as=image]`（`href`・`imagesrcset`・`imagesizes`）、グリッドの `<img>`（`currentSrc`・`complete`・`naturalWidth`・画面内か）、そのページで失敗した・400 以上の画像の通信、`visibilityState`・`hasFocus()` を `summary*.json` の `snapshots` に残した。警告が無くても `/explore` を開くたびに 1.2 秒後に同じ記録（`trigger: probe-explore`）を取った

## 結果

FAIL。AC-1・AC-2・AC-3・AC-4 は PASS（2 回の通しとも全手順が通った）。`pageerror` は 2 回の通しとも 0 件。AC-5 は、preload の警告が通し 1 に 1 件、通し 2 に 2 件（B の `/explore` と Q の `/explore`）出たため「警告 0 件」の文言どおりに FAIL。今回は警告の出た時点の状態が取れた: 3 件全てで、警告の対象の画像だけ `<img>` が `w640` を選び（`naturalWidth` 291）、先読みのリンクは `w320`（他の画像は両方 `w320`）だった。

## 受け入れ条件

写真は `<名前>-1280.png`・`-768.png`・`-375.png`（通し 1）。下の表は 1280px へのリンクで、他の幅は末尾を替える。198 枚全てで `scrollWidth` は幅以下だった（`summary.json` の `scroll`。通し 2 も 0 件）。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A と B は互いにフォローし、投稿・ストーリー・DM・いいねがある。A が B のプロフィールの「その他のオプション」から「ブロック」。確認のダイアログで一度キャンセル（行は 0 のまま）、次に「ブロックする」。A と B がそれぞれ、相手のプロフィール・投稿詳細・ホームフィード・ユーザー検索・発見を見る。そのあと A が `/accounts/blocked` で解除。失敗の経路: キャンセル、ブロックされた相手の URL を直接開く | PASS（2 回の通しとも）。ブロック中は、互いのプロフィールと `/p/<id>` が 404 の「ページが見つかりません」、ホームフィードに相手の投稿が無く、検索は「一致するユーザーはいません」、発見に相手の投稿が無い。`follows` の行は両方向とも 0。解除すると 4 つとも見え（発見に相手の投稿が 1 件出る）、ボタンは両側とも「フォローする」で、フォローは戻らず、A のホームに B の投稿は出ない | 前 [フィード](evidence/epic-0014-r3/AC1-A-feed-before-1280.png)・[プロフィール](evidence/epic-0014-r3/AC1-A-sees-B-profile-before-1280.png)、[確認ダイアログ](evidence/epic-0014-r3/AC1-block-dialog-1280.png)、[ブロック済み一覧](evidence/epic-0014-r3/AC1-blocked-list-1280.png)、A から [プロフィール](evidence/epic-0014-r3/AC1-A-profile-of-B-notfound-1280.png)・[投稿](evidence/epic-0014-r3/AC1-A-post-of-B-notfound-1280.png)・[フィード](evidence/epic-0014-r3/AC1-A-feed-blocked-1280.png)・[検索](evidence/epic-0014-r3/AC1-A-search-blocked-1280.png)・[発見](evidence/epic-0014-r3/AC1-A-discover-blocked-1280.png)、B から [プロフィール](evidence/epic-0014-r3/AC1-B-profile-of-A-notfound-1280.png)・[投稿](evidence/epic-0014-r3/AC1-B-post-of-A-notfound-1280.png)・[フィード](evidence/epic-0014-r3/AC1-B-feed-blocked-1280.png)・[検索](evidence/epic-0014-r3/AC1-B-search-blocked-1280.png)・[発見](evidence/epic-0014-r3/AC1-B-discover-blocked-1280.png)、解除 [一覧](evidence/epic-0014-r3/AC1-blocked-list-before-unblock-1280.png)・[空](evidence/epic-0014-r3/AC1-blocked-list-empty-1280.png)、解除後 [A](evidence/epic-0014-r3/AC1-A-sees-B-after-unblock-1280.png)・[B](evidence/epic-0014-r3/AC1-B-sees-A-post-after-unblock-1280.png)・[検索](evidence/epic-0014-r3/AC1-A-search-after-unblock-1280.png)・[発見](evidence/epic-0014-r3/AC1-A-discover-after-unblock-1280.png) |
| AC-2 | B が A の投稿 2 件を「その他の操作」→「通報」で通報（理由なしでは「送信」が無効、「スパム」と「その他」）。投稿者本人のメニューに「通報」は無い。B（管理者でない）と未ログインが `/admin` を開く。管理者のカイが `/admin` の「通報」タブで、「スパム」を「却下」、「その他」の「投稿を削除」を確認のダイアログで実行 | PASS（2 回の通しとも）。一覧に 2 件（理由・通報者・投稿者が出る）。「却下」はその行だけ消え、投稿は残り（B から 200）、`reports.status = dismissed`。「投稿を削除」は行が消えて「未対応の通報はありません」、投稿の行が 0、`/p/<id>` は 404 の「ページが見つかりません」。B の `/admin` は 404、未ログインは `/accounts/login` | [通報ダイアログ](evidence/epic-0014-r3/AC2-report-dialog-empty-1280.png)・[送信後](evidence/epic-0014-r3/AC2-report-sent-1-1280.png)、[本人のメニュー](evidence/epic-0014-r3/AC2-author-menu-no-report-1280.png)、[B の /admin](evidence/epic-0014-r3/AC2-non-admin-admin-1280.png)、[未ログイン](evidence/epic-0014-r3/AC2-guest-admin-1280.png)、[一覧](evidence/epic-0014-r3/AC2-admin-report-list-1280.png)、[却下後](evidence/epic-0014-r3/AC2-admin-after-dismiss-1280.png)・[投稿は残る](evidence/epic-0014-r3/AC2-post-after-dismiss-1280.png)、[削除の確認](evidence/epic-0014-r3/AC2-admin-delete-confirm-1280.png)・[削除後](evidence/epic-0014-r3/AC2-admin-after-delete-1280.png)・[404](evidence/epic-0014-r3/AC2-post-after-delete-notfound-1280.png) |
| AC-3 | P が `/accounts/edit` で「非公開アカウント」を入れる（自己紹介つき）。Q（非フォロワー）が `/<P>` と `/p/<id>`、検索、発見、ホームを見る。未ログインも `/p/<id>`。Q が「フォローをリクエスト」→ P が `/accounts/requests` で「承認」。Q が見る。Q が「フォロー中」を押して外す。失敗の経路: リクエストの取り消し（「リクエスト済み」）、P による「削除」 | PASS（2 回の通しとも）。非公開の間、Q には名前「パン」・自己紹介・投稿 1・フォロワー 0・フォロー中 0 が見え、投稿のグリッドは 0、鍵の「非公開」と案内、ボタンは「フォローをリクエスト」。`/p/<id>` は 404（キャプションの文字は 0 件）、未ログインも 404。検索には P の行が出る。発見・ホームに P の投稿は無い（公開のときは発見に 1 件あった）。承認すると Q に投稿のグリッド・投稿詳細・ホームの投稿・ストーリーが見え、ボタンは「フォロー中」。外すとグリッドが消え、`/p/<id>` は 404、ホームに出ず、ボタンは「フォローをリクエスト」。取り消しも削除も、投稿は見えないまま | [公開のとき発見](evidence/epic-0014-r3/AC3-Q-discover-while-public-1280.png)、[スイッチ](evidence/epic-0014-r3/AC3-P-private-switch-1280.png)、[プロフィール](evidence/epic-0014-r3/AC3-Q-P-profile-private-1280.png)、[投稿 404](evidence/epic-0014-r3/AC3-Q-P-post-notfound-1280.png)、[未ログイン](evidence/epic-0014-r3/AC3-guest-P-post-notfound-1280.png)、[検索](evidence/epic-0014-r3/AC3-Q-search-P-1280.png)、[発見](evidence/epic-0014-r3/AC3-Q-discover-1280.png)、[リクエスト済み](evidence/epic-0014-r3/AC3-Q-requested-1280.png)、P の [プロフィール](evidence/epic-0014-r3/AC3-P-own-profile-with-requests-1280.png)・[リクエスト一覧](evidence/epic-0014-r3/AC3-P-requests-list-1280.png)・[承認後](evidence/epic-0014-r3/AC3-P-requests-empty-1280.png)、承認後の Q [プロフィール](evidence/epic-0014-r3/AC3-Q-P-profile-approved-1280.png)・[投稿](evidence/epic-0014-r3/AC3-Q-P-post-approved-1280.png)・[ホーム](evidence/epic-0014-r3/AC3-Q-feed-approved-1280.png)、外した後 [プロフィール](evidence/epic-0014-r3/AC3-Q-P-profile-revoked-1280.png)・[投稿](evidence/epic-0014-r3/AC3-Q-P-post-revoked-1280.png)、失敗の経路 [取り消し](evidence/epic-0014-r3/AC3-fail-withdrawn-1280.png)・[削除](evidence/epic-0014-r3/AC3-fail-rejected-1280.png) |
| AC-4 | ブロック中（AC-1 のブロックのあいだ）の A と B が、ストーリーのトレイと `/stories/<相手>`、`/notifications`、`/direct` と `/direct/<会話>` を開く。非公開の P に対する Q が、`/stories/<P>`、ストーリーのトレイ、A が Q に共有した P の投稿のカード、`/notifications` を開く | PASS（2 回の通しとも）。ブロック: トレイに相手は 0、`/stories/<相手>` と `/direct/<会話>` は 404 の「ページが見つかりません」、通知に相手の行は 0、会話の一覧に相手は 0。解除すると会話・通知・ストーリーが戻る。非公開: Q には `/stories/<P>` が 404、トレイに P は 0、共有カードは公開のときは P の投稿へのリンクだったが、非公開にすると「この投稿は表示できません」になりリンクは 0。注記（2 回目と同じ）: Q が持つ「P さんがあなたの投稿にいいねしました」の通知（Q 自身の投稿への通知）は P が非公開になっても残る。P の投稿・ストーリーに触れる通知ではなく、[ADR-0087](../adr/0087-private-accounts-in-the-visibility-condition.md) の範囲の外と読み、FAIL にしていない | ブロック [A ストーリー](evidence/epic-0014-r3/AC4-A-story-blocked-1280.png)・[A 通知](evidence/epic-0014-r3/AC4-A-notifications-blocked-1280.png)・[A メッセージ](evidence/epic-0014-r3/AC4-A-direct-blocked-1280.png)・[A 会話](evidence/epic-0014-r3/AC4-A-conversation-blocked-1280.png)、[B ストーリー](evidence/epic-0014-r3/AC4-B-story-blocked-1280.png)・[B 通知](evidence/epic-0014-r3/AC4-B-notifications-blocked-1280.png)・[B メッセージ](evidence/epic-0014-r3/AC4-B-direct-blocked-1280.png)・[B 会話](evidence/epic-0014-r3/AC4-B-conversation-blocked-1280.png)、解除後 [会話](evidence/epic-0014-r3/AC4-A-conversation-after-unblock-1280.png)・[通知](evidence/epic-0014-r3/AC4-A-notifications-after-unblock-1280.png)、非公開 [公開のとき ストーリー](evidence/epic-0014-r3/AC4-Q-sees-P-story-while-public-1280.png)・[公開のとき カード](evidence/epic-0014-r3/AC4-Q-DM-card-while-public-1280.png)・[ストーリー](evidence/epic-0014-r3/AC4-Q-P-story-private-1280.png)・[トレイ](evidence/epic-0014-r3/AC4-Q-tray-private-1280.png)・[カード](evidence/epic-0014-r3/AC4-Q-DM-card-private-1280.png)・[通知](evidence/epic-0014-r3/AC4-Q-notifications-private-1280.png) |
| AC-5 | 全画面（未ログインを含む 6 つのコンテキスト）でコンソールと通信を数える。`/admin` は管理者が 2 つのタブで開く。`/explore` は全員が開き、警告が出たら画像の状態を記録する | FAIL。`pageerror` は 2 回の通しとも 0 件（`/admin` でも 0）。コンソールのエラーは想定した 404 の 18 件だけ（通し 1 は、サーバーが落ちたあとの手順の分を除く）。`requestfailed` は中断された SSE と画像だけ。**警告は preload の 3 件**: 通し 1 は Q の `/explore`（`AC3-AC4-prepare-comment-share-before-private`）の 1 件、通し 2 は B の `/explore`（`AC4-after-unblock-returns`、2 回目に 1 回目と同じ手順で出ていたもの）と Q の `/explore` の 2 件。どれも文言は `The resource .../w320.webp was preloaded using link preload but not used within a few seconds`。下の「ブラウザの状態」に画像の状態 | [summary.json](evidence/epic-0014-r3/summary.json)・[summary-rerun.json](evidence/epic-0014-r3/summary-rerun.json)、[B の発見（ブロック中）](evidence/epic-0014-r3/AC1-B-discover-blocked-1280.png)、[Q の発見（非公開のあと）](evidence/epic-0014-r3/AC3-Q-discover-1280.png) |

キーボード: 通し 2 のデータで 2 回目と同じ確認（[kbd.json](evidence/epic-0014-r3/kbd.json)・[写真](evidence/epic-0014-r3/KBD-report-dialog-1280.png)・[ブロックのダイアログ](evidence/epic-0014-r3/KBD-block-dialog-1280.png)）。ブロックのメニューは Tab 13 回で「その他のオプション」に届き、Enter で開くと「ブロック」にフォーカスがあり、ダイアログの中にフォーカスが入る。通報のメニューも Tab 13 回、開くと「通報」にフォーカス、ダイアログ内で「スパム」まで 0 回、理由なしでは「送信」は無効。このあいだのコンソールの警告・エラー・`pageerror`・400 以上の応答は 0 件（`events: []`）。`/accounts/requests` の「承認」への Tab は通し 1 で数えた（`summary.json` の `kbd.requestsApproveButton`）。通しの `KBD-screens` の手順は 2 回目と同じく私のスクリプトの待ちが足りず（通し 1 は `/admin` の「通報」タブ、通し 2 は `menu item focused`）落ちた。通し 1 は直前にサーバーが落ちていた。製品の不具合ではない。

## ブラウザの状態

全ページの記録（`summary*.json` の `events`）。

| 種類 | 通し 1（サーバーが落ちる前） | 通し 2 |
|---|---|---|
| `pageerror` | 0 | 0 |
| コンソールの警告 | 1（Q の `/explore` の preload） | 2（B の `/explore`、Q の `/explore` の preload） |
| コンソールのエラー | 18（全て 404 の `Failed to load resource`、想定した NOT_FOUND） | 18（同じ） |
| 状態 400 以上の応答 | 18（想定した 404: ブロックされた相手のプロフィール 4・`/p/<id>` 8・`/stories/<相手>` 3・`/direct/<会話>` 2・B の `/admin` 1） | 18（同じ） |
| `requestfailed` | 中断された `GET /api/notifications/stream`・`/api/direct/stream`、中断された画像のみ | 128: `net::ERR_ABORTED` の `/api/notifications/stream` 118・`/api/direct/stream` 7・画像（`w640.webp`）3 |
| 画像の 400 以上の応答 | 0 | 0 |

通し 1 の `AC5-explore-dwell` 以降は、サーバーが落ちたため `net::ERR_CONNECTION_REFUSED` のエラー 398 件と `ERR_INCOMPLETE_CHUNKED_ENCODING` 5 件が出た。これは製品の画面の不具合ではなく、判定に入れていない（`AC5-explore-dwell` の 0 件の数も無効。通し 2 のものを使う）。

### 警告が出た 3 件の画像の状態（`summary*.json` の `snapshots`、`trigger` が警告の文言のもの）

3 件とも、`visibilityState` は `visible`、`document.hasFocus()` は `true`（そのコンテキストのウィンドウは前面）、幅 1280、そのページで失敗した画像の通信は 0（通し 2 の B だけ、中断された `w640.webp` が 1 件: 下に書く）。

| 通し・利用者・手順 | 先読みのリンク（`imagesrcset`・`imagesizes`） | グリッドの `<img>`（`currentSrc`・`complete`・`naturalWidth`・画面内） | 警告の対象 |
|---|---|---|---|
| 通し 1・Q・`AC3-AC4-prepare-comment-share-before-private`（P が公開のとき、Q が P の投稿 `/p/<id>` を見た直後の `/explore`） | 4 本。全て `w320 320w, w640 640w`、`sizes` は `(min-width: 768px) 311px, 33vw` | 4 枚。3 枚は `w320`（311px）、**1 枚だけ `w640`（291px）**。全て `complete: true`・画面内・`loading` なし | その `w640` の画像の `w320`（`.../01a252b1-c21a-7000-b900-c38271dee629/w320.webp`） |
| 通し 2・B・`AC4-after-unblock-returns`（解除後、B が A の投稿 `/p/<id>` を見た直後の `/explore`） | 5 本。同じ形 | 5 枚。4 枚は `w320`、**1 枚だけ `w640`（291px）**。全て `complete: true`・画面内 | その `w640` の画像の `w320`（`.../01a252b7-44e9-7000-b2ba-faf7201a354d/w320.webp`）。この画像の `w640` の読み込みが `net::ERR_ABORTED` で中断されたと記録されている |
| 通し 2・Q・同じ手順 | 4 本。同じ形 | 4 枚。3 枚は `w320`、**1 枚だけ `w640`（291px）**。全て `complete: true`・画面内 | その `w640` の画像の `w320`（`.../01a252b7-5182-7000-8cd1-5ead519c36af/w320.webp`） |

3 件に共通: 警告の対象は、(1) 先読みのリンクが選んだ `w320` ではなく `<img>` が `w640` を選んだ 1 枚だけで、(2) その利用者が直前にその投稿の `/p/<id>` を見て、写真を撮るために幅を 1280→768→375→1280 と切り替えていた投稿だった。ほかの画像は先読みのリンクと `<img>` が一致し（`w320`）、警告は出ていない。`/explore` を開いた 15 回の記録（通し 2 の `probe-explore`）では、先読みのリンクの数と `<img>` の数は同じだった。ここまでが観測で、次は確かめていない仮説: 直前に `/p/<id>` で（別の幅で）読み込まれた `w640` が Chrome のメモリ上の「使える画像」にあって、`<img>` がそちらを選び、先読みの `w320` が使われなくなる。小さな確認（[hypothesis.json](evidence/epic-0014-r3/hypothesis.json): 新しい利用者が `/p/<id>` を見てから `/explore` を開く 2 回、[hypothesis-widths.json](evidence/epic-0014-r3/hypothesis-widths.json): 幅を切り替えてから 3 回）では、`w640` を選ぶ `<img>` も警告も出なかったので、この仮説は確かめられていない（`/p/<id>` に着いた時点の読み込みの順序、または警告が出る投稿の画像の大きさなど、ほかの条件が要る）。

## 回帰

| 確認 | 終了コード・結果 |
|---|---|
| `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/block.spec.ts e2e/block-everywhere.spec.ts e2e/report.spec.ts e2e/admin-delete.spec.ts e2e/admin-time.spec.ts e2e/private-account.spec.ts e2e/explore-preload.spec.ts --project=chromium`（#64・#105・#65・#66・#145・#146・#150・#151・#155 の E2E） | `rc=0`、`23 passed (20.3s)`。記録: [e2e-safety.txt](evidence/epic-0014-r3/e2e-safety.txt)。`explore-preload.spec.ts` の「発見の画像の先読みが使われずに警告が出る条件」も通った（その spec は単独の読み込みの番犬で、総合試験の通しで出る警告は捕まえていない） |
| `PORT=3102 node scripts/verify.mjs` | `rc=0`、`verify: OK 40785dd`（`verify: HEAD 40785dd epic-test/14-r3`。レポートと写真を commit した 40785dd の上で実行）、E2E `469 passed (2.9m)`、単体 `912 passed`、結合 `619 passed \| 4 skipped`、初期 JS 161,485 バイト（上限 170,000）。記録: [verify.txt](evidence/epic-0014-r3/verify.txt) |

## 見つけた問題

1. **発見の画像の preload の警告（AC-5 が FAIL）。** 再現: 5 人のコンテキストで 2 回目と同じ手順を通すと、`/explore` を開いた約 3 秒後に警告が出る。2 回の通しで合わせて 3 件（通し 1 の Q、通し 2 の B と Q）。2 回目も 1 回目も同じ手順で出ていて、これで 4 つの通しで繰り返し出ている。期待: 警告 0 件。実際: `The resource .../w320.webp was preloaded using link preload but not used within a few seconds`。観測した状態は上の表のとおり（警告の対象の 1 枚だけ、先読みのリンクは `w320`、`<img>` は `w640`）。原因は特定できていない（上の仮説は確認の小さな試みでは再現しなかった）。単独の `/explore` の読み込みでは出ない（#155）ので、総合試験の通しの条件（同じ利用者が直前に `/p/<id>` を見る、幅の切り替え、多数の遷移など）が要る。
2. **記録のみ（#154、AC-5 の判定には入れない）:** サーバーのログに `Uncaught TypeError: Unable to enqueue` が通し 1 で 206 行、通し 2 で 248 行出た（[server-log-summary.txt](evidence/epic-0014-r3/server-log-summary.txt)）。通し 1 では `Wrangler dev command failed` でサーバーのプロセスが落ち、`AC5-explore-dwell` の手順の始め以降の通信が `ERR_CONNECTION_REFUSED` になった（通し 2 では落ちなかった）。ブラウザの側の画面（AC-1〜AC-4）の手順は、落ちる前に全て通っている。

後片付け: 通しのあいだに間違えて `slot.mjs drop 2` を 1 回早く実行し、データを消した（通し 1 の写真と記録は保存済み。そのあと `prepare` して通し 2 と回帰をやり直した）。最後の `node scripts/slot.mjs drop 2` の結果は `slot 2 のポート 3102 のプロセスを 0 個止めました`（`rc=0`。サーバーは回帰と verify のあとに自分で終わっていた。通しの途中の `drop` では 5 個止めた）。`lsof -ti tcp:3102` は何も出さず（`rc=1`）。
