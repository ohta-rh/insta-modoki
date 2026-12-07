---
type: Architecture
title: データモデル
description: 全機能のテーブル・列・制約・インデックス・削除の連鎖。PBI の「実装方針 › データ」はこの文書の節を参照する。DB は D1（SQLite）に決まり（[ADR-0019](../adr/0019-d1-and-drizzle.md)）、型は「DB の型の対応」の表で写す。
tags: [architecture, data]
status: stable
---

# データモデル

企画書 05（情報設計・データモデル）を元にした決定。型は方言に依らない名前で書き（`text` / `integer` / `timestamp`（UTC）/ `boolean`）、下の「DB の型の対応」で D1 の型に写す。

## DB の型の対応

DB は D1（SQLite）。Drizzle ORM の列の定義は右の列（[overview.md](overview.md) の #23 の行）。

| この文書の型 | D1（SQLite）の型 | Drizzle ORM の列 | 備考 |
|---|---|---|---|
| `text` | `TEXT` | `text("<列>")` | UUIDv7 の `id` も文字列 |
| `integer` | `INTEGER` | `integer("<列>")` | 件数・画素・ミリ秒 |
| `timestamp`（UTC） | `INTEGER`（UTC のエポックのミリ秒） | `integer("<列>", { mode: "timestamp_ms" })` | コードでは `Date` |
| `boolean` | `INTEGER`（0 と 1） | `integer("<列>", { mode: "boolean" })` | `CHECK (<列> IN (0, 1))` を付ける |

## 共通の決まり

- 制約名は `<table>_<column>_check`（CHECK）・`<table>_<column>_unique`（UNIQUE。複数の列は `media_post_id_position_unique`）、索引名は `<table>_<列>_idx`。`migrations/0001_mvp_schema.sql` で作った名前は次のとおり（[ADR-0028](../adr/0028-first-migration-conventions-and-test-db.md)）。
  - CHECK: `users_username_check`（小文字・3〜30 字）・`users_email_check`（小文字）・`users_display_name_check`・`users_bio_check`・`users_role_check`・`users_is_private_check`・`posts_caption_check`・`posts_like_count_check`・`posts_comment_count_check`・`media_position_check`・`media_type_check`・`media_width_check`・`media_height_check`・`media_alt_text_check`・`comments_body_check`・`follows_follower_id_check`
  - UNIQUE: `users_username_unique`・`users_email_unique`・`media_post_id_position_unique`
  - 索引: `posts_author_id_created_at_id_idx`・`posts_created_at_id_idx`・`likes_post_id_created_at_idx`・`comments_post_parent_created_idx`・`follows_followee_created_idx`
- 「前後の空白を除いた長さ」の CHECK は、SQLite の `trim()` が既定では半角の空白しか除かないので、空白・タブ・改行・全角の空白などを明示して `trim(x, char(32, 9, 10, 11, 12, 13, 160, 12288))` と書く。文字数は `length()`（バイトでなく文字）。

- 主キー `id` は UUIDv7 の文字列（時系列順に並ぶ）。カーソルの並びのキーにも使う（[conventions.md](conventions.md) の「カーソル」）。
- 時刻は全て UTC の `timestamp`。列名は `created_at` / `updated_at` / `expires_at` / `read_at`。
- 外部キーは、利用者（`users`）と投稿（`posts`）からの削除を連鎖させる（`ON DELETE CASCADE`）。ストレージのファイルの削除は、行の削除と同じ処理の中で行う（[conventions.md](conventions.md) の「削除」）。
- 件数の非正規化は `posts.like_count` と `posts.comment_count` だけ。増減は行の追加・削除と同じトランザクションで行う。
- マイグレーションは PBI ごとに新しい手書きのファイル `migrations/NNNN_<name>.sql`（番号は Director が着手時に割り当てる）。`wrangler d1 migrations apply DB --local` で流す。
- 件数の増減と行の追加は同じ `db.batch([...])` に入れる（D1 は対話的なトランザクションに対応しない。[ADR-0019](../adr/0019-d1-and-drizzle.md)）。

## M1（MVP）

### users

