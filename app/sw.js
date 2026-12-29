/* GakMaps servis çalışanı: istek sayısını azaltır, sunucu "Rate limit" (429) dediğinde sayfayı ve veriyi cihazdaki kopyadan açar.
   Sayfalar ve uygulama dosyaları her zaman önce ağdan alınır (güncelleme gecikmez); yalnız ağ/sunucu hatasında kopya kullanılır.
   Çalıştırma etiketi taşıyan veri dosyaları (?r=...) hiç değişmez: bir kez iner, sonra cihazdan okunur. */
const PAGES = 'gk-pages-1', DATA = 'gk-data-1', MAX_DATA = 70;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('gk-') && k !== PAGES && k !== DATA) await caches.delete(k);
  await self.clients.claim();
})()));
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function trim() { const c = await caches.open(DATA), ks = await c.keys(); for (let i = 0; i < ks.length - MAX_DATA; i++) await c.delete(ks[i]); }
async function net(req, tries) {
  let last = null;
  for (let i = 0; i < tries; i++) {
    if (i) await sleep(1500 * i * i + Math.random() * 600);
    try { const r = await fetch(req.clone()); last = r; if (r.status !== 429 && r.status < 500) return r; } catch (e) { if (i === tries - 1 && !last) throw e; }
  }
  return last;
}
async function data(e) {
  const c = await caches.open(DATA), hit = await c.match(e.request);
  if (hit) return hit;
  const r = await net(e.request, 3);
  if (r && r.status === 200) { const k = r.clone(); e.waitUntil(c.put(e.request, k).then(trim).catch(() => {})); }
  return r;
}
async function page(e, nav) {
  const u = new URL(e.request.url), key = u.origin + u.pathname, c = await caches.open(PAGES);
  let r = null;
  try { r = await (nav ? fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }) : /\.(js|css)$/.test(u.pathname) ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request)); } catch (_) { r = null; }   // sayfa: 10 dk'lık tarayıcı kopyası yerine sunucuya sorulur (değişmediyse 304)
  if (r && r.status === 200 && r.type === 'basic') { const k = r.clone(); e.waitUntil(c.put(key, k).catch(() => {})); return nav && r.redirected ? Response.redirect(r.url, 302) : r; }
  if (r && r.status !== 429 && r.status < 500) return r;
  const hit = await c.match(key);
  if (hit) return hit;
  if (!nav) { await sleep(2000); try { const q = await fetch(e.request.url); if (q.ok) return q; } catch (_) {} }
  return r || Response.error();
}
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || q.headers.has('range')) return;
  const u = new URL(q.url);
  const own = u.origin === self.location.origin, raw = u.hostname === 'raw.githubusercontent.com' && u.pathname.startsWith('/blucochin-sys/gakmaps-data/');
  if ((own || raw) && u.searchParams.has('r')) { e.respondWith(data(e)); return; }
  if (own && !/\.(mp4|mp3)$/.test(u.pathname)) e.respondWith(page(e, q.mode === 'navigate'));
});
/* Çatışma uyarısı bildirimi: sayfa kapalıyken de gelir */
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch (_) {} e.waitUntil((async () => {
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ gk: 'uyari', d });
  await self.registration.showNotification(d.b || 'GakMaps', { body: d.m || '', icon: '/icon-512.png', badge: '/favicon.png', lang: 'tr', tag: d.id || 'gk', renotify: true, requireInteraction: !!d.s, vibrate: d.s ? [500, 150, 500, 150, 1000] : [120], data: { u: d.u || '/' } });
})()); });
self.addEventListener('notificationclick', e => { e.notification.close(); const u = new URL(e.notification.data && e.notification.data.u || '/', self.location.origin); e.waitUntil((async () => {
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) if (new URL(c.url).pathname === '/') { await c.focus(); if (u.hash === '#aktif') c.postMessage({ gk: 'git' }); return; }
  await self.clients.openWindow(u.href);
})()); });
