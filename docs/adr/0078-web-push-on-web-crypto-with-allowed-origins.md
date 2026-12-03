---
type: ADR
title: "ADR-0078: Web Push は依存を足さず Web Crypto で RFC 8291 と RFC 8292 を実装し、届け先は許可した origin だけにする"
description: "Workers で動かすため、Web Push の暗号化と VAPID の署名を Web Crypto だけで書く。利用者が渡す endpoint がサーバーの送信先になるので、許可した origin の一覧で SSRF を防ぐ。"
tags: [push, security, workers]
status: stable
---

# ADR-0078: Web Push は依存を足さず Web Crypto で RFC 8291 と RFC 8292 を実装し、届け先は許可した origin だけにする

- ステータス: 採用
- 日付: 2026-12-03
- 決定者: エージェント（委任された判断。#61 の実装方針に書かれた決定を記録する）
- 関連: [ADR-0011](0011-deploy-to-cloudflare-free-tier-first.md) / [ADR-0053](0053-slice-may-add-ui-entry-to-keep-components-out-of-index.md) / #61 / #103

## 背景

- 企画書の機能 15「Web Push による通知」には、端末の購読をサーバーが持ち、通知を暗号化して Push サービスへ送る仕組みが要る。送る側の暗号化は RFC 8291（`aes128gcm`、RFC 8188）、送信元の証明は RFC 8292（VAPID）に決まっている。
- 動かす先は Cloudflare Workers で、native module を使わない（[ADR-0011](0011-deploy-to-cloudflare-free-tier-first.md)）。Node 向けの Web Push のライブラリは Node の `crypto` と `https` に頼る。
- 購読の `endpoint` は、ブラウザが作った URL を利用者がサーバーへ渡す。後でサーバーはその URL へ POST するので、そのまま受けると、サーバーに任意の宛先へ要求を送らせられる（SSRF）。

## 決定

- 暗号化と署名は Web Crypto だけで書き、依存を足さない。`src/features/push/model/webpush.ts` の `encryptPayload`（RFC 8291 の `aes128gcm`、1 レコード、平文は 3,993 バイトまで）と `vapidAuthorization`（ES256 の JWT、`exp` は 12 時間後）は、入力だけで結果が決まる純粋な関数にし、RFC 8291 の付録 A の暗号文と同じバイト列になることをテストで確かめる。
- `endpoint` は許可した origin だけを受ける。既定は `https://fcm.googleapis.com`・`https://updates.push.services.mozilla.com`・`https://*.push.apple.com`・`https://*.notify.windows.com`（`*.` は 1 つ以上のラベル）で、`PUSH_ALLOWED_ORIGINS`（カンマ区切り）で足せる。`http:` は、その一覧に完全に一致し、ホストが `localhost` か `127.0.0.1` で、`APP_ENV` が `production` でないときだけ許す（E2E の偽の Push サービス用）。ユーザー情報を含む URL、ポートが違う URL、2,048 字を超える URL は受けない。
- VAPID の鍵は環境変数 `VAPID_PUBLIC_KEY`・`VAPID_PRIVATE_KEY`・`VAPID_SUBJECT` で渡す。ローカルはスロットのスクリプトが一度だけ作り、本番の鍵は `scripts/generate-vapid-keys.mjs` で作ってユーザーが登録する。リポジトリに鍵の文字列は置かない。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| Node 向けのライブラリ（`web-push` など） | 実装済みで使われている | Node の API に頼り、native の依存を持つので Workers に載らない（ADR-0011 に反する） |
| 外部の通知サービス | 実装が要らない | 有料、または利用者の購読と通知の内容を外部に送る |
| Web Crypto で自作（採用） | 依存が増えず Workers でそのまま動く。付録 A のテストで正しさを確かめられる | 暗号の実装を自分で持つ。RFC の変更に追随する必要がある |
| `endpoint` を検査せずに受ける | 実装が小さい | SSRF になる |
| origin の許可の一覧で絞る（採用） | 実際の Push サービスだけに送れる | 新しい Push サービスが現れたら一覧を足す必要がある |

## 結果

- Workers で動く Web Push の部品が、依存なしでそろう。通知を送る PBI（#103）はこの部品を使う。
- 許可の一覧は、ブラウザの Push サービスが増えたら足す。`PUSH_ALLOWED_ORIGINS` の `http:` の例外は `APP_ENV=production` で効かなくなるので、本番に設定してはならない。
- 鍵を取り違えると購読が送れなくなるので、本番の鍵のローテーションは、購読の作り直しを伴う作業として別に決める。
