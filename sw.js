const CACHE_NAME = 'draw-iq-v15';
const PRECACHE = [
  './',
  './index.html',
  './3d.html',
  './draw-iq-logo.png',
  './assets3d/player.json',
  './assets3d/player_region.png',
  './assets3d/player_detail.jpg',
  './assets3d/player_eye.jpg',
  './assets3d/mocap.json',
  './assets3d/player_face.jpg',
  './assets3d/player_faceaux.jpg'
];
const CDN_PATTERNS = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdnjs.cloudflare.com',
  'www.gstatic.com/firebasejs'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // API・Firestore系はネットワーク優先（オフラインならスキップ）
  if(url.pathname.startsWith('/api/') ||
     url.hostname.includes('firestore.googleapis.com') ||
     url.hostname.includes('identitytoolkit.googleapis.com') ||
     url.hostname.includes('securetoken.googleapis.com')){
    e.respondWith(fetch(e.request).catch(() => new Response('{}', {status:503, headers:{'Content-Type':'application/json'}})));
    return;
  }

  // CDNリソース: Cache-First（フォント・ライブラリ等）
  const isCDN = CDN_PATTERNS.some(p => url.hostname.includes(p) || url.href.includes(p));
  if(isCDN){
    e.respondWith(
      caches.match(e.request).then(cached => {
        if(cached) return cached;
        return fetch(e.request).then(resp => {
          if(resp.ok){
            const clone = resp.clone();
            caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
          }
          return resp;
        }).catch(() => new Response('', {status:503}));
      })
    );
    return;
  }

  // それ以外: Network-First → Cache fallback
  e.respondWith(
    fetch(e.request).then(resp => {
      if(resp.ok && e.request.method === 'GET'){
        const clone = resp.clone();
        caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
      }
      return resp;
    }).catch(() => caches.match(e.request).then(c => c || caches.match('./')))
  );
});
