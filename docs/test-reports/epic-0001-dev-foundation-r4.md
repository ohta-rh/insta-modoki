---
type: TestReport
title: EPIC #1 開発基盤の総合試験（4 回目、PASS）
description: m4/phase3 の f008c1e で、EPIC #1 の 7 つの受け入れ条件をヘッドレスの Google Chrome とコマンドで確かめ直した（ADR-0048・ADR-0097）。全て PASS。ただし AC-1 の「5 項目」はナビの項目が増えて 6（下部）・8（サイド）になっている。
tags: [epic-test]
---

# EPIC #1 開発基盤の総合試験（4 回目）

## 対象

- EPIC: [#1](https://github.com/ohta-rh/insta-modoki/issues/1)（子 PBI #18・#19・#20・#22・#23・#24・#25・#72・#78・#83）
- 試験した commit: `f008c1e3b0f929fbe4624a0bc98c3d12abecec0a`（`origin/m4/phase3`、worktree のブランチ `epic-test/batch-b`）
- 日付: 2026-12-08
- スロット: 3（アプリ `http://localhost:3103`、`node scripts/heavy.mjs pnpm build` の後に `pnpm start`。ビルドの記録は「OpenNext build complete.」で終わる。終了コードは取っていない）
- OS: macOS 26.2（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（`browser.version()`）、ヘッドレス（`chromium.launch({ channel: 'chrome', headless: true })`、使い捨てのプロファイル。ADR-0096）
- 手前のアプリ（front-most app）: 実行の前 Slack、後 Slack（同じ。`osascript` で記録）
- やり直す理由: [ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md) / [ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)。前回: [epic-0001-dev-foundation-r3](epic-0001-dev-foundation-r3.md)
- `node scripts/retest-needed.mjs 4e8191b HEAD` の 1 行目: `457 個の製品のファイルが変わりました`（終了 1）
- CI（ADR-0097）: `gh run list --commit f008c1e3b0f929fbe4624a0bc98c3d12abecec0a --json databaseId,conclusion,status` → run 47996998516 `success`（`completed`）
- 4 つの EPIC を 1 回の依頼でまとめて試験した（バッチ B: #1・#4・#6・#7）。ビルドは 1 回。ブラウザの操作は `node scripts/heavy.mjs node .tmp_b/run.mjs …` の 1 本のスクリプトで、アプリはスクリプトが起動・停止した。2 回走らせた（1 回目は #1・#4・#6・#7、2 回目は試験スクリプトの誤りを直した後の #6・#7。下の「試験の進め方」）
- データは全てサインアップの画面と UI の操作で作った（パスワードは実行時に生成し、記録していない）。`.env*`・`.dev.vars` は読んでいない

### 試験の進め方（共通）

- 手段は CDP の 1 本のスクリプト（`.tmp_b/` 以下。コミットしない）。幅は `page.setViewportSize` で 1280×900・768×1024・375×812。画面の写真は `page.screenshot` で直接 evidence に保存した。コンソールの error・warning、`pageerror`、`requestfailed`、状態 400 以上の応答を手順ごとに数えた（各 EPIC の `summary.json` の `health`。同じ実行の中で数えているので、後の EPIC の `summary.json` には前の EPIC の手順の数も入る）。
- 開発中の確認の実行（同じ commit、同じビルド）で、手前のアプリが Slack から Google Chrome に変わったことが 1 回あった。同じ条件で、Chrome が手前にある状態からヘッドレスの起動・ページを開く・閉じるを試したところ変わらなかった（Chrome は最初から手前だった）ため、利用者か同時に動く別のバッチの操作が原因と見ている（確かめていない）。報告に使う実行は 2 回とも前後とも Slack で同じ。
- 1 回目（#1・#4・#6・#7）で、試験スクリプトの誤りで #6 の 2 手順と #7 の 1 手順が落ちた。製品の不具合ではない: ① 通信を止める `page.route` を、登録時と別の関数で解除しようとして止めたままになった（キーボードのいいねが失敗した）、② ダイアログの検査に `[role="dialog"]` を使ったが、いいねした人の一覧はネイティブの `<dialog>` で属性が無い（フォーカスの外れと件数を誤判定）、③ mac で全選択に `Control+a` を使った。直して、スロットを `reset` し、#6・#7 だけを 2 回目として流し直した（この 2 EPIC の結果は 2 回目）。1 回目の失敗の写真（`FAIL-*.png`）と、1 回目に作った投稿の写真（`epic-0007-r4/ac4-_p_01a2544f_…-375.png`）は evidence に残っている（消す権限が無かった）。
- ファイルの確かめ方: bucket の一覧と `.dev.vars` は使わず、公開のメディアのオリジン（`http://insta-s3.web.localhost:3912`）から 4 つのファイル（orig・w320・w640・w1080）が取れるかで確かめた。

## 結果

PASS。AC-1〜AC-7 を満たした。注意が 1 つ: AC-1 の本文は下部ナビ「5 項目」と書くが、現在は下部ナビ 6 項目（ホーム・発見・リール・投稿・通知・プロフィール）、サイドナビ 8 項目（ホーム・検索・発見・リール・メッセージ・投稿・通知・プロフィール）である。後の PBI（発見・リール・メッセージ）が意図して足した項目で（`git log` の `feat(nav): …`）、AC の狙い（375px は下部ナビ、768px 以上は左のサイドナビ、フッターの非公式の表記、エラー 0）は満たしている。EPIC の文面の更新を Director に提案する。AC-2 の「2 つの verify の同時実行」は ADR-0097 により流さず、CI の verify の成功と r2 の証拠で判定した（`未実行`）。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | ビルド済みのアプリを起動。未ログインで `/`（失敗の経路）、サインアップして `/` を 1280・768・375px で開く。固定の `nav` を矩形と computed style で調べる。Tab 順。`docker compose` のスタックと slot は準備済み | PASS（注意あり）。未ログインの `/` は `/accounts/login` に移る。1280px はサイドナビ（`position: sticky`、x=0、幅 244px、8 項目）、768px は幅 72px のアイコンのサイドナビ（8 項目）、375px は下部ナビ（`position: fixed`、y=762、高さ 50px、6 項目）。どの幅でもフッターに「学習目的の非公式プロジェクトです。Meta 社とは関係ありません。」。`scrollWidth` = `clientWidth`（1280・768・375）。Tab は「本文へ移動」→ ホーム → 検索 → 発見 → リール → メッセージ → 投稿 → 通知 → プロフィール → その他の順 | 未ログイン [1280](evidence/epic-0001-r4/ac1-visitor-redirect-1280.png)・[768](evidence/epic-0001-r4/ac1-visitor-redirect-768.png)・[375](evidence/epic-0001-r4/ac1-visitor-redirect-375.png)、1280 の画面 [1280](evidence/epic-0001-r4/ac1-home-w1280-1280.png)・[768](evidence/epic-0001-r4/ac1-home-w1280-768.png)・[375](evidence/epic-0001-r4/ac1-home-w1280-375.png)、768 の画面 [1280](evidence/epic-0001-r4/ac1-home-w768-1280.png)・[768](evidence/epic-0001-r4/ac1-home-w768-768.png)・[375](evidence/epic-0001-r4/ac1-home-w768-375.png)、375 の画面 [1280](evidence/epic-0001-r4/ac1-home-w375-1280.png)・[768](evidence/epic-0001-r4/ac1-home-w375-768.png)・[375](evidence/epic-0001-r4/ac1-home-w375-375.png)、[summary.json（nav・Tab 順）](evidence/epic-0001-r4/summary.json) |
| AC-2 | `node scripts/verify.mjs` の 2 つの同時実行は **未実行**（ADR-0097: verify を流さない）。CI の verify を見る | PASS（CI による）。run 47996998516（f008c1e）が `success`。同時実行の証拠は [r2](epic-0001-dev-foundation-r2.md) を引き継ぐ。このバッチの間、他の 2 つのバッチ（スロット 1・4）の build・verify・ブラウザ操作が `heavy.mjs` の順番待ちで並んで動いたが、これは AC-2 の試験ではない | [ac3-ci.txt](evidence/epic-0001-r4/ac3-ci.txt) |
| AC-3 | `gh run list --branch m4/phase3 --workflow ci.yml --commit f008c1e…` | PASS。`[{"conclusion":"success","databaseId":47996998516,"status":"completed"}]`（rc=0） | [ac3-ci.txt](evidence/epic-0001-r4/ac3-ci.txt) |
| AC-4 | 1 回目の使い捨て branch の実行を引き継ぐ（今回は branch を作っていない）。実行がまだあることと、`verify` に docs の検査が残ることを確かめた | PASS（引き継ぎ）。[44853230180](https://github.com/ohta-rh/insta-modoki/actions/runs/44853230180)（`ci-red-check`、落ちるテスト）と [44908875510](https://github.com/ohta-rh/insta-modoki/actions/runs/44908875510)（`ci-red-docs`、壊れたリンク）はどちらも `failure`。`scripts/verify.mjs` の steps に `docs`（`check-docs.mjs docs`）・`unit`・`e2e` が残り、`ci.yml` は `verify`・`perf` ジョブで `verify.mjs` を流す | [ac4-ci.txt](evidence/epic-0001-r4/ac4-ci.txt) |
| AC-5 | `node scripts/heavy.mjs pnpm exec vitest run src/shared/db/schema.int.test.ts -t "同じ利用者が同じ投稿に 2 回いいねすると拒まれる"` | PASS。`Tests  1 passed \| 43 skipped (44)`、`rc=0` | [ac5-named-test.txt](evidence/epic-0001-r4/ac5-named-test.txt) |
| AC-6 | Chrome の中で `fetch` して `/`・`/does-not-exist`・`/brand/favicon.svg`・`/nope.png`・`/favicon.ico`・`/_next/static/nope.js` のヘッダーを読む。差し込み: インラインの `<script>` と外部の `<script src>` を DOM に足す | PASS。6 つ全てに CSP（`frame-ancestors 'none'` を含む）・`X-Content-Type-Options: nosniff`・`Referrer-Policy: strict-origin-when-cross-origin`・`Permissions-Policy` が付く。差し込んだインラインのスクリプトは実行されず（`window.__bb_probe` は呼ばれない）、CSP 違反が 2 件コンソールに出てブロックされた。`e2e/security-headers.spec.ts` は回帰の E2E のため **未実行**（CI が流した） | [summary.json（headers・injection）](evidence/epic-0001-r4/summary.json) |
| AC-7 | [stack-selection.md](../research/stack-selection.md) の見出しを出す | PASS。8 つの層（アプリのフレームワーク・DB・ORM・認証・UI・テスト・ランタイムとパッケージ管理・画像の配信）の比較の節と、「AC-4」〜「AC-7」の節に workerd での試作の記録がある | [ac7-docs.txt](evidence/epic-0001-r4/ac7-docs.txt) |

## ブラウザの状態

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| 未ログインの `/`、サインアップ | 0 | 0 |
| `/`（1280・768・375px）、Tab 順 | 0 | 各 1 件の `GET /api/notifications/stream` の `net::ERR_ABORTED`（ログイン後の画面で開いたままの通知のストリームを、画面の移動・再読み込みで切ったもの。状態 400 以上ではなく、画面の表示は壊れていない。EPIC #7 の 3 回目の報告と同じ） |
| AC-6 の取得（わざと開いた 404 が 3 つ） | 4（わざと開いた 404 の `Failed to load resource`） | 取得の途中で画面が遷移して中断された `fetch` の `ERR_ABORTED`（サーバーの失敗ではない） |
| AC-6 の差し込み | 2（CSP 違反。わざと差し込んだ分） | 差し込んだ外部のスクリプト 1 件を含む中断 |

## 回帰

| 確認 | 結果 |
|---|---|
| CI（f008c1e） | run 47996998516 `success`（`completed`） |
| verify・回帰の E2E | 未実行（ADR-0097。CI が流した） |

## 見つけた問題

製品の不具合は なし。気づいた点（EPIC の文面の更新の提案）: AC-1 の「5 項目」は現在の 6（下部）・8（サイド）と合わない。
