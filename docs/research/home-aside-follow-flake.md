---
type: Research
title: ホームのおすすめのフォローの E2E が、たまに失敗の警告を待ちきれずに落ちる原因の調査
description: e2e/visual-home-aside.spec.ts の「おすすめの行からフォローできる」が約 4〜12% の割合で落ちるのを再現し、落ちた回では 3 回目の POST が後から入れた page.route をすり抜けて本物のサーバーに届きフォローが成功していたこと、route をページを開く前に入れると 200 回すべて通ったことを記録した。すり抜ける仕組みは特定していない。製品の不具合ではない。直しの PBI の案を含む。2026-12-03 時点（#140）。
tags: [research, e2e, playwright, flaky, follow]
status: stable
---

# ホームのおすすめのフォローの E2E が、たまに落ちる原因の調査

2026-12-03 の調査（#140）。`e2e/visual-home-aside.spec.ts` の `おすすめの行からフォローできる` が、`await expect(item.locator('p[role="alert"]')).toBeVisible()`（154 行目）で 5000ms の `element(s) not found` になる。#61 の verify4 と #138 の verify2 で落ちた。

# 結論

落ちた回では、`page.route` を入れた後の 3 回目のクリックの POST が、その `page.route` に捕まらず本物のサーバーに届いていた（観測した事実）。サーバーはフォローに成功するので、失敗の警告は出ず、画面は `フォロー中` のままになる。`page.route` をページを開く前に入れる形に変えると 200 回すべて通った。ただし、すり抜ける仕組みは特定していない（下の「未確認」）。クリックから押下までの間は落ちた回で約 25ms、通った回でも約 24ms で、時間だけでは落ちる回と通る回を分けられない。仮説 (1) 応答が止まる、(2) 解除の約束が終わっていない、(3) 古いコントローラーに届く、はいずれも違う。製品のコード（`follow-controller.ts`）は正しく動いている。

- 根拠 1: 落ちた回は、3 回目の `fetch` が呼ばれ（`FETCH POST /`）、14ms 後に `FETCHRES 200` が返り、コントローラーの結果が `{"ok":true,"following":true,"followerCount":2}` だった。テストが終わった後のデータベースにも `follows` の行が 1 つあった（`rows=1`）。つまり本物のサーバーが 3 回目の POST を処理した。
- 根拠 2: その回に限り、Playwright の `request` イベントも `page.route` のハンドラも一度も呼ばれなかった（直前の 2 回の POST では呼ばれている）。通った回は、`REQ` → `ROUTE POST` → `RESP 500` → コントローラーの結果 `INTERNAL` の順に出た。
- 根拠 3（直しの確認）: `page.route` をテストの最初（ページを開く前）に 1 回だけ入れ、「失敗させる」旗を 3 回目のクリックの直前に立てる形に変えると、100 回 × 2 の `--repeat-each` で 200 回すべて通った（直す前は 100 回に 4〜12 回落ちた）。
- 未確認: Playwright または Chromium が、`page.route` の登録直後の要求を横取りしない理由は特定していない（Playwright 1.65.0、`pnpm exec playwright --version`）。「登録後に出た POST がすり抜けることがある」という観測と、登録を先にすれば起きないという観測だけを根拠にしている。
- 利用者に見える影響: なし。製品は、サーバーが成功を返せばボタンは `フォロー中` のままで、失敗を返せば戻って警告が出る。ここで確かめたのは、そのとおりの動き。

# 方法

- worktree `pbi-140`（origin/m4/phase3 = 2e3ceba）を slot 4（ポート 3104）で `pnpm build` し、`PORT=3104 node scripts/heavy.mjs pnpm exec playwright test e2e/visual-home-aside.spec.ts --project=chromium -g "おすすめの行からフォローできる" --repeat-each=100 --workers=6` を流した（verify の鍵を取る `heavy.mjs` 越し）。
- 一時的な計測（commit していない）: テストに `page.on('request' | 'requestfinished' | 'requestfailed' | 'response' | 'console')` と、`page.route` のハンドラの先頭、クリックの前後、解除後のデータベースの確認に時刻つきのログを足した。ページには `addInitScript` で `window.fetch` を包み、呼び出しと応答をログに出した。`follow-controller.ts` には `press`・`flush`・`send` の前後に `console.log` を足した。

