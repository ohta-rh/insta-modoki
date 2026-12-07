---
type: TestReport
title: EPIC #3 プロフィールの総合試験（4 回目、PASS）
description: ADR-0048 によるやり直し。画面タイトルとフッター（#29）、ブロック（#64・#105）、非公開アカウント（#66）の後の 0b95e2a で、EPIC #3 の 5 つの受け入れ条件を公開アカウントで実ブラウザ（Google Chrome 158）で確かめ、非公開アカウントでプロフィールの画面がどう変わるかを記録した。AC-1 のグリッドの寸法だけが AC の文言（正方形・2px）と違う（#93 で 3:4・1px に決めた設計変更）。
tags: [epic-test]
---

# EPIC #3 プロフィールの総合試験（4 回目）

## 対象

- EPIC: [#3](https://github.com/ohta-rh/insta-modoki/issues/3)。[1 回目](epic-0003-profile.md)・[2 回目](epic-0003-profile-r2.md)・[3 回目](epic-0003-profile-r3.md)は PASS。
- やり直しの理由: [ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md)。3 回目の後に、#29（全画面のタイトルとフッター）、#64・#105（ブロック）、#66（非公開アカウント: `ProfileHeader` の数のリンク、フォローリクエストのボタン、`/accounts/edit` の「非公開アカウント」スイッチ、`/accounts/requests`）が入った。
- 試験した commit: `0b95e2a49abfbad63ad03dedfc1e09ed1880b3f9`（ブランチ `epic-test/3-r4`、統合ブランチ `m4/phase3`）
- 日付: 2026-12-08
- スロット: 2（アプリ `http://localhost:3102`、`pnpm build` → `PORT=3102 pnpm start`）
- OS: macOS 26.2
- ブラウザ: Google Chrome 158.0.8127.108（安定版、画面あり）
- 操作の手段: chrome-devtools の MCP は `list_pages` が 2 回とも失敗した（別のセッションがプロファイルを握っている）。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` で起動した使い捨てのプロファイルの Google Chrome を操作した。利用者 A・B と未ログインは別の context。幅は `setViewportSize` で 1280（高さ 900）・768（1024）・375（812）。
- データ: リセットした空のスロットに、利用者 A と B のサインアップ、プロフィール・投稿（A の 3 件）の保存を全て UI から行った。パスワードは実行時に生成し、どこにも書いていない。
- 項目ごとのデータ: [summary.json](evidence/epic-0003-r4/summary.json)

## 結果

PASS。AC-1〜5 は公開アカウントで実ブラウザで満たした。AC-1 のグリッドの寸法だけは AC の文言（「正方形・間隔 2px」）と実測（3:4・1px）が違うが、これは 3 回目の後の #93（EPIC #87 の見た目の改修、commit `6ed7406`）が決めた設計で、EPIC #87 の 4 回目が PASS にしたもの。製品の不具合ではなく EPIC #3 の AC の文言が古い（「見つけた問題」参照）。コンソールのエラー・警告は意図した 404 を除き 0、失敗した通信は中断した SSE を除き 0。補助の回帰では、`verify` が #66 の E2E（`private-account.spec.ts:118`）の不安定さで `rc=1`（「回帰」参照）。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | B で、UI から作った A（投稿 3 件、自己紹介あり）の `/<username>` を開く。次に存在しない名前を開く | PASS（寸法は注記）。ヘッダーにアイコン（頭文字）・`@ユーザー名`・「撮影者 A」・自己紹介（改行を保つ）・「3 投稿」「0 フォロワー」「0 フォロー中」。フォロワー・フォロー中は `/<username>/followers`・`/following` へのリンク（公開アカウントなので r3 と同じ）。グリッドは 3 列、並びは新しい順（写真 3 → 2 → 1）で作成順の逆と一致、`alt` は「写真 N」。**タイルは 3:4 で、1280px が 311.0×414.7、768px が 231.3×308.4、375px が 124.3×165.8、間隔は 1px**（AC の文言は「正方形・2px」。#93 の設計変更）。横スクロールは無い（`scrollWidth` は幅と同じ）。存在しない名前は状態 404 で「ページが見つかりません」（失敗の経路） | [他人 1280](evidence/epic-0003-r4/ac1-other-profile-1280.png)・[768](evidence/epic-0003-r4/ac1-other-profile-768.png)・[375](evidence/epic-0003-r4/ac1-other-profile-375.png)、[404 1280](evidence/epic-0003-r4/ac1-404-1280.png)・[768](evidence/epic-0003-r4/ac1-404-768.png)・[375](evidence/epic-0003-r4/ac1-404-375.png) |
| AC-2 | B で `/accounts/edit` を開き、表示名を空にして（失敗の経路）、次に表示名「新しい名前 B 😀」・自己紹介 2 行・アイコン（800×600 の JPEG）を入れて保存。A の別の context で `/<B>` を開き、再読み込みだけ行う | PASS。空の表示名は「表示名は 1〜30 字で入力してください」が出て保存ボタンが無効。保存すると B の `/<username>` へ移り、新しい表示名・自己紹介（2 行）・アイコン（Garage の画像、`naturalWidth` 320）が出る。A の context でも同じ値とアイコンが出て、ヘッダーに編集のリンクは無い | [空の表示名 1280](evidence/epic-0003-r4/ac2-fail-empty-name-1280.png)・[768](evidence/epic-0003-r4/ac2-fail-empty-name-768.png)・[375](evidence/epic-0003-r4/ac2-fail-empty-name-375.png)、[入力後 1280](evidence/epic-0003-r4/ac2-edit-filled-1280.png)・[768](evidence/epic-0003-r4/ac2-edit-filled-768.png)・[375](evidence/epic-0003-r4/ac2-edit-filled-375.png)、[保存後 1280](evidence/epic-0003-r4/ac2-own-after-1280.png)・[768](evidence/epic-0003-r4/ac2-own-after-768.png)・[375](evidence/epic-0003-r4/ac2-own-after-375.png)、[別の context 1280](evidence/epic-0003-r4/ac2-other-view-1280.png)・[768](evidence/epic-0003-r4/ac2-other-view-768.png)・[375](evidence/epic-0003-r4/ac2-other-view-375.png) |
| AC-3 | 自己紹介に 151 字を入れる。開き直す。次に 150 字を入れて保存 | PASS。151 字は「自己紹介は 150 字までです」が出て保存ボタンが無効。プロフィールを開き直しても保存されていない。150 字は警告が出ず保存でき、プロフィールに 150 字が出る | [151 字 1280](evidence/epic-0003-r4/ac3-151-refused-1280.png)・[768](evidence/epic-0003-r4/ac3-151-refused-768.png)・[375](evidence/epic-0003-r4/ac3-151-refused-375.png)、[150 字 1280](evidence/epic-0003-r4/ac3-150-saved-1280.png)・[768](evidence/epic-0003-r4/ac3-150-saved-768.png)・[375](evidence/epic-0003-r4/ac3-150-saved-375.png) |
| AC-4 | B で A のプロフィールを開く。未ログインでも開く。未ログインで `/accounts/edit` を開く。B 自身のプロフィールを開く | PASS。A のプロフィールのヘッダーに「プロフィールを編集」は無い（B からも未ログインからも 0 件）。未ログインの `/accounts/edit` は `/accounts/login` に移る。B 自身のヘッダーには 1 件ある。**r3 との違い**: ログイン済みでは「その他」のメニュー（`src/shared/ui/nav-items.ts:90`）に「プロフィールを編集」が常にあるので、ページ全体で数えると他人のプロフィールでも 1 件ある。ヘッダー（`main header`）に限れば 0 件 | [他人 1280](evidence/epic-0003-r4/ac4-others-profile-1280.png)・[768](evidence/epic-0003-r4/ac4-others-profile-768.png)・[375](evidence/epic-0003-r4/ac4-others-profile-375.png)、[未ログインの編集 1280](evidence/epic-0003-r4/ac4-anon-edit-to-login-1280.png)・[768](evidence/epic-0003-r4/ac4-anon-edit-to-login-768.png)・[375](evidence/epic-0003-r4/ac4-anon-edit-to-login-375.png) |
| AC-5 | 375px と 1280px で、プロフィールと編集の画面を Tab だけで操作。画像の `alt`、コンソール、通信を調べる | PASS。プロフィールは両幅とも全てのリンク・ボタン（フォローする・メッセージ・その他のオプション・フォロワー・フォロー中・写真 3 → 2 → 1）に Tab が届く。編集は（アイコンの選択 →）表示名 → 自己紹介 → 保存に届く（両幅）。横スクロールは無い。グリッドの写真は全て空でない `alt`（「写真 N」）。ヘッダーのアイコンは `alt=""`（飾り。[1 回目の Director の判定](epic-0003-profile.md)と同じ）。コンソールと通信は下表 | [プロフィール 1280](evidence/epic-0003-r4/ac5-profile-keyboard-1280.png)・[375](evidence/epic-0003-r4/ac5-profile-keyboard-375.png)、[編集 1280](evidence/epic-0003-r4/ac5-edit-keyboard-1280.png)・[375](evidence/epic-0003-r4/ac5-edit-keyboard-375.png) |

### 追加した確認

- **画面タイトルとフッター（#29）**: 他人のプロフィールは `撮影者 A（@<username>） | Mado`、自分のプロフィールは `新しい名前 B 😀（@<username>） | Mado`、編集は `プロフィールを編集 | Mado`、未ログインの編集から移ったログインは `ログイン | Mado`、`/accounts/requests` は `フォローリクエスト | Mado`、404 は `Mado`。どの画面にも「学習目的の非公式プロジェクトです。Meta 社とは関係ありません。」のフッターがある（[summary.json](evidence/epic-0003-r4/summary.json) の `titles`）。

### 非公開アカウント（#66）がプロフィールの画面で変えたこと（公開アカウントの AC は変わらない）

B が `/accounts/edit` の「非公開アカウント」スイッチを入れ、フォローしていない A が `/<B>` を開いた。

| 見る人・画面 | 変化 | エビデンス |
|---|---|---|
| B の編集 | 「非公開アカウント」のスイッチ（`role="switch"`、初めは `aria-checked=false`）を押すと `true` になり、「非公開にしました」が出る。もう一度押すと公開に戻る | [切る 1280](evidence/epic-0003-r4/priv-edit-switch-off-1280.png)・[768](evidence/epic-0003-r4/priv-edit-switch-off-768.png)・[375](evidence/epic-0003-r4/priv-edit-switch-off-375.png)、[入れた 1280](evidence/epic-0003-r4/priv-edit-switch-on-1280.png)・[768](evidence/epic-0003-r4/priv-edit-switch-on-768.png)・[375](evidence/epic-0003-r4/priv-edit-switch-on-375.png) |
| フォローしていない A が B を見る | ヘッダーの数「0 投稿・0 フォロワー・0 フォロー中」はリンクなし（公開では 2 つがリンク）。グリッドの代わりに鍵のアイコンと「このアカウントは非公開です。写真を見るにはフォローをリクエストしてください」。ボタンは「フォローをリクエスト」と「メッセージ」 | [1280](evidence/epic-0003-r4/priv-viewer-nonfollower-1280.png)・[768](evidence/epic-0003-r4/priv-viewer-nonfollower-768.png)・[375](evidence/epic-0003-r4/priv-viewer-nonfollower-375.png) |
| A が押した後 | ボタンが「リクエスト済み」になる | [1280](evidence/epic-0003-r4/priv-viewer-requested-1280.png)・[768](evidence/epic-0003-r4/priv-viewer-requested-768.png)・[375](evidence/epic-0003-r4/priv-viewer-requested-375.png) |
| B が自分のプロフィールを見る | 自分の数はリンクのまま（2 つ）。自己紹介の下に「フォローリクエスト 1 件」（`/accounts/requests`） | [1280](evidence/epic-0003-r4/priv-owner-profile-1280.png)・[768](evidence/epic-0003-r4/priv-owner-profile-768.png)・[375](evidence/epic-0003-r4/priv-owner-profile-375.png) |
| B の `/accounts/requests` | A の行に「承認」「削除」 | [1280](evidence/epic-0003-r4/priv-requests-1280.png)・[768](evidence/epic-0003-r4/priv-requests-768.png)・[375](evidence/epic-0003-r4/priv-requests-375.png) |

公開に戻すと、スイッチは `false` になった。公開アカウントの AC-1〜5 の結果は、この変更で変わっていない（A は公開のまま、数はリンク、フォローのボタンは「フォローする」）。
なお私の試験の列で、公開に戻した後の A のリクエストの扱い（自動承認）は目視していない。それは EPIC「フォロー」側（#66）の範囲。

## ブラウザの状態

全ての画面と手順を通して、コンソールのエラー・警告・`pageerror`・失敗した要求・状態 400 以上の応答を数えた（[summary.json](evidence/epic-0003-r4/summary.json) の `events`）。通知の SSE（`/api/notifications/stream`）がページ遷移で中断されるのは `ERR_ABORTED`（意図した中断）として除いた。

| 画面 | コンソールのエラー・警告 | 失敗した要求・状態 400 以上 |
|---|---|---|
| サインアップ・投稿 3 件の作成・A の編集 | 0 | 0 |
| 他人のプロフィール、自分のプロフィール、別の context、未ログインの編集 → ログイン | 0 | 0 |
| 編集（空の表示名・入力後・保存・151 字・150 字・キーボード 375/1280） | 0 | 0 |
| 非公開アカウントの編集・見る人・持ち主・`/accounts/requests`・公開に戻す | 0 | 0 |
| 存在しない名前の 404 | 1（Chrome が 404 の応答に出す「Failed to load resource」。意図した結果） | 1（`/no_such_user_r4zz` が 404。意図した結果） |

意図した 1 つの手順を除き、全て 0。

## 回帰

この節は補助の証拠で、判定は上の AC とブラウザの状態による。

| 確認 | 終了コード・結果行 |
|---|---|
| `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/profile.spec.ts e2e/profile-edit.spec.ts e2e/visual-profile.spec.ts e2e/private-account.spec.ts --project=chromium`（子 PBI #32・#37 の E2E と、見た目・非公開アカウントの E2E）。[e2e-profile.txt](evidence/epic-0003-r4/e2e-profile.txt) | `rc=0`、`36 passed (15.4s)` |
| `PORT=3102 node scripts/verify.mjs`。[verify.txt](evidence/epic-0003-r4/verify.txt) | `rc=1`、`verify: FAIL e2e`（`462 passed`、`1 failed`、3 件は実行されず）。typecheck・lint・format・docs・unit・integration・build は OK。落ちたのは `e2e/private-account.spec.ts:118 リクエストの取り消しと、拒否で、投稿は見えないままになる`（`getByRole('button', { name: '<C> のリクエストを削除' })` の click が 30 秒で時間切れ）。マシンの負荷が高い中（load average 19 / CPU 16、他の worktree の verify と並行）の実行 |
| 同じ spec だけを 3 回: `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/private-account.spec.ts --project=chromium`。[1](evidence/epic-0003-r4/e2e-private-rerun1.txt)・[2](evidence/epic-0003-r4/e2e-private-rerun2.txt)・[3](evidence/epic-0003-r4/e2e-private-rerun3.txt) | 1 回目 `rc=0` `6 passed (8.9s)`、2 回目 `rc=1` `5 passed (33.4s)`（同じ 118 行目のテストが落ちた）、3 回目 `rc=0` `6 passed (8.7s)` |

verify の失敗は #66 の E2E の不安定さで、プロフィール（EPIC #3）の機能ではない（落ちるのは A が C のリクエストを `/accounts/requests` で削除する手順。単独でも 3 回中 1 回落ちる）。統合ブランチ `m4/phase3` には、この spec が各 Server Action の応答を待つようにする `822eecf`（テストだけの変更）が既にあるが、試験した `0b95e2a` には無い。EPIC #3 の判定には使わない。Director は `822eecf` を含む commit で verify をやり直すこと。

## 見つけた問題

製品の不具合は無い。1 件、EPIC の文言の古さ。

1. **EPIC #3 の AC-1「正方形・間隔 2px」が今の設計と違う。** 再現: 3 件の投稿のある利用者の `/<username>` を 1280px で開き、`[data-testid="post-grid"] a` の大きさを測ると 311.0×414.7（3:4）、隙間は 1px（`src/features/profile/ui/PostGrid.tsx:69` の `gap-px`）。期待（AC の文言）: 正方形・2px。原因: 3 回目の後の `6ed7406`（#93、「3:4 tiles at 1px」）が意図して変えた。`e2e/visual-profile.spec.ts:335`「グリッドは 3:4 のタイルが 1px の隙間で並ぶ」と `e2e/profile.spec.ts:208` が今の値を固定し、EPIC #87 の 4 回目も PASS にしている。対応は Director が EPIC #3 の AC-1 の文言を日付つきの追記で直すこと（製品の修正は不要）。

## 後片付け

AC の試験の後、E2E の前に `node scripts/slot.mjs drop 2` を実行し、`slot 2 のポート 3102 のプロセスを 5 個止めました`（[drop-1.txt](evidence/epic-0003-r4/drop-1.txt)）。全ての試験の後にもう一度実行し、`slot 2 のポート 3102 のプロセスを 0 個止めました`（verify と Playwright が自分で起動したサーバーは、終了時に止まっていた。[drop-2.txt](evidence/epic-0003-r4/drop-2.txt)）。`lsof -ti tcp:3102` は何も出さなかった。
