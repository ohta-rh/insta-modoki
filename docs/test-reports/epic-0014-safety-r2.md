---
type: TestReport
title: EPIC #14 安全の総合試験（2 回目）
description: 統合ブランチ m4/phase3 の 5e9886a で、EPIC #14 の 5 つの受け入れ条件を実ブラウザ（Google Chrome）で、利用者 5 人の別セッションでやり直した。1 回目に FAIL した /admin の水和エラー（React #418）は #151 で消えた。AC-1〜AC-4 は PASS、AC-5 は発見の画像の「preload」の警告 1 件が残り FAIL。
tags: [epic-test]
---

# EPIC #14 安全の総合試験（2 回目）

## 対象

- EPIC: [#14](https://github.com/ohta-rh/insta-modoki/issues/14)（子 PBI #64・#105・#65・#66・#145・#146・#150・#151）。1 回目: [epic-0014-safety.md](epic-0014-safety.md)（FAIL、AC-5 の `/admin` 水和エラー。#151・[ADR-0090](../adr/0090-absolute-times-are-written-in-japan-time.md) で直した）
- 試験した commit: `5e9886a75e87152537aa56c8fdd13512a3e97281`（統合ブランチ `m4/phase3`、ブランチ `epic-test/14-r2`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)）
- 日付: 2026-12-08
- スロット: 2（`http://localhost:3102`。`pnpm build` → `PORT=3102 pnpm start --var E2E_HARNESS:1 --var APP_ENV:local`。管理者を作るためにハーネスを有効にした。スロットは試験の前に `reset` 済み）
- OS: macOS 26.2。ブラウザのタイムゾーン: JST（`date +%Z`。1 回目と同じ条件）
- ブラウザ: Google Chrome 158.0.8127.108（安定版、画面あり。`browser.version()`）
- 操作の手段: chrome-devtools の MCP は `list_pages` が失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` の使い捨てプロファイルの Chrome を、利用者ごとに別のブラウザコンテキストで操作した。幅は 1280・768・375。
- データ: アキ（A）・ビー（B）・カイ（管理者、サインアップ後にハーネスの `makeAdmin`）・パン（P、非公開にする人）・キュー（Q、P の非フォロワー）のサインアップ、投稿、ストーリー、フォロー、いいね、DM、通報、ブロック、承認は全て UI。D1 の確認だけ読み取りで直接見た。
- 項目ごとの数値: [summary.json](evidence/epic-0014-r2/summary.json)（`steps` に各手順の結果、`events` に全画面のコンソール・通信、`scroll` に全写真の幅）、[kbd.json](evidence/epic-0014-r2/kbd.json)

## 結果

FAIL。AC-1・AC-2・AC-3・AC-4 は PASS。1 回目の `pageerror`（React #418）は 0 件になった。AC-5 は、1 回目と同じ手順（B が解除後に `/explore` を開く）でコンソールの警告が 1 件出るため、「警告 0 件」の文言どおりに FAIL（原因は未確認。下の「見つけた問題」）。

## 受け入れ条件

写真は `<名前>-1280.png`・`-768.png`・`-375.png`。下の表は 1280px へのリンクで、他の幅は末尾を替える。全 198 枚で `scrollWidth` は幅以下だった（`summary.json` の `scroll`）。手順は 1 回目と同じで、全 20 手順（`setup-*` から `AC3-fail-withdraw-and-reject` まで）が通った。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A と B は互いにフォローし、投稿・ストーリー・DM・いいねがある。A が B のプロフィールの「その他のオプション」から「ブロック」。確認のダイアログで一度キャンセル（行は 0 のまま）、次に「ブロックする」。A と B がそれぞれ、相手のプロフィール・投稿詳細・ホームフィード・ユーザー検索・発見を見る。そのあと A が `/accounts/blocked` で解除。失敗の経路: キャンセル、ブロックされた相手の URL を直接開く | PASS。ブロック中は、互いのプロフィールと `/p/<id>` が 404 の「ページが見つかりません」、ホームフィードに相手の投稿が無く、検索は「一致するユーザーはいません」、発見に相手の投稿が無い。`follows` の行は両方向とも 0。解除すると 4 つとも見え（発見に相手の投稿が 1 件出る）、ボタンは両側とも「フォローする」で、フォローは戻らず、A のホームに B の投稿は出ない | 前 [フィード](evidence/epic-0014-r2/AC1-A-feed-before-1280.png)・[プロフィール](evidence/epic-0014-r2/AC1-A-sees-B-profile-before-1280.png)、確認 [ダイアログ](evidence/epic-0014-r2/AC1-block-dialog-1280.png)、[ブロック済み一覧](evidence/epic-0014-r2/AC1-blocked-list-1280.png)、A から [プロフィール](evidence/epic-0014-r2/AC1-A-profile-of-B-notfound-1280.png)・[投稿](evidence/epic-0014-r2/AC1-A-post-of-B-notfound-1280.png)・[フィード](evidence/epic-0014-r2/AC1-A-feed-blocked-1280.png)・[検索](evidence/epic-0014-r2/AC1-A-search-blocked-1280.png)・[発見](evidence/epic-0014-r2/AC1-A-discover-blocked-1280.png)、B から [プロフィール](evidence/epic-0014-r2/AC1-B-profile-of-A-notfound-1280.png)・[投稿](evidence/epic-0014-r2/AC1-B-post-of-A-notfound-1280.png)・[フィード](evidence/epic-0014-r2/AC1-B-feed-blocked-1280.png)・[検索](evidence/epic-0014-r2/AC1-B-search-blocked-1280.png)・[発見](evidence/epic-0014-r2/AC1-B-discover-blocked-1280.png)、解除 [一覧](evidence/epic-0014-r2/AC1-blocked-list-before-unblock-1280.png)・[空](evidence/epic-0014-r2/AC1-blocked-list-empty-1280.png)、解除後 [A](evidence/epic-0014-r2/AC1-A-sees-B-after-unblock-1280.png)・[B](evidence/epic-0014-r2/AC1-B-sees-A-post-after-unblock-1280.png)・[検索](evidence/epic-0014-r2/AC1-A-search-after-unblock-1280.png)・[発見](evidence/epic-0014-r2/AC1-A-discover-after-unblock-1280.png) |
| AC-2 | B が A の投稿 2 件を「その他の操作」→「通報」で通報（理由なしでは「送信」が無効、「スパム」と「その他」）。投稿者本人のメニューに「通報」は無い。B（管理者でない）と未ログインが `/admin` を開く。管理者のカイが `/admin` の「通報」タブで、「スパム」を「却下」、「その他」の「投稿を削除」を確認のダイアログで実行 | PASS。一覧に 2 件（理由・通報者・投稿者が出る）。「却下」はその行だけ消え、投稿は残り（B から 200）、`reports.status = dismissed`。「投稿を削除」は行が消えて「未対応の通報はありません」、投稿の行が 0、`/p/<id>` は 404 の「ページが見つかりません」。B の `/admin` は 404、未ログインは `/accounts/login` | [通報ダイアログ](evidence/epic-0014-r2/AC2-report-dialog-empty-1280.png)・[送信後](evidence/epic-0014-r2/AC2-report-sent-1-1280.png)、[本人のメニュー](evidence/epic-0014-r2/AC2-author-menu-no-report-1280.png)、[B の /admin](evidence/epic-0014-r2/AC2-non-admin-admin-1280.png)、[未ログイン](evidence/epic-0014-r2/AC2-guest-admin-1280.png)、[一覧](evidence/epic-0014-r2/AC2-admin-report-list-1280.png)、[却下後](evidence/epic-0014-r2/AC2-admin-after-dismiss-1280.png)・[投稿は残る](evidence/epic-0014-r2/AC2-post-after-dismiss-1280.png)、[削除の確認](evidence/epic-0014-r2/AC2-admin-delete-confirm-1280.png)・[削除後](evidence/epic-0014-r2/AC2-admin-after-delete-1280.png)・[404](evidence/epic-0014-r2/AC2-post-after-delete-notfound-1280.png) |
| AC-3 | P が `/accounts/edit` で「非公開アカウント」を入れる（自己紹介つき）。Q（非フォロワー）が `/<P>` と `/p/<id>`、検索、発見、ホームを見る。未ログインも `/p/<id>`。Q が「フォローをリクエスト」→ P が `/accounts/requests` で「承認」。Q が見る。Q が「フォロー中」を押して外す。失敗の経路: リクエストの取り消し（「リクエスト済み」）、P による「削除」 | PASS。非公開の間、Q には名前「パン」・自己紹介・投稿 1・フォロワー 0・フォロー中 0 が見え、投稿のグリッドは 0、鍵の「非公開」と案内、ボタンは「フォローをリクエスト」。`/p/<id>` は 404（キャプションの文字は 0 件）、未ログインも 404。検索には P の行が出る。発見・ホームに P の投稿は無い（公開のときは発見に 1 件あった）。承認すると Q に投稿のグリッド・投稿詳細・ホームの投稿・ストーリーが見え、ボタンは「フォロー中」。外すとグリッドが消え、`/p/<id>` は 404、ホームに出ず、ボタンは「フォローをリクエスト」。取り消しも削除も、投稿は見えないまま | [公開のとき発見](evidence/epic-0014-r2/AC3-Q-discover-while-public-1280.png)、[スイッチ](evidence/epic-0014-r2/AC3-P-private-switch-1280.png)、[プロフィール](evidence/epic-0014-r2/AC3-Q-P-profile-private-1280.png)、[投稿 404](evidence/epic-0014-r2/AC3-Q-P-post-notfound-1280.png)、[未ログイン](evidence/epic-0014-r2/AC3-guest-P-post-notfound-1280.png)、[検索](evidence/epic-0014-r2/AC3-Q-search-P-1280.png)、[発見](evidence/epic-0014-r2/AC3-Q-discover-1280.png)、[リクエスト済み](evidence/epic-0014-r2/AC3-Q-requested-1280.png)、P の [プロフィール](evidence/epic-0014-r2/AC3-P-own-profile-with-requests-1280.png)・[リクエスト一覧](evidence/epic-0014-r2/AC3-P-requests-list-1280.png)・[承認後](evidence/epic-0014-r2/AC3-P-requests-empty-1280.png)、承認後の Q [プロフィール](evidence/epic-0014-r2/AC3-Q-P-profile-approved-1280.png)・[投稿](evidence/epic-0014-r2/AC3-Q-P-post-approved-1280.png)・[ホーム](evidence/epic-0014-r2/AC3-Q-feed-approved-1280.png)、外した後 [プロフィール](evidence/epic-0014-r2/AC3-Q-P-profile-revoked-1280.png)・[投稿](evidence/epic-0014-r2/AC3-Q-P-post-revoked-1280.png)、失敗の経路 [取り消し](evidence/epic-0014-r2/AC3-fail-withdrawn-1280.png)・[削除](evidence/epic-0014-r2/AC3-fail-rejected-1280.png) |
| AC-4 | ブロック中（AC-1 のブロックのあいだ）の A と B が、ストーリーのトレイと `/stories/<相手>`、`/notifications`、`/direct` と `/direct/<会話>` を開く。非公開の P に対する Q が、`/stories/<P>`、ストーリーのトレイ、A が Q に共有した P の投稿のカード、`/notifications` を開く | PASS（ブロック）。トレイに相手は 0、`/stories/<相手>` と `/direct/<会話>` は 404 の「ページが見つかりません」、通知に相手の行は 0、会話の一覧に相手は 0。解除すると会話・通知・ストーリーが戻る。PASS（非公開）。Q には `/stories/<P>` が 404、トレイに P は 0、共有カードは公開のときは P の投稿へのリンクだったが、非公開にすると「この投稿は表示できません」になりリンクは 0。注記: Q が持つ「P さんがあなたの投稿にいいねしました」の通知（P が見る Q 自身の投稿への通知）は、P が非公開になっても残る。P の投稿・ストーリーに触れる通知ではなく、[ADR-0087](../adr/0087-private-accounts-in-the-visibility-condition.md) の範囲（P のコンテンツを隠す）の外と読み、FAIL にしていない | ブロック [A ストーリー](evidence/epic-0014-r2/AC4-A-story-blocked-1280.png)・[A 通知](evidence/epic-0014-r2/AC4-A-notifications-blocked-1280.png)・[A メッセージ](evidence/epic-0014-r2/AC4-A-direct-blocked-1280.png)・[A 会話](evidence/epic-0014-r2/AC4-A-conversation-blocked-1280.png)、[B ストーリー](evidence/epic-0014-r2/AC4-B-story-blocked-1280.png)・[B 通知](evidence/epic-0014-r2/AC4-B-notifications-blocked-1280.png)・[B メッセージ](evidence/epic-0014-r2/AC4-B-direct-blocked-1280.png)・[B 会話](evidence/epic-0014-r2/AC4-B-conversation-blocked-1280.png)、解除後 [会話](evidence/epic-0014-r2/AC4-A-conversation-after-unblock-1280.png)・[通知](evidence/epic-0014-r2/AC4-A-notifications-after-unblock-1280.png)、非公開 [公開のとき ストーリー](evidence/epic-0014-r2/AC4-Q-sees-P-story-while-public-1280.png)・[公開のとき カード](evidence/epic-0014-r2/AC4-Q-DM-card-while-public-1280.png)・[ストーリー](evidence/epic-0014-r2/AC4-Q-P-story-private-1280.png)・[トレイ](evidence/epic-0014-r2/AC4-Q-tray-private-1280.png)・[カード](evidence/epic-0014-r2/AC4-Q-DM-card-private-1280.png)・[通知](evidence/epic-0014-r2/AC4-Q-notifications-private-1280.png) |
| AC-5 | 全画面（未ログインを含む 6 つのコンテキスト）でコンソールと通信を数える。`/admin` は管理者が 2 つのタブ（通報・投稿）で開く | FAIL（1 件）。`pageerror` は 0 件（1 回目は `/admin` で 2 件。`e2e/admin-time.spec.ts` の 2 件も通った）。コンソールのエラー 18 件は全て想定した 404、`requestfailed` は中断された SSE と画像だけ。残った警告は 1 件: B が解除後に `/explore` を開いたとき（`AC4-after-unblock-returns`）の `The resource .../media/<post>/<media>/w320.webp was preloaded using link preload but not used within a few seconds`。1 回目も同じ手順で 1 件出ていて、2 回の通しで 2 回とも出た。単独の再現は 10 回の読み込みで 0 回 | [summary.json](evidence/epic-0014-r2/summary.json)、[発見](evidence/epic-0014-r2/AC1-B-discover-blocked-1280.png) |

キーボード: 1 回目と同じ確認（[kbd.json](evidence/epic-0014-r2/kbd.json)・[写真](evidence/epic-0014-r2/KBD-report-dialog-1280.png)）。ブロックのメニューは Tab 13 回で「その他のオプション」に届き、Enter で開くと「ブロック」にフォーカスがあり、ダイアログの中にフォーカスが入る。通報のメニューも Tab 13 回、開くと「通報」にフォーカス、ダイアログ内で「スパム」まで 0 回、理由なしでは「送信」は無効。`/accounts/requests` の「承認」への Tab は今回は数えていない（未実行。1 回目は 12 回）。通しの `KBD-screens` の手順は 1 回目と同じく私のスクリプトの待ちが足りず落ち（`menu item focused`）、`kbd.json` の別スクリプトで確かめた。製品の不具合ではない。

## ブラウザの状態

全ページの記録（`summary.json` の `events`）。`/admin` を含む管理者の全ページで `pageerror` は 0 件。

| 種類 | 件数 | 内訳 |
|---|---|---|
| `pageerror` | 0 | 1 回目は `/admin` で 2 件 |
| コンソールの警告 | 1 | B の `/explore` の「preloaded using link preload but not used」（想定外。1 回目にも同じ 1 件） |
| コンソールのエラー | 18 | 全て 404 の `Failed to load resource`（想定した NOT_FOUND に対応） |
| 状態 400 以上の応答 | 18 | 想定した 404 のみ: ブロックされた相手のプロフィール 4・`/p/<id>` 8・`/stories/<相手>` 3・`/direct/<会話>` 2・B の `/admin` 1 |
| `requestfailed` | 123 | `net::ERR_ABORTED` の `GET /api/notifications/stream` 113 と `/api/direct/stream` 7（遷移で中断された SSE）、遷移で中断された画像 3。アプリの失敗ではない |
| サーバーの `Unable to enqueue` | 0 | `pnpm start` のログを数えた（#152 の症状は出なかった） |

## 回帰

| 確認 | 終了コード・結果 |
|---|---|
| `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/block.spec.ts e2e/block-everywhere.spec.ts e2e/report.spec.ts e2e/admin-delete.spec.ts e2e/admin-time.spec.ts e2e/private-account.spec.ts --project=chromium`（#64・#105・#65・#66・#145・#146・#150・#151 の E2E） | `[exited with code 0]`、`22 passed (18.9s)`。記録: [e2e-safety.txt](evidence/epic-0014-r2/e2e-safety.txt)。`admin-time.spec.ts` の 2 件（「管理の画面はブラウザのタイムゾーンによらず、描き直しのエラーを出さない」「管理の画面の日時は日本時間で出る」）が #151 の確認 |
| `PORT=3102 node scripts/verify.mjs` | `rc=0`、`verify: OK 8d7fe7d`（`diff-check OK` を含む）、E2E `468 passed (2.7m)`、単体 `909 passed`、結合 `617 passed | 4 skipped`、初期 JS 161,485 バイト（上限 170,000）。記録: [verify.txt](evidence/epic-0014-r2/verify.txt)（レポートと写真を commit した 8d7fe7d の上で実行） |

## 見つけた問題

1. **発見の画像の preload の警告（AC-5 が FAIL、原因は未確認）。** 再現: 2 つのブラウザコンテキスト（A・B）で 1 回目と同じ手順を通すと、B が A のブロックの解除後に `/explore` を開いた約 3 秒後に、B のコンソールへ警告 1 件。2 回の通しで 2 回とも同じ手順に出た。単独では 10 回の読み込み（幅の切り替えあり、別タブが前面にあるときも）で再現しなかった。仮説（確かめていない）: `src/features/post/ui/MediaImage.tsx:37-38` の `fetchPriority="high"` と `srcSet`・`sizes` で React が作る preload と、幅を 1280→768→375→1280 と切り替えたあとに実際に選ばれた候補（`w320`）が食い違う。実利用者が幅を変えない場合に出るかは未確認。期待: 警告 0 件。実際: 1 件。#14 の PBI より前の発見・投稿の画像の表示で、1 回目の `pageerror` とは別の原因。
2. **記録のみ:** サーバーの `Uncaught TypeError: Unable to enqueue`（#152）は今回の通しでは出なかった（0 回）。

後片付け: `node scripts/slot.mjs drop 2` は `slot 2 のポート 3102 のプロセスを 0 個止めました`（試験の前の `reset` で 5 個止めた。その後の E2E と verify のサーバーは自分で終わっていた）、`lsof -ti tcp:3102` は何も出さなかった。
