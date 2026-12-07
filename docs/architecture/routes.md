---
type: Architecture
title: 画面の URL とサーバーの処理
description: 全ての画面の URL、サーバーの処理（名前・入力・出力・エラー）、予約したユーザー名。PBI の「実装方針 › 入出力」はこの文書の処理名を参照する。
tags: [architecture, routes, api]
status: stable
---

# 画面の URL とサーバーの処理

ルートのファイルを置く場所は [overview.md](overview.md) の「ルートのファイルの場所」に従う（Next.js の App Router、`src/app/`）。ルートのファイルは薄く、`src/features/<slice>/` の部品を組み合わせるだけにする（[ADR-0014](../adr/0014-code-in-feature-slices.md)）。

## 画面

| URL | 画面 | ログイン | Milestone |
|---|---|---|---|
| `/` | ホームフィード（未ログインは `/accounts/login` へ） | 要 | M1 |
| `/accounts/signup` / `/accounts/login` | サインアップ / ログイン | 不要（ログイン済みは `/` へ） | M1 |
| `/accounts/logout` | ログアウトの確認 | 要 | M1 |
| `/accounts/edit` | プロフィールの編集 | 要 | M1 |
| `/create` | 投稿の作成。ナビの「投稿」から開くと、見ている画面の上にモーダル（選ぶ → 切り取る → キャプションの 3 段）で重なる（intercepting route。直接開く・再読み込み・スクリプトの前は 1 ページのフォーム。[ADR-0061](../adr/0061-create-modal-intercepts-from-a-root-modal-slot.md)） | 要 | M1 |
| `/p/[postId]` | 投稿詳細 | 不要 | M1 |
| `/[username]` | プロフィール。タブは「投稿」と、本人だけの「保存済み」（`?tab=saved`。本人以外・他の値は「投稿」になり、保存は読まない）。グリッドの投稿を押すと `/p/[postId]` がモーダルで開く（intercepting route。直接開く・再読み込みは通常の投稿詳細。[ADR-0043](../adr/0043-profile-grid-modal-by-intercepting-route.md)） | 不要 | M1 |
| `/[username]/followers` / `/[username]/following` | フォロワー / フォロー中の一覧 | 不要 | M1 |
| `/admin` | 管理。タブ「投稿」「利用者」（`role="tablist"`）に 20 件ずつの一覧と「削除」（確認の `<dialog>` つき）、`/admin/invites` へのリンク。管理者でない利用者は「ページが見つかりません」（存在を知らせない）、未ログインは `/accounts/login` へ。通報は M4 | 管理者 | M2 |
| `/admin/invites` | 招待コードの管理（発行・一覧・コピー・失効。管理者でない利用者は「ページが見つかりません」） | 管理者 | M2 |
| `/explore` / `/explore/search` / `/explore/tags/[tag]` | 発見 / 検索 / ハッシュタグ | 要 | M3 |
| `/notifications` | 通知 | 要 | M3 |
| `/stories/create` / `/stories/[username]` | ストーリーの投稿 / ビューア（ホームなど `(app)` の画面から開くとモーダルで重なる（intercepting route。直接開く・再読み込みは全画面）） | 要 | M3 |
| `/direct` / `/direct/[conversationId]` | DM の一覧 / 会話 | 要 | M4 |
| `/reels` | リール（縦型の短い動画。画面の高さいっぱいで 1 本ずつ止まり、画面に入った 1 本だけが再生される。任意） | 要 | M4 |
| `/reels/create` | リールの投稿（MP4・60 秒・50MB まで。選んだ時点で長さを確かめる。任意） | 要 | M4 |
| `/accounts/blocked` | ブロックした利用者の一覧（「ブロックを解除」、「もっと見る」）。ブロックした直後は `?blocked=<username>` で `role="status"` の「<ユーザー名> さんをブロックしました」が出る | 要 | M4 |
| `/accounts/requests` | フォローリクエストの一覧（各行に「承認」「削除」、押した行は消える、「もっと見る」、0 件は「フォローリクエストはありません」）。自分のプロフィールの「フォローリクエスト N 件」から開く | 要 | M4 |
| `/e2e-harness/upload` | 写真の選択部品の確認用（E2E 用。`E2E_HARNESS=1`（Playwright の webServer だけが渡す）で、かつ `APP_ENV` が `production` でないときだけ表示。それ以外は 404） | 不要 | M1 |
| `/e2e-harness/db`（POST） | E2E の準備の書き込み（利用者・投稿・フォロー・コメント・回数制限の行）を、アプリ自身の D1 の束縛で行う。JSON で名前つきの操作を 1 つ受け取り、SQL は受け取らない。`/e2e-harness/upload` と同じ条件（`E2E_HARNESS=1` で、かつ `APP_ENV` が `production` でない）のときだけ動き、それ以外は 404（[ADR-0041](../adr/0041-e2e-setup-writes-go-through-the-app.md)） | 不要 | M1 |
| `/about` | 紹介 | 不要 | M4 |

