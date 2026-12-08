---
type: ADR
title: "ADR-0097: 総合試験は CI を証拠にして verify を流し直さず、やり直しは製品のコードが変わったときだけ、まとめて行う"
description: "epic-tester は verify も回帰の E2E も流さず、試験した sha の CI の run を証拠にする（緑でなければ BLOCKED）。複数の EPIC をビルド 1 回で続けて試験する。やり直しは scripts/retest-needed.mjs が 1 を返したときだけ、まとめて 1 回。"
tags: [process, testing, harness, epic-test]
status: stable
---

# ADR-0097: 総合試験は CI を証拠にして verify を流し直さず、やり直しは製品のコードが変わったときだけ、まとめて行う

- ステータス: 採用
- 日付: 2026-12-08
- 決定者: ユーザー（無駄なテストをやめる）。方式はエージェント（Director、#163）
- 関連: [ADR-0048](0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md)（やり直しの対象を置き換える）/ [ADR-0012](0012-epic-integrated-test-in-real-browser.md)（回帰の補助の証拠を置き換える）/ [ADR-0096](0096-epic-test-runs-headless-google-chrome.md)（ブラウザの形はそのまま）/ #163

## 背景

- 2026-12-08、利用者から「効率的なテストしてんのか」「無駄なテストもやめろ」。EPIC #10 の r4 と EPIC #12 の r3 は、試験役の実行が 1,417 秒と 1,222 秒かかり、ビルドと画面の操作に加えて、回帰の E2E と verify の全部（E2E 472 本、結合 619 本）を流していた。
- どちらも、試験した sha の CI が同じものをすでに流していた（run 47972533316、47976955916 で verify と e2e の 4 つは緑）。
- ADR-0048 の決定の 4 つ目は、やり直しの対象を「触れたファイルを使う画面を持つ EPIC 全て」とした。そのため、テストやハーネスだけを変えた commit でもやり直しが積み上がり、2026-12-08 時点で 12 本が待っていた。#147・#157・#158・#160・#161 は `e2e/`・`scripts/`・`.claude/`・`docs/`・`playwright.config.ts` だけの変更だった。

## 決定

- `epic-tester` は verify も回帰の E2E も流さない。回帰の証拠は、試験した sha の CI の run の番号と結果（`gh run list --commit <sha> --json databaseId,conclusion,status`）とし、`## 対象` に書く。その CI が緑でなければ試験を始めず `BLOCKED` を返す。ビルドとブラウザの操作は、これまでどおり `heavy.mjs` 越し（ADR-0094）。
- Director は、待っている複数の EPIC を 1 回の試験役の実行に渡せる。ビルドとアプリの起動は 1 回で、レポートは EPIC ごとに 1 つ。
- やり直しは `node scripts/retest-needed.mjs <前の PASS の sha> <今の sha>` が 1 を返したときだけ行う。判定は default-deny で、変わったファイルは、次の「製品でないもの」に当たらない限り全て製品として数える（`postcss.config.mjs`・`tsconfig.json`・`pnpm-workspace.yaml` のようにビルドを変えるルートのファイルや、今後増えるルートのファイルを取りこぼさないため）。製品でないものは、`e2e/`・`scripts/`・`docs/`・`.claude/`・`.github/` の下、`*.test.ts`・`*.test.tsx`・`*.int.test.ts`、ルートの `CLAUDE.md`・`playwright.config.ts`・`vitest.config.ts`・`eslint.config.mjs`・`.prettierrc`・`.prettierignore`・`.gitattributes`・`.gitignore`・`compose.yaml`・`.env.example`。対象は、出たファイルを使う画面を持つ EPIC だけ。製品でないものだけの変更ではやり直さない。やり直しは PR を渡す前にまとめて 1 回の実行にする。
- 総合試験のレポートと証拠だけ（`docs/` の下だけ）の commit を統合するとき、Director は verify を流し直さない。`node scripts/check-docs.mjs docs` と `node scripts/diff-check.mjs` が 0 で、push の CI が緑であれば足りる。
- ADR-0048 の決定の 4 つ目（やり直しの対象）と、ADR-0012 の「PBI の E2E と verify は回帰の補助の証拠として回す」を、この ADR で置き換える。PBI の verify（`delivery.md` §3・§4）は弱めない。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 今のまま（毎回 verify と回帰の E2E） | 手元で全部確かめた形になる | CI と同じ確認を 1 本ごとに約 10 分、やり直し 12 本で 5 時間ほどマシンを占める |
| 回帰だけ減らし、やり直しの対象は今のまま | 変更が小さい | テストやハーネスだけの commit によるやり直しが残る |
| CI を証拠にし、製品のコードの変更だけやり直す、まとめて行う（採用） | 同じ確認を重ねない。やり直しが減り、ビルドも共有できる | 製品のコードの形の一覧を保つ必要がある。CI が緑でない sha は試験できない |

## 結果

- 総合試験 1 本から E2E 472 本と verify の分（約 10 分）が無くなり、製品のコードが変わらない commit ではやり直さない。
- 守ること: 製品でないものの形は `scripts/retest-needed.mjs` の先頭の配列 1 か所に置く。製品でないルートのファイルを足したら配列に足す（足さなければ製品として数える）。`scripts/epic-tester-rules.test.ts` と `scripts/retest-needed.test.ts` が確かめる。
