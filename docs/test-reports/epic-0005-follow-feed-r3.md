---
type: TestReport
title: EPIC #5 フィードとフォローの総合試験（3 回目）
description: #29・#64/#105・#66 の後の 822eecf（m4/phase3）で、EPIC #5 の 7 つの受け入れ条件を公開アカウントについて実ブラウザ（Google Chrome 158）でやり直した（ADR-0048）。非公開アカウントとブロックがこれらの画面に与える変化も記録した。全て満たし、結果は PASS。
tags: [epic-test]
---

# EPIC #5 フィードとフォローの総合試験（3 回目）

## 対象

- EPIC: [#5](https://github.com/ohta-rh/insta-modoki/issues/5)（子 PBI #42 フォロー・#44 ホームフィード）。1 回目: [epic-0005-follow-feed.md](epic-0005-follow-feed.md)、2 回目: [epic-0005-follow-feed-r2.md](epic-0005-follow-feed-r2.md)（どちらも PASS）
- 試験した commit: `822eecf`（統合ブランチ `m4/phase3`、worktree のブランチ `epic-test/5-r3`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)）
- やり直す理由: [ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md)。2 回目の後に #29（全画面の見出し・フッター）、#64/#105（ブロックでフィード・フォロー一覧から消える）、#66（非公開アカウント。フォローは「リクエスト」になり、フィードは承認された人にだけ非公開の投稿を出す）が入った。
- 日付: 2026-12-08
- スロット: 2（`http://localhost:3102`、`pnpm build` → `PORT=3102 pnpm start --var APP_ENV:local`、空のスロットから。E2E_HARNESS なし）
- OS: macOS 26.2
- ブラウザ: Google Chrome 158.0.8127.108（安定版、画面あり。`browser.version()`）
- 操作の手段: chrome-devtools の MCP は `list_pages` が「The browser is already running for …/chrome-devtools-mcp/chrome-profile」で失敗した。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり Playwright の `channel: 'chrome'`・`headless: false`（使い捨てのプロファイル）で、利用者ごとに別のブラウザコンテキストを使った。幅は 1280（高さ 900）・768（1024）・375（812）。
- データ: 全て UI で作った（サインアップ、写真の投稿、フォロー、非公開の切り替え、承認、ブロック）。B（投稿 13 件）、C（2 件）、K（1 件、非公開）、A、E（何も無し）と、B をフォローするだけの 19 人。パスワードは実行時に生成し、記録していない。
- 項目ごとの数値・axe・ブラウザの状態・各画面の title とフッター: [summary.json](evidence/epic-0005-r3/summary.json)

## 結果

