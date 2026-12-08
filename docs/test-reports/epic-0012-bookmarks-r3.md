---
type: TestReport
title: EPIC #12 保存の総合試験（3 回目）
description: m4/phase3 の d66b337 で、EPIC #12 の 4 つの受け入れ条件を実ブラウザ（Google Chrome 158）で再び確かめた。#29・#64/#105（ブロック）・#66（非公開アカウント）・#156（グリッドの picture、preload なし）・#154・#148/#151 のあとでも全て満たし PASS。保存済みの一覧はブロックと非公開で相手の投稿を隠し、グリッドの preload のリンクは 0 本、警告は 0 件。
tags: [epic-test]
---

# EPIC #12 保存の総合試験（3 回目）

## 対象

- EPIC: [#12](https://github.com/ohta-rh/insta-modoki/issues/12)（子 PBI #51）。[2 回目](epic-0012-bookmarks-r2.md)（62cc427、PASS）のあとに、#29（画面のタイトルとフッター）、#64/#105（ブロックで相手の保存済みの投稿を隠す）、#66（非公開アカウント: 未承認の閲覧者から保存済みの投稿を隠す）、#156（保存済みのグリッドが `PostTileGrid`、タイルは `<picture>`、自動の preload のリンクなし。ADR-0092）、#154（OpenNext のリクエストラッパー。ADR-0091）、#148・#151 が入ったため、[ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md) により再試験した
- 試験した commit: `d66b3372b13113a17b704c8a80693c8e99f55b4b`（`origin/m4/phase3`、ブランチ `epic-test/12-r3`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md) により `main` の代わり）。証拠の commit はその上に重なる
- 日付: 2026-12-08
- スロット: 2（アプリ `http://localhost:3102`、`pnpm start --test-scheduled --var E2E_HARNESS:1 --var APP_ENV:local`、バケット `insta-s2`、空から。1 回目の手順書に不備（下記）があったため `slot.mjs reset 2` で空にして流し直し、記録は流し直した回のもの）
- OS: macOS（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（画面あり、使い捨てのプロファイル、タイムゾーン Asia/Tokyo）
- 操作の手段: [ADR-0094](../adr/0094-epic-test-heavy-steps-take-the-verify-lock.md) の第 1 の手段。Playwright の `channel: 'chrome'`・`headless: false` で起動した Chrome を CDP で操作する手順書を `node scripts/heavy.mjs node <手順書>` で流した（アプリの起動と停止も手順書の中）。chrome-devtools の MCP は使っていない（ブラウザの操作は全て verify のロックの内側）。ビルドは `node scripts/heavy.mjs pnpm build`、回帰の E2E も `heavy.mjs` 越し。
- データ: 利用者 A・B・C・D・E は全て UI のサインアップで作った（パスワードは実行時に生成し、記録に書いていない）。C の投稿 15 件・A の投稿 1 件・D と E の投稿 2 件ずつ、フォロー、13 件のまとめ保存は E2E ハーネス `/e2e-harness/db` で入れた（ADR-0041）。保存・解除、C による削除、ブロックと解除、非公開への切り替え、フォローのリクエストと承認は UI で行った。
- 試験は 73 項目が全て通った。記録: [run.log](evidence/epic-0012-r3/run.log)、[summary.json](evidence/epic-0012-r3/summary.json)、[driver.txt](evidence/epic-0012-r3/driver.txt)

## 結果

