import { immutable, assets, prerendered } from '$app/manifest';
import { version } from '$app/env';
const cacheName = 'forma-' + version;
const paths = [...new Set(['/', ...[...immutable, ...assets, ...prerendered].map(item => item.path)])];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(paths)));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([self.clients.claim(), caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('forma-') && key !== cacheName).map(key => caches.delete(key))))]));
});
// The page asks for activation only when no workout is in progress.
self.addEventListener('message', event => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Module scripts carry an Origin header; the server answers with Vary: Origin.
  // Without ignoreVary those requests never match the precache and fail offline.
  const options = { ignoreVary: true, ignoreSearch: event.request.mode === 'navigate' };
  event.respondWith(caches.open(cacheName).then(async cache =>
    (await cache.match(event.request, options)) ||
    (event.request.mode === 'navigate' && await cache.match('/', { ignoreVary: true })) ||
    fetch(event.request)));
});
