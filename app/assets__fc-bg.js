/* GakMaps vektörel animasyonlu hava arka planı (v23). Canvas 2D; üç boyut, video, fotoğraf ve harici kütüphane yok.
   Her sahne: gökyüzü + hava olayı + yerleşim türü (büyük şehirde bölgenin simge yapısı) + küçük robot. Tüm çizimler özgündür. */
import { clamp, lerp, hex, rgbOf, mix, css, shade, rng, hs, poly, rect, circ, ell, lg, rg, line, drawTree } from './fc-bg-lib.js';
import { BUILD, HZ, SETTLEMENTS, settlementOf, bigCityOf, LM_KEYS } from './fc-bg-places.js';
export { SETTLEMENTS, settlementOf, bigCityOf, LM_KEYS };
export { loadPop, waterOf } from './fc-bg-places.js';

const IN = (la, lo, a, b, c, d) => la >= a && la <= b && lo >= c && lo <= d;
export function regionOf(lat, lon, name = '') {
  const n = String(name).toLocaleLowerCase('tr');
  if (IN(lat, lon, 38.2, 38.7, 26.7, 27.5) || /i̇zmir|izmir/.test(n)) return 'izmir';
  if (IN(lat, lon, 40.7, 41.4, 28.4, 29.6) || /i̇stanbul|istanbul/.test(n)) return 'istanbul';
  if (IN(lat, lon, 39.6, 40.1, 32.4, 33.1) || /ankara/.test(n)) return 'ankara';
  if (IN(lat, lon, 35.8, 42.3, 25.6, 44.9)) {
    if (lat > 39.9 && lon < 30.4) return 'marmara';
    if (lat > 40.4 && lon >= 30.4 && lat < 42.2) return 'karadeniz';
    if (lon < 30 && lat <= 39.9) return 'ege';
    if (lat < 37.4 && lon >= 29 && lon < 37.5) return 'akdeniz';
    if (lon >= 38.5 && lat >= 37.9) return 'dogu';
    if (lon >= 37.5 && lat < 37.9) return 'guneydogu';
    return 'icanadolu';
  }
  if (Math.abs(lat) > 62) return 'polar';
  if (IN(lat, lon, 15, 32, -17, 60) || IN(lat, lon, -33, -17, 112, 140) || IN(lat, lon, 24, 37, -118, -103)) return 'desert';
  if (IN(lat, lon, 27, 40, 70, 100) || IN(lat, lon, 43, 48, 6, 14) || IN(lat, lon, -50, -10, -78, -66) || IN(lat, lon, 35, 52, -125, -105)) return 'mountain';
  if (IN(lat, lon, -12, 8, -78, -45) || IN(lat, lon, -6, 8, 8, 30) || IN(lat, lon, -9, 22, 90, 125)) return 'rainforest';
  if (IN(lat, lon, 43, 56, 40, 110) || IN(lat, lon, 36, 48, -105, -95)) return 'steppe';
  if (Math.abs(lat) < 28) return 'tropical';
  return 'temperate';
}
export const REGION_NAMES = { izmir: 'İzmir', istanbul: 'İstanbul', ankara: 'Ankara', marmara: 'Marmara kıyıları', karadeniz: 'Karadeniz', ege: 'Ege kıyıları', akdeniz: 'Akdeniz kıyıları', icanadolu: 'İç Anadolu', dogu: 'Doğu Anadolu', guneydogu: 'Güneydoğu Anadolu', polar: 'Kutup', desert: 'Çöl', mountain: 'Dağlık bölge', rainforest: 'Yağmur ormanı', steppe: 'Bozkır', tropical: 'Tropik', temperate: 'Ilıman bölge' };
const BIOME = { izmir: 'med', istanbul: 'green', ankara: 'dry', marmara: 'green', karadeniz: 'green', ege: 'med', akdeniz: 'med', icanadolu: 'dry', dogu: 'dry', guneydogu: 'dry', polar: 'polar', desert: 'desert', mountain: 'alp', rainforest: 'rain', steppe: 'dry', tropical: 'trop', temperate: 'green' };
const BIO = {
  green: { grass: '#6faa4e', grass2: '#8cc060', foliage: '#3f8a45', pine: '#2d6a45', sand: '#dcc896' }, med: { grass: '#9aa95a', grass2: '#b3b86a', foliage: '#5f8a3f', pine: '#3d6e3f', sand: '#e2cf9c' },
  dry: { grass: '#b4a566', grass2: '#c8b878', foliage: '#7e8a45', pine: '#4a6a3a', sand: '#d9c391' }, desert: { grass: '#cdb27a', grass2: '#dcc48c', foliage: '#8f8a4a', pine: '#5a6a3a', sand: '#e0bd7a' },
  rain: { grass: '#2f8a3e', grass2: '#43a44c', foliage: '#1f7a38', pine: '#1d6a3a', sand: '#cdb88a' }, polar: { grass: '#dfe9f2', grass2: '#eef4fa', foliage: '#9db6c6', pine: '#5f8a8a', sand: '#e8eef4' },
  alp: { grass: '#6ea056', grass2: '#88b568', foliage: '#3f7a45', pine: '#2a5f45', sand: '#cfc7aa' }, trop: { grass: '#4fae4d', grass2: '#6cc45a', foliage: '#2f9a40', pine: '#2a7a45', sand: '#ecd9a3' }
};
const MUSLIM = 'TR AZ PK BD ID IR IQ SA EG DZ MA TN LY JO SY AE KW QA OM YE AF UZ TM TJ KG KZ AL BA XK SO SD MR NE ML SN GM'.split(' ');

