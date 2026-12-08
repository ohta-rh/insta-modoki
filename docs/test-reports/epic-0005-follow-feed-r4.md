---
type: TestReport
title: EPIC #5 フィードとフォローの総合試験（4 回目）
description: f008c1e（m4/phase3）で、EPIC #5 の 7 つの受け入れ条件をヘッドレスの Google Chrome 158 でやり直した（ADR-0048、ADR-0096、ADR-0097）。全て満たし、結果は PASS。
tags: [epic-test]
---

# EPIC #5 フィードとフォローの総合試験（4 回目）

## 対象

- EPIC: [#5](https://github.com/ohta-rh/insta-modoki/issues/5)（子 PBI #42 フォロー・#44 ホームフィード）。前回: [epic-0005-follow-feed-r3.md](epic-0005-follow-feed-r3.md)（PASS）
- 試験した commit: `f008c1e3b0f929fbe4624a0bc98c3d12abecec0a`（統合ブランチ `m4/phase3`、ブランチ `epic-test/batch-a`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)）。EPIC #5・#13・#15・#16 を 1 回のビルド・1 回のアプリ起動で続けて試験した（[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）
- 日付: 2026-12-08
- スロット: 1（`http://localhost:3101`、`pnpm build`（`node scripts/heavy.mjs pnpm build`、`rc=0`）→ `PORT=3101 pnpm start --var APP_ENV:local`、初期化した空のスロット。E2E_HARNESS なし）
- OS: macOS 26.2
- ブラウザ: Google Chrome `158.0.8127.108`（`browser.version()`）、headless（`chromium.launch({ channel: 'chrome', headless: true })`、使い捨てのプロファイル。画面は出ていない）。幅は 1280（高さ 900）・768（1024）・375（812）
- 手前のアプリ（front-most app）: 試験の前後で記録した（下の「見つけた問題」の注を参照）。1 回目の駆動（EPIC #5 だけ）は Slack → Slack、全 EPIC の駆動は Google Chrome → Slack、EPIC #15 のやり直しの 2 回は Slack → Slack
- 再試験の要否: `node scripts/retest-needed.mjs 822eecf HEAD` の 1 行目は `retest-needed: 12 個の製品のファイルが変わりました`（終了コード 1）
- CI: `gh run list --commit f008c1e --json databaseId,conclusion,status` は `[{"conclusion":"success","databaseId":47996998516,"status":"completed"}]`（`rc=0`）
- データ: 利用者の作成・投稿・フォローなどは全て UI（サインアップは本物の画面。パスワードは実行時に作り、記録していない）
- 項目ごとの数値とコンソール・通信の記録: [summary.json](evidence/epic-0005-r4/summary.json)、操作の記録: [driver.log](evidence/epic-0005-r4/driver.log)

## 結果

PASS。AC-1〜AC-7 を全て、書かれたとおりに満たした。コンソールのエラー・警告と失敗した通信は、わざと起こした失敗（通信の `abort` 3 回）・想定した 404・中断した SSE と画像の読み込みを除いて 0。

## 受け入れ条件

