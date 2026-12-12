// PWA service worker: always fetch navigations fresh so a new deploy
// shows up on mobile without deleting the home-screen icon.
// Images and fonts use stale-while-revalidate so revisits render
// instantly while a fresh copy is fetched in the background.
const RUNTIME_CACHE = 'nagildong-runtime-v1';
const MAX_ENTRIES = 200;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

function isCacheable(request, url) {
  if (request.method !== 'GET') return false;
  // 해시 붙은 번들·에셋과 리사이즈된 이미지는 내용이 바뀌지 않는다.
  if (url.origin === self.location.origin) {
    return (
      url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/_expo/static/') ||
      url.pathname.startsWith('/_vercel/image')
    );
  }
  // 폰트 CSS·woff2와 외부 사진. Supabase/Gemini API와 오디오는 제외한다.
  if (request.destination === 'font' || request.destination === 'image') {
    return true;
  }
  return (
    url.hostname === 'cdn.jsdelivr.net' ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com' ||
    url.hostname === 'hangeul.pstatic.net'
  );
}

async function trimCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_ENTRIES) return;
  await Promise.all(
    keys.slice(0, keys.length - MAX_ENTRIES).map((key) => cache.delete(key))
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (!isCacheable(request, url)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(request);
      const network = fetch(request)
        .then(async (response) => {
          if (response.ok || response.type === 'opaque') {
            await cache.put(request, response.clone());
            await trimCache(cache);
          }
          return response;
        })
        .catch(() => cached);
      // 캐시가 있으면 즉시 보여주고 뒤에서 갱신한다.
      return cached || network;
    })()
  );
});
