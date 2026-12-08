---
type: Research
title: E2E の page.route 27 か所の一覧と、直したものの形
description: e2e/*.spec.ts の page.route( の全 27 か所（20 ファイル、origin/m4/phase3 6f6b441 の時点）を、形・直したか・理由で並べた。操作の直前に入れて失敗や保留を起こす形の 19 か所は、ページを開く前に 1 回入れ旗で起こす形に直し、最初からその形だった 8 か所はそのまま残した。2026-12-04 時点（#142）。
tags: [research, e2e, playwright, flaky]
status: stable
---

# E2E の page.route の一覧（#142）

[#140 の調査](home-aside-follow-flake.md)では、`page.route` を入れた直後の要求が横取りされないことがあると分かった。`git grep -n "page.route(" -- 'e2e/*.spec.ts'` の 27 か所（origin/m4/phase3 の 6f6b441、#141 で直した `visual-home-aside.spec.ts` を含む）を 1 つずつ見た。行は直す前のもの。

- 形 A: 操作（クリック・入力・送信）の直前に入れて、失敗や保留を起こす。直す対象。
- 形 B: ページを開く前に入れてあり、旗や条件で起こす。直さない。

直し方は 3 種類: `failNextActions`（`e2e/support/fail-next.ts`、次の POST 1 回だけ失敗）、先に入れた route + 旗（保留・複数回・media の失敗など、1 回では足りないもの）、`holdPosts` を `page.goto` の前に呼び `arm()` で起こす。規則 `insta/route-before-goto`（[ADR-0086](../adr/0086-route-before-goto-lint-rule.md)）は、同じ関数の中で `goto` の後に書かれた route を止める。

| 場所 | 形 | 直したか | 理由・直し方 |
|---|---|---|---|
| `bookmark.spec.ts:79` | B | 直さない | `goto` の前。POST を gate で保留する route で、最初から入っている |
| `bookmark.spec.ts:142` | A | 直した | `failNextActions`（abort、`[]` は無視）。`goto` の前に入れ、クリックの直前に `arm()` |
| `comment.spec.ts:223` | A | 直した | `goto` の前に移し、旗 `failing` をクリックの直前に立てる（保留してから切るので 1 回では足りない） |
| `comment.spec.ts:380` | A | 直した | 同上。`failing` を送信の直前に立てる |
| `dm.spec.ts:72` | A | 直した | `startWith` の前に移し、旗 `holding` を送信の直前に立てる（会話の URL は `startWith` の後に分かるので `/direct/` で始まる path に合わせた） |
| `dm.spec.ts:155` | A | 直した | `startWith` の前に移した。切る条件は本文に `届くかな` を含む POST の 1 回（元から旗 `aborted` 付き） |
| `explore.spec.ts:170` | B | 直さない | `goto` の前に入れ、旗 `blocked` で起こす形 |
| `feed.spec.ts:131` | A | 直した | `failNextActions`（abort、`next-action` ヘッダーの POST だけ数える） |
| `follow.spec.ts:42` | B | 直さない | `goto` の前。POST を gate で保留する route |
| `follow.spec.ts:107` | A | 直した | `failNextActions`（abort、`[]` は無視） |
| `like.spec.ts:59` | B | 直さない | `goto` の前。POST を gate で保留する route |
| `like.spec.ts:178` | A | 直した | `failNextActions`（abort、`[]` は無視） |
| `like.spec.ts:200` | A | 直した | `goto` の前に移した（全ての POST を数える route で、旗は要らない） |
| `login-logout.spec.ts:88` | A | 直した | 失敗ではなく 0.7 秒遅らせる route。`goto` の前に移した（窓の終わりの待ちより前に入る） |
| `media-upload.spec.ts:140` | A | 直した | `**/media/**` を切る route を `start(page)` の前に入れ、旗 `failMedia` で切る・通す（`unroute` をやめた） |
| `notifications-realtime.spec.ts:124` | B | 直さない | `goto` の前。最初から全て止める route |
| `notifications.spec.ts:171` | A | 直した | 最初の `goto` の前に入れ、旗 `blockPoll` をログイン操作の直前に立てる |
| `post-create.spec.ts:147` | A | 直した | `media-upload` と同じ（`failMedia`） |
| `post-detail.spec.ts:242` | A | 直した | `holdPosts` の呼び出し 3 か所を `goto` の前に移し、`arm()` を操作の直前に呼ぶ形にした |
| `profile-edit.spec.ts:173` | A | 直した | `failMedia` |
| `profile.spec.ts:117` | B | 直さない | `goto` の前に入れ、旗 `refuse` で起こす形 |
| `search-user.spec.ts:87` | A | 直した | `open(page)` の前に入れ、旗 `failing` を入力の直前に立てる |
| `story-viewer.spec.ts:402` | B | 直さない | `goto` の前。最初から動画を全て止める route |
| `visual-create-modal.spec.ts:201` | A | 直した | `failMedia`（500 を返す）。`openHome` の前に入れた |
| `visual-create-modal.spec.ts:387` | A | 直した | `openHome` の前に入れ、旗 `holding` をシェアの直前に立てる |
| `visual-home-aside.spec.ts:139` | B | 直さない | #141 で直し済み（このPBIの範囲外） |
| `visual-notification-panel.spec.ts:164` | A | 直した | `openHome` の前に入れ、旗 `fail` を鐘を押す直前に立てる |

数: 27 か所のうち、形 A で直したもの 19、形 B で残したもの 8（#141 の 1 を含む）。`e2e/reels.spec.ts` に `page.route(` は無い（#143 が編集しているファイルだが、ここでは触らない）。

# 規則が見つけられないもの

`insta/route-before-goto` が実際に止めたのは、同じ関数の中に `goto` がある 9 か所（`bookmark:142`、`comment:223・380`、`feed:131`、`follow:107`、`like:178・200`、`login-logout:88`、`notifications:171`）。`dm`、`media-upload` などは `goto` がヘルパー（`startWith`、`start`、`openHome`、`open`）の中にあり、規則は見つけられない。これらは一覧に基づいて手で直した。