利用者: B（投稿 13 件、表示名「ビー」）、C（2 件）、A（フォローが 0 人から始まる）、E（何も無し）、フォロワー用 19 人と F。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A が B のプロフィールで「フォローする」を押し、再読み込みし、ホームを開く。失敗: C のフォローの Server Action を `abort`、存在しない利用者 | PASS。「0 フォロワー」→「フォロー中」（`aria-pressed=true`）・「1 フォロワー」、再読み込みしても同じ。ホームの先頭は `b-13`、`b-12`、`b-11`。通信を落とすと「エラーが発生しました。しばらくしてからもう一度お試しください」が出て「フォローする」のまま。存在しない利用者は HTTP 404 | 前 [1280](evidence/epic-0005-r4/AC1-before-1280.png)・[768](evidence/epic-0005-r4/AC1-before-768.png)・[375](evidence/epic-0005-r4/AC1-before-375.png)、後 [1280](evidence/epic-0005-r4/AC1-followed-1280.png)・[768](evidence/epic-0005-r4/AC1-followed-768.png)・[375](evidence/epic-0005-r4/AC1-followed-375.png)、ホーム [1280](evidence/epic-0005-r4/AC1-home-1280.png)・[768](evidence/epic-0005-r4/AC1-home-768.png)・[375](evidence/epic-0005-r4/AC1-home-375.png)、失敗（abort） [1280](evidence/epic-0005-r4/AC1-fail-abort-1280.png)・[768](evidence/epic-0005-r4/AC1-fail-abort-768.png)・[375](evidence/epic-0005-r4/AC1-fail-abort-375.png)、失敗（404） [1280](evidence/epic-0005-r4/AC1-fail-404-1280.png)・[768](evidence/epic-0005-r4/AC1-fail-404-768.png)・[375](evidence/epic-0005-r4/AC1-fail-404-375.png) |
| AC-2 | A がホームをスクロールする。失敗: 次ページの Server Action を `abort`（別の利用者 F）して「もう一度読み込む」 | PASS。最初 12 件、最後まで進むと 13 件（重複 0、`b-13`〜`b-01` の新着順）で「ここまでです」。次ページの通信が失敗すると「通信に失敗しました」と「もう一度読み込む」が出て、押すと続きが出て「ここまでです」になった | 12 件 [1280](evidence/epic-0005-r4/AC2-first-12-1280.png)・[768](evidence/epic-0005-r4/AC2-first-12-768.png)・[375](evidence/epic-0005-r4/AC2-first-12-375.png)、最後 [1280](evidence/epic-0005-r4/AC2-end-1280.png)・[768](evidence/epic-0005-r4/AC2-end-768.png)・[375](evidence/epic-0005-r4/AC2-end-375.png)、失敗 [1280](evidence/epic-0005-r4/AC2-fail-next-page-1280.png)・[768](evidence/epic-0005-r4/AC2-fail-next-page-768.png)・[375](evidence/epic-0005-r4/AC2-fail-next-page-375.png) |
| AC-3 | A が B の「フォロー中」を押す。失敗: 解除の通信を `abort`。成功後に再読み込みとホームを開き直す | PASS。通信を落とすと案内が出て「フォロー中」のまま。解除すると「フォローする」・「1 フォロワー」（元の数）で、再読み込みしても同じ。ホームに B の投稿は 0 件（「フォローすると、その人の投稿がここに表示されます」） | 失敗 [1280](evidence/epic-0005-r4/AC3-fail-abort-1280.png)・[768](evidence/epic-0005-r4/AC3-fail-abort-768.png)・[375](evidence/epic-0005-r4/AC3-fail-abort-375.png)、解除後 [1280](evidence/epic-0005-r4/AC3-unfollowed-1280.png)・[768](evidence/epic-0005-r4/AC3-unfollowed-768.png)・[375](evidence/epic-0005-r4/AC3-unfollowed-375.png)、ホーム [1280](evidence/epic-0005-r4/AC3-home-1280.png)・[768](evidence/epic-0005-r4/AC3-home-768.png)・[375](evidence/epic-0005-r4/AC3-home-375.png) |
| AC-4 | B のフォロワーを 22 人（A、C、F、19 人）にし、ヘッダーの数値から一覧を開いてスクロール。A のフォロー中の一覧。空の一覧、存在しない利用者の一覧 | PASS。ヘッダーは「22 フォロワー」。一覧は最初に 20 件、スクロールで 22 件（重複なし）、A が一覧にある。A のフォロー中の一覧に B がある。空の一覧は「まだフォロワーはいません」、存在しない利用者の一覧は HTTP 404 | ヘッダー [1280](evidence/epic-0005-r4/AC4-profile-header-1280.png)・[768](evidence/epic-0005-r4/AC4-profile-header-768.png)・[375](evidence/epic-0005-r4/AC4-profile-header-375.png)、20 件 [1280](evidence/epic-0005-r4/AC4-followers-20-1280.png)・[768](evidence/epic-0005-r4/AC4-followers-20-768.png)・[375](evidence/epic-0005-r4/AC4-followers-20-375.png)、全件 [1280](evidence/epic-0005-r4/AC4-followers-21-1280.png)・[768](evidence/epic-0005-r4/AC4-followers-21-768.png)・[375](evidence/epic-0005-r4/AC4-followers-21-375.png)、フォロー中 [1280](evidence/epic-0005-r4/AC4-following-1280.png)・[768](evidence/epic-0005-r4/AC4-following-768.png)・[375](evidence/epic-0005-r4/AC4-following-375.png)、空 [1280](evidence/epic-0005-r4/AC4-empty-list-1280.png)・[768](evidence/epic-0005-r4/AC4-empty-list-768.png)・[375](evidence/epic-0005-r4/AC4-empty-list-375.png) |
| AC-5 | ログアウト中に `/` を開き、B のプロフィールの「フォローする」を押す。A が自分のプロフィールを開く | PASS。`/` も「フォローする」も `/accounts/login` へ。自分のプロフィールにフォローのボタンは 0 個、「プロフィールを編集」は 1 個 | ログアウト中 [1280](evidence/epic-0005-r4/AC5-logged-out-home-1280.png)・[768](evidence/epic-0005-r4/AC5-logged-out-home-768.png)・[375](evidence/epic-0005-r4/AC5-logged-out-home-375.png)、自分 [1280](evidence/epic-0005-r4/AC5-own-profile-1280.png)・[768](evidence/epic-0005-r4/AC5-own-profile-768.png)・[375](evidence/epic-0005-r4/AC5-own-profile-375.png) |
| AC-6 | フォロー 0 人の E でホームを開く | PASS。「フォローすると、その人の投稿がここに表示されます」が 1 件、投稿 0 件、エラーの案内 0 件 | AC6-empty-feed [1280](evidence/epic-0005-r4/AC6-empty-feed-1280.png)・[768](evidence/epic-0005-r4/AC6-empty-feed-768.png)・[375](evidence/epic-0005-r4/AC6-empty-feed-375.png) |
| AC-7 | 6 画面（ホーム、B のプロフィール、フォロワー一覧、フォロー中一覧、空のホーム、ログイン）× 3 幅に axe（WCAG 2.0/2.1/2.2 A・AA）。`scrollWidth`。コンソールと通信。Tab・Enter・Space でフォロー・解除 | PASS。axe は 18 回で違反 0 件。`scrollWidth` は全て幅と同じ（横にはみ出さない）。Tab は ナビ → 「その他」→「フォローする」に届き、Enter で「フォロー中」（`aria-pressed=true`）、Space で「フォローする」に戻る。コンソールと通信は下の表のとおり | AC7-keyboard-follow [1280](evidence/epic-0005-r4/AC7-keyboard-follow-1280.png)・[768](evidence/epic-0005-r4/AC7-keyboard-follow-768.png)・[375](evidence/epic-0005-r4/AC7-keyboard-follow-375.png)、[summary.json](evidence/epic-0005-r4/summary.json) の `AC7.axe`・`AC7.scrollWidth`・`AC7.tab` |