PASS。AC-1〜AC-4 を全て満たした。保存済みのグリッドの `link[rel=preload][as=image]` は 0 本、preload の警告は 0 件。コンソールのエラー・警告と失敗した通信は、失敗の経路のために起こした分と JS を止めた文脈の分を除いて 0。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A が C をフォローしてフィードを開く。1 番目の投稿の保存ボタンを、応答を止めたまま押す。再読み込み。フィードの 2 番目・投稿詳細でも保存。「保存済み」タブ、タイルのモーダルで解除。失敗の経路: 保存の POST の abort、保存の間に削除された投稿、未ログインの訪問者、JS を止めた文脈、保存 0 件の空の状態、13 件のスクロール | PASS。応答前に `aria-pressed="true"`・塗りつぶし（`fill=currentColor`）になり、DB は 0 行のまま。応答後に 1 行、再読み込み後も保存。タブは保存した新しい順に 3 件で、モーダルで押すと 0 行に戻り、開き直すと消える。POST を落とすとボタンは元に戻り「エラーが発生しました。しばらくしてからもう一度お試しください」が出て 0 行。削除された投稿は「ページが見つかりません」で元に戻る。未ログインで押すと `/accounts/login` へ。JS 無しでも form で保存・解除できる。0 件では「保存した投稿はまだありません」。13 件は最初 12 件、スクロールで 13 件になり重複なし・新しい順 | 空の保存済み [1280](evidence/epic-0012-r3/ac1-saved-empty-1280.png)・[768](evidence/epic-0012-r3/ac1-saved-empty-768.png)・[375](evidence/epic-0012-r3/ac1-saved-empty-375.png)、自分のプロフィール [1280](evidence/epic-0012-r3/ac1-profile-own-posts-tab-1280.png)・[768](evidence/epic-0012-r3/ac1-profile-own-posts-tab-768.png)・[375](evidence/epic-0012-r3/ac1-profile-own-posts-tab-375.png)、フィード（保存前） [1280](evidence/epic-0012-r3/ac1-feed-before-1280.png)・[768](evidence/epic-0012-r3/ac1-feed-before-768.png)・[375](evidence/epic-0012-r3/ac1-feed-before-375.png)、押した瞬間（応答を止めた間） [1280](evidence/epic-0012-r3/ac1-feed-optimistic-1280.png)・[768](evidence/epic-0012-r3/ac1-feed-optimistic-768.png)・[375](evidence/epic-0012-r3/ac1-feed-optimistic-375.png)、再読み込み後 [1280](evidence/epic-0012-r3/ac1-feed-after-reload-1280.png)・[768](evidence/epic-0012-r3/ac1-feed-after-reload-768.png)・[375](evidence/epic-0012-r3/ac1-feed-after-reload-375.png)、投稿詳細で保存 [1280](evidence/epic-0012-r3/ac1-detail-saved-1280.png)・[768](evidence/epic-0012-r3/ac1-detail-saved-768.png)・[375](evidence/epic-0012-r3/ac1-detail-saved-375.png)、保存済みタブ（3 件） [1280](evidence/epic-0012-r3/ac1-saved-tab-1280.png)・[768](evidence/epic-0012-r3/ac1-saved-tab-768.png)・[375](evidence/epic-0012-r3/ac1-saved-tab-375.png)、タイルのモーダル [1280](evidence/epic-0012-r3/ac1-saved-modal-1280.png)・[768](evidence/epic-0012-r3/ac1-saved-modal-768.png)・[375](evidence/epic-0012-r3/ac1-saved-modal-375.png)、モーダルで解除 [1280](evidence/epic-0012-r3/ac1-modal-unsaved-1280.png)・[768](evidence/epic-0012-r3/ac1-modal-unsaved-768.png)・[375](evidence/epic-0012-r3/ac1-modal-unsaved-375.png)、解除後のタブ [1280](evidence/epic-0012-r3/ac1-saved-after-unsave-1280.png)・[768](evidence/epic-0012-r3/ac1-saved-after-unsave-768.png)・[375](evidence/epic-0012-r3/ac1-saved-after-unsave-375.png)、通信失敗で元に戻る [1280](evidence/epic-0012-r3/ac1-failure-rollback-1280.png)・[768](evidence/epic-0012-r3/ac1-failure-rollback-768.png)・[375](evidence/epic-0012-r3/ac1-failure-rollback-375.png)、削除済みの投稿で保存 [1280](evidence/epic-0012-r3/ac1-failure-notfound-1280.png)・[768](evidence/epic-0012-r3/ac1-failure-notfound-768.png)・[375](evidence/epic-0012-r3/ac1-failure-notfound-375.png)、未ログインはログインへ [1280](evidence/epic-0012-r3/ac1-visitor-login-1280.png)・[768](evidence/epic-0012-r3/ac1-visitor-login-768.png)・[375](evidence/epic-0012-r3/ac1-visitor-login-375.png)、JS 無しで保存 [1280](evidence/epic-0012-r3/ac1-nojs-saved-1280.png)・[768](evidence/epic-0012-r3/ac1-nojs-saved-768.png)・[375](evidence/epic-0012-r3/ac1-nojs-saved-375.png)、全て解除して空 [1280](evidence/epic-0012-r3/ac1-saved-empty-again-1280.png)・[768](evidence/epic-0012-r3/ac1-saved-empty-again-768.png)・[375](evidence/epic-0012-r3/ac1-saved-empty-again-375.png)、13 件（スクロール後） [1280](evidence/epic-0012-r3/ac1-saved-13-1280.png)・[768](evidence/epic-0012-r3/ac1-saved-13-768.png)・[375](evidence/epic-0012-r3/ac1-saved-13-375.png) |
| AC-2 | B が `/<A>` と `/<A>?tab=saved` を開く。B 自身の `?tab=saved`。未ログインの訪問者。A の `?tab=foo` | PASS。B には「保存済み」タブが無く、`?tab=saved` は 200 で「投稿」が選ばれ、HTML に A の保存した 13 件の id は 0 件。B 自身の保存済みは空で A の保存は出ない。訪問者も同じ。A の `?tab=foo` は「投稿」 | B が A を開く [1280](evidence/epic-0012-r3/ac2-b-views-a-1280.png)・[768](evidence/epic-0012-r3/ac2-b-views-a-768.png)・[375](evidence/epic-0012-r3/ac2-b-views-a-375.png)、B が ?tab=saved [1280](evidence/epic-0012-r3/ac2-b-saved-param-1280.png)・[768](evidence/epic-0012-r3/ac2-b-saved-param-768.png)・[375](evidence/epic-0012-r3/ac2-b-saved-param-375.png)、B 自身の保存済み [1280](evidence/epic-0012-r3/ac2-b-own-saved-empty-1280.png)・[768](evidence/epic-0012-r3/ac2-b-own-saved-empty-768.png)・[375](evidence/epic-0012-r3/ac2-b-own-saved-empty-375.png)、未ログインの訪問者 [1280](evidence/epic-0012-r3/ac2-visitor-1280.png)・[768](evidence/epic-0012-r3/ac2-visitor-768.png)・[375](evidence/epic-0012-r3/ac2-visitor-375.png)、A が ?tab=foo [1280](evidence/epic-0012-r3/ac2-a-tab-foo-1280.png)・[768](evidence/epic-0012-r3/ac2-a-tab-foo-768.png)・[375](evidence/epic-0012-r3/ac2-a-tab-foo-375.png) |
| AC-3 | A が 13 件保存。C が UI（その他の操作 → 削除 → 確認）で 1 件を削除。A が保存済みタブを開く。削除された投稿の URL を開く | PASS。削除前は含まれ、削除後は 12 件で当該の投稿は無く、`bookmarks` の行も連鎖して 0。削除された投稿の URL は 404 | C が自分の投稿を開く [1280](evidence/epic-0012-r3/ac3-c-opens-own-post-1280.png)・[768](evidence/epic-0012-r3/ac3-c-opens-own-post-768.png)・[375](evidence/epic-0012-r3/ac3-c-opens-own-post-375.png)、削除の確認 [1280](evidence/epic-0012-r3/ac3-c-delete-dialog-1280.png)・[768](evidence/epic-0012-r3/ac3-c-delete-dialog-768.png)・[375](evidence/epic-0012-r3/ac3-c-delete-dialog-375.png)、削除後の A の保存済み [1280](evidence/epic-0012-r3/ac3-saved-after-delete-1280.png)・[768](evidence/epic-0012-r3/ac3-saved-after-delete-768.png)・[375](evidence/epic-0012-r3/ac3-saved-after-delete-375.png)、削除された投稿の URL [1280](evidence/epic-0012-r3/ac3-deleted-404-1280.png)・[768](evidence/epic-0012-r3/ac3-deleted-404-768.png)・[375](evidence/epic-0012-r3/ac3-deleted-404-375.png) |
| AC-4 | キーボードだけで保存ボタンとプロフィールのタブを操作。axe（`@axe-core/playwright`、WCAG 2.2 AA のタグ）をフィード・投稿詳細・保存済みタブ・プロフィールの 1280 と 375 | PASS。保存ボタンは Tab で届き（44px 以上）、Enter で保存（「保存しました」）、Space で解除（「保存を取り消しました」）。タブは選ばれたものが `tabindex="0"`、他方は `-1`。→ で「保存済み」、← で「投稿」にフォーカスが移り、Enter で開く。投稿詳細の Tab の順は本文へ移動 → ナビ → 投稿者 → その他の操作 → いいね → コメント → 共有 → 保存。axe は全ての画面・幅で違反 0 件（重大・深刻も 0） | 保存ボタンに focus [1280](evidence/epic-0012-r3/ac4-save-focused-1280.png)・[768](evidence/epic-0012-r3/ac4-save-focused-768.png)・[375](evidence/epic-0012-r3/ac4-save-focused-375.png)、Enter で保存 [1280](evidence/epic-0012-r3/ac4-enter-saved-1280.png)・[768](evidence/epic-0012-r3/ac4-enter-saved-768.png)・[375](evidence/epic-0012-r3/ac4-enter-saved-375.png)、Space で解除 [1280](evidence/epic-0012-r3/ac4-space-unsaved-1280.png)・[768](evidence/epic-0012-r3/ac4-space-unsaved-768.png)・[375](evidence/epic-0012-r3/ac4-space-unsaved-375.png)、→ で保存済みタブへ [1280](evidence/epic-0012-r3/ac4-tab-arrow-right-1280.png)・[768](evidence/epic-0012-r3/ac4-tab-arrow-right-768.png)・[375](evidence/epic-0012-r3/ac4-tab-arrow-right-375.png)、← で投稿タブへ [1280](evidence/epic-0012-r3/ac4-tab-arrow-left-1280.png)・[768](evidence/epic-0012-r3/ac4-tab-arrow-left-768.png)・[375](evidence/epic-0012-r3/ac4-tab-arrow-left-375.png) |

