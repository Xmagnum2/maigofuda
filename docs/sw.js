// 電波がなくても起動できるように、アプリ本体と文字の形を手元に置く
const V = 'maigofuda-10', CORE = ['./', 'style.css', 'icon.svg', 'today.json', ...['app', 'util', 'store', 'odai', 'places', 'town', 'pen', 'sketch', 'dial', 'mapview', 'share', 'duo', 'ui', 'quest', 'trips', 'feel', 'atlas', 'backup', 'today'].map(n => `js/${n}.js`)];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  const keep = r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; };
  if (u.origin === location.origin) e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(e.request, { ignoreSearch: true })));
  else if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(caches.match(e.request).then(r => r ?? fetch(e.request).then(keep)));
});
