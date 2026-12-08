---
type: ADR
title: "ADR-0096: 総合試験はインストール済みの Google Chrome をヘッドレスで動かし、利用者の画面に窓を出さない"
description: "epic-tester は chromium.launch({ channel: 'chrome', headless: true }) で動かした CDP の手順書だけで総合試験を行う。窓のある Chrome、chrome-devtools の MCP、Director の claude-in-chrome は使わない。同梱の Chromium は代わりにならない。動かなければ BLOCKED。"
tags: [process, testing, harness, epic-test]
status: stable
---

# ADR-0096: 総合試験はインストール済みの Google Chrome をヘッドレスで動かし、利用者の画面に窓を出さない

- ステータス: 採用
- 日付: 2026-12-08
- 決定者: ユーザー（日中に仕事をする画面とブラウザを取らない）。方式はエージェント（Director、#162）
- 関連: [ADR-0012](0012-epic-integrated-test-in-real-browser.md)（狭める）/ [ADR-0094](0094-epic-test-heavy-steps-take-the-verify-lock.md)（ブラウザの手段を置き換える）/ [ADR-0045](0045-epic-test-may-drive-headed-chrome-over-cdp.md) / #162

## 背景

- 2026-12-08 の日中、EPIC のやり直しの総合試験の間、利用者の画面とブラウザが取られ、仕事ができなかった。
- 原因は、総合試験のブラウザが窓のある Chrome（`headless: false`）と決まっていたこと。代わりの手段の chrome-devtools の MCP と Director の claude-in-chrome も、窓のある Chrome か利用者自身の Chrome を使う。
- Director の試し（2026-12-08 13:07）: Google Chrome 158.0.8127.108 を `chromium.launch({ channel: 'chrome', headless: true })` で動かし、`http://localhost:3100/` の 1280px の写真を撮れた。手前のアプリ（`osascript` の frontmost）は前後で `Slack` のままで、日本語の字も普通に写った。

## 決定

- 総合試験のブラウザは、インストール済みの Google Chrome を `chromium.launch({ channel: 'chrome', headless: true })` で動かす CDP の手順書だけにする。写真は `page.screenshot` で撮る。
- 窓のある Chrome、chrome-devtools の MCP、Director の claude-in-chrome は使わない。`epic-tester` の `tools:` から `mcp__chrome-devtools__*` を外す。ヘッドレスの Chrome が動かないときは出力を写して `BLOCKED`（"headless Google Chrome unavailable"）を返す。
- Playwright の同梱の Chromium（`channel` なし）は総合試験の代わりにならない。ADR-0012 の「ヘッドレスの Playwright は代わりにならない」は、この意味に狭める。インストール済みの Google Chrome のヘッドレスは本物の Chrome として数える。
- 手順書の前と後に手前のアプリを `osascript -e 'tell application "System Events" to get name of first process whose frontmost is true'` で記録し、レポートの `## 対象` に `browser.version()`、ヘッドレスであること、前と後の手前のアプリを書く。前と後は同じでなければならない。
- ADR-0094 のうち、ビルド・ブラウザの手順書・回帰の E2E を `heavy.mjs`（verify の鍵）越しに流し、1 回を 60 分より短く分ける決定は、そのまま引き継ぐ。置き換えるのは、ブラウザの手段の部分（窓のある Chrome が先、MCP が代わり）だけ。
- 文の決まりだけでは足りないので、機械の関門を足す: `.claude/settings.json` の `permissions.deny` に `mcp__chrome-devtools` と `mcp__claude-in-chrome` を入れ、PreToolUse のフック `scripts/no-visible-browser.mjs`（`Bash|Write|Edit`）が、窓を出す起動（headless を false にする指定、`--headed`、playwright の `--ui`、`PWDEBUG=`、`open -a "Google Chrome"`）を終了コード 2 で止める。
- このフックが守るのは誠実な間違い（窓を出す起動を思わず書くこと）であり、わざと逃れる書き方（式の言い換え、変数、コメントに隠す）は追わない。窓のある起動に当たる形には、playwright の `--debug` と `codegen`、Google Chrome.app の直接の起動、`open -b` も含む。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 窓のある Chrome のまま（ADR-0094） | 実際の利用者の見た目に最も近い | 試験の間、利用者の画面とブラウザが取られる |
| 同梱の Chromium のヘッドレス | 窓が出ない | 利用者が使う Chrome と別物で、ADR-0012 の趣旨に反する |
| インストール済みの Google Chrome のヘッドレス（採用） | 窓が出ない。本物の Chrome のエンジンと版 | 窓のある表示との差は残りうる（写真と手前のアプリの記録で確かめる） |
| 夜間だけ窓のある Chrome | 見た目が最も近い | 試験の時刻を縛る。やり直しが日中に起きる |

## 結果

- 総合試験は日中でも利用者の画面に出ない。
- 代わりの手段が無くなるので、ヘッドレスの Chrome が動かないと試験は止まる。その場合は BLOCKED で原因を直す。
- 守ること: `epic-tester` と `delivery.md` に、窓のある起動と MCP・claude-in-chrome を書かない（`scripts/epic-tester-rules.test.ts` が確かめる）。
