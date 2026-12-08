---
type: ADR
title: "ADR-0094: 総合試験のビルドとブラウザの操作も verify の鍵を取る heavy.mjs 越しに流す"
description: "epic-tester は pnpm build、アプリの起動から止めるまでを含むブラウザの操作の手順書、回帰の E2E を node scripts/heavy.mjs 越しに流し、1 回を 60 分より短く分ける。同時の verify の結合テストが負荷で落ちるのを防ぐ。"
tags: [verify, testing, harness, epic-test]
status: deprecated
superseded_by: 0096-epic-test-runs-headless-google-chrome.md
---

# ADR-0094: 総合試験のビルドとブラウザの操作も verify の鍵を取る heavy.mjs 越しに流す

- ステータス: 置き換え: [ADR-0096](0096-epic-test-runs-headless-google-chrome.md)（ブラウザの手段の部分だけ。鍵の決定は ADR-0096 が引き継ぐ）
- 日付: 2026-12-08
- 決定者: エージェント（委任された判断。#158 の実装方針に書かれた決定を記録する）
- 関連: [ADR-0062](0062-verify-runs-one-at-a-time-and-records-head.md) / [ADR-0085](0085-heavy-commands-take-the-verify-lock.md) / [ADR-0012](0012-epic-integrated-test-in-real-browser.md) / [ADR-0045](0045-epic-test-may-drive-headed-chrome-over-cdp.md)（手段の順番を置き換える）/ #158

## 背景

- `.claude/agents/epic-tester.md` が鍵を取るのは回帰の手順だけで、ビルドとブラウザの操作は鍵の外で流れていた。
- 2026-12-08、総合試験と同時に流した verify の結合テストが load average 27〜31 の下で時間切れ（5 秒超、`ECONNRESET`）に 3 回落ちた。落ちたテストは毎回違い、単独では通った。

## 決定

- 総合試験の重い手順は全て `node scripts/heavy.mjs <command...>` 越しに流す: `pnpm build`、ブラウザの操作の手順書、回帰の E2E。
- ブラウザの操作は、アプリの起動（`pnpm start`）から止めるまでを 1 つの手順書（CDP の `.mjs`）に入れ、`node scripts/heavy.mjs node <手順書>` で流す。
- **ADR-0045 の手段の順番を置き換える**: ブラウザの操作は CDP の手順書（画面ありの Google Chrome、使い捨てのプロファイル）を `heavy.mjs` の下で流すのを先にする。chrome-devtools の MCP は、それが動かないときの代わりに下げる。対話の MCP は鍵を持てず、2026-12-07・08 の総合試験は MCP のプロファイルを別のセッションが握っていて、全て CDP に戻していたため。
- MCP を使うときは、試験役が自分でアプリを建てて起動し（`node scripts/heavy.mjs pnpm build`、続いて `pnpm start`）、レポートに「ブラウザの操作は verify の鍵の外で流れた」と書く。両方が動かなければ従来どおり `BLOCKED`。画面ありの本物の Chrome を使う決定（ヘッドレスと同梱の Chromium は数えない）は ADR-0045 から引き継ぐ。
- 1 回の `heavy.mjs` は 60 分（待つ側が諦める上限、ADR-0085）より短く終わるように分ける。
- 結合テストの時間の予算は延ばさない。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 結合テストの時間切れを延ばす | 落ちなくなる | 確認を弱める（ADR-0059 に反する） |
| 総合試験の間は verify を流さない | 実装が要らない | Director の並列が止まる。守られない |
| MCP を先のまま、鍵の外で流す | 手段の順番を変えない | 同時の verify が落ち続ける |
| 重い手順を鍵の下で流し、CDP を先・MCP を代わりにする（採用） | 既存の鍵で同時実行をなくす | 待ち時間の分だけ全体が遅い。守るのは指示 |

## 結果

- 総合試験と verify が重ならず、verify は `verify: 別の verify（pid …）が終わるまで待ちます` を出して待つ。
- 受け入れる費用: 総合試験の間、PBI の verify は待つ。chrome-devtools MCP の対話操作は包めないため、鍵の下で流す場面は CDP の手順書に限る。
- 守ること: 総合試験の新しい重い手順は `heavy.mjs` を通す（`scripts/epic-tester-rules.test.ts` が指示の文面を確かめる）。
