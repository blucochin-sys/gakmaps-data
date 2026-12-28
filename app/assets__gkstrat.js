/* GakMaps · Stratejik harita: canlı katmanların (uçak, gemi, istasyon, deprem, virüs) ortak altlığı.
   Kara ve deniz tabanı yüksekliği: AWS Terrain Tiles (Terrarium; SRTM, GMTED, ETOPO1). Kıyı, sınır, yerleşim, yol, havalimanı: OpenStreetMap (ODbL) / OpenFreeMap / OpenMapTiles.
   Hava haritasının iki MapLibre tuvalini kullanır, kapanınca eski görünümü olduğu gibi geri verir. */
(function () {
  'use strict';
  const M = () => (typeof map !== 'undefined' ? map : null), GL = () => (typeof GLB !== 'undefined' ? GLB : null), MOB = () => innerWidth <= 760;
  const DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/';
  const TON = 'AD2AE5AF5AG5AI1AL3AM0AO4AR2AS0AT4AU4AW4AX2AZ4BA4BB3BD0BE4BF2BG3BH1BI5BJ4BL1BM0BN5BO0BR4BS5BT2BW1BY3BZ4CA0CD1CF5CG2CH5CI3CK3CL1CM1CN0CO3CR3CU1CV2CW1CY4CZ1DE3DJ3DK2DM0DO5DZ3EC4EE3EG1EH5ER1ES0ET0FI4FJ5FK4FM2FO0FR1GA0GB3GD0GE3GG4GH5GL3GM1GN5GQ4GR0GS0GT2GU5GW0GY5HK4HM5HN3HR0HT3HU3ID0IE5IL5IM4IN4IO1IQ2IR1IS5IT2JE5JM4JO3JP4KE5KG1KH2KI3KM1KN3KP3KR4KW3KY5KZ5LA3LB1LC4LI0LK0LR2LS3LT4LU0LV5LY0MA1MC5MD2ME1MF2MG2MH3MK4ML1MM5MN1MO2MP4MR4MS2MT0MU0MV1MW4MX0MY2MZ0NA0NC3NE5NF0NG0NI2NL2NO5NP1NR4NU2NZ1OM3PA0PE5PF2PG5PH5PK2PL0PM1PN3PR2PS4PT2PW0PY5QA0RO1RS5RU2RW4SA4SB3SC3SD2SE1SG3SH2SI1SK2SL0SM5SN2SO1SR3SS4ST4SV5SX0SY0SZ1TC1TD3TF4TG1TH1TJ3TL1TM4TN4TO2TR5TT5TW2TZ3UA4UG2US3UY3UZ0VA0VC2VE0VG3VI1VN5VU1WF0WS1XK2YE2ZA5ZM2ZW4', RENK = ['#6d93c4', '#c79a63', '#74ab78', '#b57aa0', '#b3ad62', '#5fb0ad'];
  const US = new Set(); let act = 0, rel = 0, kur = null, old = null, W = null, VAL = {}, MRK = {}, tintO = 1, air = 0;

  /* ---------- yükseklik karosu -> renk ---------- */
  const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const ramp = (P, e) => { let i = 1; while (i < P.length - 1 && e > P[i][0]) i++; const a = P[i - 1], b = P[i], t = Math.max(0, Math.min(1, (e - a[0]) / (b[0] - a[0]))), A = hx(a[1]), B = hx(b[1]); return [0, 1, 2].map(k => Math.round(A[k] + (B[k] - A[k]) * t)); };
  const KARA = [[-50, '#26333f'], [120, '#2a3844'], [500, '#33424d'], [1100, '#414f59'], [1900, '#525f67'], [2900, '#69757b'], [4300, '#8b9599'], [6200, '#b9c0c3']];
  const DENIZ = [[-9000, '#030913'], [-6000, '#061021'], [-4200, '#081930'], [-2600, '#0b2340'], [-1200, '#0f2f52'], [-300, '#133a62'], [-90, '#184771'], [-25, '#1d527f'], [-2, '#225d8c']];
  const LK = new Uint8Array(16000 * 3), LD = new Uint8Array(16000 * 4);
  for (let i = 0; i < 16000; i++) { const e = i - 9200; LK.set(ramp(KARA, e), i * 3); LD.set(ramp(DENIZ, e), i * 4); LD[i * 4 + 3] = e > -4 ? 0 : e < -16 ? 255 : Math.round((-4 - e) / 12 * 255); }
  /* deniz seviyesinin altındaki karalar deniz sanılmasın: Lut havzası, Katara, Turfan, Danakil, Ölüm Vadisi, Salton */
  const CUKUR = [[34.9, 30.3, 36.1, 33.2], [25.8, 28.3, 30, 30.8], [87.8, 42, 90.8, 43.6], [39.6, 12.8, 42, 15.2], [-117.6, 35.4, -116, 37.2], [-116.6, 32.4, -115, 34]];
  /* alçak kıyı ovaları (Hazar çevresi, Hollanda): yalnızca derin yerler boyanır */
  const OVA = [[45.5, 36.3, 55.5, 49.5], [3.2, 51, 7.4, 53.8]];
  const kas = new Map();
  function dem(z, x, y) {
    const k = z + '/' + x + '/' + y; let p = kas.get(k); if (p) return p;
    p = fetch(DEM + k + '.png').then(r => { if (!r.ok) throw new Error('dem ' + r.status); return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(im => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, 256, 256).data, o = new Uint16Array(65536);
      for (let i = 0, j = 0; i < 65536; i++, j += 4) { const e = d[j] * 256 + d[j + 1] + (d[j + 2] >> 7) - 32768 + 9200; o[i] = e < 0 ? 0 : e > 15999 ? 15999 : e; } return o; });
    kas.set(k, p); p.catch(() => kas.delete(k)); if (kas.size > 90) kas.delete(kas.keys().next().value); return p;
  }
  async function karo(u) {
    const [t, z, x, y] = /gs(\w):\/\/(\d+)\/(\d+)\/(\d+)/.exec(u).slice(1), o = await dem(z, x, y), I = new ImageData(256, 256), d = I.data, n = 2 ** z;
    if (t === 'k') for (let i = 0, j = 0; i < 65536; i++, j += 4) { const q = o[i] * 3; d[j] = LK[q]; d[j + 1] = LK[q + 1]; d[j + 2] = LK[q + 2]; d[j + 3] = 255; }
    else {
      for (let i = 0, j = 0; i < 65536; i++, j += 4) { const q = o[i] * 4; d[j] = LD[q]; d[j + 1] = LD[q + 1]; d[j + 2] = LD[q + 2]; d[j + 3] = LD[q + 3]; }
      let kis = 0; const lon = q => q / n * 360 - 180, lat = q => Math.atan(Math.sinh(Math.PI * (1 - 2 * q / n))) * 180 / Math.PI, a = lon(+x), b = lon(+x + 1), t1 = lat(+y), t0 = lat(+y + 1);
      for (const C of CUKUR.concat(OVA)) { kis = OVA.includes(C); if (C[2] < a || C[0] > b || C[3] < t0 || C[1] > t1) continue; for (let r = 0; r < 256; r++) { const la = lat(+y + r / 256); if (la < C[1] || la > C[3]) continue; const i0 = Math.max(0, Math.floor((C[0] - a) / (b - a) * 256)), i1 = Math.min(256, Math.ceil((C[2] - a) / (b - a) * 256)); for (let i = i0; i < i1; i++) { const u = r * 256 + i, e = o[u] - 9200; if (!kis || e > -60) d[u * 4 + 3] = 0; else if (e > -110) d[u * 4 + 3] = Math.round((-60 - e) / 50 * 255); } } }
    }
    return { data: await createImageBitmap(I) };
  }

  /* ---------- yazılar ---------- */
  let rn = null; try { rn = new Intl.DisplayNames(['tr'], { type: 'region' }); } catch (_) {}
  const KISA = { CD: 'KONGO DC', CG: 'KONGO', US: 'ABD', GB: 'BİRLEŞİK KRALLIK', AE: 'BAE', CF: 'ORTA AFRİKA C.', BA: 'BOSNA-HERSEK', CZ: 'ÇEKYA', DO: 'DOMİNİK C.', PS: 'FİLİSTİN', MK: 'K. MAKEDONYA', SJ: 'SVALBARD', PG: 'PAPUA YENİ GİNE', TF: '', AQ: 'ANTARKTİKA', HK: '', MO: '' };
  const DNZ = [['Atlas Okyanusu', 30, -42, 3], ['Atlas Okyanusu', -24, -14, 3], ['Pasifik Okyanusu', 26, -150, 3], ['Pasifik Okyanusu', -24, -125, 3], ['Pasifik Okyanusu', 18, 165, 3], ['Hint Okyanusu', -16, 80, 3], ['Arktik Okyanusu', 83, 10, 2], ['Güney Okyanusu', -62, 105, 2], ['Güney Okyanusu', -62, -100, 2], ['Akdeniz', 34.4, 18.4, 2], ['Karadeniz', 43.3, 34.3, 2], ['Kuzey Denizi', 56.2, 3.2, 1], ['Norveç Denizi', 67.5, 2, 1], ['Barents Denizi', 74, 38, 1], ['Baltık Denizi', 56.6, 18.6, 1], ['Hazar Denizi', 41.6, 50.8, 1], ['Kızıldeniz', 20.6, 38.4, 1], ['Umman Denizi', 15.5, 63.5, 2], ['Bengal Körfezi', 14.5, 88, 2], ['Güney Çin Denizi', 14, 114, 2], ['Doğu Çin Denizi', 29, 125, 1], ['Japon Denizi', 40, 134.8, 1], ['Filipin Denizi', 19, 131, 2], ['Karayip Denizi', 15, -74.5, 2], ['Meksika Körfezi', 25, -90.5, 2], ['Hudson Körfezi', 59.5, -85.5, 2], ['Bering Denizi', 58, -178, 2], ['Mercan Denizi', -17, 155, 2], ['Tasman Denizi', -39, 160, 2], ['Ege Denizi', 38.6, 25.1, 0], ['Adriyatik Denizi', 42.8, 15.6, 0], ['Basra Körfezi', 26.7, 51.6, 0], ['Aden Körfezi', 12.3, 48, 0], ['Tiren Denizi', 39.8, 12.3, 0], ['Biskay Körfezi', 45.2, -5, 1], ['Gine Körfezi', 1.5, 3.5, 1], ['Mozambik Kanalı', -18.5, 41, 1], ['Labrador Denizi', 58, -53, 1], ['Marmara', 40.7, 28.2, 0]];
  function alan(o) { let A = 0; for (const r of o.r) { let x = r[0], y = r[1], s = 0; const c = Math.cos(o.p[1] * Math.PI / 180); for (let i = 2; i < r.length; i += 2) { const nx = x + r[i], ny = y + r[i + 1]; s += (x * ny - nx * y); x = nx; y = ny; } A = Math.max(A, Math.abs(s) / 800 * c); } return A; }
  function yazi() {
    const F = []; if (W) for (const c in W) { const n = KISA[c] != null ? KISA[c] : (rn ? rn.of(c) : c).toLocaleUpperCase('tr'); if (!n) continue; const a = W[c].al || (W[c].al = alan(W[c])), v = VAL[c], p = { c, n, a: Math.sqrt(a), m: MRK[c] || 0, k: (v || MRK[c] ? 0 : 1e4) - a }; if (v) p.v = v; F.push({ type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: W[c].p } }); }
    return { type: 'FeatureCollection', features: F };
  }
  const izgara = d => { const L = []; for (let x = -180; x <= 180; x += d) { const q = []; for (let y = -80; y <= 84; y += 4) q.push([x, y]); L.push(q); } for (let y = -75; y <= 80; y += d) L.push([[-180, y], [-90, y], [0, y], [90, y], [180, y]]); return { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: L } }; };

  /* ---------- katmanlar ---------- */
  const Z = (...a) => ['interpolate', ['linear'], ['zoom'], ...a];
  async function hazir() {
    if (kur) return kur;
    return kur = (async () => {
      const t0 = Date.now(); while (!(GL() && GL().on && GL().maps[1])) { if (Date.now() - t0 > 25000) throw new Error('gl yok'); await new Promise(q => setTimeout(q, 120)); }
      try { maplibregl.addProtocol('gsk', q => karo(q.url)); maplibregl.addProtocol('gsd', q => karo(q.url)); } catch (_) {}
      const [b, o] = GL().maps, sty = o.getStyle(), src = Object.keys(sty.sources).find(k => sty.sources[k].type === 'vector'), fs = new Set(JSON.stringify(sty.layers).match(/Noto Sans[^"]*/g) || []), KL = ['Noto Sans Bold'], NR = ['Noto Sans Regular'], IT = [fs.has('Noto Sans Italic') ? 'Noto Sans Italic' : 'Noto Sans Regular'], nm = ['match', ['coalesce', ['get', 'name:tr'], ''], 'Böğürtlen', 'Podgorica', '', ['coalesce', ['get', 'name:latin'], ['get', 'name']], ['get', 'name:tr']];
      old = { b: b.getStyle().layers.filter(l => !/^(vz|gs)/.test(l.id)).map(l => [l.id, (l.layout || {}).visibility || 'visible']), o: sty.layers.map(l => [l.id, (l.layout || {}).visibility || 'visible']) };
      const ts = MOB() ? 512 : 256, bf = b.getLayer('water') ? 'water' : undefined, V = { visibility: 'none' };
      b.addSource('gs-k', { type: 'raster', tiles: ['gsk://{z}/{x}/{y}'], tileSize: ts, maxzoom: 11 }); b.addSource('gs-d', { type: 'raster', tiles: ['gsd://{z}/{x}/{y}'], tileSize: ts, maxzoom: 9 });
      b.addLayer({ id: 'gs-kara', type: 'raster', source: 'gs-k', layout: V, paint: { 'raster-fade-duration': 0, 'raster-opacity': 1 } }, bf);
      b.addLayer({ id: 'gs-deniz', type: 'raster', source: 'gs-d', layout: V, paint: { 'raster-fade-duration': 0 } });
      b.addLayer({ id: 'gs-deniz2', type: 'raster', source: 'gs-d', layout: V, paint: { 'raster-fade-duration': 0, 'raster-opacity': Z(2, .1, 4, .3, 6, .62, 9, .85) } });
      b.addLayer({ id: 'gs-nehir', type: 'line', source: src, 'source-layer': 'waterway', minzoom: 5.5, filter: ['==', ['get', 'class'], 'river'], layout: V, paint: { 'line-color': '#2b5f8f', 'line-width': Z(5.5, .5, 9, 1.4, 14, 4), 'line-opacity': .8 } });
      b.addLayer({ id: 'gs-yol', type: 'line', source: src, 'source-layer': 'transportation', minzoom: 6.5, filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]], layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'class'], 'motorway', '#a98d5b', '#6d7f92'], 'line-width': Z(6.5, .5, 10, 1.5, 14, 4), 'line-opacity': Z(6.5, .25, 9, .7) } });
      b.addLayer({ id: 'gs-sokak', type: 'line', source: src, 'source-layer': 'transportation', minzoom: 11, filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary', 'minor', 'service', 'rail']]], layout: V, paint: { 'line-color': '#55677a', 'line-width': Z(11, .5, 15, 2.5), 'line-opacity': .7 } });
      b.addLayer({ id: 'gs-pist', type: 'line', source: src, 'source-layer': 'aeroway', minzoom: 9, filter: ['in', ['get', 'class'], ['literal', ['runway', 'taxiway']]], layout: V, paint: { 'line-color': '#c9d6e4', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, .8, 14, ['match', ['get', 'class'], 'runway', 12, 3]], 'line-opacity': .85 } });
      b.addLayer({ id: 'gs-bina', type: 'fill', source: src, 'source-layer': 'building', minzoom: 13.5, layout: V, paint: { 'fill-color': '#4a5a69', 'fill-opacity': .7 } });

      o.addSource('gs-iz', { type: 'geojson', data: izgara(15) }); o.addSource('gs-ad', { type: 'geojson', data: yazi() });
      o.addSource('gs-dn', { type: 'geojson', data: { type: 'FeatureCollection', features: DNZ.map(q => ({ type: 'Feature', properties: { n: q[0], s: q[3] }, geometry: { type: 'Point', coordinates: [q[2], q[1]] } })) } });
      const A = l => { l.layout = Object.assign({ visibility: 'none' }, l.layout); o.addLayer(l); }, bn = { source: src, 'source-layer': 'boundary' }, u2 = ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], oc = ['==', ['get', 'class'], 'ocean'];
      A({ id: 'gs-iz', type: 'line', source: 'gs-iz', paint: { 'line-color': '#9cc3e8', 'line-opacity': .09, 'line-width': 1 } });
      A({ id: 'gs-kp', type: 'line', source: src, 'source-layer': 'water', filter: oc, paint: { 'line-color': '#5db4f2', 'line-opacity': Z(1, .16, 4, .2, 7, .2, 10, .28), 'line-width': Z(1, 4, 5, 6, 10, 11), 'line-blur': Z(1, 3, 5, 5, 10, 9) } });
      A({ id: 'gs-ky', type: 'line', source: src, 'source-layer': 'water', filter: ['match', ['get', 'class'], ['ocean', 'lake'], true, false], layout: { 'line-join': 'round' }, paint: { 'line-color': '#a9d0ee', 'line-opacity': ['interpolate', ['linear'], ['zoom'], 1, ['match', ['get', 'class'], 'lake', .2, .5], 6, ['match', ['get', 'class'], 'lake', .3, .62], 10, .85], 'line-width': Z(1, .45, 5, .7, 10, 1.4) } });
      A({ id: 'gs-il', type: 'line', ...bn, minzoom: 3.6, filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#dbe6f2', 'line-opacity': Z(3.6, .1, 6, .34), 'line-width': Z(4, .6, 9, 1.2), 'line-dasharray': [4, 3] } });
      A({ id: 'gs-s1', type: 'line', ...bn, filter: u2, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#060c16', 'line-opacity': .62, 'line-width': Z(1, 2.2, 4, 4.6, 8, 7.5), 'line-blur': 1 } });
      A({ id: 'gs-s2', type: 'line', ...bn, filter: ['all', u2, ['!=', ['get', 'disputed'], 1]], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#f3e7c6', 'line-opacity': .92, 'line-width': Z(1, .6, 4, 1.25, 8, 2.2) } });
      A({ id: 'gs-s3', type: 'line', ...bn, filter: ['all', u2, ['==', ['get', 'disputed'], 1]], paint: { 'line-color': '#f3e7c6', 'line-opacity': .85, 'line-width': Z(1, .6, 4, 1.2, 8, 2), 'line-dasharray': [3, 2] } });
      A({ id: 'gs-dn', type: 'symbol', source: 'gs-dn', maxzoom: 8, filter: ['>=', ['get', 's'], ['step', ['zoom'], 3, 1.4, 2, 2.8, 1, 3.8, 0]], layout: { 'text-field': ['get', 'n'], 'text-font': IT, 'text-size': ['interpolate', ['linear'], ['zoom'], 1, ['+', 8.5, ['*', 1.2, ['get', 's']]], 5, ['+', 14, ['*', 3, ['get', 's']]]], 'text-letter-spacing': .22, 'text-max-width': 7, 'text-padding': 6 }, paint: { 'text-color': '#7fb0dc', 'text-opacity': .85, 'text-halo-color': 'rgba(4,12,24,.7)', 'text-halo-width': 1 } });
      const hal = { 'text-halo-color': 'rgba(4,9,17,.92)', 'text-halo-width': 1.7, 'text-halo-blur': .3 }, sq = ['get', 'rank'];
      const kent = (id, f, mn, mxz, sz, fnt, extra) => { A({ id: id + 'n', type: 'circle', source: src, 'source-layer': 'place', minzoom: mn, maxzoom: mxz, filter: f, paint: { 'circle-radius': extra ? Z(2, 2.2, 7, 4) : Z(3, 1.5, 8, 2.8), 'circle-color': extra ? '#ffd66b' : '#e8eef6', 'circle-stroke-color': '#07101c', 'circle-stroke-width': 1.4 } }); A({ id, type: 'symbol', source: src, 'source-layer': 'place', minzoom: mn, maxzoom: mxz, filter: f, layout: { 'text-field': nm, 'text-font': fnt, 'text-size': sz, 'text-variable-anchor': ['bottom', 'top', 'right', 'left'], 'text-radial-offset': .55, 'text-max-width': 8, 'text-padding': 5, 'symbol-sort-key': sq }, paint: { 'text-color': extra ? '#fff0c4' : '#dfe8f3', ...hal } }); };
      const cl = (...a) => ['match', ['get', 'class'], a, true, false], cap = ['==', ['get', 'capital'], 2], ncap = ['!=', ['coalesce', ['get', 'capital'], 0], 2];
      A({ id: 'gs-hv', type: 'symbol', source: src, 'source-layer': 'aerodrome_label', minzoom: 5.2, filter: ['all', ['has', 'iata'], ['match', ['get', 'class'], ['international', 'public', 'military', 'regional'], true, false]], layout: { 'text-field': ['step', ['zoom'], ['get', 'iata'], 8.5, ['concat', ['get', 'iata'], '\n', nm]], 'text-font': KL, 'text-size': 11, 'text-padding': 8, 'text-max-width': 9 }, paint: { 'text-color': '#8fd0ff', ...hal } });
      kent('gs-ky3', cl('village', 'suburb'), 9.5, 24, Z(9.5, 11, 14, 14), NR); kent('gs-ky2', cl('town'), 7, 24, Z(7, 11, 12, 15), NR); kent('gs-kn2', ['all', cl('city'), ncap], 4.9, 24, Z(5, 11, 10, 17), NR); kent('gs-kn1', ['all', cl('city'), ncap, ['<=', sq, 3]], 3.5, 4.9, Z(3.5, 10.5, 5, 12), NR); kent('gs-bs', cap, 2.7, 24, Z(2.7, 10.5, 6, 14, 10, 19), KL, 1);
      A({ id: 'gs-ul', type: 'symbol', source: 'gs-ad', maxzoom: 7.2, filter: ['any', ['has', 'v'], ['>=', ['get', 'a'], ['step', ['zoom'], 16, 1, 9, 1.8, 5, 2.5, 3, 3.2, 1.6, 4, .4, 5, 0]]], layout: { 'text-field': ['case', ['has', 'v'], ['format', ['get', 'n'], { 'font-scale': .82 }, '\n', {}, ['get', 'v'], { 'font-scale': 1.25, 'text-color': '#ffffff' }], ['get', 'n']], 'text-font': KL, 'text-letter-spacing': .13, 'text-max-width': 8, 'text-line-height': 1.15, 'text-padding': 3, 'symbol-sort-key': ['get', 'k'], 'text-size': ['interpolate', ['linear'], ['zoom'], 1, ['interpolate', ['linear'], ['get', 'a'], 0, 7.5, 30, 11], 4, ['interpolate', ['linear'], ['get', 'a'], 0, 10, 10, 14, 30, 22], 7, ['interpolate', ['linear'], ['get', 'a'], 0, 14, 10, 24]], 'text-offset': ['case', ['>', ['get', 'm'], 0], ['literal', [0, 2]], ['literal', [0, 0]]] }, paint: { 'text-color': '#eef3f8', 'text-opacity': Z(5.6, 1, 7.1, .25), ...hal } });
    })().catch(e => { console.warn('stratejik harita', e && e.message || e); kur = null; throw e; });
  }
  const vis = (m, id, v) => { try { if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none'); } catch (_) {} };
  const pn = (m, id, k, v) => { try { m.setPaintProperty(id, k, v); } catch (_) {} };
  function sinif(v) { const e = M().getContainer(); if (e.classList.contains('strat') === !!v) return; e.classList.toggle('strat', !!v); document.body.classList.toggle('strat', !!v); if (v) try { dropOfflineBase(); } catch (_) {} M().fire('resize'); }
  function uygula() {
    const want = US.size > 0 && !rel;
    if (want) hazir().then(() => { if (!(US.size && !rel)) return; if (!act) { act = 1; gec(1); } sinif(1); ince(); }).catch(() => {});
    else { if (act) { act = 0; gec(0); } if (M()) sinif(0); }
  }
  let pr = null;
  function gec(v) {
    const [b, o] = GL().maps;
    if (v) { pr = { bg: b.getPaintProperty('background', 'background-color'), w: b.getPaintProperty('water', 'fill-color'), h: ['hillshade-shadow-color', 'hillshade-highlight-color', 'hillshade-accent-color', 'hillshade-exaggeration'].map(k => [k, b.getPaintProperty('gk-hill', k)]) }; pn(b, 'background', 'background-color', '#2a3844'); pn(b, 'water', 'fill-color', '#225d8c'); }
    else if (pr) { pn(b, 'background', 'background-color', pr.bg); pn(b, 'water', 'fill-color', pr.w); pr.h.forEach(q => pn(b, 'gk-hill', q[0], q[1])); try { b.moveLayer('gk-hill', 'water'); } catch (_) {} }
    for (const [id, q] of old.b) if (!/^(background|water|gk-hill)$/.test(id)) vis(b, id, !v && q === 'visible');
    for (const [id, q] of old.o) vis(o, id, !v && q === 'visible');
    for (const l of b.getStyle().layers) if (/^gs/.test(l.id)) vis(b, l.id, v); for (const l of o.getStyle().layers) if (/^gs/.test(l.id)) vis(o, l.id, v);
    if (v) kabart(); else { try { glbApply(); } catch (_) {} }
  }
  function kabart() { const b = GL().maps[0]; try { b.moveLayer('gk-hill'); for (const q of ['gs-deniz2', 'gs-nehir', 'gs-yol', 'gs-sokak', 'gs-pist', 'gs-bina']) b.moveLayer(q); } catch (_) {} pn(b, 'gk-hill', 'hillshade-shadow-color', '#01050c'); pn(b, 'gk-hill', 'hillshade-highlight-color', '#d5e4f2'); pn(b, 'gk-hill', 'hillshade-accent-color', '#02060d'); pn(b, 'gk-hill', 'hillshade-exaggeration', Z(0, .22, 3, .42, 6, .55, 10, .6, 13, .4)); }
  function ince() { const [b, o] = GL().maps; if (b.getLayer('gs-ton')) pn(b, 'gs-ton', 'fill-opacity', tintO ? Z(3, .3, 5.5, .2, 7.5, 0) : Z(3, .07, 6, 0)); vis(o, 'gs-hv', air); for (const q of ['gs-kn1', 'gs-kn1n']) vis(o, q, tintO); for (const q of ['gs-bs', 'gs-bsn']) try { o.setLayerZoomRange(q, tintO ? 2.7 : 4.2, 24); } catch (_) {} }

  const css = document.createElement('style');
  css.textContent = `#map.strat #glbase,#map.strat #glover{display:block!important}#map.strat .base-tiles,#map.strat .hi-tiles,#map.strat .label-tiles,#map.strat canvas.world-lines,#map.strat .leaflet-weather-pane,#map.strat .leaflet-relief-pane,#map.strat .leaflet-iso-pane,#map.strat .leaflet-labels-pane,.strat #windParticles,.strat #windParticlesGL,.strat #scale,.strat #legend,.strat #mapStatus,#map.strat .gm-pin{visibility:hidden!important}
body.strat{--bottombar-h:30px!important}body.strat #modelRow,body.strat #hourRow,body.strat #timelineRow,body.strat #mapType,body.strat #attribData{display:none!important}body.strat #bottombar{min-height:0!important;background:rgba(6,11,20,.72)!important}
@media(max-width:760px){body.strat{--bottombar-h:16px!important}body.strat #attrib{padding:0 8px!important}}#gsKr{display:none;white-space:nowrap}body.strat #gsKr{display:inline}@media(min-width:761px){body.strat #gsKr{display:none}}`;
  document.head.appendChild(css);
  document.addEventListener('DOMContentLoaded', kr); function kr() { const a = document.getElementById('attrib'); if (a && !document.getElementById('gsKr')) { const s = document.createElement('span'); s.id = 'gsKr'; s.textContent = '© OpenStreetMap, OpenFreeMap, AWS Terrain Tiles'; a.appendChild(s); } } kr();
  /* hava katmanı seçilince hava haritasına dönülür */
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-layer]'); if (!b || !b.dataset.layer || !US.size) return; if (US.has('virus') && window.GKHAZ) return GKHAZ.toggle('virus'); if (US.has('jeo') && window.GKHAZ) return GKHAZ.toggle('jeo'); rel = 1; uygula(); }, true);
  const eski = window.glbApply; if (typeof eski === 'function') window.glbApply = function () { const r = eski.apply(this, arguments); if (act) kabart(); return r; };
  const yaz = () => { try { if (kur && GL().maps[1].getSource('gs-ad')) GL().maps[1].getSource('gs-ad').setData(yazi()); } catch (_) {} };
  let vk = '';
  window.GKSTRAT = {
    use(k, v) { if (v) { US.add(k); rel = 0; } else US.delete(k); tintO = US.has('virus') || US.has('jeo') ? 0 : 1; air = US.has('planes') || US.has('air') ? 1 : 0; if (act) ince(); uygula(); },
    get on() { return !!act; }, hazir,
    world(w) { if (W === w) return; W = w; yaz(); },
    /* v: ülke -> ad altında yazılacak değer, m: işareti olan ülkeler (ad işaretin altına iner) */
    deger(v, m) { const k = JSON.stringify([v, m]); if (k === vk) return; vk = k; VAL = v || {}; MRK = m || {}; yaz(); },
    ton(g) { if (g.getLayer('gs-ton')) return; const e = ['match', ['get', 'c']]; for (let i = 0; i < TON.length; i += 3) e.push(TON.substr(i, 2), RENK[+TON[i + 2]]); e.push(RENK[0]); g.addLayer({ id: 'gs-ton', type: 'fill', source: 'vz', layout: { visibility: act ? 'visible' : 'none' }, paint: { 'fill-color': e, 'fill-antialias': false, 'fill-opacity': 0 } }, g.getLayer('vz-f') ? 'vz-f' : 'water'); if (act) ince(); }
  };
})();
