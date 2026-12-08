---
type: ADR
title: "ADR-0093: 発見の並びの上位を取る E2E は、専用の project で互いに並べずに流す"
description: "maxExploreLikeCount() を使う spec は *.explore-rank.spec.ts にし、playwright.config.ts の project explore-rank（workers: 1、chromium の後）だけが読む。"
tags: [testing, e2e]
status: stable
---

# ADR-0093: 発見の並びの上位を取る E2E は、専用の project で互いに並べずに流す

- ステータス: 採用
- 日付: 2026-12-08
- 決定者: エージェント（委任された判断。#157 に書かれた決定を記録する）
- 関連: #157 / #153 / [ADR-0073](0073-e2e-that-write-the-whole-db-run-alone-last.md)

## 背景

- `maxExploreLikeCount()`（`e2e/support/db.ts`）を使う spec は、その時点のいいねの最大数より上に投稿を作る。`fullyParallel: true` で並列に流れると、後から作った投稿が先の投稿を `/explore` の 1 ページ（24 件）の外へ押し出す。EPIC #14 の r4 で `e2e/block-everywhere.spec.ts:43` が 2 回落ちた（`--workers=1` では通った）。
- Playwright 1.65 の `TestProject` には `workers` がある（`node_modules/.pnpm/playwright@1.65.0/node_modules/playwright/types/test.d.ts:768-802`。1 つの project で同時に使う worker の数を絞る。https://playwright.dev/docs/api/class-testproject#test-project-workers ）。

## 決定

- `maxExploreLikeCount()` を使う spec は `*.explore-rank.spec.ts` に書く。
- project `explore-rank`（`testMatch: '**/*.explore-rank.spec.ts'`、`dependencies: ['chromium']`、`fullyParallel: false`、`workers: 1`）だけがそれを読む。`chromium` と `seed` は読まない。`exclusive` は `explore-rank` の後に走る。
- spec のテストをまとめる案は採らず、project の `workers: 1` を使う。
- CI は `e2e (4/4)` が `chromium` の shard の後に `pnpm e2e --project explore-rank --no-deps` を 1 回流す。
- `e2e/support/explore-rank.test.ts` が、`maxExploreLikeCount(` を使う spec の名前と project の形を見張る。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 専用 project + `workers: 1`（採用） | spec の中身を変えない。`exclusive` と同じ形 | project が 1 つ増え、3 本が chromium の後に並ぶ分だけ遅い |
| 3 つの spec を 1 ファイルの serial にまとめる | project が要らない | 他ファイルの worker とは重なったまま。spec が大きくなる |
| 全体を `workers: 1` | 単純 | 全体が遅い |

## 結果

- 発見の並びの上位を取る試験の偶然の失敗が無くなる。
- 新しく `maxExploreLikeCount()` を使う spec は `*.explore-rank.spec.ts` にする（名前は単体テストが見張る）。
- 3 本が並列でなくなる分、E2E の所要時間は伸びる。
