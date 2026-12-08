---
type: TestReport
title: EPIC #4 投稿（複数の写真の投稿・投稿詳細・グリッドのモーダル・削除）の総合試験（6 回目、PASS）
description: m4/phase3 の f008c1e で、EPIC #4 の 6 つの受け入れ条件をヘッドレスの Google Chrome 158 でやり直した（ADR-0048・ADR-0097）。全て PASS。プロフィールのグリッドの画像の preload のリンクは 0 本。
tags: [epic-test]
---

# EPIC #4 投稿の総合試験（6 回目）

## 対象

- EPIC: [#4](https://github.com/ohta-rh/insta-modoki/issues/4)（子 PBI #27・#28・#33・#41・#74・#76・#80）
- 試験した commit: `f008c1e3b0f929fbe4624a0bc98c3d12abecec0a`（`origin/m4/phase3`、worktree のブランチ `epic-test/batch-b`）
- 日付: 2026-12-08
- スロット: 3（アプリ `http://localhost:3103`、`node scripts/heavy.mjs pnpm build` の後に `pnpm start`。ビルドの記録は「OpenNext build complete.」で終わる。終了コードは取っていない）
- OS: macOS 26.2（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（`browser.version()`）、ヘッドレス（`chromium.launch({ channel: 'chrome', headless: true })`、使い捨てのプロファイル。ADR-0096）
- 手前のアプリ（front-most app）: 実行の前 Slack、後 Slack（同じ。`osascript` で記録）
- やり直す理由: [ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md) / [ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)。前回: [epic-0004-post-create-detail-r5](epic-0004-post-create-detail-r5.md)
- `node scripts/retest-needed.mjs c3a4a8e HEAD` の 1 行目: `457 個の製品のファイルが変わりました`（終了 1）
- CI（ADR-0097）: `gh run list --commit f008c1e3b0f929fbe4624a0bc98c3d12abecec0a --json databaseId,conclusion,status` → run 47996998516 `success`（`completed`）
- 4 つの EPIC を 1 回の依頼でまとめて試験した（バッチ B: #1・#4・#6・#7）。ビルドは 1 回。ブラウザの操作は `node scripts/heavy.mjs node .tmp_b/run.mjs …` の 1 本のスクリプトで、アプリはスクリプトが起動・停止した。2 回走らせた（1 回目は #1・#4・#6・#7、2 回目は試験スクリプトの誤りを直した後の #6・#7。下の「試験の進め方」）
- データは全てサインアップの画面と UI の操作で作った（パスワードは実行時に生成し、記録していない）。`.env*`・`.dev.vars` は読んでいない

### 試験の進め方（共通）

- 手段は CDP の 1 本のスクリプト（`.tmp_b/` 以下。コミットしない）。幅は `page.setViewportSize` で 1280×900・768×1024・375×812。画面の写真は `page.screenshot` で直接 evidence に保存した。コンソールの error・warning、`pageerror`、`requestfailed`、状態 400 以上の応答を手順ごとに数えた（各 EPIC の `summary.json` の `health`。同じ実行の中で数えているので、後の EPIC の `summary.json` には前の EPIC の手順の数も入る）。
- 開発中の確認の実行（同じ commit、同じビルド）で、手前のアプリが Slack から Google Chrome に変わったことが 1 回あった。同じ条件で、Chrome が手前にある状態からヘッドレスの起動・ページを開く・閉じるを試したところ変わらなかった（Chrome は最初から手前だった）ため、利用者か同時に動く別のバッチの操作が原因と見ている（確かめていない）。報告に使う実行は 2 回とも前後とも Slack で同じ。
- 1 回目（#1・#4・#6・#7）で、試験スクリプトの誤りで #6 の 2 手順と #7 の 1 手順が落ちた。製品の不具合ではない: ① 通信を止める `page.route` を、登録時と別の関数で解除しようとして止めたままになった（キーボードのいいねが失敗した）、② ダイアログの検査に `[role="dialog"]` を使ったが、いいねした人の一覧はネイティブの `<dialog>` で属性が無い（フォーカスの外れと件数を誤判定）、③ mac で全選択に `Control+a` を使った。直して、スロットを `reset` し、#6・#7 だけを 2 回目として流し直した（この 2 EPIC の結果は 2 回目）。1 回目の失敗の写真（`FAIL-*.png`）と、1 回目に作った投稿の写真（`epic-0007-r4/ac4-_p_01a2544f_…-375.png`）は evidence に残っている（消す権限が無かった）。
- ファイルの確かめ方: bucket の一覧と `.dev.vars` は使わず、公開のメディアのオリジン（`http://insta-s3.web.localhost:3912`）から 4 つのファイル（orig・w320・w640・w1080）が取れるかで確かめた。

## 結果

PASS。AC-1〜AC-6 を全て満たした。#80（ハイドレーション前に選んだファイルの取り込み）もヘッドレスの Chrome で確かめ直して通った。プロフィールのグリッド（`/<username>`）で `link[rel=preload][as=image]` は 0 本（期待どおり）。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | 利用者 A でサインアップ。空の `/create`（失敗・空の経路）。写真 3 枚（赤 800×600・緑 640×800・青 1000×500）を選び、比率 1:1、代替テキスト 3 つ、キャプション「夕暮れの散歩 😀」を入れて投稿。矢印キー | PASS。空の `/create` は「投稿」が無効。投稿すると `/p/<uuid>` に移り、スライド 3 枚・ドット 3 つ・バッジ `1/3`、`alt` は「代替 1・2・3」、キャプションが出る。DB の `media` は 1:1（600・640・500 の正方形）で 3 行。公開のメディアのオリジンから 4 つのファイル × 3 枚 = 12 個が取れる。ArrowRight で `2/3`、さらに `3/3`、ArrowLeft で `2/3` | 空 [1280](evidence/epic-0004-r6/ac1-create-empty-1280.png)・[768](evidence/epic-0004-r6/ac1-create-empty-768.png)・[375](evidence/epic-0004-r6/ac1-create-empty-375.png)、入力済み [1280](evidence/epic-0004-r6/ac1-create-filled-1280.png)・[768](evidence/epic-0004-r6/ac1-create-filled-768.png)・[375](evidence/epic-0004-r6/ac1-create-filled-375.png)、投稿後 [1280](evidence/epic-0004-r6/ac1-post-1of3-1280.png)・[768](evidence/epic-0004-r6/ac1-post-1of3-768.png)・[375](evidence/epic-0004-r6/ac1-post-1of3-375.png)、矢印キー [1280](evidence/epic-0004-r6/ac1-post-2of3-1280.png)・[768](evidence/epic-0004-r6/ac1-post-2of3-768.png)・[375](evidence/epic-0004-r6/ac1-post-2of3-375.png) |
| AC-2 | 10 件の投稿があるプロフィールで 250px スクロールし、6 番目のタイルをクリック。Esc。同じ URL を新しいタブで開く。存在しない `/p/<id>`（失敗の経路） | PASS。モーダルで開き URL は `/p/<id>`。Esc で閉じるとスクロール位置は 250 → 250 で同じ。新しいタブでは `dialog` が 0 個の通常のページ。存在しない `/p/<id>` は HTTP 404。グリッドの `link[rel=preload][as=image]` は 0 本 | スクロール後 [1280](evidence/epic-0004-r6/ac2-profile-scrolled-1280.png)・[768](evidence/epic-0004-r6/ac2-profile-scrolled-768.png)・[375](evidence/epic-0004-r6/ac2-profile-scrolled-375.png)、モーダル [1280](evidence/epic-0004-r6/ac2-modal-open-1280.png)・[768](evidence/epic-0004-r6/ac2-modal-open-768.png)・[375](evidence/epic-0004-r6/ac2-modal-open-375.png)、Esc 後 [1280](evidence/epic-0004-r6/ac2-after-esc-1280.png)・[768](evidence/epic-0004-r6/ac2-after-esc-768.png)・[375](evidence/epic-0004-r6/ac2-after-esc-375.png)、[新しいタブ（1280）](evidence/epic-0004-r6/ac2-newtab-page-1280.png)、404 [1280](evidence/epic-0004-r6/ac2-unknown-post-404-1280.png)・[768](evidence/epic-0004-r6/ac2-unknown-post-404-768.png)・[375](evidence/epic-0004-r6/ac2-unknown-post-404-375.png) |
| AC-3 | 他の利用者 B で A の投稿の「その他の操作」を開く。A が写真 2 枚の投稿を「その他の操作」→「削除」→確認ダイアログ→「削除」。前後で 4 つのファイル × 2 枚を取得。削除後に URL を開く | PASS。B のメニューに「削除」は 0 個。削除の前は 8 個のファイルが取れ、後は 0 個。投稿の URL は HTTP 404。グリッドからも消えた | B の画面 [1280](evidence/epic-0004-r6/ac3-other-user-no-delete-1280.png)・[768](evidence/epic-0004-r6/ac3-other-user-no-delete-768.png)・[375](evidence/epic-0004-r6/ac3-other-user-no-delete-375.png)、確認 [1280](evidence/epic-0004-r6/ac3-confirm-dialog-1280.png)・[768](evidence/epic-0004-r6/ac3-confirm-dialog-768.png)・[375](evidence/epic-0004-r6/ac3-confirm-dialog-375.png)、削除後の 404 [1280](evidence/epic-0004-r6/ac3-deleted-404-1280.png)・[768](evidence/epic-0004-r6/ac3-deleted-404-768.png)・[375](evidence/epic-0004-r6/ac3-deleted-404-375.png)、[削除前](evidence/epic-0004-r6/ac3-bucket-before.txt)、[削除後](evidence/epic-0004-r6/ac3-bucket-after.txt) |
| AC-4 | 10 枚のあとに 11 枚目。10,491,823 バイトの JPEG。GIF。2,201 字のキャプション。それぞれの間に写真・投稿の送信の通信を数える | PASS。「写真は 10 枚までです」（一覧は 10 枚のまま）、「too-large.jpg: ファイルが大きすぎます（1 枚 10MB まで）」、「not-allowed.gif: この形式は使えません（JPEG・PNG・WebP・HEIC）」、「キャプションは 2,200 字までです」（「投稿」は無効）。4 つの間に PUT・投稿の POST は 0 件 | 11 枚目 [1280](evidence/epic-0004-r6/ac4-11th-photo-1280.png)・[768](evidence/epic-0004-r6/ac4-11th-photo-768.png)・[375](evidence/epic-0004-r6/ac4-11th-photo-375.png)、10MB 超 [1280](evidence/epic-0004-r6/ac4-too-large-1280.png)・[768](evidence/epic-0004-r6/ac4-too-large-768.png)・[375](evidence/epic-0004-r6/ac4-too-large-375.png)、GIF [1280](evidence/epic-0004-r6/ac4-gif-1280.png)・[768](evidence/epic-0004-r6/ac4-gif-768.png)・[375](evidence/epic-0004-r6/ac4-gif-375.png)、2,201 字 [1280](evidence/epic-0004-r6/ac4-caption-2201-1280.png)・[768](evidence/epic-0004-r6/ac4-caption-2201-768.png)・[375](evidence/epic-0004-r6/ac4-caption-2201-375.png) |
| AC-5 | GPS つきの JPEG（35 N・139 E の Exif）を投稿し、保存された 4 つのファイルを取って `sharp` の `metadata()` と文字列 `Exif`・`GPS` で調べる（`exiftool` は使っていない） | PASS。元の JPEG は Exif を持つ。`orig`・`w320`・`w640`・`w1080` はどれも `metadata().exif` が無く、バイト列に `Exif`・`GPS` が無い | 投稿 [1280](evidence/epic-0004-r6/ac5-post-1280.png)・[768](evidence/epic-0004-r6/ac5-post-768.png)・[375](evidence/epic-0004-r6/ac5-post-375.png)、[保存された 4 つ](evidence/epic-0004-r6/ac5-stored-exif.txt) |
| AC-6 | CDP で遅延 400ms・400kbps、キャッシュ無しで投稿詳細を開き、`layout-shift` で CLS を測る。サーバーの HTML から OGP を読む | PASS。CLS は 1280px: 0、768px: 0、375px: 0.0003（0.1 以下）。`scrollWidth` は幅と同じ。HTML に `og:title`・`og:description`・`og:url`・`og:image`・`og:type`・`twitter:card` などが入る。コンソールのエラーと失敗した通信は下の表のとおり | 読み込み中 [1280](evidence/epic-0004-r6/ac6-loading-1280.png)・[768](evidence/epic-0004-r6/ac6-loading-768.png)・[375](evidence/epic-0004-r6/ac6-loading-375.png)、読み込み後 [1280](evidence/epic-0004-r6/ac6-loaded-1280.png)・[768](evidence/epic-0004-r6/ac6-loaded-768.png)・[375](evidence/epic-0004-r6/ac6-loaded-375.png)、[OGP のタグ](evidence/epic-0004-r6/ac6-og-meta.txt) |

### #80 の確認（ハイドレーション前に選んだファイル）

`/_next/static/chunks/**` の通信を止めて `/create` を開く（`html[data-hydrated]` が無く、一覧は 0 件、`input.files` に 2 つのファイル）。止めを外すと、一覧に 2 枚が入った（1 秒後も 2 枚で二重にならない）。止めた通信は 10 件。読み込み前の写真は、止めている間は画面が描画されず撮れなかった（5 秒で時間切れ。状態は [summary.json](evidence/epic-0004-r6/summary.json) の `s80` に記録: `hydrated` なし・`input.files` 2・一覧 0 件）。読み込み後 [1280](evidence/epic-0004-r6/s80-after-hydration-1280.png)・[768](evidence/epic-0004-r6/s80-after-hydration-768.png)・[375](evidence/epic-0004-r6/s80-after-hydration-375.png)。ただし 11 枚・10MB 超・アイコン選択の組み合わせは今回は未実行（前回 r5 で確かめた。コードは `src/shared/ui/files-picked-before-hydration.ts` で、`/create` の経路で通った）。

### キーボードで届くか

`/` の Tab 順は「本文へ移動 → ホーム → 検索 → 発見 → リール → メッセージ → 投稿 → 通知 → プロフィール → その他」（[summary.json](evidence/epic-0004-r6/summary.json)）。`/create` と投稿詳細の操作は、AC-1・AC-3 でフォーカスして操作でき、矢印キーで送れることを確かめた。投稿詳細の Tab の全順の記録は #6 の AC-7 にある。

## ブラウザの状態

| 画面・手順 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| サインアップ（A・B）、`/create`（空・入力済み・投稿）、投稿詳細、矢印キー、AC-4 の境界、AC-5 の投稿、AC-6、#80 | 0 | 各手順に `GET /api/notifications/stream` の `ERR_ABORTED`（画面の移動で開いたままの通知のストリームを切ったもの。状態 400 以上ではない） |
| プロフィールのグリッドとモーダル | 0 | 上のストリームと、グリッドのタイルの画像 `GET /media/…/w640.webp` の `ERR_ABORTED` 4 件（モーダルを開く・閉じる・新しいタブを開く間にブラウザが取り消した読み込み。状態 400 以上ではない） |
| 存在しない `/p/<id>`、削除した投稿の `/p/<id>`（想定した 404） | 各 1 件の `Failed to load resource … 404` | 想定した 404 の応答 |

コンソールの警告は全体で 0。

## 回帰

| 確認 | 結果 |
|---|---|
| CI（f008c1e） | run 47996998516 `success`（`completed`） |
| verify・回帰の E2E | 未実行（ADR-0097。CI が流した） |

## 見つけた問題

なし。
