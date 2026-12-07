// PWA 서비스 워커. 설치(홈 화면에 추가)를 가능하게 하고, 네트워크가 끊겼을 때만 안내 화면을 보여 준다.
// 화면(HTML)·API 응답은 로그인 상태에 따라 달라지므로 캐시하지 않는다. 늘 네트워크에서 받는다.
const CACHE = 'ziper-offline-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(OFFLINE_URL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  // 페이지 이동만 다룬다. 실패했을 때(오프라인)만 안내 화면으로 바꾸고, 나머지 요청은 브라우저에 맡긴다.
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(async () => (await caches.match(OFFLINE_URL)) ?? Response.error()),
  );
});
