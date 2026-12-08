---
type: ADR
title: "ADR-0084: 応答の後に続ける仕事は ctx.waitUntil に渡し、その失敗は呼んだ側の結果を変えない"
description: "いいね・コメント・フォローの Web Push の送信は、応答を返したあとに続ける。仕事は Workers の ctx.waitUntil に渡し、例外は外へ出さない。"
tags: [push, workers, reliability]
status: stable
---

# ADR-0084: 応答の後に続ける仕事は ctx.waitUntil に渡し、その失敗は呼んだ側の結果を変えない

- ステータス: 採用
- 日付: 2026-12-03
- 決定者: エージェント（委任された判断。#103 の実装方針に書かれた決定を記録する）
- 関連: [ADR-0011](0011-deploy-to-cloudflare-free-tier-first.md) / [ADR-0039](0039-like-counter-moves-by-changes-in-one-db-batch.md) / [ADR-0050](0050-notifications-via-sse-with-d1-checks.md) / [ADR-0078](0078-web-push-on-web-crypto-with-allowed-origins.md) / #103

## 背景

- いいね・コメント・フォローは、通知の行を `db.batch` の末尾に足して応答を返す。Web Push の送信は購読の数だけ外への通信になり、1 件で最大 5 秒かかりうる。
- Workers は、応答を返すとその要求の仕事を止める。応答の後に続けるには `ctx.waitUntil` に約束を渡す必要がある（[ADR-0011](0011-deploy-to-cloudflare-free-tier-first.md): プロセスに状態を持たない）。
- 送信の失敗でいいねが失敗すると、利用者は「いいねできなかった」と誤解する。通知は付随の仕事である。

## 決定

- 応答の後に続ける仕事は `src/shared/background.ts` の `runAfterResponse(task, deps?)` で `ctx.waitUntil` に渡す。渡す約束は例外を外へ出さない（`task` が投げても、同期の例外でも握りつぶす）。仕事は、失敗を自分でログに残す。
- 呼ぶ側（いいね・コメント・フォローの処理）は、`db.batch` が成功した後、結果を返す前に `runAfterResponse` を呼ぶ。待つのは受け渡しだけで、送信は待たない。batch の中の並びは変えない（[ADR-0039](0039-like-counter-moves-by-changes-in-one-db-batch.md)、[ADR-0050](0050-notifications-via-sse-with-d1-checks.md)）。
- テストは `deps.waitUntil` に約束を集める関数を渡し、約束を待ってから結果を確かめる。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 応答の前に送る | 実装が単純 | いいねの応答が最大 5 秒遅れ、送信の失敗が結果に混ざる |
| 定期ジョブで送る | 応答に影響しない | 通知が届くまでの遅れが大きく、未送信の印を持つ列が要る |
| `ctx.waitUntil`（採用） | 応答は速く、送信は同じ要求の中で続く | 失敗した送信は再送されない。`waitUntil` の後の仕事にも CPU 時間の上限がある |

## 結果

- いいね・コメント・フォローの応答は、Push の送信を待たない。送信の失敗は購読の掃除とログだけに残る。
- 再送はしない（Push は届かなくても通知の一覧には残る）。
- 今後、応答の後に続ける仕事は、この関数を通す。