# 計測の結果

| 回 | 計測の内容 | 回数 | 落ちた回数 |
|---|---|---|---|
| 1 | `page.on(...)` だけ | 100 | 12 |
| 2 | + コントローラーのログ | 100 | 4 |
| 3 | + `page.route` の中のログ | 60 | 3 |
| 4 | + `fetch` の包みと、落ちた後のデータベースの確認 | 60 | 5 |
| 5・6 | `page.route` を最初に入れ、旗で失敗させる形（直しの確認） | 100 + 100 | 0 + 0 |

落ちた回の時間の流れ（回 4 の 1 つ目、`ms` はテストの開始から）:

| 時刻 | 出来事 |
|---|---|
| 312〜347 | 1 回目のクリック。フォローの POST が 200 |
| 371〜385 | 2 回目のクリック。解除の POST が 200。コントローラーは `inFlight=false` `confirmed=false` に戻る |
| 380〜381 | `DB0`（行が 0 になったのを確認）→ `page.route` を入れる → `CLICK3` |
| 405 | `CTL press wanted=true` → `send(true)` → `FETCH POST /` |
| 405〜419 | `REQ`・`ROUTE`・`RESP` の記録なし。`FETCHRES 200`、結果 `ok:true following:true followerCount:2` |

解除の応答は 3 回目の押下より前に終わっている（385ms と 405ms）ので、コントローラーは送信中ではなかった。3 回目の押下は普通に `send(true)` を呼び、その POST は横取りされないまま成功した。#138 の trace で POST が 2 本しか見えなかったのも同じ理由（3 本目は Playwright の記録に載らない）。

# 直しの PBI の案

この案は #141 として起票した。同じ形の他の spec の調査は #142 として起票した。

**タイトル**: `e2e/visual-home-aside.spec.ts` の「おすすめの行からフォローできる」で、失敗させる `page.route` を最初に入れる

- 種類: bug（テストの直し。製品は変えない）。親: #110。触るファイル: `e2e/visual-home-aside.spec.ts`（134〜158 行目）。
- 根本原因: 一文で、`page.route` を 3 回目のクリックの直前に入れているため、まれにその直後の POST が横取りされず、本物のサーバーが成功を返し、警告が出ない。
- 直し: ページを開く前に `page.route((url) => url.pathname === '/', ...)` を 1 回入れ、ハンドラは `failNext` の旗が立っていて POST のときだけ `route.fulfill({ status: 500 })`、それ以外は `route.continue()` にする。3 回目のクリックの直前に `failNext = true` にする。
- AC の案: Given 上の形のテスト / When `PORT=310N node scripts/heavy.mjs pnpm exec playwright test e2e/visual-home-aside.spec.ts --project=chromium -g "おすすめの行からフォローできる" --repeat-each=100 --workers=6` / Then 100 回すべて通る — 確認方法: そのコマンド。
- 他に直す価値のある所（別 PBI）: 同じ形（クリックの直前に `page.route`）が `e2e/follow.spec.ts:42,107`、`like.spec.ts`、`bookmark.spec.ts`、`comment.spec.ts` などにある。これらは同じ理由で、まれに落ちるかもしれない（この調査では未確認）。同じ形の `page.route` を調べる PBI を別に立てるとよい。
- 再現できなかったときの注意: この調査では 100 回に 4〜12 回の割合で再現した。直した後は、同じ回数で 0 回を確かめる。

# 事実の確認に使ったコマンド

上の「方法」のコマンドの出力（`.tmp_v/r1.log`〜`r5_2.log`）は commit していない。一時的な計測のコードは取り除いてあり、spec と製品のコードは origin/m4/phase3 のまま。
