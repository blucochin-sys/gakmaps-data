/* GakMaps 15/30 günlük hava durumu, gelecek sene ortalamaları sayfaları (v20).
   Veri: kendi hattımızdan model serileri (series/<ecmwf|gfs|icon>/…), konum arama: Photon (OpenStreetMap), ölçülü iklim: NASA POWER (kamu malı).
   Arka plan: assets/s3.js (canlı 3B sahne); WebGL2 yoksa ya da cihaz yavaşsa assets/fc-bg.js (2B çizim). */
const $ = (s, r = document) => r.querySelector(s);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const MODE = document.body.dataset.mode || '15';                        // '15' | '30' | 'sene'
const DAYS = MODE === '30' ? 30 : 15;
const G7 = MODE === '15' && new URLSearchParams(location.search).get('gun') === '7';
if (G7) { try { document.title = '7 Günlük Hava Durumu | GakMaps'; const h = document.querySelector('.fc-h1'); if (h) h.textContent = '7 Günlük Hava Durumu'; const l = document.querySelector('.fc-lead'); if (l) l.textContent = l.textContent.replace('15 günün', '7 günün'); } catch (_) {} }
const E = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TR_DAY = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const TR_DAY_S = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const TR_MON = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const TR_MON_S = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/* ---------------- simgeler (assets/wx-icons.webp: 5 sütun x 4 satır, her hücre 192 px) ---------------- */
export const ICONS = {
  gunesli: [0, 'Güneşli'], parcali: [1, 'Parçalı Bulutlu'], cokbulutlu: [2, 'Çok Bulutlu'], bulutlu: [3, 'Bulutlu'], kara: [4, 'Kara Bulutlu'],
  yagmur: [5, 'Yağmur'], saganak: [6, 'Sağanak Yağmur'], firtina: [7, 'Gök Gürültülü Fırtına'], dolu: [8, 'Dolu'], ruzgarli: [9, 'Rüzgarlı'],
  cokruzgarli: [10, 'Çok Rüzgarlı'], hortum: [11, 'Hortum'], kasirga: [12, 'Kasırga'], karlakarisik: [13, 'Karla Karışık Yağmur'], sulukar: [14, 'Sulu Kar'],
  kar: [15, 'Kar'], donanyagmur: [16, 'Donan Yağmur'], yagisayaz: [17, 'Yağış ve Ayaz'], buztaneleri: [18, 'Buz Taneleri'], dolu2: [19, 'Dolu (iri)']
};
const icon = (k, s = 56) => { const i = (ICONS[k] || ICONS.parcali)[0]; return `<i class="wxi" role="img" aria-label="${E((ICONS[k] || ICONS.parcali)[1])}" style="--s:${s}px;--c:${i % 5};--r:${Math.floor(i / 5)}"></i>`; };

/* ---------------- günlük sınıflandırma ----------------
   Girdi: tmin, tmax (°C), rain (mm, toplam yağış), snow (cm kar ≈ mm su eşdeğeri), gmax (km/sa), cloud (0–1 ya da null).
   Hortum, kasırga ve iri dolu modelde doğrudan olmadığı için otomatik atanmaz (bkz. sayfadaki açıklama). */
export function estCloud(d) { return (d.rain || 0) > 0.2 ? 0.85 : clamp(1 - ((d.tmax - d.tmin) - 3) / 11, 0.1, 0.92); }
export function classify(d) {
  const P = d.rain || 0, f = P > 0 ? clamp((d.snow || 0) / P, 0, 1) : 0, g = d.gmax || 0;
  const cl = d.cloud != null ? d.cloud : estCloud(d);
  if (P >= 0.8) {
    if (f >= 0.85) return 'kar';
    if (f >= 0.5) return 'sulukar';
    if (f >= 0.15) return d.tmax <= 1 ? 'buztaneleri' : 'karlakarisik';
    if (d.tmax <= 0.5 && d.tmin >= -6) return 'donanyagmur';
    if (d.tmin <= -2 && d.tmax >= 2) return 'yagisayaz';
    if (P >= 10 && d.tmax >= 16 && g >= 55) return 'firtina';
    if (P >= 15) return 'saganak';
    return 'yagmur';
  }
  if (g >= 90) return 'cokruzgarli';
  if (g >= 60) return 'ruzgarli';
  if (cl < 0.15) return 'gunesli';
  if (cl < 0.4) return 'parcali';
  if (cl < 0.65) return 'cokbulutlu';
  if (cl < 0.85) return 'bulutlu';
  return 'kara';
}
const KIND_TR = { gunesli: 'Gün boyu açık', parcali: 'Parçalı bulutlu', cokbulutlu: 'Çok bulutlu', bulutlu: 'Bulutlu', kara: 'Kapalı, kara bulutlu', yagmur: 'Yağmur', saganak: 'Sağanak yağmur', firtina: 'Gök gürültülü fırtına olası', ruzgarli: 'Rüzgarlı', cokruzgarli: 'Çok rüzgarlı', karlakarisik: 'Karla karışık yağmur', sulukar: 'Sulu kar', kar: 'Kar yağışı', donanyagmur: 'Donan yağmur olası', yagisayaz: 'Yağış, gece ayaz', buztaneleri: 'Buz taneleri' };

/* ---------------- bölge sınıflandırma (arka plan dosyasıyla aynı kural; sahne yüklenmese de ad için gerekir) ---------------- */
let scene = null, sceneMod = null, tour = null;
async function loadScene() {
  try {
    const im = f => import(new URL(f, import.meta.url).href), s3 = im('s3.js'), sui = im('s3-ui.js'); s3.catch(() => {}); sui.catch(() => {}); /* dosyalar sırayla değil birlikte iner */
    sceneMod = await im('fc-bg.js');
    const nuf = sceneMod.loadPop().catch(e => console.warn('Nüfus tablosu yüklenemedi', e));
    const flat = () => { scene?.destroy(); const old = $('#fcCanvas'), cv = old.cloneNode(false); cv.style.opacity = ''; old.replaceWith(cv); scene = new sceneMod.FcBg(cv); tour = null; document.body.classList.remove('geziyor', 'sahne3b'); $('#fcGez')?.remove(); $('#fcSen')?.remove(); applyScene(); };
    try {
      const m3 = await s3, ui = await sui;
      scene = new m3.Scene3D($('#fcCanvas')); scene.onFail = w => { console.warn('3B sahne kapatıldı:', w); tour?.exit(); flat(); };
      tour = new ui.Tour(scene, { toast, restore: applyScene, night: h => { const p = cur?.place, r = cur?.rows[sel]; return p && r ? isNightAt(p.lat, p.lon, r.key, cur.tz, h) : h < 6 || h > 19; } });
      document.body.classList.add('sahne3b');
      /* gezilen her kentin sahnesi geri tuşu için bellekte canlı kalıyordu; birkaç kentten sonra ekran kartı belleği doluyordu: sayfadan çıkınca sahne bırakılır, geri gelince yeniden kurulur; kanaldan gelen ileti bekleyen eski sayfayı tümüyle sildirir */
      try { const k = window.gk3bK = new BroadcastChannel('gk3b-bos'); k.onmessage = () => {}; k.postMessage(1); } catch (_) { /* önemsiz */ }
      addEventListener('pagehide', e => { const S = scene; if (!e.persisted || !S?.r) return; S.dead = true; S.stop?.(); window.gk3bBos = 1; try { S.r.forceContextLoss(); } catch (_) { /* önemsiz */ } });
      addEventListener('pageshow', e => { if (e.persisted && window.gk3bBos) location.reload(); });
    } catch (e) { console.warn('3B sahne açılamadı, çizim arka plana geçildi', e); scene = null; flat(); }
    nuf.then(() => { if (cur) applyScene(); });
    document.body.classList.add('scene-ok');
    return true;
  } catch (e) {
    console.warn('Arka plan yüklenemedi', e);
    document.body.classList.add('scene-fail');
    return false;
  }
}
const FLAG = 'https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3/';
const flag = cc => /^[A-Za-z]{2}$/.test(cc || '') ? `<img class="fl" src="${FLAG}${cc.toLowerCase()}.svg" width="20" height="15" alt="" loading="lazy" onerror="this.remove()">` : '';
/* gün doğumu / batımı (NOAA yaklaşık formülü): yerel saat cinsinden [doğuş, batış]; null = kutup gündüzü, [] = kutup gecesi */
function sunTimes(lat, lon, dayKey, tz) {
  const dt = new Date(dayKey * 864e5), N = Math.floor((dt - Date.UTC(dt.getUTCFullYear(), 0, 0)) / 864e5), g = 2 * Math.PI / 365 * (N - 1), R = Math.PI / 180;
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const de = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const c = (Math.cos(90.833 * R) - Math.sin(lat * R) * Math.sin(de)) / (Math.cos(lat * R) * Math.cos(de));
  if (c > 1) return []; if (c < -1) return null;
  const ha = Math.acos(c) / R, up = (720 - 4 * (lon + ha) - eq) / 60 + tz, dn = (720 - 4 * (lon - ha) - eq) / 60 + tz;
  return [((up % 24) + 24) % 24, ((dn % 24) + 24) % 24];
}
function isNightAt(lat, lon, dayKey, tz, hour) {
  const t = sunTimes(lat, lon, dayKey, tz); if (t === null) return false; if (!t.length) return true;
  const [u, d] = t; return u < d ? (hour < u || hour >= d) : (hour >= d && hour < u);
}
let bgPref = (() => { try { return JSON.parse(localStorage.getItem('gakmaps:fc-bg') || '{}') || {}; } catch (_) { return {}; } })();
function saveBg() { try { localStorage.setItem('gakmaps:fc-bg', JSON.stringify(bgPref)); } catch (_) { /* önemsiz */ } }

