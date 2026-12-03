import { describe, expect, it } from 'vitest';
import { isAllowedEndpoint } from './allowed-origins';

describe('isAllowedEndpoint', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/abc',
    'https://a.b.push.apple.com/abc',
    'https://wns2-par02p.notify.windows.com/w/?token=abc',
  ])('既定の一覧にある %s は通す', (url) => {
    expect(isAllowedEndpoint(url, {})).toBe(true);
  });

  it.each([
    'https://evil.example/abc',
    'https://push.apple.com/abc',
    'https://evilpush.apple.com/abc',
    'https://fcm.googleapis.com.evil.example/abc',
    'http://fcm.googleapis.com/abc',
    'https://fcm.googleapis.com:8443/abc',
    'not a url',
    'javascript:alert(1)',
    'https://user@fcm.googleapis.com/abc',
  ])('%s は通さない', (url) => {
    expect(isAllowedEndpoint(url, {})).toBe(false);
  });

  it('PUSH_ALLOWED_ORIGINS の origin を足せる', () => {
    const env = { PUSH_ALLOWED_ORIGINS: 'https://push.example.test, http://localhost:3201' };
    expect(isAllowedEndpoint('https://push.example.test/x', env)).toBe(true);
    expect(isAllowedEndpoint('https://other.example.test/x', env)).toBe(false);
  });

  it('http の localhost は、一覧に完全に一致し APP_ENV が production でないときだけ通す', () => {
    const env = { PUSH_ALLOWED_ORIGINS: 'http://localhost:3201,http://127.0.0.1:3202' };
    expect(isAllowedEndpoint('http://localhost:3201/push/1', env)).toBe(true);
    expect(isAllowedEndpoint('http://127.0.0.1:3202/push/1', env)).toBe(true);
    expect(isAllowedEndpoint('http://localhost:3999/push/1', env)).toBe(false);
    expect(
      isAllowedEndpoint('http://localhost:3201/push/1', { ...env, APP_ENV: 'production' }),
    ).toBe(false);
    // http for a host other than localhost is never allowed, even when listed
    expect(
      isAllowedEndpoint('http://push.example.test/x', {
        PUSH_ALLOWED_ORIGINS: 'http://push.example.test',
      }),
    ).toBe(false);
  });
});