### `link[rel=preload][as=image]` の数

| 画面 | 数 | 期待 |
|---|---|---|
| B のプロフィール（グリッド） | 0 | 0 |
| ホーム（フィード。グリッドではない） | 1 | 対象外（先頭の画像の 1 件。記録のみ） |

## ブラウザの状態

全てのページでコンソールの error / warning、`pageerror`、`requestfailed`、状態 400 以上の応答を数えた（[summary.json](evidence/epic-0005-r4/summary.json) の `events`）。

| 画面・操作 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ、プロフィール、フォロー・解除、ホーム、フォロワー・フォロー中一覧、空のホーム、ログアウト中、ログイン | 0（`pageerror` も 0） | 状態 400 以上は 0。`GET /api/notifications/stream` の `net::ERR_ABORTED`（画面を移るたびに閉じる通知の SSE）と、移動で中断された画像（`w640.webp` 3 件、`net::ERR_ABORTED`）は製品の失敗ではない |
| AC-1・AC-2・AC-3 の失敗の経路（Server Action の POST を `abort`） | `net::ERR_FAILED` 3 件（わざと止めた通信） | POST 3 件（`net::ERR_FAILED`、わざと） |
| 存在しない利用者のプロフィール・一覧 | `404` 各 1 件（想定） | 想定の 404 が 2 件 |

想定外のエラー・警告・失敗は 0 件。

## 回帰

回帰の証拠は CI（[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）。試験した sha `f008c1e` の CI は run 47996998516、`conclusion: success`、`status: completed`。verify と各 PBI の E2E はこの試験では再実行していない（`未実行`: CI が同じ sha で実行済みのため）。

後始末: `node scripts/slot.mjs drop 1` は `rc=0`、`slot 1 のポート 3101 のプロセスを 0 個止めました`（試験用のサーバーは駆動スクリプトが自分で止めたため。記録: [slot-drop.txt](evidence/epic-0005-r4/slot-drop.txt)）。`lsof -ti tcp:3101` は何も出さなかった（`rc=1`）。

## 見つけた問題

なし（AC を満たさない問題は無い）。

注（手前のアプリ）: 全 EPIC の駆動で、前は `Google Chrome`、後は `Slack` だった。ブラウザを起動する前（ビルドの時と駆動の冒頭）に既に利用者自身の `Google Chrome` が手前にあり、その後 EPIC #5 だけの駆動と EPIC #15 のやり直し 2 回は `Slack` → `Slack` で変わらなかった。ヘッドレスの Chrome は画面を持たないので、利用者が自分でアプリを切り替えた結果と見ている（この試験が手前を奪った証拠は無い）。
