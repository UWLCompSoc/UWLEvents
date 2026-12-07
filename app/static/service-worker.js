/* __UWL_PWA_BUILD_INJECT__ */
const CACHE_NAME = 'uwl-events-shell-v1';
const PRECACHE_URLS = ['/','/offline.html','/manifest.webmanifest'];

self.addEventListener('install', (event) => {
	event.waitUntil((async () => {
		const cache = await caches.open(CACHE_NAME);
		await cache.addAll(PRECACHE_URLS);
		await self.skipWaiting();
	})());
});

self.addEventListener('activate', (event) => {
	event.waitUntil((async () => {
		for (const key of await caches.keys()) {
			if (key.startsWith('uwl-events-shell-') && key !== CACHE_NAME) await caches.delete(key);
		}
		await self.clients.claim();
	})());
});

self.addEventListener('fetch', (event) => {
	const request = event.request;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== self.location.origin) return;

	if (request.mode === 'navigate') {
		event.respondWith((async () => {
			try { return await fetch(request); }
			catch {
				const cache = await caches.open(CACHE_NAME);
				return (await cache.match('/')) || (await cache.match('/offline.html'));
			}
		})());
		return;
	}

	if (url.pathname.startsWith('/_app/immutable/')) {
		event.respondWith((async () => {
			const cache = await caches.open(CACHE_NAME);
			const cached = await cache.match(request);
			if (cached) return cached;
			const response = await fetch(request);
			if (response.ok) await cache.put(request, response.clone());
			return response;
		})());
	}
});
