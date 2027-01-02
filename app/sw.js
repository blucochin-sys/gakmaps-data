/* GakMaps servis çalışanı: istek sayısını azaltır, sunucu "Rate limit" (429) dediğinde sayfayı ve veriyi cihazdaki kopyadan açar.
   Sayfalar ve uygulama dosyaları her zaman önce ağdan alınır (güncelleme gecikmez); yalnız ağ/sunucu hatasında kopya kullanılır.
   Çalıştırma etiketi taşıyan veri dosyaları (?r=...) hiç değişmez: bir kez iner, sonra cihazdan okunur. */
const PAGES = 'gk-pages-1', DATA = 'gk-data-1', MAX_DATA = 70;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('gk-') && k !== PAGES && k !== DATA && !/^gk-(3b|karo|son|yol)-/.test(k)) await caches.delete(k);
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
/* 3B sahne dosyaları cihazda durur: sayfadaki sürüm numarası (s3-on.js?v=) değişmedikçe ağ beklenmez; değişince hepsi baştan iner. Arka planda da on dakikada bir denetlenir */
const UB = /^\/assets\/(s3[-.]|fc-bg|bl\/|model\/|gk-(asfalt|siva|beton|cim|kaldirim|meydan)_|gk-hayvan)/, KARO = 'gk-karo-1', KR = /^https:\/\/(s3\.amazonaws\.com\/elevation-tiles-prod|elevation-tiles-prod\.s3\.amazonaws\.com|s3\.us-east-1\.amazonaws\.com\/elevation-tiles-prod)\/|^https:\/\/tiles\.maps\.eox\.at\/|^https:\/\/tiles\.versatiles\.org\/tiles\/osm\/|^https:\/\/tiles\.openfreemap\.org\/planet\/\d|^https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.170\.0\//;
let SV = null, sonY = 0, karoN = 0;
const ubAd = async () => { if (!SV) SV = (await caches.keys()).filter(k => k.startsWith('gk-3b-')).sort((a, b) => +b.slice(6) - +a.slice(6))[0] || null; return SV; };
async function ubSurum(v) { const k = 'gk-3b-' + v; if (SV === k) return; SV = k; for (const q of await caches.keys()) if (q.startsWith('gk-3b-') && q !== k) await caches.delete(q); }
async function ubYenile(ad) { if (Date.now() - sonY < 6e5) return; sonY = Date.now(); await sleep(15000); const c = await caches.open(ad), L = await c.keys(), D = []; for (let i = 0; i < L.length; i += 6) await Promise.all(L.slice(i, i + 6).map(async k => { const r = await fetch(k.url, { cache: 'no-cache' }); if (r.status === 404) { D.push([k, null]); return; } if (!r.ok) throw new Error(r.status); const o = await c.match(k); if (!o || (r.headers.get('etag') || r.headers.get('last-modified')) !== (o.headers.get('etag') || o.headers.get('last-modified'))) D.push([k, r]); })); for (const [k, r] of D) r ? await c.put(k, r) : await c.delete(k); }
async function ub(e, u) { const ad = await ubAd(); if (!ad) return page(e, false); const c = await caches.open(ad), key = u.origin + u.pathname, hit = await c.match(key); if (hit) { e.waitUntil(ubYenile(ad).catch(() => {})); return hit; } let r = null; try { r = await fetch(key, { cache: 'no-cache' }); } catch (_) { return page(e, false); } if (r.status === 200) { const k = r.clone(); e.waitUntil(c.put(key, k).catch(() => {})); return r; } return page(e, false); }
/* harita karoları: aynı yer yeniden açılınca cihazdan okunur */
async function karo(e) { const c = await caches.open(KARO), hit = await c.match(e.request.url); if (hit) { const t = Date.parse(hit.headers.get('date') || 0) || 0; if (Date.now() - t > 1728e6) e.waitUntil(fetch(e.request.url).then(r => r.ok && c.put(e.request.url, r)).catch(() => {})); return hit; } const r = await fetch(e.request); if (r.status === 200 && r.type === 'cors') { const k = r.clone(); e.waitUntil(c.put(e.request.url, k).then(async () => { if (++karoN % 60 === 1) { const L = await c.keys(); for (let i = 0; i < L.length - 700; i++) await c.delete(L[i]); } }).catch(() => {})); } return r; }
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || q.headers.has('range')) return;
  const u = new URL(q.url);
  if (KR.test(q.url)) { if (q.mode === 'cors') e.respondWith(karo(e)); return; }
  if (u.origin === self.location.origin && u.pathname === '/assets/s3-on.js' && u.searchParams.has('v')) { const v = u.searchParams.get('v'); e.respondWith(ubSurum(v).catch(() => {}).then(() => page(e, false))); return; }
  if (u.origin === self.location.origin && UB.test(u.pathname)) { e.respondWith(ub(e, u)); return; }
  const own = u.origin === self.location.origin, raw = u.hostname === 'raw.githubusercontent.com' && u.pathname.startsWith('/blucochin-sys/gakmaps-data/');
  if ((own || raw) && u.searchParams.has('r')) { e.respondWith(data(e)); return; }
  if (own && !/\.(mp4|mp3)$/.test(u.pathname)) e.respondWith(page(e, q.mode === 'navigate'));
});
/* Çatışma uyarısı bildirimi: sayfa kapalıyken de gelir */
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch (_) {} e.waitUntil((async () => {
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ gk: 'uyari', d });
  await self.registration.showNotification(d.b || 'GakMaps', { body: d.m || '', icon: '/icon-512.png', badge: '/favicon.png', lang: 'tr', tag: d.id || 'gk', renotify: true, requireInteraction: !!d.s, vibrate: d.s ? [500, 150, 500, 150, 1000] : [120], data: { u: d.u || '/' } });
})()); });
/* tarayıcı bildirim kaydını yenilerse yeni kayıt sunucuya hemen yazılır */
self.addEventListener('pushsubscriptionchange', e => e.waitUntil((async () => {
  const U = 'https://fooomakmkcyunxhhrdus.supabase.co', K = 'sb_publishable_NEdom2JneMddDeDJcerOpA_GQUeGkwd'; let s = e.newSubscription || await self.registration.pushManager.getSubscription();
  if (!s) { const k = e.oldSubscription && e.oldSubscription.options.applicationServerKey; let b = k; if (!b) { const vk = (await (await fetch(U + '/storage/v1/object/public/canli/aktif.json')).json()).vk; b = Uint8Array.from(atob(vk.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); } s = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b }); }
  const j = s.toJSON(); await fetch(U + '/rest/v1/rpc/gk_abone', { method: 'POST', headers: { apikey: K, 'content-type': 'application/json' }, body: JSON.stringify({ e: s.endpoint, p: j.keys.p256dh, a: j.keys.auth, cikar: false }) });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); const u = new URL(e.notification.data && e.notification.data.u || '/', self.location.origin); e.waitUntil((async () => {
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) if (new URL(c.url).pathname === '/') { await c.focus(); if (u.hash === '#aktif') c.postMessage({ gk: 'git' }); return; }
  await self.clients.openWindow(u.href);
})()); });