| 列 | 型 | 制約 |
|---|---|---|
| id | text | PK（UUIDv7） |
| username | text | NOT NULL、UNIQUE。3〜30 字、`^[a-z0-9._]+$`、先頭と末尾は `.` 以外、`..` を含まない。保存時に小文字にする。予約語（[routes.md](routes.md) の「予約したユーザー名」）は不可 |
| display_name | text | NOT NULL、1〜30 字（前後の空白を除いた長さ） |
| bio | text | NOT NULL、既定値 `''`、0〜150 字 |
| avatar_key | text | NULL 可。ストレージのキー |
| email | text | NOT NULL、UNIQUE。保存時に小文字にする |
| role | text | NOT NULL、既定値 `'user'`。`'user'` / `'admin'` |
| is_private | boolean | NOT NULL、既定値 false。真のとき、投稿・ストーリー・コメントの一覧などは本人と承認したフォロワー（`follows` の行）だけが見る（#66、ADR-0087） |
| created_at / updated_at | timestamp | NOT NULL |

`email_verified`（boolean、NOT NULL、既定値 false）は Better Auth の利用者モデルが要求する列（`migrations/0002_auth.sql` で足した）。パスワードのハッシュとセッションは Better Auth のテーブル（下）に置き、`users.id` を参照する（[ADR-0030](../adr/0030-better-auth-session-and-rate-limit-rules.md)）。

### sessions / accounts / verifications

`migrations/0002_auth.sql`。Better Auth のモデル名は複数形で、`users` の `name` は `display_name`、`image` は `avatar_key` に対応する。

| テーブル | 列 | 制約 |
|---|---|---|
| sessions | id, user_id, token, expires_at, ip_address, user_agent, created_at, updated_at | PK id、FK users ON DELETE CASCADE、UNIQUE token、索引 user_id。有効期間は 30 日 |
| accounts | id, account_id, provider_id, user_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at | PK id、FK users ON DELETE CASCADE、UNIQUE (provider_id, account_id)、索引 user_id。メールとパスワードは `provider_id = 'credential'`、`password` は `pbkdf2-sha256-hmac$…` |
| verifications | id, identifier, value, expires_at, created_at, updated_at | PK id、索引 identifier（M1 では使わない） |

### posts

| 列 | 型 | 制約 |
|---|---|---|
| id | text | PK |
| author_id | text | NOT NULL、FK users ON DELETE CASCADE |
| caption | text | NOT NULL、既定値 `''`、0〜2,200 字 |
| client_request_id | text | NULL 可（SQLite は既存の表に NOT NULL の列をそのまま足せないため。アプリは常に値を入れる）。UNIQUE `(author_id, client_request_id)`（再送の判定。NULL は重複を許す。[conventions.md](conventions.md) の「書き込みの再送」） |
| like_count | integer | NOT NULL、既定値 0、0 以上 |
| comment_count | integer | NOT NULL、既定値 0、0 以上 |
| created_at | timestamp | NOT NULL |

インデックス: `(author_id, created_at DESC, id DESC)`（プロフィールとフィード）、`(created_at DESC, id DESC)`。

### media

| 列 | 型 | 制約 |
|---|---|---|
| id | text | PK |
| post_id | text | NOT NULL、FK posts ON DELETE CASCADE |
| position | integer | NOT NULL、0〜9。UNIQUE (post_id, position) |
| type | text | NOT NULL。`'image'` / `'video'`（`media_type_check`。`'video'` はリール（#53）の動画） |
| storage_key | text | NOT NULL、UNIQUE（同じ写真を 2 つの投稿が同時に使えない）。`media/<userId>/<UUIDv7>`。その下に `orig.webp`（長辺 2,048px）・`w320.webp`・`w640.webp`・`w1080.webp`（拡大はしない） |
| width / height | integer | NOT NULL、1 以上（原本の縮小後の画素） |
| alt_text | text | NOT NULL、既定値 `''`、0〜500 字 |
| thumbhash | text | NOT NULL（base64。動画ではポスターから作る） |
| duration_ms | integer | NULL 可。動画は NOT NULL で 1〜60,000、写真は NULL（`media_duration_ms_check`。`migrations/0017_media_video.sql`、#53） |

動画の投稿（リール）は `posts` の 1 行と `media` の 1 行（`position = 0`、`type = 'video'`）。`width` / `height` は動画の `tkhd` の画素、`duration_ms` はサーバーが `mvhd` から読んだ値（申告の値ではない）。`storage_key` の下に `orig.mp4`（ブラウザが上げた MP4 そのまま。変換しない。[ADR-0080](../adr/0080-reels-serve-uploaded-mp4-without-transcoding.md)）と、ポスターの `orig.webp`・`w320.webp`・`w640.webp`・`w1080.webp`（写真と同じ名前なので、写真の画面はポスター画像として出せる）を持つ。`media` を作り直すマイルストーン外の変更は `0017` で行った（SQLite は CHECK を足し替えられない。制約と索引の名前は元のまま）。

### likes

