import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Every read of another person's rows must apply the shared visibility condition (ADR-0081). A
// read path that is added later must be registered here: either in VISIBILITY_APPLIED, or in
// NO_VISIBILITY with the reason it shows nobody else's rows. Files are only listed, never run.
const FEATURES = resolve(__dirname, '../..');

/** Paths (under `src/features/`) of reads that apply `profileVisibleCondition` / `contentVisibleCondition`. */
const VISIBILITY_APPLIED = [
  // M1 (#64)
  'comment/api/list-comments.ts',
  'comment/api/list-replies.ts',
  'feed/api/get-feed.ts',
  'follow/api/list-follow.ts',
  'follow/api/list-followers.ts',
  'follow/api/list-following.ts',
  'like/api/list-likers.ts',
  'post/api/get-post.ts',
  'profile/api/get-profile.ts',
  'profile/api/list-profile-posts.ts',
  'search/api/search-users.ts',
  // M2 (#98)
  'follow/api/list-suggested-users.ts',
  // M3, M4 (#105)
  'bookmark/api/list-saved-posts.ts',
  'dm/api/get-conversation.ts',
  'dm/api/get-message-image.ts',
  'dm/api/list-conversations.ts',
  'dm/api/list-messages.ts',
  'dm/api/list-new-messages.ts',
  'explore/api/list-explore-posts.ts',
  'hashtag/api/list-tag-posts.ts',
  'notification/api/get-unread-notification-count.ts',
  'notification/api/list-notifications.ts',
  'reels/api/list-reels.ts',
  'story/api/get-story-reel.ts',
  'story/api/list-story-tray.ts',
  'story/api/list-story-viewers.ts',
];

/** Reads that show nobody else's rows, or only to someone who may see all of them, with the reason. */
const NO_VISIBILITY: Record<string, string> = {
  'invite/api/list-invites.ts': '管理者だけの画面で、招待の行を返す',
  'admin/api/list-admin-posts.ts': '管理者は全ての投稿を見る（#39）',
  'admin/api/list-admin-users.ts': '管理者は全ての利用者を見る（#39）',
  'admin/api/list-reports.ts': '管理者だけが通報を見る（#65）',
  'push/api/get-push-config.ts': '他の利用者の行を返さない（公開鍵と設定だけ）',
  'block/api/list-blocked-users.ts': '自分がブロックした相手を出す画面そのもの',
  'follow/api/list-follow-requests.ts':
    '自分宛てのリクエストだけを返す。ブロックの相手のものはブロックで消え、profileVisibleCondition も当てている（#66）',
};

const READ_FILE = /^(list|get|search)-.+\.ts$/;

function readPaths(): string[] {
  const found: string[] = [];
  for (const slice of readdirSync(FEATURES)) {
    const api = join(FEATURES, slice, 'api');
    if (!statSync(join(FEATURES, slice)).isDirectory()) continue;
    try {
      if (!statSync(api).isDirectory()) continue;
    } catch {
      continue;
    }
    for (const name of readdirSync(api)) {
      if (READ_FILE.test(name) && !/\.test\.ts$/.test(name)) found.push(`${slice}/api/${name}`);
    }
  }
  return found.sort();
}

describe('読み取りの経路の登録', () => {
  it('list・get・search で始まる全ての処理が、登録されているか、除外の理由つきで宣言されている', () => {
    const paths = readPaths();
    const known = new Set([...VISIBILITY_APPLIED, ...Object.keys(NO_VISIBILITY)]);
    const unregistered = paths.filter((p) => !known.has(p));
    expect(unregistered, `未登録の読み取り: ${unregistered.join(', ')}`).toEqual([]);

    const both = VISIBILITY_APPLIED.filter((p) => p in NO_VISIBILITY);
    expect(both, `両方に載っている: ${both.join(', ')}`).toEqual([]);
    const stale = [...known].filter((p) => !paths.includes(p));
    expect(stale, `存在しないファイルが載っている: ${stale.join(', ')}`).toEqual([]);
    for (const [path, reason] of Object.entries(NO_VISIBILITY)) {
      expect(reason.trim(), `${path} の除外の理由が空`).not.toBe('');
    }
  });
});
