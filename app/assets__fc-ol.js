/* GakMaps 7D "Olasılık" sekmesi: 30 güne kadar gün gün hava olasılığı, teknik analiz ve grafikler.
   Yöntem: her gün için 1.320 senaryo üretilir. Senaryonun günlük değişkenliği NASA POWER'ın (kamu malı) son 10 yıldaki aynı tarihlerinden (±5 gün, gün gün ardışık) gelir;
   ortası ECMWF / GFS / ICON tahminidir. Modelin payı gün ilerledikçe azalır (r), 16. günden sonra yalnız iklim kalır. Yüzde = o havanın çıktığı senaryoların oranı.
   Kar derinliği: ölçülen son derinlikten başlar, senaryodaki yeni kar eklenir, sıkışma ve derece-gün erimesi düşülür. Simgeler: Lucide (ISC). */
const IK = { derin: '<path d="m4.557 12.585 3.161 3.1a1 1 0 0 0 1.475-.082l1.835-2.248a1 1 0 0 1 1.49-.068l1.407 1.438a1 1 0 0 0 1.347.076l3.821-3.114" /> <path d="M9.895 2.553a1 1 0 0 0-1.777-.021l-.06.135-6 17A1 1 0 0 0 3.001 21h18a1 1 0 0 0 .941-1.336l-5-14a1 1 0 0 0-1.717-.296l-1.208 1.993a1 1 0 0 1-1.752-.067z" />', sic: '<path d="M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0" />', yag: '<path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" /> <path d="M16 14v6" /> <path d="M8 14v6" /> <path d="M12 16v6" />', kar: '<path d="m10 20-1.25-2.5L6 18" /> <path d="M10 4 8.75 6.5 6 6" /> <path d="m14 20 1.25-2.5L18 18" /> <path d="m14 4 1.25 2.5L18 6" /> <path d="m17 21-3-6h-4" /> <path d="m17 3-3 6 1.5 3" /> <path d="M2 12h6.5L10 9" /> <path d="m20 10-1.5 2 1.5 2" /> <path d="M22 12h-6.5L14 15" /> <path d="m4 10 1.5 2L4 14" /> <path d="m7 21 3-6-1.5-3" /> <path d="m7 3 3 6h4" />', dalga: '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4" />', soguk: '<path d="m10 20-1.25-2.5L6 18" /> <path d="M10 4 8.75 6.5 6 6" /> <path d="M10.585 15H10" /> <path d="M2 12h6.5L10 9" /> <path d="M20 14.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0z" /> <path d="m4 10 1.5 2L4 14" /> <path d="m7 21 3-6-1.5-3" /> <path d="m7 3 3 6h2" />', bulut: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9" />', up: '<path d="M16 7h6v6" /> <path d="m22 7-8.5 8.5-5-5L2 17" />' };
const E = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kis = (x, a, b) => Math.max(a, Math.min(b, x)), GUN = 864e5;
const D1 = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'], D2 = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const A1 = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'], A2 = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const eks = t => t.replace(/^-(0(,0)?)$/, '$1').replace('-', '−'), n1 = v => Number.isFinite(v) ? eks(v.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })) : '–', n0 = v => Number.isFinite(v) ? eks(Math.round(v).toLocaleString('tr-TR')) : '–';
const isr = v => Number.isFinite(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + n1(Math.abs(v)) : '–', yz = p => '%' + n1(p * 100);
const svg = (k, c = '') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${IK[k]}</svg>`;

/* ---------------- iklim ve son kar derinliği (NASA POWER) ---------------- */
const bellek = new Map(), ymd = t => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');
async function power(par, la, lo, a, b) {
  const ac = new AbortController(), z = setTimeout(() => ac.abort(), 25000);
  try { const r = await fetch(`https://power.larc.nasa.gov/api/temporal/daily/point?parameters=${par}&community=RE&longitude=${lo.toFixed(3)}&latitude=${la.toFixed(3)}&start=${a}&end=${b}&format=JSON`, { signal: ac.signal }); if (!r.ok) throw new Error('İklim verisi alınamadı (' + r.status + ')'); const j = await r.json(), o = j.properties.parameter; o._z = j.geometry?.coordinates?.[2]; return o; } finally { clearTimeout(z); }
}
/* Bir yerin ±ad derecelik ortalama yüksekliği (Terrain Tiles, z=7). Tahmin serisi 2 derecelik düğümler arasında ara değerle bulunur; yüksekliği de aynı düğümlerden, aynı ağırlıkla alınır (kotM). İklim hücresi yaklaşık 50 km'dir;
   iklim sıcaklığı ve karı bu yüksekliğe taşınır ki tahminle aynı zemini ölçsün. */
