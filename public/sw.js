// Minimal Service Worker to enable PWA installation on mobile browsers
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Let network requests pass through normally so Supabase/Gemini/audio always stay fresh
});