/* ---------------- veri ---------------- */
const BASES = (() => {
  const own = new URL('../', location.href).href, remote = 'https://blucochin-sys.github.io/gakmaps-data/';
  return /gakmap\.online$|github\.io$/i.test(location.hostname) ? [own] : [own, remote];
})();
async function getJson(rel, opt = {}) {
  let last;
  for (const b of BASES) {
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), opt.timeout || 30000);
    try { const r = await fetch(b + rel, { signal: ac.signal, cache: opt.cache || 'default' }); if (!r.ok) throw new Error('HTTP ' + r.status); return opt.buf ? await r.arrayBuffer() : await r.json(); }
    catch (e) { last = e; } finally { clearTimeout(tm); }
  }
  throw last || new Error('ağ');
}
const idxCache = {}, tileCache = new Map();
async function seriesIndex(set) {
  if (idxCache[set] !== undefined) return idxCache[set];
  try { const j = await getJson(`series/${set}/index.json`, { cache: 'no-cache', timeout: 20000 }); if (j && j.version === 1 && Array.isArray(j.steps) && j.bytesPerTile) return (idxCache[set] = j); } catch (_) { /* yok */ }
  return (idxCache[set] = null);
}
async function seriesTile(set, idx, tx, ty) {
  const key = `${set}|${idx.run}|${tx}_${ty}`;
  if (tileCache.has(key)) return tileCache.get(key);
  const buf = await getJson(`series/${set}/${tx}_${ty}.bin?r=${encodeURIComponent(idx.run || '')}`, { buf: true, timeout: 40000 });
  if (buf.byteLength !== idx.bytesPerTile) throw new Error('döşeme boyutu');
  const a = new Int16Array(buf); tileCache.set(key, a);
  while (tileCache.size > 8) tileCache.delete(tileCache.keys().next().value);
  return a;
}
function addr(idx, lat, lon) {
  const span = idx.node * idx.cells, latC = clamp(lat, -90, 90), lonN = (((lon + 180) % 360) + 360) % 360;
  const tx = Math.min(idx.nx - 1, Math.floor(lonN / span)), ty = Math.min(idx.ny - 1, Math.floor((latC + 90) / span));
  return { tx, ty, fi: (latC + 90 - ty * span) / idx.node, fj: (lonN - tx * span) / idx.node };
}
function values(idx, tile, a) {
  const N = idx.nodes, T = idx.steps.length, NAN = idx.nan;
  const i0 = Math.min(N - 2, Math.floor(a.fi)), j0 = Math.min(N - 2, Math.floor(a.fj)), di = a.fi - i0, dj = a.fj - j0;
  const w = [(1 - di) * (1 - dj), (1 - di) * dj, di * (1 - dj), di * dj], off = [i0 * N + j0, i0 * N + j0 + 1, (i0 + 1) * N + j0, (i0 + 1) * N + j0 + 1], out = {};
  idx.fields.forEach((fd, f) => {
    const arr = new Float32Array(T), base = f * N * N;
    for (let t = 0; t < T; t++) {
      let s = 0, ws = 0;
      for (let c = 0; c < 4; c++) { const q = tile[(base + off[c]) * T + t]; if (q !== NAN && w[c] > 0) { s += w[c] * q; ws += w[c]; } }
      arr[t] = ws > 1e-6 ? s / ws / fd.scale : NaN;
    }
    out[fd.key] = arr;
  });
  return out;
}
const inTR = (lat, lon) => lat >= 35.7 && lat <= 42.3 && lon >= 25.6 && lon <= 44.9;
const tzOf = (lat, lon) => inTR(lat, lon) ? 3 : Math.round(lon / 15);               // yaklaşık yerel saat dilimi (saat)
/* Bir modelin seri değerlerinden günlük özet: yerel gün sınırlarında. */
function dailyFromSeries(idx, vals, tz) {
  const times = idx.valid.map(s => Date.parse(s)), T = times.length, OFF = tz * 3600e3, key = ms => Math.floor((ms + OFF) / 864e5);
  const days = new Map(), get = k => { let d = days.get(k); if (!d) days.set(k, d = { key: k, tmin: Infinity, tmax: -Infinity, rain: 0, snow: 0, gmax: 0, wmax: 0, csum: 0, cn: 0, n: 0, hours: [] }); return d; };
  for (let i = 0; i < T; i++) {
    const d = get(key(times[i])), t = vals.t2m ? vals.t2m[i] : NaN, u = vals.u10[i], v = vals.v10[i], w = Math.hypot(u, v) * 3.6, g = vals.gust ? vals.gust[i] * 3.6 : NaN;
    if (Number.isFinite(t)) { d.tmin = Math.min(d.tmin, t); d.tmax = Math.max(d.tmax, t); d.n++; }
    if (Number.isFinite(w)) d.wmax = Math.max(d.wmax, w);
    d.gmax = Math.max(d.gmax, Number.isFinite(g) ? g : w);
    if (vals.cloud && Number.isFinite(vals.cloud[i])) { d.csum += vals.cloud[i] / 100; d.cn++; }
    d.hours.push({ ms: times[i], t, w, g: Number.isFinite(g) ? g : w, rate: vals.rain ? vals.rain[i] : NaN, snow: vals.snow && !(Number.isFinite(t) && t > 3) ? vals.snow[i] : NaN, cl: vals.cloud ? vals.cloud[i] / 100 : NaN });
  }
  for (let i = 1; i < T; i++) {
    const h = idx.steps[i] - idx.steps[i - 1], d = get(key(times[i] - 1));
    if (Number.isFinite(vals.rain?.[i])) d.rain += vals.rain[i] * h;
    /* fiziksel kapı: 2 m sıcaklık 3 °C'nin üstündeyken kar sayılmaz (modelin yüksek rakımlı hücre kestirimi düz noktaya taşınmasın) */
    if (Number.isFinite(vals.snow?.[i]) && !(Number.isFinite(vals.t2m?.[i]) && vals.t2m[i] > 3)) d.snow += vals.snow[i] * h;
  }
  const out = new Map();
  for (const d of days.values()) if (d.n >= 2) out.set(d.key, { ...d, cloud: d.cn ? d.csum / d.cn : null });
  return out;
}
async function loadModel(set, lat, lon, tz) {
  const idx = await seriesIndex(set); if (!idx) return null;
  const a = addr(idx, lat, lon), tile = await seriesTile(set, idx, a.tx, a.ty), vals = values(idx, tile, a);
  return { set, run: idx.run, model: idx.model || set, days: dailyFromSeries(idx, vals, tz), cloud: !!vals.cloud };
}

