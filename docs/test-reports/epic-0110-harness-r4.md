---
type: TestReport
title: EPIC #110 ハーネスの改善の総合試験（r4）
description: ADR-0048 のやり直し。f008c1e（m4/phase3）で、EPIC #110 の AC をコマンドとファイルで確かめた。AC-5 を除く 8 つが PASS。#162 の AC-3 は、この回の試験自身で、手前のアプリが前後で同じ（Slack）でヘッドレスの Google Chrome 158 だったことを確かめた。
tags: [epic-test]
---

# EPIC #110 ハーネスの改善の総合試験（r4）

## 対象

- EPIC: [#110](https://github.com/ohta-rh/insta-modoki/issues/110)。過去: [1 回目](epic-0110-harness.md)、[r2](epic-0110-harness-r2.md)、[r3](epic-0110-harness-r3.md)（AC-2、340dff7）。この EPIC には画面が無く、各 AC の確認方法のコマンドとファイルで判定した（画面の写真は無い）。#157〜#165 がハーネスを変えたあとの回
- 試験した commit: `f008c1e`（`origin/m4/phase3`、ブランチ `epic-test/batch-c`）
- 日付: 2026-12-08。スロット: 4。OS: macOS 26.2（Darwin 25.2.0）
- ブラウザ: Google Chrome 158.0.8127.108（`browser.version()`）、ヘッドレス。手前のアプリ: 手順の前 `Slack`、後 `Slack`（同じ）
- CI: `gh run list --commit f008c1e3b0f929fbe4624a0bc98c3d12abecec0a --json databaseId,conclusion,status` → 実行 47996998516 `success`（`completed`）
- 前回の試験 commit: `340dff7`。`node scripts/retest-needed.mjs 340dff7 HEAD` の最初の行: `retest-needed: 241 個の製品のファイルが変わりました`（rc=1）
- verify と回帰の E2E はこの回で流していない（[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）。verify を要する AC は CI の記録で判定した
- 記録: [evidence/epic-0110-r4/](evidence/epic-0110-r4/)

## 結果

PASS（AC-5 は判定できず。FAIL は無い）。AC-1・2・3・4・6・7・8・9 は PASS。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 verify は 1 本ずつ、最初と最後の行に HEAD の SHA | CI の verify の job のログから `verify: HEAD` と `verify: OK` の行。この回の `heavy.mjs`（ビルドと試験）が待った行。`node scripts/verify.mjs --list`。2 本同時の verify は流していない | PASS（限定）。CI のログに `verify: HEAD 6ea1874 detached` と `verify: OK 6ea1874`（最初と最後が同じ SHA）。この回の `heavy.mjs` は、他の worktree の verify が終わるまで待ち（`heavy: 別の verify（pid …）が終わるまで待ちます`、最大 5 分待った）、そのあとで流れた。`--list` は rc=0。2 本同時の `verify --only docs` は ADR-0097 により未実行 | [ac1.log](evidence/epic-0110-r4/ac1.log) |
| AC-2 `reset` は Garage の MklTodo が 500 未満になってから戻り、続く verify の結合テストが落ちない | `slot.mjs status`、`slot.mjs reset 4`（779 個のオブジェクトを持つスロット）、`status` | PASS。`reset 4`: `slot 4: Garage の後始末を待っています（MklTodo=678）` のあと、35 秒で `slot 4 を初期化しました`、rc=0。直後の `status` は `MklTodo=0`。verify の結合テストの時間切れが無いことは CI の verify（実行 47996998516: `Test Files 107 passed`・`Tests 623 passed`）で見た。この回は verify を流していない。GcTodo は 4,919,094（100 万超: ボリュームの作り直しは利用者の操作） | [ac2.log](evidence/epic-0110-r4/ac2.log)、[ac9-verify-lines.txt](evidence/epic-0110-r4/ac9-verify-lines.txt) |
| AC-3 ADR の番号の重複と索引の漏れで `docs` が落ち、ファイルを示す | `docs` の複製に重複と漏れを作り `node scripts/check-docs.mjs` | PASS。`docs/adr: ADR の番号 0097 が 2 つあります: 0097-duplicate-number-probe.md, 0097-epic-tests-…md`、`docs/adr/index.md: 0098-missing-from-index-probe.md が索引にありません`、どちらも rc=1。本物の `docs` は `check-docs: OK (159 件の文書)`、rc=0。（複製は `.claude/` が無いので `broken link` が別に出る。複製のせいで、AC とは関係ない） | [ac3.log](evidence/epic-0110-r4/ac3.log) |
| AC-4 同じ日付の見出しの下に追記した 2 本の枝を rebase しても衝突しない | 一時のリポジトリ（`.gitattributes` の `docs/log.md merge=union` を複製）で枝 a・b が追記して `git rebase a` | PASS。`Successfully rebased`、rc=0。両方の行が残った。（最初の試行は、ファイルを `docs/log.md` でなく `log.md` に置いたため、`union` が当たらず衝突した。台本の誤りで、パスを直した流し直しの結果） | [ac4.log](evidence/epic-0110-r4/ac4.log) |
| AC-5 dispatch した PBI の報告の全ての確認に `rc=` と結果の行がある | `gh issue view <PBI> --comments` の `rc=`。4 つの agent の定義の `rc=` の記載 | 判定できず。#157〜#163 の issue のコメントに `rc=` の行は無く（報告は Director の会話にあり、issue には載らない）、引用できる報告が試験役の手元に無い。4 つの agent の定義（`pbi-implementer`・`code-reviewer`・`security-reviewer`・`epic-tester`）には、それぞれ `rc=` の決まりが 3 か所ある（`grep -c`） | [ac5.log](evidence/epic-0110-r4/ac5.log) |
| AC-6 開いている見た目の PBI に狭い画面で長い文字の AC がある | 開いている PBI の一覧、`.claude/rules/issue-authoring.md`、#130 | PASS。開いている PBI（#156〜#165 を含む一覧）に見た目の PBI は無い。ルール `## 見た目の PBI`（37 行目、375px の記載は 45 行目）がある。閉じた見た目の PBI #130 に 375px で 30 字・200 字の AC（AC-1・AC-3）がある | [ac6.log](evidence/epic-0110-r4/ac6.log) |
| AC-7 統合ブランチの CI が赤いとき、赤いことと実行の URL を出して 1 で終わる | `node scripts/ci-gate.mjs m4/phase3`、`node scripts/ci-gate.mjs ci-red-check` | PASS。赤い枝: `ci-gate: ci-red-check の最新の CI（d092e5d…）は failure です。ほかの作業より先に直してください: https://github.com/ohta-rh/insta-modoki/actions/runs/44853230180`、rc=1。`m4/phase3` は origin が先へ進んでおり（`ac4b3c0…`）`の CI は実行中です`、rc=3（緑の経路はこの回では見ていない。試験した `f008c1e` の CI は success） | [ac7.log](evidence/epic-0110-r4/ac7.log) |
| AC-8 E2E が 4 つの job に分かれ、最も遅い job が 15 分 6 秒より短い | `gh run view 47996998516 --json jobs` | PASS。e2e (1/4) 4 分 31 秒、(2/4) 4 分 6 秒、(3/4) 3 分 37 秒、(4/4) 5 分 28 秒、verify 9 分 21 秒（全て 05:47:2x 開始で同時）。最も遅いのは verify の 9 分 21 秒で、15 分 6 秒より短い | [ac8.log](evidence/epic-0110-r4/ac8.log) |
| AC-9 手元の `pnpm e2e` は件数が同じで、所要時間が短い | CI の e2e の 4 つの job の `passed` 行 | PASS（継続）。前後の `pnpm e2e` の比べ直しは未実行（ADR-0097）。1 回目の記録（3.4m → 2.6m）のまま。CI の分割 4 つは `114 passed (1.9m)`・`115 passed (2.4m)`・`115 passed (2.7m)`・`114 passed (1.7m)`（ほかの project は別の行） | [ac9-verify-lines.txt](evidence/epic-0110-r4/ac9-verify-lines.txt) |

## #162 AC-3（この回の試験自身が示すもの）

- `browser.version()`: Google Chrome 158.0.8127.108（[browser.txt](evidence/epic-0009-r3/browser.txt)）。ヘッドレス（設定 `channel: 'chrome'`・ヘッドレスは有効。[pw.config.ts.txt](evidence/epic-0009-r3/pw.config.ts.txt)）
- 手前のアプリ: 試験の前 `Slack`、後 `Slack`（`osascript -e 'tell application "System Events" to get name of first process whose frontmost is true'`）。同じ。画面そのものは見ていないので、窓が出なかったことは「前後の手前のアプリが同じ」と「窓を出す起動の指定が台本と設定のどこにも無い」ことから言える
- 帰結: AC-3 の求める 3 点（`browser.version()`、ヘッドレス、前後の手前のアプリ）は、この回の 4 つのレポートの `## 対象` に書いてあり、前後は同じ。EPIC #110 の issue と #162 の AC-3 を判定するのは Director

## ブラウザの状態

この EPIC には画面が無い。ブラウザの状態は同じ回の [EPIC #9](epic-0009-stories-r3.md)・[#11](epic-0011-notifications-r3.md)・[#87](epic-0087-visual-r5.md) の報告に載せた。

## 回帰

| 確認 | 結果 |
|---|---|
| CI 実行 47996998516（f008c1e） | `success`（`completed`）。job: verify・e2e (1/4)〜(4/4) が success、perf は skipped |

## 見つけた問題

なし。AC-5 は判定できなかっただけで、不合格ではない。次に届く PBI の報告を Director が引用して確かめる。
