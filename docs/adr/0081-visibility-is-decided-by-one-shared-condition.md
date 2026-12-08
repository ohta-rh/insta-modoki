---
type: ADR
title: "ADR-0081: 可視性は 1 つの共通の条件で判定する（ブロックは双方向、見えないものは無いものと同じ NOT_FOUND）"
description: "全ての読み取りと書き込みが src/shared/db/visibility.ts の条件を使い、ブロックの関係にある相手と、その相手が作ったものは、存在しないときと同じ NOT_FOUND にする。"
tags: [security, architecture]
status: stable
---

# ADR-0081: 可視性は 1 つの共通の条件で判定する（ブロックは双方向、見えないものは無いものと同じ NOT_FOUND）

- ステータス: 採用
- 日付: 2026-12-03
- 決定者: エージェント（委任された判断。#64。方針は issue に決まっていたものを記録する）
- 関連: [ADR-0014](0014-code-in-feature-slices.md) / [ADR-0019](0019-d1-and-drizzle.md) / [ADR-0039](0039-like-counter-moves-by-changes-in-one-db-batch.md) / #64 / #66 / #105

## 背景

- 企画書の機能 14「ユーザーのブロック」は、ブロック中は互いのプロフィール・投稿・フィード・検索・通知・DM から見えず、フォローは解除されることを求める。
- 今の読み取りの処理は、どれも利用者どうしの関係を見ずに行を返す。1 つの処理だけ直しても別の経路から見えてしまう。
- 非公開アカウント（#66）も「見えるか」の条件を足す。読み取りごとに条件を書くと、足し忘れが出る。
- D1 に対話的なトランザクションは無い（ADR-0019）。

## 決定

- 「見えるか」の判定は `src/shared/db/visibility.ts` だけに置く。`profileVisibleCondition(viewerId, userIdColumn)`（人が見えるか）と `contentVisibleCondition(viewerId, authorIdColumn)`（その人が作ったもの・その人の一覧が見えるか）は SQL の断片を返し、問い合わせの `WHERE` に入れる。`canViewProfile` / `canViewContent` は 1 つの値を 1 回の問い合わせで判定する。
- 偽になるのは、閲覧者が未ログインでも本人でもなく、閲覧者と相手のどちら向きにも `blocks` の行があるとき。未ログイン（`viewerId = null`）と本人は常に真。`contentVisibleCondition` は今は `profileVisibleCondition` と同じで、非公開の判定（#66）はここに足し、呼ぶ側は変えない。
- 見えないものは、存在しないときと同じ `NOT_FOUND`（同じ `code` と `message`）にする。ブロックされていることを相手に知らせない。一覧は見えない行を除く。件数（`like_count` など非正規化した数）は変えない。
- 書き込みも同じ条件を使う。投稿へのいいね・コメントは投稿者に `contentVisibleCondition`、フォローは相手に `profileVisibleCondition` を当て、見えなければ `NOT_FOUND`（取り消し・解除は除く）。既存の文の `WHERE` に条件を足すだけで、問い合わせは増やさない。
- `blocks` は slice ではなく `src/shared/db/schema/blocks.ts` に置く（shared が読むので。shared は features を import しない）。`blockUser` は `db.batch` で、`blocks` の行の追加（既にあれば何もしない）と、`follows` の両方向の削除を 1 つにする。`unblockUser` はフォローを戻さない。通知と DM の行は消さず、見えなくするだけ（#105 が適用する）。
- `loadPostViews` は、閲覧者が見えない投稿者の投稿を落とす。投稿の一覧を作る全ての経路（フィード・発見・ハッシュタグなど）に効く。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| 処理ごとに条件を書く | 処理に合わせた最小の問い合わせ | 足し忘れが漏れになる。#66 の変更が全処理に及ぶ |
| SQL の VIEW（ブロックを除いた users / posts） | 呼ぶ側が意識しない | 閲覧者ごとに変わる条件を VIEW に渡せない（D1 に変数が無い）。Drizzle の型と合わない |
| 共通の条件の関数（採用） | 1 か所。#66 が呼ぶ側を変えずに足せる。問い合わせの数が増えない | 呼び忘れは防げない。全ての読み取りが登録されているかを確かめる検査が別に要る（#105） |

## 結果

- ブロックの関係にある 2 人は、M1 の読み取り・書き込みのどこからも互いを見られない。第三者の見え方は変わらない。
- 受け入れるコスト: 条件は `NOT EXISTS` の部分問い合わせで、`blocks_blocked_blocker_idx` と主キーで引く。ブロックの無い閲覧者でも、行ごとに 2 回の索引の探索が増える。
- 守ること: 新しい読み取り・書き込みは `visibility.ts` の条件を使う。M3・M4 の読み取り（ハッシュタグ・発見・保存済み・通知・ストーリー・DM・リール）への適用と、登録の検査は #105。