### ブロックと非公開アカウントが保存済みの一覧に与える影響（EPIC の AC の外、記録）

A の保存済みに、E の投稿と D の投稿を新しい順の先頭に入れ、一覧（先頭の 12 件）にそれぞれが出るかを見た。画面: 基準（E・D の投稿を保存） [1280](evidence/epic-0012-r3/extra-saved-baseline-1280.png)・[768](evidence/epic-0012-r3/extra-saved-baseline-768.png)・[375](evidence/epic-0012-r3/extra-saved-baseline-375.png)、A が E をブロック [1280](evidence/epic-0012-r3/extra-saved-a-blocked-e-1280.png)・[768](evidence/epic-0012-r3/extra-saved-a-blocked-e-768.png)・[375](evidence/epic-0012-r3/extra-saved-a-blocked-e-375.png)、D が非公開（A は未承認） [1280](evidence/epic-0012-r3/extra-saved-d-private-1280.png)・[768](evidence/epic-0012-r3/extra-saved-d-private-768.png)・[375](evidence/epic-0012-r3/extra-saved-d-private-375.png)、D が A を承認 [1280](evidence/epic-0012-r3/extra-saved-d-approved-1280.png)・[768](evidence/epic-0012-r3/extra-saved-d-approved-768.png)・[375](evidence/epic-0012-r3/extra-saved-d-approved-375.png)。