| 列 | 型 | 制約 |
|---|---|---|
| user_id | text | FK users ON DELETE CASCADE |
| post_id | text | FK posts ON DELETE CASCADE |
| created_at | timestamp | NOT NULL |

PK `(user_id, post_id)`。インデックス `(post_id, created_at DESC)`（いいねした人の一覧）。

### comments

| 列 | 型 | 制約 |
|---|---|---|
| id | text | PK |
| post_id | text | NOT NULL、FK posts ON DELETE CASCADE |
| author_id | text | NOT NULL、FK users ON DELETE CASCADE |
| parent_id | text | NULL 可、FK comments ON DELETE CASCADE。返信は 1 階層だけ: 返信への返信は、親の `parent_id` に付け替えて保存する |
| body | text | NOT NULL、1〜2,200 字（前後の空白を除いた長さ） |
| client_request_id | text | NULL 可（`posts` と同じ理由。`migrations/0006_comments_client_request_id.sql` で足した。アプリは常に値を入れる）。UNIQUE `(author_id, client_request_id)`（再送の判定。NULL は重複を許す。[conventions.md](conventions.md) の「書き込みの再送」） |
| created_at | timestamp | NOT NULL |

インデックス `(post_id, parent_id, created_at, id)`。`posts.comment_count` は返信も数える。コメントの行の追加・削除と同じ `db.batch` で増減し、親を消すときは、消える行（親と返信）の数を同じ文の中で数えて減らす（0 を下回らない）。

### follows

| 列 | 型 | 制約 |
|---|---|---|
| follower_id | text | FK users ON DELETE CASCADE |
| followee_id | text | FK users ON DELETE CASCADE |
| created_at | timestamp | NOT NULL |

PK `(follower_id, followee_id)`。CHECK `follower_id <> followee_id`。インデックス `(followee_id, created_at DESC)`。

### rate_limits

レート制限の記録（[conventions.md](conventions.md) の「レート制限」）。

| 列 | 型 | 制約 |
|---|---|---|
| key | text | 例 `login:ip:<ip>`、`post:user:<id>` |
| window_start | timestamp | 窓の始まり |
| count | integer | NOT NULL |

PK `(key, window_start)`。

### storage_orphans

行は消えたが、ストレージのファイルの削除に失敗したキー（[conventions.md](conventions.md) の「削除」）。

| 列 | 型 | 制約 |
|---|---|---|
| storage_key | text | PK |
| created_at | timestamp | NOT NULL |
| attempts | integer | NOT NULL、既定値 0 |

## M2

- **invites**: `code`（PK、英大文字と数字 10 字）、`created_by`（FK users）、`max_uses`（1〜100）、`used_count`、`expires_at`、`revoked_at`（NULL 可）、`created_at`。
- **admin_actions**（`migrations/0014_admin_actions.sql`、#39）: `id`、`admin_id`（FK users CASCADE）、`action`（`'delete_post'` / `'delete_user'` / `'resolve_report'`。`admin_actions_action_check`。`'resolve_report'` は #65 の `resolveReport` が書く）、`target_id`（投稿または利用者の id。対象を消しても記録は残すので FK を張らない）、`created_at`。インデックス `admin_actions_created_idx (created_at DESC)`。成功した削除だけが、行の削除と同じ `db.batch` で 1 行足す。

## M3

