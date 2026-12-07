---
type: ADR
title: "ADR-0089: 書き込みのあとの E2E は Server Action の応答を待つ。再現には E2E_SLOW_ACTION_MS を使う"
description: "画面が先に表示を変える書き込みのあと、E2E は serverAction(page) で応答を待つ。遅いマシンの再現は、E2E_SLOW_ACTION_MS で Server Action の応答を遅らせる共有の fixture で行う。"
tags: [e2e, testing]
status: stable
---

# ADR-0089: 書き込みのあとの E2E は Server Action の応答を待つ。再現には E2E_SLOW_ACTION_MS を使う

- ステータス: 採用
- 日付: 2026-12-08
- 決定者: エージェント（委任された判断。#148 の実装方針に書かれた決定を記録する）
- 関連: [ADR-0086](0086-route-before-goto-lint-rule.md) / #136 / #145 / #148

## 背景

- 画面が先に表示を変える書き込み（optimistic update）のあと、E2E が表示だけを見て次へ進むと、遅いマシンではサーバーが行を書く前に次の画面がデータベースを読み、落ちる。#136、#145、#148（CI の `dm-share.spec.ts`）で 3 回起きた。
- 遅らせる道具は #145 で `private-account.spec.ts` の中に作られ、他の spec からは使えなかった。

## 決定

- 画面が先に表示を変える書き込みのあと、次の画面を開く前や、データベースを読む前に、押す前に作った `serverAction(page)` を `await` して応答を待つ。同じ画面が自分で撃つ別の Server Action（既読、一覧の読み直し）の応答が先に来る場合は、`serverAction(page, <その書き込みの引数にだけある文字>)` で絞る。固定の sleep は使わない。
- 再現の道具は共有の fixture（`e2e/support/server-action.ts` の `slowServerActions`、`auth.ts` の `test` の `context` と `signInViaHarness` が付ける）に置く。`E2E_SLOW_ACTION_MS` が正の数のときだけ、Server Action の POST をその ms 待たせる。無いときは何も遅らせない。
- `playwright.config.ts` は、`E2E_SLOW_ACTION_MS` があるときだけ、テスト全体の時間（30 秒 + 20 × 遅れ）と assertion の既定の待ち（5 秒 + 4 × 遅れ）を延ばす。Next は 1 つのページの Server Action を順に流すので、遅れは足し算で効く。待ちを延ばしても、書き込みが保存される前に次の画面が読む競合は直らず落ちるので、競合の検出は弱まらない。
- 画面が自分で撃つ Server Action を含む「5 秒以内」の確認（既読・ライブ配信）は、`withSlowAllowance(ms)` で遅れの 5 倍を足す。遅らせないときは製品の上限のまま。
- CI と verify では遅らせない。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 落ちた所だけ直す | 小さい | 3 回目の再発になった |
| 共有の fixture で遅らせて全部流し、落ちた所を直す（採用） | 同じ形の失敗を一度に見つけられる | 遅らせた全部の E2E は時間が倍になり、普段は流さない |
| CI で毎回遅らせて流す | 再発を即座に止める | E2E の時間が倍になる |

## 結果

- 不安定さを疑ったら `E2E_SLOW_ACTION_MS=3000` で再現できる。
- 受け入れる費用: 遅らせた E2E は手元で必要なときだけ流す。遅らせた実行では assertion の待ちが長いので、遅さそのものが原因の落ち方は見えにくくなる（競合は見える）。
- 守ること: 新しい書き込みの E2E は、応答を待ってから次へ進む。