| 状態 | E の投稿 | D の投稿 | 備考 |
|---|---|---|---|
| 基準 | 出る | 出る | 12 件、preload のリンク 0 |
| A が E をブロック | 隠れる | 出る | 一覧は次の保存で 12 件に埋まる。A が E の投稿の URL を開くと 404 |
| A が E のブロックを解除 | 出る | 出る | |
| E が A をブロック（相手側から） | 隠れる | 出る | E が解除すると戻る |
| D が非公開に（A は未承認） | 出る | 隠れる | B（未承認、D の投稿を保存済み）にも出ない |
| A が D にフォローをリクエスト（保留） | 出る | 隠れる | |
| D が A を承認 | 出る | 出る | B（未承認）には出ないまま |

保存の記録（`bookmarks` の行）は残り、閲覧する人との関係（ブロック・フォロー）で一覧への出し方が変わる。EPIC の AC（保存は本人だけ・削除された投稿は出ない）との矛盾は無い。

### 保存済みのグリッド（#156）

- `link[rel=preload][as=image]` の数: 3 件のとき 0、13 件のとき 0、ブロック・非公開の各状態で 0（run.log の `NOTE saved-grid preload count`、`NOTE saved list ...`）。
- グリッドのタイルは `<picture>`（13 件のとき 13 個）。
- preload に関するコンソールの警告: 0 件（[summary.json](evidence/epic-0012-r3/summary.json) の `healthEvents` に無い）。

