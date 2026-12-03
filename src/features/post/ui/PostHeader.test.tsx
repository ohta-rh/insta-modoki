import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PostView } from '../model/schema';
import { PostHeader } from './PostHeader';

const post: PostView = {
  id: '0198a0f0-0000-7000-8000-000000000001',
  author: { username: 'haru', displayName: 'Haru', avatarUrl: null },
  caption: '',
  media: [],
  likeCount: 0,
  commentCount: 0,
  likedByMe: false,
  savedByMe: false,
  createdAt: new Date(0).toISOString(),
};

const html = (viewer?: { username: string } | null) =>
  renderToStaticMarkup(<PostHeader post={post} height={56} viewer={viewer} />);

describe('PostHeader の「通報」', () => {
  it('ログインした他人の投稿のときだけメニューに出て、「投稿へ移動」の前にある', () => {
    const other = html({ username: 'ren' });
    expect(other).toContain('通報');
    expect(other.indexOf('通報')).toBeLessThan(other.indexOf('投稿へ移動'));
    expect(html({ username: 'haru' })).not.toContain('通報');
    expect(html(null)).not.toContain('通報');
    expect(html()).not.toContain('通報');
  });
});