- **stories**（`migrations/0007_stories.sql`、#47）: `id`、`author_id`（FK users CASCADE）、`type`（`'image'` / `'video'`。`stories_type_check`）、`storage_key`（UNIQUE `stories_storage_key_unique`。`stories/<author_id>/<UUIDv7>`。再送の判定と、同じファイルの二重登録の防止。写真はその下に `orig.webp`・`w320.webp`・`w640.webp`・`w1080.webp`、動画は `video.mp4`）、`width`・`height`（1〜10,000。`stories_width_check` / `stories_height_check`）、`duration_ms`（写真は NULL、動画は 1〜15,000。`stories_duration_ms_check`。NULL の動画を通さないよう `IS NOT NULL` を明示する）、`alt_text`（既定 `''`、500 字以下。`stories_alt_text_check`）、`created_at`、`expires_at`（`created_at` + 86,400,000 ms ちょうど。`stories_expires_at_check`）。インデックス `stories_author_id_expires_at_idx (author_id, expires_at)`（トレイとビューア）、`stories_expires_at_idx (expires_at)`（#56 の削除。著者を問わない検索に前の索引は使えない）。`expires_at` を過ぎた行は取得時に除外し（`expires_at > now`。ちょうどの時刻は除外）、削除は #56。
- **story_views**（同上）: PK `(story_id, viewer_id)`（FK stories CASCADE、FK users CASCADE）、`created_at`。インデックス `story_views_story_id_created_at_idx (story_id, created_at DESC, viewer_id DESC)`（閲覧者一覧）、`story_views_viewer_id_idx (viewer_id)`（自分の既読）。
- **hashtags**: `id`、`name`（UNIQUE。NFKC で正規化し小文字にしたもの、1〜100 字）。**post_hashtags**: PK `(post_id, hashtag_id)`、`created_at`（投稿の時刻を写す）。インデックス `post_hashtags_hashtag_created_post_idx` `(hashtag_id, created_at DESC, post_id DESC)`（#49。`migrations/0008_hashtags.sql`）。
- **notifications**: `id`、`recipient_id`（FK users CASCADE）、`actor_id`（FK users CASCADE）、`type`（`'like'` / `'comment'` / `'follow'`）、`post_id`（NULL 可、FK posts CASCADE）、`comment_id`（NULL 可、FK comments CASCADE）、`read_at`（NULL 可）、`created_at`。`migrations/0009_notifications.sql`（#50）。制約: `notifications_type_check`（type は 3 つだけ）、`notifications_actor_id_check`（`actor_id <> recipient_id`。自分の行動は通知しない）、`notifications_target_check`（like は `post_id` あり・`comment_id` なし、comment は両方あり、follow は両方なし）。インデックス: `notifications_recipient_created_id_idx (recipient_id, created_at DESC, id DESC)`（一覧）、`notifications_recipient_unread_idx (recipient_id) WHERE read_at IS NULL`（未読数と既読化が未読の行だけを読む）、`notifications_created_at_idx (created_at)`（#59 の 90 日の削除）。作成から 90 日を過ぎた行は日次のジョブ `notification-cleanup`（`src/jobs/notification-cleanup.ts`）が 1 回最大 5,000 行（500 行 × 最大 10 文）消す。重複は部分 UNIQUE で防ぐ: `notifications_like_unique (recipient_id, actor_id, post_id) WHERE type = 'like'`（同じ人の同じ投稿へのいいねは 1 行）と `notifications_follow_unique (recipient_id, actor_id) WHERE type = 'follow'`（`follow` の再送で増えない）。comment は 1 コメント 1 行（コメントを消すと連鎖で消える）。作成と削除の文は `src/features/notification/db/statements.ts`（呼び出し元の `db.batch` の末尾に入れる。`posts` の件数の UPDATE より後ろ、ADR-0039）。
- **bookmarks**（`migrations/0010_bookmarks.sql`、#51）: PK `(user_id, post_id)`（FK users CASCADE、FK posts CASCADE）、`created_at`（保存した時刻）。インデックス `bookmarks_user_created_post_idx (user_id, created_at DESC, post_id DESC)`（保存済みの一覧。同じ時刻は `post_id` の降順でカーソルの境目が決まる）。
- **job_cursors**（`migrations/0012_job_cursors.sql`、#77）: `name`（PK。`upload-orphan-sweep:<prefix>`）、`last_key`（そのジョブが前の実行で最後に一覧したストレージのキー。`''` は次を先頭から一覧する）、`updated_at`（ミリ秒）。ジョブだけが使い、drizzle の定義は無い（[ADR-0049](../adr/0049-scheduled-jobs-run-from-cron-trigger-in-a-custom-worker-entry.md)）。

## M4

