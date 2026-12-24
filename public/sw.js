// PWA service worker.
//
// - Navigations are always fetched fresh so a new deploy shows up on
//   mobile without deleting the home-screen icon.
// - Every image the app loads (course/spot photos through the resize
//   proxy, original-photo fallbacks, map tiles, region tiles, icons)
//   is stored in a dedicated on-device image cache and served
//   cache-first on revisits, so photos render instantly instead of
//   downloading again. The cache is capped by entry count and by
//   estimated bytes; the oldest entries are evicted first.
// - Hashed JS bundles, fonts, and font CSS keep using
//   stale-while-revalidate in the original runtime cache.
const IMAGE_CACHE = 'nagildong-images-v2';
const AUDIO_CACHE = 'nagildong-audio-v1';
const STATIC_CACHE = 'nagildong-runtime-v2';

const MAX_IMAGE_ENTRIES = 800;
const MAX_IMAGE_BYTES = 96 * 1024 * 1024;
const PRESSURE_IMAGE_BYTES = 64 * 1024 * 1024;
const MAX_SINGLE_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_STATIC_ENTRIES = 200;
// 해설 음성(mp3 평균 수백 KB)은 재실행·재방문 때마다 다시 받지 않게
// 기기에 캐시한다. 같은 URL로 재생성될 수 있어 일주일 뒤에는
// 캐시를 먼저 재생하면서 뒤에서 한 번 갱신한다.
const MAX_AUDIO_ENTRIES = 300;
const MAX_SINGLE_AUDIO_BYTES = 8 * 1024 * 1024;
const AUDIO_REVALIDATE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
const AUDIO_EXTENSION = /\.(?:mp3|wav|m4a|ogg)$/i;
// 프록시 이미지는 내용이 사실상 고정이라 한 달간 네트워크 없이 쓴다.
// 그 뒤에는 캐시를 먼저 보여주면서 뒤에서 한 번 갱신한다.
const IMAGE_REVALIDATE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;
// 외부 원본 폴백은 opaque 응답이라 크기를 알 수 없다. 브라우저가
// opaque 응답에 큰 쿼터 패딩을 적용하므로 보수적으로 잡는다.
const OPAQUE_ESTIMATED_BYTES = 2 * 1024 * 1024;
const UNKNOWN_ESTIMATED_BYTES = 256 * 1024;

const PRECACHE_ICONS = [
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/favicon.png',
];

const IMAGE_EXTENSION = /\.(?:png|jpe?g|webp|avif|gif|svg|ico|bmp)$/i;
const FONT_HOSTS = new Set([
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'hangeul.pstatic.net',
]);

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(precacheIcons());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== IMAGE_CACHE && key !== AUDIO_CACHE && key !== STATIC_CACHE)
          .map((key) => caches.delete(key))
      );
      const imageCache = await caches.open(IMAGE_CACHE);
      await enqueueWrite(() => trimImageCache(imageCache));
      await self.clients.claim();
    })()
  );
});

async function precacheIcons() {
  const cache = await caches.open(IMAGE_CACHE);
  await Promise.allSettled(
    PRECACHE_ICONS.map(async (path) => {
      const url = new URL(path, self.location.origin).href;
      if (await cache.match(url)) return;
      const response = await fetch(url);
      if (response.ok) await putImage(cache, new Request(url), response);
    })
  );
}

function isImageRequest(request, url) {
  if (request.method !== 'GET') return false;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (request.headers.has('range')) return false;
  if (request.cache === 'no-store' || request.cache === 'reload') return false;
  if (request.destination === 'image') return true;
  if (url.origin === self.location.origin && url.pathname.startsWith('/_vercel/image')) {
    return true;
  }
  // Image.prefetch/fetch로 미리 받는 경우 destination이 비어 있을 수 있다.
  return IMAGE_EXTENSION.test(url.pathname);
}

function isStaticRequest(request, url) {
  if (request.method !== 'GET') return false;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.origin === self.location.origin) {
    return (
      url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/_expo/static/')
    );
  }
  if (request.destination === 'font') return true;
  return FONT_HOSTS.has(url.hostname);
}