PASS。公開アカウントについて AC-1〜AC-7 を全て、書かれたとおりに満たした。非公開アカウントとブロックの変更は、EPIC の AC を変えず、意図どおり動いた（下の「後の変更の影響」）。コンソールのエラー・警告と失敗した通信は、わざと起こした失敗・想定の 404・中断した SSE を除いて 0。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | A が B（投稿 13 件）のプロフィールで「フォローする」を押し、再読み込み、ホームを開く。失敗: C のフォローの Server Action を `abort`、存在しない利用者 | PASS。「フォロー中」（`aria-pressed=true`）、フォロワー数 0 → 1、再読み込みしても同じ。ホームの先頭は B の最新 `b-13`（12 件）。通信を落とすと「エラーが発生しました。しばらくしてからもう一度お試しください」が出て「フォローする」のまま。存在しない利用者は HTTP 404 | 前 [1280](evidence/epic-0005-r3/AC1-before-1280.png)・[768](evidence/epic-0005-r3/AC1-before-768.png)・[375](evidence/epic-0005-r3/AC1-before-375.png)、後 [1280](evidence/epic-0005-r3/AC1-followed-1280.png)・[768](evidence/epic-0005-r3/AC1-followed-768.png)・[375](evidence/epic-0005-r3/AC1-followed-375.png)、ホーム [1280](evidence/epic-0005-r3/AC1-home-1280.png)・[768](evidence/epic-0005-r3/AC1-home-768.png)・[375](evidence/epic-0005-r3/AC1-home-375.png)、失敗 [abort 1280](evidence/epic-0005-r3/AC1-fail-abort-1280.png)・[768](evidence/epic-0005-r3/AC1-fail-abort-768.png)・[375](evidence/epic-0005-r3/AC1-fail-abort-375.png)、[404 1280](evidence/epic-0005-r3/AC1-fail-404-1280.png)・[768](evidence/epic-0005-r3/AC1-fail-404-768.png)・[375](evidence/epic-0005-r3/AC1-fail-404-375.png) |
| AC-2 | A がホームをスクロール。失敗: 次ページの Server Action を `abort` して「もう一度読み込む」 | PASS。最初 12 件、次で 13 件になり「ここまでです」。重複 0、順序は `b-13`〜`b-01` の新着順。次ページの通信が失敗すると「通信に失敗しました」が出て 12 件は残り、「もう一度読み込む」で続きが出る | 12 件 [1280](evidence/epic-0005-r3/AC2-first-12-1280.png)・[768](evidence/epic-0005-r3/AC2-first-12-768.png)・[375](evidence/epic-0005-r3/AC2-first-12-375.png)、失敗 [1280](evidence/epic-0005-r3/AC2-fail-next-page-1280.png)・[768](evidence/epic-0005-r3/AC2-fail-next-page-768.png)・[375](evidence/epic-0005-r3/AC2-fail-next-page-375.png)、最後 [1280](evidence/epic-0005-r3/AC2-end-1280.png)・[768](evidence/epic-0005-r3/AC2-end-768.png)・[375](evidence/epic-0005-r3/AC2-end-375.png) |
| AC-3 | A が B の「フォロー中」を押して解除し、再読み込み、ホームを開き直す。失敗: 解除の Server Action を `abort` | PASS。「フォローする」・1 → 0、再読み込みしても同じ。ホームに B の投稿 0 件（フィードは空）。解除の通信が失敗すると案内が出て「フォロー中」のまま | 解除後 [1280](evidence/epic-0005-r3/AC3-unfollowed-1280.png)・[768](evidence/epic-0005-r3/AC3-unfollowed-768.png)・[375](evidence/epic-0005-r3/AC3-unfollowed-375.png)、ホーム [1280](evidence/epic-0005-r3/AC3-home-1280.png)・[768](evidence/epic-0005-r3/AC3-home-768.png)・[375](evidence/epic-0005-r3/AC3-home-375.png)、失敗 [1280](evidence/epic-0005-r3/AC3-fail-abort-1280.png)・[768](evidence/epic-0005-r3/AC3-fail-abort-768.png)・[375](evidence/epic-0005-r3/AC3-fail-abort-375.png) |
| AC-4 | B のフォロワーを 21 人（A、C、19 人）にし、ヘッダーの「21 フォロワー」を開いてスクロール。A の「フォロー中」一覧。空の一覧、存在しない利用者の一覧 | PASS。一覧は 20 件 → 21 件、A が一覧にあり重複 0。A のフォロー中一覧に B。空の一覧は「まだフォロワーはいません」、存在しない利用者の一覧は HTTP 404 | ヘッダー [1280](evidence/epic-0005-r3/AC4-profile-header-1280.png)・[768](evidence/epic-0005-r3/AC4-profile-header-768.png)・[375](evidence/epic-0005-r3/AC4-profile-header-375.png)、20 件 [1280](evidence/epic-0005-r3/AC4-followers-20-1280.png)・[768](evidence/epic-0005-r3/AC4-followers-20-768.png)・[375](evidence/epic-0005-r3/AC4-followers-20-375.png)、21 件 [1280](evidence/epic-0005-r3/AC4-followers-21-1280.png)・[768](evidence/epic-0005-r3/AC4-followers-21-768.png)・[375](evidence/epic-0005-r3/AC4-followers-21-375.png)、フォロー中 [1280](evidence/epic-0005-r3/AC4-following-1280.png)・[768](evidence/epic-0005-r3/AC4-following-768.png)・[375](evidence/epic-0005-r3/AC4-following-375.png)、空 [1280](evidence/epic-0005-r3/AC4-empty-list-1280.png)・[768](evidence/epic-0005-r3/AC4-empty-list-768.png)・[375](evidence/epic-0005-r3/AC4-empty-list-375.png) |
| AC-5 | ログアウト中に `/` を開き、B のプロフィールの「フォローする」を押す。A が自分のプロフィールを開く | PASS。`/` も「フォローする」（`/accounts/login` へのリンク）も `/accounts/login` へ。自分のプロフィールにフォローボタン 0 個、「プロフィールを編集」1 個 | [ログイン 1280](evidence/epic-0005-r3/AC5-logged-out-home-1280.png)・[768](evidence/epic-0005-r3/AC5-logged-out-home-768.png)・[375](evidence/epic-0005-r3/AC5-logged-out-home-375.png)、自分 [1280](evidence/epic-0005-r3/AC5-own-profile-1280.png)・[768](evidence/epic-0005-r3/AC5-own-profile-768.png)・[375](evidence/epic-0005-r3/AC5-own-profile-375.png) |
| AC-6 | フォロー 0 人の E でホームを開く | PASS。「フォローすると、その人の投稿がここに表示されます」が 1 件、投稿 0 件、エラーの案内 0 件 | [1280](evidence/epic-0005-r3/AC6-empty-feed-1280.png)・[768](evidence/epic-0005-r3/AC6-empty-feed-768.png)・[375](evidence/epic-0005-r3/AC6-empty-feed-375.png) |
| AC-7 | 3 幅で全画面に axe（WCAG 2.2 AA、全ての重大度）。コンソールと通信。Tab・Enter・Space でフォロー・解除 | PASS。axe は 7 画面 × 3 幅 = 21 回で違反 0 件。Tab はナビを通って「その他」→「フォローする」に届き、Enter で「フォロー中」（`aria-pressed=true`）、Space で「フォローする」に戻る。コンソールと通信は下の表のとおり | [1280](evidence/epic-0005-r3/AC7-keyboard-follow-1280.png)・[768](evidence/epic-0005-r3/AC7-keyboard-follow-768.png)・[375](evidence/epic-0005-r3/AC7-keyboard-follow-375.png) |

