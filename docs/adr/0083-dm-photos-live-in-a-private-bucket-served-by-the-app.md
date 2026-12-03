---
type: ADR
title: "ADR-0083: DM の写真は匿名の読み出しの無い別のバケットに置き、参加者を確かめるアプリの経路だけで配る"
description: "DM の写真は S3_PRIVATE_BUCKET（匿名で読めない）の dm/ に置き、GET /api/direct/media/<messageId>/<size> が会話の参加者だけに返す。"
tags: [security, architecture, storage]
status: stable
---

# ADR-0083: DM の写真は匿名の読み出しの無い別のバケットに置き、参加者を確かめるアプリの経路だけで配る

- ステータス: 採用
- 日付: 2026-12-03
- 決定者: エージェント（委任された判断。#62。方針は issue に決まっていたものを記録する）
- 関連: [ADR-0021](0021-browser-made-webp-and-presigned-put.md) / [ADR-0037](0037-serve-local-media-from-garage-web-endpoint.md) / [ADR-0023](0023-slots-with-garage-and-d1-files.md) / [ADR-0081](0081-visibility-is-decided-by-one-shared-condition.md) / #62

## 背景

- 投稿の画像は、バケットごとの匿名の読み出し（Garage の web endpoint、本番の R2 の公開ドメイン）から署名なしで配る（`src/shared/storage/urls.ts` の `publicUrl`）。同じバケットに DM の写真を置くと、キーを知る人は誰でも読める。
- DM の写真は会話の 2 人だけが読めなければならない。
- 1 つのバケットには匿名の読み出しを有効にするかどうかの 1 つの設定しかなく、キーの前置きごとには分けられない。

## 決定

- DM の写真は、匿名の読み出しの無い別のバケット `S3_PRIVATE_BUCKET`（ローカルのスロットでは `insta-s<N>-dm`）の `dm/<送り手の id>/<UUIDv7>/{orig,w320,w640,w1080}.webp` に置く。アップロードは署名付きの PUT（ADR-0021）で、URL は `requestMessageImageUpload` が非公開のバケット向けに発行する。
- 読むのはアプリの経路 `GET /api/direct/media/<messageId>/<size>` だけ。セッションを確かめ、メッセージと自分の参加を 1 回の結合で読み、参加者にだけ署名付きの GET で取った本文をそのまま返す（`Cache-Control: private, no-store`）。参加者でない利用者・写真でないメッセージ・許可外の大きさ・UUID でない id は 404 で、写真のことは何も返さない。
- 画面に返す `MessageView` はストレージのキーを持たず、`image.srcset` はこの経路の URL だけにする。
- 本番の R2 の非公開のバケットの作成と `S3_PRIVATE_BUCKET` の登録はユーザーの操作で、このリポジトリからは行わない。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 公開のバケットの `dm/` に、推測できないキーで置く | 設定が増えない。CDN が使える | キーを知れば誰でも読める。キーは URL・共有・ログから漏れる |
| 署名付きの GET の URL を画面に渡す | アプリを経由せず配れる | URL が転送されると期限まで誰でも読める。期限の管理と、参加者でなくなった後の取り消しができない |
| 別のバケットとアプリの経路（採用） | 読めるのは参加者だけ。参加の取り消しがすぐ効く | 画像の配信がアプリの Worker を通る。キャッシュできない。バケットが 1 つ増える |

## 結果

- DM の写真は、公開の配信の origin からも署名なしの S3 API からも読めない（結合テストで確かめる）。
- 受け入れるコスト: 写真の読み出しごとに D1 を 1 回、バケットを 1 回読む。ブラウザと CDN にキャッシュさせない。
- 守ること: 非公開のバケットに `website --allow` や公開ドメインを付けない。DM の写真を返す処理は `getMessageImage` だけにする。送らずに残った写真と退会後の写真のファイルの掃除は別の PBI（読まれる危険は無い）。
