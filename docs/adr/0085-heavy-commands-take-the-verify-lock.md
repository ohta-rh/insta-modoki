---
type: ADR
title: "ADR-0085: 広い vitest と Playwright は verify と同じ鍵を取る heavy.mjs 越しに流す"
description: "verify の鍵（ADR-0062）を scripts/lib/verify-lock.mjs に出し、scripts/heavy.mjs が同じ鍵を取ってから重いコマンドを流す。実装役・レビュアーの広い vitest run と playwright test はこれを通し、verify の結合テストを遅らせない。"
tags: [verify, testing, harness]
status: stable
---

# ADR-0085: 広い vitest と Playwright は verify と同じ鍵を取る heavy.mjs 越しに流す

- ステータス: 採用
- 日付: 2026-12-03
- 決定者: エージェント（委任された判断。#139 の実装方針に書かれた決定を記録する）
- 関連: [ADR-0062](0062-verify-runs-one-at-a-time-and-records-head.md)（広げる。書き換えない）/ [ADR-0059](0059-integration-tests-stay-within-a-quarter-of-their-timeout.md) / #138 / #139

## 背景

- ADR-0062 の鍵は verify 同士だけを並べる。実装役・レビュアーが流す `pnpm exec vitest run <広い範囲>` と `pnpm exec playwright test` は鍵の外で動く。
- [調査](../research/integration-timeouts-under-load.md)（#138）では、その同時実行で結合テスト 1 本あたりの時間が中央値で 1.3〜2.0 倍、最大 7.1 倍になった。5000ms の時間切れそのものは再現していない。

## 決定

- 鍵の関数（`createFileLock`、待ち方、60 分の上限、死んだ pid の引き継ぎ）は `scripts/lib/verify-lock.mjs` に置き、`scripts/verify.mjs` と `scripts/heavy.mjs` の両方が使う。verify の表示と待ち方は変えない。
- `node scripts/heavy.mjs <command> [args...]` は同じ鍵のファイルを取ってから子を流し、子の終了コードで終わる（シグナルで死んだときは 1、引数が無いと使い方を出して 2、60 分待っても取れないと 1）。鍵は終了・失敗・SIGINT・SIGTERM で放す。
- ファイルを 2 つ以上、またはディレクトリを渡す `vitest run` と、全ての `playwright test` は `heavy.mjs` 越しに流す（実装役・レビュアーの指示と `.claude/rules/tdd.md`）。1 ファイルだけの `vitest run` は鍵の外でよい。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 指示だけで同時に流さない | コードを足さない | 守られず、今回の事故が起きた |
| 結合テストに自前の時間の上限を付ける | 個別の落ち方を直す | 遅れの原因（同時実行）が残り、上限の根拠が揺れる |
| 全ての vitest を鍵の下で流す | 漏れが無い | 1 ファイルの速い実行まで待たされ、TDD の往復が遅くなる |
| 重い実行だけ verify と同じ鍵（採用） | 同時実行をなくし、速い実行は待たない | 守るのは指示。鍵の外で流しても止める仕組みは無い |

## 結果

- 重い実行と verify が重ならず、その間の結合テストの遅れが減る（数字は調査の文書に追記）。
- 受け入れる費用: 重い実行は verify を最大 60 分待つ。重い実行の間は verify も待つ。
- 守ること: 新しい重い実行の入口は `heavy.mjs` を通す。鍵の扱いは `scripts/lib/verify-lock.mjs` の 1 か所に置く。