/* hava olayları: cloud bulut örtüsü, dark kararma, sun güneş görünürlüğü, p yağış türü, rate yoğunluk, wind rüzgâr, bolt şimşek, wave dalga, bank ufuk kara bulutu, snow kar örtüsü */
export const WX = {
  gunesli: { n: 'Güneşli', cloud: .08, dark: 0, sun: 1 }, parcali: { n: 'Parçalı Bulutlu', cloud: .36, dark: .04, sun: .85 }, cokbulutlu: { n: 'Çok Bulutlu', cloud: .74, dark: .2, sun: 0 },
  bulutlu: { n: 'Bulutlu', cloud: .96, dark: .36, sun: 0 }, kara: { n: 'Kara Bulutlu', cloud: 1, dark: .74, sun: 0, bank: 1.2 },
  yagmur: { n: 'Yağmurlu', cloud: .94, dark: .42, sun: 0, p: 'rain', rate: .42, wind: .12, bank: .25 }, saganak: { n: 'Sağanak Yağmurlu', cloud: 1, dark: .68, sun: 0, p: 'rain', rate: 1, wind: .3, bank: .85 },
  gokgurultulu: { n: 'Gök Gürültülü Sağanak Yağmurlu', cloud: 1, dark: .82, sun: 0, p: 'rain', rate: 1, wind: .4, bolt: .55, bank: 1.2 },
  firtinali: { n: 'Fırtınalı', cloud: 1, dark: .88, sun: 0, p: 'rain', rate: .8, wind: 1, bolt: .3, wave: 1, bank: 1.25 },
  ruzgarli: { n: 'Rüzgarlı', cloud: .5, dark: .12, sun: .5, wind: .8, wave: .35 },
  karlakarisik: { n: 'Karla Karışık Yağmurlu', cloud: .96, dark: .45, sun: 0, p: 'mix', rate: .65, snow: .3, wind: .2, bank: .2 },
  sulukar: { n: 'Sulu Kar', cloud: .96, dark: .4, sun: 0, p: 'sleet', rate: .6, snow: .55, wind: .1, bank: .15 }, kar: { n: 'Kar', cloud: .96, dark: .3, sun: 0, p: 'snow', rate: .7, snow: 1, wind: .1 },
  dolu: { n: 'Dolu', cloud: 1, dark: .75, sun: 0, p: 'hail', rate: .8, wind: .35, bolt: .2, bank: .6 }, donanyagmur: { n: 'Donan Yağmur', cloud: .95, dark: .34, sun: 0, p: 'freeze', rate: .5, snow: .2, ice: 1, wind: .1 },
  yagisayaz: { n: 'Yağış ve Ayaz', cloud: .75, dark: .2, sun: .15, p: 'frost', rate: .4, snow: .15, ice: .7, wind: .05 },
  hortum: { n: 'Hortum', cloud: 1, dark: .86, sun: 0, p: 'rain', rate: .4, wind: .85, tornado: 1, bank: .9 }, kasirga: { n: 'Kasırga', cloud: 1, dark: .86, sun: 0, p: 'rain', rate: 1, wind: 1.2, wave: 1.3, hurricane: 1, bank: .4 },
  buztaneleri: { n: 'Buz Taneleri', cloud: .92, dark: .35, sun: 0, p: 'pellet', rate: .8, snow: .3, ice: .5, wind: .12, bank: .15 }
};
export const WX_KEYS = Object.keys(WX);
const ALIAS = { firtina: 'gokgurultulu', cokruzgarli: 'firtinali', dolu2: 'dolu' };
const SKY = {
  gunesli: ['#2f86e8', '#aee0ff'], parcali: ['#3d8fe0', '#b4dcf5'], cokbulutlu: ['#5f8fc0', '#b8cde0'], bulutlu: ['#7a8da3', '#c3ccd6'], kara: ['#4a566c', '#a2a9b6'],
  yagmur: ['#5d6f86', '#9aa8b8'], saganak: ['#424f66', '#7b8799'], gokgurultulu: ['#2c3447', '#5b667b'], firtinali: ['#26303a', '#566a70'], ruzgarli: ['#4f90d8', '#b7d8ee'],
  karlakarisik: ['#77879d', '#b9c3cf'], sulukar: ['#8393a6', '#c4ccd5'], kar: ['#9fb0c4', '#e2e9f0'], dolu: ['#3c4a5e', '#8294a8'], donanyagmur: ['#6f8fa8', '#bcd6e3'],
  yagisayaz: ['#5f7f9f', '#c3dbe8'], hortum: ['#3d4a3c', '#a5a572'], kasirga: ['#34404f', '#7f8f9a'], buztaneleri: ['#7e97ad', '#c9d9e4']
};
const hnv = x => Math.sin(x) * .5 + Math.sin(x * 2.1 + 1) * .3 + Math.sin(x * 4.3 + 2) * .2;
const FIRE_OK = new Set(['orman', 'bataklik', 'tepe', 'ormanlitepe', 'vadi', 'nehir', 'yagmurormani', 'koy', 'yamac']);

