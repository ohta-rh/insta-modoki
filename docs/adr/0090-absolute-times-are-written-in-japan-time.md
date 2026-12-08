---
type: ADR
title: "ADR-0090: 画面の絶対の日時は、サーバーでもブラウザでも Asia/Tokyo で書く"
description: "絶対の日時は共有の formatDateTime（Intl.DateTimeFormat、timeZone を Asia/Tokyo に固定）でだけ書き、サーバーとブラウザで同じ文字にする。toLocaleString('ja-JP') の直呼びは使わない。"
tags: [time, hydration, ui]
status: stable
---

# ADR-0090: 画面の絶対の日時は、サーバーでもブラウザでも Asia/Tokyo で書く

- ステータス: 採用
- 日付: 2026-12-08
- 決定者: エージェント（委任された判断。#151 に書かれた決定を記録する）
- 関連: #151 / EPIC #14 の総合試験 / `src/shared/time/relative-time.ts`

## 背景

- 管理の 3 つの部品（`AdminPostTable`、`AdminUserTable`、`InviteAdmin`）は `toLocaleString('ja-JP', …)` を `timeZone` なしで呼んでいた。UTC で動く Worker は `2026/12/07 17:31`、日本時間のブラウザは `2026/12/08 2:31` と書き、ハイドレーションで React のエラー #418 が出た。
- 相対の時刻（`relative-time.ts`）と通知の期間（`period.ts`）は、もう日本時間で固定している。利用者は日本の人を想定している。

## 決定

- 絶対の日時は `src/shared/time/format-date-time.ts` の `formatDateTime` でだけ書く。`Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', dateStyle: 'medium', timeStyle: 'short' })` を module で 1 回だけ作る。
- `src` で `toLocale…('ja-JP', …)` を直に呼ばない。
- 利用者ごとのタイムゾーンの設定はしない。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 日本時間に固定した共有の関数（採用） | サーバーとブラウザで同じ文字。1 か所で直せる | 日本以外のブラウザでも日本時間で見える |
| ブラウザで描き直す（`useEffect` で書き換え） | 利用者の地域の時刻になる | 最初の描画と変わり、チラつく。SSR の文字が使えない |
| `suppressHydrationWarning` | 変更が小さい | エラーを隠すだけで、SSR とブラウザの文字は食い違ったまま |
| 利用者ごとの設定 | 正確 | 範囲外。設定と保存の設計が要る |

## 結果

- 管理の画面は、ブラウザのタイムゾーンによらず同じ文字で、エラー #418 が出ない。
- 受け入れる費用: 日本以外のブラウザでも日本時間で書かれる。
- 守ること: 画面の絶対の日時を足すときは `formatDateTime` を使う。`git grep -n -E "toLocale(String|DateString|TimeString)\(('|\")ja-JP" -- src` は 0 件。
