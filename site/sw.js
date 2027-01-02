// الشبكة أولاً حتى تبقى النتائج والأخبار حديثة، والنسخة المحفوظة عند انقطاع الاتصال
const CACHE = 'mp-v53';
const SHELL = ['./', 'clean.js', 'cms.js', 'style.css', 'redesign.css', 'news-ui.js', 'scenes.js', 'scenes-list.js', 'match-page.js', 'player-page.js', 'photos-page.js', 'community-pages.js', 'sat-page.js', 'hub-page.js', 'hub-core.js', 'sat-core.js', 'sat.json', 'community-strings.js', 'rights.json', 'live-page.js', 'live-rights.js', 'live-sources.json', 'app.js', 'ads.js', 'cups.js', 'hub.js', 'sections.js', 'nats.js', 'extra-pages.js', 'sections-pages.js', 'library.js', 'video.js', 'menu.js', 'community.js', 'stadiums.js', 'skills.js', 'clubs.js', 'videos-list.js', 'library-more.js', 'teams-ar.json', 'videos.json', 'transfers-hand.json', 'values.json', 'manifest.webmanifest', 'img/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // صفحة المراجعة والطلبات الخارجية لا تُحفظ
  if (e.request.method !== 'GET' || u.origin !== location.origin || /admin/.test(u.pathname)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