- **conversations**（`migrations/0015_dm_conversations.sql`、#60）: `id`（UUIDv7）、`pair_key`（NOT NULL。2 人の `users.id` を文字列の小さい順に `:` でつないだもの。UNIQUE `conversations_pair_key_unique`。1 対 1 の一意性をこの制約で守る）、`created_at`、`last_message_at`（NULL 可。最初のメッセージまで NULL）。
- **conversation_members**: PK `(conversation_id, user_id)`（FK conversations CASCADE、FK users CASCADE）、`last_read_at`（NULL 可。#63 が使う）。インデックス `conversation_members_user_conversation_idx (user_id, conversation_id)`。相手が退会するとその行が消え、相手の行が無い会話は一覧にも取得にも出さない（内部結合）。
- **messages**: `id`、`conversation_id`（FK CASCADE）、`sender_id`（FK users CASCADE）、`kind`（`'text'` / `'image'` / `'post'` / `'story_reply'`。`messages_kind_check`。#60 は `'text'` だけを書く）、`body`（NOT NULL、既定 `''`。`messages_body_check`: 1,000 字以下で、`text` と `story_reply` は前後の空白を除いて 1 字以上）、`media_key`（NULL 可。#62 の写真 `dm/<userId>/<UUIDv7>`）、`media_width`・`media_height`（NULL 可、1〜2,048。`messages_media_size_check`）、`media_thumbhash`（NULL 可）、`post_id`（NULL 可、FK posts SET NULL）、`story_id`（NULL 可、FK なし）、`client_request_id`（NOT NULL）、`created_at`。種類と列の組の CHECK `messages_kind_fields_check`（`text` は `media_key`・`post_id`・`story_id` が NULL、`image` は写真の 4 列が NOT NULL で `body = ''`、`post` は `media_key` が NULL で `body = ''`、`story_reply` は `story_id` が NOT NULL）。UNIQUE `messages_sender_id_client_request_id_unique (sender_id, client_request_id)`（再送の判定）、部分 UNIQUE `messages_media_key_unique (media_key) WHERE media_key IS NOT NULL`、インデックス `messages_conversation_created_id_idx (conversation_id, created_at DESC, id DESC)`。写真・投稿・返信の列を最初から持つので、#62・#104・#63 はマイグレーションを足さない。
- **blocks**（`migrations/0018_blocks.sql`、#64）: PK `(blocker_id, blocked_id)`（FK users CASCADE × 2）、`created_at`。CHECK `blocks_blocker_id_check`（`blocker_id <> blocked_id`）。インデックス `blocks_blocked_blocker_idx (blocked_id, blocker_id)`（「自分をブロックした人」を引く）、`blocks_blocker_created_idx (blocker_id, created_at DESC, blocked_id DESC)`（ブロックした人の一覧）。drizzle の定義は slice ではなく `src/shared/db/schema/blocks.ts`: 全ての読み取りが使う可視性の条件（`src/shared/db/visibility.ts`、[ADR-0081](../adr/0081-visibility-is-decided-by-one-shared-condition.md)）が読むため、shared は features を import しないので shared に置く。
- **reports**（`migrations/0019_reports.sql`、#65。drizzle の定義は `src/features/report/db/schema.ts`）: `id`、`reporter_id`（FK users CASCADE）、`post_id`（FK posts CASCADE）、`reason`（`'spam'` / `'inappropriate'` / `'copyright'` / `'other'`。`reports_reason_check`）、`status`（`'open'` / `'dismissed'`、既定 `'open'`。`reports_status_check`）、`created_at`、`resolved_at`（NULL 可）。UNIQUE `reports_reporter_id_post_id_unique (reporter_id, post_id)`、インデックス `reports_status_created_id_idx (status, created_at DESC, id DESC)`（未対応の一覧）。投稿を消すと通報の行も CASCADE で消える（消した記録は `admin_actions` の `delete_post` と `resolve_report` に残る）ので、`'removed'` の状態は行に残らない。
- **follow_requests**（`migrations/0020_follow_requests.sql`、#66。drizzle の定義は `src/features/follow/db/schema.ts`）: 非公開アカウントへの、まだ答えていないフォロー。PK `(requester_id, target_id)`（FK users CASCADE × 2）、`created_at`。CHECK `follow_requests_requester_id_check`（`requester_id <> target_id`）。インデックス `follow_requests_target_created_idx (target_id, created_at DESC, requester_id DESC)`（宛先ごとの一覧）。承認すると行は `follows` に移り、削除・取り消し・ブロック・公開に戻すときも消える。承認済みのフォロワーは今までどおり `follows` の行（[ADR-0087](../adr/0087-private-accounts-in-the-visibility-condition.md)）。
- **push_subscriptions**（`migrations/0016_push_subscriptions.sql`、#61）: `id`、`user_id`（FK users CASCADE）、`endpoint`（NOT NULL。UNIQUE `push_subscriptions_endpoint_unique`。`push_subscriptions_endpoint_check`: 1〜2,048 字）、`p256dh`（`push_subscriptions_p256dh_check`: 87 字 = 65 バイトの base64url）、`auth`（`push_subscriptions_auth_check`: 22 字 = 16 バイト）、`created_at`。インデックス `push_subscriptions_user_id_idx (user_id)`。同じ `endpoint` の再登録は `ON CONFLICT(endpoint) DO UPDATE` で持ち主と鍵を呼んだ利用者のものに置き換える（同じブラウザに別の人がログインしたとき）。1 人 10 台まで。
- 動画（任意、#53）: `media.type = 'video'`、`media.duration_ms`（1〜60,000）を `0017` で追加した（上の media の表）。