/* ---------------- olasılık göstergesi ----------------
   Gerçek bir olasılıksal (topluluk) tahmin değildir: modeller arası uyum ve vade uzadıkça azalan güvenin birleşimidir.
   p_m = 1 - exp(-yağış/1,5) (1,5 mm ≈ %63); modellerin ortalaması, vade ile azalan bir ağırlıkla iklim tabanına (%32) çekilir. */
const BASE_WET = 0.32;
function wetProb(perModel, lead) {
  const ps = perModel.filter(x => Number.isFinite(x)).map(x => 1 - Math.exp(-x / 1.5));
  if (!ps.length) return null;
  const mean = ps.reduce((a, b) => a + b, 0) / ps.length;
  const spread = ps.length > 1 ? Math.max(...ps) - Math.min(...ps) : 0.35;                      // tek model: belirsizlik yüksek sayılır
  const conf = Math.exp(-lead / 9) * (1 - 0.5 * spread);
  const k = 0.3 + 0.7 * conf;
  const p = BASE_WET + (mean - BASE_WET) * k;
  return { p: clamp(Math.round(p * 20) * 5, 3, 97), conf, models: ps.length, spread };
}
const confLabel = c => c >= 0.6 ? 'Yüksek' : c >= 0.35 ? 'Orta' : 'Düşük';

/* ---------------- NASA POWER (yalnız 30 günlük ve sene sayfaları) ----------------
   NASA POWER (power.larc.nasa.gov): ücretsiz, anahtarsız, NASA/MERRA-2 ve CERES tabanlı gözlem+yeniden analiz verisi. Üçüncü taraf hava API'si değildir. */
async function omJson(url) { const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
const pad = n => String(n).padStart(2, '0');
const POWER = 'https://power.larc.nasa.gov/api/temporal/';
const pv = v => (v == null || v <= -990) ? null : v;
async function powerDaily(lat, lon, y0, y1) {
  const u = `${POWER}daily/point?parameters=T2M_MAX,T2M_MIN,PRECTOTCORR&community=RE&longitude=${lon.toFixed(3)}&latitude=${lat.toFixed(3)}&start=${y0}0101&end=${y1}1231&format=JSON`;
  const j = await omJson(u), P = j.properties.parameter;
  return { hi: P.T2M_MAX, lo: P.T2M_MIN, p: P.PRECTOTCORR };
}
async function climatology(lat, lon) {                                                        // son 10 yıl (2015–2024), her takvim günü ±3 gün pencere
  const y1 = new Date().getUTCFullYear() - 1, y0 = y1 - 9, ym = y0 + 4;
  const [A, B] = await Promise.all([powerDaily(lat, lon, y0, ym), powerDaily(lat, lon, ym + 1, y1)]);
  const byDoy = Array.from({ length: 367 }, () => ({ tmax: [], tmin: [], p: [] }));
  for (const D of [A, B]) for (const k of Object.keys(D.hi)) {
    const hi = pv(D.hi[k]), lo = pv(D.lo[k]); if (hi == null || lo == null) continue;
    const d = new Date(Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8))), doy = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5);
    byDoy[doy].tmax.push(hi); byDoy[doy].tmin.push(lo); byDoy[doy].p.push(pv(D.p[k]) || 0);
  }
  const avg = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  return doy => {
    const T1 = [], T2 = [], P = [];
    for (let k = -3; k <= 3; k++) { const r = byDoy[((doy + k - 1 + 365) % 365) + 1]; T1.push(...r.tmax); T2.push(...r.tmin); P.push(...r.p); }
    return { tmax: avg(T1), tmin: avg(T2), rain: avg(P), wet: P.filter(x => x >= 1).length / Math.max(1, P.length) };
  };
}
const monthCache = new Map();
function monthly(lat, lon) {                                                                  // 2010–2024 aylık ortalamalar, tek istek
  const key = lat.toFixed(2) + ',' + lon.toFixed(2);
  if (!monthCache.has(key)) {
    const y1 = new Date().getUTCFullYear() - 1, y0 = y1 - 14;
    monthCache.set(key, omJson(`${POWER}monthly/point?parameters=T2M,T2M_MAX,T2M_MIN,PRECTOTCORR&community=RE&longitude=${lon.toFixed(3)}&latitude=${lat.toFixed(3)}&start=${y0}&end=${y1}&format=JSON`).then(j => {
      const P = j.properties.parameter, out = [];
      for (let y = y0; y <= y1; y++) for (let m = 1; m <= 12; m++) {
        const k = '' + y + pad(m), t = pv(P.T2M[k]); if (t == null) continue;
        const dim = new Date(Date.UTC(y, m, 0)).getUTCDate(), pr = pv(P.PRECTOTCORR[k]);
        out.push({ y, m: m - 1, t, hi: pv(P.T2M_MAX[k]), lo: pv(P.T2M_MIN[k]), p: pr == null ? NaN : pr * dim });
      }
      return { y0, y1, rows: out };
    }));
  }
  return monthCache.get(key);
}
const mean = a => { const b = a.filter(Number.isFinite); return b.length ? b.reduce((x, y) => x + y, 0) / b.length : NaN; };
async function nextYear(lat, lon) {                                                           // istatistiksel eğilim: 15 yıllık aylık ortalama + yıllık ısınma eğilimi (iklim modeli değil)
  const y = new Date().getUTCFullYear() + 1, M = await monthly(lat, lon);
  const ann = [];
  for (let yy = M.y0; yy <= M.y1; yy++) { const r = M.rows.filter(o => o.y === yy); if (r.length >= 10) ann.push([yy, mean(r.map(o => o.t))]); }
  let slope = 0;
  if (ann.length >= 8) { const mx = mean(ann.map(a => a[0])), my = mean(ann.map(a => a[1])); slope = ann.reduce((s, a) => s + (a[0] - mx) * (a[1] - my), 0) / ann.reduce((s, a) => s + (a[0] - mx) ** 2, 0); slope = clamp(slope, -0.02, 0.08); }
  const mid = (M.y0 + M.y1) / 2, shift = slope * (y - mid);
  const months = Array.from({ length: 12 }, (_, i) => { const r = M.rows.filter(o => o.m === i); return { t: mean(r.map(o => o.t)) + shift, hi: mean(r.map(o => o.hi)) + shift, lo: mean(r.map(o => o.lo)) + shift, p: mean(r.map(o => o.p)) }; });
  return { year: y, months, slope, span: `${M.y0}-${M.y1}` };
}
async function pastMonths(lat, lon) {                                                         // son 10 yılın aylık ortalamaları (karşılaştırma için)
  const M = await monthly(lat, lon), from = M.y1 - 9;
  return Array.from({ length: 12 }, (_, i) => { const r = M.rows.filter(o => o.m === i && o.y >= from); return { t: mean(r.map(o => o.t)), p: mean(r.map(o => o.p)) }; });
}

