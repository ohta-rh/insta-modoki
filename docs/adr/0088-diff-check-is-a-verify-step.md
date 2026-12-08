---
type: ADR
title: "ADR-0088: push の前の git diff --check を verify の diff-check ステップにも入れる"
description: "行末の空白や衝突の印が残った commit を、Director の統合の直前だけでなく verify でも止める。scripts/diff-check.mjs が origin/<統合ブランチ>...HEAD を git diff --check し、元が無ければ理由を出して失敗する。"
tags: [verify, harness]
status: stable
---

# ADR-0088: push の前の git diff --check を verify の diff-check ステップにも入れる

- ステータス: 採用
- 日付: 2026-12-08
- 決定者: エージェント（委任された判断。#147 の実装方針に書かれた決定を記録する）
- 関連: [ADR-0062](0062-verify-runs-one-at-a-time-and-records-head.md) / [ADR-0085](0085-heavy-commands-take-the-verify-lock.md) / #147

## 背景

- 行末の空白が残った証拠のログが、総合試験で 2 回 commit された（EPIC #15 の `regression-verify.log`、EPIC #5 r3 の `verify.txt`）。
- verify のどの手順も `git diff --check` に当たる確認をしていない。`format` は `docs/` を見ず（`.prettierignore`）、`check-docs` は `.md` しか読まない。`git diff --check` は統合の直前に Director が流すだけだった。

## 決定

- `STEPS` の先頭に `diff-check`（`node scripts/diff-check.mjs`）を足す。
- `scripts/diff-check.mjs` は `git config insta.integrationBranch`（無ければ `main`）から `origin/<名前>` を作り、`git diff --check origin/<名前>...HEAD` の出力と終了コードを返す。`origin/<名前>` が無ければ `diff-check: 比べる元がありません: origin/<名前>` で 1 で終わる（黙って通さない）。
- CI の checkout は既に `fetch-depth: 0` なので変えない。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 指示だけ（`delivery.md` §4） | コードを足さない | 2 回すり抜けた |
| `git diff --cached --check`（commit 前） | 早い | commit 済みの証拠を見ない。試験役の報告が 0 でも push 前は 2 だった |
| verify の手順に足す（採用） | 実装役・試験役の verify も同じ確認で止まる | 比べる元が無い clone では失敗する |

## 結果

- 実装役・試験役は commit の後に verify を流せば、Director の push の前と同じ確認を受ける。
- 受け入れる費用: `origin/<統合ブランチ>` を fetch していない clone では verify の最初で止まる。
- 守ること: push の前の確認を増やすときは、同じものを verify の手順にも置く。