function isCacheableImageResponse(response) {
  if (response.type === 'opaque') return true;
  if (!response.ok || response.status !== 200) return false;
  const cacheControl = response.headers.get('cache-control') || '';
  if (/\b(?:no-store|private)\b/i.test(cacheControl)) return false;
  const length = Number(response.headers.get('content-length'));
  if (Number.isFinite(length) && length > MAX_SINGLE_IMAGE_BYTES) return false;
  return true;
}

// 캐시 쓰기를 직렬화해 동시 put/trim이 서로의 통계를 깨지 않게 한다.
let writeQueue = Promise.resolve();
function enqueueWrite(task) {
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => {});
  return run;
}

let imageStats = null;
let imageStatsPromise = null;

async function estimateResponseBytes(response) {
  if (response.type === 'opaque') return OPAQUE_ESTIMATED_BYTES;
  const length = Number(response.headers.get('content-length'));
  if (Number.isFinite(length) && length > 0) return length;
  try {
    return (await response.clone().blob()).size;
  } catch {
    return UNKNOWN_ESTIMATED_BYTES;
  }
}

async function ensureImageStats(cache) {
  if (imageStats) return imageStats;
  if (!imageStatsPromise) {
    imageStatsPromise = (async () => {
      const sizes = new Map();
      let total = 0;
      for (const key of await cache.keys()) {
        const response = await cache.match(key);
        if (!response) continue;
        const bytes = await estimateResponseBytes(response);
        sizes.set(key.url, bytes);
        total += bytes;
      }
      imageStats = { sizes, total };
      return imageStats;
    })();
  }
  return imageStatsPromise;
}

async function imageByteLimit(stats) {
  if (stats.total <= PRESSURE_IMAGE_BYTES) return MAX_IMAGE_BYTES;
  try {
    const estimate = await navigator.storage.estimate();
    if (
      estimate.quota &&
      estimate.usage &&
      estimate.usage / estimate.quota > 0.85
    ) {
      return PRESSURE_IMAGE_BYTES;
    }
  } catch {
    // estimate를 못 쓰면 기본 상한만 적용한다.
  }
  return MAX_IMAGE_BYTES;
}

async function trimImageCache(cache, forceFraction = 0) {
  const stats = await ensureImageStats(cache);
  const keys = await cache.keys();
  const byteLimit = await imageByteLimit(stats);
  let removeCount = Math.max(0, keys.length - MAX_IMAGE_ENTRIES);
  if (forceFraction > 0) {
    removeCount = Math.max(removeCount, Math.ceil(keys.length * forceFraction));
  }
  let index = 0;
  while (
    index < keys.length &&
    (index < removeCount || stats.total > byteLimit)
  ) {
    const key = keys[index];
    index += 1;
    if (await cache.delete(key)) {
      stats.total -= stats.sizes.get(key.url) || 0;
      stats.sizes.delete(key.url);
    }
  }
  if (stats.total < 0) stats.total = 0;
}

async function putImage(cache, request, response) {
  if (!isCacheableImageResponse(response)) return false;
  const bytes = await estimateResponseBytes(response.clone());
  if (bytes > MAX_SINGLE_IMAGE_BYTES) return false;
  // 페이지가 응답 본문을 소비하기 전에 복제본을 확보한다.
  const primary = response.clone();
  const retry = response.clone();
  return enqueueWrite(async () => {
    const stats = await ensureImageStats(cache);
    const previous = stats.sizes.get(request.url) || 0;
    try {
      await cache.put(request, primary);
    } catch {
      // 쿼터가 찼으면 오래된 것부터 25%를 비우고 한 번만 재시도한다.
      await trimImageCache(cache, 0.25);
      try {
        await cache.put(request, retry);
      } catch {
        return false;
      }
    }
    stats.sizes.set(request.url, bytes);
    stats.total += bytes - previous;
    await trimImageCache(cache);
    return true;
  });
}

// 자주 보는 사진이 오래됐다는 이유만으로 밀려나지 않게, 세션 중
// 처음 맞은 캐시는 순서를 맨 뒤로 옮겨 LRU에 가깝게 유지한다.
const touchedImageUrls = new Set();
function touchImage(cache, request, cached) {
  if (touchedImageUrls.has(request.url)) return Promise.resolve();
  touchedImageUrls.add(request.url);
  const primary = cached.clone();
  const retry = cached.clone();
  return enqueueWrite(async () => {
    if (!(await cache.delete(request))) return;
    try {
      await cache.put(request, primary);
    } catch {
      try {
        await cache.put(request, retry);
      } catch {
        const stats = await ensureImageStats(cache);
        stats.total -= stats.sizes.get(request.url) || 0;
        stats.sizes.delete(request.url);
      }
    }
  });
}