async function kot(la, lo, ad = .25) {
  const n = 128, px = (a, o) => [(o + 180) / 360 * n * 256, (1 - Math.asinh(Math.tan(a * Math.PI / 180)) / Math.PI) / 2 * n * 256], [x0, y0] = px(la + ad, lo - ad), [x1, y1] = px(la - ad, lo + ad), [xm, ym] = px(la, lo), ac = new AbortController(), z = setTimeout(() => ac.abort(), 8000); let t = 0, w = 0;
  try {
    const L = []; for (let ty = Math.floor(y0 / 256); ty <= Math.floor(y1 / 256); ty++) for (let tx = Math.floor(x0 / 256); tx <= Math.floor(x1 / 256); tx++) L.push([tx, ty]);
    await Promise.all(L.map(async ([tx, ty]) => { const b = await createImageBitmap(await (await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/7/${(tx % n + n) % n}/${ty}.png`, { signal: ac.signal })).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, 256, 256).data;
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const X = tx * 256 + x + .5, Y = ty * 256 + y + .5, q = Math.max(0, 1 - Math.abs(X - xm) / ((x1 - x0) / 2)) * Math.max(0, 1 - Math.abs(Y - ym) / ((y1 - y0) / 2)); if (!q) continue; const k = (y * 256 + x) * 4; t += q * Math.max(0, d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768); w += q; } }));
    return w ? t / w : NaN;
  } finally { clearTimeout(z); }
}
async function kotM(la, lo) { const a0 = Math.min(88, Math.floor(la / 2) * 2), o0 = Math.floor(lo / 2) * 2, f = (la - a0) / 2, g = (lo - o0) / 2, W = [[a0, o0, (1 - f) * (1 - g)], [a0, o0 + 2, (1 - f) * g], [a0 + 2, o0, f * (1 - g)], [a0 + 2, o0 + 2, f * g]].filter(q => q[2] > .01), Z = await Promise.all(W.map(q => kot(kis(q[0], -84, 84), q[1] > 179 ? q[1] - 360 : q[1]))); return W.reduce((t, q, i) => t + q[2] * Z[i], 0) / W.reduce((t, q) => t + q[2], 0); }
const erit = (D, kar, x, T, yag) => Math.max(0, D * .97 + kar * .85 - .7 * Math.max(0, x) - (T > 1 ? .25 * yag : 0));
function iklim(la, lo) {
  const k = la.toFixed(2) + ',' + lo.toFixed(2); if (bellek.has(k)) return bellek.get(k);
  const y1 = new Date().getUTCFullYear() - 1, y0 = y1 - 10, P = 'T2M_MAX,T2M_MIN,PRECTOTCORR,PRECSNOLAND,SNODP,CLOUD_AMT', is = (async () => {
    const [A, B, C, S, zp] = await Promise.all([power(P, la, lo, y0 + '0101', (y0 + 3) + '1231'), power(P, la, lo, (y0 + 4) + '0101', (y0 + 7) + '1231'), power(P, la, lo, (y0 + 8) + '0101', y1 + '1231'), power('SNODP', la, lo, ymd(Date.now() - 12 * GUN), ymd(Date.now())).catch(() => null), kotM(la, lo).catch(() => NaN)]);
    const G = new Map(), al = v => v == null || v <= -990 ? NaN : v, dT = Number.isFinite(zp) && Number.isFinite(A._z) ? kis((A._z - zp) * .0065, -15, 15) : 0; let Da = 0;
    for (const D of [A, B, C]) for (const t in D.T2M_MAX) { const g = Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8)) / GUN, x = al(D.T2M_MAX[t]), n = al(D.T2M_MIN[t]); if (!Number.isFinite(x) || !Number.isFinite(n)) continue; const p = Math.max(0, al(D.PRECTOTCORR[t]) || 0), k0 = Math.min(p, Math.max(0, al(D.PRECSNOLAND?.[t]) || 0)), T = (x + n) / 2, X = x + dT, N = n + dT, k1 = Math.abs(dT) < .8 ? k0 : p * (T + dT > 3.5 ? 0 : lojik((1.1 - T - dT) / .8)), or = q => 1 + kis(-q, 0, 6) / 12;
      Da = erit(Da, k1 * or(T + dT), X, T + dT, p - k1); G.set(g, { x: X, n: N, p, k: k1, d: Math.max(0, al(D.SNODP?.[t]) || 0), da: Da, b: al(D.CLOUD_AMT?.[t]) }); }
    let d0 = NaN; if (S?.SNODP) for (const t of Object.keys(S.SNODP).sort()) { const v = al(S.SNODP[t]); if (Number.isFinite(v)) d0 = v; }
    return { G, y0: y0 + 1, y1, d0, dT, zp, zc: A._z };
  })();
  bellek.set(k, is); is.catch(() => bellek.delete(k)); return is;
}

/* ---------------- senaryolar ---------------- */
function zar(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const lojik = x => 1 / (1 + Math.exp(-x)), ort = a => { let s = 0, n = 0; for (const v of a) if (Number.isFinite(v)) { s += v; n++; } return n ? s / n : NaN; };
const yuzde = (a, q) => { const s = Float64Array.from(a.filter(Number.isFinite)).sort(); if (!s.length) return NaN; const i = q * (s.length - 1), f = Math.floor(i); return s[f] + (s[Math.min(s.length - 1, f + 1)] - s[f]) * (i - f); };
export const TUR = [['kar', 'Kar'], ['karlakarisik', 'Karla karışık'], ['saganak', 'Kuvvetli yağış'], ['yagmur', 'Yağmur'], ['kara', 'Kapalı'], ['cokbulutlu', 'Çok bulutlu'], ['parcali', 'Parçalı bulutlu'], ['gunesli', 'Açık']];
export function hesapla(c, IK0, N = 30) {
  const bugun = Math.floor((Date.now() + c.tz * 36e5) / GUN), W = { ecmwf: .5, gfs: .3, icon: .2 }, M = c.models, R = [], uye = [], rnd = zar(Math.round(c.place.lat * 1000) * 7919 + Math.round(c.place.lon * 1000) * 104729 + bugun), nor = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * rnd()); };
  const y = new Date(bugun * GUN).getUTCFullYear(), yr = []; for (let q = IK0.y0; q <= IK0.y1; q++) yr.push(q); const taban = q => { const d = new Date(bugun * GUN); return Date.UTC(q, d.getUTCMonth(), Math.min(d.getUTCDate(), d.getUTCMonth() === 1 ? 28 : 31)) / GUN; }, bas = yr.map(taban);
  const gec = (q, s, i) => IK0.G.get(bas[q] + i + s - (bas[q] + 45 + s > Date.UTC(IK0.y1, 11, 31) / GUN && !IK0.G.has(bas[q] + i + s) ? Math.round(365.25) * 1 : 0));
  /* gün gün iklim özeti */
  const Kl = [];
  for (let i = -1; i <= N; i++) { const H = [], T3 = []; for (let q = 0; q < yr.length; q++) for (let s = -5; s <= 5; s++) { const h = gec(q, s, i); if (!h) continue; H.push(h); const a = gec(q, s, i - 1), b = gec(q, s, i + 1); if (a && b) T3.push((h.x + h.n + a.x + a.n + b.x + b.n) / 6); }
    Kl[i + 1] = { x: ort(H.map(h => h.x)), n: ort(H.map(h => h.n)), p: ort(H.map(h => h.p)), k: ort(H.map(h => h.k)), d: ort(H.map(h => h.da)), or: ort(H.map(h => h.d)) > .3 ? kis(ort(H.map(h => h.da)) / ort(H.map(h => h.d)), 0, 1.5) : 1, b: ort(H.map(h => h.b)), sx: Math.sqrt(ort(H.map(h => (h.x - ort(H.map(z => z.x))) ** 2)) || 1), u: yuzde(T3, .9), a: yuzde(T3, .1) }; }
  const kl = i => Kl[i + 1], f = [];
  for (let i = -1; i <= N; i++) { const ms = M.map(m => ({ m: m.set, d: m.days.get(bugun + i) })).filter(z => z.d && Number.isFinite(z.d.tmax)); let sw = 0, X = 0, Y = 0, P = 0, g = 0, bs = 0, bw = 0; for (const z of ms) { const w = W[z.m] || .2; sw += w; X += w * z.d.tmax; Y += w * z.d.tmin; P += w * z.d.rain; g = Math.max(g, z.d.gmax || 0); if (z.d.cloud != null) { bs += w * z.d.cloud * 100; bw += w; } } f[i + 1] = i >= 0 && i < 16 && sw ? { ms, x: X / sw, n: Y / sw, p: P / sw, g, b: bw ? bs / bw : NaN } : null; }
  const guv = i => f[i + 1] ? Math.exp(-Math.pow(Math.max(0, i) / 11, 2)) : 0, gy = i => f[i + 1] ? Math.exp(-Math.pow(Math.max(0, i) / 8, 1.6)) : 0, gb = i => f[i + 1] ? Math.exp(-Math.pow(Math.max(0, i) / 6, 1.3)) : 0;
  for (let q = 0; q < yr.length; q++) for (let s = -5; s <= 5; s++) for (let t = 0; t < 12; t++) {
    const u = { x: [], n: [], p: [], k: [], d: [], b: [], tm: [], fr: [] }, tr = nor(), ag = rnd(); let D = Number.isFinite(IK0.d0) ? IK0.d0 * (kl(0).or ?? 1) : kl(0).d;
    for (let i = -1; i <= N; i++) {
      const h = gec(q, s, i) || { x: kl(i).x, n: kl(i).n, p: kl(i).p, k: kl(i).k, d: kl(i).d, b: kl(i).b }, F = f[i + 1], C = kl(i), r = guv(i), o = Math.sqrt(1 - r * r); let x, n, p, kk, b;
      const mm = F ? F.ms[Math.min(F.ms.length - 1, Math.floor(ag * F.ms.length))].d : null;
      if (F) { const e = r * (tr * .7 + nor() * .7), fx = .6 * F.x + .4 * mm.tmax, fn = .6 * F.n + .4 * mm.tmin; x = C.x + r * (fx - C.x) + o * (h.x - C.x) + e; n = C.n + r * (fn - C.n) + o * (h.n - C.n) + e * .9 + nor() * .4 * r; } else { x = h.x; n = h.n; }
      if (n > x) { const a = (n + x) / 2; n = a - .3; x = a + .3; }
      const T = (x + n) / 2, yag = lojik((1.1 - T) / .8);
      if (F && rnd() < gy(i)) { const pm = mm.rain; if (pm < .3) p = rnd() < .04 + .012 * i + pm * .25 ? -Math.log(1 - rnd() * .98) * 1.1 : 0; else p = rnd() < .55 * Math.exp(-pm / 1.6) ? 0 : pm * Math.exp(nor() * (.35 + .045 * i) - .06); const fm = pm > .3 ? kis(mm.snow / pm, 0, 1) : NaN; kk = kis(Number.isFinite(fm) ? .55 * fm + .45 * yag : yag, 0, 1); } else { p = h.p; kk = F ? yag : h.p > .1 ? kis(h.k / h.p, 0, 1) : yag; }
      if (T > 3.5) kk = 0; const kar = p * kk * (1 + kis(-T, 0, 6) / 12);      // cm (10:1, soğukta 15:1'e kadar)
      const rb = gb(i); b = F && Number.isFinite(F.b) ? C.b + rb * (F.b - C.b) + Math.sqrt(1 - rb * rb) * ((Number.isFinite(h.b) ? h.b : C.b) - C.b) + nor() * 6 : Number.isFinite(h.b) ? h.b : C.b; if (p >= 1) b = Math.max(b, 62); b = kis(b, 0, 100);
      if (i >= 0) { D = erit(D, kar, x, T, p * (1 - kk)); u.x.push(x); u.n.push(n); u.p.push(p); u.k.push(kar); u.d.push(D); u.b.push(b); u.fr.push(kk); } u.tm.push(T);
    } uye.push(u);
  }
  for (let i = 0; i < N; i++) {
    const g = (k) => uye.map(z => z[k][i]), X = g('x'), Y = g('n'), P = g('p'), K = g('k'), D = g('d'), B = g('b'), C = kl(i), say = fn => { let n = 0; for (const z of uye) if (fn(z)) n++; return n / uye.length; }, t3 = z => (z.tm[i] + z.tm[i + 1] + z.tm[i + 2]) / 3, o = {};
    for (const z of uye) { const p = z.p[i], fr = z.fr[i], b = z.b[i], k = p >= .5 ? fr >= .7 ? 'kar' : fr >= .25 ? 'karlakarisik' : p >= 12 ? 'saganak' : 'yagmur' : b < 20 ? 'gunesli' : b < 50 ? 'parcali' : b < 80 ? 'cokbulutlu' : 'kara'; o[k] = (o[k] || 0) + 1 / uye.length; }
    const q3 = a => [yuzde(a, .1), yuzde(a, .5), yuzde(a, .9)], dt = new Date((bugun + i) * GUN), F = f[i + 1];
    R.push({ i, gun: dt.getUTCDate(), ay: dt.getUTCMonth(), hf: dt.getUTCDay(), model: !!F, o, top: Object.entries(o).sort((a, b) => b[1] - a[1])[0], x: q3(X), n: q3(Y), p: [yuzde(P, .1), ort(P), yuzde(P, .9)], k: [yuzde(K, .1), ort(K), yuzde(K, .9)], d: [yuzde(D, .1), ort(D), yuzde(D, .9)], b: [yuzde(B, .1), ort(B), yuzde(B, .9)], sicak: say(z => t3(z) >= C.u), soguk: say(z => t3(z) <= C.a), y1: say(z => z.p[i] >= 1), y10: say(z => z.p[i] >= 10), k1: say(z => z.k[i] >= 1), k5: say(z => z.k[i] >= 5), don: say(z => z.n[i] < 0), C, g: F ? F.g : NaN, guven: guv(i), uyum: F ? F.ms.map(z => [z.m, z.d.tmax, z.d.rain]) : [] });
  }
  return { R, uye: uye.length, d0: IK0.d0, dT: IK0.dT, zp: IK0.zp, zc: IK0.zc, yil: [IK0.y0, IK0.y1] };
}

/* ---------------- çizim ---------------- */
const CSS = `.ol{--sf:#0e1523;--ln:rgba(255,255,255,.09);--ik:#f3f6fb;--ik2:#aeb9cb;--ik3:#7f8ca2;font-variant-numeric:tabular-nums;color:var(--ik)}
.ol *{box-sizing:border-box;scrollbar-color:#3a4a68 transparent}.ol h3{margin:0;font-size:15px;font-weight:650}
.ol .kt{background:var(--sf);border:1px solid var(--ln);border-radius:18px;padding:16px 18px}
.ol-ust{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:2px 0 12px}.ol-ar{display:flex;background:var(--sf);border:1px solid var(--ln);border-radius:999px;padding:3px}.ol-ar button{padding:7px 16px;border-radius:999px;font-size:13px;font-weight:650;color:var(--ik2)}.ol-ar button.on{background:#f3f6fb;color:#0e1523}
.ol-gn{display:flex;gap:6px;overflow-x:auto;scrollbar-width:thin;padding:2px 2px 10px;margin-bottom:6px}.ol-gn button{flex:1 0 62px;display:flex;flex-direction:column;align-items:center;gap:2px;padding:9px 4px 8px;border-radius:14px;background:var(--sf);border:1px solid var(--ln);font-size:12px;color:var(--ik2)}.ol-gn b{font-size:14px;color:var(--ik)}.ol-gn button.on{border-color:#f3f6fb;background:#1a2438}
.ol-2{display:grid;grid-template-columns:1.05fr 1fr;gap:12px;margin-bottom:12px}
.ol-bs{display:flex;align-items:center;gap:14px;margin:10px 0 14px}.ol-bs .bz{font-size:46px;font-weight:600;letter-spacing:-.02em;line-height:1}.ol-bs small{display:block;font-size:14px;color:var(--ik2);margin-top:5px}
.ol-br{display:grid;grid-template-columns:118px 1fr 56px;align-items:center;gap:10px;font-size:13.5px;padding:4px 0}.ol-br i{display:block;height:9px;border-radius:0 4px 4px 0;background:#3987e5;transition:width .35s}.ol-br b{text-align:right;font-weight:650}.ol-br.az{color:var(--ik3)}
.ol-tk{display:grid;grid-template-columns:1fr auto;font-size:13.5px;margin-top:8px}.ol-tk>*{padding:7px 0;border-bottom:1px solid var(--ln)}.ol-tk>:nth-last-child(-n+2){border:0}.ol-tk span{color:var(--ik2)}.ol-tk b{text-align:right;font-weight:650}.ol-tk em{font-style:normal;color:var(--ik3);font-weight:500}
.ol-oz{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:12px}.ol-oz .kt{padding:13px 15px}.ol-oz span{display:block;font-size:12.5px;color:var(--ik2)}.ol-oz b{display:block;font-size:23px;font-weight:600;margin-top:3px;white-space:nowrap}.ol-oz small{font-size:12px;color:var(--ik3)}
.ol-sg{overflow-x:auto;scrollbar-width:thin;margin-top:10px}.ol-sg table{border-collapse:collapse;width:100%}.ol-sg th{position:sticky;left:0;z-index:1;background:var(--sf);text-align:left;font-size:13px;font-weight:600;padding:0 12px 0 0;white-space:nowrap}.ol-sg td{padding:0;text-align:center;height:48px;min-width:26px;border-top:1px solid var(--ln);cursor:pointer}.ol-sg tr:last-child td{height:30px;font-size:11.5px;color:var(--ik3);line-height:1.15}.ol-sg tr:last-child td b{color:var(--ik2);font-weight:600}.ol-sg td.on{background:rgba(255,255,255,.07)}.ol-sg svg{display:block;margin:auto;transition:width .35s,height .35s}.ol-sg em{display:block;font-style:normal;font-size:10.5px;color:var(--ik2)}
.ol svg.ln{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ol-gr{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}.ol-gr .kt{padding:16px 16px 8px;min-width:0}.ol-gb{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;height:62px}.ol-gb p{margin:3px 0 0;font-size:25px;font-weight:600;line-height:1.1;white-space:nowrap}.ol-gb p small{font-size:12.5px;font-weight:500;color:var(--ik2)}.ol-gb .bi{width:46px;height:46px;display:grid;place-items:center;flex:none}.ol-gb .bi svg{transition:width .25s,height .25s}
.ol-lj{display:flex;gap:14px;font-size:12px;color:var(--ik2);height:18px}.ol-lj i{display:inline-block;width:14px;height:0;border-top:2px solid;margin-right:6px;vertical-align:3px}.ol-lj i.nk{border-top-style:dashed}
.ol-cz{display:block;width:100%;height:210px;touch-action:pan-y;cursor:crosshair}.ol-cz text{fill:var(--ik3);font-size:11px;font-family:inherit}.ol-cz text.et{fill:var(--ik);font-weight:650;font-size:12px}
@media(prefers-reduced-motion:no-preference){.ol-cz .ciz{stroke-dasharray:1;stroke-dashoffset:1;animation:olc 1.1s cubic-bezier(.4,0,.2,1) forwards}.ol-cz .bnt{opacity:0;animation:olb .5s .6s forwards}.ol-cz .cbk{transform:scaleY(0);transform-box:fill-box;transform-origin:bottom;animation:olk .6s cubic-bezier(.2,.8,.2,1) forwards}}@keyframes olc{to{stroke-dashoffset:0}}@keyframes olb{to{opacity:1}}@keyframes olk{to{transform:none}}
.ol details{font-size:13px;color:var(--ik2)}.ol summary{cursor:pointer;font-weight:600;color:var(--ik)}.ol details p{margin:8px 0 0;max-width:80ch}.ol .tb{overflow-x:auto;margin-top:8px}.ol .tb table{border-collapse:collapse;width:100%;white-space:nowrap;font-size:12.5px}.ol .tb td,.ol .tb th{padding:5px 9px;text-align:right;border-bottom:1px solid var(--ln)}.ol .tb td:first-child,.ol .tb th:first-child{text-align:left}
body.olsek .fc-wrap{max-width:1180px}body.olsek .fc-shade{background:rgba(5,10,20,.72)}.fc-skm{display:flex;gap:4px;margin:0 0 14px;border-bottom:1px solid rgba(255,255,255,.2)}.fc-skm button{padding:10px 16px;font-size:15px;font-weight:650;color:#c2cde0;border-bottom:3px solid transparent;margin-bottom:-1px}.fc-skm button.on{color:#fff;border-color:#fff}
@media(max-width:900px){.ol-oz{grid-template-columns:repeat(2,1fr)}.ol-oz .kt:last-child{grid-column:1/-1}}@media(max-width:760px){.ol-2,.ol-gr{grid-template-columns:1fr}.ol .kt{padding:14px}.ol-br{grid-template-columns:104px 1fr 52px}.ol-cz{height:190px}}`;
export function stil() { if (document.getElementById('olCss')) return; const s = document.createElement('style'); s.id = 'olCss'; s.textContent = CSS; document.head.appendChild(s); }
const KIR = '#e66767', MAV = '#3987e5', NORM = '#8d99ad';
const GR = [
  { k: 'derin', ad: 'Kar Derinliği', b: 'cm', ik: 'derin', s: [{ r: '#6fb1f5', q: r => r.d }], nr: r => r.C.d, sifir: 1, en: 5, ol: v => v },
  { k: 'sic', ad: 'Sıcaklık', b: '°C', ik: 'sic', s: [{ ad: 'En yüksek', r: KIR, q: r => r.x }, { ad: 'En düşük', r: MAV, q: r => r.n }], en: 4 },
  { k: 'yag', ad: 'Yağış / Ort', b: 'mm', ik: 'yag', cubuk: 1, s: [{ ad: 'Beklenen', r: '#2f9fd0', q: r => r.p }], nr: r => r.C.p, nad: '10 yıl ortalaması', sifir: 1, en: 4 },
  { k: 'kar', ad: 'Yeni Kar', b: 'cm', ik: 'kar', s: [{ r: '#a79df2', q: r => r.k }], sifir: 1, en: 2 },
  { k: 'dalga', ad: 'Soğuk / Sıcak Dalga İhtimali', b: '%', ik: 'dalga', s: [{ ad: 'Sıcak dalga', r: KIR, q: r => [NaN, r.sicak * 100, NaN] }, { ad: 'Soğuk dalga', r: MAV, q: r => [NaN, r.soguk * 100, NaN] }], sifir: 1, en: 40, ust: 100 },
  { k: 'bulut', ad: 'Bulutluluk Oranı', b: '%', ik: 'bulut', s: [{ r: '#b7c2d3', q: r => r.b }], nr: r => r.C.b, sifir: 1, en: 100, ust: 100 }
];
function duz(P) {                                                         // monoton kübik (taşma yapmaz)
  const n = P.length; if (n < 2) return n ? `M${P[0]}` : ''; const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]);
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  let s = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`; for (let i = 0; i < n - 1; i++) { const h = (P[i + 1][0] - P[i][0]) / 3; s += `C${(P[i][0] + h).toFixed(1)},${(P[i][1] + m[i] * h).toFixed(1)} ${(P[i + 1][0] - h).toFixed(1)},${(P[i + 1][1] - m[i + 1] * h).toFixed(1)} ${P[i + 1][0].toFixed(1)},${P[i + 1][1].toFixed(1)}`; } return s;
}
function adim(a) { const e = Math.pow(10, Math.floor(Math.log10(a))), f = a / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; }
function ciz(el, g, R) {
  const W = Math.max(260, el.clientWidth), H = el.clientHeight || 210, L = 36, Rr = 14, T = 22, B = 24, V = []; for (const s of g.s) for (const r of R) for (const v of s.q(r)) if (Number.isFinite(v)) V.push(v); if (g.nr) for (const r of R) if (Number.isFinite(g.nr(r))) V.push(g.nr(r));
  let a = g.sifir ? 0 : Math.min(...V), b = Math.max(...V); if (g.sifir) b = Math.max(b, g.en); if (b - a < g.en) { const o = (a + b) / 2; if (!g.sifir) a = o - g.en / 2; b = a + g.en; } const st = adim((b - a) / 4); a = Math.floor(a / st) * st; b = g.ust && b > g.ust * .75 ? g.ust : Math.ceil(b / st) * st;
  const bw = (W - L - Rr) / R.length, X = i => L + bw * (i + .5), Y = v => T + (H - T - B) * (1 - (kis(v, a, b) - a) / (b - a)); let s = '';
  for (let v = a; v <= b + 1e-9; v += st) s += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="rgba(255,255,255,${Math.abs(v) < 1e-9 ? .22 : .08})"/><text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end">${eks((Math.round(v * 10) / 10).toLocaleString('tr-TR'))}</text>`;
  const im = R.findIndex(r => !r.model); if (im > 0) s += `<rect x="${(X(im) - bw / 2).toFixed(1)}" y="${T}" width="${(W - Rr - X(im) + bw / 2).toFixed(1)}" height="${H - T - B}" fill="rgba(255,255,255,.035)"/><text x="${W - Rr - 2}" y="${T - 9}" text-anchor="end">iklim verisi</text>`;
  const kac = Math.ceil(R.length * 50 / (W - L - Rr)); R.forEach((r, i) => { if (i % kac === 0) s += `<text x="${X(i).toFixed(1)}" y="${H - 7}" text-anchor="middle">${r.gun} ${A1[r.ay]}</text>`; });
  for (const q of g.s) { const v = R.map(r => q.q(r));
    if (g.cubuk) v.forEach((z, i) => { const w = Math.min(24, Math.max(3, bw - 2)), y = Y(z[1]), h = Y(0) - y; if (h > .4) s += `<path class="cbk" style="animation-delay:${i * 18}ms" fill="${q.r}" d="M${(X(i) - w / 2).toFixed(1)},${Y(0).toFixed(1)}v${(-Math.max(0, h - Math.min(4, h, w / 2))).toFixed(1)}q0,${-Math.min(4, h, w / 2)} ${Math.min(4, h, w / 2)},${-Math.min(4, h, w / 2)}h${(w - 2 * Math.min(4, h, w / 2)).toFixed(1)}q${Math.min(4, h, w / 2)},0 ${Math.min(4, h, w / 2)},${Math.min(4, h, w / 2)}v${Math.max(0, h - Math.min(4, h, w / 2)).toFixed(1)}z"/>`; });
    else { if (Number.isFinite(v[0][0])) s += `<path class="bnt" fill="${q.r}" fill-opacity=".16" d="${duz(v.map((z, i) => [X(i), Y(z[2])]))}L${duz(v.map((z, i) => [X(i), Y(z[0])]).reverse().map(p => p)).slice(1)}Z"/>`; s += `<path class="ciz" pathLength="1" fill="none" stroke="${q.r}" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" d="${duz(v.map((z, i) => [X(i), Y(z[1])]))}"/>`; }
    let u = 0; v.forEach((z, i) => { if (z[1] > v[u][1]) u = i; }); if (v[u][1] > (g.sifir ? st * .15 : -1e9) && (q === g.s[0] || g.k === 'dalga')) { const t = n1(v[u][1]) + (g.b === '°C' ? '°' : g.b === '%' ? '%' : ''), tt = g.b === '%' ? '%' + n1(v[u][1]) : t, xx = kis(X(u), L + 18, W - Rr - 18); s += `<text class="et bnt" x="${xx.toFixed(1)}" y="${Math.max(12, Y(v[u][1]) - 9).toFixed(1)}" text-anchor="middle">${tt}</text>`; }
  }
  if (g.nr) s += `<path class="bnt" fill="none" stroke="${NORM}" stroke-width="1.75" stroke-dasharray="5 5" d="${duz(R.map((r, i) => [X(i), Y(g.nr(r))]))}"/>`;
  s += `<g class="im"></g>`; el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.innerHTML = s;
  el._im = i => { const r = R[i]; el.querySelector('.im').innerHTML = `<line x1="${X(i)}" x2="${X(i)}" y1="${T}" y2="${H - B}" stroke="#f3f6fb" stroke-opacity=".55"/>` + g.s.map(q => { const v = q.q(r)[1]; return g.cubuk ? '' : `<circle cx="${X(i)}" cy="${Y(v)}" r="5" fill="${q.r}" stroke="#0e1523" stroke-width="2"/>`; }).join(''); };
  el._no = e => { const q = el.getBoundingClientRect(); return kis(Math.floor(((e.clientX - q.left) * W / q.width - L) / bw), 0, R.length - 1); };
}
let ara = 30, sec = 0, gz = null;
export async function goster(kok, c, y) {
  stil(); kok.innerHTML = `<div class="fc-load"><span class="spin"></span>Olasılıklar hesaplanıyor…</div>`; let S;
  try { const K = await iklim(c.place.lat, c.place.lon); if (!kok.isConnected) return; await new Promise(r => setTimeout(r, 20)); S = hesapla(c, K); } catch (e) { console.warn(e); if (kok.isConnected) kok.innerHTML = `<div class="fc-err"><b>Olasılık hesaplanamadı</b><span>İklim verisine ulaşılamadı. Biraz sonra yeniden dene.</span></div>`; return; }
  if (!kok.isConnected) return; window.__ol = S; sec = 0; const TR = Object.fromEntries(TUR);
  const gunAd = r => r.i === 0 ? 'Bugün' : r.i === 1 ? 'Yarın' : D2[r.hf];
  const boy = (g, r, R) => { const v = r => g.k === 'dalga' ? Math.max(r.sicak, r.soguk) * 100 : g.s[0].q(r)[1]; if (g.b === '%') return kis(v(r) / 100, 0, 1); const A = R.map(v), mx = Math.max(...A), mn = Math.min(...A); return g.k === 'sic' ? kis((v(r) - mn) / Math.max(4, mx - mn), 0, 1) : kis(v(r) / Math.max(g.en, mx), 0, 1); };
  const renk = (g, r) => g.k === 'dalga' ? (r.sicak >= r.soguk ? KIR : MAV) : g.s[0].r, simge = (g, r) => g.k === 'dalga' && r.soguk > r.sicak ? 'soguk' : g.ik;
  const yaz = () => {
    const R = S.R.slice(0, ara), top = R.reduce((a, r) => a + r.p[1], 0), ntop = R.reduce((a, r) => a + r.C.p, 0), kr = R.reduce((a, r) => a + r.k[1], 0), xs = R.map(r => (r.x[1] + r.n[1]) / 2), mx = (R.length - 1) / 2, my = ort(xs), eg = xs.reduce((a, v, i) => a + (i - mx) * (v - my), 0) / xs.reduce((a, v, i) => a + (i - mx) ** 2, 0), sp = ort(R.map(r => (r.x[1] + r.n[1] - r.C.x - r.C.n) / 2)), sg = R.reduce((a, r) => r.x[1] > a.x[1] ? r : a), sk = R.reduce((a, r) => r.n[1] < a.n[1] ? r : a), dm = R.reduce((a, r) => r.d[1] > a.d[1] ? r : a), gs = r => r.gun + ' ' + A1[r.ay]; sec = Math.min(sec, R.length - 1);
    const mt = Math.max(24, Math.min(40, (kok.clientWidth - 260) / R.length - 3));
    kok.innerHTML = `<div class="ol"><div class="ol-ust"><h3>${R.length} günlük olasılık analizi</h3><div class="ol-ar" role="group" aria-label="Gün sayısı">${[7, 15, 30].map(n => `<button type="button" data-ar="${n}" class="${n === ara ? 'on' : ''}">${n} gün</button>`).join('')}</div></div>
      <div class="ol-gn">${R.map((r, i) => `<button type="button" data-g="${i}" aria-label="${r.gun} ${A2[r.ay]}">${r.i ? D1[r.hf] : 'Bugün'}<b>${r.gun}</b>${y.icon(r.top[0], 34)}<span>${yz(r.top[1])}</span></button>`).join('')}</div>
      <div class="ol-2"><section class="kt" id="olP"></section><section class="kt" id="olT"></section></div>
      <div class="ol-oz"><div class="kt"><span>Sıcaklık eğilimi</span><b>${isr(eg)}° <small>/gün</small></b><small>normale göre ${isr(sp)}°</small></div><div class="kt"><span>En sıcak gün</span><b>${n1(sg.x[1])}°</b><small>${gs(sg)}</small></div><div class="kt"><span>En soğuk gece</span><b>${n1(sk.n[1])}°</b><small>${gs(sk)}</small></div><div class="kt"><span>Toplam yağış</span><b>${n1(top)} <small>mm</small></b><small>ortalama ${n1(ntop)} mm</small></div><div class="kt"><span>Toplam yeni kar</span><b>${n1(kr)} <small>cm</small></b><small>en derin ${n1(dm.d[1])} cm, ${gs(dm)}</small></div></div>
      <section class="kt"><h3>Simge grafiği</h3><div class="ol-sg"><table>${GR.map(g => `<tr><th scope="row">${g.ad.replace(' İhtimali', '').replace(' Oranı', '')}</th>${R.map((r, i) => { const o = boy(g, r, R), z = Math.round(9 + (mt - 9) * o), v = g.k === 'dalga' ? Math.max(r.sicak, r.soguk) * 100 : g.s[0].q(r)[1]; return `<td data-g="${i}" title="${g.ad}, ${gs(r)}: ${g.b === '%' ? '%' + n1(v) : n1(v) + ' ' + g.b}"><svg class="ln" viewBox="0 0 24 24" width="${z}" height="${z}" style="color:${renk(g, r)};opacity:${(.3 + .7 * Math.min(1, o * 1.6)).toFixed(2)}">${IK[simge(g, r)]}</svg>${ara <= 15 ? `<em>${g.b === '%' || g.k === 'sic' ? n0(v) : n1(v)}</em>` : ''}</td>`; }).join('')}</tr>`).join('')}<tr><th></th>${R.map((r, i) => `<td data-g="${i}"><b>${r.gun}</b><br>${D1[r.hf]}</td>`).join('')}</tr></table></div></section>
      <div class="ol-gr">${GR.map((g, j) => `<section class="kt"><div class="ol-gb"><div><h3>${g.ad}</h3><p id="olv${j}"></p></div><div class="bi" id="oli${j}"></div></div><div class="ol-lj">${g.s.length > 1 || g.cubuk ? g.s.map(q => `<span><i style="border-color:${q.r}"></i>${q.ad}</span>`).join('') : ''}${g.nr ? `<span><i class="nk" style="border-color:${NORM}"></i>10 yıl ortalaması</span>` : ''}</div><svg class="ol-cz" data-c="${j}" role="img" aria-label="${g.ad} grafiği"></svg></section>`).join('')}</div>
      <details class="kt"><summary>Tablo</summary><div class="tb"><table><tr><th>Gün</th><th>Beklenen hava</th><th>İhtimal</th><th>En yüksek</th><th>En düşük</th><th>Yağış mm</th><th>Yeni kar cm</th><th>Kar derinliği cm</th><th>Bulut</th><th>Sıcak dalga</th><th>Soğuk dalga</th></tr>${R.map(r => `<tr><td>${gs(r)} ${D1[r.hf]}</td><td>${TR[r.top[0]]}</td><td>${yz(r.top[1])}</td><td>${n1(r.x[1])}°</td><td>${n1(r.n[1])}°</td><td>${n1(r.p[1])}</td><td>${n1(r.k[1])}</td><td>${n1(r.d[1])}</td><td>%${n0(r.b[1])}</td><td>${yz(r.sicak)}</td><td>${yz(r.soguk)}</td></tr>`).join('')}</table></div></details>
      <details class="kt" style="margin-top:12px"><summary>Nasıl hesaplanıyor?</summary><p>Her gün için ${S.uye.toLocaleString('tr-TR')} senaryo hesaplanır. Senaryolar ECMWF, GFS ve ICON tahminleriyle ${S.yil[0]}-${S.yil[1]} arasında aynı tarihlerde ölçülen havayı (NASA POWER) birleştirir. Yüzde, o havanın çıktığı senaryoların payıdır. Modelin ağırlığı gün ilerledikçe azalır; 15. günden sonrası model tahmini değil, geçmiş yılların istatistiğidir. İklim verisi, tahmin modelinin o yerdeki yüksekliğine göre düzeltilir. Renkli bant senaryoların yüzde 80'ini kapsar. Sıcak ve soğuk dalga, üç günlük ortalamanın o tarihin en sıcak ya da en soğuk yüzde 10'una girmesidir.</p></details></div>`;
    kok.querySelectorAll('[data-ar]').forEach(b => b.onclick = () => { ara = +b.dataset.ar; yaz(); });
    kok.querySelectorAll('.ol-gn [data-g],.ol-sg [data-g]').forEach(b => b.onclick = () => gun(+b.dataset.g, 1));
    const cz = () => { kok.querySelectorAll('.ol-cz').forEach(e => ciz(e, GR[+e.dataset.c], R)); gun(sec); };
    const gun = (i, kay) => {
      sec = i; const r = R[i], s = TUR.map(t => [t[0], t[1], r.o[t[0]] || 0]).sort((a, b) => b[2] - a[2]), q = a => `<em>${n1(a[0])} / ${n1(a[2])}</em>`;
      kok.querySelectorAll('.ol-gn button').forEach((b, j) => { b.classList.toggle('on', j === i); if (kay && j === i) b.parentNode.scrollTo({ left: b.offsetLeft - b.parentNode.offsetLeft - b.parentNode.clientWidth / 2 + 31, behavior: 'smooth' }); });
      kok.querySelectorAll('.ol-sg td').forEach(b => b.classList.toggle('on', +b.dataset.g === i));
      kok.querySelector('#olP').innerHTML = `<h3>${gunAd(r)}, ${r.gun} ${A2[r.ay]}</h3><div class="ol-bs">${y.icon(r.top[0], 76)}<div><div class="bz">${yz(r.top[1])}</div><small>${TR[r.top[0]]} ihtimali</small></div></div>${s.map(z => `<div class="ol-br${z[2] < .005 ? ' az' : ''}"><span>${z[1]}</span><i style="width:${(z[2] * 100).toFixed(1)}%"></i><b>${yz(z[2])}</b></div>`).join('')}`;
      const sat = [['En yüksek sıcaklık', `${n1(r.x[1])}° ${q(r.x)}`], ['En düşük sıcaklık', `${n1(r.n[1])}° ${q(r.n)}`], ['Normalden sapma', `${isr(r.x[1] - r.C.x)}° <em>${isr((r.x[1] - r.C.x) / r.C.sx)} σ</em>`], ['Yağış ihtimali, 1 mm üstü', yz(r.y1)], ['Kuvvetli yağış, 10 mm üstü', yz(r.y10)], ['Yeni kar, 1 cm üstü', yz(r.k1)], ['Yoğun kar, 5 cm üstü', yz(r.k5)], ['Don ihtimali', yz(r.don)], r.model ? ['En güçlü hamle', `${n0(r.g)} km/sa`] : null, r.uyum.length > 1 ? ['Modellerin sıcaklık farkı', `${n1(Math.max(...r.uyum.map(u => u[1])) - Math.min(...r.uyum.map(u => u[1])))}° <em>${r.uyum.length} model</em>`] : null, ['Modelin ağırlığı', '%' + n0(r.guven * 100)]].filter(Boolean);
      kok.querySelector('#olT').innerHTML = `<h3>Teknik analiz</h3><div class="ol-tk">${sat.map(z => `<span>${z[0]}</span><b>${z[1]}</b>`).join('')}</div>`;
      GR.forEach((g, j) => { const t = v => g.b === '%' ? '%' + n1(v) : g.b === '°C' ? n1(v) + '°' : n1(v) + ` <small>${g.b}</small>`, z = Math.round(12 + 34 * boy(g, r, R)); kok.querySelector('#olv' + j).innerHTML = g.k === 'sic' ? `${n1(r.x[1])}° <small>/ ${n1(r.n[1])}°</small>` : g.k === 'dalga' ? `<span style="color:${KIR}">${yz(r.sicak)}</span> <small>/</small> <span style="color:#6aa8f0">${yz(r.soguk)}</span>` : t(g.s[0].q(r)[1]) + (g.k === 'yag' ? ` <small>/ ort. ${n1(r.C.p)}</small>` : ''); kok.querySelector('#oli' + j).innerHTML = `<svg class="ln" viewBox="0 0 24 24" width="${z}" height="${z}" style="color:${renk(g, r)}">${IK[simge(g, r)]}</svg>`; });
      kok.querySelectorAll('.ol-cz').forEach(e => e._im && e._im(i));
    };
    kok.querySelectorAll('.ol-cz').forEach(e => { e.onpointermove = v => { const i = e._no(v); if (i !== sec) gun(i); }; e.onpointerdown = v => gun(e._no(v), 1); });
    cz(); gz?.disconnect(); let w0 = kok.clientWidth, tz = 0; gz = new ResizeObserver(() => { if (Math.abs(kok.clientWidth - w0) < 4) return; w0 = kok.clientWidth; clearTimeout(tz); tz = setTimeout(cz, 120); }); gz.observe(kok);
  };
  yaz();
}
