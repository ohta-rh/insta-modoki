---
type: ADR
title: "ADR-0087: 非公開アカウントの投稿は承認したフォロワーと本人だけが見え、判定は contentVisibleCondition に足す（名前と数は誰にでも見せる）"
description: "非公開の判定を ADR-0081 の共通の条件の content 側に足し、フォローを承認制にするリクエストの表 follow_requests を足す。人の行（検索・プロフィールの名前と数）は誰にでも見せる。"
tags: [security, architecture]
status: stable
---

# ADR-0087: 非公開アカウントの投稿は承認したフォロワーと本人だけが見え、判定は contentVisibleCondition に足す（名前と数は誰にでも見せる）

- ステータス: 採用
- 日付: 2026-12-07
- 決定者: エージェント（委任された判断。#66。方針は issue に決まっていたものを記録する）
- 関連: [ADR-0081](0081-visibility-is-decided-by-one-shared-condition.md) / [ADR-0014](0014-code-in-feature-slices.md) / [ADR-0019](0019-d1-and-drizzle.md) / #66 / #105

## 背景

- 企画書の機能 14「非公開アカウント（フォロー承認制）」。`users.is_private` の列は M1 からあるが、読み取りは使っていない。
- ADR-0081 で、全ての読み取りと書き込みが `contentVisibleCondition` / `profileVisibleCondition` を通る。#105 でその登録の検査（`read-paths.test.ts`）も入った。
- D1 に対話的なトランザクションは無い（ADR-0019）。

## 決定

- 非公開の判定は `contentVisibleCondition` に足す。偽になるのは、作者が非公開（`users.is_private = 1`）で、閲覧者が作者本人でも、作者の `follows` の相手（承認したフォロワー）でもないとき。未ログインは公開の作者だけ見える。ブロックの条件（`profileVisibleCondition`）は先に効き、重なればブロックが勝つ。`canViewContent` と手書きの文の `contentVisibleSql` も同じ式。
- `profileVisibleCondition` は変えない。非公開の人の名前・アイコン・自己紹介・投稿数・フォロワー数・フォロー中の数と、検索の結果の行は誰にでも見せる。
- 条件の内側の `users` / `follows` には別名（`pv_u` / `pv_f`）を付ける。呼ぶ側の文に同じ表があっても外側の列を隠さない。
- フォローの承認は表 `follow_requests`（`requester_id`, `target_id`, `created_at`。主キーは組。自分宛ては CHECK で禁止）で持つ。承認済みのフォロワーは今までどおり `follows` の行で、`follows` の意味は変えない。承認は `follow_requests` の行を `follows` へ移す（1 つの `db.batch`）。非公開 → 公開にするときは、保留中の全てのリクエストを同じ `db.batch` で承認する。公開 → 非公開は既存のフォロワーをそのままにする。
- 非公開で未承認の相手への `follow` は、`follow_requests` に行を足すだけで、`follows` も通知も作らない。1 人が保留にできるのは 100 件まで。`unfollow` は保留中のリクエストも消す。ブロックは両方向のリクエストも消す。承認・削除は呼んだ本人宛てのリクエストだけに働く。承認では通知を作らない（通知の種類を増やすのは別の PBI）。
- おすすめ（`listSuggestedUsers`）の「フォロー中の人」の集計と人気順の集計は、フォローした側に `contentVisibleSql` を当て、見えない非公開アカウントのフォローの関係を理由と順番に出さない。
- 画像の URL 自体は保護しない（推測できない UUID。認可つきの配信は本番の設計が要る）。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 処理ごとに非公開を見る | 処理に合わせた最小の問い合わせ | 足し忘れが漏れになる。#64・#105 で全処理に当てた条件と二重になる |
| 投稿ごとの公開範囲 | 柔軟（一部だけ限定公開） | 企画書は「アカウント」の単位。全ての投稿の作成・編集・一覧に値が要る |
| 共通の条件の content 側に足す（採用） | 1 か所。呼ぶ側は変えない。#105 の登録の検査がそのまま足し忘れを見張る | 行ごとの部分問い合わせが増える（`users` の主キーと `follows` の主キーで引く） |

## 結果

- 承認していない人（未ログインを含む）に、非公開アカウントの投稿・ストーリー・コメントの一覧・いいねした人・フォロワーとフォロー中の一覧は、どの読み取りからも返らない（取得は NOT_FOUND、一覧は除かれる）。承認を失う（フォロー解除・ブロック）と次の読み取りから見えない。
- 受け入れるコスト: 条件は `NOT EXISTS` の部分問い合わせで、閲覧者が誰でも行ごとに `users` と `follows` の索引の探索が増える。`follows` の行が「承認済み」を兼ねるので、承認したフォロワーを外す操作は無い（企画書に無い）。
- 守ること: 新しい読み取りは `contentVisibleCondition`（または `contentVisibleSql`）を使い、`read-paths.test.ts` に登録する。人の行だけを出す読み取りは `profileVisibleCondition`。
