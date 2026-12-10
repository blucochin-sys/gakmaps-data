/* GakMaps: hava ve bölgeye göre canlı 3D arka plan (v19). Video dosyası değil; tarayıcıda kodla çizilen, gerçek zamanlı 3D bir sahnedir.
   Sahne: gökyüzü + bulutlar + araziye göre zemin (deniz, tepe, dağ, ova, çöl) + şehir blokları + (İzmir, İstanbul, Ankara için) simge yapılar + yağış/rüzgâr/şimşek. */
import * as THREE from 'three';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* ---------- bölge sınıflandırma ---------- */
const IN = (lat, lon, a, b, c, d) => lat >= a && lat <= b && lon >= c && lon <= d;
export function regionOf(lat, lon, name = '') {
  const n = String(name).toLocaleLowerCase('tr');
  if (IN(lat, lon, 38.2, 38.7, 26.7, 27.5) || /i̇zmir|izmir/.test(n)) return 'izmir';
  if (IN(lat, lon, 40.7, 41.4, 28.4, 29.6) || /i̇stanbul|istanbul/.test(n)) return 'istanbul';
  if (IN(lat, lon, 39.6, 40.1, 32.4, 33.1) || /ankara/.test(n)) return 'ankara';
  if (IN(lat, lon, 35.8, 42.3, 25.6, 44.9)) {                       // Türkiye ve çevresi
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
/* arazi parametreleri: hill (tepe genliği), mtn (dağ), sea (deniz tarafı), grass (zemin rengi), trees, city (bina yoğunluğu), snowline */
const TERRAIN = {
  izmir:      { hill: 7, mtn: 0, sea: 1, grass: '#7d8a4a', trees: 0.35, treeCol: '#4d6a2e', city: 1.0 },
  istanbul:   { hill: 9, mtn: 0, sea: 2, grass: '#5f7a3c', trees: 0.5, treeCol: '#3f5f2d', city: 1.3 },
  ankara:     { hill: 6, mtn: 0, sea: 0, grass: '#a59a62', trees: 0.12, treeCol: '#6b7a3a', city: 1.2 },
  marmara:    { hill: 6, mtn: 0, sea: 1, grass: '#6c8a3f', trees: 0.5, treeCol: '#456a2d', city: 0.7 },
  karadeniz:  { hill: 16, mtn: 14, sea: 1, grass: '#2f6a2f', trees: 1.2, treeCol: '#1f5224', city: 0.4 },
  ege:        { hill: 9, mtn: 0, sea: 1, grass: '#8f9650', trees: 0.5, treeCol: '#5c7433', city: 0.6 },
  akdeniz:    { hill: 8, mtn: 22, sea: 1, grass: '#8fa053', trees: 0.5, treeCol: '#4f7433', city: 0.6 },
  icanadolu:  { hill: 5, mtn: 0, sea: 0, grass: '#b0a368', trees: 0.05, treeCol: '#7a8a40', city: 0.5 },
  dogu:       { hill: 14, mtn: 30, sea: 0, grass: '#9a9a6a', trees: 0.05, treeCol: '#6b7a45', city: 0.3, snowline: 6 },
  guneydogu:  { hill: 4, mtn: 0, sea: 0, grass: '#b9a46b', trees: 0.04, treeCol: '#8a8a3f', city: 0.5 },
  polar:      { hill: 6, mtn: 12, sea: 0, grass: '#e8eef5', trees: 0.0, treeCol: '#9db0c0', city: 0.1, snowline: -99 },
  desert:     { hill: 8, mtn: 0, sea: 0, grass: '#d3b27a', trees: 0.0, treeCol: '#8a7a3a', city: 0.3, dunes: 1 },
  mountain:   { hill: 14, mtn: 38, sea: 0, grass: '#6a8a52', trees: 0.5, treeCol: '#2f5a32', city: 0.2, snowline: 12 },
  rainforest: { hill: 7, mtn: 0, sea: 0, grass: '#2c6a2e', trees: 2.2, treeCol: '#1a5a24', city: 0.2 },
  steppe:     { hill: 4, mtn: 0, sea: 0, grass: '#b0aa6a', trees: 0.03, treeCol: '#7a8a40', city: 0.3 },
  tropical:   { hill: 8, mtn: 0, sea: 1, grass: '#4f8a3a', trees: 0.9, treeCol: '#2f7a30', city: 0.6 },
  temperate:  { hill: 8, mtn: 0, sea: 0, grass: '#6f8f46', trees: 0.5, treeCol: '#3f6a2d', city: 0.8 }
};
export const REGION_NAMES = { izmir: 'İzmir', istanbul: 'İstanbul', ankara: 'Ankara', marmara: 'Marmara kıyıları', karadeniz: 'Karadeniz', ege: 'Ege kıyıları', akdeniz: 'Akdeniz kıyıları', icanadolu: 'İç Anadolu', dogu: 'Doğu Anadolu', guneydogu: 'Güneydoğu Anadolu', polar: 'Kutup', desert: 'Çöl', mountain: 'Dağlık bölge', rainforest: 'Yağmur ormanı', steppe: 'Bozkır', tropical: 'Tropik', temperate: 'Ilıman bölge' };

/* ---------- hava durumu türleri ---------- */
const SKY = {
  gunesli: { top: '#2d78d8', hor: '#a9d4ff', sun: 1, cl: 0.06, gray: 0.0 },
  parcali: { top: '#3a82d8', hor: '#b5d6f2', sun: 0.9, cl: 0.3, gray: 0.0 },
  cokbulutlu: { top: '#5c8cc0', hor: '#b8c9d8', sun: 0.55, cl: 0.55, gray: 0.15 },
  bulutlu: { top: '#76879a', hor: '#b8c0c8', sun: 0.15, cl: 0.8, gray: 0.35 },
  kara: { top: '#38424f', hor: '#6d7783', sun: 0.0, cl: 1.0, gray: 0.8 }
};
export function weatherKind(code) {
  // code: panel simge anahtarı
  const m = {
    gunesli: ['gunesli', 0, 0, 0], parcali: ['parcali', 0, 0, 0], cokbulutlu: ['cokbulutlu', 0, 0, 0], bulutlu: ['bulutlu', 0, 0, 0], kara: ['kara', 0, 0, 0],
    yagmur: ['bulutlu', 1, 0, 0], saganak: ['kara', 2, 0, 0], firtina: ['kara', 2, 0, 1], dolu: ['kara', 0, 0, 1], dolu2: ['kara', 0, 0, 1], ruzgarli: ['parcali', 0, 0, 0], cokruzgarli: ['bulutlu', 0, 0, 0],
    hortum: ['kara', 1, 0, 0], kasirga: ['kara', 2, 0, 0], karlakarisik: ['bulutlu', 1, 1, 0], sulukar: ['bulutlu', 1, 1, 0], kar: ['bulutlu', 0, 2, 0], donanyagmur: ['bulutlu', 1, 0, 0], yagisayaz: ['bulutlu', 1, 1, 0], buztaneleri: ['bulutlu', 0, 1, 0]
  };
  return m[code] || m.parcali;
}

/* Gerçek bina verisi: OpenStreetMap (Overpass API; ücretsiz, anahtarsız). Sunucular sırayla denenir.
   Veri gelmezse sahne eski kutu şehirle kalır (hiçbir şey kaybolmaz). Sonuç tarayıcıda 30 gün saklanır. */
const OVERPASS = ['https://overpass.openstreetmap.fr/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
/* Kapsam: nüfusu 1 milyonu aşan şehirlerin ~35 km çevresi (OSM'deki nüfus etiketine göre, çalışma anında sorulur) + pilot yerler */
const PILOT = [['Alanya', 36.5438, 32.0], ['Bodrum', 37.0344, 27.4305], ['Göreme', 38.6431, 34.8286], ['Positano', 40.628, 14.485], ['Oia', 36.4618, 25.3753], ['Interlaken', 46.6863, 7.8632], ['Hallstatt', 47.5622, 13.6493], ['Ibiza', 38.9067, 1.4206]];
const near = (la1, lo1, la2, lo2, km) => { const dx = (lo1 - lo2) * 111.32 * Math.cos(la1 * Math.PI / 180), dy = (la1 - la2) * 110.54; return dx * dx + dy * dy <= km * km; };
const bCache = new Map(), bReady = new Map();
const bKeyOf = (lat, lon) => lat.toFixed(3) + ',' + lon.toFixed(3);
function peekBuildings(lat, lon) {                        // hazır veri varsa anında ver (sahne yeniden çizilirken titreme olmasın)
  const key = bKeyOf(lat, lon); if (bReady.has(key)) return bReady.get(key);
  try { const s = localStorage.getItem('gm_bld2_' + key); if (s) { const j = JSON.parse(s); if (j && j.b && Date.now() - j.t < 30 * 864e5) { bReady.set(key, j.b); return j.b; } } } catch (_) { /* önemsiz */ }
  return null;
}
function osmBuildings(lat, lon) {
  const key = bKeyOf(lat, lon);
  if (bCache.has(key)) return bCache.get(key);
  const job = (async () => {
    try { const s = localStorage.getItem('gm_bld2_' + key); if (s) { const j = JSON.parse(s); if (j && j.b && Date.now() - j.t < 30 * 864e5) return j.b; } } catch (_) { /* önemsiz */ }
    const la = lat.toFixed(5), lo = lon.toFixed(5), q = `[out:json][timeout:25];way["building"](around:300,${la},${lo})->.b;node["place"~"^(city|town|municipality)$"]["population"~"^[1-9][0-9]{6,}$"](around:35000,${la},${lo})->.c;.b out geom qt 900;.c out body;`;
    const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
    for (const url of OVERPASS) {
      const ac = new AbortController(), to = setTimeout(() => ac.abort(), 15000);
      try {
        const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), signal: ac.signal });
        if (!r.ok) continue;
        const j = JSON.parse(await r.text());
        if (!j || !Array.isArray(j.elements)) continue;
        const out = []; let big = PILOT.some(p => near(lat, lon, p[1], p[2], 6));
        for (const e of j.elements) {
          if (e.type === 'node') { big = true; continue; }
          if (e.type !== 'way' || !e.geometry || e.geometry.length < 4) continue;
          const t = e.tags || {}; let h = parseFloat(t.height || t['building:height']); if (!(h > 0)) { const lv = parseFloat(t['building:levels'] || t.levels); h = lv > 0 ? lv * 3.2 + 1.5 : 0; }
          out.push({ h: Math.round(h * 10) / 10, p: e.geometry.map(g => [Math.round((g.lon - lon) * kx * 10) / 10, Math.round((g.lat - lat) * ky * 10) / 10]) });
        }
        const res = big ? out : [];                                   // yalnız 1M+ şehirler ve pilot yerler gerçek bina alır
        try { localStorage.setItem('gm_bld2_' + key, JSON.stringify({ t: Date.now(), b: res })); } catch (_) { /* önemsiz */ }
        return res;
      } catch (_) { /* sıradaki sunucu */ } finally { clearTimeout(to); }
    }
    return null;
  })();
  bCache.set(key, job); job.then(v => { if (v) bReady.set(key, v); else bCache.delete(key); });
  return job;
}

