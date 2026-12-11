// PWA service worker: always fetch navigations fresh so a new deploy
// shows up on mobile without deleting the home-screen icon.
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request, { cache: 'no-store' }));
  }
  // All other requests (Supabase/Gemini/audio, hashed JS bundles)
  // pass through normally.
});
