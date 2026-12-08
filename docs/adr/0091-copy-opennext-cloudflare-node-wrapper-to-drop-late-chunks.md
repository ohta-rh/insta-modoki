---
type: ADR
title: "ADR-0091: OpenNext の cloudflare-node wrapper を写し、利用者が去ったあとの chunk を捨てる"
description: "切断のあとに Next が書く chunk で Unable to enqueue が worker を止めるため、@opennextjs/aws の cloudflare-node wrapper を src/shared/opennext に写し、write だけを変える。版は 1.20.16 のまま。上流で直ったら写しを消す。"
tags: [opennext, cloudflare, streaming, e2e]
status: stable
---

# ADR-0091: OpenNext の cloudflare-node wrapper を写し、利用者が去ったあとの chunk を捨てる

- ステータス: 採用
- 日付: 2026-12-08
- 決定者: エージェント（委任された判断。#154 に Director が書いた決定を記録する）
- 関連: #154 / ADR-0011 / `src/shared/opennext/cloudflare-node-wrapper.ts` / `open-next.config.ts`

## 背景

- E2E の全部を `playwright test --project=chromium --retries=0 --repeat-each=2`（930 本）で流すと、worker のログに `Uncaught TypeError: Unable to enqueue` が出て、途中から失敗が続く。
- 2026-12-08 に確かめた（slot 1、毎回 `slot.mjs reset` のあと）:
  - `@opennextjs/cloudflare` 1.20.16（`@opennextjs/aws` 4.1.15）: 69 回、178 本が失敗、752 本が通った。
  - `@opennextjs/cloudflare` 1.20.20（`@opennextjs/aws` 4.2.2）: 138 回、198 本が失敗、732 本が通った。版を上げても直らない。
- どちらも、スタックは `Writable.write` → `OpenNextNodeResponse.ondata`。`dist/overrides/wrappers/cloudflare-node.js` の `write` は、閉じたストリームへの `controller.enqueue` が投げた例外を `callback(e)` に渡し、Writable のエラーが誰にも捕まらずに worker を止める。4.1.15 と 4.2.2 のこの部分は同じ形。
- リリースノートに、切断のあとの書き込みを直したという記載は無い。読んだもの: opennextjs-cloudflare 1.20.17〜1.20.20（https://github.com/opennextjs/opennextjs-cloudflare/releases ）、opennextjs-aws v4.1.16〜v4.2.2（https://github.com/opennextjs/opennextjs-aws/releases ）。ストリームに関する項目は v4.2.1 の「body のストリームが最初の chunk の前にエラーなら 500 を返す」（PR #1364）だけ。

## 決定

- `@opennextjs/aws` の `cloudflare-node` wrapper を `src/shared/opennext/cloudflare-node-wrapper.ts` に写す。変えるのは `write` だけ: `controller.desiredSize === null`（ストリームが閉じた・壊れた）のとき、または `enqueue` が投げたときは、chunk を捨てて `callback()` をエラーなしで呼ぶ。ヘッダー、null body の扱い、`final`、`destroy`、`abortSignal` は写したまま。
- `open-next.config.ts` で `default.override.wrapper` を、この写しを返す lazy override に差し替える。`middleware` と edge の設定は変えない。
- `@opennextjs/cloudflare` の版は 1.20.16 のまま。`package.json` と lockfile は変えない。
- アダプターの `ensureCloudflareConfig` は wrapper が文字列 `"cloudflare-node"` であることを求めて、lazy override だと投げる。`cloudflare.dangerousDisableConfigValidation: true` で警告にとどめる（ほかの要件は `defineCloudflareConfig()` のまま満たしている）。
- 警告にとどめたアダプターの検証（`ensureCloudflareConfig`）は、このリポジトリのテスト `src/shared/opennext/open-next-config.test.ts` が置き換える。wrapper 以外の要件（converter、proxyExternalRequest、cache の 3 つ、middleware の 4 つ、`edgeExternals` の `node:crypto`）に `node:stream` を足して確かめ、wrapper は写しを返す関数であることを確かめる。
- OpenNext は設定ファイルを edge 向け（browser）にまとめるため、写しが読む `node:stream` を `edgeExternals` に足す（足さないと build が `Could not resolve "node:stream"` で落ちた）。
- 上流で直ったら、写しと上の 2 つの設定を消して、文字列の `"cloudflare-node"` に戻す。上流の issue を立てるかは、外への書き込みなので利用者の判断として残す。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 版を 1.20.20 に上げる | 変更が小さい | 試したが直らない（138 回） |
| wrapper の写し（採用） | `src/` の中で直る。単体テストが書ける。上流が直ったら消せる | 上流の wrapper が変わっても自動では追わない。検証の警告を止める設定が要る |
| `node_modules` やビルドの出力を書き換える | 速い | 次のビルドで消える。範囲外 |
| 上流の修正を待つ | 写しが要らない | E2E の全部が流せない状態が続く |

## 結果

- 利用者が接続を切ったあとの chunk は捨てられ、worker は止まらない。画面と API の振る舞いは変わらない。
- 受け入れる費用: アダプターの版を上げるとき、写しが元の wrapper の変更を取り込んでいるかを見る必要がある。設定の検証の一部が警告になる。
- 守ること: 写しの元の版（`@opennextjs/aws` 4.1.15 と 4.2.2）は同じ形。アダプターを上げたら元の `cloudflare-node.js` と見比べる。
- 確認（2026-12-08、1.20.16 のまま）: 全部を `--repeat-each=2` で流して 930 本が通り、`Unable to enqueue` は 0 件（写す前は 69 回、178 本が失敗）。単体テスト `src/shared/opennext/cloudflare-node-wrapper.test.ts`、E2E の全部を `--repeat-each=2` で流して `Unable to enqueue` が 0 件（#154 の AC-2）。
