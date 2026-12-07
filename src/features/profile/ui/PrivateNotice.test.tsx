import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrivateNotice } from './PrivateNotice';
import { ProfileHeader } from './ProfileHeader';
import type { ProfileView } from '../model/schema';

const profile = (over: Partial<ProfileView> = {}): ProfileView => ({
  username: 'alice',
  displayName: 'アリス',
  avatarUrl: null,
  bio: '',
  postCount: 3,
  followerCount: 2,
  followingCount: 1,
  isMe: false,
  isFollowing: false,
  isPrivate: false,
  followState: 'none',
  canViewPosts: true,
  pendingRequestCount: null,
  ...over,
});

describe('PrivateNotice', () => {
  it('鍵のアイコン（名前「非公開」の img）と案内を描く', () => {
    const html = renderToStaticMarkup(<PrivateNotice />);
    expect(html).toMatch(/role="img"[^>]*aria-label="非公開"|aria-label="非公開"[^>]*role="img"/);
    expect(html).toContain(
      'このアカウントは非公開です。写真を見るにはフォローをリクエストしてください',
    );
  });
});

describe('ProfileHeader（非公開）', () => {
  it('見えるとき フォロワーとフォロー中の数がリンクになる', () => {
    const html = renderToStaticMarkup(<ProfileHeader profile={profile()} />);
    expect(html).toContain('href="/alice/followers"');
    expect(html).toContain('href="/alice/following"');
  });

  it('見えないとき 数は見えるが、リンクにならない', () => {
    const html = renderToStaticMarkup(
      <ProfileHeader profile={profile({ isPrivate: true, canViewPosts: false })} />,
    );
    expect(html).not.toContain('/alice/followers');
    expect(html).not.toContain('/alice/following');
    expect(html).toContain('フォロワー');
    expect(html).toContain('>2<');
  });

  it('自分のプロフィールで保留があるとき 「フォローリクエスト N 件」の /accounts/requests へのリンクが出る', () => {
    const html = renderToStaticMarkup(
      <ProfileHeader profile={profile({ isMe: true, isPrivate: true, pendingRequestCount: 2 })} />,
    );
    expect(html).toMatch(/<a[^>]*href="\/accounts\/requests"[^>]*>フォローリクエスト 2 件<\/a>/);
  });

  it('保留が 0 件のとき リンクは出ない', () => {
    const html = renderToStaticMarkup(
      <ProfileHeader profile={profile({ isMe: true, pendingRequestCount: 0 })} />,
    );
    expect(html).not.toContain('/accounts/requests');
  });
});