/* Bina cephesi dokusu: 4x4 pencere hücresi. Gece için ayrı "yanan pencere" haritası. */
function windowTex(lit, rnd) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = lit ? '#000' : '#fff'; x.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    if (lit) { if (rnd() < 0.34) { x.fillStyle = rnd() < 0.8 ? '#ffd98a' : '#bfe3ff'; x.fillRect(i * 64 + 16, j * 64 + 18, 32, 28); } }
    else { x.fillStyle = '#52627a'; x.fillRect(i * 64 + 16, j * 64 + 18, 32, 28); x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(i * 64 + 16, j * 64 + 18, 32, 5); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class FcScene {
  constructor(canvas) {
    this.cv = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(48, 1, 0.5, 900);
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.hemi = new THREE.HemisphereLight('#cfe3ff', '#40523a', 1.1); this.scene.add(this.hemi);
    this.sunL = new THREE.DirectionalLight('#fff4d8', 2.2); this.sunL.position.set(40, 60, -30); this.scene.add(this.sunL);
    this.flash = new THREE.PointLight('#cfe2ff', 0, 400); this.flash.position.set(0, 60, -30); this.scene.add(this.flash);
    this.t0 = performance.now(); this.t = 0; this.cur = null; this.wind = 0.3; this.bolt = null; this.nextBolt = 3;
    this.resize(); addEventListener('resize', this._rz = () => this.resize());
    this.r.setAnimationLoop(() => this.tick());
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  clear() { for (const o of [...this.world.children]) { this.world.remove(o); o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) { (Array.isArray(c.material) ? c.material : [c.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } }); } this.fx = {}; this.anim = []; }
  /* opts: { region, name, code, hour (0-24), cloud (0-1), rainMm, snowCm, wind (km/sa), gust (km/sa), tempC } */
  set(o) {
    this.clear(); this._tok = (this._tok || 0) + 1;
    const region = o.region || 'temperate', T = TERRAIN[region] || TERRAIN.temperate, [skyKey, rain, snow, thunder] = weatherKind(o.code), S = SKY[skyKey];
    const night = (o.hour != null) && (o.hour < 6.2 || o.hour > 19.8), dusk = (o.hour != null) && ((o.hour >= 5.2 && o.hour <= 7) || (o.hour >= 18 && o.hour <= 20.2));
    const rnd = rng(hash((o.name || region) + region)); this.rnd = rnd;
    const top = new THREE.Color(S.top), hor = new THREE.Color(S.hor);
    if (night) { top.lerp(new THREE.Color('#050a1a'), 0.88); hor.lerp(new THREE.Color('#14213d'), 0.82); }
    else if (dusk) { hor.lerp(new THREE.Color('#ff9a5c'), 0.4 * (1 - S.gray)); top.lerp(new THREE.Color('#37406e'), 0.35); }
    this.scene.background = hor.clone();
    this.sky(top, hor); this.scene.fog = new THREE.Fog(hor.clone().lerp(new THREE.Color('#9aa5b0'), 0.15), 40, rain || snow ? 210 : 330);
    if (o.fog) this.scene.fog.far = 90;
    this.hemi.intensity = night ? 0.25 : 0.55 + 0.7 * (1 - S.gray * 0.7); this.hemi.color.set(night ? '#4a5a88' : '#cfe3ff');
    this.sunL.intensity = night ? 0.1 : 2.4 * S.sun + 0.15; this.sunL.color.set(dusk ? '#ffb27a' : '#fff4d8');
    this.sunL.position.set(night ? -30 : 35, night ? 50 : dusk ? 20 : 70, 60);
    this._real = null; this._rc = region === 'istanbul' ? [0, -52] : [-10, -46];
    if (o.lat != null && o.lon != null) { const pk = peekBuildings(o.lat, o.lon); if (pk && pk.length) this._real = pk; }
    const snowy = snow || (o.tempC != null && o.tempC < -1 && (o.snowCm || 0) > 0.1 || T.snowline === -99);
    this.terrain(T, region, night, snowy, o);
    if (this._real) { try { this.buildReal(this._real, T, region, night, rnd, o, snowy); } catch (e) { this._real = null; this.city(T, region, night, rnd, o); } }
    else { this.city(T, region, night, rnd, o); this.realCity(o, this._tok); }
    if (!this._real && (region === 'izmir' || region === 'istanbul' || region === 'ankara')) this.landmark(region, night, this.cam.aspect > 1.15 ? 17 : 0);
    this.clouds(S, night, rnd, o.cloud != null ? o.cloud : S.cl, o.wind || 0);
    if (S.sun > 0.3 && !night) this.sunDisc(dusk);
    if (night) this.stars(rnd, S.cl);
    this.precip(rain, snow, thunder, o);
    this.wind = clamp((o.gust || o.wind || 10) / 90, 0.1, 1.4);
    this.cur = { thunder, night, region };
    this.camT = 0;
  }
  sky(top, hor) {
    const g = new THREE.SphereGeometry(600, 24, 16), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: top }, hor: { value: hor } },
      vertexShader: 'varying vec3 v; void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 v; void main(){ float h=clamp(normalize(v).y*1.4,0.,1.); gl_FragColor=vec4(mix(hor,top,pow(h,0.7)),1.); }' });
    const s = new THREE.Mesh(g, m); s.renderOrder = -10; this.world.add(s);
  }
  height(T, x, z, rn) {
    let h = Math.sin(x * 0.045 + 1.7) * Math.cos(z * 0.05) * T.hill * 0.5 + Math.sin(x * 0.11 + z * 0.07) * T.hill * 0.2 + Math.cos(z * 0.021 - x * 0.013) * T.hill * 0.35;
    if (T.mtn) { const d = Math.exp(-Math.pow((z + 95) / 55, 2)); h += d * T.mtn * (0.6 + 0.4 * Math.sin(x * 0.04 + 2) * Math.sin(x * 0.09)); }
    if (T.dunes) h = h * 0.45 + Math.sin((x * 0.08 + z * 0.03)) * 3.4 * (0.6 + 0.4 * Math.sin(z * 0.04));
    return Math.max(h, -3);
  }
  terrain(T, region, night, snowy, o) {
    const N = 120, size = 400, geo = new THREE.PlaneGeometry(size, size, N, N); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), base = new THREE.Color(T.grass), snow = new THREE.Color('#f2f6fb'), rock = new THREE.Color('#7a746a'), sand = new THREE.Color('#d9c58f');
    const real = !!this._real, TS = real ? 0 : T.sea, rc = this._rc;       // gerçek şehirde sahte deniz yok (deniz uydu görüntüsünde)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); let h = this.height(T, x, z);
      if (TS === 1) h = h - 5 * smooth(20, 90, z) - 6 * smooth(40, 120, z) + (z > 70 ? -3 : 0);
      if (TS === 2) { const ch = Math.exp(-Math.pow((x * 0.6 + z * 0.8 + 5) / 14, 2)); h -= ch * 18; }
      if (real) { const wz = z - 60, dx = Math.max(Math.abs(x - rc[0]) - 75, 0), dz = Math.max(rc[1] - 60 - wz, wz - (rc[1] + 30), 0), w = 1 - smooth(0, 14, Math.hypot(dx, dz)); h = h * (1 - w) + 1.2 * w; }
      p.setY(i, h);
      const c = base.clone(); const ht = h;
      if (T.mtn && ht > T.mtn * 0.55) c.lerp(rock, clamp((ht - T.mtn * 0.55) / (T.mtn * 0.3), 0, 1));
      if (snowy || (T.snowline != null && ht > T.snowline + (T.mtn || 0) * 0.3)) c.lerp(snow, snowy ? 0.92 : clamp((ht - T.snowline - T.mtn * 0.3) / 6, 0, 1));
      if (ht < 0.4 && TS) c.lerp(sand, 0.8);
      const k = 0.92 + 0.08 * Math.sin(x * 0.7) * Math.cos(z * 0.6); c.multiplyScalar(k * (night ? 0.28 : 1));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 })); mesh.position.set(0, -4, -60); this.world.add(mesh); this.ground = mesh; this.T = T;
    if (TS) {
      const sg = new THREE.PlaneGeometry(size, size, 60, 60); sg.rotateX(-Math.PI / 2);
      const sm = new THREE.MeshStandardMaterial({ color: night ? '#0b1a33' : '#2d6fa6', roughness: 0.25, metalness: 0.35, transparent: true, opacity: 0.93 });
      const sea = new THREE.Mesh(sg, sm); sea.position.set(0, -4.2 - 0.8, -60); this.world.add(sea); this.fx.sea = sea; this.fx.seaBase = sg.attributes.position.array.slice();
    }
    // ağaçlar
    const rnd = this.rnd, nT = Math.round(260 * T.trees * (T.trees > 0 ? 1 : 0));
    if (nT > 0) {
      const g1 = new THREE.ConeGeometry(1.1, 3.6, 6), g2 = new THREE.CylinderGeometry(0.18, 0.22, 0.9, 5);
      const m1 = new THREE.MeshStandardMaterial({ color: night ? '#0d1a10' : T.treeCol, roughness: 0.9 }), m2 = new THREE.MeshStandardMaterial({ color: '#4a3a2a' });
      const I1 = new THREE.InstancedMesh(g1, m1, nT), I2 = new THREE.InstancedMesh(g2, m2, nT), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), pos = new THREE.Vector3(); let n = 0;
      for (let i = 0; i < nT * 3 && n < nT; i++) {
        const x = (rnd() - 0.5) * 300, z = -150 + rnd() * 190; let h = this.height(T, x, z + 60);
        if (real && Math.abs(x - rc[0]) < 80 && z > rc[1] - 65 && z < rc[1] + 35) continue;
        if (TS === 1) h = h - 5 * smooth(20, 90, z + 60) - 6 * smooth(40, 120, z + 60);
        if (TS === 2) { const ch = Math.exp(-Math.pow((x * 0.6 + (z + 60) * 0.8 + 5) / 14, 2)); h -= ch * 18; if (ch > 0.15) continue; }
        if (h < 0.6 || (T.snowline != null && h > T.snowline + T.mtn * 0.3)) continue;
        const sc = 0.8 + rnd() * 1.4; pos.set(x, h - 4 + 1.8 * sc, z); s.set(sc, sc, sc); mt.compose(pos, q, s); I1.setMatrixAt(n, mt);
        pos.set(x, h - 4 + 0.4 * sc, z); mt.compose(pos, q, s); I2.setMatrixAt(n, mt); n++;
      }
      I1.count = I2.count = n; this.world.add(I1, I2); this.fx.trees = [I1, I2];
    }
  }
  city(T, region, night, rnd, o) {
    const n = Math.round(150 * T.city); if (n < 6) return;
    const g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.MeshStandardMaterial({ color: night ? '#1b2234' : '#c9c4b8', roughness: 0.85 }), I = new THREE.InstancedMesh(g, m, n), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const cx = region === 'istanbul' ? 0 : -10, cz = region === 'istanbul' ? -52 : -46, win = [];
    let k = 0;
    for (let i = 0; i < n * 4 && k < n; i++) {
      const x = cx + (rnd() - 0.5) * 100 * Math.min(1.2, T.city), z = cz + (rnd() - 0.5) * 36;
      let h = this.height(T, x, z + 60);
      if (T.sea === 1) h = h - 5 * smooth(20, 90, z + 60) - 6 * smooth(40, 120, z + 60);
      if (T.sea === 2) { const ch = Math.exp(-Math.pow((x * 0.6 + (z + 60) * 0.8 + 5) / 14, 2)); if (ch > 0.12) continue; h -= ch * 18; }
      if (h < 0.7) continue;
      const w = 1.6 + rnd() * 2.4, hh = 2 + rnd() * (rnd() < 0.15 ? 11 : 5), d = 1.6 + rnd() * 2.4;
      p.set(x, h - 4 + hh / 2, z); s.set(w, hh, d); mt.compose(p, q, s); I.setMatrixAt(k, mt);
      I.setColorAt(k, new THREE.Color().setHSL(0.08 + rnd() * 0.06, 0.08 + rnd() * 0.12, night ? 0.1 + rnd() * 0.06 : 0.62 + rnd() * 0.22));
      if (night && rnd() < 0.55) win.push([x, h - 4 + 0.4 + rnd() * (hh - 0.8), z + d / 2 + 0.02]);
      k++;
    }
    I.count = k; this.world.add(I); this.fx.fake = [I];
    if (win.length) { const wg = new THREE.PlaneGeometry(0.34, 0.34), wm = new THREE.MeshBasicMaterial({ color: '#ffd98a' }), W = new THREE.InstancedMesh(wg, wm, win.length); win.forEach((a, i) => { mt.makeTranslation(a[0], a[1], a[2]); W.setMatrixAt(i, mt); }); this.world.add(W); this.fx.fake.push(W); }
  }
  /* Gerçek şehir: veri gelince sahne yeniden kurulur (yalnız 1M+ şehirler ve pilot yerler). 1 sahne birimi ≈ 5 m. */
  realCity(o, tok) {
    if (o.lat == null || o.lon == null) return;
    osmBuildings(o.lat, o.lon).then(list => { if (tok === this._tok && list && list.length) this.set(o); }).catch(() => {});
  }
  buildReal(list, T, region, night, rnd, o, snowy) {
    const U = 5, [cx, cz] = this._rc, L = 1.2, items = [];
    for (const b of list) {
      const pts = b.p.map(a => [cx + a[0] / U, cz - a[1] / U]); const f = pts[0], l = pts[pts.length - 1];
      if (f[0] === l[0] && f[1] === l[1]) pts.pop(); if (pts.length < 3) continue;
      let mx = 0, mz = 0; for (const a of pts) { mx += a[0]; mz += a[1]; } mx /= pts.length; mz /= pts.length;
      if (mz > cz + 30 || mz < cz - 60 || Math.abs(mx - cx) > 75) continue;
      items.push({ pts, mx, mz, h: b.h, d: (mx - cx) * (mx - cx) + (mz - cz) * (mz - cz) });
    }
    items.sort((a, c) => a.d - c.d); items.length = Math.min(items.length, 750);
    const pos = [], col = [], uv = [], cc = new THREE.Color(), V2 = THREE.Vector2, base = L - 4 - 0.3, FL = 2.56, BAY = 2.4;
    const tri = (a, b, c, r, g, bl) => { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let k = 0; k < 3; k++) { col.push(r, g, bl); uv.push(0.03, 0.03); } };
    for (const it of items) {
      const mh = it.h > 0 ? it.h : 6 + rnd() * 5, hh = clamp(mh / U, 0.9, 40), top = L - 4 + hh, pts = it.pts, n = pts.length;
      const night_k = night ? 0.45 : 1; cc.setHSL(0.07 + rnd() * 0.07, 0.1 + rnd() * 0.14, night ? 0.1 + rnd() * 0.06 : 0.66 + rnd() * 0.22);
      const wr = cc.r, wg = cc.g, wb = cc.b; let acc = 0;
      for (let i = 0; i < n; i++) {
        const a = pts[i], c = pts[(i + 1) % n], len = Math.hypot(c[0] - a[0], c[1] - a[1]), u0 = acc / BAY, u1 = (acc + len) / BAY, v1 = (top - base) / FL; acc += len;
        pos.push(a[0], base, a[1], c[0], base, c[1], c[0], top, c[1], a[0], base, a[1], c[0], top, c[1], a[0], top, a[1]);
        uv.push(u0, 0, u1, 0, u1, v1, u0, 0, u1, v1, u0, v1); for (let k = 0; k < 6; k++) col.push(wr, wg, wb);
      }
      if (n === 4 && mh <= 16) {                                                     // küçük binalar: kiremit çatı (köşeli yarım kırma)
        let q = pts; if (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) < Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) q = [q[1], q[2], q[3], q[0]];
        const m1 = [(q[1][0] + q[2][0]) / 2, (q[1][1] + q[2][1]) / 2], m3 = [(q[3][0] + q[0][0]) / 2, (q[3][1] + q[0][1]) / 2], dist = Math.hypot(m3[0] - m1[0], m3[1] - m1[1]) || 1, sh = Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1]), t = Math.min(0.45, sh * 0.5 / dist), rh = clamp(sh * 0.4, 0.5, 1.6);
        const R1 = [m1[0] + (m3[0] - m1[0]) * t, top + rh, m1[1] + (m3[1] - m1[1]) * t], R3 = [m3[0] + (m1[0] - m3[0]) * t, top + rh, m3[1] + (m1[1] - m3[1]) * t], C = i => [q[i][0], top, q[i][1]];
        cc.setHSL(0.03 + rnd() * 0.03, 0.5, night ? 0.09 : 0.34 + rnd() * 0.1); const r = cc.r, g = cc.g, b = cc.b;
        tri(C(0), C(1), R1, r, g, b); tri(C(0), R1, R3, r, g, b); tri(C(2), C(3), R3, r, g, b); tri(C(2), R3, R1, r, g, b); tri(C(1), C(2), R1, r, g, b); tri(C(3), C(0), R3, r, g, b);
      } else {                                                                       // düz çatı
        let idx = []; try { idx = THREE.ShapeUtils.triangulateShape(pts.map(a => new V2(a[0], a[1])), []); } catch (_) { idx = []; }
        const rk = night ? 0.7 : 0.8; for (const t3 of idx) tri([pts[t3[0]][0], top, pts[t3[0]][1]], [pts[t3[1]][0], top, pts[t3[1]][1]], [pts[t3[2]][0], top, pts[t3[2]][1]], wr * rk, wg * rk, wb * rk);
      }
    }
    if (pos.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.computeVertexNormals();
      const tx = windowTex(false, rnd), mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tx, roughness: 0.85, side: THREE.DoubleSide });
      if (night) { mat.emissiveMap = windowTex(true, rnd); mat.emissive = new THREE.Color('#ffffff'); mat.emissiveIntensity = 1.1; }
      this.world.add(new THREE.Mesh(g, mat));
    }
    this.satPatch(o, cx, cz, L, night, snowy, this._tok);
  }
  /* Zemin: uydu görüntüsü (Esri World Imagery) şehir alanına kaplanır, kenarları yumuşak solar. Görüntü gelmezse düz zemin kalır. */
  satPatch(o, cx, cz, L, night, snowy, tok) {
    const U = 5, x0 = cx - 75, x1 = cx + 75, z0 = cz - 60, z1 = cz + 30, kx = 111320 * Math.cos(o.lat * Math.PI / 180), ky = 110540;
    const lonW = o.lon + (x0 - cx) * U / kx, lonE = o.lon + (x1 - cx) * U / kx, latN = o.lat + (cz - z0) * U / ky, latS = o.lat + (cz - z1) * U / ky;
    const Z = 17, N = Math.pow(2, Z) * 256, mx = lo => (lo + 180) / 360 * N, my = la => (1 - Math.log(Math.tan(la * Math.PI / 180) + 1 / Math.cos(la * Math.PI / 180)) / Math.PI) / 2 * N;
    const px0 = mx(lonW), px1 = mx(lonE), py0 = my(latN), py1 = my(latS), W = 1280, sc = W / (px1 - px0), H = Math.round((py1 - py0) * sc);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d'), jobs = [];
    for (let ty = Math.floor(py0 / 256); ty <= Math.floor(py1 / 256); ty++) for (let tx = Math.floor(px0 / 256); tx <= Math.floor(px1 / 256); tx++) {
      jobs.push(new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { try { ctx.drawImage(im, (tx * 256 - px0) * sc, (ty * 256 - py0) * sc, 256 * sc + 1, 256 * sc + 1); res(1); } catch (_) { res(0); } }; im.onerror = () => res(0); im.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${Z}/${ty}/${tx}`; }));
    }
    Promise.all(jobs).then(r => {
      if (tok !== this._tok || !r.some(v => v)) return;
      if (snowy) { ctx.fillStyle = 'rgba(240,245,252,0.78)'; ctx.fillRect(0, 0, W, H); }
      ctx.globalCompositeOperation = 'destination-in'; ctx.save(); ctx.scale(1, H / W); const gr = ctx.createRadialGradient(W / 2, W / 2, W * 0.34, W / 2, W / 2, W * 0.5); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, W); ctx.restore();
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 1, color: night ? '#3b4663' : '#ffffff' }));
      m.position.set((x0 + x1) / 2, L - 4 + 0.05, (z0 + z1) / 2); m.renderOrder = 1; this.world.add(m);
    });
  }
  landmark(region, night, dx = 0) {
    const g = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: night ? '#3a3a44' : '#d8cfb8', roughness: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: night ? '#22232c' : '#8b8575', roughness: 0.8 }), gold = new THREE.MeshStandardMaterial({ color: '#d4a84a', metalness: 0.6, roughness: 0.35 });
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    if (region === 'izmir') {                                                    // Saat Kulesi (Konak) ve körfez kıyısı
      add(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 3.2, 8), stone), 0, 1.6, 0); add(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 12, 8), stone), 0, 9.2, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.4, 1.2, 8), dark), 0, 15.4, 0); add(new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.7, 3.2, 8), stone), 0, 17.6, 0);
      add(new THREE.Mesh(new THREE.ConeGeometry(2.4, 3.6, 8), new THREE.MeshStandardMaterial({ color: '#7a3b2a', roughness: 0.7 })), 0, 21, 0);
      const face = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), new THREE.MeshBasicMaterial({ map: clockTex(night) })); add(face, 0, 17.6, 2.05); const f2 = face.clone(); f2.rotation.y = Math.PI; add(f2, 0, 17.6, -2.05);
      g.position.set(-6 + dx, -3.5, -30); g.scale.setScalar(0.62);
    } else if (region === 'istanbul') {                                            // Galata Kulesi + Süleymaniye silüeti + Boğaz Köprüsü
      add(new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.4, 15, 14), stone), -12, 7.5, -18); add(new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.1, 1.2, 14), dark), -12, 15.4, -18);
      add(new THREE.Mesh(new THREE.ConeGeometry(3.3, 6, 14), new THREE.MeshStandardMaterial({ color: '#5a6a72', roughness: 0.6 })), -12, 19, -18);
      const dome = add(new THREE.Mesh(new THREE.SphereGeometry(5, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), stone), 12, 7, -26); add(new THREE.Mesh(new THREE.BoxGeometry(11, 7, 11), stone), 12, 3.5, -26);
      for (const [dx, dz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) { add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 17, 8), stone), 12 + dx, 8.5, -26 + dz); add(new THREE.Mesh(new THREE.ConeGeometry(0.75, 3, 8), dark), 12 + dx, 18.5, -26 + dz); }
      const br = new THREE.Group(); const dk = new THREE.Mesh(new THREE.BoxGeometry(120, 0.6, 3), dark); dk.position.y = 7; br.add(dk);
      for (const x of [-34, 34]) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.4, 26, 1.8), stone); t.position.set(x, 13, 0); br.add(t); }
      const pts = []; for (const x of [-34, 34]) for (let i = -8; i <= 8; i++) { pts.push(new THREE.Vector3(x, 25, 0), new THREE.Vector3(x + i * 3.6, 7.3, 0)); }
      br.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: night ? '#8a93a8' : '#e8e8e8' })));
      br.position.set(8, -0.5, -78); br.rotation.y = 0.42; g.add(br);
      g.position.set(dx, -3.5, -4); g.scale.setScalar(0.8);
    } else if (region === 'ankara') {                                              // Atakule
      add(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.8, 36, 12), stone), 0, 18, 0); add(new THREE.Mesh(new THREE.SphereGeometry(5.4, 20, 14), new THREE.MeshStandardMaterial({ color: night ? '#26324a' : '#9db6c9', metalness: 0.5, roughness: 0.3 })), 0, 40, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 14, 6), dark), 0, 52, 0);
      g.position.set(dx, -3.5, -50); g.scale.setScalar(0.62);
    }
    this.world.add(g);
  }
  clouds(S, night, rnd, cover, wind) {
    const n = Math.round(clamp(cover, 0, 1) * 46) + 2, tex = cloudTex(), grp = new THREE.Group(); this.fx.clouds = [];
    const base = new THREE.Color(night ? '#27304a' : '#ffffff').lerp(new THREE.Color(night ? '#10131c' : '#4a525e'), S.gray);
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: base.clone().multiplyScalar(0.9 + rnd() * 0.15), transparent: true, opacity: 0.55 + rnd() * 0.4, depthWrite: false, fog: false }));
      const w = 70 + rnd() * 90; sp.scale.set(w, w * (0.38 + rnd() * 0.2), 1); sp.position.set((rnd() - 0.5) * 520, 50 + rnd() * 70 - S.gray * 18, -70 - rnd() * 340); sp.userData.v = 0.5 + rnd() * 1.1; grp.add(sp); this.fx.clouds.push(sp);
    }
    this.world.add(grp);
  }
  sunDisc(dusk) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: dusk ? '#ffb070' : '#fff1c4', transparent: true, depthWrite: false, fog: false })); sp.scale.set(90, 90, 1); sp.position.set(70, dusk ? 38 : 120, -420); this.world.add(sp);
  }
  stars(rnd, cl) {
    const n = Math.round(500 * (1 - cl * 0.9)), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, e = 0.12 + rnd() * 1.3, r = 500; pos[i * 3] = Math.cos(a) * Math.cos(e) * r; pos[i * 3 + 1] = Math.sin(e) * r; pos[i * 3 + 2] = -Math.abs(Math.sin(a) * Math.cos(e) * r) - 20; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.world.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#dfe8ff', transparent: true, depthWrite: false, fog: false })); moon.scale.set(34, 34, 1); moon.position.set(-90, 130, -420); this.world.add(moon);
  }
  precip(rain, snow, thunder, o) {
    this.fx.p = null;
    const intensity = rain === 2 ? 1 : rain === 1 ? 0.55 : 0, sn = snow === 2 ? 1 : snow === 1 ? 0.5 : 0;
    const hail = thunder && !rain && !snow;
    if (intensity > 0 || sn > 0 || hail) {
      const n = Math.round(1800 * Math.max(intensity, sn, hail ? 0.7 : 0)), pos = new Float32Array(n * 6), seed = this.rnd;
      for (let i = 0; i < n; i++) { const x = (seed() - 0.5) * 200, y = seed() * 80 - 10, z = -seed() * 170 + 20; pos.set([x, y, z, x, y, z], i * 6); }
      const mode = hail ? 'hail' : (sn >= intensity ? 'snow' : 'rain');
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (mode === 'rain') { const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#b5d2ee', transparent: true, opacity: 0.5, fog: true })); this.world.add(l); this.fx.p = { l, n, mode, sp: 70 + 50 * intensity }; }
      else { const p = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos.filter((_, i) => i % 6 < 3), 3)), new THREE.PointsMaterial({ color: '#ffffff', size: mode === 'hail' ? 0.9 : 0.8, transparent: true, opacity: 0.9, sizeAttenuation: true })); this.world.add(p); this.fx.p = { l: p, n, mode, sp: mode === 'hail' ? 60 : 9 }; }
    }
    this.thunder = !!thunder;
  }
  tick() {
    const now = performance.now(), dt = Math.min((now - this.t0) / 1000, 0.05); this.t0 = now; this.t += dt; this.camT = (this.camT || 0) + dt;
    const a = this.camT * 0.05; if (this._real) { const [rx, rz] = this._rc; this.cam.position.set(rx + Math.sin(a) * 16, 19 + Math.sin(a * 0.7) * 1.5, rz + 62 + Math.cos(a * 0.8) * 3); this.cam.lookAt(rx + Math.sin(a) * 6, 1, rz - 12); } else { this.cam.position.set(Math.sin(a) * 9, 7 + Math.sin(a * 0.7) * 1.3, 24 + Math.cos(a * 0.8) * 3); this.cam.lookAt(Math.sin(a) * 4, 7, -70); }
    const f = this.fx || {};
    if (f.clouds) for (const c of f.clouds) { c.position.x += c.userData.v * dt * (2 + this.wind * 10); if (c.position.x > 280) c.position.x = -280; }
    if (f.sea) { const p = f.sea.geometry.attributes.position, b = f.seaBase; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(b[i * 3] * 0.12 + this.t * 1.2) * 0.35 * (0.6 + this.wind) + Math.cos(b[i * 3 + 2] * 0.1 + this.t) * 0.3 * (0.6 + this.wind)); p.needsUpdate = true; }
    if (f.p) {
      const P = f.p, p = P.l.geometry.attributes.position, arr = p.array, sw = this.wind * 18;
      if (P.mode === 'rain') for (let i = 0; i < P.n; i++) { const k = i * 6; let y = arr[k + 1] - P.sp * dt; if (y < -12) y += 90; const x = arr[k] + sw * dt * 0.4; arr[k] = arr[k + 3] = x > 100 ? -100 : x; arr[k + 1] = y; arr[k + 4] = y + 1.7; }
      else for (let i = 0; i < P.n; i++) { const k = i * 3; let y = arr[k + 1] - P.sp * dt; if (y < -12) y += 90; arr[k] += (P.mode === 'snow' ? Math.sin(this.t + i) * 1.4 + sw * 0.5 : sw * 0.3) * dt; arr[k + 1] = y; if (arr[k] > 100) arr[k] = -100; }
      p.needsUpdate = true;
    }
    // şimşek
    if (this.thunder) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) { this.boltT = 0.28; this.nextBolt = 2 + Math.random() * 5; this.makeBolt(); }
      if (this.boltT > 0) { this.boltT -= dt; this.flash.intensity = 4200 * Math.max(0, Math.sin(this.boltT * 30) * 0.5 + 0.5) * (this.boltT / 0.28); if (this.bolt) this.bolt.visible = this.boltT > 0.05; } else { this.flash.intensity = 0; if (this.bolt) this.bolt.visible = false; }
    } else this.flash.intensity = 0;
    this.r.render(this.scene, this.cam);
  }
  makeBolt() {
    if (this.bolt) { this.world.remove(this.bolt); this.bolt.geometry.dispose(); }
    let x = (Math.random() - 0.5) * 90, y = 70, z = -80 - Math.random() * 60; const pts = [new THREE.Vector3(x, y, z)];
    while (y > 0) { y -= 5 + Math.random() * 6; x += (Math.random() - 0.5) * 9; pts.push(new THREE.Vector3(x, y, z)); }
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#eaf1ff', fog: false })); this.bolt = l; this.world.add(l); this.flash.position.set(x, 50, z + 15);
  }
  dispose() { this.r.setAnimationLoop(null); removeEventListener('resize', this._rz); this.r.dispose(); }
}

function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function cloudTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 16; i++) { const px = 40 + r() * 176, py = 64 + (r() - 0.5) * 30, rad = 22 + r() * 30, g = x.createRadialGradient(px, py, 0, px, py, rad); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.85)'); g.addColorStop(0.5, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function clockTex(night) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = night ? '#f5e7b0' : '#f4efe0'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.strokeStyle = '#2a2a2a'; x.lineWidth = 4; x.stroke();
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.beginPath(); x.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50); x.lineTo(64 + Math.sin(a) * 58, 64 - Math.cos(a) * 58); x.stroke(); }
  x.lineWidth = 5; x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 28); x.stroke(); x.beginPath(); x.moveTo(64, 64); x.lineTo(92, 74); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