### 後の変更の影響（AC の判定とは別の記録）

- #29（見出しとフッター）: 試験した画面（プロフィール、ホーム、フォロワー・フォロー中一覧、ログイン、404）の全てに非公式である旨のフッターがあり、`document.title` は一覧が「@<利用者> のフォロワー | Mado」、プロフィールが「<表示名>（@<利用者>） | Mado」、ログインが「ログイン | Mado」。ホームと 404 は「Mado」。横スクロールは 1280px で 0（`scrollWidth` は [summary.json](evidence/epic-0005-r3/summary.json) の `titles`）。AC への影響なし。
- #66（非公開アカウント、K）: 非公開の K のプロフィールのボタンは「フォローをリクエスト」。押すと「リクエスト済み」になり、フォロワー数は 0 のまま。承認前に K の投稿（`k-01`）はフィードに出ない。K が `/accounts/requests` で承認すると、A のホームの先頭に `k-01` が出る。EPIC の AC は公開アカウントについて書かれており、AC-1 の「フォローする」→「フォロー中」は公開アカウントの挙動のまま。非公開は意図どおり別の流れ（EPIC の「含まない」にあった M4 の作業）。証拠: [前 1280](evidence/epic-0005-r3/X-private-before-1280.png)・[768](evidence/epic-0005-r3/X-private-before-768.png)・[375](evidence/epic-0005-r3/X-private-before-375.png)、[リクエスト済み 1280](evidence/epic-0005-r3/X-private-requested-1280.png)・[768](evidence/epic-0005-r3/X-private-requested-768.png)・[375](evidence/epic-0005-r3/X-private-requested-375.png)、[承認後のホーム 1280](evidence/epic-0005-r3/X-private-approved-home-1280.png)・[768](evidence/epic-0005-r3/X-private-approved-home-768.png)・[375](evidence/epic-0005-r3/X-private-approved-home-375.png)。
- #64/#105（ブロック）: A が B・C をフォロー中に C をブロックすると、A のホームから C の投稿が消え（2 件 → 0 件）、A のフォロー中一覧に C は出ず、B のフォロワー一覧（A から見て）に C は出ない（スクロールしても 20 件）。C から A のプロフィールは「ページが見つかりません」。証拠: [ブロック後 1280](evidence/epic-0005-r3/X-block-after-block-1280.png)・[768](evidence/epic-0005-r3/X-block-after-block-768.png)・[375](evidence/epic-0005-r3/X-block-after-block-375.png)、[ホーム 1280](evidence/epic-0005-r3/X-block-home-1280.png)・[768](evidence/epic-0005-r3/X-block-home-768.png)・[375](evidence/epic-0005-r3/X-block-home-375.png)、[B のフォロワー 1280](evidence/epic-0005-r3/X-block-b-followers-1280.png)・[768](evidence/epic-0005-r3/X-block-b-followers-768.png)・[375](evidence/epic-0005-r3/X-block-b-followers-375.png)、[A のフォロー中 1280](evidence/epic-0005-r3/X-block-a-following-1280.png)・[768](evidence/epic-0005-r3/X-block-a-following-768.png)・[375](evidence/epic-0005-r3/X-block-a-following-375.png)、[C から見た A 1280](evidence/epic-0005-r3/X-block-c-view-of-a-1280.png)・[768](evidence/epic-0005-r3/X-block-c-view-of-a-768.png)・[375](evidence/epic-0005-r3/X-block-c-view-of-a-375.png)。
- 気づき（AC の判定に影響しない）: ブロック後、B のプロフィールのフォロワー数は「21 フォロワー」のままだが、A から見える一覧は 20 人（C が外れる）。数と一覧が食い違う。数をブロックで引くかどうかは #64/#105 の範囲を確かめて決める事柄で、本試験では修正せず記録するだけにした。

