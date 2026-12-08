---
type: TestReport
title: EPIC #3 プロフィールの総合試験（5 回目、PASS）
description: ADR-0048 によるやり直し。#156（グリッドの画像を picture で包む、ADR-0092）、#154（OpenNext の wrapper、ADR-0091）、#151（日時の書式）、#148（E2E の待ち）の後の f497951 で、EPIC #3 の 5 つの受け入れ条件を実ブラウザ（Google Chrome 158）で確かめた。グリッドは 3:4・1px のまま、画像の preload のリンクは無く、コンソールの警告も無い。
tags: [epic-test]
---

# EPIC #3 プロフィールの総合試験（5 回目）

## 対象

- EPIC: [#3](https://github.com/ohta-rh/insta-modoki/issues/3)。[1 回目](epic-0003-profile.md)・[2 回目](epic-0003-profile-r2.md)・[3 回目](epic-0003-profile-r3.md)・[4 回目](epic-0003-profile-r4.md)は PASS。
- やり直しの理由: [ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md)。4 回目の後に、#156（`PostTileGrid` の `<img>` を `<picture>` で包み React の自動 preload を止める。プロフィールのグリッドも同じ部品、[ADR-0092](../adr/0092-grid-images-are-wrapped-in-picture-to-skip-auto-preload.md)）、#154（全ての応答が通る OpenNext の wrapper、[ADR-0091](../adr/0091-copy-opennext-cloudflare-node-wrapper-to-drop-late-chunks.md)）、#151（日時の書式）、#148（E2E の待ち）が入った。
- 試験した commit: `f49795120b0f796cdbc43cbde6a9676b6165a4f1`（ブランチ `epic-test/3-r5`、統合ブランチ `m4/phase3`）
- 日付: 2026-12-08
- スロット: 3（アプリ `http://localhost:3103`、`pnpm build` → `PORT=3103 pnpm start`）
- OS: macOS 26.2
- ブラウザ: Google Chrome 158.0.8127.108（安定版、画面あり）
- 操作の手段: chrome-devtools の MCP は `list_pages` が 2 回とも失敗した（`The browser is already running for …/chrome-devtools-mcp/chrome-profile`）。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` で起動した使い捨てのプロファイルの Google Chrome を操作した。利用者 A・B と未ログインは別の context、時間帯は Asia/Tokyo。幅は `setViewportSize` で 1280（高さ 900）・768（1024）・375（812）。
- データ: 空のスロットに、利用者 A と B のサインアップ、A の自己紹介・投稿 3 件（写真は 800×600 の JPEG）の保存を全て UI から行った。パスワードは実行時に生成し、どこにも書いていない。
- 項目ごとのデータ: [summary.json](evidence/epic-0003-r5/summary.json)
- AC-1 の注記: EPIC の本文の 2026-12-08 の追記のとおり、グリッドは 3:4・1px で判定する。

## 結果

PASS。AC-1〜5 を公開アカウントで実ブラウザで満たした。#156 の後もグリッドは 4 回目と同じ見た目と読み込みで、`link[rel=preload][as=image]` はグリッドに出ず、コンソールの preload の警告は 0。コンソールのエラー・警告と失敗した通信は、意図した 404 の 1 手順を除き 0。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | B で、UI から作った A（投稿 3 件、自己紹介あり）の `/<username>` を開く。次に存在しない名前を開く | PASS。ヘッダーにアイコン（頭文字）・`@ユーザー名`・「撮影者 A」・自己紹介（2 行）・「3 投稿」「0 フォロワー」「0 フォロー中」。グリッドは 3 列、並びは新しい順（写真 3 → 2 → 1）、`alt` は「写真 N」。**タイルは 3:4（高さ/幅 = 1.333）で、1280px が 311.0×414.7、768px が 231.3×308.4、375px が 124.3×165.8（4 回目と同じ値）、間隔は 1px**。横スクロールは無い（`scrollWidth` は幅と同じ）。3 枚とも `loading` 属性なしの eager で、`naturalWidth` > 0（読み込み済み）。各タイルは `<picture>` の中の `<img>`。存在しない名前は状態 404 で「ページが見つかりません」（失敗の経路） | [他人 1280](evidence/epic-0003-r5/ac1-other-profile-1280.png)・[768](evidence/epic-0003-r5/ac1-other-profile-768.png)・[375](evidence/epic-0003-r5/ac1-other-profile-375.png)、[404 1280](evidence/epic-0003-r5/ac1-404-1280.png)・[768](evidence/epic-0003-r5/ac1-404-768.png)・[375](evidence/epic-0003-r5/ac1-404-375.png) |
| AC-2 | B で `/accounts/edit` を開き、表示名を空にして（失敗の経路）、次に表示名「新しい名前 B 😀」・自己紹介 2 行・アイコン（800×600 の JPEG）を入れて保存。A の別の context で `/<B>` を開き、再読み込みだけ行う | PASS。空の表示名は「表示名は 1〜30 字で入力してください」が出て保存ボタンが無効。保存すると B の `/<username>` へ移り、新しい表示名・自己紹介（2 行）・アイコン（`naturalWidth` 320）が出る。A の context でも同じ値とアイコンが出て、ヘッダーに編集のリンクは 0 件 | [空の表示名 1280](evidence/epic-0003-r5/ac2-fail-empty-name-1280.png)・[768](evidence/epic-0003-r5/ac2-fail-empty-name-768.png)・[375](evidence/epic-0003-r5/ac2-fail-empty-name-375.png)、[入力後 1280](evidence/epic-0003-r5/ac2-edit-filled-1280.png)・[768](evidence/epic-0003-r5/ac2-edit-filled-768.png)・[375](evidence/epic-0003-r5/ac2-edit-filled-375.png)、[保存後 1280](evidence/epic-0003-r5/ac2-own-after-1280.png)・[768](evidence/epic-0003-r5/ac2-own-after-768.png)・[375](evidence/epic-0003-r5/ac2-own-after-375.png)、[別の context 1280](evidence/epic-0003-r5/ac2-other-view-1280.png)・[768](evidence/epic-0003-r5/ac2-other-view-768.png)・[375](evidence/epic-0003-r5/ac2-other-view-375.png) |
| AC-3 | 自己紹介に 151 字を入れる。プロフィールを開き直す。次に 150 字を入れて保存 | PASS。151 字は「自己紹介は 150 字までです」が出て保存ボタンが無効。開き直しても 151 字は保存されていない。150 字は警告が出ず保存でき、プロフィールに 150 字が出る | [151 字 1280](evidence/epic-0003-r5/ac3-151-refused-1280.png)・[768](evidence/epic-0003-r5/ac3-151-refused-768.png)・[375](evidence/epic-0003-r5/ac3-151-refused-375.png)、[150 字 1280](evidence/epic-0003-r5/ac3-150-saved-1280.png)・[768](evidence/epic-0003-r5/ac3-150-saved-768.png)・[375](evidence/epic-0003-r5/ac3-150-saved-375.png) |
| AC-4 | B で A のプロフィールを開く。未ログインでも開く。B 自身のプロフィールを開く。未ログインで `/accounts/edit` を開く | PASS。A のプロフィールのヘッダーにも、ページ全体にも「プロフィールを編集」は 0 件（B からも未ログインからも）。B 自身のヘッダーには 1 件。未ログインの `/accounts/edit` は `/accounts/login` に移る | [他人 1280](evidence/epic-0003-r5/ac4-others-profile-1280.png)・[768](evidence/epic-0003-r5/ac4-others-profile-768.png)・[375](evidence/epic-0003-r5/ac4-others-profile-375.png)、[未ログインの編集 1280](evidence/epic-0003-r5/ac4-anon-edit-to-login-1280.png)・[768](evidence/epic-0003-r5/ac4-anon-edit-to-login-768.png)・[375](evidence/epic-0003-r5/ac4-anon-edit-to-login-375.png) |
| AC-5 | 375px と 1280px で、プロフィールと編集の画面を Tab だけで操作。画像の `alt`、コンソール、通信を調べる | PASS。プロフィールは両幅とも Tab が「フォローする」「メッセージ」「その他のオプション」「フォロワー」「フォロー中」「投稿」の後、写真 3 → 2 → 1 の 3 枚全てに届く。編集はアイコンの選択 → 表示名 → 自己紹介 → 保存 → ログアウトに届く（両幅）。横スクロールは無い（375・1280 とも `scrollWidth` は幅と同じ）。グリッドの写真は全て空でない `alt`（「写真 N」）。ヘッダーのアイコンは `alt=""`（飾り。EPIC の 2026-11-21 の追記のとおり）。コンソールと通信は下表 | [プロフィール 1280](evidence/epic-0003-r5/ac5-profile-keyboard-1280.png)・[375](evidence/epic-0003-r5/ac5-profile-keyboard-375.png)、[編集 1280](evidence/epic-0003-r5/ac5-edit-keyboard-1280.png)・[375](evidence/epic-0003-r5/ac5-edit-keyboard-375.png) |

### 追加した確認（#156・#154・#151 の後）

- **グリッドの preload（#156、ADR-0092）**: 他人のプロフィールで、`document.querySelectorAll('link[rel=preload][as=image]').length` は 3 幅とも 0（`link[rel=preload]` は `as=script` のみ）。サーバーが返す生の HTML にも `rel="preload"` + `as="image"` の `<link>` は無く（`preloadImageInHtml: false`）、応答の `Link` ヘッダーも無い。`<picture>` は HTML に 3 つ。コンソールの警告は 0（preload を使わなかったという警告は出ていない）。[summary.json](evidence/epic-0003-r5/summary.json) の `ac1`・`ac1-raw`。
- **画面タイトル（#29）**: 他人のプロフィールは `撮影者 A（@<username>） | Mado`、編集は `プロフィールを編集 | Mado`、未ログインの編集から移ったログインは `ログイン | Mado`、404 は `Mado`。自分のプロフィールを保存直後に `networkidle` で読んだ 1 回は空文字だった（読む時機の問題とみられる）。別の新しい利用者で保存直後・1.5 秒後・再読み込み後に読み直すと、いずれも `新しい 😀（@<username>） | Mado` だった（この再確認は標準出力のみで、エビデンスのファイルは無い）。
- **#154 の wrapper**: 全ての応答が wrapper を通る本番ビルドで、全画面の読み込み・画像・Server Action に失敗は無かった（下表）。
- 日時の書式（#151）は、プロフィールの画面に日時を出す部品が無いため、この EPIC の画面では観測できない。

## ブラウザの状態

全ての画面と手順を通して、コンソールのエラー・警告・`pageerror`・失敗した要求・状態 400 以上の応答を数えた（[summary.json](evidence/epic-0003-r5/summary.json) の `events`）。通知の SSE の `ERR_ABORTED` は除く設定にしたが、実際には記録に残らなかった。

| 画面 | コンソールのエラー・警告 | 失敗した要求・状態 400 以上 |
|---|---|---|
| サインアップ（A・B）・A の編集と投稿 3 件の作成 | 0 | 0 |
| 他人のプロフィール（3 幅）・別の context・未ログインの編集 → ログイン | 0 | 0 |
| 編集（空の表示名・入力後・保存・151 字・150 字）・自分のプロフィール | 0 | 0 |
| キーボード（プロフィール 375/1280、編集 375/1280） | 0 | 0 |
| 存在しない名前の 404 | 1（Chrome が 404 の応答に出す「Failed to load resource」。意図した結果） | 1（`/no_such_user_r5zz` が 404。意図した結果） |

## 回帰

この節は補助の証拠で、判定は上の AC とブラウザの状態による。

| 確認 | 終了コード・結果行 |
|---|---|
| 1 回目: `PORT=3103 node scripts/heavy.mjs pnpm exec playwright test e2e/profile.spec.ts e2e/profile-edit.spec.ts e2e/visual-profile.spec.ts e2e/private-account.spec.ts e2e/explore-preload.spec.ts --project=chromium`。AC の試験の後に `slot.mjs drop 3` でスロットを空にし、`prepare` せずに走らせたため、`seedUser` が 500（テーブル無し）で 40 件全てが落ちた。試験の失敗ではなく私の手順の誤り。ログは上書きした | 無効（再実行した） |
| 2 回目: `node scripts/slot.mjs prepare 3` の後に同じコマンド。[e2e-profile.txt](evidence/epic-0003-r5/e2e-profile.txt)（子 PBI #32・#37 の E2E、見た目、非公開アカウント、グリッドの preload の E2E） | `rc=0`、`40 passed (28.0s)` |
| `PORT=3103 node scripts/verify.mjs`（HEAD `a47085c`、証拠の commit の後）。1 回目 [verify.txt](evidence/epic-0003-r5/verify.txt)、2 回目 [verify-run2.txt](evidence/epic-0003-r5/verify-run2.txt) | 両方 `rc=1`、`verify: FAIL integration`。1 回目は `3 failed | 103 passed`（`visibility-m3-m4.int.test.ts`「ブロックした相手の行が、M3・M4 の読み取り処理で返らない」、`request-upload-urls.int.test.ts`「1 時間に 300 枚を超える発行を RATE_LIMITED で拒む」、`notification-cleanup.int.test.ts`「1,200 件を 500 件ずつ消し…」）、2 回目は `2 failed | 104 passed`（block と notification-cleanup。後者は `TypeError: fetch failed`、43 秒）。unit は `920 passed`。マシンの負荷が非常に高い（load average 31）中の時間切れで、EPIC #3 の画面とは無関係。判定には使わない |

## 見つけた問題

なし。

## 後片付け

AC の試験の後に `node scripts/slot.mjs drop 3` を実行し、`slot 3 のポート 3103 のプロセスを 5 個止めました`（[drop-1.txt](evidence/epic-0003-r5/drop-1.txt)）。`lsof -ti tcp:3103` は何も出さなかった。全ての後の `drop` は下に記す。
全ての試験の後にもう一度 `drop 3` を実行し、`slot 3 のポート 3103 のプロセスを 0 個止めました`（verify と Playwright が自分で起動したサーバーは終了時に止まっていた）（[drop-2.txt](evidence/epic-0003-r5/drop-2.txt)）。`lsof -ti tcp:3103` は何も出さなかった。
