---
type: TestReport
title: EPIC #6 リアクション（いいね・コメント）の総合試験（3 回目、PASS）
description: m4/phase3 の f008c1e で、EPIC #6 の 7 つの受け入れ条件をヘッドレスの Google Chrome 158 でやり直した（ADR-0048・ADR-0097）。いいね 22 人・コメント 22 件のページ送りを含め全て PASS。axe の違反は 12 の状態で 0 件。
tags: [epic-test]
---

# EPIC #6 リアクションの総合試験（3 回目）

## 対象

- EPIC: [#6](https://github.com/ohta-rh/insta-modoki/issues/6)（子 PBI #34 いいね・#35 コメント）
- 試験した commit: `f008c1e3b0f929fbe4624a0bc98c3d12abecec0a`（`origin/m4/phase3`、worktree のブランチ `epic-test/batch-b`）
- 日付: 2026-12-08
- スロット: 3（アプリ `http://localhost:3103`、`node scripts/heavy.mjs pnpm build` の後に `pnpm start`。ビルドの記録は「OpenNext build complete.」で終わる。終了コードは取っていない）
- OS: macOS 26.2（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（`browser.version()`）、ヘッドレス（`chromium.launch({ channel: 'chrome', headless: true })`、使い捨てのプロファイル。ADR-0096）
- 手前のアプリ（front-most app）: 実行の前 Slack、後 Slack（同じ。`osascript` で記録）
- やり直す理由: [ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md) / [ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)。前回: [epic-0006-reactions-like-comment-r2](epic-0006-reactions-like-comment-r2.md)
- `node scripts/retest-needed.mjs 3e3fd55 HEAD` の 1 行目: `459 個の製品のファイルが変わりました`（終了 1）
- CI（ADR-0097）: `gh run list --commit f008c1e3b0f929fbe4624a0bc98c3d12abecec0a --json databaseId,conclusion,status` → run 47996998516 `success`（`completed`）
- 4 つの EPIC を 1 回の依頼でまとめて試験した（バッチ B: #1・#4・#6・#7）。ビルドは 1 回。ブラウザの操作は `node scripts/heavy.mjs node .tmp_b/run.mjs …` の 1 本のスクリプトで、アプリはスクリプトが起動・停止した。2 回走らせた（1 回目は #1・#4・#6・#7、2 回目は試験スクリプトの誤りを直した後の #6・#7。下の「試験の進め方」）。この EPIC の結果は 2 回目の実行のもの
- データは全てサインアップの画面と UI の操作で作った（パスワードは実行時に生成し、記録していない）。`.env*`・`.dev.vars` は読んでいない

### 試験の進め方（共通）

- 手段は CDP の 1 本のスクリプト（`.tmp_b/` 以下。コミットしない）。幅は `page.setViewportSize` で 1280×900・768×1024・375×812。画面の写真は `page.screenshot` で直接 evidence に保存した。コンソールの error・warning、`pageerror`、`requestfailed`、状態 400 以上の応答を手順ごとに数えた（各 EPIC の `summary.json` の `health`。同じ実行の中で数えているので、後の EPIC の `summary.json` には前の EPIC の手順の数も入る）。
- 開発中の確認の実行（同じ commit、同じビルド）で、手前のアプリが Slack から Google Chrome に変わったことが 1 回あった。同じ条件で、Chrome が手前にある状態からヘッドレスの起動・ページを開く・閉じるを試したところ変わらなかった（Chrome は最初から手前だった）ため、利用者か同時に動く別のバッチの操作が原因と見ている（確かめていない）。報告に使う実行は 2 回とも前後とも Slack で同じ。
- 1 回目（#1・#4・#6・#7）で、試験スクリプトの誤りで #6 の 2 手順と #7 の 1 手順が落ちた。製品の不具合ではない: ① 通信を止める `page.route` を、登録時と別の関数で解除しようとして止めたままになった（キーボードのいいねが失敗した）、② ダイアログの検査に `[role="dialog"]` を使ったが、いいねした人の一覧はネイティブの `<dialog>` で属性が無い（フォーカスの外れと件数を誤判定）、③ mac で全選択に `Control+a` を使った。直して、スロットを `reset` し、#6・#7 だけを 2 回目として流し直した（この 2 EPIC の結果は 2 回目）。1 回目の失敗の写真（`FAIL-*.png`）と、1 回目に作った投稿の写真（`epic-0007-r4/ac4-_p_01a2544f_…-375.png`）は evidence に残っている（消す権限が無かった）。
- ファイルの確かめ方: bucket の一覧と `.dev.vars` は使わず、公開のメディアのオリジン（`http://insta-s3.web.localhost:3912`）から 4 つのファイル（orig・w320・w640・w1080）が取れるかで確かめた。

## 結果

PASS。AC-1〜AC-7 を全て満たした。コンソールのエラーは、わざと起こした通信の失敗（AC-3）を除いて 0、警告は 0。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | 利用者 B で A の投稿 P1 の写真をダブルタップ、再読み込み、もう一度ダブルタップ。失敗の経路: ログアウトのままダブルタップ | PASS。直後に `aria-pressed=true`・ハートの `fill=currentColor`・「1 件のいいね」。再読み込みしても残り、2 回目のダブルタップでも取り消されず `likes` は 1 行。ログアウトのままだと `/accounts/login` に移る | 直後 [1280](evidence/epic-0006-r3/ac1-after-doubletap-1280.png)・[768](evidence/epic-0006-r3/ac1-after-doubletap-768.png)・[375](evidence/epic-0006-r3/ac1-after-doubletap-375.png)、再読み込み後 [1280](evidence/epic-0006-r3/ac1-after-reload-1280.png)・[768](evidence/epic-0006-r3/ac1-after-reload-768.png)・[375](evidence/epic-0006-r3/ac1-after-reload-375.png)、2 回目 [1280](evidence/epic-0006-r3/ac1-second-doubletap-1280.png)・[768](evidence/epic-0006-r3/ac1-second-doubletap-768.png)・[375](evidence/epic-0006-r3/ac1-second-doubletap-375.png)、ログアウト中 [1280](evidence/epic-0006-r3/ac1-signed-out-1280.png)・[768](evidence/epic-0006-r3/ac1-signed-out-768.png)・[375](evidence/epic-0006-r3/ac1-signed-out-375.png) |
| AC-2 | ハートで取り消し（`fill=none`・0 件、再読み込みしても 0）。22 人が実際にサインアップして P2 にいいね。件数から一覧を開く。0 件の P3 の一覧 | PASS。一覧は最初 20 人、一番下へスクロール（ホイール）で 22 人（重複なし）。Tab 30 回でフォーカスは一覧の外へ出ず、Esc で閉じてフォーカスは「22 件のいいね」に戻る。0 件では「まだいいねはありません」 | 取り消し [1280](evidence/epic-0006-r3/ac2-unliked-1280.png)・[768](evidence/epic-0006-r3/ac2-unliked-768.png)・[375](evidence/epic-0006-r3/ac2-unliked-375.png)、20 人 [1280](evidence/epic-0006-r3/ac2-likers-20-1280.png)・[768](evidence/epic-0006-r3/ac2-likers-20-768.png)・[375](evidence/epic-0006-r3/ac2-likers-20-375.png)、全員 [1280](evidence/epic-0006-r3/ac2-likers-all-1280.png)・[768](evidence/epic-0006-r3/ac2-likers-all-768.png)・[375](evidence/epic-0006-r3/ac2-likers-all-375.png)、空 [1280](evidence/epic-0006-r3/ac2-likers-empty-1280.png)・[768](evidence/epic-0006-r3/ac2-likers-empty-768.png)・[375](evidence/epic-0006-r3/ac2-likers-empty-375.png) |
| AC-3 | `page.route` で P1 の POST を `abort`、次に状態 500 の応答にして押す（解除してから再読み込み） | PASS。どちらも押した後 `aria-pressed=false` に戻り、「エラーが発生しました。しばらくしてからもう一度お試しください」が `p[role="alert"]` に出る。`likes` は 0 行のまま | [1280](evidence/epic-0006-r3/ac3-rolled-back-1280.png)・[768](evidence/epic-0006-r3/ac3-rolled-back-768.png)・[375](evidence/epic-0006-r3/ac3-rolled-back-375.png) |
| AC-4 | B が P3 にコメントし、返信し、再読み込み。空の入力と 2,201 字（失敗の経路） | PASS。コメントが末尾にすぐ出て、返信は親より 44px 字下げ、再読み込みしても同じ。空の入力では「投稿」が無効で「まだコメントはありません」。2,201 字はカウンタ `2201 / 2,200` が出て、「投稿」を押すと「コメントは 2,200 字までです」が出る | 空 [1280](evidence/epic-0006-r3/ac4-empty-1280.png)・[768](evidence/epic-0006-r3/ac4-empty-768.png)・[375](evidence/epic-0006-r3/ac4-empty-375.png)、コメントと返信 [1280](evidence/epic-0006-r3/ac4-comment-and-reply-1280.png)・[768](evidence/epic-0006-r3/ac4-comment-and-reply-768.png)・[375](evidence/epic-0006-r3/ac4-comment-and-reply-375.png)、再読み込み後 [1280](evidence/epic-0006-r3/ac4-after-reload-1280.png)・[768](evidence/epic-0006-r3/ac4-after-reload-768.png)・[375](evidence/epic-0006-r3/ac4-after-reload-375.png)、2,201 字 [1280](evidence/epic-0006-r3/ac4-too-long-1280.png)・[768](evidence/epic-0006-r3/ac4-too-long-768.png)・[375](evidence/epic-0006-r3/ac4-too-long-375.png) |
| AC-5 | C が P3 にコメント。C の画面で他人のコメントの「削除」。B で他人のコメントに「削除」が無いこと、自分のコメントでキャンセル→確認して削除（返信も消える）。投稿者 A が C のコメントを削除 | PASS。C・B には他人のコメントの「削除」が 0 個、自分のコメントには出る。キャンセルでは残り、確認すると消えて再読み込みしても戻らない。A は C のコメントを削除でき、再読み込みしても戻らない | C の画面 [1280](evidence/epic-0006-r3/ac5-third-party-view-1280.png)・[768](evidence/epic-0006-r3/ac5-third-party-view-768.png)・[375](evidence/epic-0006-r3/ac5-third-party-view-375.png)、確認 [1280](evidence/epic-0006-r3/ac5-confirm-own-1280.png)・[768](evidence/epic-0006-r3/ac5-confirm-own-768.png)・[375](evidence/epic-0006-r3/ac5-confirm-own-375.png)、自分の削除後 [1280](evidence/epic-0006-r3/ac5-after-delete-own-1280.png)・[768](evidence/epic-0006-r3/ac5-after-delete-own-768.png)・[375](evidence/epic-0006-r3/ac5-after-delete-own-375.png)、A の画面 [1280](evidence/epic-0006-r3/ac5-author-view-1280.png)・[768](evidence/epic-0006-r3/ac5-author-view-768.png)・[375](evidence/epic-0006-r3/ac5-author-view-375.png)、他人の削除後 [1280](evidence/epic-0006-r3/ac5-after-delete-others-1280.png)・[768](evidence/epic-0006-r3/ac5-after-delete-others-768.png)・[375](evidence/epic-0006-r3/ac5-after-delete-others-375.png) |
| AC-6 | C が P4 に親コメント 22 件を UI から送り、B が開いて「コメントをさらに読み込む」 | PASS。最初は 20 件、押すと 22 件（重複なし。21・22 件目が追加）、ボタンは消える | 押す前 [1280](evidence/epic-0006-r3/ac6-before-1280.png)・[768](evidence/epic-0006-r3/ac6-before-768.png)・[375](evidence/epic-0006-r3/ac6-before-375.png)、後 [1280](evidence/epic-0006-r3/ac6-after-1280.png)・[768](evidence/epic-0006-r3/ac6-after-768.png)・[375](evidence/epic-0006-r3/ac6-after-375.png) |
| AC-7 | 3 幅で Tab だけでいいね・件数・コメント欄に届くこと、Enter でいいね→件数から一覧→Esc。axe（wcag2a・2aa・21a・21aa・22aa）を 4 つの状態（詳細・いいね後・一覧・コメント欄の詳細）× 3 幅。状態の示し方 | PASS。3 幅とも Tab でハート・件数「0 件のいいね」・コメント欄（`name=body`）に届く（記録は [summary.json](evidence/epic-0006-r3/summary.json) の `ac7.tab`）。axe は 12 の状態の全てで違反 0 件（重大・深刻だけでなく全て）。状態は色だけでなく形（`fill` が `none` → `currentColor`）、`aria-pressed`、読み上げ（`aria-live`: 「いいね済み（1 件）」）で示す | 一覧のダイアログ（幅 1280） [1280](evidence/epic-0006-r3/ac7-likers-w1280-1280.png)・[768](evidence/epic-0006-r3/ac7-likers-w1280-768.png)・[375](evidence/epic-0006-r3/ac7-likers-w1280-375.png)、（768） [1280](evidence/epic-0006-r3/ac7-likers-w768-1280.png)・[768](evidence/epic-0006-r3/ac7-likers-w768-768.png)・[375](evidence/epic-0006-r3/ac7-likers-w768-375.png)、（375） [1280](evidence/epic-0006-r3/ac7-likers-w375-1280.png)・[768](evidence/epic-0006-r3/ac7-likers-w375-768.png)・[375](evidence/epic-0006-r3/ac7-likers-w375-375.png) |

### キーボードで届くか

375px の `/p/<id>` の Tab 順: 本文へ移動 → メッセージ → その他 → 作者 → その他の操作 → 前後の写真 → いいね → コメント → 共有 → 保存 → 「0 件のいいね」 → コメント欄 → 下のナビ（ホーム・発見・リール・投稿・通知・プロフィール）。768・1280px も同じ項目に届く。

## ブラウザの状態

| 画面・手順 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ 25 人、投稿の作成、詳細（いいね・ダブルタップ・取り消し・一覧・コメント・返信・削除の確認・追加読み込み・キーボード）、ログアウト中の詳細、axe | 0 | 各手順に `GET /api/notifications/stream` の `ERR_ABORTED` が 1〜6 件（画面の移動で開いたままの通知のストリームを切ったもの。状態 400 以上ではない） |
| AC-3 で通信を落とした間（`abort` と 500） | 2（`net::ERR_FAILED` と 500 の `Failed to load resource`。わざと起こした分） | P1 への POST 2 件（わざと止めた・500 にした） |

## 回帰

| 確認 | 結果 |
|---|---|
| CI（f008c1e） | run 47996998516 `success`（`completed`） |
| verify・回帰の E2E（`e2e/like.spec.ts`・`e2e/comment.spec.ts`） | 未実行（ADR-0097。CI が流した） |

## 見つけた問題

なし（製品の不具合は無し）。試験スクリプトの誤りで 1 回目に 3 手順が落ちた経緯は「試験の進め方」のとおり。