## ブラウザの状態

全ての画面と手順で、コンソールのエラー・警告・`pageerror`・`requestfailed`・状態 400 以上の応答を数えた（[summary.json](evidence/epic-0012-r3/summary.json) の `healthByPhase`、`healthEvents`）。通知の SSE（`/api/notifications/stream`）が画面の移動で中断される `net::ERR_ABORTED` は想定のため `sse-abort` に分けて数えた（全体で 45 件）。

| 画面・手順 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ 5 人、フィード、投稿詳細、保存済みタブ（空・3 件・13 件）、モーダル、B・訪問者の閲覧、`?tab=foo`、C の削除、キーボードの操作と axe、ブロックと非公開の各状態 | 0 | 0 |
| AC-1 の失敗の経路（保存の POST を `abort`） | `Failed to load resource: net::ERR_FAILED` 1 件（起こした失敗） | POST 1 件（`abort`） |
| AC-1 の JS を止めた文脈 | 0 | 同梱の script の GET 3 件が `csp`（JS を止めたことによる Chrome の遮断。アプリの不具合ではない） |
| AC-3 の削除された投稿の URL | `Failed to load resource: 404` 1 件（想定の応答） | 404 応答 1 件 |
| ブロックした相手の投稿の URL | `Failed to load resource: 404` 1 件（想定の応答） | 404 応答 1 件 |

## 回帰

| 確認 | 終了コード |
|---|---|
| `node scripts/heavy.mjs pnpm build`。末尾 `OpenNext build complete.`。記録: [build.txt](evidence/epic-0012-r3/build.txt) | 0 |
| `node scripts/heavy.mjs node <手順書>`（ブラウザの試験。`ok` 73 件、`FAIL` 0 件）。記録: [driver.txt](evidence/epic-0012-r3/driver.txt) | 0 |
| `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/bookmark.spec.ts`（子 PBI #51）。結果行: `7 passed (7.2s)`。記録: [e2e-specs.txt](evidence/epic-0012-r3/e2e-specs.txt) | 0 |
| `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/block.spec.ts e2e/private-account.spec.ts`（ブロックと非公開の spec。補足）。結果行: `10 passed (10.3s)`。記録: [e2e-block-private.txt](evidence/epic-0012-r3/e2e-block-private.txt) | 0 |
| `PORT=3102 node scripts/verify.mjs`（証拠の commit f736439 の上）。先頭 `verify: HEAD f736439 epic-test/12-r3`、末尾 `verify: OK f736439`。unit `929 passed`、integration `619 passed \| 4 skipped`、integration-seed `14 passed`、e2e `472 passed (5.0m)`、perf-budget OK（`initial js gzip=161484 limit=170000`）。実行前の負荷（`uptime`）は 10.12 / 8.87 / 9.28。記録: [verify.txt](evidence/epic-0012-r3/verify.txt)。この記録とレポートの本行だけが f736439 のあとの変更 | 0 |
| `node scripts/slot.mjs drop 2`。`slot 2 のポート 3102 のプロセスを 0 個止めました`（手順書がアプリを止め済み）。`lsof -ti tcp:3102` は何も出さない。記録: [slot-drop.txt](evidence/epic-0012-r3/slot-drop.txt) | 0 |

## 見つけた問題

なし。

手順書の不備（製品の問題ではない）: 1 回目の実行は、タブの数を `innerText` の連結で見た確認と、投稿詳細の Tab を 14 回で打ち切った確認が手順書の誤りで 2 項目 FAIL になった（記録は流し直しで置き換え、スロットを `reset` して空から流した）。製品の挙動は両方の回で同じだった。
