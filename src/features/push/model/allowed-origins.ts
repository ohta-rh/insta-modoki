// The server will one day POST to the endpoint a person hands it, so the destination is limited to
// the push services of the browsers (SSRF guard, ADR-0078).

export type AllowedOriginsEnv = { PUSH_ALLOWED_ORIGINS?: string; APP_ENV?: string };

const DEFAULT_ORIGINS = [
  'https://fcm.googleapis.com',
  'https://updates.push.services.mozilla.com',
];
/** `*.` stands for one or more DNS labels. */
const DEFAULT_WILDCARD_SUFFIXES = ['.push.apple.com', '.notify.windows.com'];
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);
const LABELS = /^[a-z0-9-]+(\.[a-z0-9-]+)*$/;

const extraOrigins = (env: AllowedOriginsEnv): string[] =>
  (env.PUSH_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export function isAllowedEndpoint(value: string, env: AllowedOriginsEnv): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.username !== '' || url.password !== '') return false;
  const listed = extraOrigins(env);

  if (url.protocol === 'http:') {
    return (
      env.APP_ENV !== 'production' && LOCAL_HOSTS.has(url.hostname) && listed.includes(url.origin)
    );
  }
  if (url.protocol !== 'https:') return false;
  if (DEFAULT_ORIGINS.includes(url.origin) || listed.includes(url.origin)) return true;
  if (url.port !== '') return false;
  return DEFAULT_WILDCARD_SUFFIXES.some((suffix) => {
    if (!url.hostname.endsWith(suffix)) return false;
    const labels = url.hostname.slice(0, -suffix.length);
    return labels !== '' && LABELS.test(labels);
  });
}