/* ---------------- konum arama (Photon / OpenStreetMap) ---------------- */
let place = null;
function fmtPlace(f) {
  const p = f.properties || {}, name = p.name || p.city || p.county || p.state || 'Konum';
  const sub = [p.district && p.district !== name ? p.district : '', p.city && p.city !== name ? p.city : '', p.county && p.county !== name && p.county !== p.city ? p.county : '', p.state && p.state !== name ? p.state : '', p.country || ''].filter(Boolean);
  const seen = new Set(), parts = sub.filter(x => !seen.has(x) && seen.add(x));
  return { name, sub: parts.slice(0, 3).join(', '), lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], type: p.osm_value || p.type || '', key: p.osm_key || '', cc: (p.countrycode || '').toUpperCase() };
}
/* Türkçe yer adları: Photon (OpenStreetMap) "Kahire" yazınca İstanbul'daki aynı adlı mahalleyi getiriyordu; bilinen yabancı kentler İngilizce adıyla aranır, başlıkta Türkçe adı kalır. */
const FOLD = t => String(t || '').toLocaleLowerCase('tr').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/\s+/g, ' ').trim();
const EXO = (() => {
  const m = new Map();
  'Kahire:Cairo,Londra:London,Roma:Rome,Moskova:Moscow,Viyana:Vienna,Münih:Munich,Atina:Athens,Prag:Prague,Varşova:Warsaw,Pekin:Beijing,Kudüs:Jerusalem,Şam:Damascus,Bağdat:Baghdad,Tahran:Tehran,Mekke:Mecca,Medine:Medina,Cidde:Jeddah,Brüksel:Brussels,Lizbon:Lisbon,Köln:Cologne,Cenevre:Geneva,Venedik:Venice,Floransa:Florence,Napoli:Naples,Milano:Milan,Torino:Turin,Kopenhag:Copenhagen,Stokholm:Stockholm,Bükreş:Bucharest,Sofya:Sofia,Belgrad:Belgrade,Saraybosna:Sarajevo,Üsküp:Skopje,Selanik:Thessaloniki,Kiev:Kyiv,Tiflis:Tbilisi,Bakü:Baku,Erivan:Yerevan,Taşkent:Tashkent,Kabil:Kabul,Bombay:Mumbai,Seul:Seoul,Singapur:Singapore,Cakarta:Jakarta,Sidney:Sydney,Yeni Delhi:New Delhi,Tunus:Tunis,Cezayir:Algiers,Trablus:Tripoli,Kazablanka:Casablanca,Marakeş:Marrakesh,İskenderiye:Alexandria,Beyrut:Beirut,Riyad:Riyadh,Abu Dabi:Abu Dhabi,Muskat:Muscat,Nikosya:Nicosia,Lefkoşa:Nicosia,Girne:Kyrenia,Magosa:Famagusta,Budapeşte:Budapest,Lüksemburg:Luxembourg,Edinburg:Edinburgh,Lahey:The Hague,Zürih:Zurich,Şangay:Shanghai,Pekin:Beijing,Tokyo:Tokyo,Dubai:Dubai,Berlin:Berlin,Paris:Paris,Madrid:Madrid,New York:New York,Amsterdam:Amsterdam,Osaka:Osaka,Kyoto:Kyoto,Barselona:Barcelona,Sevilla:Seville,Cenova:Genoa,Prag:Prague,Hamburg:Hamburg,Frankfurt:Frankfurt,Dublin:Dublin,Oslo:Oslo,Helsinki:Helsinki,Bangkok:Bangkok,Hanoi:Hanoi,Manila:Manila,Delhi:Delhi,Nairobi:Nairobi,Doha:Doha,Amman:Amman,Rabat:Rabat,Minsk:Minsk,Zagreb:Zagreb,Bratislava:Bratislava,Bern:Bern,Pretoria:Pretoria,Washington:Washington,Ottawa:Ottawa,Havana:Havana,Küba:Havana'.split(',').forEach(p => { const [tr, en] = p.split(':'); if (!m.has(FOLD(tr))) m.set(FOLD(tr), { tr, en }); });
  return m;
})();
async function photon(q) {
  const al = EXO.get(FOLD(q)), qq = al ? al.en : q;
  const u = `https://photon.komoot.io/api/?q=${encodeURIComponent(qq)}&limit=8${al ? '&lang=en' : ''}&lat=39&lon=35&zoom=4`;
  const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(), seen = new Set(), out = [];
  for (const f of j.features || []) {
    if (!f.geometry || f.geometry.type !== 'Point') continue;
    const x = fmtPlace(f); if (al && FOLD(x.name) === FOLD(al.en)) x.name = al.tr;
    const k = x.name + '|' + x.sub; if (seen.has(k)) continue; seen.add(k); out.push(x);
  }
  if (/^(izmir |balcova )*dede ?dag/.test(FOLD(q))) out.unshift({ name: 'Dede Dağı', sub: 'Balçova, İzmir, Türkiye', lat: 38.3736, lon: 27.0468, type: 'peak', key: 'natural', cc: 'TR' });   // OSM'de zirve kaydı yok
  if (al) out.sort((a, b) => (FOLD(b.name) === FOLD(al.tr)) - (FOLD(a.name) === FOLD(al.tr)));
  return out;
}
function setupSearch() {
  const inp = $('#fcQ'), box = $('#fcSug'); let tm = 0, seq = 0;
  const close = () => { box.hidden = true; box.innerHTML = ''; };
  inp.addEventListener('input', () => {
    clearTimeout(tm); const q = inp.value.trim();
    if (q.length < 2) return close();
    tm = setTimeout(async () => {
      const my = ++seq;
      try {
        const r = await photon(q); if (my !== seq) return;
        box.innerHTML = r.length ? r.map((x, i) => `<button type="button" data-i="${i}" role="option">${flag(x.cc)}<span class="tx"><b>${E(x.name)}</b><small>${E(x.sub)}</small></span></button>`).join('') : '<div class="none">Sonuç yok</div>';
        box.hidden = false; box._r = r;
      } catch (_) { if (my === seq) { box.innerHTML = '<div class="none">Arama şu an yapılamıyor. Bağlantını kontrol et.</div>'; box.hidden = false; } }
    }, 280);
  });
  box.addEventListener('click', ev => { const b = ev.target.closest('button[data-i]'); if (!b) return; const x = box._r[+b.dataset.i]; close(); inp.value = x.name; pick(x); });
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { const b = box.querySelector('button[data-i]'); if (b) b.click(); } if (ev.key === 'Escape') close(); });
  document.addEventListener('click', ev => { if (!ev.target.closest('.fc-search')) close(); });
  $('#fcLoc')?.addEventListener('click', () => {
    if (!navigator.geolocation) return toast('Tarayıcı konum özelliğini desteklemiyor.');
    toast('Konum izni isteniyor…');
    navigator.geolocation.getCurrentPosition(p => pick({ name: 'Konumum', sub: `${p.coords.latitude.toFixed(2)}, ${p.coords.longitude.toFixed(2)}`, lat: p.coords.latitude, lon: p.coords.longitude }), () => toast('Konum alınamadı. İzin verdiğinden emin ol.'), { timeout: 12000, maximumAge: 600000 });
  });
  document.querySelectorAll('[data-city]').forEach(b => b.addEventListener('click', () => { const [n, la, lo, cc, sub] = b.dataset.city.split('|'); pick({ name: n, sub: sub || 'Türkiye', lat: +la, lon: +lo, cc: cc || 'TR', key: 'place', type: 'city' }); $('#fcQ').value = n; }));
}
let toastT = 0;
function toast(m) { const t = $('#fcToast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }

/* ---------------- sayfa durumu ve çizim ---------------- */
let cur = null, sel = 0, selH = null, loadSeq = 0;
/* Tahmin | Olasılık sekmeleri (Olasılık: assets/fc-ol.js) */
let sekme = new URLSearchParams(location.search).get('sekme') === 'olasilik' ? 'ol' : 'th';
function sekmeAc(k) {
  sekme = k; const th = $('#fcTh'), ol = $('#fcOl'); if (!th || !ol) return;
  th.hidden = k !== 'th'; ol.hidden = k !== 'ol'; document.body.classList.toggle('olsek', k === 'ol');
  document.querySelectorAll('.fc-skm button').forEach(b => { const o = b.dataset.s === k; b.classList.toggle('on', o); b.setAttribute('aria-selected', o); });
  try { const u = new URL(location.href); if (k === 'ol') u.searchParams.set('sekme', 'olasilik'); else u.searchParams.delete('sekme'); history.replaceState(null, '', u.pathname + u.search); } catch (_) { /* önemsiz */ }
  if (k === 'ol' && ol._c !== cur) { ol._c = cur; import(new URL('fc-ol.js?v=4', import.meta.url).href).then(m => m.goster(ol, cur, { icon })).catch(e => { ol._c = null; console.warn(e); ol.innerHTML = '<div class="fc-err"><b>Olasılık açılamadı</b><span>Bağlantını kontrol edip yeniden dene.</span></div>'; }); }
}
const NIGHT_LBL = { auto: 'Otomatik', day: 'Gündüz', night: 'Gece' };
function urlSync() { try { const u = new URL(location.href); u.searchParams.set('lat', place.lat.toFixed(3)); u.searchParams.set('lon', place.lon.toFixed(3)); u.searchParams.set('ad', place.name); history.replaceState(null, '', u.pathname + u.search); } catch (_) { /* önemsiz */ } }
function premiumOn() { try { const s = JSON.parse(localStorage.getItem('gakmaps:settings-v7') || '{}'); return (+s.premiumUntil || 0) > Date.now(); } catch (_) { return false; } }
function startTrial() { try { const s = JSON.parse(localStorage.getItem('gakmaps:settings-v7') || '{}'); if (s.premiumUntil) return false; s.premiumUntil = Date.now() + 7 * 864e5; localStorage.setItem('gakmaps:settings-v7', JSON.stringify(s)); return true; } catch (_) { return false; } }

async function pick(x) {
  place = x; try { localStorage.setItem('gakmaps:fc-last', JSON.stringify(x)); } catch (_) { /* önemsiz */ }
  urlSync();
  const my = ++loadSeq;
  $('#fcEmpty')?.setAttribute('hidden', ''); $('#fcRes').hidden = false;
  $('#fcRes').innerHTML = `<div class="fc-load"><span class="spin"></span>${E(x.name)} için tahmin hazırlanıyor…</div>`;
  document.title = MODE === 'sene' ? `${x.name} Gelecek Sene Hava Ortalamaları | GakMaps` : `${x.name} ${G7 ? 7 : DAYS} Günlük Hava Durumu | GakMaps`;
  try {
    if (MODE === 'sene') { const r = await renderYear(x); if (my !== loadSeq) return; return r; }
    const tz = tzOf(x.lat, x.lon);
    const sets = ['ecmwf', 'gfs', 'icon'], res = await Promise.all(sets.map(s => loadModel(s, x.lat, x.lon, tz).catch(() => null)));
    if (my !== loadSeq) return;
    const models = res.filter(Boolean);
    if (!models.length) throw new Error('Tahmin serisi bulunamadı. Veri hattı henüz yayımlamamış olabilir; birkaç dakika sonra yeniden dene.');
    /* ilk 15 gün ve sahne hemen açılır; 16-30. günlerin iklim verisi gelince listeye eklenir */
    cur = build(x, models, tz, null); cur.rows = cur.rows.filter(r => !r.none);
    sel = 0; selH = null; render();
    if (MODE === '30' && premiumOn()) climatology(x.lat, x.lon).catch(() => null).then(clim => { if (my !== loadSeq) return; const y = build(x, models, tz, clim); y.tz = cur.tz; cur = y; render(); });
  } catch (e) {
    if (my !== loadSeq) return;
    $('#fcRes').innerHTML = `<div class="fc-err"><b>Tahmin yüklenemedi</b><span>${E(e.message || e)}</span></div>`;
  }
}

function build(x, models, tz, clim) {
  const prim = models.find(m => m.set === 'ecmwf') || models[0], now = Date.now(), OFF = tz * 3600e3, today = Math.floor((now + OFF) / 864e5);
  const keys = [...prim.days.keys()].filter(k => k >= today).sort((a, b) => a - b);
  const rows = [];
  for (const k of keys) {
    if (rows.length >= 16) break;
    const d = prim.days.get(k), lead = k - today;
    const per = models.map(m => m.days.get(k)?.rain).filter(v => v != null), pw = wetProb(per, lead);
    const d2 = { ...d }, kind = classify(d2);
    const dt = new Date(k * 864e5);                                                       // yerel gün (UTC alanlarıyla okunur)
    rows.push({ key: k, lead, dow: dt.getUTCDay(), day: dt.getUTCDate(), mon: dt.getUTCMonth(), tmin: d.tmin, tmax: d.tmax, rain: d.rain, snow: d.snow, gmax: d.gmax, wmax: d.wmax, kind, prob: pw, hours: d.hours, cloudSrc: d.cloud != null ? 'model' : 'tahmin', n: models.filter(m => m.days.has(k)).length, climate: false });
  }
  // gün sayısı: 15 sayfasında en çok 15
  let list = rows.slice(0, G7 ? 7 : 15);
  if (DAYS === 30) {
    let lastKey = list.length ? list[list.length - 1].key : today - 1;
    const n0 = list.length;
    for (let i = n0; i < 30; i++) {
      const k = lastKey + 1 + (i - n0), dt = new Date(k * 864e5), doy = Math.floor((dt - Date.UTC(dt.getUTCFullYear(), 0, 0)) / 864e5);
      if (!clim) { list.push({ key: k, lead: k - today, dow: dt.getUTCDay(), day: dt.getUTCDate(), mon: dt.getUTCMonth(), none: true, climate: true }); continue; }
      const c = clim(doy), kind = classify({ tmin: c.tmin, tmax: c.tmax, rain: c.wet > 0.5 ? 2 : 0, snow: c.tmax < 1 && c.wet > 0.5 ? 2 : 0, gmax: 20, cloud: clamp(0.15 + c.wet * 1.1, 0.1, 0.9) });
      list.push({ key: k, lead: k - today, dow: dt.getUTCDay(), day: dt.getUTCDate(), mon: dt.getUTCMonth(), tmin: c.tmin, tmax: c.tmax, rain: c.rain, snow: 0, gmax: NaN, wmax: NaN, kind, prob: { p: clamp(Math.round(c.wet * 20) * 5, 3, 97), conf: 0, models: 0 }, hours: [], climate: true, n: 0 });
    }
  }
  return { place: x, tz, rows: list, models, run: prim.run, cloudModel: models.some(m => m.cloud) };
}

const f0 = v => Number.isFinite(v) ? Math.round(v) : '–', f1 = v => Number.isFinite(v) ? (Math.round(v * 10) / 10).toLocaleString('tr-TR') : '–';
function dayName(r, i) { return i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : TR_DAY[r.dow]; }
function render() {
  const c = cur, root = $('#fcRes'), locked = DAYS === 30 && !premiumOn(); if (locked && c.rows.length > 15) c.rows = c.rows.slice(0, 15);
  const mTxt = c.models.map(m => ({ ecmwf: 'ECMWF', gfs: 'GFS', icon: 'DWD ICON' }[m.set] || m.set)).join(', ');
  const list = c.rows.map((r, i) => {
    const lock = locked && i >= 15;
    if (r.none) return `<li class="fc-day none"><div class="dn"><b>${TR_DAY[r.dow]}</b><small>${r.day} ${TR_MON_S[r.mon]}</small></div><div class="dsc">Bu gün için iklim verisi alınamadı.</div></li>`;
    const p = r.prob ? `<span class="pp" title="${r.climate ? 'Bu tarihte son 10 yılda yağışlı gün sıklığı' : 'Yağış ihtimali göstergesi'}"><i class="dr"></i>%${r.prob.p}</span>` : '';
    return `<li class="fc-day${i === sel ? ' on' : ''}${r.climate ? ' clim' : ''}${lock ? ' lock' : ''}" data-i="${i}" tabindex="0" role="button" aria-label="${E(dayName(r, i))} ${r.day} ${TR_MON[r.mon]}">
      <div class="dn"><b>${dayName(r, i)}</b><small>${r.day} ${TR_MON_S[r.mon]}</small></div>
      <div class="ic">${icon(r.kind, 52)}</div>
      <div class="dsc"><b>${E(ICONS[r.kind][1])}</b><small>${r.climate ? 'Normal değer, tahmin değil' : (r.rain >= 0.8 ? f1(r.rain) + ' mm yağış' : 'Yağış beklenmiyor') + (Number.isFinite(r.gmax) && r.gmax >= 40 ? ' · hamle ' + f0(r.gmax) + ' km/sa' : '')}</small></div>
      <div class="tp"><b>${f0(r.tmax)}°</b><span>${f0(r.tmin)}°</span></div>${p}
    </li>`;
  }).join('');
    const nm = bgPref.night || 'auto', nL = nm === 'auto' ? 'Gece/gündüz: otomatik' : nm === 'day' ? 'Gündüz' : 'Gece';
  const head = `<section class="fc-head"><div class="nm"><h2>${flag(c.place.cc)}${E(c.place.name)}</h2><p>${E(c.place.sub || '')}</p></div><div class="tg"><button type="button" id="fcNight" title="Gece / gündüz: otomatik, gündüz, gece">${nL}</button>${tour ? '<button type="button" id="fcGez">Şehirde Gez</button><button type="button" id="fcSen">Senaryo</button>' : ''}</div></section><div class="fc-skm" role="tablist" style="display:flex;gap:4px;margin:0 0 14px;border-bottom:1px solid rgba(255,255,255,.25)">${[['th', 'Tahmin'], ['ol', 'Olasılık']].map(z => `<button type="button" role="tab" data-s="${z[0]}">${z[1]}</button>`).join('')}</div>`;
  const lockCard = locked ? `<div class="fc-lock"><b>16-30. günler GakMaps Pro ile açılır</b><span>İlk 15 gün model tahminidir ve herkese açıktır. 16-30. günler son 10 yılın aynı tarihlerinden hesaplanır; kesin tahmin değildir.</span><a href="/?premium=1">GakMaps Pro'yu gör</a></div>` : '';
  root.innerHTML = head + `<div id="fcTh"><div id="fcHrs"></div><ul class="fc-list" id="fcList">${list}</ul>${lockCard}
    <div id="fcDetail" class="fc-detail"></div>
    <p class="fc-note">Modeller: ${E(mTxt)}${c.run ? ' · çalıştırma ' + E(String(c.run).replace('T', ' ').slice(0, 16)) + ' UTC' : ''}. Gün sınırları yaklaşık yerel saate göredir (UTC${c.tz >= 0 ? '+' : ''}${c.tz}). %'ler <b>gerçek bir olasılık değil</b>; modeller arası uyum ve vade uzadıkça azalan güvenin birleşimidir: yakın günlerde uç değerlere (düşük/yüksek) gider, uzak günlerde iklim ortalamasına yaklaşır.${c.cloudModel ? '' : ' Bulutluluk, modelde bulut alanı olmadığından gün içi sıcaklık farkından ve yağıştan kestirilir.'}</p></div><div id="fcOl" hidden></div>`;
  document.querySelectorAll('.fc-skm button').forEach(b => b.addEventListener('click', () => sekmeAc(b.dataset.s))); sekmeAc(sekme);
  $('#fcList').addEventListener('click', ev => { const li = ev.target.closest('.fc-day[data-i]'); if (li) choose(+li.dataset.i); });
  $('#fcList').addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { const li = ev.target.closest('.fc-day[data-i]'); if (li) { ev.preventDefault(); choose(+li.dataset.i); } } });
  $('#fcNight')?.addEventListener('click', () => { const o = ['auto', 'day', 'night'], i = (o.indexOf(bgPref.night || 'auto') + 1) % 3; bgPref.night = o[i]; saveBg(); toast('Gece / gündüz: ' + NIGHT_LBL[o[i]]); $('#fcNight').textContent = o[i] === 'auto' ? 'Gece/gündüz: otomatik' : NIGHT_LBL[o[i]]; applyScene(); });
  $('#fcGez')?.addEventListener('click', () => { tour?.open(false); if (tour?.on) toast(matchMedia('(pointer:coarse)').matches ? 'Çubukla yürü, ekranı sürükleyerek bak' : 'WASD ile yürü, fareyle bak, Shift ile koş, E ile arabaya bin, Esc ile çık'); }); $('#fcSen')?.addEventListener('click', () => tour?.open(true));
  detail(); applyScene();
}
function choose(i) { sel = i; selH = null; document.querySelectorAll('.fc-day').forEach(li => li.classList.toggle('on', +li.dataset.i === i)); detail(); applyScene(); }
function detail() {
  const r = cur.rows[sel], box = $('#fcDetail'), hb = $('#fcHrs'); if (hb) hb.innerHTML = ''; if (!r || r.none) { box.innerHTML = ''; return; }
  if (r.climate) { box.innerHTML = `<h3>${dayName(r, sel)}, ${r.day} ${TR_MON[r.mon]}</h3><p class="mu">Bu gün, son 10 yılın aynı tarih ortalamasıdır. Ortalama en yüksek ${f0(r.tmax)}°, en düşük ${f0(r.tmin)}°; yağışlı gün sıklığı %${r.prob.p}. Gerçek hava bundan belirgin biçimde ayrışabilir.</p>`; return; }
  const hrs = hourly(r), off = cur.tz * 3600e3;
  const rows = hrs.map(h => { const d = new Date(h.ms + off), pr = Number.isFinite(h.rate) ? h.rate : 0, kind = hourKind(r, h); return `<tr><td>${pad(d.getUTCHours())}:00</td><td>${icon(kind, 28)}</td><td><b>${f0(h.t)}°</b></td><td>${pr >= 0.1 ? f1(pr) + ' mm/sa' : '–'}</td><td>${f0(h.w)} <small>km/sa</small></td><td>${f0(h.g)}</td></tr>`; }).join('');
  if (hb) { hb.innerHTML = hourStrip(r, hrs, off); const sc = hb.querySelector('.fc-hrs'), on = hb.querySelector('.hr.on'); if (sc && on) sc.scrollLeft = on.offsetLeft - sc.clientWidth / 2 + on.offsetWidth / 2; hb.onclick = ev => { const b = ev.target.closest('button[data-h]'); if (!b) return; selH = +b.dataset.h; hb.querySelectorAll('.hr').forEach(x => x.classList.toggle('on', x === b)); applyScene(); }; }
  const pr = r.prob ? `<div class="pr"><div class="bar"><i style="width:${r.prob.p}%"></i></div><b>%${r.prob.p}</b><span>yağış ihtimali göstergesi · güven: ${confLabel(r.prob.conf)} · ${r.prob.models} model</span></div>` : '';
  box.innerHTML = `<h3>${dayName(r, sel)}, ${r.day} ${TR_MON[r.mon]}</h3><p class="mu">${E(KIND_TR[r.kind] || '')}. En yüksek ${f0(r.tmax)}°, en düşük ${f0(r.tmin)}°${r.snow >= 0.2 ? `, kar ${f1(r.snow)} cm` : ''}${r.rain >= 0.8 ? `, toplam yağış ${f1(r.rain)} mm` : ''}, en güçlü hamle ${f0(r.gmax)} km/sa.</p>${pr}<details class="fc-tbl"><summary>Saatlik ayrıntı tablosu</summary><div class="tw"><table><thead><tr><th>Saat</th><th></th><th>°C</th><th>Yağış</th><th>Rüzgâr</th><th>Hamle</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}
/* Model 3 saatte bir veri verir; aradaki saatler iki model saati arasında doğrusal hesaplanır (ip: true). Gün sonuna kadar son değer korunur. */
function hourly(r) {
  if (r._hr) return r._hr;
  const src = (r.hours || []).filter(h => Number.isFinite(h.t)).sort((a, b) => a.ms - b.ms), out = [];
  if (!src.length) return (r._hr = []);
  const H = 3600e3, num = (a, b, f) => Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * f : (Number.isFinite(a) ? a : b);
  for (let i = 0; i < src.length; i++) {
    const a = src[i], b = src[i + 1], gap = b ? Math.round((b.ms - a.ms) / H) : 0;
    out.push(a);
    if (b && gap > 1 && gap <= 6) for (let k = 1; k < gap; k++) { const f = k / gap; out.push({ ms: a.ms + k * H, t: num(a.t, b.t, f), w: num(a.w, b.w, f), g: num(a.g, b.g, f), rate: num(a.rate, b.rate, f), snow: num(a.snow, b.snow, f), cl: num(a.cl, b.cl, f), ip: true }); }
  }
  const last = src[src.length - 1], offD = cur ? cur.tz * 3600e3 : 0;
  for (let k = 1; k < 3; k++) { const ms = last.ms + k * H; if (Math.floor((ms + offD) / 864e5) !== Math.floor((last.ms + offD) / 864e5)) break; out.push({ ...last, ms, ip: true }); }
  return (r._hr = out);
}
function hourKind(r, h) {
  const pr = Number.isFinite(h.rate) ? h.rate : 0;
  return classify({ tmin: h.t, tmax: h.t, rain: pr * 2.5, snow: (Number.isFinite(h.snow) ? h.snow : 0) * 2.5, gmax: h.g, cloud: Number.isFinite(h.cl) ? h.cl : estCloud(r) });
}
function defHour(r, hrs, off) {
  const want = sel === 0 ? new Date(Date.now() + off).getUTCHours() : 14; let best = null, bd = 99;
  for (const h of hrs) { const hh = new Date(h.ms + off).getUTCHours(), d = Math.abs(hh - want); if (d < bd) { bd = d; best = hh; } }
  return best;
}
function hourStrip(r, hrs, off) {
  if (!hrs.length) return '';
  if (selH == null || !hrs.some(h => new Date(h.ms + off).getUTCHours() === selH)) selH = defHour(r, hrs, off);
  return `<div class="fc-hrs" role="group" aria-label="Saat seç">${hrs.map(h => {
    const hh = new Date(h.ms + off).getUTCHours(), pr = Number.isFinite(h.rate) ? h.rate : 0, k = hourKind(r, h);
    return `<button type="button" class="hr${hh === selH ? ' on' : ''}" data-h="${hh}" aria-label="${pad(hh)}:00"><small>${pad(hh)}:00</small>${icon(k, 30)}<b>${f0(h.t)}°</b><em>${pr >= 0.1 ? f1(pr) + ' mm' : ''}</em></button>`;
  }).join('')}</div>`;
}
function settleInfo(reg) {
  if (!sceneMod || !cur) return { s: '', big: null };
  const p = cur.place, region = reg || sceneMod.regionOf(p.lat, p.lon, p.name);
  return sceneMod.settlementOf({ lat: p.lat, lon: p.lon, name: p.name, key: p.key || '', type: p.type || '', cc: p.cc || '' }, region);
}
const settleNow = reg => settleInfo(reg).s;
/* ---- gerçek coğrafya: OpenStreetMap (Overpass), anahtarsız ve ücretsiz ---- */
const OVP = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const envMem = new Map(), envBusy = new Set();
const envKey = p => p.lat.toFixed(2) + ',' + p.lon.toFixed(2);
function envQuery(la, lo) {
  const a = (r, f, n) => `${f}(around:${r},${la},${lo})->.${n};.${n} out count;`;
  return `[out:json][timeout:20];`
    + a(3000, 'way[natural=coastline]', 'c1') + a(9000, 'way[natural=coastline]', 'c2')
    + a(1500, 'way[waterway~"^(river|canal)$"]', 'r') + a(3000, 'nwr[natural=water][name]', 'l')
    + a(4000, 'way[natural=wood]', 'f') + a(20000, 'node[natural=peak][ele~"^[2-9][0-9]{3}"]', 'p');
}
async function envFetch(p) {
  for (const host of OVP) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 26000);
    try {
      const r = await fetch(host, { method: 'POST', body: 'data=' + encodeURIComponent(envQuery(p.lat, p.lon)), signal: ctl.signal });
      const j = JSON.parse(await r.text()), c = j.elements.map(e => +e.tags.total);
      if (c.length === 6 && c.every(Number.isFinite)) return { coastN: c[0], coastF: c[1], river: c[2], lake: c[3], wood: c[4], peaksHi: c[5] };
    } catch (_) { /* sıradaki sunucu */ } finally { clearTimeout(tm); }
  }
  return null;
}
function envFor(p) {
  const k = envKey(p); if (envMem.has(k)) return envMem.get(k);
  try { const v = JSON.parse(localStorage.getItem('gakmaps:env1:' + k) || 'null'); if (v && v.t > Date.now() - 90 * 864e5) { envMem.set(k, v.e); return v.e; } } catch (_) { /* önemsiz */ }
  if (!envBusy.has(k)) {
    envBusy.add(k);
    envFetch(p).then(e => {
      if (e) { envMem.set(k, e); try { localStorage.setItem('gakmaps:env1:' + k, JSON.stringify({ t: Date.now(), e })); } catch (_) { /* önemsiz */ } }
      envBusy.delete(k); if (e && cur && envKey(cur.place) === k) applyScene();
    });
  }
  return null;
}
/* Konumun gerçek çevresine göre sahne: veri yoksa su çizilmez */
function envScene(si, e) {
  if (si.big) { const w = sceneMod.waterOf(si.big.name); if (w !== undefined) return { s: si.s, big: si.big, water: w }; }
  let s = si.s; const big = si.big; if (!e) return { s, big, water: null };
  if (s === 'buyuksehir') return { s, big, water: e.coastF ? 'sea' : e.river ? 'river' : e.lake >= 5 ? 'lake' : null };
  const town = ['sehir', 'kent', 'kasaba', 'koy'].includes(s); let water = null;
  if (town) {
    water = e.coastN ? 'sea' : e.lake ? 'lake' : e.river ? 'river' : null;
    if (!water && e.peaksHi >= 6 && (s === 'koy' || s === 'kasaba')) s = 'dag';
  }
  return { s, big, water };
}
function applyScene() {
  if (!scene || !cur || tour?.on) return; const r = cur.rows[sel]; if (!r || r.none) return;
  const p = cur.place, reg = sceneMod.regionOf(p.lat, p.lon, p.name), off = cur.tz * 3600e3;
  const h = hourly(r).find(x => new Date(x.ms + off).getUTCHours() === selH);
  let kind = h ? hourKind(r, h) : r.kind;
  const hour = selH != null ? selH : 14, nm = bgPref.night || 'auto';
  const night = nm === 'night' ? true : nm === 'day' ? false : isNightAt(p.lat, p.lon, r.key, cur.tz, hour);
  const d = envScene(settleInfo(reg), envFor(p)), settle = d.s, big = d.big;
  scene.set({ kind, night, settle, big, water: d.water, name: p.name, lat: p.lat, lon: p.lon, cc: p.cc || '', region: reg, wind: h && Number.isFinite(h.w) ? h.w : r.wmax, gust: h && Number.isFinite(h.g) ? h.g : r.gmax, tempC: h ? h.t : (r.tmax + r.tmin) / 2, snowCm: r.snow, tz: cur.tz, type: p.type || '', key: p.key || '', hour, doy: Math.floor((r.key * 864e5 - Date.UTC(new Date(r.key * 864e5).getUTCFullYear(), 0, 0)) / 864e5), robot: bgPref.robot !== false });
}
window.GAK_AI_URL = 'https://gvfwxpxvufdvsfylimio.supabase.co/functions/v1/gak-ai';   // Kitos uç noktası (ana sayfadakiyle aynı)
function setRobot(on) {
  bgPref.robot = on; saveBg(); if (scene && scene.o) scene.o.robot = on;
  const cb = $('#bgRb'); if (cb) cb.checked = on;
  const b = $('#kRb'); if (b) b.textContent = on ? 'Robotu kapat' : 'Robotu aç';
}
function openKitos() {
  let p = $('#fcKitos');
  if (!p) {
    p = document.createElement('aside'); p.id = 'fcKitos'; p.setAttribute('aria-label', 'Kitos yapay zekâ');
    p.innerHTML = '<div class="kh"><b>Kitos 1.6</b><button type="button" id="kRb"></button><button type="button" id="kX" aria-label="Kapat">&times;</button></div><div class="kb"></div>';
    document.body.appendChild(p);
    $('#kX').addEventListener('click', () => p.classList.remove('on'));
    $('#kRb').addEventListener('click', () => setRobot(bgPref.robot === false));
  }
  const kb = p.querySelector('.kb');
  if (!kb.firstChild) { const f = document.createElement('iframe'); f.title = 'Kitos'; f.src = new URL('kitos.html', import.meta.url).href; kb.appendChild(f); }
  $('#kRb').textContent = bgPref.robot === false ? 'Robotu aç' : 'Robotu kapat';
  p.classList.add('on');
}
function setupRobot() {
  if (!$('#fcCanvas')) return;
  const free = t => t.id === 'fcCanvas' || t === document.body || t === document.documentElement || t.classList?.contains('fc-wrap') || t.classList?.contains('fc-shade');
  addEventListener('pointermove', ev => { const cv = $('#fcCanvas'); cv.style.cursor = scene && free(ev.target) && scene.robotHit(ev.clientX, ev.clientY) ? 'pointer' : ''; document.body.style.cursor = cv.style.cursor; });
  addEventListener('click', ev => { if (scene && free(ev.target) && scene.robotHit(ev.clientX, ev.clientY)) openKitos(); });
  const chip = document.createElement('button'); chip.type = 'button'; chip.id = 'fcKchip'; chip.textContent = 'Kitos'; chip.setAttribute('aria-label', 'Kitos yapay zekâyı aç'); chip.addEventListener('click', openKitos); document.body.appendChild(chip);
}
/* ---------------- gelecek sene ortalamaları ---------------- */
async function renderYear(x) {
  const [ny, past] = await Promise.all([nextYear(x.lat, x.lon), pastMonths(x.lat, x.lon).catch(() => null)]);
  const ts = ny.months.map(m => m.t).filter(Number.isFinite), lo = Math.min(...ts, 0), hi = Math.max(...ts), pm = Math.max(...ny.months.map(m => m.p), 1);
  const rows = ny.months.map((m, i) => {
    const dT = past && Number.isFinite(m.t) ? m.t - past[i].t : null, dP = past ? m.p - past[i].p : null;
    const w = Number.isFinite(m.t) ? clamp((m.t - lo) / Math.max(1, hi - lo), 0.04, 1) * 100 : 0;
    return `<tr><th scope="row">${TR_MON[i]}</th><td class="bt"><i style="width:${w.toFixed(0)}%"></i><b>${f1(m.t)}°</b></td><td>${f0(m.hi)}° / ${f0(m.lo)}°</td><td class="bp"><i style="width:${(m.p / pm * 100).toFixed(0)}%"></i><b>${f0(m.p)} mm</b></td><td class="dl">${dT == null ? '–' : (dT >= 0 ? '+' : '') + f1(dT) + '°'}<small>${dP == null ? '' : (dP >= 0 ? '+' : '') + f0(dP) + ' mm'}</small></td></tr>`;
  }).join('');
  const yearT = ny.months.reduce((a, m) => a + (Number.isFinite(m.t) ? m.t : 0), 0) / 12, yearP = ny.months.reduce((a, m) => a + m.p, 0);
  $('#fcRes').innerHTML = `<section class="fc-head"><div class="nm"><h2>${E(x.name)}</h2><p>${[E(x.sub || ''), ny.year + ' yılı'].filter(Boolean).join(' · ')}</p></div></section>
  <div class="fc-sum"><div><small>Yıllık ortalama sıcaklık</small><b>${f1(yearT)}°C</b></div><div><small>Yıllık toplam yağış</small><b>${f0(yearP)} mm</b></div></div>
  <div class="tw"><table class="fc-year"><thead><tr><th>Ay</th><th>Ortalama sıcaklık</th><th>Ort. en yüksek / en düşük</th><th>Yağış</th><th>Son 10 yıla göre</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="fc-note">Bunlar ${ny.year} yılının <b>hava tahmini değildir</b>. Aylık değerler, ${ny.span} arası gözlem ve yeniden analiz ortalamasına yıllık ısınma eğilimi (${ny.slope >= 0 ? '+' : ''}${(ny.slope * 10).toFixed(2)} °C / 10 yıl) eklenerek hesaplanan istatistiksel bir beklentidir; iklim modeli çıktısı değildir. Tek bir günün ya da ayın gerçek havası bu değerlerden belirgin biçimde ayrışır. Karşılaştırma sütunu, aynı konumun son 10 yıl ortalamasına farktır. Veri: NASA POWER (kamu malı).</p>`;
}

/* ---------------- açılış ---------------- */
async function init() {
  setupSearch();
  const q = new URLSearchParams(location.search), la = parseFloat(q.get('lat')), lo = parseFloat(q.get('lon'));
  let start = null;
  if (Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180) start = { name: (q.get('ad') || 'Seçili konum').slice(0, 60), sub: '', lat: la, lon: lo };
  else { try { const s = JSON.parse(localStorage.getItem('gakmaps:fc-last') || 'null'); if (s && Number.isFinite(s.lat) && Number.isFinite(s.lon)) start = s; } catch (_) { /* yok */ } }
  if (MODE !== 'sene') loadScene().then(ok => { setupRobot(); if (!ok) return; if (cur) render(); else if (start && place === start) scene?.erken?.(start); });
  if (start) { $('#fcQ').value = start.name; pick(start); }
}
init();