function shouldRevalidateImage(response) {
  const date = response.headers.get('date');
  if (!date) return true;
  const parsed = Date.parse(date);
  if (!Number.isFinite(parsed)) return true;
  return Date.now() - parsed > IMAGE_REVALIDATE_AFTER_MS;
}

async function fetchAndCacheImage(cache, request, event) {
  const response = await fetch(request);
  if (isCacheableImageResponse(response)) {
    event.waitUntil(putImage(cache, request, response.clone()));
  }
  return response;
}

async function handleImage(event, request) {
  const cache = await caches.open(IMAGE_CACHE);
  let cached = await cache.match(request, { ignoreVary: true });

  if (!cached) {
    // 이전 버전이 공용 런타임 캐시에 넣어 둔 이미지를 옮겨 온다.
    const legacyCache = await caches.open(STATIC_CACHE);
    const legacy = await legacyCache.match(request, { ignoreVary: true });
    if (legacy) {
      cached = legacy;
      const migration = legacy.clone();
      event.waitUntil(
        putImage(cache, request, migration).then((stored) => {
          if (stored) return legacyCache.delete(request);
          return undefined;
        })
      );
    }
  }

  if (cached) {
    event.waitUntil(touchImage(cache, request, cached));
    if (shouldRevalidateImage(cached)) {
      // 화면은 캐시로 즉시 그리고, 갱신은 뒤에서만 한다.
      event.waitUntil(
        fetchAndCacheImage(cache, request, event).catch(() => undefined)
      );
    }
    return cached;
  }

  return fetchAndCacheImage(cache, request, event);
}


function isAudioRequest(request, url) {
  if (request.method !== 'GET') return false;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (request.cache === 'no-store' || request.cache === 'reload') return false;
  if (request.destination === 'audio') return true;
  return AUDIO_EXTENSION.test(url.pathname);
}

function isCacheableAudioResponse(response) {
  if (!response.ok || response.status !== 200) return false;
  const cacheControl = response.headers.get('cache-control') || '';
  if (/\bno-store\b/i.test(cacheControl)) return false;
  const length = Number(response.headers.get('content-length'));
  if (Number.isFinite(length) && length > MAX_SINGLE_AUDIO_BYTES) return false;
  return true;
}

async function trimAudioCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_AUDIO_ENTRIES) return;
  await Promise.all(
    keys
      .slice(0, keys.length - MAX_AUDIO_ENTRIES)
      .map((key) => cache.delete(key))
  );
}

function audioCacheKey(request) {
  // Range 헤더는 키에 들어가지 않으므로 URL 그대로가 파일 단위 키다.
  // 서명 쿼리가 있는 URL도 깨지지 않게 쿼리는 유지한다.
  return request.url;
}

async function putAudio(cache, key, response) {
  if (!isCacheableAudioResponse(response)) return false;
  const copy = response.clone();
  return enqueueWrite(async () => {
    try {
      await cache.put(key, copy);
    } catch {
      await trimAudioCache(cache);
      try {
        await cache.put(key, copy.clone());
      } catch {
        return false;
      }
    }
    await trimAudioCache(cache);
    return true;
  });
}

function shouldRevalidateAudio(response) {
  const date = response.headers.get('date');
  if (!date) return true;
  const parsed = Date.parse(date);
  if (!Number.isFinite(parsed)) return true;
  return Date.now() - parsed > AUDIO_REVALIDATE_AFTER_MS;
}

