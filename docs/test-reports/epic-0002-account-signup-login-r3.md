---
type: TestReport
title: EPIC #2 アカウント（サインアップ・ログイン・ログアウト）の総合試験（3 回目）
description: ADR-0048 によるやり直し。74e4756（m4/phase3）で、画面タイトルとフッター（#29）、E2E の招待コードの種まき（#149）、OpenNext の wrapper（#154、ADR-0091）の後も EPIC #2 の 5 つの受け入れ条件を実ブラウザ（Google Chrome 158）で確かめた。全て PASS。
tags: [epic-test]
---

# EPIC #2 アカウントの総合試験（3 回目）

## 対象

- EPIC: [#2](https://github.com/ohta-rh/insta-modoki/issues/2)（子 PBI #26 サインアップ・#31 ログイン／ログアウト・#73）
- 試験した commit: `74e4756`（`epic-test/2-r3` の作業の起点 = `origin/m4/phase3`。証拠の commit は `02b06ae`）
- やり直しの理由: [ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md)。2 回目（[epic-0002-account-signup-login-r2.md](epic-0002-account-signup-login-r2.md)）の後に、全画面のタイトルとフッター（#29）、E2E の招待コードの種まき（#149）、全ての応答が通る OpenNext の wrapper（#154、[ADR-0091](../adr/0091-copy-opennext-cloudflare-node-wrapper-to-drop-late-chunks.md)）が入った。M2 の招待制のサインアップ（`INVITE_REQUIRED`、`src/features/auth/api/invite-required.ts`）もこのブランチにある。
- 招待制の扱い: 既定（`INVITE_REQUIRED` 未設定）では招待コードの欄は出ず、EPIC の AC はこの既定の挙動で判定した（M1 の範囲。EPIC の「含まない」に招待コードが書かれている）。招待制が有効なときの画面は `e2e/invite.spec.ts`（回帰の表）で確かめた。
- 日付: 2026-12-08
- スロット: 2（アプリ `http://localhost:3102`、`pnpm build` → `PORT=3102 pnpm start`、空のスロットから）
- OS: macOS（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（安定版、画面あり）
- 操作の手段: chrome-devtools の MCP は `list_pages` が 2 回とも失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。そのため [ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` で起動した使い捨てのプロファイルの Google Chrome を操作した（時間帯 Asia/Tokyo、利用者ごとに別の context）。幅は 1280（高さ 900）・768（1024）・375（812）。データは全て UI から作り、パスワードは実行時に生成してどこにも書いていない。
- 項目ごとのデータ: [summary.json](evidence/epic-0002-r3/summary.json)

## 結果

PASS。5 つの AC が全て満たされた。2 回目の後の変更（#29・#149・#154）で壊れた所は無い。AC-4 の `Secure` は 1 回目から変わらず ADR-0030 により https のときだけで、http では付かない。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | `/accounts/signup` を開く。形式の違うメールと 8 字未満のパスワードで送る。正しい入力でサインアップする。サインアップ済みで再び `/accounts/signup` を開く。別の context で、使われているユーザー名（大文字にした形）を入れて表示名へ移る。使われているメールで送る | PASS。不正な入力は「入力を確認してください」と「メールアドレスの形式を確認してください」「パスワードは 8〜72 字で入力してください」。サインアップで `/` に移りログイン済み（ナビが出る）。ログイン済みで `/accounts/signup` を開くと `/` に戻る。ユーザー名の重複は送信の前に「このユーザー名は使われています」が出て、ボタンは無効で URL は変わらない。直すと表示が消えてボタンが有効に戻る。使われているメールは「入力を確認してください」と「このメールアドレスは登録済みです」。招待コードの欄は既定では出ない | 空 [1280](evidence/epic-0002-r3/ac1-signup-empty-1280.png)・[768](evidence/epic-0002-r3/ac1-signup-empty-768.png)・[375](evidence/epic-0002-r3/ac1-signup-empty-375.png)、不正な入力 [1280](evidence/epic-0002-r3/ac1-signup-badinput-1280.png)・[768](evidence/epic-0002-r3/ac1-signup-badinput-768.png)・[375](evidence/epic-0002-r3/ac1-signup-badinput-375.png)、サインアップ後の `/` [1280](evidence/epic-0002-r3/ac1-signup-home-1280.png)・[768](evidence/epic-0002-r3/ac1-signup-home-768.png)・[375](evidence/epic-0002-r3/ac1-signup-home-375.png)、ユーザー名の重複 [1280](evidence/epic-0002-r3/ac1-duplicate-username-1280.png)・[768](evidence/epic-0002-r3/ac1-duplicate-username-768.png)・[375](evidence/epic-0002-r3/ac1-duplicate-username-375.png)、メールの重複 [1280](evidence/epic-0002-r3/ac1-duplicate-email-1280.png)・[768](evidence/epic-0002-r3/ac1-duplicate-email-768.png)・[375](evidence/epic-0002-r3/ac1-duplicate-email-375.png) |
| AC-2 | 2 つ目のタブで `/` を開いておく。1 つ目のタブで `/accounts/logout` からログアウトし、`/`・`/create` を開く。戻る 2 回、2 つ目のタブの再読み込み。間違ったパスワードを 1 回送る。同じメールとパスワードでログインする | PASS。ログアウトでセッションの Cookie が消え `/accounts/login` に移る。`/`・`/create` は `/accounts/login` に移りナビは出ない。戻る 2 回の後もログイン済みの画面は出ない。2 つ目のタブの再読み込みも `/accounts/login`。間違ったパスワードは「メールアドレスまたはパスワードが違います」。正しい組み合わせで `/` に戻りナビが出る | ログアウト確認 [1280](evidence/epic-0002-r3/ac2-logout-confirm-1280.png)・[768](evidence/epic-0002-r3/ac2-logout-confirm-768.png)・[375](evidence/epic-0002-r3/ac2-logout-confirm-375.png)、ログアウト後 [1280](evidence/epic-0002-r3/ac2-after-logout-login-1280.png)・[768](evidence/epic-0002-r3/ac2-after-logout-login-768.png)・[375](evidence/epic-0002-r3/ac2-after-logout-login-375.png)、`/` [1280](evidence/epic-0002-r3/ac2-logged-out-home-1280.png)・[768](evidence/epic-0002-r3/ac2-logged-out-home-768.png)・[375](evidence/epic-0002-r3/ac2-logged-out-home-375.png)、`/create` [1280](evidence/epic-0002-r3/ac2-logged-out-create-1280.png)・[768](evidence/epic-0002-r3/ac2-logged-out-create-768.png)・[375](evidence/epic-0002-r3/ac2-logged-out-create-375.png)、2 つ目のタブ [1280](evidence/epic-0002-r3/ac2-tab2-after-logout-1280.png)・[768](evidence/epic-0002-r3/ac2-tab2-after-logout-768.png)・[375](evidence/epic-0002-r3/ac2-tab2-after-logout-375.png)、誤りのパスワード [1280](evidence/epic-0002-r3/ac2-login-wrong-1280.png)・[768](evidence/epic-0002-r3/ac2-login-wrong-768.png)・[375](evidence/epic-0002-r3/ac2-login-wrong-375.png)、再ログイン後 [1280](evidence/epic-0002-r3/ac2-relogin-home-1280.png)・[768](evidence/epic-0002-r3/ac2-relogin-home-768.png)・[375](evidence/epic-0002-r3/ac2-relogin-home-375.png) |
| AC-3 | 分の境目の直後（UTC の秒が 0〜1）から、専用の `cf-connecting-ip` で、登録済みのメールに間違ったパスワードを 6 回送る。同じ手順で未登録のメールも | PASS。登録済み（00:10:00.037〜00:10:01.954 UTC）も未登録（00:11:00.025〜00:11:01.904 UTC）も、1〜5 回目は「メールアドレスまたはパスワードが違います」、6 回目は「操作が多すぎます。しばらくしてからもう一度お試しください」。2 つの場合で文言は同じ。窓の跨ぎは無い | 登録済み 5 回目 [1280](evidence/epic-0002-r3/ac3-registered-attempt5-1280.png)・[768](evidence/epic-0002-r3/ac3-registered-attempt5-768.png)・[375](evidence/epic-0002-r3/ac3-registered-attempt5-375.png)、6 回目 [1280](evidence/epic-0002-r3/ac3-registered-attempt6-1280.png)・[768](evidence/epic-0002-r3/ac3-registered-attempt6-768.png)・[375](evidence/epic-0002-r3/ac3-registered-attempt6-375.png)、未登録 5 回目 [1280](evidence/epic-0002-r3/ac3-unregistered-attempt5-1280.png)・[768](evidence/epic-0002-r3/ac3-unregistered-attempt5-768.png)・[375](evidence/epic-0002-r3/ac3-unregistered-attempt5-375.png)、6 回目 [1280](evidence/epic-0002-r3/ac3-unregistered-attempt6-1280.png)・[768](evidence/epic-0002-r3/ac3-unregistered-attempt6-768.png)・[375](evidence/epic-0002-r3/ac3-unregistered-attempt6-375.png) |
| AC-4 | ログイン後に `context.cookies()` で属性を読む（値は記録しない）。`document.cookie` からの見え方も確かめる | PASS（本文の追記どおり）。`better-auth.session_token`、`HttpOnly: true`、`SameSite: Lax`、`Path: /`、30 日。`Secure: false` で `__Secure-` の接頭辞なし（http のため。ADR-0030）。`document.cookie` からは見えない。https での付与は `sign-up.int.test.ts`・`session-cookie.test.ts`・`log-out.int.test.ts` が確かめる（verify の中） | [Cookie の属性の表 1280](evidence/epic-0002-r3/ac4-cookie-attrs-1280.png) |
| AC-5 | サインアップ・ログアウト確認・ログインの 3 画面を、375px と 1280px で、Tab・文字入力・Enter だけで操作した | PASS。3 画面とも両方の幅で最後まで操作できた（サインアップ → `/`、ログアウト確認 → `/accounts/login`、ログイン → `/`）。横のスクロールは無い。コンソールのエラー・警告は 0。失敗した通信は、画面を離れて中断された通知の SSE（`/api/notifications/stream`、`net::ERR_ABORTED`）だけ | サインアップ [1280](evidence/epic-0002-r3/ac5-signup-keyboard-1280.png)・[375](evidence/epic-0002-r3/ac5-signup-keyboard-375.png)、ログアウト確認 [1280](evidence/epic-0002-r3/ac5-logout-keyboard-1280.png)・[375](evidence/epic-0002-r3/ac5-logout-keyboard-375.png)、ログイン [1280](evidence/epic-0002-r3/ac5-login-keyboard-1280.png)・[375](evidence/epic-0002-r3/ac5-login-keyboard-375.png) |

### 後の変更で入った動き（#29）

サインアップ「サインアップ | Mado」、ログアウト確認「ログアウト | Mado」、ログイン「ログイン | Mado」、ホーム「Mado」。3 画面と `/` のどれもフッターに「学習目的の非公式プロジェクトです。Meta 社とは関係ありません。」が出て、1280px で横のスクロールは無い（[summary.json](evidence/epic-0002-r3/summary.json) の `titles`。ログインのタイトルは本走行ではページが読み込まれる前に読んで空だったため、別の走行で `ログイン | Mado` を確かめた）。固定の判定は `e2e/footer.spec.ts` が持つ。

### AC-5 の Tab の順（[summary.json](evidence/epic-0002-r3/summary.json) の `keyboard`）

サインアップはどちらの幅も 戻るリンク → メールアドレス → ユーザー名 → 表示名 → パスワード → サインアップ。ログインは メールアドレス → パスワード → ログイン → 新しいアカウントを作成 → 本文へ移動。ログアウト確認は 1280px で左のナビ → その他、375px で メッセージ → その他 → ログアウト → 下のナビ（ログアウトのボタンに届く。Enter で `/accounts/login` に移った）。

## ブラウザの状態

全ての画面と手順を通して、コンソールのエラー・警告・`pageerror`・`requestfailed`・状態 400 以上の応答を数えた。コンソールのエラー・警告・`pageerror`・400 以上の応答は 0。`requestfailed` は 8 件で、全て `/api/notifications/stream` の `net::ERR_ABORTED`（ログイン済みの画面から別の画面へ移るときに中断された SSE。製品の失敗ではなく、除外の対象）。

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ（空・不正な入力・成功・重複したユーザー名・重複したメール） | 0 | 0（ログイン済みで開いた 1 回は SSE の中断のみ） |
| `/`（サインアップ直後・再ログイン後） | 0 | 0 |
| ログアウト確認 | 0 | SSE の中断のみ |
| ログイン（ログアウト後・誤りのパスワード・6 回の試行・`/`・`/create` からの移動・戻る） | 0 | `/create` へ移る際の SSE の中断のみ |
| キーボードだけの 3 画面（375・1280px） | 0 | SSE の中断のみ |

補足: 1 回目の走行では登録済みのメールの AC-3（5 回目までの文言の待ち）が一度だけ 30 秒で時間切れになった。応答を待ってから文言を確かめる形に直して再走行したところ通り、その後の 2 回の走行でも再現しなかった。原因は試験の台本の待ち方（前の文言が残っている）と見ており、製品の不具合の証拠は得ていない。

## 回帰

| 確認 | 終了コード・結果行 |
|---|---|
| `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/signup.spec.ts e2e/login-logout.spec.ts e2e/invite.spec.ts e2e/footer.spec.ts --project=chromium` | `rc=0`、`19 passed (23.9s)`（[e2e.txt](evidence/epic-0002-r3/e2e.txt)） |
| `PORT=3102 node scripts/verify.mjs`（スロット 2） | `PORT=3102 node scripts/verify.mjs`（スロット 2）1 回目 | `rc=1`、`verify: FAIL integration`（`Tests  3 failed | 616 passed | 4 skipped (623)`。全て `Test timed out in 5000ms.`）。[verify-run1.txt](evidence/epic-0002-r3/verify-run1.txt) |
| 同 2 回目 | `rc=1`、`verify: FAIL integration`（`Tests  2 failed | 617 passed | 4 skipped (623)`。失敗した 2 件は 1 回目と別の件で、うち 1 件は `Test timed out in 5000ms.`）。[verify-run2.txt](evidence/epic-0002-r3/verify-run2.txt) |
| 失敗した 5 ファイルだけを再実行 `node scripts/heavy.mjs pnpm exec vitest run <5 ファイル>` | `rc=0`、`Test Files  5 passed (5)`、`Tests  25 passed (25)`。[integration-rerun.txt](evidence/epic-0002-r3/integration-rerun.txt) |

verify は integration の段で 2 回とも落ちた。落ちた試験は毎回違い（admin-delete-user・visibility-m1・list-explore-posts、次に notification-cleanup・visibility-m3-m4）、どれも 5 秒の上限の時間切れで、実行時の機械の負荷平均は約 27（他の worktree の作業が重なっていた）。単独で再実行すると全て通る。EPIC #2 の画面・コードとは関係の無い試験で、判定は上の総合試験（実ブラウザ）による。verify の全体が 0 で通ったとは主張しない（`docs`・`build`・`e2e` の段は integration より後で、未実行）。

## 見つけた問題

なし（製品の不具合）。回帰の verify が、機械の負荷による 5 秒の時間切れで integration の段を通らなかった（上の回帰）。負荷が下がった後に Director が verify を再実行する。
