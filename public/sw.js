// Offline notice only (ADR-0076): the one cached file is the notice page. No page or API response
// is ever stored, so nothing from a signed-in session can be shown to the next person.
const CACHE = 'offline-v1';
const OFFLINE_URL = '/assets/offline.html';

// Workers Static Assets answers /assets/offline.html with a redirect to /assets/offline. A response
// marked `redirected` cannot answer a navigation (the browser fails it), so the stored copy is a
// fresh Response with the same body and headers.
async function cacheOfflinePage() {
  const response = await fetch(OFFLINE_URL);
  if (!response.ok) throw new Error('offline page: ' + response.status);
  const cache = await caches.open(CACHE);
  await cache.put(
    OFFLINE_URL,
    new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(cacheOfflinePage().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  // Any HTTP answer (500 and 404 included) goes through; only a network failure shows the notice.
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_URL)));
});

// Web Push (#61). Equal to BRAND.name (src/shared/ui/brand.ts); src/shared/pwa/sw.test.ts checks it.
const PRODUCT_NAME = 'Mado';
const NOTIFICATION_ICON = '/icons/icon-192.png';

// Only a place on this site, as an absolute URL: the value is resolved the way the browser will (it
// drops tab, LF and CR, reads a backslash as a slash, folds dot segments), and anything that lands on
// another origin becomes the site's root. A path such as "//host" is never handed on, because
// openWindow and navigate would read it as another host.
function safeUrl(value) {
  const root = new URL('/', self.location.origin).href;
  if (typeof value !== 'string') return root;
  try {
    const url = new URL(value, self.location.origin);
    return url.origin === self.location.origin ? url.href : root;
  } catch {
    return root;
  }
}

function readPayload(data) {
  let body;
  try {
    body = data ? data.json() : null;
  } catch {
    body = null;
  }
  const source = body && typeof body === 'object' ? body : {};
  const title =
    typeof source.title === 'string' && source.title !== '' ? source.title : PRODUCT_NAME;
  const options = {
    body: typeof source.body === 'string' ? source.body : '',
    icon: NOTIFICATION_ICON,
    data: { url: safeUrl(source.url) },
  };
  if (typeof source.tag === 'string') options.tag = source.tag;
  return { title, options };
}

self.addEventListener('push', (event) => {
  const { title, options } = readPayload(event.data);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      // A person looking at the app sees the change on the screen; no banner on top of it.
      if (windows.some((client) => client.focused)) return undefined;
      return self.registration.showNotification(title, options);
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = safeUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const open = windows[0];
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return open.navigate(url);
    }),
  );
});