// 브라우저(특히 iOS Safari)는 음성을 Range로 요청한다. 캐시된 전체
// 파일에서 요청 구간만 잘라 206으로 돌려줘야 재생이 끊기지 않는다.
async function audioResponseForRequest(request, fullResponse) {
  const range = request.headers.get('range');
  if (!range) return fullResponse;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!match) return fullResponse;
  const buffer = await fullResponse.clone().arrayBuffer();
  const total = buffer.byteLength;
  let start;
  let end;
  if (match[1] === '' && match[2] !== '') {
    const suffixLength = Number(match[2]);
    start = Math.max(0, total - suffixLength);
    end = total - 1;
  } else {
    start = Number(match[1] || 0);
    end = match[2] === '' ? total - 1 : Math.min(Number(match[2]), total - 1);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` },
    });
  }
  const headers = new Headers(fullResponse.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${total}`);
  headers.set('Content-Length', String(end - start + 1));
  headers.set('Accept-Ranges', 'bytes');
  return new Response(buffer.slice(start, end + 1), {
    status: 206,
    headers,
  });
}

async function fetchAndCacheAudio(cache, key, event) {
  // Range 없이 전체 파일을 받아 캐시한다(해설 파일은 수백 KB 수준).
  const response = await fetch(key);
  if (isCacheableAudioResponse(response)) {
    event.waitUntil(putAudio(cache, key, response.clone()));
  }
  return response;
}

async function handleAudio(event, request) {
  const cache = await caches.open(AUDIO_CACHE);
  const key = audioCacheKey(request);
  const cached = await cache.match(key, { ignoreVary: true });
  if (cached) {
    if (shouldRevalidateAudio(cached)) {
      event.waitUntil(
        fetchAndCacheAudio(cache, key, event).catch(() => undefined)
      );
    }
    return audioResponseForRequest(request, cached);
  }
  const response = await fetchAndCacheAudio(cache, key, event);
  if (response.ok) return audioResponseForRequest(request, response);
  return response;
}

async function trimStaticCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_STATIC_ENTRIES) return;
  await Promise.all(
    keys
      .slice(0, keys.length - MAX_STATIC_ENTRIES)
      .map((key) => cache.delete(key))
  );
}

async function handleStatic(event, request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(async (response) => {
      if (response.ok || response.type === 'opaque') {
        await enqueueWrite(async () => {
          await cache.put(request, response.clone());
          await trimStaticCache(cache);
        });
      }
      return response;
    })
    .catch(() => cached);
  if (cached) {
    event.waitUntil(network.catch(() => undefined));
    return cached;
  }
  return network;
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

  if (isAudioRequest(request, url)) {
    event.respondWith(handleAudio(event, request));
    return;
  }
  if (isImageRequest(request, url)) {
    event.respondWith(handleImage(event, request));
    return;
  }
  if (isStaticRequest(request, url)) {
    event.respondWith(handleStatic(event, request));
  }
  // Supabase/Gemini API는 캐시하지 않고 그대로 통과시킨다.
});

// --- 웹푸시 ---
// 서버(api/push/send-due.js)가 보낸 반값여행 알림을 표시한다.
// 페이로드는 { title, body, tag, url } JSON. 태그가 기기 알림과 같아
// 같은 날 겹쳐도 알림이 쌓이지 않고 교체된다.
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }
  const title = payload.title || '나길동 반값여행 알림';
  const options = {
    body: payload.body || '반값여행 신청·정산 일정을 확인하세요.',
    tag: payload.tag || 'nagildong-support',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: { url: payload.url || '/' },
    // 서버가 진동 패턴을 실어 보내면 안드로이드 알림 진동으로 쓴다.
    ...(Array.isArray(payload.vibrate) ? { vibrate: payload.vibrate } : {}),
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || '/',
    self.location.origin
  ).href;
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of clients) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.focus();
          if ('navigate' in client) {
            try {
              await client.navigate(target);
            } catch {
              // 이동이 막히면 열린 화면 그대로 둔다.
            }
          }
          return;
        }
      }
      await self.clients.openWindow(target);
    })()
  );
});

// 브라우저가 구독을 교체하면 같은 VAPID 키로 다시 구독한다.
// 새 구독의 서버 저장은 다음에 알림 버튼을 누르거나 앱에서
// 구독을 확인할 때 이뤄진다(서비스워커는 로그인 세션을 모른다).
self.addEventListener('pushsubscriptionchange', (event) => {
  const key =
    event.oldSubscription &&
    event.oldSubscription.options &&
    event.oldSubscription.options.applicationServerKey;
  if (!key) return;
  event.waitUntil(
    self.registration.pushManager
      .subscribe({ userVisibleOnly: true, applicationServerKey: key })
      .catch(() => undefined)
  );
});
