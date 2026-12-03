---
type: ADR
title: "ADR-0086: E2E の page.route は page.goto の前に入れ、守らせるために lint の規則 insta/route-before-goto を足す"
description: "操作の直前に入れた page.route は、その直後の要求を横取りしそこねることがある（#140）。失敗や保留は、ページを開く前に 1 回入れた route と旗で起こす。e2e/support/fail-next.ts の failNextActions を共通の書き方とし、page.goto の後の page.route を ESLint の local plugin 規則 insta/route-before-goto で止める。"
tags: [e2e, playwright, lint, flaky]
status: stable
---

# ADR-0086: E2E の page.route は page.goto の前に入れ、守らせるために lint の規則 insta/route-before-goto を足す

- ステータス: 採用
- 日付: 2026-12-04
- 決定者: エージェント（委任された判断。#142 の実装方針に書かれた決定を記録する）
- 関連: #140（[調査](../research/home-aside-follow-flake.md)）/ #141 / #142 / [ADR-0085](0085-heavy-commands-take-the-verify-lock.md)

## 背景

- #140 では、`page.route` を入れた約 25ms 後の POST が横取りされず、本物のサーバーに届いた（失敗させるはずの要求が成功した）。ページを開く前に 1 回だけ入れ、旗で失敗させる形に直すと 200 回すべて通った。仕組みは特定していない。
- 同じ形（操作の直前に `page.route`）は `e2e/*.spec.ts` に 27 か所・20 ファイルある（[一覧](../research/e2e-route-audit.md)）。1 つずつ落ちてから直すと、verify の流し直しが続く。

## 決定

- 失敗や保留を起こす `page.route` は、ページを開く前（`page.goto` の前）に 1 回だけ入れ、「いつ起こすか」は旗で決める。
- 共通の書き方として `e2e/support/fail-next.ts` の `failNextActions(page, match, options?)` を置く。`page.goto` の前に呼び、戻り値の `arm()` の後の POST 1 回だけを 500（`abort: true` なら接続切断）にし、他は通す。`ignore` に当たる要求（未読バッジの `[]` の POST など）は数えない。
- ESLint の local plugin 規則 `insta/route-before-goto`（`scripts/eslint-rules/route-before-goto.mjs`）を `e2e/**/*.spec.ts` に `error` で掛ける。同じ関数の中（外側の関数を含む）で `X.goto(` の後に `X.route(` を書くと報告する。止めるときは `// eslint-disable-next-line insta/route-before-goto -- <理由>` と書き、理由の無い disable は規則自身が報告する。
- 規則が見られるのは同じ関数の中の `goto` だけである。ヘルパーの中の `goto`（`start(page)` など）の後の `page.route` は見つけられない。それはレビューと、この決定の書き方で守る。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 指示（rules）に書くだけ | コードが要らない | 守られず、同じ形が 20 ファイルに増えた |
| 規則を自前の local plugin で足す（採用） | 新しい spec が書いた時点で止まる。`goto` の後に route を書く形を機械で見つけられる | ヘルパー越しの `goto` は見えない。規則の保守がある |
| `page.route` を禁止して `context.route` だけにする | 単純 | `context.route` で横取りされるかは未確認。#140 の観測とずれる |
| すり抜けの原因を突き止めてから決める | 根本の対策になる | 原因は未特定で、突き止める費用が大きい。観測した直し方は確かに効く |

## 結果

- 失敗を起こす E2E が、操作の直前の route の登録に左右されなくなる。
- 受け入れる費用: route を先に入れるので、ページを開く間の要求も handler を通る（旗が立つまでは `continue()` するだけ）。ヘルパー越しの `goto` の後の route は規則が見つけない。
- 守ること: 新しい失敗・保留の E2E は `failNextActions` か、先に入れた route と旗で書く。`eslint-disable` には理由を書く。