export class FcBg {
  constructor(cv) {
    this.cv = cv; this.ctx = cv.getContext('2d'); this.o = null; this.t = 0; this.run = false; this.raf = 0; this.fade = 0; this.fadeC = document.createElement('canvas');
    this.rm = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    this._rs = () => { clearTimeout(this._rt); this._rt = setTimeout(() => { this.size(); if (this.o) this.build(); }, 120); };
    addEventListener('resize', this._rs);
    this._vis = () => { if (document.hidden) this.stop(); else if (this.o) this.start(); };
    document.addEventListener('visibilitychange', this._vis);
    this.size();
  }
  size() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5); this.dpr = dpr; this.W = Math.max(320, innerWidth); this.H = Math.max(320, innerHeight);
    this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr);
  }
  set(o) {
    if (this.o && this.W) { const f = this.fadeC; f.width = this.cv.width; f.height = this.cv.height; f.getContext('2d').drawImage(this.cv, 0, 0); this.fade = 1; }
    this.o = o; this.build(); this.start();
  }
  start() { if (this.run) return; this.run = true; this.last = performance.now(); const loop = now => { if (!this.run) return; this.raf = requestAnimationFrame(loop); const dt = (now - this.last) / 1000; if (dt < .022) return; this.last = now; this.frame(Math.min(dt, .06)); }; this.raf = requestAnimationFrame(loop); if (this.rm) this.frame(0.016); }
  stop() { this.run = false; cancelAnimationFrame(this.raf); }
  destroy() { this.stop(); removeEventListener('resize', this._rs); document.removeEventListener('visibilitychange', this._vis); }
  layer() { const c = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height; const x = c.getContext('2d'); x.scale(this.dpr, this.dpr); return { c, x }; }

  /* ---------- sahne kurulumu ---------- */
  build() {
    const o = this.o, W = this.W, H = this.H, key = ALIAS[o.kind] || o.kind, wx = WX[key] || WX.parcali, night = !!o.night;
    this.wk = WX[key] ? key : 'parcali'; this.wx = wx; this.night = night;
    const settle = o.settle && BUILD[o.settle] ? o.settle : 'kent', region = o.region || 'temperate', biome = BIOME[region] || 'green', bio = BIO[biome];
    const seed = hs((o.name || '') + '|' + settle), rnd = rng(seed), u = Math.min(H / 100, W / 90), hz = H * (HZ[settle] || .6), cx = W * (W > 900 ? .66 : .5);
    this.u = u; this.hz = hz; this.cx = cx;
    const dark = wx.dark, gust = o.gust || o.wind || 12, wind = clamp(Math.max((gust || 0) / 75, wx.wind || 0), 0, 1.25);
    let snow = wx.snow || 0; if (!wx.snow && (o.snowCm || 0) >= 2 && (o.tempC ?? 5) < 1.5) snow = .6; if (wx.p === 'snow' || wx.p === 'sleet' || wx.p === 'mix') snow = Math.max(snow, wx.snow);
    this.dim = dark; this.snowC = snow; this.wind = wind;
    // gökyüzü
    let [t, b] = SKY[this.wk].map(hex);
    if (night) { t = mix(t, [6, 9, 30], .86); b = mix(b, [38, 46, 104], .68 - dark * .3 - wx.cloud * .1); if (wx.cloud > .5) b = mix(b, [30, 34, 52], (wx.cloud - .5) * .8); }
    this.P = { top: t, bot: b, fog: b, nt: [18, 24, 70], dt: [72, 80, 96] };
    const P = this.P;
    const S = this.S = {
      W, H, u, hz, cx, rnd, night, snow, wind, wave: wx.wave || 0, sun: wx.sun, lon: o.lon ?? 0, biome, mosque: MUSLIM.includes(String(o.cc || '').toUpperCase()) || (!o.cc && /^(izmir|istanbul|ankara|marmara|karadeniz|ege|akdeniz|icanadolu|dogu|guneydogu)$/.test(region)),
      big: o.big || null, wt: o.water || null, grass: bio.grass, grass2: bio.grass2, foliage: bio.foliage, pine: bio.pine, sand: bio.sand, trees: [], smoke: [], spin: [], water: null, mist: null, foam: null, beam: null, fire: null
    };
    S.rgb = (c, d = 0) => { let x = rgbOf(c).slice(); if (d) x = mix(x, P.fog, d * .55); if (night) x = mix(x, P.nt, .6); if (dark) x = mix(x, P.dt, dark * .42); return x; };
    S.c = (c, d = 0) => css(S.rgb(c, d)); S.cg = (c, d = 0) => css(S.rgb(mix(rgbOf(c), [246, 249, 252], snow * .9), d)); S.ct = (c, d = 0) => css(S.rgb(mix(rgbOf(c), [240, 246, 250], snow * .38), d));
    S.tree = (c, k, x, y, s, op = {}) => drawTree(c, S, { x, y, s, k, ph: rnd() * 6, d: op.d || 0, v: op.v ?? (rnd() - .5) * .2, c: op.c }, 0);
    S.dyn = (k, x, y, s, op = {}) => S.trees.push({ x, y, s, k, ph: rnd() * 6, d: op.d || 0, v: op.v ?? (rnd() - .5) * .2, c: op.c });
    // katmanlar
    const sk = this.layer(), A = this.layer(), F = this.layer(); S.A = A.x; S.F = F.x;
    sk.x.fillStyle = lg(sk.x, 0, 0, 0, hz, [[0, css(t)], [1, css(b)]]); sk.x.fillRect(0, 0, W, H);
    BUILD[settle](S);
    if (o.water && !S.water && ['sehir', 'kent', 'kasaba', 'koy'].includes(settle)) {
      const k = o.water, bh = (k === 'sea' ? 11 : k === 'lake' ? 9 : 5.5) * u, by = H - bh;
      S.waterF = { rect: [-10, by, W + 20, bh + 10], c1: k === 'river' ? '#4b86ae' : '#3f82b0', c2: k === 'river' ? '#2b6290' : '#215c8a', amp: (k === 'sea' ? .26 : .15) * u, kind: k === 'sea' ? 'sea' : k };
      const bank = k === 'sea' ? '#e1cf9f' : '#8a9a6a'; rect(F.x, -10, by - 1.1 * u, W + 20, 1.2 * u, S.c(bank, .02));
      S.trees = S.trees.filter(tr => tr.y < by - .5 * u);
    }
    S.trees.sort((p, q) => p.y - q.y);
    this.L = { sky: sk.c, A: A.c, F: F.c }; this.settle = settle;
    this.bigName = S.big ? S.big.name : null;
    // gök cisimleri, bulutlar, parçacıklar
    this.sunX = W * (W > 900 ? .8 : .74); this.sunY = H * .2;
    this.stars = Array.from({ length: 90 }, () => ({ x: rnd() * W, y: rnd() * hz * .8, r: .5 + rnd() * 1.3, ph: rnd() * 6 }));
    this.clouds = []; const nc = Math.round(wx.cloud * 8 + (wx.cloud > .9 ? 4 : 0));
    for (let i = 0; i < nc; i++) this.clouds.push({ x: rnd() * W * 1.5 - W * .25, y: hz * (.07 + rnd() * .5), s: (.8 + rnd() * 1.1) * (wx.cloud > .9 ? 1.35 : 1), v: (3 + rnd() * 8) * (.5 + wind * 2.2), l: rnd() < .4 ? 0 : 1 });
    this.clouds.sort((p, q) => p.l - q.l);
    this.bankC = [22, 26, 28].map((n, L) => Array.from({ length: n }, (_, i) => ({ x: (i + rnd() * .8) / (n - 1) * 1.1 - .05, r: (5 + rnd() * 6) * (1 - L * .12), n: hnv(i * 1.7 + L * 5), ph: rnd() * 6 })));
    this.virga = Array.from({ length: 5 }, () => ({ x: rnd() * W, w: (4 + rnd() * 7) * u, a: .12 + rnd() * .12 }));
    this.initParts(); this.bolt = null; this.flash = 0; this.nextBolt = 2 + rnd() * 3; this.rr = rnd;
    this.fx = Array.from({ length: 14 }, () => ({ y: hz * (.15 + rnd() * .9), x: rnd() * W, v: 260 + rnd() * 380, len: (8 + rnd() * 14) * u, ph: rnd() * 6 }));
    this.ff = (night && !wx.p && wx.cloud < .75 && (FIRE_OK.has(settle) || S.fire)) ? Array.from({ length: settle === 'bataklik' ? 44 : 26 }, () => ({ x: rnd() * W, y: hz * .9 + rnd() * (H - hz * .95), ph: rnd() * 6, sp: .3 + rnd() * .6 })) : [];
    this.frost = wx.ice ? this.makeFrost(wx.ice, rnd) : null;
    this.bot = { blink: 3, bl: 0 };
  }
  makeFrost(k, rnd) {
    const L = this.layer(), c = L.x, W = this.W, H = this.H, R = H * .42 * k;
    [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]].forEach(([x, y, sx, sy]) => {
      c.fillStyle = rg(c, x, y, 0, R * 1.3, [[0, 'rgba(235,248,255,.34)'], [.5, 'rgba(220,240,252,.12)'], [1, 'rgba(220,240,252,0)']]); c.fillRect(Math.min(x, x + sx * R * 1.3), Math.min(y, y + sy * R * 1.3), R * 1.3, R * 1.3);
      c.strokeStyle = 'rgba(245,252,255,.34)'; c.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const a = (i / 15) * Math.PI / 2, L1 = R * (.5 + rnd() * .7); c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); const ex = x + sx * Math.cos(a) * L1, ey = y + sy * Math.sin(a) * L1; c.lineTo(ex, ey); c.stroke();
        for (let j = 1; j < 4; j++) { const f = j / 4, px = x + (ex - x) * f, py = y + (ey - y) * f, bl = L1 * .13 * (1 - f * .5); c.lineWidth = 1; c.beginPath(); c.moveTo(px, py); c.lineTo(px + sx * Math.cos(a + .7) * bl, py + sy * Math.sin(a + .7) * bl); c.moveTo(px, py); c.lineTo(px + sx * Math.cos(a - .7) * bl, py + sy * Math.sin(a - .7) * bl); c.stroke(); }
      }
    });
    return L.c;
  }
  initParts() {
    const wx = this.wx, W = this.W, H = this.H, hz = this.hz, r = this.rr || Math.random, u = this.u, n0 = W * H / 5200, P = [];
    const mk = (type, n, extra = {}) => { for (let i = 0; i < n; i++) { const d = .28 + r() * .72, gy = hz + (H - hz) * (d * d * .95 + .04); P.push({ type, x: r() * (W + 200) - 100, y: r() * gy, d, gy, ph: r() * 6, sp: 0, b: 0, vy: 0, ...extra }); } };
    const rate = wx.rate || 0;
    if (wx.p === 'rain') mk('rain', Math.round(clamp(n0 * rate * 1.7, 60, 900)));
    else if (wx.p === 'freeze') mk('frz', Math.round(n0 * rate * 1.4));
    else if (wx.p === 'frost') { mk('frz', Math.round(n0 * rate * .5)); mk('spark', Math.round(n0 * .35)); }
    else if (wx.p === 'snow') mk('snow', Math.round(n0 * rate * .75));
    else if (wx.p === 'sleet') mk('sleet', Math.round(n0 * rate * .28));
    else if (wx.p === 'mix') { mk('rain', Math.round(n0 * rate * .55)); mk('sleet', Math.round(n0 * rate * .16)); mk('snow', Math.round(n0 * rate * .22)); }
    else if (wx.p === 'hail') { mk('hail', Math.round(n0 * rate * .28)); mk('rain', Math.round(n0 * .35)); }
    else if (wx.p === 'pellet') mk('pellet', Math.round(n0 * rate * 1.1));
    for (const p of P) { p.vy = this.speedOf(p); }
    this.parts = P;
  }
  speedOf(p) {
    const u = this.u / 10, d = p.d;
    switch (p.type) { case 'rain': return (620 + d * 520) * u; case 'frz': return (460 + d * 340) * u; case 'snow': return (46 + d * 90) * u; case 'sleet': return (130 + d * 160) * u; case 'hail': return (560 + d * 520) * u; case 'pellet': return (520 + d * 480) * u; case 'spark': return (22 + d * 34) * u; default: return 100; }
  }

  /* ---------- kare ---------- */
  frame(dt) {
    const c = this.ctx, W = this.W, H = this.H; if (!this.L) return;
    this.t += dt; const t = this.t; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const wx = this.wx, S = this.S;
    c.drawImage(this.L.sky, 0, 0, W, H);
    this.drawStars(c, t); this.drawCelestial(c, t);
    if (wx.hurricane) this.drawHurricane(c, t);
    this.drawClouds(c, t, dt); if (wx.bank) this.drawBank(c, t);
    c.drawImage(this.L.A, 0, 0, W, H);
    this.drawWater(c, t); this.drawMist(c, t);
    if (wx.tornado) this.drawTornado(c, t);
    c.drawImage(this.L.F, 0, 0, W, H);
    if (S.waterF) this.drawWater(c, t, S.waterF);
    if (S.foam) this.drawFoam(c, t);
    for (const tr of S.trees) drawTree(c, S, tr, t);
    this.drawSmoke(c, t); this.drawSpin(c, t); this.drawBeam(c, t); this.drawFlies(c, t);
    this.drawParts(c, dt, t); this.drawWindLines(c, dt, t); this.drawLightning(c, dt);
    if (this.frost) { c.globalAlpha = .85 + Math.sin(t * .6) * .1; c.drawImage(this.frost, 0, 0, W, H); c.globalAlpha = 1; }
    this.drawRobot(c, t);
    if (this.fade > 0) { c.globalAlpha = this.fade; c.drawImage(this.fadeC, 0, 0, W, H); c.globalAlpha = 1; this.fade = Math.max(0, this.fade - dt * 2.4); }
  }
  drawStars(c, t) {
    if (!this.night) return; const vis = clamp(1 - this.wx.cloud * 1.05, 0, 1); if (vis < .05) return;
    for (const s of this.stars) { c.globalAlpha = vis * (.45 + .45 * Math.sin(t * 1.6 + s.ph)); circ(c, s.x, s.y, s.r, '#fff'); } c.globalAlpha = 1;
  }
  drawCelestial(c, t) {
    const wx = this.wx, u = this.u, x = this.sunX, y = this.sunY;
    if (!this.night) {
      const v = wx.sun; if (v < .04) return; c.globalAlpha = Math.min(1, v * 1.15);
      c.fillStyle = rg(c, x, y, 0, 24 * u, [[0, 'rgba(255,240,170,.9)'], [.25, 'rgba(255,220,120,.35)'], [1, 'rgba(255,220,120,0)']]); c.fillRect(x - 24 * u, y - 24 * u, 48 * u, 48 * u);
      for (let i = 0; i < 12; i++) { const a = t * .12 + i * Math.PI / 6, r0 = 6.5 * u, r1 = (9.2 + (i % 2) * 2.4) * u; poly(c, [[x + Math.cos(a - .09) * r0, y + Math.sin(a - .09) * r0], [x + Math.cos(a) * r1, y + Math.sin(a) * r1], [x + Math.cos(a + .09) * r0, y + Math.sin(a + .09) * r0]], 'rgba(255,226,130,.5)'); }
      circ(c, x, y, 5.4 * u, '#ffe27a'); circ(c, x, y, 4.3 * u, '#fff3b0'); c.globalAlpha = 1;
    } else {
      const v = clamp(1 - wx.cloud * .9, 0, 1); if (v < .05) return; c.globalAlpha = v;
      c.fillStyle = rg(c, x, y, 0, 18 * u, [[0, 'rgba(210,225,255,.5)'], [1, 'rgba(210,225,255,0)']]); c.fillRect(x - 18 * u, y - 18 * u, 36 * u, 36 * u);
      circ(c, x, y, 4.3 * u, '#f3f0e0'); ell(c, x - 1.2 * u, y - .8 * u, .9 * u, .7 * u, 'rgba(190,190,175,.55)'); ell(c, x + 1.4 * u, y + 1.1 * u, .7 * u, .6 * u, 'rgba(190,190,175,.5)'); ell(c, x + .6 * u, y - 1.8 * u, .5 * u, .4 * u, 'rgba(190,190,175,.45)');
      c.globalAlpha = 1;
    }
  }
  cloudShape(c, x, y, s, l1, l2) {
    const w = 13 * this.u * s, p = [[-.3, .0, .15], [-.12, -.09, .2], [.12, -.07, .18], [.3, .0, .14], [0, .0, .2]];
    c.beginPath(); for (const [dx, dy, r] of p) { c.moveTo(x + dx * w + r * w, y + dy * w); c.arc(x + dx * w, y + dy * w, r * w, 0, 6.2832); }
    c.roundRect(x - .44 * w, y - .02 * w, .88 * w, .17 * w, .085 * w);
    c.fillStyle = lg(c, 0, y - .3 * w, 0, y + .17 * w, [[0, l1], [.7, l1], [1, l2]]); c.fill();
  }
  drawClouds(c, t, dt) {
    const wx = this.wx, P = this.P, W = this.W, d = wx.dark;
    let l1 = mix([255, 255, 255], [96, 104, 120], Math.pow(d, .9)), l2 = mix([196, 208, 226], [34, 38, 52], d);
    if (this.night) { l1 = mix(l1, P.nt, .62); l2 = mix(l2, P.nt, .7); }
    const a1 = css(l1), a2 = css(l2), b1 = css(mix(l1, P.fog, .35)), b2 = css(mix(l2, P.fog, .35));
    for (const cl of this.clouds) {
      cl.x += cl.v * dt * (cl.l ? 1.5 : 1); const w = 13 * this.u * cl.s; if (cl.x - w > W + 40) cl.x = -w - 40;
      c.globalAlpha = cl.l ? 1 : .8; this.cloudShape(c, cl.x, cl.y + (cl.l ? 0 : -this.u * 2), cl.s * (cl.l ? 1 : .8), cl.l ? a1 : b1, cl.l ? a2 : b2);
    } c.globalAlpha = 1;
  }
  drawBank(c, t) {
    const k = this.wx.bank, W = this.W, u = this.u, hz = this.hz, d = this.wx.dark, night = this.night, nt = this.P.nt;
    const fix = col => night ? mix(col, nt, .6) : col;
    const cols = [fix(mix([138, 150, 172], [56, 62, 82], d)), fix(mix([92, 100, 122], [32, 36, 50], d)), fix(mix([56, 62, 82], [16, 18, 28], d))], rim = fix(mix([204, 212, 228], [118, 126, 146], d));
    const env = [[15, 8], [10.5, 6], [5.5, 3.5]];
    this.bankC.forEach((layer, L) => {
      if (L === 1) for (const v of this.virga) { const x = v.x + Math.sin(t * .1 + v.w) * 6; poly(c, [[x, hz - 7 * u * k], [x + v.w, hz - 7 * u * k], [x + v.w * 1.7, hz + 4 * u], [x - v.w * .5, hz + 4 * u]], lg(c, 0, hz - 8 * u, 0, hz + 4 * u, [[0, css(cols[2], 0)], [.5, css(cols[2], v.a * k * 2)], [1, css(cols[2], 0)]])); }
      for (const b of layer) {
        const x = b.x * W + Math.sin(t * .06 + b.ph) * 9, r = b.r * u * (.55 + k * .5), e = k * (env[L][0] + env[L][1] * b.n) * u, y = hz - e + r;
        c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = lg(c, 0, y - r, 0, y + r, [[0, css(shade(cols[L], .1))], [.5, css(cols[L])], [1, css(shade(cols[L], -.12))]]); c.fill();
        if (L < 2) { c.beginPath(); c.arc(x, y, r * .985, Math.PI * 1.12, Math.PI * 1.88); c.lineWidth = Math.max(1, .3 * u); c.strokeStyle = css(rim, L ? .22 : .38); c.stroke(); }
      }
    });
    rect(c, 0, hz - 1.2 * u, W, 4 * u, css(cols[2]));
  }
  drawWater(c, t, w0) {
    const w = w0 || this.S.water; if (!w) return; const S = this.S, P = this.P, u = this.u, wx = this.wx;
    c.save(); let bx, by, bw, bh;
    if (w.rect) { [bx, by, bw, bh] = w.rect; c.beginPath(); c.rect(bx, by, bw, bh); c.clip(); } else { c.clip(w.path); [bx, by, bw, bh] = w.bbox; }
    const c1 = S.rgb(w.c1, .12), c2 = S.rgb(w.c2, 0);
    c.fillStyle = lg(c, 0, by, 0, by + bh, [[0, css(mix(c1, P.fog, .35))], [.45, css(c1)], [1, css(c2)]]); c.fillRect(bx, by, bw, bh);
    const rows = 16, wave = (w.amp || 2) * (1 + S.wave * 2.6), sp = .8 + S.wind * 1.3 + S.wave * .9, ice = wx.ice || 0;
    for (let j = 0; j < rows; j++) {
      const f = j / rows, yy = by + bh * Math.pow(f, 1.5) + 1; c.beginPath();
      for (let x = bx; x <= bx + bw + 16; x += 14) { const y = yy + Math.sin(x * .011 * (1 + f) + t * sp + j * 1.9) * wave * (.3 + f * 1.3); x === bx ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.lineWidth = .6 + f * 2.3; c.strokeStyle = `rgba(${ice ? '235,248,255' : '255,255,255'},${(.06 + f * .15 * (1 + S.wave)).toFixed(3)})`; c.stroke();
    }
    if (S.wave > .45 && (w.kind === 'sea')) for (let j = 0; j < 26; j++) { const f = (j * 0.381) % 1, x = ((j * 131.7 + t * 40 * (.4 + S.wave)) % (bw + 60)) + bx - 30, y = by + bh * Math.pow(f, 1.4) + 3; c.lineWidth = 1 + f * 2.4; c.strokeStyle = `rgba(255,255,255,${(.25 + f * .3).toFixed(2)})`; c.beginPath(); c.moveTo(x - (6 + f * 14) * (u / 8), y + 1); c.quadraticCurveTo(x, y - (2 + f * 4) * (u / 8), x + (6 + f * 14) * (u / 8), y + 1); c.stroke(); }
    const vis = this.night ? clamp(1 - wx.cloud * .9, 0, 1) * .55 : wx.sun;
    if (vis > .15 && !ice) for (let j = 0; j < rows; j++) { const f = j / rows, y = by + bh * Math.pow(f, 1.5) + 2; for (let k = 0; k < 3; k++) { const x = this.sunX + Math.sin(t * 1.3 + j * 2.3 + k * 4) * (3 + f * 16) * u * .35; c.fillStyle = `rgba(255,${this.night ? '250,225' : '236,160'},${(vis * (.3 + f * .22)).toFixed(3)})`; c.fillRect(x - (1 + f * 3) * u * .5, y, (2 + f * 6) * u * .5, Math.max(1, (.3 + f * .6) * u * .3)); } }
    if (ice) { for (let i = 0; i < 18; i++) { const x = bx + ((i * 211.3) % bw), y = by + ((i * 97.7) % bh), a = .25 + .5 * Math.max(0, Math.sin(t * 2 + i * 1.7)); c.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`; c.fillRect(x, y, 2.5 * u * .3, 2.5 * u * .3); } }
    c.restore();
  }
  drawMist(c, t) {
    const m = this.S.mist; if (!m) return; const W = this.W, f = css(this.P.fog);
    m.forEach((b, i) => {
      const a = b.a * (.85 + .15 * Math.sin(t * .3 + i)); c.fillStyle = lg(c, 0, b.y, 0, b.y + b.h, [[0, css(this.P.fog, 0)], [.5, css(this.P.fog, a)], [1, css(this.P.fog, 0)]]); c.fillRect(0, b.y, W, b.h);
      for (let k = 0; k < 3; k++) { const x = ((t * (5 + k * 3) + k * W * .4 + i * 200) % (W + 600)) - 300; ell(c, x, b.y + b.h * .5, 300, b.h * .28, css(this.P.fog, a * .35)); }
    });
  }
  drawFoam(c, t) {
    const f = this.S.foam, W = this.W, u = this.u;
    for (let k = 0; k < 3; k++) { const yy = f.y + Math.sin(t * .8 + k * 2) * f.amp * (k ? .8 : 1) - k * .7 * u; c.beginPath(); for (let x = -10; x <= W + 14; x += 12) { const y = yy + Math.sin(x * .018 + t * 1.3 + k) * .5 * u; x === -10 ? c.moveTo(x, y) : c.lineTo(x, y); } c.lineWidth = (1.6 - k * .4) * u * .35; c.strokeStyle = `rgba(255,255,255,${(.55 - k * .15).toFixed(2)})`; c.stroke(); }
  }
  drawSmoke(c, t) {
    const u = this.u, w = this.S.wind; for (const s of this.S.smoke) for (let i = 0; i < 4; i++) { const ph = ((t * .1 + i * .25 + s.x * .013) % 1), x = s.x + ph * 4 * u * (1 + w * 3) + Math.sin(t + i) * .3 * u, y = s.y - ph * 8 * u, r = (.45 + ph * 1.2) * u; circ(c, x, y, r, `rgba(${this.night ? '150,155,175' : '225,225,230'},${(.4 * (1 - ph)).toFixed(3)})`); }
  }
  drawSpin(c, t) {
    const w = this.S.wind;
    for (const s of this.S.spin) {
      const a0 = t * s.sp * (.5 + w * 3); for (let k = 0; k < s.n; k++) {
        const a = a0 + k * Math.PI * 2 / s.n, ex = s.x + Math.cos(a) * s.r, ey = s.y + Math.sin(a) * s.r;
        if (s.k === 'mill') { const nx = -Math.sin(a) * s.r * .12, ny = Math.cos(a) * s.r * .12; poly(c, [[s.x, s.y], [ex, ey], [ex + nx, ey + ny], [s.x + nx * .3, s.y + ny * .3]], this.S.c('#e8e0d0', .3)); } else line(c, s.x, s.y, ex, ey, s.r * .07, this.S.c('#f0f3f5', .4));
      } circ(c, s.x, s.y, s.r * .09, this.S.c('#8a8f96', .3));
    }
  }
  drawBeam(c, t) {
    const b = this.S.beam; if (!b || !(this.night || this.wx.dark > .6)) return; const u = this.u, k = Math.cos(t * .9), L = 60 * u * Math.abs(k);
    c.fillStyle = lg(c, b.x, 0, b.x + Math.sign(k) * L, 0, [[0, 'rgba(255,240,170,.55)'], [1, 'rgba(255,240,170,0)']]); poly(c, [[b.x, b.y], [b.x + Math.sign(k) * L, b.y - 3 * u * Math.abs(k)], [b.x + Math.sign(k) * L, b.y + 3 * u * Math.abs(k)]], c.fillStyle);
    circ(c, b.x, b.y, 1.1 * u, 'rgba(255,244,190,.95)');
  }
  drawFlies(c, t) {
    for (const f of this.ff) { const x = f.x + Math.sin(t * f.sp + f.ph) * 40 + Math.sin(t * .5 * f.sp + f.ph * 2) * 20, y = f.y + Math.cos(t * f.sp * .8 + f.ph) * 22, a = .35 + .65 * Math.max(0, Math.sin(t * 1.6 * f.sp + f.ph * 3)); c.fillStyle = rg(c, x, y, 0, 8, [[0, `rgba(230,255,140,${(a * .9).toFixed(2)})`], [1, 'rgba(230,255,140,0)']]); c.fillRect(x - 8, y - 8, 16, 16); circ(c, x, y, 1.4, `rgba(255,255,200,${a.toFixed(2)})`); }
  }
  drawParts(c, dt, t) {
    const W = this.W, H = this.H, u = this.u, sl = .1 + this.S.wind * .5, r = this.rr, uu = u / 10;
    for (const p of this.parts) {
      switch (p.type) {
        case 'rain': case 'frz': {
          if (p.sp > 0) { p.sp -= dt; const k = 1 - p.sp / .26; c.strokeStyle = `rgba(210,228,248,${(.5 * (1 - k)).toFixed(2)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(p.sx, p.gy, (1 + k * 4 * p.d) * uu * 1.6, (.4 + k * 1.4 * p.d) * uu * 1.2, 0, 0, 6.3); c.stroke(); if (p.sp <= 0) { p.y = -r() * H * .3; p.x = r() * (W + 200) - 100; } continue; }
          p.y += p.vy * dt; p.x += p.vy * sl * dt; if (p.y >= p.gy) { p.sp = .26; p.sx = p.x; continue; }
          const len = (11 + p.d * 24) * uu; c.strokeStyle = p.type === 'frz' ? `rgba(200,238,255,${(.35 + p.d * .4).toFixed(2)})` : `rgba(206,224,246,${(.36 + p.d * .46).toFixed(2)})`; c.lineWidth = (.8 + p.d * 1.3) * Math.max(.7, uu); c.lineCap = 'round';
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - len * sl, p.y - len); c.stroke(); break;
        }
        case 'snow': { p.y += p.vy * dt; p.x += (Math.sin(t * .9 + p.ph) * 14 + this.S.wind * 90) * dt * uu; if (p.y >= p.gy) { p.y = -r() * 40; p.x = r() * (W + 200) - 100; } circ(c, p.x, p.y, (1.2 + p.d * 2.6) * Math.max(.7, uu), `rgba(255,255,255,${(.55 + p.d * .4).toFixed(2)})`); break; }
        case 'spark': { p.y += p.vy * dt; p.x += Math.sin(t * .7 + p.ph) * 8 * dt; if (p.y >= p.gy) { p.y = -r() * 40; p.x = r() * (W + 200) - 100; } const a = .3 + .6 * Math.max(0, Math.sin(t * 3 + p.ph * 5)), s = (1.2 + p.d * 1.8) * Math.max(.8, uu); poly(c, [[p.x, p.y - s * 1.6], [p.x + s, p.y], [p.x, p.y + s * 1.6], [p.x - s, p.y]], `rgba(225,246,255,${a.toFixed(2)})`); break; }
        case 'sleet': {
          if (p.sp > 0) { p.sp -= dt; const k = p.sp / .6; ell(c, p.sx, p.gy, (2.2 + p.d * 3) * uu * 1.6, (.6 + p.d) * uu * .8, `rgba(170,190,210,${(.4 * k).toFixed(2)})`); if (p.sp <= 0) { p.y = -r() * 40; p.x = r() * (W + 200) - 100; } continue; }
          p.y += p.vy * dt; p.x += (Math.sin(t * 1.4 + p.ph) * 26 + this.S.wind * 70) * dt * uu; if (p.y >= p.gy) { p.sp = .6; p.sx = p.x; continue; }
          const rx = (2.2 + p.d * 3.2) * Math.max(.75, uu); ell(c, p.x, p.y, rx, rx * 1.18, 'rgba(196,214,232,.82)'); ell(c, p.x - rx * .25, p.y - rx * .3, rx * .38, rx * .3, 'rgba(255,255,255,.7)'); break;
        }
        case 'hail': case 'pellet': {
          const big = p.type === 'hail', rr = (big ? 2.6 + p.d * 3.8 : 1 + p.d * 1.6) * Math.max(.75, uu), g = 1900 * uu;
          if (p.b > 0) { p.vy += g * dt; p.y += p.vy * dt; if (p.y >= p.gy) { p.y = p.gy; p.vy = -Math.abs(p.vy) * (big ? .36 : .45); p.b--; if (p.b <= 0) { p.y = -r() * 60; p.x = r() * (W + 200) - 100; p.b = 0; p.vy = this.speedOf(p); continue; } } }
          else { p.y += p.vy * dt; p.x += p.vy * sl * .5 * dt; if (p.y >= p.gy) { p.b = big ? 3 : 2; p.vy = -p.vy * (big ? .38 : .45); } }
          circ(c, p.x, p.y, rr, big ? 'rgba(236,246,255,.95)' : 'rgba(225,240,252,.9)'); circ(c, p.x - rr * .3, p.y - rr * .3, rr * .35, 'rgba(255,255,255,.95)'); if (big) { c.strokeStyle = 'rgba(140,175,205,.6)'; c.lineWidth = 1; c.beginPath(); c.arc(p.x, p.y, rr, 0, 6.3); c.stroke(); } break;
        }
        default: break;
      }
    }
  }
  drawWindLines(c, dt, t) {
    const w = this.S.wind; if (w < .45) return; const W = this.W; c.lineCap = 'round';
    for (const f of this.fx) { f.x += f.v * dt * (.4 + w); if (f.x - f.len > W) { f.x = -f.len - 40; f.y = this.hz * (.12 + Math.random() * .95); } const a = (.14 + w * .16) * (this.night ? .6 : 1); c.strokeStyle = this.settle === 'col' || this.settle === 'coltepeleri' ? `rgba(240,214,160,${(a + .08).toFixed(2)})` : `rgba(255,255,255,${a.toFixed(2)})`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(f.x - f.len, f.y); c.bezierCurveTo(f.x - f.len * .6, f.y - 5, f.x - f.len * .3, f.y + 6, f.x, f.y - 2); c.stroke(); }
  }
  drawLightning(c, dt) {
    const wx = this.wx; if (!wx.bolt) return; const W = this.W, H = this.H, hz = this.hz, u = this.u, r = this.rr;
    this.nextBolt -= dt; if (this.nextBolt <= 0) { this.nextBolt = (3 + r() * 5) / wx.bolt; this.flash = 1; this.boltT = .42; this.bolt = this.genBolt(); this.dbl = .13; }
    if (this.bolt) {
      this.boltT -= dt; const a = clamp(this.boltT / .42, 0, 1); if (this.boltT <= 0) this.bolt = null; else {
        c.lineJoin = 'round'; c.lineCap = 'round'; for (const [pts, w] of this.bolt) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.lineWidth = w * 4.5; c.strokeStyle = `rgba(190,205,255,${(.22 * a).toFixed(3)})`; c.stroke(); c.lineWidth = w; c.strokeStyle = `rgba(255,255,255,${(.95 * a).toFixed(3)})`; c.stroke(); }
      }
    }
    if (this.dbl > 0) { this.dbl -= dt; if (this.dbl <= 0) this.flash = Math.max(this.flash, .7); }
    if (this.flash > .01) { c.fillStyle = `rgba(215,225,255,${(this.flash * .34).toFixed(3)})`; c.fillRect(0, 0, W, H); this.flash *= Math.pow(.0006, dt); }
  }
  genBolt() {
    const r = this.rr, u = this.u, hz = this.hz, W = this.W, H = this.H; let x = W * (.12 + r() * .76), y = hz * .22; const end = hz + (H - hz) * (.1 + r() * .12), pts = [[x, y]], out = [];
    while (y < end) { y += (2.5 + r() * 3.5) * u; x += (r() - .5) * 5 * u; pts.push([x, y]); if (r() < .22 && y < end * .85) { let bx = x, by = y; const br = [[bx, by]], n = 3 + Math.floor(r() * 3), dir = r() < .5 ? -1 : 1; for (let i = 0; i < n; i++) { by += (1.8 + r() * 2) * u; bx += dir * (1 + r() * 2.8) * u; br.push([bx, by]); } out.push([br, 1.3]); } }
    out.push([pts, 2.6]); return out;
  }
  drawTornado(c, t) {
    const u = this.u, hz = this.hz, cx = this.cx, top = hz * .42, bot = hz + 7 * u, N = 34, d = this.wx.dark;
    let col = mix([112, 108, 104], [46, 48, 58], d * .6); if (this.night) col = mix(col, this.P.nt, .55);
    const cxAt = f => cx + Math.sin(t * 1.1 + f * 4.2) * (2.6 + (1 - f) * 3) * u + (this.S.wind - .4) * 6 * u * (1 - f);
    c.fillStyle = css(mix(col, [90, 70, 50], .5), .4); for (let i = 0; i < 6; i++) { const f = ((t * .5 + i / 6) % 1), x = cxAt(1) + (f - .5) * 40 * u, r = (3 + f * 5) * u; ell(c, x, bot - 1 * u, r * 1.6, r * .55, css(mix(col, [140, 110, 80], .5), .35 * (1 - Math.abs(f - .5) * 1.6))); }
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1), y = lerp(top, bot, f), w = lerp(13 * u, 1.6 * u, Math.pow(f, 1.5)), x = cxAt(f); c.fillStyle = lg(c, x - w / 2, 0, x + w / 2, 0, [[0, css(shade(col, .1), .85)], [.5, css(shade(col, .2), .85)], [1, css(shade(col, -.25), .9)]]);
      c.beginPath(); c.ellipse(x, y, w / 2, Math.max(.9, (bot - top) / N * .9), 0, 0, 6.2832); c.fill();
      const ph = (t * 3 + i * .55) % 6.283; c.strokeStyle = `rgba(30,30,38,${(.25).toFixed(2)})`; c.lineWidth = Math.max(1, w * .05); c.beginPath(); c.ellipse(x, y, w / 2 * .92, w * .08, 0, ph, ph + 1.9); c.stroke();
    }
    for (let i = 0; i < 26; i++) { const f = (i / 26 + t * .08 * (1 + (i % 3) * .3)) % 1, y = lerp(bot - 1 * u, top + 4 * u, f), w = lerp(1.6 * u, 13 * u, 1 - Math.pow(1 - f, 1.5)) * .7, a = t * (3 + (i % 4)) + i * 1.9, x = cxAt(1 - f) + Math.cos(a) * w, z = Math.sin(a); if (z < -.2 && false) continue; poly(c, [[x, y], [x + (1.1 + (i % 3)) * u * .5, y + .3 * u], [x + .4 * u, y + (.8 + (i % 2)) * u * .5]], css(mix(col, [20, 20, 24], .5), .85)); }
  }
  drawHurricane(c, t) {
    const W = this.W, H = this.H, cx = this.cx, cy = this.hz * .3, R = Math.max(W, H) * .95, d = this.wx.dark; let col = mix([70, 80, 96], [24, 28, 40], d * .6); if (this.night) col = mix(col, this.P.nt, .5);
    c.save(); c.beginPath(); c.rect(0, 0, W, this.hz + 2 * this.u); c.clip();
    c.fillStyle = rg(c, cx, cy, 0, R, [[0, css(col, .0)], [.18, css(col, .5)], [1, css(col, .78)]]); c.fillRect(0, 0, W, H); c.lineCap = 'round';
    for (let arm = 0; arm < 6; arm++) { c.beginPath(); for (let i = 0; i <= 34; i++) { const f = i / 34, rr = lerp(this.u * 7, R, f), a = arm * Math.PI / 3 + Math.log(1 + f * 5) * 1.9 - t * .16; const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * .62; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.lineWidth = this.u * 3.2; c.strokeStyle = css(shade(col, -.2), .38); c.stroke(); c.lineWidth = this.u * 1.3; c.strokeStyle = css(shade(col, .45), .34); c.stroke(); }
    c.fillStyle = rg(c, cx, cy, 0, this.u * 8, [[0, css(mix(this.P.top, [255, 255, 255], .2), .75)], [1, css(this.P.top, 0)]]); c.fillRect(cx - this.u * 8, cy - this.u * 8, this.u * 16, this.u * 16); c.restore();
  }
  robotHit(px, py) {
    if (!this.o || this.o.robot === false || !this.W) return false; const u = this.u, W = this.W, H = this.H, r = Math.max(3.1 * u, 20), x = W > 900 ? W * .9 : W * .84, y = H * (W > 900 ? .4 : .3);
    return Math.abs(px - x) <= r * 1.25 && py >= y - r * .9 && py <= y + r * 2.1;
  }
  drawRobot(c, t) {
    if (this.o.robot === false) return; const u = this.u, W = this.W, H = this.H, wx = this.wx, r = Math.max(3.1 * u, 20), x = W > 900 ? W * .9 : W * .84, y0 = H * (W > 900 ? .4 : .3), bob = Math.sin(t * 1.5) * .7 * u, w = this.S.wind, y = y0 + bob;
    const rainy = ['rain', 'frz', 'mix', 'sleet', 'frost'].includes(wx.p), cold = (this.o.tempC ?? 12) < 4 || wx.snow > .5 || wx.p === 'snow', sunny = !this.night && wx.sun >= .4 && !wx.p, storm = !!wx.bolt || wx.tornado || wx.hurricane;
    c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.2) * .04 + w * .1);
    ell(c, 0, r * 2.35 + 1.1 * u, r * .9, r * .18, 'rgba(0,0,0,.14)');
    const fl = .6 + .4 * Math.sin(t * 22); poly(c, [[-r * .3, r * 1.52], [r * .3, r * 1.52], [0, r * (1.9 + fl * .5)]], 'rgba(255,190,90,.85)'); poly(c, [[-r * .15, r * 1.52], [r * .15, r * 1.52], [0, r * (1.7 + fl * .3)]], 'rgba(255,245,200,.95)');
    const body = this.night ? '#aab8d6' : '#e3ecf6', head = this.night ? '#c3cfe6' : '#f2f6fb';
    c.beginPath(); c.roundRect(-r * .78, 0, r * 1.56, r * 1.55, r * .5); c.fillStyle = body; c.fill(); c.beginPath(); c.roundRect(-r * .38, r * .28, r * .76, r * .62, r * .2); c.fillStyle = '#7fa6d6'; c.fill(); circ(c, 0, r * .6, r * .1, storm ? '#ff7a59' : '#e8fbff');
    ell(c, -r * .98, r * .55, r * .2, r * .34, body, .3); if (!rainy) ell(c, r * .98, r * .55, r * .2, r * .34, body, -.3);
    if (cold) { c.beginPath(); c.roundRect(-r * .86, -r * .2, r * 1.72, r * .3, r * .15); c.fillStyle = '#ff9f43'; c.fill(); const sw = Math.sin(t * 3 + 1) * r * .08 + w * r * .5; poly(c, [[r * .4, r * .05], [r * .75 + sw, r * .5], [r * .55 + sw, r * .62], [r * .3, r * .2]], '#ff9f43'); }
    c.beginPath(); c.roundRect(-r * .95, -r * 1.55, r * 1.9, r * 1.38, r * .45); c.fillStyle = head; c.fill();
    c.beginPath(); c.roundRect(-r * .75, -r * 1.38, r * 1.5, r * .98, r * .3); c.fillStyle = '#1b2a45'; c.fill();
    this.bot.blink -= .016; if (this.bot.blink < 0) { this.bot.bl = .14; this.bot.blink = 2.5 + Math.random() * 3; } if (this.bot.bl > 0) this.bot.bl -= .016;
    const ey = this.bot.bl > 0 ? .12 : (storm ? 1.25 : 1), ec = this.night ? '#8be9ff' : '#5be1ff';
    [-1, 1].forEach(s => { ell(c, s * r * .34, -r * .92, r * .15, r * .19 * ey, ec); });
    if (storm) { c.strokeStyle = ec; c.lineWidth = r * .06; c.beginPath(); c.arc(0, -r * .56, r * .12, Math.PI, 0, true); c.stroke(); } else { c.strokeStyle = ec; c.lineWidth = r * .06; c.lineCap = 'round'; c.beginPath(); c.arc(0, -r * .66, r * .16, .15, Math.PI - .15); c.stroke(); }
    if (sunny) { [-1, 1].forEach(s => { c.beginPath(); c.roundRect(s * r * .34 - r * .22, -r * 1.05, r * .44, r * .27, r * .08); c.fillStyle = '#10151f'; c.fill(); }); line(c, -r * .12, -r * .96, r * .12, -r * .96, r * .05, '#10151f'); }
    line(c, 0, -r * 1.55, 0, -r * 1.95, r * .07, '#9fb0c6'); circ(c, 0, -r * 2.0, r * .13, storm ? '#ff6b5a' : (this.night ? '#ffe28a' : '#6be58a'));
    if (rainy) { const ux = r * 1.05, uy = -r * 2.1; line(c, ux * .9, r * .55, ux * .9, uy + r * .1, r * .07, '#5a4a3a'); c.beginPath(); c.arc(ux * .9, uy + r * .2, r * 1.2, Math.PI, 0); c.closePath(); c.fillStyle = '#ff6b6b'; c.fill(); c.beginPath(); c.arc(ux * .9, uy + r * .2, r * 1.2, Math.PI * 1.35, Math.PI * 1.65); c.lineTo(ux * .9, uy + r * .2); c.closePath(); c.fillStyle = '#ffd36b'; c.fill(); ell(c, ux * .9 + r * .95, r * .55, r * .2, r * .3, body, -.3); }
    c.restore();
  }
}
