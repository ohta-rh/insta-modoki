---
type: TestReport
title: EPIC #7 MVP の品質の総合試験（4 回目、PASS）
description: m4/phase3 の f008c1e で、EPIC #7 の 6 つの受け入れ条件を、AC-1・4・5・6 はヘッドレスの Google Chrome 158、AC-2・3 は ADR-0046 の計測でやり直した（ADR-0048・ADR-0097）。全て PASS。フィードの LCP は 1209ms、初期 JS は 161,491 バイトで上限 170,000 に近づいている。
tags: [epic-test]
---

# EPIC #7 MVP の品質の総合試験（4 回目）

## 対象

- EPIC: [#7](https://github.com/ohta-rh/insta-modoki/issues/7)（子 PBI #36・#45・#46・#132）
- 試験した commit: `f008c1e3b0f929fbe4624a0bc98c3d12abecec0a`（`origin/m4/phase3`、worktree のブランチ `epic-test/batch-b`）
- 日付: 2026-12-08
- スロット: 3（アプリ `http://localhost:3103`、`node scripts/heavy.mjs pnpm build` の後に `pnpm start`。ビルドの記録は「OpenNext build complete.」で終わる。終了コードは取っていない）
- OS: macOS 26.2（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（`browser.version()`）、ヘッドレス（`chromium.launch({ channel: 'chrome', headless: true })`、使い捨てのプロファイル。ADR-0096）
- 手前のアプリ（front-most app）: 実行の前 Slack、後 Slack（同じ。`osascript` で記録）
- やり直す理由: [ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md) / [ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)。前回: [epic-0007-mvp-quality-r3](epic-0007-mvp-quality-r3.md)
- `node scripts/retest-needed.mjs 5d90708 HEAD` の 1 行目: `239 個の製品のファイルが変わりました`（終了 1）
- CI（ADR-0097）: `gh run list --commit f008c1e3b0f929fbe4624a0bc98c3d12abecec0a --json databaseId,conclusion,status` → run 47996998516 `success`（`completed`）
- 4 つの EPIC を 1 回の依頼でまとめて試験した（バッチ B: #1・#4・#6・#7）。ビルドは 1 回。ブラウザの操作は `node scripts/heavy.mjs node .tmp_b/run.mjs …` の 1 本のスクリプトで、アプリはスクリプトが起動・停止した。2 回走らせた（1 回目は #1・#4・#6・#7、2 回目は試験スクリプトの誤りを直した後の #6・#7。下の「試験の進め方」）。この EPIC の AC-1・4・5・6 は 2 回目の実行のもの。AC-2・3 は、その後にスロットを `reset` し `seed:bench` を入れて `scripts/perf/run.mjs` を 2 回・`bundle.mjs` を 1 回流した（`node scripts/heavy.mjs node .tmp_b/perf.mjs`、同じビルド、同じ commit）
- データは全てサインアップの画面と UI の操作で作った（パスワードは実行時に生成し、記録していない）。`.env*`・`.dev.vars` は読んでいない

### 試験の進め方（共通）

- 手段は CDP の 1 本のスクリプト（`.tmp_b/` 以下。コミットしない）。幅は `page.setViewportSize` で 1280×900・768×1024・375×812。画面の写真は `page.screenshot` で直接 evidence に保存した。コンソールの error・warning、`pageerror`、`requestfailed`、状態 400 以上の応答を手順ごとに数えた（各 EPIC の `summary.json` の `health`。同じ実行の中で数えているので、後の EPIC の `summary.json` には前の EPIC の手順の数も入る）。
- 開発中の確認の実行（同じ commit、同じビルド）で、手前のアプリが Slack から Google Chrome に変わったことが 1 回あった。同じ条件で、Chrome が手前にある状態からヘッドレスの起動・ページを開く・閉じるを試したところ変わらなかった（Chrome は最初から手前だった）ため、利用者か同時に動く別のバッチの操作が原因と見ている（確かめていない）。報告に使う実行は 2 回とも前後とも Slack で同じ。
- 1 回目（#1・#4・#6・#7）で、試験スクリプトの誤りで #6 の 2 手順と #7 の 1 手順が落ちた。製品の不具合ではない: ① 通信を止める `page.route` を、登録時と別の関数で解除しようとして止めたままになった（キーボードのいいねが失敗した）、② ダイアログの検査に `[role="dialog"]` を使ったが、いいねした人の一覧はネイティブの `<dialog>` で属性が無い（フォーカスの外れと件数を誤判定）、③ mac で全選択に `Control+a` を使った。直して、スロットを `reset` し、#6・#7 だけを 2 回目として流し直した（この 2 EPIC の結果は 2 回目）。1 回目の失敗の写真（`FAIL-*.png`）と、1 回目に作った投稿の写真（`epic-0007-r4/ac4-_p_01a2544f_…-375.png`）は evidence に残っている（消す権限が無かった）。
- ファイルの確かめ方: bucket の一覧と `.dev.vars` は使わず、公開のメディアのオリジン（`http://insta-s3.web.localhost:3912`）から 4 つのファイル（orig・w320・w640・w1080）が取れるかで確かめた。

## 結果

PASS。AC-1〜AC-6 を全て満たした。性能は全て基準以内で、最後の行は 2 回とも `perf: OK`。余裕が小さいのは初期 JS（161,491 バイト、上限 170,000。前回 158,519 から +2,972）。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | `seed:demo`（SEED_DEMO_PASSWORD は実行時に生成）→ 間違ったパスワードでログイン（失敗の経路）→ `demo` でログイン → フィードとプロフィール。存在しないユーザーのプロフィール | PASS。シードは `seed: demo OK users=30 posts=300 media=473`。間違ったパスワードは `/accounts/login` のままで拒まれる。`demo` のフィードに記事 12 件・画像 25 枚。`/demo` のグリッドは 3 列（`311px 311px 311px`）、1 ページ目に 10 件、「10 投稿・10 フォロワー・20 フォロー中」。`link[rel=preload][as=image]` は、フィード（`/`）で 1 本（先頭の画像の LCP 用）、**プロフィールのグリッドで 0 本**（期待どおり）。存在しないユーザーは HTTP 404 | フィード [1280](evidence/epic-0007-r4/ac1-feed-1280.png)・[768](evidence/epic-0007-r4/ac1-feed-768.png)・[375](evidence/epic-0007-r4/ac1-feed-375.png)、プロフィール [1280](evidence/epic-0007-r4/ac1-profile-1280.png)・[768](evidence/epic-0007-r4/ac1-profile-768.png)・[375](evidence/epic-0007-r4/ac1-profile-375.png)、ログイン拒否 [1280](evidence/epic-0007-r4/ac1-login-refused-1280.png)・[768](evidence/epic-0007-r4/ac1-login-refused-768.png)・[375](evidence/epic-0007-r4/ac1-login-refused-375.png)、404 [1280](evidence/epic-0007-r4/ac1-unknown-profile-1280.png)・[768](evidence/epic-0007-r4/ac1-unknown-profile-768.png)・[375](evidence/epic-0007-r4/ac1-unknown-profile-375.png)、[seed-demo.txt](evidence/epic-0007-r4/seed-demo.txt) |
| AC-2 | `seed:bench`（`seed: bench OK users=1000 posts=10000`）の後に `PORT=3103 node scripts/perf/run.mjs` を 2 回 | PASS。Lighthouse は `/`・`/demo`・投稿詳細の全てで 100（90 以上）。LCP は 1 回目 1209・1214・1209ms、2 回目 1209・1206・1080ms（2500ms 以下）。CLS は最大 0.0016、INP 48ms・64ms（200ms 以下）。どちらも最後の行は `perf: OK`、rc=0 | [seed-bench.txt](evidence/epic-0007-r4/seed-bench.txt)、[perf1.txt](evidence/epic-0007-r4/perf1.txt)、[perf2.txt](evidence/epic-0007-r4/perf2.txt) |
| AC-3 | 同じ実行のフィード API 200 回と `node scripts/perf/bundle.mjs` | PASS。p95 は 47ms・53ms（300ms 以内）。初期 JS は gzip 161,491 バイト（実行内も `bundle.mjs` も。170,000 以内） | 同上、[bundle.txt](evidence/epic-0007-r4/bundle.txt) |
| AC-4 | 実 Chrome の `@axe-core/playwright`（wcag2a・2aa・21a・21aa・22aa）を幅 375px で、サインアップ・ログイン・ホーム・プロフィール・プロフィールの編集・投稿の作成・投稿詳細・フォロワーの一覧・投稿のモーダルの 9 つの状態に。`e2e/a11y.spec.ts` は回帰の E2E のため **未実行**（CI が流した） | PASS。9 つの状態全てで違反 0 件（重大・深刻だけでなく全ての影響度で 0）。「主要 8 画面」の全てを含む | 写真（375px）: ホーム [ac4-_-375](evidence/epic-0007-r4/ac4-_-375.png)、プロフィール [ac4-_demo-375](evidence/epic-0007-r4/ac4-_demo-375.png)、編集 [ac4-_accounts_edit-375](evidence/epic-0007-r4/ac4-_accounts_edit-375.png)、作成 [ac4-_create-375](evidence/epic-0007-r4/ac4-_create-375.png)、フォロワー [ac4-_demo_followers-375](evidence/epic-0007-r4/ac4-_demo_followers-375.png)、モーダル [ac4-modal-375](evidence/epic-0007-r4/ac4-modal-375.png)、サインアップ [ac4-_accounts_signup-375](evidence/epic-0007-r4/ac4-_accounts_signup-375.png)、ログイン [ac4-_accounts_login-375](evidence/epic-0007-r4/ac4-_accounts_login-375.png)、[summary.json（axe）](evidence/epic-0007-r4/summary.json) |
| AC-5 | 実 Chrome で、マウスを使わず Tab・Enter・文字入力・ファイル選択だけで、サインアップ → 投稿 → いいね → コメント。失敗の経路: 不正なメールアドレスと短いパスワードで Enter、空のコメント | PASS。不正な入力は「入力を確認してください」で `/accounts/signup` のまま。正しい入力で `/` → `/create` → `/p/<id>`、いいねは `aria-pressed=true`、空のコメントは「投稿」が無効、入力して送るとコメントが出る。信頼できる `mousedown`・`pointerdown`・`mouseup`・`click`（`detail>0`）は 0 回 | 誤り [1280](evidence/epic-0007-r4/ac5-signup-error-1280.png)・[768](evidence/epic-0007-r4/ac5-signup-error-768.png)・[375](evidence/epic-0007-r4/ac5-signup-error-375.png)、ホーム [1280](evidence/epic-0007-r4/ac5-home-1280.png)・[768](evidence/epic-0007-r4/ac5-home-768.png)・[375](evidence/epic-0007-r4/ac5-home-375.png)、投稿 [1280](evidence/epic-0007-r4/ac5-post-1280.png)・[768](evidence/epic-0007-r4/ac5-post-768.png)・[375](evidence/epic-0007-r4/ac5-post-375.png)、いいね [1280](evidence/epic-0007-r4/ac5-liked-1280.png)・[768](evidence/epic-0007-r4/ac5-liked-768.png)・[375](evidence/epic-0007-r4/ac5-liked-375.png)、コメント [1280](evidence/epic-0007-r4/ac5-commented-1280.png)・[768](evidence/epic-0007-r4/ac5-commented-768.png)・[375](evidence/epic-0007-r4/ac5-commented-375.png) |
| AC-6 | 実 Chrome の `reducedMotion: 'reduce'` と `'no-preference'` で、複数枚の投稿のカルーセルとプロフィールのグリッドから開くモーダル | PASS。reduce では `matchMedia('(prefers-reduced-motion: reduce)')` が true、カルーセルは `scroll-behavior: auto`、モーダルに動くアニメーションが無い。no-preference では `smooth`、モーダルに `post-modal-in`（0.15s）の動きがある | カルーセル reduce [1280](evidence/epic-0007-r4/ac6-carousel-reduce-1280.png)・[768](evidence/epic-0007-r4/ac6-carousel-reduce-768.png)・[375](evidence/epic-0007-r4/ac6-carousel-reduce-375.png)、no-preference [1280](evidence/epic-0007-r4/ac6-carousel-no-preference-1280.png)・[768](evidence/epic-0007-r4/ac6-carousel-no-preference-768.png)・[375](evidence/epic-0007-r4/ac6-carousel-no-preference-375.png)、モーダル reduce [1280](evidence/epic-0007-r4/ac6-modal-reduce-1280.png)・[768](evidence/epic-0007-r4/ac6-modal-reduce-768.png)・[375](evidence/epic-0007-r4/ac6-modal-reduce-375.png)、no-preference [1280](evidence/epic-0007-r4/ac6-modal-no-preference-1280.png)・[768](evidence/epic-0007-r4/ac6-modal-no-preference-768.png)・[375](evidence/epic-0007-r4/ac6-modal-no-preference-375.png) |

### キーボードで届くか

AC-5 のとおり、サインアップから投稿・いいね・コメントまでを、Tab（`tabTo`）・Enter・文字入力だけで完了した。ファイルの選択だけは `setInputFiles`（OS のファイル選択画面の代わり）。

## 性能の指標と 3 回目との差

| 指標 | 画面 | 3 回目（5d90708） | 今回の 1 回目 | 今回の 2 回目 | 基準 |
|---|---|---|---|---|---|
| lighthouseScore | `/` | 96 / 98 | 100 | 100 | 90 以上 |
| lcpMs | `/` | 2456 / 2129 | 1209 | 1209 | 2500 以下 |
| lcpMs | `/demo` | 1527 | 1214 | 1206 | 2500 以下 |
| lcpMs | 投稿詳細 | 1378〜1380 | 1209 | 1080 | 2500 以下 |
| cls | `/` | 0.0016 | 0.0016 | 0.0016 | 0.1 以下 |
| inpMs | `/` | 40 | 48 | 64 | 200 以下 |
| feedApiP95Ms | `GET /` | 38 | 47 | 53 | 300 以下 |
| initialJsGzipBytes | `/` | 158,519 | 161,491 | 161,491 | 170,000 以下 |

初期 JS は 3 回目より +2,972 バイト（+1.9%）。基準まで 8,509 バイトで、余裕が減り続けている。製品の不具合ではないが、次に JS を足す PBI は注意が要る。AC-2・3 の計測は Playwright 同梱の Chromium と Lighthouse（ADR-0046）で、利用者の画面には何も出ない。

## ブラウザの状態

| 画面・手順 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| ログイン（拒否・成功）、フィード、プロフィール、AC-4 の 9 つの状態、AC-5 のサインアップ・投稿・いいね・コメント、AC-6（reduce・no-preference） | 0 | 各手順に `GET /api/notifications/stream` の `ERR_ABORTED` が 1〜7 件（画面の移動で開いたままの通知のストリームを切ったもの。状態 400 以上ではない） |
| 存在しないユーザーのプロフィール（失敗の経路） | 1（想定した 404 の `Failed to load resource`） | 404 の応答 1 件 |

AC-2・3 の計測は、コンソールと通信の数を取っていない（ADR-0046 の計測）。

## 回帰

| 確認 | 結果 |
|---|---|
| CI（f008c1e） | run 47996998516 `success`（`completed`） |
| verify・回帰の E2E（`e2e/a11y.spec.ts`・`e2e/keyboard.spec.ts`・`e2e/reduced-motion.spec.ts`・`seed.int.test.ts`） | 未実行（ADR-0097。CI が流した） |

## 見つけた問題

なし（製品の不具合は無し）。試験スクリプトの誤りで 1 回目に 1 手順が落ちた経緯は「試験の進め方」のとおり。