### 予約したユーザー名

`accounts`、`p`、`create`、`explore`、`notifications`、`stories`、`direct`、`reels`、`admin`、`about`、`api`、`static`、`assets`、`_next`、`favicon.ico`、`robots.txt`、`manifest.webmanifest`、`sw.js`。

## サーバーの処理

全ての処理は `src/features/<slice>/api/<name>.ts` に 1 つずつ置き、入力を Zod のスキーマ（`src/features/<slice>/model/schema.ts`）で検証する。失敗は [conventions.md](conventions.md) の「エラー」の形で返す。「本人」は、セッションの利用者が対象の持ち主であること。

| 処理 | slice | 入力 | 成功 | 主なエラー |
|---|---|---|---|---|
| `signUp` | auth | email, username, displayName, password（8〜72 字）, inviteCode（M2〜。環境変数 `INVITE_REQUIRED` が `true` のとき必須、そうでなければ省略可で、付いていれば同じ検証。前後の空白を除き大文字にする） | セッションを作り `{ username }` | VALIDATION（`inviteCode`: 不明・失効・期限切れ・使い切り・未入力）、CONFLICT（`username` / `email`）、RATE_LIMITED |
| `checkUsername` | auth | username | `{ available: boolean }` | VALIDATION |
| `logIn` | auth | email, password | セッションを作る | UNAUTHENTICATED（文言は 1 つ）、RATE_LIMITED |
| `logOut` | auth | – | セッションを消す | – |
| `createInvite` | invite | maxUses（1〜100 の整数）, expiresInDays?（1〜90 の整数、既定 7） | `InviteView`（`code`・`maxUses`・`usedCount`・`expiresAt`・`revokedAt`・`createdAt`・`status`） | UNAUTHENTICATED、FORBIDDEN（管理者のみ）、VALIDATION |
| `listInvites` | invite | cursor? | `Page<InviteView>`（20 件、新しい発行順） | UNAUTHENTICATED、FORBIDDEN、VALIDATION |
| `revokeInvite` | invite | code | `{ revoked: true }`（失効済みでも同じ。`revoked_at` は最初の時刻のまま） | UNAUTHENTICATED、FORBIDDEN、VALIDATION、NOT_FOUND |
| `adminDeletePost` | admin | postId | `{ deleted: true }`（行と、media・likes・comments の連鎖、ファイルを消す。`admin_actions` の行を同じ batch で足す。ファイルの削除が失敗しても行は戻さず `storage_orphans` に記録する） | UNAUTHENTICATED、FORBIDDEN（`users.role` が `'admin'` でない）、NOT_FOUND（無い・UUID でない）、VALIDATION（余計な項目） |
| `adminDeleteUser` | admin | username（小文字にしてから引く） | `{ deleted: true }`（利用者の行・投稿・media・いいね・コメント・フォロー・セッション・ストーリー・通知・保存と、写真・ストーリー・アイコンのファイルを消す。触れられた他人の投稿の `like_count` と `comment_count` は実際の行の数に数え直す。`admin_actions` の行を同じ batch で足す） | UNAUTHENTICATED、FORBIDDEN（管理者でない・自分・別の管理者）、NOT_FOUND、VALIDATION（余計な項目） |
| `listAdminPosts` | admin | cursor? | `Page<AdminPostRow>`（20 件、新しい順。`{ id, authorUsername, captionExcerpt（先頭 50 字）, createdAt }`） | UNAUTHENTICATED、FORBIDDEN、VALIDATION（壊れたカーソル・余計な項目） |
| `listAdminUsers` | admin | query?（ユーザー名の前方一致。小文字にして、`%` `_` は文字として扱う）, cursor? | `Page<AdminUserRow>`（20 件、新しい登録順。`{ username, displayName, role, postCount, createdAt }`） | UNAUTHENTICATED、FORBIDDEN、VALIDATION |
| `reportPost` | report | postId, reason（`'spam'` / `'inappropriate'` / `'copyright'` / `'other'`） | `{ reported: true }`（何度呼んでも同じ。同じ利用者の同じ投稿は 1 行のままで最初の理由が残り、回数制限を使わない。見えない投稿は [ADR-0081](../adr/0081-visibility-is-decided-by-one-shared-condition.md) の `contentVisibleCondition` で NOT_FOUND） | UNAUTHENTICATED、VALIDATION（自分の投稿は `fieldErrors.postId`、理由は `fieldErrors.reason`）、NOT_FOUND（無い・UUID でない・見えない）、RATE_LIMITED |
| `listReports` | admin | cursor? | `Page<ReportView>`（20 件、`status = 'open'` だけを `created_at` の新しい順） | UNAUTHENTICATED、FORBIDDEN、VALIDATION（壊れたカーソル） |
| `resolveReport` | admin | reportId, action（`'remove'` / `'dismiss'`） | `{ resolved: true }`（`remove` は `removePost` で投稿・同じ投稿の他の通報（CASCADE）・ファイルを消し、`delete_post` と `resolve_report` を同じ batch で記録する。`dismiss` はその通報だけを `dismissed` にして `resolve_report` を同じ batch で記録する） | UNAUTHENTICATED、FORBIDDEN、NOT_FOUND（無い・閉じている・UUID でない）、VALIDATION（action） |
| `getProfile` | profile | username | `ProfileView`（[conventions.md](conventions.md)） | NOT_FOUND |
| `listProfilePosts` | profile | username, cursor? | `Page<PostThumb>`（12 件） | NOT_FOUND |
| `updateProfile` | profile | displayName, bio, avatarKey? | `ProfileView`（`avatarKey` があれば、`createPost` と同じ所有の検査の後に `HEAD` で `image/webp` と大きさを確かめる） | UNAUTHENTICATED、VALIDATION |
| `setAccountPrivacy` | profile | isPrivate（boolean。`.strict()`） | `ProfileView`（同じ値でもう一度呼んでも同じ。非公開 → 公開は 1 つの `db.batch` で保留中の全てのリクエストを承認し、公開 → 非公開は既存のフォロワーを変えない） | UNAUTHENTICATED、VALIDATION |
| `requestUploadUrls` | media-upload | files: `{ contentType, size, width, height, variantSizes: { orig, w320, w640, w1080 } }[]`（1〜10。`contentType`・`size` は選んだ元の写真の形式と大きさ、`width`・`height` は縮小後の原本の画素数、`variantSizes` は変換後の WebP のバイト数。`key` は入力に無く、サーバーが作る） | `{ uploads: { key, putUrls: { orig, w320, w640, w1080 } }[] }`（有効期限 5 分。署名に `Content-Type: image/webp` と宣言した長さを含める） | UNAUTHENTICATED、VALIDATION、PAYLOAD_TOO_LARGE、RATE_LIMITED |
| `createPost` | post-create | caption, media: `{ key, width, height, altText, thumbhash }[]`（1〜10）, clientRequestId | `{ postId }`（`media[].key` は `^media/<セッションの userId>/<UUIDv7>$` の形で、他の行に参照済みでないこと。違えば何も消さずに VALIDATION。通ったキーを `HEAD` し、`image/webp` でない・宣言より大きいものは拒否して消す。同じ `clientRequestId` の同時の 2 回は、どちらも 1 時間 30 件の数に入ることがある（連打で最大 +1。投稿は 1 件）。同じキーを別の投稿が同時に使うと、先の 1 件だけが通り、後は VALIDATION。キャプションのタグを同じ batch で保存する。タグは 30 個まで・1 個 100 字まで、超えれば行も回数制限も使わず VALIDATION） | UNAUTHENTICATED、VALIDATION、RATE_LIMITED |
| `requestStoryUpload` | story | `{ kind: 'image', files: [UploadFile] }`（1 件。`UploadFile` は `requestUploadUrls` と同じ形）または `{ kind: 'video', contentType: 'video/mp4', size, durationMs }`（`durationMs` は 15,000 以下。`size` は 31,457,280 以下） | 写真 `{ key, putUrls: { orig, w320, w640, w1080 } }`（`image/webp`・宣言した長さで署名）、動画 `{ key, putUrls: { video } }`（`video/mp4`・`size` で署名）。`key` は `stories/<セッションの userId>/<UUIDv7>`、有効期限 5 分。枠は写真の投稿と同じ `upload:user:<id>`（1 回 1 枚と数える） | UNAUTHENTICATED、VALIDATION、PAYLOAD_TOO_LARGE、RATE_LIMITED |
| `createStory` | story | key, type（`'image'` / `'video'`）, width?, height?, altText（前後の空白を除いて 0〜500 字。写真は `width`・`height` が必須で 1〜2,048、動画は送らない） | `{ storyId }`（`key` は `^stories/<セッションの userId>/<UUIDv7>$`。他人の `stories/<他の id>/…` は FORBIDDEN、他の形・ファイルが無い・形式か大きさが合わないものは VALIDATION（「アップロードが完了していません」）。同じ `key` の 2 回目は 1 回目の `storyId` で、1 時間 30 件の数に入れない。動画の長さと画素は `video.mp4` の `mvhd`・`tkhd` から読み、15,000 ms を超えれば VALIDATION（「動画は 15 秒までです」）。`expires_at` = `created_at` + 24 時間） | UNAUTHENTICATED、FORBIDDEN、VALIDATION、RATE_LIMITED |
| `requestReelVideoUpload` | reels | key（`requestUploadUrls` で出したポスターのキー）, contentType（`video/mp4` だけ）, size（1〜52,428,800） | `{ putUrl }`（`<key>/orig.mp4`。有効期限 5 分。`Content-Type: video/mp4` と `size` で署名。`key` は `^media/<セッションの userId>/<UUIDv7>$` で、まだどの `media` の行にも使われていない。枠は `upload:user:<id>`） | UNAUTHENTICATED、VALIDATION（`fieldErrors.video`: 「MP4 の動画を選んでください」「動画を選び直してください」）、PAYLOAD_TOO_LARGE（「動画が大きすぎます（50MB まで）」）、RATE_LIMITED |
| `createReel` | reels | caption（2,200 字まで）, video: `{ key, durationMs, altText（0〜500 字）, thumbhash }`, clientRequestId | `{ postId }`（`<key>/orig.mp4`（`video/mp4`、50MB まで）とポスターの 4 つの WebP が揃っていること。長さと画素は `mvhd`・`tkhd` から読み、60,000 ms を超えれば VALIDATION（「動画は 60 秒までです」）、MP4 として読めなければ「MP4 の動画を選んでください」、申告と 500 ms を超えて違えば「動画を選び直してください」。`media.duration_ms` はサーバーが読んだ値。枠は写真の投稿と同じ `post:user:<id>`。同じ `clientRequestId` の 2 回目は 1 回目の `postId`） | UNAUTHENTICATED、VALIDATION、PAYLOAD_TOO_LARGE、RATE_LIMITED |
| `listReels` | reels | cursor? | `Page<ReelView>`（動画の投稿だけを `posts.created_at` と `id` の新しい順に 5 件。壊れたカーソルは VALIDATION） | UNAUTHENTICATED、VALIDATION |
| `listStoryTray` | story | – | `StoryTrayView = { me: UserSummary, hasOwn: boolean, items: StoryTrayItem[] }`（`items` は 50 件まで）。`StoryTrayItem = { user: UserSummary, hasUnseen: boolean, latestAt: string }`（ISO 8601）。未読の人が先、同じなかでは新しいストーリーの人が先。自分は `items` に入れず `hasOwn` で返す。HTTP の入口と Server Action は無く、ホームのサーバーコンポーネントだけが呼ぶ | UNAUTHENTICATED |
| `getStoryReel` | story | `{ username }`（小文字にしてから引く） | `StoryReel = { user: UserSummary, isMe: boolean, stories: StoryItemView[], startIndex: number, nextUsername: string \| null }`（`stories` は期限内を古い順。`startIndex` は自分以外なら最初の未読、全て既読か自分なら 0。`nextUsername` は閲覧者のトレイ（`buildTray`）の並びで今の人より後ろにいて未視聴が残っている最初の人（全件視聴済みの人は飛ばす）、自分なら先頭から数えて未視聴が残っている最初の人、いなければ `null`。`StoryItemView` の `viewerCount` は自分のストーリーだけ数で、他人のは `null`。`storage_key` は返さず、`srcset`・`videoUrl` の URL だけを返す） | UNAUTHENTICATED、NOT_FOUND（利用者がいない、または期限内のストーリーが無い） |
| `markStoryViewed` | story | `{ storyId }`（UUID でなければ問い合わせずに NOT_FOUND） | `{ viewed: true }`（何度呼んでも同じ。他人のストーリーなら `story_views` に 1 行、自分のなら行を作らない） | UNAUTHENTICATED、NOT_FOUND（無い・期限切れ・UUID でない） |
| `listStoryViewers` | story | `{ storyId, cursor? }` | `Page<UserSummary>`（20 件、新しい閲覧順。投稿者だけ） | UNAUTHENTICATED、FORBIDDEN（投稿者ではない）、NOT_FOUND、VALIDATION（壊れたカーソル） |
| `listTagPosts` | hashtag | tag, cursor? | `Page<PostTile> & { name, postCount }`（12 件。タグは大文字小文字・全角半角を問わない。投稿が全て消えたタグは空の一覧） | UNAUTHENTICATED、NOT_FOUND、VALIDATION（壊れたカーソル） |
| `getPost` | post | postId | `PostView` | NOT_FOUND |
| `deletePost` | post | postId | `{ deleted: true }`（既に無い投稿には、ログインしていれば誰にでも同じ結果を返す。持ち主を確かめる対象が無いため） | UNAUTHENTICATED、FORBIDDEN、NOT_FOUND |
| `likePost` / `unlikePost` | like | postId | `{ liked, likeCount }`（何度呼んでも同じ結果） | UNAUTHENTICATED、NOT_FOUND |
| `savePost` / `unsavePost` | bookmark | postId | `{ saved }`（何度呼んでも同じ結果） | UNAUTHENTICATED、VALIDATION（余計な項目）、NOT_FOUND |
| `listSavedPosts` | bookmark | cursor?（本人の保存だけ。利用者を指定する項目は無い） | `Page<PostTile>`（12 件、保存した新しい順。カーソルの id は `post_id`） | UNAUTHENTICATED、VALIDATION（壊れたカーソル・余計な項目） |
| `listLikers` | like | postId, cursor? | `Page<UserSummary>`（20 件） | NOT_FOUND |
| `listReplies` | comment | commentId（親のコメントの ID）, cursor? | `Page<CommentView>`（20 件、古い順）。親でない・存在しないコメントは NOT_FOUND、壊れたカーソルは VALIDATION | NOT_FOUND、VALIDATION |
| `listComments` | comment | postId, cursor? | `Page<CommentView>`（親 20 件、返信は親ごとに最初の 3 件と件数） | NOT_FOUND |
| `addComment` | comment | postId, body（前後の空白を除いて 1〜2,200 字）, parentId?（同じ投稿のコメント。返信への返信は親の `parent_id` に付け替える）, clientRequestId | `CommentView`（同じ `clientRequestId` の 2 回目は 1 回目と同じ結果で、回数制限を消費しない） | UNAUTHENTICATED、VALIDATION、NOT_FOUND、RATE_LIMITED |
| `deleteComment` | comment | commentId | `{ deleted: true }`（親を消すと返信も消え、`comment_count` は消えた行の数だけ減る） | UNAUTHENTICATED、FORBIDDEN（本人でも投稿者でもない）、NOT_FOUND |
| `follow` | follow | username | `{ following, requested, followerCount }`。公開の相手（と、フォロー済みの相手）は `{ following: true, requested: false }`。非公開で未承認の相手は `follow_requests` に行を足すだけで `{ following: false, requested: true }`（何度呼んでも同じ。`follows` と通知は作らない）。保留が 100 件のとき（既に出したものへの再送は除く）は VALIDATION | UNAUTHENTICATED、VALIDATION（自分自身・保留が 100 件。`fieldErrors.username`）、NOT_FOUND（ブロックの関係の相手を含む） |
| `unfollow` | follow | username | `{ following: false, requested: false, followerCount }`（フォローも保留中のリクエストも消す。何度呼んでも同じ） | UNAUTHENTICATED、NOT_FOUND |
| `listFollowRequests` | follow | cursor? | `Page<UserSummary>`（20 件。宛先はセッション。`created_at` の新しい順、カーソルの id は `requester_id`） | UNAUTHENTICATED、VALIDATION（壊れたカーソル） |
| `approveFollowRequest` | follow | username（リクエストした人） | `{ approved: true, followerCount }`（呼んだ本人宛てのリクエストだけに働く。1 つの `db.batch` でリクエストを `follows` に移す。何度呼んでも同じ。通知は作らない） | UNAUTHENTICATED、VALIDATION、NOT_FOUND（リクエストも関係も無い・ブロックの関係） |
| `rejectFollowRequest` | follow | username | `{ rejected: true }`（呼んだ本人宛てのリクエストだけを消す。リクエストが無くても同じ） | UNAUTHENTICATED、VALIDATION、NOT_FOUND（利用者が無い） |
| `listFollowers` / `listFollowing` | follow | username, cursor? | `Page<UserSummary>`（20 件） | NOT_FOUND |
| `listSuggestedUsers` | follow | –（余計な項目は VALIDATION） | { items: (UserSummary & { reason })[] }（5 人まで。閲覧者のフォロー中の人がフォローしていて閲覧者がフォローしていない人を、その数の多い順、同じなら新しいアカウントが先。足りなければフォロワーの多い順（同じなら新しいアカウント）で埋める。自分は入れない。1 回の問い合わせ、束縛 1 個。HTTP の入口と Server Action は無く、ホームのサーバーコンポーネントだけが呼ぶ。費用: `pop` の集計が `follows` 全体を読み（EXPLAIN QUERY PLAN は `follows_followee_created_idx` の全走査と ORDER BY の一時 B-tree）、`users` 全体を並べ替えるので、ホームを開くたびに行を読む。デモの規模では問題ないが、利用者が増える前に見直す（D1 無料枠の読み取り行数）） | UNAUTHENTICATED、VALIDATION |
| `listNotifications` | notification | cursor? | `Page<NotificationView>`（20 件、`created_at` の新しい順、同じ時刻は `id` の降順）。宛先はセッションの利用者だけで、入力に利用者の項目は無い（余計な項目は VALIDATION）。コメントは先頭 100 字と切ったかどうか | UNAUTHENTICATED、VALIDATION（壊れたカーソル・余計な項目） |
| `getUnreadNotificationCount` | notification | – | `{ count }`（`read_at IS NULL` の数。100 で頭打ち） | UNAUTHENTICATED |
| `streamNotifications` | notification | –（セッション） | `GET /api/notifications/stream`。`text/event-stream`。最初に `retry: 1000` と `event: unread` / `data: {"unreadCount":N}`、その後は変わったときだけ同じイベント、15 秒ごとに `: ping`、60 秒で終わる（[ADR-0050](../adr/0050-notifications-via-sse-with-d1-checks.md)） | UNAUTHENTICATED（401、JSON。イベントは流さない） |
| `markNotificationsRead` | notification | – | `{ readCount }`（自分宛ての未読を全て既読にした数。何度呼んでも同じ状態） | UNAUTHENTICATED |
| `getPushConfig` | push | – | `{ publicKey: string \| null }`（`VAPID_PUBLIC_KEY` と `VAPID_PRIVATE_KEY` の両方が正しい形のときだけ公開鍵。それ以外は null で、スイッチは描かれない） | UNAUTHENTICATED、VALIDATION（余計な項目） |
| `subscribePush` | push | endpoint（1〜2,048 字。許可した origin だけ: 既定は `https://fcm.googleapis.com`・`https://updates.push.services.mozilla.com`・`https://*.push.apple.com`・`https://*.notify.windows.com`、`PUSH_ALLOWED_ORIGINS` で足せる。`http:` は一覧にある `localhost` / `127.0.0.1` で `APP_ENV` が `production` でないときだけ）, keys: `{ p256dh（base64url 87 字、先頭が 0x04）, auth（base64url 22 字） }` | `{ subscribed: true }`（同じ endpoint は 1 行。持ち主と鍵は呼んだ利用者のものに置き換わる） | UNAUTHENTICATED、VALIDATION（`fieldErrors.endpoint` / `fieldErrors.keys`。11 台目は `fieldErrors.endpoint` = 「登録できる端末は 10 台までです」）、RATE_LIMITED |
| `unsubscribePush` | push | endpoint | `{ subscribed: false }`（何度呼んでも同じ。自分の行だけを消す） | UNAUTHENTICATED、VALIDATION（形） |
| `startConversation` | dm | username（1〜30 字。小文字にしてから引く） | `{ conversationId }`（既にあれば同じ id。2 人の組で 1 つ） | UNAUTHENTICATED、VALIDATION（自分自身・形）、NOT_FOUND |
| `getConversation` | dm | conversationId（UUID でなければ問い合わせずに NOT_FOUND） | `ConversationSummary & { peerLastReadAt: string \| null }`（相手が最後に読んだ時刻。会話画面の「既読」に使う） | UNAUTHENTICATED、NOT_FOUND（参加者でない・無い） |
| `listConversations` | dm | cursor? | `Page<ConversationSummary>`（20 件、`last_message_at` の新しい順、同じ時刻は `id` の降順。メッセージが 0 の会話は出さない。各項目の `unreadCount` は、相手が送り `created_at > 自分の last_read_at` のメッセージの数で、100 で頭打ち（0〜100。100 は 100 以上）） | UNAUTHENTICATED、VALIDATION（壊れたカーソル） |
| `markConversationRead` | dm | conversationId（UUID でなければ NOT_FOUND） | `{ lastReadAt }`（自分の行だけを `max(coalesce(last_read_at, 0), now)` で書く。何度呼んでも、時計が戻っても、時刻は戻らない） | UNAUTHENTICATED、NOT_FOUND（参加者でない・無い。他の参加者の行は変わらない） |
| `replyToStory` | dm | storyId（UUID）, body（前後の空白を除いて 1〜1,000 字）, clientRequestId（UUID） | `MessageView`（`kind: 'story_reply'`。投稿者との会話が無ければ作る。同じ `clientRequestId` の 2 回目は 1 回目と同じ結果） | UNAUTHENTICATED、VALIDATION（`fieldErrors.body` =「1〜1,000 字で入力してください」、自分のストーリーは `fieldErrors.storyId` =「自分のストーリーには返信できません」）、NOT_FOUND（無い・UUID でない・`expires_at` ちょうど以降）、RATE_LIMITED（`message:user:<id>` 1 時間 300 通。`sendMessage` と同じ枠） |
| `listMessages` | dm | conversationId, cursor? | `Page<MessageView>`（30 件、`(created_at, id)` の新しい順） | UNAUTHENTICATED、NOT_FOUND、VALIDATION（壊れたカーソル） |
| `blockUser` | block | username（小文字にしてから引く。余計な項目は VALIDATION） | `{ blocked: true }`（何度呼んでも同じ。相手に先にブロックされていても成功する。1 つの `db.batch` で `blocks` の行と、`follows` と保留中の `follow_requests` の両方向の削除。通知と DM の行は消さない） | UNAUTHENTICATED、VALIDATION（自分自身。`fieldErrors.username`）、NOT_FOUND、RATE_LIMITED |
| `unblockUser` | block | username | `{ blocked: false }`（何度呼んでも同じ。ブロックしていなくても同じ。フォローは戻さない） | UNAUTHENTICATED、NOT_FOUND、RATE_LIMITED |
| `listBlockedUsers` | block | cursor? | `Page<UserSummary>`（20 件、`blocks.created_at` の新しい順、カーソルの id は `blocked_id`。自分がブロックした人だけ） | UNAUTHENTICATED、VALIDATION（壊れたカーソル） |
| `listNewMessages` | dm | conversationId, afterId（UUID） | `{ items: MessageView[], hasMore }`（`afterId` より後を古い順に最大 100 通） | UNAUTHENTICATED、NOT_FOUND、VALIDATION（`afterId` がその会話に無い） |
| `streamDirect` | dm | –（セッション） | `GET /api/direct/stream`。`text/event-stream`、`Cache-Control: no-store`。最初に `retry: 1000` と `event: dm` / `data: {"lastMessageAt":…,"peerReadAt":…}`（時刻だけ。本文・名前・会話の id は含まない）、その後は値が変わったときだけ同じイベント、15 秒ごとに `: ping`、60 秒で終わる（[ADR-0050](../adr/0050-notifications-via-sse-with-d1-checks.md)） | UNAUTHENTICATED（401、JSON。イベントは流さない） |
| `sendMessage` | dm | conversationId, clientRequestId（UUID）と、`{ kind: 'text', body }`（`kind` は省ける。body は前後の空白を除いて 1〜1,000 字）か `{ kind: 'image', mediaKey, width（1〜2,048）, height（1〜2,048）, thumbhash（base64、1〜100 字）}` か `{ kind: 'post', postId }`（投稿の共有。`body` を付けると VALIDATION） | `MessageView`（同じ `clientRequestId` の 2 回目は 1 回目と同じ結果）。写真の `mediaKey` は自分の `dm/<自分の id>/<UUIDv7>` で、非公開のバケットに 4 つのファイルが `image/webp` で在るものだけ | UNAUTHENTICATED、VALIDATION（`fieldErrors.body`、写真は `fieldErrors.mediaKey` =「写真を選び直してください」。他人のキー・`dm/` でないキー・ファイルが無い・`image/webp` でない・別のメッセージが使用済み）、NOT_FOUND（参加者でない・存在しない投稿か UUID でない `postId`。その場合は行が入らず、数えた 1 通は戻す）、RATE_LIMITED（テキスト・写真・投稿を合わせて 1 時間 300 通） |
| `requestMessageImageUpload` | dm | conversationId, file: `UploadFile`（`requestUploadUrls` の 1 件と同じ形） | `{ uploads: [{ key, putUrls: { orig, w320, w640, w1080 } }] }`（`key` は `dm/<自分の id>/<UUIDv7>`。署名付き PUT。有効期限 5 分。非公開のバケット `S3_PRIVATE_BUCKET`） | UNAUTHENTICATED、VALIDATION、NOT_FOUND（参加者でない）、PAYLOAD_TOO_LARGE、RATE_LIMITED（`upload:user:<id>` 1 時間 300 枚。投稿・ストーリーと同じ枠） |
| `getMessageImage` | dm | `GET /api/direct/media/[messageId]/[size]`（size は `w320` / `w640` / `w1080`） | 画像のバイト列（`image/webp`、`Cache-Control: private, no-store`）。会話の参加者だけ（[ADR-0083](../adr/0083-dm-photos-live-in-a-private-bucket-served-by-the-app.md)） | 401（JSON）、404（参加者でない・写真でないメッセージ・許可外の大きさ・UUID でない id。中身を返さない） |
| `getFeed` | feed | cursor? | `Page<PostView>`（12 件） | UNAUTHENTICATED |
| `searchUsers` | search | q（前後の空白を除いて 1〜30 字） | `{ items: UserSummary[] }`（20 件まで。ユーザー名の前方一致・部分一致・表示名の一致の順。カーソルは無い） | UNAUTHENTICATED、VALIDATION、RATE_LIMITED |
| `listExplorePosts` | explore | cursor? | `Page<PostTile>`（24 件。直近 7 日間・自分とフォロー中の人を除く・いいね数の多い順。窓の時刻はカーソルの `asOf` で固定） | UNAUTHENTICATED、VALIDATION（壊れたカーソル） |

M2 以降の処理は、その PBI が同じ形でこの表に足す。

### ブロックと見える範囲（#64、#105）

全ての読み取り（`src/features/*/api/` の `list-*.ts`・`get-*.ts`・`search-*.ts`）は、`src/shared/db/visibility.ts` の条件を当てるか、`src/features/block/model/read-paths.test.ts` の `NO_VISIBILITY` に理由を 1 行書く（どちらも無いと単体テストが落ちる）。ブロックの関係にある相手（どちら向きでも）の行は返さず、1 件の取得と書き込み（`startConversation`・`sendMessage`・`requestMessageImageUpload`・`replyToStory`・`markStoryViewed`・`savePost`）は NOT_FOUND、`GET /api/direct/media/…` は 404。通知の行・会話・保存の行は消さないので、解除すると戻る。通知の作成（`insertLikeNotification` ほか）は、受け取る人と行う人の間にブロックがあれば行を作らない。
