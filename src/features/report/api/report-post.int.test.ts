import { and, eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createBlock } from '../../../../tests/helpers/blocks';
import { useTestDb } from '../../../../tests/helpers/db';
import { createPost } from '../../../../tests/helpers/posts';
import { sessionHeadersFor, testAuthEnv } from '../../../../tests/helpers/session';
import { createUser } from '../../../../tests/helpers/users';
import { reports } from '../../../shared/db/schema';
import { reportPost } from './report-post';

const t = useTestDb();

async function setup() {
  const env = testAuthEnv(t.d1);
  const author = await createUser(t.db, { username: 'author_rp' });
  const reporter = await createUser(t.db, { username: 'reporter_rp' });
  const post = await createPost(t.db, author.id);
  const headers = await sessionHeadersFor(t.db, env, reporter);
  return { env, author, reporter, post, headers, deps: { env, headers } };
}

const rowsOf = (reporterId: string, postId: string) =>
  t.db
    .select()
    .from(reports)
    .where(and(eq(reports.reporterId, reporterId), eq(reports.postId, postId)));

describe('reportPost', () => {
  it('同じ利用者の同じ投稿への通報は 1 件のまま', async () => {
    const { reporter, post, deps } = await setup();
    expect(await reportPost({ postId: post.id, reason: 'spam' }, deps)).toEqual({
      reported: true,
    });
    // Again, with another reason: the same answer, the first reason stays.
    expect(await reportPost({ postId: post.id, reason: 'other' }, deps)).toEqual({
      reported: true,
    });
    const rows = await rowsOf(reporter.id, post.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ reason: 'spam', status: 'open', resolvedAt: null });
  });

  it('別の利用者の通報は別の行になる', async () => {
    const { env, post, deps } = await setup();
    const other = await createUser(t.db);
    const otherDeps = { env, headers: await sessionHeadersFor(t.db, env, other) };
    await reportPost({ postId: post.id, reason: 'spam' }, deps);
    await reportPost({ postId: post.id, reason: 'copyright' }, otherDeps);
    const rows = await t.db.select().from(reports).where(eq(reports.postId, post.id));
    expect(rows.map((r) => r.reason).sort()).toEqual(['copyright', 'spam']);
  });

  it('同じ投稿への通報の繰り返しは回数制限を使わない', async () => {
    const { post, deps } = await setup();
    // 25 calls in one window: more than the limit of 20, all succeed because the report exists.
    for (let i = 0; i < 25; i++) {
      expect(await reportPost({ postId: post.id, reason: 'spam' }, deps)).toEqual({
        reported: true,
      });
    }
  }, 60_000);

  it('自分の投稿のとき VALIDATION を返す', async () => {
    const { env, author, reporter, post } = await setup();
    const own = { env, headers: await sessionHeadersFor(t.db, env, author) };
    const err = await reportPost({ postId: post.id, reason: 'spam' }, own).catch((e) => e);
    expect(err).toMatchObject({
      code: 'VALIDATION',
      fieldErrors: { postId: ['自分の投稿は通報できません'] },
    });
    expect(await t.db.select().from(reports)).toHaveLength(0);
    expect(reporter.id).toBeTruthy();
  });

  it('理由が許可外のとき VALIDATION を返す', async () => {
    const { post, deps } = await setup();
    for (const reason of ['abuse', '', undefined, null, 1, 'SPAM']) {
      const err = await reportPost({ postId: post.id, reason }, deps).catch((e) => e);
      expect(err, String(reason)).toMatchObject({
        code: 'VALIDATION',
        fieldErrors: { reason: ['通報の理由を選んでください'] },
      });
    }
    expect(await t.db.select().from(reports)).toHaveLength(0);
  });

  it('存在しない投稿のとき NOT_FOUND を返す', async () => {
    const { deps } = await setup();
    for (const postId of [crypto.randomUUID(), 'abc', '', 42, null, undefined]) {
      const err = await reportPost({ postId, reason: 'spam' }, deps).catch((e) => e);
      expect(err, String(postId)).toMatchObject({
        code: 'NOT_FOUND',
        message: 'ページが見つかりません',
      });
    }
    expect(await t.db.select().from(reports)).toHaveLength(0);
  });

  it('ログインしていないとき UNAUTHENTICATED を返す', async () => {
    const { env, post } = await setup();
    const err = await reportPost(
      { postId: post.id, reason: 'spam' },
      { env, headers: new Headers() },
    ).catch((e) => e);
    expect(err).toMatchObject({ code: 'UNAUTHENTICATED' });
    expect(await t.db.select().from(reports)).toHaveLength(0);
  });

  it('見えない投稿のとき NOT_FOUND を返す', async () => {
    const { env, author, reporter, post } = await setup();
    // The author blocked the reporter; the reporter blocked another author's post too.
    await createBlock(t.db, author.id, reporter.id);
    const blocked = { env, headers: await sessionHeadersFor(t.db, env, reporter) };
    const a = await reportPost({ postId: post.id, reason: 'spam' }, blocked).catch((e) => e);
    expect(a).toMatchObject({ code: 'NOT_FOUND' });

    const other = await createUser(t.db);
    const otherPost = await createPost(t.db, other.id);
    await createBlock(t.db, reporter.id, other.id);
    const b = await reportPost({ postId: otherPost.id, reason: 'spam' }, blocked).catch((e) => e);
    expect(b).toMatchObject({ code: 'NOT_FOUND' });
    expect(await t.db.select().from(reports)).toHaveLength(0);
  });

  it('1 時間に 20 件目は成功し、21 件目は RATE_LIMITED を返す', async () => {
    const { env, reporter, author } = await setup();
    const headers = await sessionHeadersFor(t.db, env, reporter);
    const now = Date.UTC(2026, 11, 1, 10, 30, 0);
    const deps = { env, headers, now };
    for (let i = 0; i < 20; i++) {
      const post = await createPost(t.db, author.id);
      expect(await reportPost({ postId: post.id, reason: 'spam' }, deps), `#${i + 1}`).toEqual({
        reported: true,
      });
    }
    const last = await createPost(t.db, author.id);
    const err = await reportPost({ postId: last.id, reason: 'spam' }, deps).catch((e) => e);
    expect(err).toMatchObject({ code: 'RATE_LIMITED' });
    expect(err.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(await t.db.select().from(reports)).toHaveLength(20);
  }, 120_000);
});
