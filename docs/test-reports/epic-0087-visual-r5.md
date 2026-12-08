---
type: TestReport
title: EPIC #87 見た目の総合試験（r5）
description: ADR-0048 のやり直し。f008c1e（m4/phase3）で、EPIC #87 の 11 の受け入れ条件と長い文字の確認を 375・1024・1280px のヘッドレスの Google Chrome 158 でやり直した。466 の測定が全て通り、PASS。グリッドの画像の preload のリンクは 0 本。
tags: [epic-test]
---

# EPIC #87 見た目の総合試験（r5）

## 対象

- EPIC: [#87](https://github.com/ohta-rh/insta-modoki/issues/87)。過去: [r4](epic-0087-visual-r4.md)（340dff7、PASS）
- 試験した commit: `f008c1e`（`origin/m4/phase3`、ブランチ `epic-test/batch-c`）
- 日付: 2026-12-08。スロット: 4（`http://localhost:3104`、本番ビルド `pnpm build` → Playwright の `webServer` が `pnpm start --test-scheduled --var E2E_HARNESS:1 --var APP_ENV:local`。空のスロットから）。pnpm 12.18.0
- OS: macOS 26.2（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（`browser.version()`）、**ヘッドレス**（`channel: 'chrome'`、`headless: true`、使い捨てのプロファイル。[pw.config.ts.txt](evidence/epic-0009-r3/pw.config.ts.txt)）
- 手前のアプリ（front-most app）: 手順の前 `Slack`、後 `Slack`（同じ）。窓は出ていない
- CI（回帰の証拠、[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）: `gh run list --commit f008c1e3b0f929fbe4624a0bc98c3d12abecec0a --json databaseId,conclusion,status` → 実行 47996998516 `success`（`completed`）。verify と回帰の E2E はこの回で流していない
- 前回: r4（試験した commit `340dff7`）。`node scripts/retest-needed.mjs 340dff7 HEAD` の最初の行: `retest-needed: 241 個の製品のファイルが変わりました`（rc=1: 製品のコードが変わった）
- 操作の手段: `@playwright/test` の実行器に `channel: 'chrome'`・`headless: true` を設定し、`node scripts/heavy.mjs pnpm exec playwright test -c .tmp_c/pw.config.ts <手順>` で流した（verify の鍵の下）。手順の台本は証拠のディレクトリに `.txt` で置いた。アプリは EPIC ごとの実行のたびに起こし直した（台本の修正の繰り返しのため、1 回の起動にはまとめていない）。ビルドは 1 回（`node scripts/heavy.mjs pnpm build`、rc=0）。幅は 1280×800・768×1024・375×812（`setViewportSize`）
- 手順は r4 と同じ台本（[epic87.spec.ts.txt](evidence/epic-0087-r5/epic87.spec.ts.txt)。r4 から、グリッドの `link[rel=preload][as=image]` の数え上げを足し、投稿の入力欄の探し方から新しい無関係のラジオ入力を除いた。次の「試験の道具」を参照）。画面は 1280×800・1024×768・375×812。寸法は `getBoundingClientRect`・`getComputedStyle`、axe は `@axe-core/playwright`（wcag2a・2aa・21a・21aa・22aa）。44×44 の測る範囲は `main a, main button, aside a, aside button, button, [role=button], input, select, textarea, [role=tab], nav a`
- データ: アプリ自身の E2E ハーネス（利用者 10 人、投稿 36 件、自分の投稿 14 件、ストーリー 7 件、通知 3 件、長いコメントと返信）。長い文字の確認用に 30 字の名前の著者・おすすめの候補を足した
- 記録: [r5-results.json](evidence/epic-0087-r5/r5-results.json)（測定 466 行、不合格 0）、[r5-a11y.json](evidence/epic-0087-r5/r5-a11y.json)（axe・44px を 85 回。測った要素は延べ 4,724。axe の重大・深刻な違反 0、44px 未満 0）

## 結果

PASS。11 の AC が全て満たされ、長い文字の確認（30 字の名前・200 字のファイル名）も満たされた。

### 試験の道具の不具合（製品ではない）

1 回目の実行で、AC-2 の「いいね数・キャプション・コメント入力の並び」の 1 件（1280px）が不合格になった（`inputY` が 0）。原因は台本の探し方で、カードの中の最初の `input` が、幅 0・非表示の `type=radio`（新しく足されたカード内の部品。プローブで確認: 幅 0 の radio が 4 つ、hidden が 9 つ、そのあとに本当のコメントの `type=text`）に当たったこと。探し方から radio を除いて同じ台本を流し直し、全て通った（この報告の数字は流し直しのもの）。

## 受け入れ条件

測った値は ±1px で参照・各 PBI の決めた値と比べた（実測値は `r5-results.json`）。写真は `evidence/epic-0087-r5/`（`<AC>-<手順>-<幅>.png`）。各行の写真は 1280・1024・375px の 3 枚（幅を `-1280`・`-1024`・`-375` に替える。1024 は台本の幅で、ファイル名は 1024）。

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | ホームを 3 幅で開く。「その他」を開く。存在しない URL（失敗の経路） | PASS（14 測定）。ナビ 244px（1280）・72px（1024）、375px は下部タブ 50px・上部バー 45px。今の項目は塗りつぶしの SVG 1 つで線 0px。「その他」にプロフィールの編集とログアウト。存在しない URL は 404、axe 0 | [AC-1-home-nav](evidence/epic-0087-r5/AC-1-home-nav-1280.png)、[AC-1-more-menu](evidence/epic-0087-r5/AC-1-more-menu-1280.png)、[AC-1-not-found](evidence/epic-0087-r5/AC-1-not-found-1280.png) |
| AC-2 | ホームのカードを測る。空のコメント（失敗の経路） | PASS（32 測定）。14px/18px・黒、罫線 `rgb(219,219,219)`、フィードの列・カード 470px（375px は 375px）、カードの間 20px、名前 600・時刻・その他の操作、いいね数は操作の列の下、最下にコメントの入力、「続きを読む」は 2 行。1280px は右の列 319px・中央から 64px、1024px 以下は出ない。空のコメントは送れない | [AC-2-home](evidence/epic-0087-r5/AC-2-home-1280.png) |
| AC-3 | ストーリーの列、1280px で「次へ」、存在しない人（失敗の経路） | PASS（16 測定）。輪 66px・アバター 56px・名前 12px・列の下 24px・未読は自前のグラデーション。1280px で scrollLeft が増える。存在しない人は 404 | [AC-3-tray](evidence/epic-0087-r5/AC-3-tray-1280.png)、[AC-3-tray-next](evidence/epic-0087-r5/AC-3-tray-next-1280.png)、[AC-3-viewer](evidence/epic-0087-r5/AC-3-viewer-1280.png)、[AC-3-story-missing](evidence/epic-0087-r5/AC-3-story-missing-1280.png) |
| AC-4 | 自分と他人のプロフィール、存在しない人（失敗の経路） | PASS（54 測定）。中身 935px（375px は 375px）、ユーザー名 20px/400、数の行 16px・単位 `rgb(115,115,115)`・間 40px、375px は 3 等分で単位は 1 行、タブは SVG、タイル 3:4・隙間 1px。グリッドの `link[rel=preload][as=image]` は 0 本（3 幅、自分・他人） | [AC-4-own](evidence/epic-0087-r5/AC-4-own-1280.png)、[AC-4-other](evidence/epic-0087-r5/AC-4-other-1280.png)、[AC-4-not-found](evidence/epic-0087-r5/AC-4-not-found-1280.png) |
| AC-5 | 投稿の画面とモーダル、× で閉じる | PASS（23 測定）。1024px 以上は写真 480×600px・右の列 335px、375px は 1 列。モーダルは暗い背景・× 44×44px で閉じて元のプロフィールに戻る | [AC-5-post-page](evidence/epic-0087-r5/AC-5-post-page-1280.png)、[AC-5-modal](evidence/epic-0087-r5/AC-5-modal-1280.png) |
| AC-6 | 1280・1024px で「検索」「通知」、3 つの閉じ方、直接のリンク、検索の 0 件（失敗・空の経路） | PASS（42 測定）。URL は `/` のまま、ナビ 72px、パネル x=72・幅 397px。Esc・外・同じ項目で閉じる。通知は期間の見出し。`/notifications`・`/explore/search` の直接は今のページ。375px の「通知」はページへ移る。0 件の文言はパネルとページの両方で出る | [AC-6-search](evidence/epic-0087-r5/AC-6-search-1280.png)、[AC-6-notif](evidence/epic-0087-r5/AC-6-notif-1280.png)、[AC-6-search-empty-panel](evidence/epic-0087-r5/AC-6-search-empty-panel-1280.png)、[AC-6-notifications-page](evidence/epic-0087-r5/AC-6-notifications-page-1280.png)、[AC-6-search-page](evidence/epic-0087-r5/AC-6-search-page-1280.png)、[AC-6-search-empty](evidence/epic-0087-r5/AC-6-search-empty-1280.png)、[AC-6-search-result](evidence/epic-0087-r5/AC-6-search-result-1280.png) |
| AC-7 | 「投稿」で選ぶ・切り取り・キャプション・シェア。画像でないファイル（失敗の経路）。`/create` 直接 | PASS（15 測定）。モーダル（URL `/create`）で 3 段を進めて `/p/<id>` に投稿できた（3 幅）。`x.txt` は先へ進まず理由が出る、axe 0。`/create` 直接は 1 ページのフォーム | [AC-7-step0-select](evidence/epic-0087-r5/AC-7-step0-select-1280.png)、[AC-7-step1-crop](evidence/epic-0087-r5/AC-7-step1-crop-1280.png)、[AC-7-step2-caption](evidence/epic-0087-r5/AC-7-step2-caption-1280.png)、[AC-7-shared](evidence/epic-0087-r5/AC-7-shared-1280.png)、[AC-7-bad-file](evidence/epic-0087-r5/AC-7-bad-file-1280.png)、[AC-7-direct-create](evidence/epic-0087-r5/AC-7-direct-create-1280.png) |
| AC-8 | ログインと登録、公開のプロフィールと投稿（訪問者）。誤ったログイン（失敗の経路） | PASS（34 測定）。ログイン 1280px は左右 2 分・フォーム 536px・入力 60px・角丸 16px・丸い端のボタン、登録は 560px の 1 列、公開ページは 60px の上部バー（ロゴ・ログイン・新しいアカウントを作成）でナビなし。誤りは alert、axe 0 | [AC-8-login](evidence/epic-0087-r5/AC-8-login-1280.png)、[AC-8-login-error](evidence/epic-0087-r5/AC-8-login-error-1280.png)、[AC-8-signup](evidence/epic-0087-r5/AC-8-signup-1280.png)、[AC-8-signup-empty-submit](evidence/epic-0087-r5/AC-8-signup-empty-submit-1280.png)、[AC-8-public-profile](evidence/epic-0087-r5/AC-8-public-profile-1280.png)、[AC-8-public-post](evidence/epic-0087-r5/AC-8-public-post-1280.png) |
| AC-9 | 発見とタグ | PASS（15 測定）。グリッド 935px・3 列・3:4。検索の入口は 375px だけ。空のタグは axe 0。グリッドの `link[rel=preload][as=image]` は 0 本（3 幅） | [AC-9-explore](evidence/epic-0087-r5/AC-9-explore-1280.png)、[AC-9-tag-empty](evidence/epic-0087-r5/AC-9-tag-empty-1280.png) |
| AC-10 | 全ての画面と重ねた画面で axe、44×44、フォーカスの輪郭、視差効果を減らす設定 | PASS（192 測定）。axe の重大・深刻 0 件（85 回）、44×44 未満 0（測った要素 4,724）、Tab 60 回＋Shift+Tab 14 回で輪郭 2px 以上、ナビの全項目にキーボードで届く。視差効果を減らす設定でホーム・その他・パネル・作成・投稿のモーダルの動きは 0 秒 | [AC-10-focus-ring](evidence/epic-0087-r5/AC-10-focus-ring-1280.png) |
| AC-11 | ブランド | PASS（18 測定）。参照の名前・ロゴは出ない（注記を除く）。フッターに非公式の注記。ログインの主のボタン `rgb(79,70,200)`（`#4F46C8`）。ストーリーの輪は自前のグラデーション（`#0BB8A9`・`#2B6CF6`・`#4F46C8`） | [AC-11-brand-footer](evidence/epic-0087-r5/AC-11-brand-footer-1280.png)、[AC-11-brand-home](evidence/epic-0087-r5/AC-11-brand-home-1280.png) |
| AC-LT | 30 字の名前（フィード・投稿の画面・おすすめ）と 200 字のファイル名（作成のモーダル）、375px・1280px | PASS（11 測定）。名前の右端はカード・列の中、44×44 以上、`scrollWidth` ≤ 375、本文の最初の文字は名前と重ならない。200 字のファイル名の行はモーダルに収まる | [AC-LT-aside-long-name](evidence/epic-0087-r5/AC-LT-aside-long-name-1280.png)（375px は `AC-LT-feed-long-name-375` ほか） |

## ブラウザの状態

[r5-results.json](evidence/epic-0087-r5/r5-results.json) の `health`。

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| 全ての画面（ホーム、プロフィール、投稿、パネル、作成、ログイン、発見、キーボード、視差効果、長い文字） | 0（404 の起こした分を除く） | 0（下の配信の中断を除く） |
| 失敗の経路（存在しない URL・人・ストーリー・プロフィール。3 幅） | `Failed to load resource: 404` 24 件（起こした分） | 404 応答（同数） |
| 全ての画面 | 0 | `/api/notifications/stream` の `net::ERR_ABORTED` 62 件（遷移で中断した通知の配信。アプリの失敗ではない） |

`link[rel=preload][as=image]` の数（グリッドの画面。期待は 0）: プロフィール（自分・他人）と発見の 1280・1024・375px の 9 か所全て 0。

## 回帰

| 確認 | 結果 |
|---|---|
| CI 実行 47996998516（f008c1e） | `success`（`completed`）。verify（`src/shared/ui/brand.test.ts` を含む）と回帰の E2E（`a11y.spec.ts`・`keyboard.spec.ts`・`reduced-motion.spec.ts`）はこの回で流していない |

## 見つけた問題

なし。
