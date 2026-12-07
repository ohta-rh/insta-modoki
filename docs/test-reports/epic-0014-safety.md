---
type: TestReport
title: EPIC #14 安全の総合試験
description: 統合ブランチ m4/phase3 の c5b1083 で、EPIC #14 の 5 つの受け入れ条件を実ブラウザ（Google Chrome）で、利用者 5 人の別セッションで確かめた。AC-1〜AC-4 は PASS、AC-5 は管理画面の水和エラー（React #418）で FAIL。
tags: [epic-test]
---

# EPIC #14 安全の総合試験

## 対象

- EPIC: [#14](https://github.com/ohta-rh/insta-modoki/issues/14)（子 PBI #64・#105・#65・#66・#145・#146）
- 試験した commit: `c5b10839255cb8c6426eba443c72d74e1fc1b6a9`（統合ブランチ `m4/phase3`、ブランチ `epic-test/14`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)）
- 日付: 2026-12-08
- スロット: 2（`http://localhost:3102`。`pnpm build` → `PORT=3102 pnpm start --var E2E_HARNESS:1 --var APP_ENV:local`。管理者を作るためにハーネスを有効にした。2 回目の通しの前にスロットを `reset` した）
- OS: macOS 26.2
- ブラウザ: Google Chrome 158.0.8127.108（安定版、画面あり。`browser.version()`）
- 操作の手段: chrome-devtools の MCP は `list_pages` が失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` の使い捨てプロファイルの Chrome を、利用者ごとに別のブラウザコンテキストで操作した。幅は 1280・768・375。
- データ: アキ（A）・ビー（B）・カイ（管理者、サインアップ後に `makeAdmin`）・パン（P、非公開にする人）・キュー（Q、P の非フォロワー）のサインアップ、投稿、ストーリー、フォロー、いいね、DM、通報、ブロック、承認は全て UI。ハーネスは管理者にする `makeAdmin` だけ。D1 の確認だけ読み取りで直接見た。
- 項目ごとの数値: [summary.json](evidence/epic-0014/summary.json)（`steps` に各手順の結果、`events` に全画面のコンソール・通信、`scroll` に全写真の幅）、[kbd.json](evidence/epic-0014/kbd.json)

## 結果

FAIL。AC-1・AC-2・AC-3・AC-4 は PASS。AC-5 は、管理者が `/admin` を開くたびにコンソールに React のエラー #418（水和の不一致）が出るため FAIL（下の「見つけた問題」）。

## 受け入れ条件

写真は `<名前>-1280.png`・`-768.png`・`-375.png`。下の表は 1280px へのリンクで、他の幅は末尾を替える。全 198 枚で `scrollWidth` は幅以下だった。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A と B は互いにフォローし、投稿・ストーリー・DM・いいねがある。A が B のプロフィールの「その他のオプション」から「ブロック」。確認のダイアログで一度キャンセル（行は 0 のまま）、次に「ブロックする」。A と B がそれぞれ、相手のプロフィール・投稿詳細・ホームフィード・ユーザー検索・発見を見る。そのあと A が `/accounts/blocked` で解除。失敗の経路: キャンセル、ブロックされた相手の URL を直接開く | PASS。ブロック中は、互いのプロフィールと `/p/<id>` が 404 の「ページが見つかりません」、ホームフィードに相手の投稿が無く、検索は「一致するユーザーはいません」、発見に相手の投稿が無い。`follows` の行は両方向とも 0。解除すると 4 つとも見え（発見に相手の投稿が 1 件出る）、ボタンは両側とも「フォローする」で、フォローは戻らず、A のホームに B の投稿は出ない | 前 [フィード](evidence/epic-0014/AC1-A-feed-before-1280.png)・[プロフィール](evidence/epic-0014/AC1-A-sees-B-profile-before-1280.png)、確認 [ダイアログ](evidence/epic-0014/AC1-block-dialog-1280.png)、[ブロック済み一覧](evidence/epic-0014/AC1-blocked-list-1280.png)、A から [プロフィール](evidence/epic-0014/AC1-A-profile-of-B-notfound-1280.png)・[投稿](evidence/epic-0014/AC1-A-post-of-B-notfound-1280.png)・[フィード](evidence/epic-0014/AC1-A-feed-blocked-1280.png)・[検索](evidence/epic-0014/AC1-A-search-blocked-1280.png)・[発見](evidence/epic-0014/AC1-A-discover-blocked-1280.png)、B から [プロフィール](evidence/epic-0014/AC1-B-profile-of-A-notfound-1280.png)・[投稿](evidence/epic-0014/AC1-B-post-of-A-notfound-1280.png)・[フィード](evidence/epic-0014/AC1-B-feed-blocked-1280.png)・[検索](evidence/epic-0014/AC1-B-search-blocked-1280.png)・[発見](evidence/epic-0014/AC1-B-discover-blocked-1280.png)、解除 [一覧](evidence/epic-0014/AC1-blocked-list-before-unblock-1280.png)・[空](evidence/epic-0014/AC1-blocked-list-empty-1280.png)、解除後 [A](evidence/epic-0014/AC1-A-sees-B-after-unblock-1280.png)・[B](evidence/epic-0014/AC1-B-sees-A-post-after-unblock-1280.png)・[検索](evidence/epic-0014/AC1-A-search-after-unblock-1280.png)・[発見](evidence/epic-0014/AC1-A-discover-after-unblock-1280.png) |
| AC-2 | B が A の投稿 2 件を「その他の操作」→「通報」で通報（理由なしでは「送信」が無効、「スパム」と「その他」）。投稿者本人のメニューに「通報」は無い。B（管理者でない）と未ログインが `/admin` を開く。管理者のカイが `/admin` の「通報」タブで、「スパム」を「却下」、「その他」の「投稿を削除」を確認のダイアログで実行 | PASS。一覧に 2 件（理由・通報者・投稿者が出る）。「却下」はその行だけ消え、投稿は残り（B から 200）、`reports.status = dismissed`。「投稿を削除」は行が消えて「未対応の通報はありません」、投稿の行が 0、`/p/<id>` は 404 の「ページが見つかりません」。B の `/admin` は 404、未ログインは `/accounts/login` | [通報ダイアログ](evidence/epic-0014/AC2-report-dialog-empty-1280.png)・[送信後](evidence/epic-0014/AC2-report-sent-1-1280.png)、[本人のメニュー](evidence/epic-0014/AC2-author-menu-no-report-1280.png)、[B の /admin](evidence/epic-0014/AC2-non-admin-admin-1280.png)、[未ログイン](evidence/epic-0014/AC2-guest-admin-1280.png)、[一覧](evidence/epic-0014/AC2-admin-report-list-1280.png)、[却下後](evidence/epic-0014/AC2-admin-after-dismiss-1280.png)・[投稿は残る](evidence/epic-0014/AC2-post-after-dismiss-1280.png)、[削除の確認](evidence/epic-0014/AC2-admin-delete-confirm-1280.png)・[削除後](evidence/epic-0014/AC2-admin-after-delete-1280.png)・[404](evidence/epic-0014/AC2-post-after-delete-notfound-1280.png) |
| AC-3 | P が `/accounts/edit` で「非公開アカウント」を入れる（自己紹介つき）。Q（非フォロワー）が `/<P>` と `/p/<id>`、検索、発見、ホームを見る。未ログインも `/p/<id>`。Q が「フォローをリクエスト」→ P が `/accounts/requests` で「承認」。Q が見る。Q が「フォロー中」を押して外す。失敗の経路: リクエストの取り消し（「リクエスト済み」）、P による「削除」 | PASS。非公開の間、Q には名前「パン」・自己紹介・投稿 1・フォロワー 0・フォロー中 0 が見え、投稿のグリッドは 0、鍵の「非公開」と案内、ボタンは「フォローをリクエスト」。`/p/<id>` は 404（キャプションの文字は 0 件）、未ログインも 404。検索には P の行が出る。発見・ホームに P の投稿は無い（公開のときは発見に 1 件あった）。承認すると Q に投稿のグリッド・投稿詳細・ホームの投稿・ストーリーが見え、ボタンは「フォロー中」。外すとグリッドが消え、`/p/<id>` は 404、ホームに出ず、ボタンは「フォローをリクエスト」。取り消しも削除も、投稿は見えないまま | [公開のとき発見](evidence/epic-0014/AC3-Q-discover-while-public-1280.png)、[スイッチ](evidence/epic-0014/AC3-P-private-switch-1280.png)、[プロフィール](evidence/epic-0014/AC3-Q-P-profile-private-1280.png)、[投稿 404](evidence/epic-0014/AC3-Q-P-post-notfound-1280.png)、[未ログイン](evidence/epic-0014/AC3-guest-P-post-notfound-1280.png)、[検索](evidence/epic-0014/AC3-Q-search-P-1280.png)、[発見](evidence/epic-0014/AC3-Q-discover-1280.png)、[リクエスト済み](evidence/epic-0014/AC3-Q-requested-1280.png)、P の [プロフィール](evidence/epic-0014/AC3-P-own-profile-with-requests-1280.png)・[リクエスト一覧](evidence/epic-0014/AC3-P-requests-list-1280.png)・[承認後](evidence/epic-0014/AC3-P-requests-empty-1280.png)、承認後の Q [プロフィール](evidence/epic-0014/AC3-Q-P-profile-approved-1280.png)・[投稿](evidence/epic-0014/AC3-Q-P-post-approved-1280.png)・[ホーム](evidence/epic-0014/AC3-Q-feed-approved-1280.png)、外した後 [プロフィール](evidence/epic-0014/AC3-Q-P-profile-revoked-1280.png)・[投稿](evidence/epic-0014/AC3-Q-P-post-revoked-1280.png)、失敗の経路 [取り消し](evidence/epic-0014/AC3-fail-withdrawn-1280.png)・[削除](evidence/epic-0014/AC3-fail-rejected-1280.png) |
| AC-4 | ブロック中（AC-1 のブロックのあいだ）の A と B が、ストーリーのトレイと `/stories/<相手>`、`/notifications`、`/direct` と `/direct/<会話>` を開く。非公開の P に対する Q が、`/stories/<P>`、ストーリーのトレイ、A が Q に共有した P の投稿のカード、`/notifications` を開く | PASS（ブロック）。トレイに相手は 0、`/stories/<相手>` と `/direct/<会話>` は 404 の「ページが見つかりません」、通知に相手の行は 0、会話の一覧に相手は 0。解除すると会話・通知・ストーリーが戻る。PASS（非公開）。Q には `/stories/<P>` が 404、トレイに P は 0、共有カードは公開のときは P の投稿へのリンクだったが、非公開にすると「この投稿は表示できません」になりリンクは 0。注記: Q が持つ「P さんがあなたの投稿にいいねしました」の通知（P が見る Q 自身の投稿への通知）は、P が非公開になっても残る。P の投稿・ストーリーに触れる通知ではなく、[ADR-0087](../adr/0087-private-accounts-in-the-visibility-condition.md) の範囲（P のコンテンツを隠す）の外と読み、FAIL にしていない | ブロック [A ストーリー](evidence/epic-0014/AC4-A-story-blocked-1280.png)・[A 通知](evidence/epic-0014/AC4-A-notifications-blocked-1280.png)・[A メッセージ](evidence/epic-0014/AC4-A-direct-blocked-1280.png)・[A 会話](evidence/epic-0014/AC4-A-conversation-blocked-1280.png)、[B ストーリー](evidence/epic-0014/AC4-B-story-blocked-1280.png)・[B 通知](evidence/epic-0014/AC4-B-notifications-blocked-1280.png)・[B メッセージ](evidence/epic-0014/AC4-B-direct-blocked-1280.png)・[B 会話](evidence/epic-0014/AC4-B-conversation-blocked-1280.png)、解除後 [会話](evidence/epic-0014/AC4-A-conversation-after-unblock-1280.png)・[通知](evidence/epic-0014/AC4-A-notifications-after-unblock-1280.png)、非公開 [公開のとき ストーリー](evidence/epic-0014/AC4-Q-sees-P-story-while-public-1280.png)・[公開のとき カード](evidence/epic-0014/AC4-Q-DM-card-while-public-1280.png)・[ストーリー](evidence/epic-0014/AC4-Q-P-story-private-1280.png)・[トレイ](evidence/epic-0014/AC4-Q-tray-private-1280.png)・[カード](evidence/epic-0014/AC4-Q-DM-card-private-1280.png)・[通知](evidence/epic-0014/AC4-Q-notifications-private-1280.png) |
| AC-5 | 全画面でコンソールと通信を数える | FAIL。`/admin` を開くたびに `pageerror`（Minified React error #418）が出る（管理者の 2 つの通しで 2 回、別の管理者で 3 回、全て再現）。ほかに、コンソールの警告 1 件（発見で「preloaded using link preload but not used」、1 回だけで 16 回の再読み込みでは再現せず）。想定した 404 と中断された SSE は除く | [summary.json](evidence/epic-0014/summary.json) |

キーボード: ブロックのメニューは Tab 13 回で「その他のオプション」に届き、Enter で開くと「ブロック」にフォーカスがあり、ダイアログの中にフォーカスが入る。通報のメニューも Tab 13 回、開くと「通報」にフォーカス、ダイアログ内で「スパム」まで 0 回、理由なしでは「送信」は無効。`/accounts/requests` の「承認」は Tab 12 回で届いた（[kbd.json](evidence/epic-0014/kbd.json)・[写真](evidence/epic-0014/KBD-report-dialog-1280.png)）。最初の通しのキーボードの手順は、メニューを開いた直後にフォーカスを調べる私のスクリプトの待ちが足りず落ちた（`summary.json` の `KBD-screens`）。製品の不具合ではなく、同じ操作を kbd.json で待ってから確かめ直した。

## ブラウザの状態

2 回目の通し（利用者 5 つのコンテキストと未ログイン）の全ページの記録（`summary.json` の `events`）と、キーボード・再現のための追加の実行。

| 種類 | 件数 | 内訳 |
|---|---|---|
| `pageerror` | 2（+再現の実行で 3） | 全て `/admin`（管理者）の Minified React error #418。想定外 |
| コンソールの警告 | 1 | 発見の「preloaded using link preload but not used」。1 回だけ（想定外）。原因は未確認 |
| コンソールのエラー | 18 | 全て 404 の `Failed to load resource`（想定した NOT_FOUND に対応） |
| 状態 400 以上の応答 | 18 | 想定した 404 のみ: ブロックされた相手のプロフィール 4・`/p/<id>` 8・`/stories/<相手>` 3・`/direct/<会話>` 2・B の `/admin` 1 |
| `requestfailed` | 123 | `net::ERR_ABORTED` の `GET /api/notifications/stream` 113 と `/api/direct/stream` 7（遷移で中断された SSE）、遷移で中断された画像 3。アプリの失敗ではない |

## 回帰

| 確認 | 終了コード・結果 |
|---|---|
| `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/block.spec.ts e2e/block-everywhere.spec.ts e2e/report.spec.ts e2e/admin-delete.spec.ts e2e/private-account.spec.ts --project=chromium`（#64・#105・#65・#66・#145・#146 の E2E） | `[exited with code 0]`、`20 passed (19.5s)`。記録: [e2e-safety.txt](evidence/epic-0014/e2e-safety.txt)。この E2E は `pageerror` を数えないので、#418 を見逃している |
| `PORT=3102 node scripts/verify.mjs` | `[終了コード 0]`、`verify: OK 80b536c`、E2E `466 passed (2.8m)`、単体 `907 passed`、結合 `616 passed \| 4 skipped`、初期 JS 161,489 バイト（上限 170,000）。記録: [verify.txt](evidence/epic-0014/verify.txt) |

## 見つけた問題

1. **`/admin` の水和エラー（React #418）、AC-5 が FAIL。** 再現: 管理者でログインして `/admin` を開く（投稿が 1 件以上ある）。`pageerror` に `Minified React error #418` が出る。根本原因（再現で確かめた）: `src/features/admin/ui/AdminPostTable.tsx:15`（と `AdminUserTable.tsx:15`）の `formatDate` が `toLocaleString('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })` で、サーバー（Worker、UTC）の HTML は `2026/12/07 17:31`、水和後のブラウザ（JST）は `2026/12/08 2:31` になり、文字が合わない。ブラウザのタイムゾーンが UTC でない利用者全員に起きる。期待: エラー 0 件。実際: 開くたびに 1 件。`e2e/admin-delete.spec.ts` と `e2e/report.spec.ts` は `pageerror` を見ていないので通る。この問題は #14 の PBI より前の管理画面（M2）の日付の表示で、#65 が `/admin` に通報のタブを足した画面で見つかった。
2. **記録のみ（未再現）:** 発見の「preloaded using link preload but not used」の警告 1 件（`AC4-after-unblock-returns`、B の `/explore`）。同じ画面を 16 回開き直しても再現しなかった。原因は未確認。
3. **記録のみ:** 最初の通しで使った `pnpm start` のプロセスが、画面を閉じたあとに `Uncaught TypeError: Unable to enqueue`（SSE の中断）を 215 回出して終了した。2 回目の通しのサーバーでは 0 回で、最後まで動いた。再現の条件は未確認。
