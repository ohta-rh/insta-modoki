---
type: TestReport
title: EPIC #10 発見の総合試験（3 回目）
description: m4/phase3 の 546e983 で、EPIC #10 の 5 つの受け入れ条件を実ブラウザ（Google Chrome）で再び確かめた。画面タイトル・フッター（#29）、ブロック（#64/#105）、非公開アカウント（#66）が入ったあとでも、公開アカウントで全て満たし PASS。
tags: [epic-test]
---

# EPIC #10 発見の総合試験（3 回目）

## 対象

- EPIC: [#10](https://github.com/ohta-rh/insta-modoki/issues/10)（子 PBI #48 ユーザー検索・#49 ハッシュタグ・#57 発見タブ）。[2 回目](epic-0010-discovery-r2.md)（`80aa192`、PASS）のあとに、全画面のタイトルとフッター（#29）、ブロックによる検索・タグ・発見からの除外（#64/#105）、非公開アカウントの投稿のタグ・発見からの除外（#66）が入ったため、[ADR-0048](../adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md) により再試験した。
- 試験した commit: `546e983`（統合ブランチ `m4/phase3`、ブランチ `epic-test/10-r3`）
- 日付: 2026-12-08
- スロット: 4（`http://localhost:3104`、`pnpm build` → `PORT=3104 pnpm start --test-scheduled --var E2E_HARNESS:1 --var APP_ENV:local`、`slot reset 4` で空にしてから）
- OS: macOS 26.2
- ブラウザ: Google Chrome 158.0.8127.108（画面あり）
- 操作の手段: chrome-devtools の MCP は `list_pages` が 2 回とも失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。そのため [ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり、Playwright の `channel: 'chrome'`・`headless: false` で起動した使い捨てのプロファイルの Chrome を操作した。利用者ごとに別の文脈を使った。幅は 1280（高さ 900）・768（1024）・375（812）。
- データ: 利用者 `sora` はサインアップ画面で作り、投稿 2 件（`朝の散歩 #Tokyo`・`夜景 #ＴＯＫＹＯ`）は作成画面から画像を選んで投稿した。ほかの利用者・投稿・いいね・タグ・フォローは、アプリ自身の E2E ハーネス `/e2e-harness/db`（ADR-0041）で入れた。`mei`・`ken` はハーネスで作ったセッションで操作し、非公開のスイッチ・フォローの承認・ブロックは画面から行った。パスワードは実行時に生成し、どこにも書いていない。
- 項目ごとのデータ・axe・タイトル・ブラウザの状態: [summary.json](evidence/epic-0010-r3/summary.json)。試験の途中で 2 回、手順側の誤り（ハーネスのいいね上限 50 を超えた、ブロックのボタンが「その他のオプション」の中にあるのを見落とした）で止まったため、スロットを空にして最初からやり直し、3 回目の全手順が通った。以下は 3 回目の記録。

## 結果

PASS。AC-1〜AC-5 を公開アカウントで全て満たした。ブロックと非公開アカウントの変更は意図どおりに画面に効いている（「ほかの変更の影響」）。コンソールのエラー・警告と失敗した通信は、失敗の経路のために起こした分・通知の SSE の中断・ハーネスの投稿に実ファイルが無いことで起きる画像の読み込み失敗を除いて 0。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 | 利用者 `haru`（Haru）・`hana`・`shiori`（Haru Fan）・`a_b`・`axb`・表示名 `100%` の `pctuser`・`mio` を用意し、`/explore/search` で「ha」を入力して `haru` を選ぶ。`100%`・`%`・`a_`・`_`・`\` を入力。失敗の経路: 一致なし・空白だけ+Enter・31 字 | PASS。候補は `hana`・`haru`・`shiori` で `mio` は出ず、`haru` を選ぶと `/haru` に移る。「100%」と「%」は `pctuser` だけ（全員にならない）、「a_」は `a_b` だけで `axb` は出ない、「_」は `a_b` だけ（`_` を含む名前だけ）、「\」は 0 件。一致なしは「一致するユーザーはいません」、空白+Enter は検索ページ `?q=` に移り候補は出ずエラーも出ない、31 字は 30 字で止まる | 空 [1280](evidence/epic-0010-r3/ac1-search-empty-1280.png)、[768](evidence/epic-0010-r3/ac1-search-empty-768.png)、[375](evidence/epic-0010-r3/ac1-search-empty-375.png)、「ha」 [1280](evidence/epic-0010-r3/ac1-ha-candidates-1280.png)、[768](evidence/epic-0010-r3/ac1-ha-candidates-768.png)、[375](evidence/epic-0010-r3/ac1-ha-candidates-375.png)、/haru [1280](evidence/epic-0010-r3/ac1-haru-profile-1280.png)、[768](evidence/epic-0010-r3/ac1-haru-profile-768.png)、[375](evidence/epic-0010-r3/ac1-haru-profile-375.png)、100% [1280](evidence/epic-0010-r3/ac1-percent-100pct-1280.png)、[768](evidence/epic-0010-r3/ac1-percent-100pct-768.png)、[375](evidence/epic-0010-r3/ac1-percent-100pct-375.png)、% [1280](evidence/epic-0010-r3/ac1-percent-only-1280.png)、[768](evidence/epic-0010-r3/ac1-percent-only-768.png)、[375](evidence/epic-0010-r3/ac1-percent-only-375.png)、a_ [1280](evidence/epic-0010-r3/ac1-underscore-a_-1280.png)、[768](evidence/epic-0010-r3/ac1-underscore-a_-768.png)、[375](evidence/epic-0010-r3/ac1-underscore-a_-375.png)、_ [1280](evidence/epic-0010-r3/ac1-underscore-only-1280.png)、[768](evidence/epic-0010-r3/ac1-underscore-only-768.png)、[375](evidence/epic-0010-r3/ac1-underscore-only-375.png)、\\ [1280](evidence/epic-0010-r3/ac1-backslash-none-1280.png)、[768](evidence/epic-0010-r3/ac1-backslash-none-768.png)、[375](evidence/epic-0010-r3/ac1-backslash-none-375.png)、一致なし [1280](evidence/epic-0010-r3/ac1-nomatch-1280.png)、[768](evidence/epic-0010-r3/ac1-nomatch-768.png)、[375](evidence/epic-0010-r3/ac1-nomatch-375.png)、空白+Enter [1280](evidence/epic-0010-r3/ac1-empty-query-1280.png)、[768](evidence/epic-0010-r3/ac1-empty-query-768.png)、[375](evidence/epic-0010-r3/ac1-empty-query-375.png)、31 字 [1280](evidence/epic-0010-r3/ac1-too-long-1280.png)、[768](evidence/epic-0010-r3/ac1-too-long-768.png)、[375](evidence/epic-0010-r3/ac1-too-long-375.png) |
| AC-2 | `sora` が作成画面から「朝の散歩 #Tokyo」「夜景 #ＴＯＫＹＯ」を投稿。別の利用者の「昼ごはん #TOKYO #cafe」「別の街 #osaka」をハーネスで入れる。投稿詳細で `#Tokyo`・`#ＴＯＫＹＯ` を押し、`/explore/tags/` の `TOKYO`・全角・`Tokyo` を直接開く。失敗の経路: 投稿前のタグ・空白入りのタグ | PASS。どちらのリンクも `/explore/tags/tokyo` に移り、同じ 3 件が新しい順（夜景 → 朝の散歩 → 昼ごはん）。直接開く 3 通りも同じ一覧。osaka は 1 件だけで tokyo に混ざらない。投稿前のタグと空白入りは 404 | 投稿前 404 [1280](evidence/epic-0010-r3/ac2-unknown-tag-404-1280.png)、[768](evidence/epic-0010-r3/ac2-unknown-tag-404-768.png)、[375](evidence/epic-0010-r3/ac2-unknown-tag-404-375.png)、投稿詳細 [1280](evidence/epic-0010-r3/ac2-post-detail-caption-1280.png)、[768](evidence/epic-0010-r3/ac2-post-detail-caption-768.png)、[375](evidence/epic-0010-r3/ac2-post-detail-caption-375.png)、全角の投稿詳細 [1280](evidence/epic-0010-r3/ac2-post-detail-fullwidth-1280.png)、[768](evidence/epic-0010-r3/ac2-post-detail-fullwidth-768.png)、[375](evidence/epic-0010-r3/ac2-post-detail-fullwidth-375.png)、タグのページ [1280](evidence/epic-0010-r3/ac2-tag-tokyo-1280.png)、[768](evidence/epic-0010-r3/ac2-tag-tokyo-768.png)、[375](evidence/epic-0010-r3/ac2-tag-tokyo-375.png)、osaka [1280](evidence/epic-0010-r3/ac2-tag-osaka-1280.png)、[768](evidence/epic-0010-r3/ac2-tag-osaka-768.png)、[375](evidence/epic-0010-r3/ac2-tag-osaka-375.png)、空白入り 404 [1280](evidence/epic-0010-r3/ac2-bad-tag-404-1280.png)、[768](evidence/epic-0010-r3/ac2-bad-tag-404-768.png)、[375](evidence/epic-0010-r3/ac2-bad-tag-404-375.png) |
| AC-3 | 空の状態で `/explore`。ハーネスで、フォロー外の人気の投稿（いいね 30・12・5）、7 日前まであと 10 分（4）、8 日前（50）、自分の投稿（45）、`sora` がフォローした `yui` の投稿（35）、いいね 1 の 24 件を入れて開き、「さらに表示」まで読む。失敗の経路: 空・続きの通信を `abort` | PASS。空は「まだ人気の投稿がありません」。先頭は 30 → 12 → 5 → 4 の順、1 ページ目 24 件・続きで 28 件（重複 0）。8 日前・自分・フォロー中の人の投稿は無い。1 番目のタイルは 30 いいねの投稿を開き、戻ると `/explore`。続きの失敗は「読み込めませんでした」で 24 件のまま、通信を戻して「もう一度読み込む」で続きが出る | 空 [1280](evidence/epic-0010-r3/ac3-empty-1280.png)、[768](evidence/epic-0010-r3/ac3-empty-768.png)、[375](evidence/epic-0010-r3/ac3-empty-375.png)、上位 [1280](evidence/epic-0010-r3/ac3-explore-top-1280.png)、[768](evidence/epic-0010-r3/ac3-explore-top-768.png)、[375](evidence/epic-0010-r3/ac3-explore-top-375.png)、28 件 [1280](evidence/epic-0010-r3/ac3-explore-all-bottom-1280.png)、[768](evidence/epic-0010-r3/ac3-explore-all-bottom-768.png)、[375](evidence/epic-0010-r3/ac3-explore-all-bottom-375.png)、タイルを開く [1280](evidence/epic-0010-r3/ac3-tile-opened-1280.png)、[768](evidence/epic-0010-r3/ac3-tile-opened-768.png)、[375](evidence/epic-0010-r3/ac3-tile-opened-375.png)、続きの失敗 [1280](evidence/epic-0010-r3/ac3-loadmore-failed-1280.png)、[768](evidence/epic-0010-r3/ac3-loadmore-failed-768.png)、[375](evidence/epic-0010-r3/ac3-loadmore-failed-375.png) |
| AC-4 | 未ログインの新しい文脈で `/explore`・`/explore/search`・`/explore/tags/tokyo`・`/explore/search?q=ha`・全角のタグの URL を開く | PASS。5 つとも `/accounts/login`（タイトル「ログイン \| Mado」）に移る | /explore [1280](evidence/epic-0010-r3/ac4-explore-redirect-1280.png)、[768](evidence/epic-0010-r3/ac4-explore-redirect-768.png)、[375](evidence/epic-0010-r3/ac4-explore-redirect-375.png)、/explore/search [1280](evidence/epic-0010-r3/ac4-search-redirect-1280.png)、[768](evidence/epic-0010-r3/ac4-search-redirect-768.png)、[375](evidence/epic-0010-r3/ac4-search-redirect-375.png)、/explore/tags/tokyo [1280](evidence/epic-0010-r3/ac4-tag-redirect-1280.png)、[768](evidence/epic-0010-r3/ac4-tag-redirect-768.png)、[375](evidence/epic-0010-r3/ac4-tag-redirect-375.png) |
| AC-5 | キーボードだけで検索（Tab → 「ha」→ ↓ ↓ ↑ → Enter、Escape）・投稿詳細の `#Tokyo`（Tab → Enter）・発見の 2 番目のタイル（Tab → Enter）と「さらに表示」（Tab → Enter）・375px の「検索」のリンク（Tab → Enter）。axe（WCAG 2.2 AA）を 5 画面 × 2 幅 | PASS。矢印で候補が動き（`aria-activedescendant` が `hana`）、Escape で閉じ、Enter で `haru` のプロフィールに移る。他の操作も Tab と Enter だけでできる。axe は検索（候補つき）・投稿詳細・タグ・発見・ホームの 5 画面 × 2 幅（1280・375）で違反 0 件（重大・深刻だけでなく全て） | 矢印で選択中 [1280](evidence/epic-0010-r3/ac5-search-arrow-active-1280.png)、[768](evidence/epic-0010-r3/ac5-search-arrow-active-768.png)、[375](evidence/epic-0010-r3/ac5-search-arrow-active-375.png)、タグのリンク [1280](evidence/epic-0010-r3/ac5-tag-link-focused-1280.png)、[768](evidence/epic-0010-r3/ac5-tag-link-focused-768.png)、[375](evidence/epic-0010-r3/ac5-tag-link-focused-375.png)、タイル [1280](evidence/epic-0010-r3/ac5-explore-tile-focused-1280.png)、[768](evidence/epic-0010-r3/ac5-explore-tile-focused-768.png)、[375](evidence/epic-0010-r3/ac5-explore-tile-focused-375.png)、ホーム [1280](evidence/epic-0010-r3/home-1280.png)、[768](evidence/epic-0010-r3/home-768.png)、[375](evidence/epic-0010-r3/home-375.png) |

### キーボードで届くか

[summary.json](evidence/epic-0010-r3/summary.json) の `tabOrder`（1280px。375px の検索のリンクだけ 375px）。検索の入力欄は 11 回目の Tab、投稿詳細の `#Tokyo` のリンクは 20 回目、発見の 2 番目のタイルは 12 回目、「さらに表示」はタイル 24 個のあとで届く。375px では発見の「検索」のリンクに Tab 4 回で届く。

## ほかの変更の影響（記録）

EPIC の AC は公開アカウントで判定した。EPIC のスコープ（「含まない: 非公開アカウントとブロックした相手の除外（#66 と #64）」）は、その後の意図した変更で古くなっている。ブロックは `e2e/block-everywhere.spec.ts`（「ブロックすると、発見・ハッシュタグ・ストーリー・通知・DM から相手が見えなくなる」）、非公開は `e2e/private-account.spec.ts` が固めており、どちらも今回の回帰で通った。今の意図した動きで判定し、画面で次のとおり確かめた。

| 変更 | 操作 | 画面の動き | エビデンス |
|---|---|---|---|
| #66 非公開 | `mei`（いいね 48 の投稿に `#tokyo`）を画面で非公開にし、フォローしていない `sora` で見る | 発見・`/explore/tags/tokyo` から `mei` の投稿は消える（公開の `ken` の投稿は残る）。検索には `mei Mei` が出る。プロフィールは「1 投稿 0 フォロワー 0 フォロー中」と名前・「フォローをリクエスト」・鍵の案内が出て、写真は出ない。`sora` がリクエストして `mei` が承認すると、タグのページに `mei` の投稿が出る（発見には、フォロー中の人の投稿は元からの仕様で出ない） | 発見（前） [1280](evidence/epic-0010-r3/x-explore-before-1280.png)、[768](evidence/epic-0010-r3/x-explore-before-768.png)、[375](evidence/epic-0010-r3/x-explore-before-375.png)、タグ（前） [1280](evidence/epic-0010-r3/x-tag-before-1280.png)、[768](evidence/epic-0010-r3/x-tag-before-768.png)、[375](evidence/epic-0010-r3/x-tag-before-375.png)、非公開・発見 [1280](evidence/epic-0010-r3/x-private-explore-1280.png)、[768](evidence/epic-0010-r3/x-private-explore-768.png)、[375](evidence/epic-0010-r3/x-private-explore-375.png)、非公開・タグ [1280](evidence/epic-0010-r3/x-private-tag-1280.png)、[768](evidence/epic-0010-r3/x-private-tag-768.png)、[375](evidence/epic-0010-r3/x-private-tag-375.png)、非公開・検索 [1280](evidence/epic-0010-r3/x-private-search-1280.png)、[768](evidence/epic-0010-r3/x-private-search-768.png)、[375](evidence/epic-0010-r3/x-private-search-375.png)、非公開・プロフィール [1280](evidence/epic-0010-r3/x-private-profile-1280.png)、[768](evidence/epic-0010-r3/x-private-profile-768.png)、[375](evidence/epic-0010-r3/x-private-profile-375.png)、承認後・タグ [1280](evidence/epic-0010-r3/x-private-approved-tag-1280.png)、[768](evidence/epic-0010-r3/x-private-approved-tag-768.png)、[375](evidence/epic-0010-r3/x-private-approved-tag-375.png) |
| #64/#105 ブロック | `sora` が `ken`（いいね 49 の投稿に `#tokyo`）を「その他のオプション」→「ブロック」→ 確認ダイアログ →「ブロックする」でブロック | `sora` の検索・タグ・発見から `ken` の投稿と人が消える。`ken` の側でも、`sora` は検索に出ず、`sora` の投稿はタグ（2 件）・発見（1 件を確認）から消える（互いに見えない） | 確認 [1280](evidence/epic-0010-r3/x-block-dialog-1280.png)、[768](evidence/epic-0010-r3/x-block-dialog-768.png)、[375](evidence/epic-0010-r3/x-block-dialog-375.png)、自分のタグ [1280](evidence/epic-0010-r3/x-block-tag-1280.png)、[768](evidence/epic-0010-r3/x-block-tag-768.png)、[375](evidence/epic-0010-r3/x-block-tag-375.png)、自分の発見 [1280](evidence/epic-0010-r3/x-block-explore-1280.png)、[768](evidence/epic-0010-r3/x-block-explore-768.png)、[375](evidence/epic-0010-r3/x-block-explore-375.png)、自分の検索 [1280](evidence/epic-0010-r3/x-block-search-mine-1280.png)、[768](evidence/epic-0010-r3/x-block-search-mine-768.png)、[375](evidence/epic-0010-r3/x-block-search-mine-375.png)、相手の検索 [1280](evidence/epic-0010-r3/x-block-search-theirs-1280.png)、[768](evidence/epic-0010-r3/x-block-search-theirs-768.png)、[375](evidence/epic-0010-r3/x-block-search-theirs-375.png)、相手のタグ [1280](evidence/epic-0010-r3/x-block-tag-theirs-1280.png)、[768](evidence/epic-0010-r3/x-block-tag-theirs-768.png)、[375](evidence/epic-0010-r3/x-block-tag-theirs-375.png) |
| #29 タイトルとフッター | 全ての訪問先でタイトルとフッターを数えた（`titles`） | どの画面にもフッターの「学習目的の非公式プロジェクトです。Meta 社とは関係ありません。」が出る（375px でも下部ナビに隠れない）。タイトルは「発見 \| Mado」「#tokyo \| Mado」など。検索の画面と 404 の画面は個別のタイトルが無く「Mado」だけ（AC の範囲外。気づきとして記録） | [summary.json](evidence/epic-0010-r3/summary.json) |

## ブラウザの状態

全ての画面と手順で、コンソールのエラー・警告・`pageerror`・`requestfailed`・状態 400 以上の応答を数えた（`health`。画面ごとの内訳は [summary.json](evidence/epic-0010-r3/summary.json)）。

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| 全ての画面と手順 | 0（下の失敗の経路を除く） | 通知の `GET /api/notifications/stream` が画面の移動で `net::ERR_ABORTED` になる分（48 件、想定どおり）。投稿詳細・発見の画像の読み込みを移動で中断した分（`w640.webp` の `net::ERR_ABORTED` 6 件、作成画面から投稿した本物の画像の分） |
| ハーネスで入れた投稿の画像（発見・タグ・検索の候補など） | 0 | `net::ERR_BLOCKED_BY_ORB` 300 件（`w320`・`w640`）。ハーネスの `insertPost` は行だけを入れ、ストレージにファイルを置かないため、メディアの配信元が 404 の HTML を返してブラウザが止めた。作成画面から投稿した本物の画像（`sora` の 2 件）では 0 件であることを、DB の `storage_key` と照合して確かめた。画面ではサムネイルの色と代替テキストが出る。製品の不具合ではなく、この試験のデータの作り方による |
| AC-2 の失敗の経路（投稿前の `/explore/tags/tokyo`、空白入りの `/explore/tags/a%20b`） | `Failed to load resource: 404` 各 1 件（想定の応答） | 404 応答 各 1 件 |
| AC-3 の失敗の経路（続きの POST を `abort`） | `net::ERR_FAILED` 2 件（起こした失敗） | POST `/explore` 2 件（`abort`） |

## 回帰

| 確認 | 終了コード |
|---|---|
| `PORT=3104 node scripts/heavy.mjs pnpm exec playwright test e2e/search-user.spec.ts e2e/hashtag.spec.ts e2e/explore.spec.ts e2e/block-everywhere.spec.ts e2e/private-account.spec.ts e2e/footer.spec.ts --project=chromium`（子 PBI の 3 つと、ブロック・非公開・フッターの spec）。結果行: `27 passed (13.7s)`。記録: [e2e-specs.txt](evidence/epic-0010-r3/e2e-specs.txt) | 0 |
| `PORT=3104 node scripts/verify.mjs`。先頭 `verify: HEAD 546e983 epic-test/10-r3`、末尾 `verify: OK 546e983`。unit 903、integration 616（4 件は想定の skip）、e2e `466 passed (2.3m)`、perf-budget OK。記録: [verify.txt](evidence/epic-0010-r3/verify.txt) | 0 |
| 後片付け `node scripts/slot.mjs drop 4`。`slot 4 のポート 3104 のプロセスを 0 個止めました`（verify の後でサーバーは止まっていた。途中の `slot reset 4` では 5 個止めた）。記録: [slot-drop.txt](evidence/epic-0010-r3/slot-drop.txt)。`lsof -ti tcp:3104` は何も出さず rc=1 | 0 |

## 見つけた問題

なし（AC は全て満たす）。気づき 2 点（AC の範囲外、起票はしない）:

- 検索の画面 `/explore/search` と 404 の画面は個別のタイトルが無く、「Mado」だけになる（発見・タグは「発見 \| Mado」「#tokyo \| Mado」）。2 回目から変わっていない。
- EPIC #10 のスコープの「含まない: 非公開・ブロックの除外」は、#66 と #64/#105 で入ったため古い。EPIC の本文の更新は Director の判断。
