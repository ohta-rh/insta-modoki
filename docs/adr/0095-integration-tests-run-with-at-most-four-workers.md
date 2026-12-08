---
type: ADR
title: "ADR-0095: verify の結合テストは worker を 4 つまでにして流す"
description: "verify の integration の手順に --maxWorkers=4 を付ける。CPU の数だけ worker を立てると外の負荷と重なって 1 本ずつが 5 秒を超えるため。時間の上限と assertion は変えない。"
tags: [verify, testing]
status: stable
---

# ADR-0095: verify の結合テストは worker を 4 つまでにして流す

- ステータス: 採用
- 日付: 2026-12-08
- 決定者: エージェント（委任された判断。Director が採番）
- 関連: [ADR-0059](0059-integration-tests-stay-within-a-quarter-of-their-timeout.md)、[ADR-0062](0062-verify-runs-one-at-a-time-and-records-head.md)、#160

## 背景

- 2026-12-08 だけで、verify の `integration` が時間切れで 10 回以上止まった。落ちるテストは毎回違い、`visibility-m3-m4.int.test.ts` の「ブロックした相手の行が、M3・M4 の読み取り処理で返らない」が最も多い。
- verify の `integration` は vitest に並列の数を指定せず、CPU の数（このマシンは 16）だけ worker を立てる。利用者のアプリ（Chrome の helper など）の負荷と重なり、load average は 13〜31 になった。
- 実験（同じコマンドを続けて流した）:
  - `--maxWorkers=4`: 始めの load average 14.95、122 秒、`619 passed | 4 skipped`、時間切れ 0。
  - 指定なし: 始めの load average 11.63、83 秒、`1 failed | 618 passed`（`5196ms` の時間切れ）。
- CI は `ubuntu-latest`（CPU 4 個）なので、もともと worker は 4 個以下。

## 決定

- `scripts/verify.mjs` の `integration` の command を `pnpm exec vitest run --passWithNoTests .int.test.ts --maxWorkers=4` にする。
- `integration-seed` は 1 ファイルなので変えない。
- 結合テストの時間の上限と assertion は変えない。負荷に合わせて数を変える仕組みは作らない。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| `--maxWorkers=4` を固定で付ける（採用） | 手元と CI の動きがそろう。時間切れが消えた | 手元の `integration` が 40 秒ほど延びる（83 秒 → 122 秒） |
| 時間の上限を延ばす | 変更が小さい | 確認を弱める。ADR-0059 の方針に反する |
| 負荷を見て数を変える | 空いているときは速い | 仕組みが増え、手元と CI の動きが分かれる |

## 結果

- 手元の `integration` は延びるが、外の負荷での時間切れが減る。CI は変わらない。
- 数を変えるなら、新しい ADR で置き換える。