### キーボードで届くか

Tab の順（[summary.json](evidence/epic-0005-r3/summary.json) の `results.AC7.tab`、1280px のプロフィール）: 本文へ移動 → ホーム → 検索 → 発見 → リール → メッセージ → 投稿 → 通知 → プロフィール → 「その他」→「フォローする」。新しい操作の部品に Tab で届く。

## ブラウザの状態

全てのページでコンソールのエラー・警告・`pageerror`・`requestfailed`・状態 400 以上の応答を数えた（[summary.json](evidence/epic-0005-r3/summary.json) の `health`）。

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ、プロフィール、フォロー・解除、ホーム（12・13 件）、フォロワー・フォロー中一覧、空のホーム、ログアウト中、非公開のリクエストと承認、ブロック | 0 | 0（`/api/notifications/stream` の `net::ERR_ABORTED` は、画面を移るたびに通知の SSE を閉じた記録で、製品の不具合ではない） |
| AC-1・AC-3・AC-2 の失敗の経路（Server Action の POST を `abort`） | `net::ERR_FAILED` 3 件（わざと止めた通信） | POST 3 件（`abort`） |
| 存在しない利用者のプロフィール・一覧、ブロックした相手から見た A のプロフィール | `404` 各 1 件（想定） | 想定の 404 |

## 回帰

| 確認 | 終了コード・結果 |
|---|---|
| `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/follow.spec.ts e2e/feed.spec.ts e2e/private-account.spec.ts e2e/block.spec.ts e2e/block-everywhere.spec.ts e2e/footer.spec.ts --project=chromium`（記録: [e2e-regression.txt](evidence/epic-0005-r3/e2e-regression.txt)） | `rc=0`、`33 passed (18.8s)` |
| `PORT=3102 node scripts/verify.mjs`（記録: [verify.txt](evidence/epic-0005-r3/verify.txt)）。unit 900、integration 616（4 skip）、integration-seed 14、build、e2e 466 が全て OK。`follow.int.test.ts` の既知の flake（#146）は出なかった | `rc=0`、`verify: OK 822eecf` |
| `node scripts/slot.mjs drop 2`（試験の途中と最後。記録: [slot-drop-1.txt](evidence/epic-0005-r3/slot-drop-1.txt)、[slot-drop-2.txt](evidence/epic-0005-r3/slot-drop-2.txt)） | `rc=0`、`slot 2 のポート 3102 のプロセスを 5 個止めました`（1 回目）、`0 個`（最後）。`lsof -ti tcp:3102` は何も出さない |

## 見つけた問題

なし（AC を満たさない問題は無い）。気づき 1 件: ブロック後にフォロワー数（21）と見える一覧（20 人）が食い違う（上記）。
