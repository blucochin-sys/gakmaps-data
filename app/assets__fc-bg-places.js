/* GakMaps vektörel arka plan: yerleşim türleri, 1M+ kentler ve simge yapılar. Çizimler özgün, düz vektör şekillerdir (fotoğraf/karakter yok). */
import { clamp, lerp, hex, mix, css, shade, rng, path, poly, rect, circ, ell, lg, rg, line, ridge, peaks, hn } from './fc-bg-lib.js';

export const SETTLEMENTS = {
  buyuksehir: 'Metropol', sehir: 'Şehir', kent: 'Kent', kasaba: 'Kasaba', koy: 'Köy', dag: 'Dağ', col: 'Çöl', bataklik: 'Bataklık', orman: 'Orman',
  yagmurormani: 'Yağmur Ormanı', coltepeleri: 'Çöl Tepeleri', tepe: 'Tepe', ormanlitepe: 'Ormanlık Tepe', yamac: 'Yamaç', ova: 'Ova', vadi: 'Vadi',
  nehir: 'Nehir', ada: 'Ada', yarimada: 'Yarımada', sahil: 'Sahil', tropikalada: 'Tropikal Ada'
};
export const HZ = { buyuksehir: .6, sehir: .6, kent: .6, kasaba: .6, koy: .6, dag: .62, col: .58, bataklik: .56, orman: .52, yagmurormani: .5, coltepeleri: .58, tepe: .56, ormanlitepe: .54, yamac: .5, ova: .56, vadi: .56, nehir: .56, ada: .54, yarimada: .54, sahil: .52, tropikalada: .52 };

/* ---------------- 1M+ nüfuslu kentler (yaklaşık merkez, kent bölgesi dahil) ---------------- */
const CITIES = `İstanbul,41.01,28.98,ayasofya,55|Ankara,39.93,32.86,anitkabir,40|İzmir,38.42,27.14,saatkulesi,38|Bursa,40.19,29.06,camii|Adana,37.0,35.32,camii|Gaziantep,37.07,37.38,kale|Konya,37.87,32.49,mevlana|Antalya,36.9,30.7,yivli|Şanlıurfa,37.16,38.79,kale|Mersin,36.8,34.64,camii|Diyarbakır,37.91,40.24,kale|Kayseri,38.73,35.49,kale|Kocaeli,40.77,29.94,camii
Paris,48.86,2.35,eiffel|Londra,51.51,-0.13,bigben,40|New York,40.71,-74.0,empire,45|Los Angeles,34.05,-118.24,skyline,45|Chicago,41.88,-87.63,skyline|Houston,29.76,-95.37,skyline|Toronto,43.65,-79.38,cntower|Mexico City,19.43,-99.13,skyline,40|Philadelphia,39.95,-75.17,skyline|Phoenix,33.45,-112.07,skyline|Dallas,32.78,-96.8,skyline|Washington,38.9,-77.04,skyline|Miami,25.76,-80.19,skyline|Atlanta,33.75,-84.39,skyline|Boston,42.36,-71.06,skyline|San Francisco,37.77,-122.42,skyline|Montréal,45.5,-73.57,skyline|Tokyo,35.68,139.69,tokyotower,45|Osaka,34.69,135.5,skyline|Nagoya,35.18,136.91,skyline|Seul,37.57,126.98,ntower,40|Busan,35.18,129.08,skyline|Pekin,39.9,116.4,tiananmen,45|Şanghay,31.23,121.47,orientalpearl,45|Hong Kong,22.32,114.17,skyline|Shenzhen,22.54,114.06,skyline|Guangzhou,23.13,113.26,skyline|Chongqing,29.56,106.55,skyline|Chengdu,30.57,104.07,skyline|Wuhan,30.59,114.3,skyline|Tianjin,39.34,117.36,skyline|Xi'an,34.34,108.94,skyline|Nanjing,32.06,118.8,skyline|Hangzhou,30.27,120.15,skyline|Taipei,25.03,121.56,skyline|Singapur,1.35,103.82,marinabay,25|Kuala Lumpur,3.14,101.69,petronas|Bangkok,13.75,100.5,wat,40|Cakarta,-6.2,106.85,skyline,40|Manila,14.6,120.98,skyline,35|Ho Chi Minh,10.82,106.63,skyline|Hanoi,21.03,105.85,skyline|Yangon,16.87,96.2,skyline|Mumbai,19.08,72.88,skyline,40|Delhi,28.61,77.21,skyline,45|Agra,27.18,78.02,tajmahal,25|Kalküta,22.57,88.36,skyline|Bengaluru,12.97,77.59,skyline|Chennai,13.08,80.27,skyline|Haydarabad,17.39,78.49,skyline|Ahmedabad,23.02,72.57,skyline|Karaçi,24.86,67.01,skyline|Lahor,31.55,74.34,camii|Dakka,23.81,90.41,skyline|Tahran,35.69,51.39,skyline|Bağdat,33.31,44.36,camii|Riyad,24.71,46.68,skyline|Cidde,21.49,39.19,skyline|Dubai,25.2,55.27,burj|Abu Dabi,24.45,54.38,skyline|Doha,25.29,51.53,skyline|Kuveyt,29.38,47.99,skyline|Tel Aviv,32.08,34.78,skyline|Amman,31.95,35.93,skyline|Şam,33.51,36.29,camii|Beyrut,33.89,35.5,skyline|Kabil,34.53,69.17,skyline|Taşkent,41.3,69.24,camii|Almatı,43.24,76.89,skyline|Astana,51.17,71.43,skyline|Bakü,40.41,49.87,skyline|Tiflis,41.72,44.78,skyline|Erivan,40.18,44.51,skyline|Kahire,30.04,31.24,piramit,40|İskenderiye,31.2,29.92,skyline|Lagos,6.52,3.38,skyline|Nairobi,-1.29,36.82,skyline|Johannesburg,-26.2,28.05,skyline|Cape Town,-33.92,18.42,skyline|Kazablanka,33.57,-7.59,camii|Cezayir,36.75,3.06,skyline|Addis Ababa,9.03,38.74,skyline|Kinşasa,-4.44,15.27,skyline|Akra,5.6,-0.19,skyline|Dar es Salaam,-6.79,39.21,skyline|Sidney,-33.87,151.21,opera,35|Melbourne,-37.81,144.96,skyline|Brisbane,-27.47,153.03,skyline|Perth,-31.95,115.86,skyline|Auckland,-36.85,174.76,skyline|São Paulo,-23.55,-46.63,skyline,40|Rio de Janeiro,-22.91,-43.17,cristo,35|Buenos Aires,-34.6,-58.38,skyline,40|Lima,-12.05,-77.04,skyline|Bogotá,4.71,-74.07,skyline|Santiago,-33.45,-70.67,skyline|Karakas,10.5,-66.9,skyline|Brasília,-15.79,-47.88,skyline|Belo Horizonte,-19.92,-43.94,skyline|Medellín,6.24,-75.58,skyline|Madrid,40.42,-3.7,skyline|Barselona,41.39,2.17,sagrada|Roma,41.9,12.5,colosseum|Milano,45.46,9.19,skyline|Berlin,52.52,13.4,brandenburg|Hamburg,53.55,9.99,skyline|Münih,48.14,11.58,skyline|Viyana,48.21,16.37,skyline|Budapeşte,47.5,19.04,skyline|Prag,50.08,14.44,skyline|Varşova,52.23,21.01,skyline|Bükreş,44.43,26.1,skyline|Sofya,42.7,23.32,skyline|Atina,37.98,23.73,parthenon|Moskova,55.75,37.62,stbasil,45|St. Petersburg,59.93,30.34,skyline|Kiev,50.45,30.52,skyline|Minsk,53.9,27.57,skyline|Brüksel,50.85,4.35,skyline|Stockholm,59.33,18.07,skyline|Helsinki,60.17,24.94,tuomio`;
const CITY_LIST = CITIES.split('\n').join('|').split('|').map(s => { const a = s.split(','); return { name: a[0], lat: +a[1], lon: +a[2], lm: a[3], r: +a[4] || 30 }; });
export function bigCityOf(lat, lon) {
  let best = null;
  for (const c of CITY_LIST) {
    const dx = (lon - c.lon) * Math.cos(c.lat * Math.PI / 180) * 111.2, dy = (lat - c.lat) * 111.2, d = Math.hypot(dx, dy);
    if (d <= c.r && (!best || d < best.d)) best = { ...c, d };
  }
  return best;
}

/* GeoNames nüfus tablosu (5.000+ nüfuslu 49 bin yerleşim; CC BY 4.0, geonames.org): enlem int16/300, boylam int16/180, log nüfus uint8 */
let POP = null;
export async function loadPop() { if (POP) return POP; const r = await fetch(new URL('s3-pop.bin', import.meta.url).href); if (!r.ok) throw new Error('nüfus ' + r.status); const b = await r.arrayBuffer(), n = b.byteLength / 5; return (POP = { n, la: new Int16Array(b, 0, n), lo: new Int16Array(b, n * 2, n), p: new Uint8Array(b, n * 4, n) }); }
export function popNear(lat, lon, km = 7) {
  if (!POP) return null; const { n, la, lo, p } = POP, d = km / 111.2, a = (lat - d) * 300, z = (lat + d) * 300; let l = 0, h = n; while (l < h) { const m = (l + h) >> 1; la[m] < a ? l = m + 1 : h = m; }
  let best = 0, bs = 0; const cs = Math.cos(lat * Math.PI / 180); for (let i = l; i < n && la[i] <= z; i++) { const q = Math.hypot((lo[i] / 180 - lon) * cs, la[i] / 300 - lat) * 111.2; if (q > km) continue; const v = Math.pow(10, p[i] / 50 + 3.5), s = v * Math.pow(1 - q / km, 1.5); if (s > bs) { bs = s; best = v; } } return best;
}
/* yer adı + OSM etiketleri + nüfustan yerleşim türü */
export function settlementOf(p, region) {
  const t = String(p.type || '').toLowerCase(), k = String(p.key || '').toLowerCase(), lat = p.lat, lon = p.lon;
  const big = bigCityOf(lat, lon), small = ['village', 'hamlet', 'isolated_dwelling', 'farm', 'locality', 'allotments'].includes(t);
  if (big && !(small && big.d > big.r * .5)) return { s: 'buyuksehir', big };
  let s = null;
  if (k === 'natural') {
    if (/peak|volcano|mountain|massif/.test(t)) s = 'dag'; else if (t === 'hill') s = 'tepe'; else if (/valley|gorge|canyon/.test(t)) s = 'vadi';
    else if (/ridge|saddle|cliff|slope|scree/.test(t)) s = 'yamac'; else if (/beach|bay|coastline|shore|strait/.test(t)) s = 'sahil'; else if (/cape|peninsula/.test(t)) s = 'yarimada';
    else if (/island|islet|archipelago/.test(t)) s = 'ada'; else if (/desert|sand|dune/.test(t)) s = 'col'; else if (/wetland|marsh|swamp|mud|bog/.test(t)) s = 'bataklik';
    else if (/wood|forest|tree/.test(t)) s = 'orman'; else if (/water|lake|river|stream|spring/.test(t)) s = 'nehir'; else if (/grass|plain|heath|scrub|fell/.test(t)) s = 'ova';
  } else if (k === 'waterway') s = 'nehir';
  else if (k === 'place' || k === 'boundary') {
    if (t === 'city') s = 'sehir'; else if (t === 'town') s = 'kent'; else if (small) s = 'koy';
    else if (/island|islet|archipelago/.test(t)) s = 'ada'; else if (/municipality|borough|suburb|quarter|neighbourhood|district|city_block|administrative/.test(t)) s = 'kent';
    else if (/county|state|region|province|country/.test(t)) s = 'sehir';
  }
  if (!s) s = ({ desert: 'col', mountain: 'dag', rainforest: 'yagmurormani', karadeniz: 'orman', steppe: 'ova', polar: 'dag', tropical: 'sahil', dogu: 'dag' })[region] || 'kent';
  const hilly = /karadeniz|rainforest|tropical|marmara|temperate/.test(region || '');
  if (s === 'tepe' && region === 'desert') s = 'coltepeleri'; else if (s === 'tepe' && hilly) s = 'ormanlitepe';
  if (s === 'col' && /dune|sand/.test(t)) s = 'coltepeleri';
  if (['sehir', 'kent', 'kasaba'].includes(s) && !/county|state|region|province|country/.test(t)) {
    const n = popNear(lat, lon);
    if (n != null) { s = n >= 1e6 ? 'buyuksehir' : n >= 2e5 ? 'sehir' : n >= 5e4 ? 'kent' : 'kasaba'; if (!n && t === 'city') s = 'kent'; } else if (t === 'town') s = 'kasaba';
    if (s === 'buyuksehir') return { s, big: { name: p.name, lat, lon, lm: 'skyline', r: 20 } };
  }
  if (s === 'ada' && (Math.abs(lat) < 26 || region === 'tropical')) s = 'tropikalada';
  return { s, big: null };
}

/* ---------------- yardımcı çizimler ---------------- */
const warm = [255, 208, 120];
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const WALLS = ['#eadfc9', '#dcc7a4', '#efe7d4', '#cfb48f', '#e6d2cf', '#c9d4de'], ROOFS = ['#b5523b', '#a8452f', '#9c3f2b', '#84402e', '#8f4d38'];
const TOWER = ['#a9b6c6', '#9dabbd', '#b4bfcd', '#8f9eb2', '#c1c9d3'];

function wins(S, c, x, y, w, h, cw, ch, d) {
  const cols = Math.max(1, Math.floor(w / cw)), rows = Math.max(1, Math.floor(h / ch)), gx = w / cols, gy = h / rows, day = S.c('#86a6c6', d + .05);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const lit = S.night && S.rnd() < .5; c.fillStyle = lit ? css(warm) : day;
    c.fillRect(x + i * gx + gx * .2, y + j * gy + gy * .2, gx * .55, gy * .52);
  }
}
function bldg(S, c, x, y, w, h, wall, d, top) {
  const base = S.rgb(wall, d), g = lg(c, x, 0, x + w, 0, [[0, css(shade(base, .06))], [1, css(shade(base, -.12))]]);
  c.fillStyle = g; c.fillRect(x, y - h, w, h);
  if (top === 'ant') line(c, x + w / 2, y - h, x + w / 2, y - h - h * .16, Math.max(1, w * .06), S.c('#6b7686', d));
  else if (top === 'box') rect(c, x + w * .2, y - h - h * .05, w * .3, h * .05, S.c('#7b8696', d));
  else if (top === 'step') { rect(c, x + w * .15, y - h - h * .06, w * .7, h * .06, S.c(shade(base, -.1), d)); }
  if (d < .75) wins(S, c, x + w * .08, y - h + w * .12, w * .84, h - w * .2, Math.max(3, S.u * .9), Math.max(4, S.u * 1.3), d);
}
function house(S, c, x, y, w, h, wall, roof, d = 0, smoke = true) {
  const wl = S.c(wall, d), wd = S.c(shade(hex(wall), -.13), d), rf = S.c(roof, d), rd = S.c(shade(hex(roof), -.16), d), rh = h * .62;
  rect(c, x, y - h, w, h, wl); rect(c, x + w * .64, y - h, w * .36, h, wd);
  poly(c, [[x - w * .08, y - h], [x + w * 1.08, y - h], [x + w * .5, y - h - rh]], rf); poly(c, [[x + w * .5, y - h - rh], [x + w * 1.08, y - h], [x + w * .5, y - h]], rd);
  if (S.snow > .25) poly(c, [[x + w * .1, y - h - rh * .1], [x + w * .9, y - h - rh * .1], [x + w * .5, y - h - rh]], css([248, 251, 255], .85 * S.snow));
  if (d < .6) {
    const win = S.night ? css(warm) : S.c('#9fbfd9', d);
    rect(c, x + w * .14, y - h * .66, w * .22, h * .3, win); rect(c, x + w * .5, y - h * .66, w * .22, h * .3, win); rect(c, x + w * .78, y - h * .55, w * .14, h * .55, S.c('#6a4a34', d));
  }
  if (smoke && d < .5 && S.rnd() < .55) { rect(c, x + w * .72, y - h - rh * .75, w * .1, rh * .5, S.c('#8a6a58', d)); S.smoke.push({ x: x + w * .77, y: y - h - rh * .75 }); }
}
function mosque(S, c, x, y, s, d = 0) {
  rect(c, x, y - .32 * s, .78 * s, .32 * s, S.c('#e8dfcd', d)); circ(c, x + .39 * s, y - .32 * s, .3 * s, S.c('#8aa2ba', d)); rect(c, x + .37 * s, y - .72 * s, .04 * s, .1 * s, S.c('#c9a14a', d));
  rect(c, x + .86 * s, y - .98 * s, .09 * s, .98 * s, S.c('#ece4d4', d)); rect(c, x + .83 * s, y - .72 * s, .15 * s, .04 * s, S.c('#c9bfa8', d)); poly(c, [[x + .85 * s, y - .98 * s], [x + .905 * s, y - 1.16 * s], [x + .96 * s, y - .98 * s]], S.c('#8b9aab', d));
}
function church(S, c, x, y, s, d = 0) {
  rect(c, x, y - .34 * s, .7 * s, .34 * s, S.c('#e9e2d5', d)); poly(c, [[x - .04 * s, y - .34 * s], [x + .74 * s, y - .34 * s], [x + .35 * s, y - .62 * s]], S.c('#a8523c', d));
  rect(c, x + .66 * s, y - .85 * s, .2 * s, .85 * s, S.c('#ece5d8', d)); poly(c, [[x + .62 * s, y - .85 * s], [x + .76 * s, y - 1.3 * s], [x + .9 * s, y - .85 * s]], S.c('#7a4636', d));
  if (d < .5) { rect(c, x + .74 * s, y - 1.2 * s, .03 * s, .22 * s, S.c('#d6b24a', d)); }
}
const faith = (S, c, x, y, s, d) => (S.mosque ? mosque : church)(S, c, x, y, s, d);
function ground(S, c, y, amp, wl, col, d = 0, ph = 1) {
  const fy = ridge(c, S.W, S.H, y, amp, wl, ph, lg(c, 0, y - amp, 0, S.H, [[0, S.cg(col, d)], [1, S.cg(shade(hex(col), -.18), d)]]));
  return fy;
}
function riverPath(S, y0, y1, w0, w1, amp, ph, xc) {
  const L = [], R = [], N = 40;
  for (let i = 0; i <= N; i++) { const t = i / N, y = lerp(y0, y1, t), w = lerp(w0, w1, t * t), x = xc + Math.sin(t * 5.2 + ph) * amp * (.25 + t * .75); L.push([x - w / 2, y]); R.push([x + w / 2, y]); }
  const p = new Path2D(); L.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); R.reverse().forEach(q => p.lineTo(q[0], q[1])); p.closePath();
  return { p, at: y => { const t = clamp((y - y0) / (y1 - y0), 0, 1), w = lerp(w0, w1, t * t), x = xc + Math.sin(t * 5.2 + ph) * amp * (.25 + t * .75); return [x - w / 2, x + w / 2]; } };
}
function lighthouse(S, c, x, y, h, d = 0) {
  const w = h * .26; poly(c, [[x - w / 2, y], [x + w / 2, y], [x + w * .34, y - h], [x - w * .34, y - h]], S.c('#f1ece2', d));
  poly(c, [[x - w * .46, y - h * .34], [x + w * .46, y - h * .34], [x + w * .4, y - h * .5], [x - w * .4, y - h * .5]], S.c('#c9463d', d)); poly(c, [[x - w * .4, y - h * .68], [x + w * .4, y - h * .68], [x + w * .36, y - h * .82], [x - w * .36, y - h * .82]], S.c('#c9463d', d));
  rect(c, x - w * .4, y - h * 1.12, w * .8, h * .12, S.night ? css([255, 232, 150]) : S.c('#8fb0c8', d)); poly(c, [[x - w * .5, y - h * 1.12], [x, y - h * 1.28], [x + w * .5, y - h * 1.12]], S.c('#444c58', d)); rect(c, x - w * .55, y - h, w * 1.1, h * .05, S.c('#444c58', d));
  S.beam = { x, y: y - h * 1.06 };
}
const dome = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.closePath(); c.fillStyle = f; c.fill(); };
function minaret(S, c, x, y, h, w, d, col = '#ece4d4') {
  rect(c, x - w / 2, y - h, w, h, S.c(col, d)); rect(c, x - w * .85, y - h * .72, w * 1.7, h * .035, S.c('#c9bfa8', d)); poly(c, [[x - w * .62, y - h], [x, y - h - w * 2.6], [x + w * .62, y - h]], S.c('#8b9aab', d));
}
function onion(S, c, x, y, r, f, d) { circ(c, x, y - r, r, S.c(f, d)); poly(c, [[x - r * .72, y - r * 1.35], [x, y - r * 2.5], [x + r * .72, y - r * 1.35]], S.c(f, d)); circ(c, x, y - r * 2.55, r * .12, S.c('#d6b24a', d)); }

/* ---------------- simge yapılar: [çizici(c,S,x,y,h), yükseklik (u)] ---------------- */
const LM = {
  eiffel: [(c, S, x, y, h) => {
    const k = S.c('#5f574d', .2), k2 = S.c('#7e7365', .2);
    poly(c, [[x - .28 * h, y], [x - .19 * h, y], [x - .065 * h, y - .27 * h], [x - .11 * h, y - .27 * h]], k); poly(c, [[x + .28 * h, y], [x + .19 * h, y], [x + .065 * h, y - .27 * h], [x + .11 * h, y - .27 * h]], k);
    c.beginPath(); c.arc(x, y, .15 * h, Math.PI, 0); c.lineWidth = .02 * h; c.strokeStyle = k; c.stroke();
    rect(c, x - .125 * h, y - .29 * h, .25 * h, .022 * h, k2); poly(c, [[x - .11 * h, y - .27 * h], [x - .045 * h, y - .5 * h], [x + .045 * h, y - .5 * h], [x + .11 * h, y - .27 * h]], k);
    line(c, x - .09 * h, y - .27 * h, x + .04 * h, y - .5 * h, .006 * h, k2); line(c, x + .09 * h, y - .27 * h, x - .04 * h, y - .5 * h, .006 * h, k2);
    rect(c, x - .06 * h, y - .515 * h, .12 * h, .016 * h, k2); poly(c, [[x - .045 * h, y - .5 * h], [x - .012 * h, y - .86 * h], [x, y - h], [x + .012 * h, y - .86 * h], [x + .045 * h, y - .5 * h]], k);
  }, 40],
  bigben: [(c, S, x, y, h) => {
    const st = S.c('#cbb98e', .15), st2 = S.c('#b29f72', .15);
    rect(c, x - .62 * h, y - .2 * h, .54 * h, .2 * h, st2); for (let i = 0; i < 5; i++) { rect(c, x - .6 * h + i * .105 * h, y - .27 * h, .06 * h, .08 * h, st); poly(c, [[x - .6 * h + i * .105 * h, y - .27 * h], [x - .57 * h + i * .105 * h, y - .33 * h], [x - .54 * h + i * .105 * h, y - .27 * h]], st); }
    rect(c, x - .06 * h, y - .78 * h, .12 * h, .78 * h, st); rect(c, x + .02 * h, y - .78 * h, .04 * h, .78 * h, st2); rect(c, x - .075 * h, y - .93 * h, .15 * h, .15 * h, st); poly(c, [[x - .08 * h, y - .93 * h], [x, y - h], [x + .08 * h, y - .93 * h]], S.c('#6b6f78', .15));
    circ(c, x, y - .85 * h, .045 * h, S.c('#f2efe4', .1)); circ(c, x, y - .85 * h, .045 * h, 'rgba(0,0,0,.0)'); c.beginPath(); c.arc(x, y - .85 * h, .045 * h, 0, 6.3); c.lineWidth = .008 * h; c.strokeStyle = S.c('#3d3a33', .1); c.stroke();
    rect(c, x - .04 * h, y - .66 * h, .08 * h, .1 * h, S.c('#9a8a62', .15));
  }, 36],
  empire: [(c, S, x, y, h) => {
    const k = S.c('#aeb4bd', .15), k2 = S.c('#939aa6', .15);
    [[.2, .45], [.14, .2], [.09, .13], [.05, .08]].reduce((yy, [w, hh]) => { rect(c, x - w * h / 2, y - yy - hh * h, w * h, hh * h, k); rect(c, x + w * h * .1, y - yy - hh * h, w * h * .4, hh * h, k2); return yy + hh * h; }, 0);
    line(c, x, y - .86 * h, x, y - h, .012 * h, k2);
  }, 40],
  tokyotower: [(c, S, x, y, h) => {
    const r = S.c('#de5130', .15), w = S.c('#f4eee6', .15);
    poly(c, [[x - .17 * h, y], [x - .08 * h, y - .3 * h], [x - .035 * h, y - .62 * h], [x - .012 * h, y - .82 * h], [x, y - h], [x + .012 * h, y - .82 * h], [x + .035 * h, y - .62 * h], [x + .08 * h, y - .3 * h], [x + .17 * h, y]], r);
    poly(c, [[x - .12 * h, y], [x - .06 * h, y - .3 * h], [x + .06 * h, y - .3 * h], [x + .12 * h, y]], w); poly(c, [[x - .05 * h, y - .31 * h], [x - .025 * h, y - .6 * h], [x + .025 * h, y - .6 * h], [x + .05 * h, y - .31 * h]], w);
    rect(c, x - .1 * h, y - .32 * h, .2 * h, .03 * h, r); rect(c, x - .055 * h, y - .64 * h, .11 * h, .025 * h, r);
  }, 38],
  burj: [(c, S, x, y, h) => {
    const P = [[.1, 0], [.1, .18], [.075, .18], [.075, .34], [.055, .34], [.055, .5], [.04, .5], [.04, .66], [.028, .66], [.028, .8], [.016, .8], [.016, .92], [.004, 1]];
    poly(c, [...P.map(p => [x - p[0] * h, y - p[1] * h]), ...P.slice().reverse().map(p => [x + p[0] * h, y - p[1] * h])], S.c('#b9c6d6', .15));
    poly(c, [...P.map(p => [x, y - p[1] * h]), ...P.slice().reverse().map(p => [x + p[0] * h, y - p[1] * h])], S.c('#9eb0c4', .15));
  }, 46],
  stbasil: [(c, S, x, y, h) => {
    rect(c, x - .46 * h, y - .36 * h, .92 * h, .36 * h, S.c('#b5473b', .15)); rect(c, x - .46 * h, y - .2 * h, .92 * h, .03 * h, S.c('#efe6d4', .15));
    poly(c, [[x - .07 * h, y - .36 * h], [x, y - .86 * h], [x + .07 * h, y - .36 * h]], S.c('#e3dcc9', .15)); rect(c, x - .08 * h, y - .6 * h, .16 * h, .24 * h, S.c('#e3dcc9', .15));
    [['#2f9a5a', -.3, .12], ['#d9453d', -.17, .15], ['#e8b83a', .17, .15], ['#3b7ccf', .3, .12]].forEach(([f, dx, r]) => { rect(c, x + dx * h - r * h * .4, y - .5 * h, r * h * .8, .14 * h, S.c('#e3dcc9', .15)); onion(S, c, x + dx * h, y - .5 * h, r * h * .52, f, .15); });
    onion(S, c, x, y - .82 * h, .08 * h, '#2f9a5a', .15);
  }, 20],
  colosseum: [(c, S, x, y, h) => {
    const k = S.c('#d6bb8c', .15), dk = S.c('#6a523a', .2);
    poly(c, [[x - .62 * h, y], [x - .62 * h, y - .74 * h], [x - .1 * h, y - .9 * h], [x + .4 * h, y - .86 * h], [x + .62 * h, y - .5 * h], [x + .62 * h, y]], k);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) { const ax = x - .56 * h + i * .1 * h, ay = y - .12 * h - r * .22 * h; if (ax > x + .42 * h && r === 2) continue; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax, ay - .08 * h); c.arc(ax + .025 * h, ay - .08 * h, .025 * h, Math.PI, 0); c.lineTo(ax + .05 * h, ay); c.closePath(); c.fillStyle = dk; c.fill(); }
  }, 15],
  sagrada: [(c, S, x, y, h) => {
    const k = S.c('#cfa971', .15), k2 = S.c('#b48d55', .15);
    [[-.3, .6], [-.18, .78], [-.06, 1], [.07, .84], [.19, .7], [.3, .56]].forEach(([dx, hh], i) => { const w = .05 * h, top = y - hh * h * .82; poly(c, [[x + dx * h - w, y], [x + dx * h + w, y], [x + dx * h + w * .6, top], [x + dx * h - w * .6, top]], i % 2 ? k : k2); poly(c, [[x + dx * h - w * .8, top], [x + dx * h, y - hh * h], [x + dx * h + w * .8, top]], k); circ(c, x + dx * h, y - hh * h - .012 * h, .012 * h, S.c('#e8c25a', .1)); });
    rect(c, x - .34 * h, y - .2 * h, .68 * h, .2 * h, k2);
  }, 34],
  brandenburg: [(c, S, x, y, h) => {
    const k = S.c('#cdbf9c', .15), k2 = S.c('#a99a75', .15);
    rect(c, x - .46 * h, y - .05 * h, .92 * h, .05 * h, k2); for (let i = 0; i < 6; i++) rect(c, x - .4 * h + i * .16 * h, y - .52 * h, .06 * h, .47 * h, k);
    rect(c, x - .46 * h, y - .6 * h, .92 * h, .08 * h, k2); rect(c, x - .16 * h, y - .74 * h, .32 * h, .14 * h, k); rect(c, x - .46 * h, y - .62 * h, .92 * h, .02 * h, k);
    poly(c, [[x - .12 * h, y - .74 * h], [x + .12 * h, y - .74 * h], [x + .1 * h, y - .84 * h], [x - .1 * h, y - .84 * h]], S.c('#5c8a6a', .15)); circ(c, x, y - .9 * h, .05 * h, S.c('#5c8a6a', .15));
  }, 20],
  opera: [(c, S, x, y, h) => {
    const k = S.c('#f1ece4', .12), k2 = S.c('#d9d2c6', .12);
    rect(c, x - .55 * h, y - .12 * h, 1.1 * h, .12 * h, S.c('#c7b79c', .15));
    const shell = (x0, w, hh, f) => { c.beginPath(); c.moveTo(x0, y - .12 * h); c.quadraticCurveTo(x0 + w * .05, y - .12 * h - hh * .9, x0 + w * .45, y - .12 * h - hh); c.quadraticCurveTo(x0 + w * .92, y - .12 * h - hh * .55, x0 + w, y - .12 * h); c.closePath(); c.fillStyle = f; c.fill(); };
    shell(x - .5 * h, .32 * h, .64 * h, k2); shell(x - .26 * h, .34 * h, .8 * h, k); shell(x - .02 * h, .32 * h, .62 * h, k2); shell(x + .2 * h, .32 * h, .5 * h, k);
  }, 15],
  cristo: [(c, S, x, y, h) => {
    poly(c, [[x - .55 * h, y], [x - .06 * h, y - .56 * h], [x + .06 * h, y - .56 * h], [x + .55 * h, y]], S.c('#4e7a48', .25));
    const k = S.c('#e8e6df', .12); rect(c, x - .035 * h, y - .66 * h, .07 * h, .1 * h, S.c('#c8c4b8', .12)); poly(c, [[x - .03 * h, y - .66 * h], [x + .03 * h, y - .66 * h], [x + .04 * h, y - .93 * h], [x - .04 * h, y - .93 * h]], k); rect(c, x - .2 * h, y - .9 * h, .4 * h, .04 * h, k); circ(c, x, y - .95 * h, .028 * h, k);
  }, 36],
  piramit: [(c, S, x, y, h) => {
    [[0, 1, .9], [-.62, .55, .8], [.62, .5, .78]].forEach(([dx, hh, w]) => { const hw = hh * h * .95; poly(c, [[x + dx * h - hw, y], [x + dx * h, y - hh * h], [x + dx * h + hw, y]], S.c('#dcb86e', .2)); poly(c, [[x + dx * h, y - hh * h], [x + dx * h + hw, y], [x + dx * h + hw * .1, y]], S.c('#b9904c', .2)); });
  }, 20],
  tajmahal: [(c, S, x, y, h) => {
    const k = S.c('#f0eadd', .12), k2 = S.c('#d9d1c0', .12);
    rect(c, x - .5 * h, y - .1 * h, h, .1 * h, k2); rect(c, x - .22 * h, y - .46 * h, .44 * h, .36 * h, k); dome(c, x, y - .46 * h, .17 * h, k); rect(c, x - .012 * h, y - .78 * h, .024 * h, .1 * h, S.c('#d6b24a', .1));
    rect(c, x - .05 * h, y - .36 * h, .1 * h, .26 * h, S.c('#8a8f9c', .2));
    [[-.34, 0], [.34, 0]].forEach(([dx]) => { rect(c, x + dx * h - .014 * h, y - .62 * h, .028 * h, .52 * h, k); dome(c, x + dx * h, y - .62 * h, .026 * h, k); rect(c, x + dx * h * 1.5 - .014 * h, y - .54 * h, .028 * h, .44 * h, k); dome(c, x + dx * h * 1.5, y - .54 * h, .026 * h, k); });
    [[-.14], [.14]].forEach(([dx]) => dome(c, x + dx * h, y - .46 * h, .035 * h, k));
  }, 24],
  petronas: [(c, S, x, y, h) => {
    [-.09, .09].forEach(dx => { const k = S.c('#c9d1db', .15), k2 = S.c('#a4aebb', .15), cx = x + dx * h, w = .06 * h;
      poly(c, [[cx - w, y], [cx + w, y], [cx + w * .8, y - .6 * h], [cx + w * .55, y - .82 * h], [cx + w * .32, y - .9 * h], [cx, y - h], [cx - w * .32, y - .9 * h], [cx - w * .55, y - .82 * h], [cx - w * .8, y - .6 * h]], k);
      poly(c, [[cx, y - h], [cx + w * .32, y - .9 * h], [cx + w * .55, y - .82 * h], [cx + w * .8, y - .6 * h], [cx + w, y], [cx + w * .1, y]], k2); });
    rect(c, x - .09 * h, y - .52 * h, .18 * h, .035 * h, S.c('#8e9aa8', .15));
  }, 40],
  marinabay: [(c, S, x, y, h) => {
    const k = S.c('#cbd2da', .15);
    [-.32, 0, .32].forEach(dx => poly(c, [[x + dx * h - .09 * h, y], [x + dx * h + .09 * h, y], [x + dx * h + .09 * h + .02 * h, y - .72 * h], [x + dx * h - .09 * h + .02 * h, y - .72 * h]], k));
    poly(c, [[x - .55 * h, y - .72 * h], [x + .5 * h, y - .72 * h], [x + .66 * h, y - .8 * h], [x + .5 * h, y - .78 * h], [x - .55 * h, y - .78 * h], [x - .64 * h, y - .74 * h]], S.c('#6b8a9e', .15));
    rect(c, x - .5 * h, y - .78 * h, 1.05 * h, .03 * h, S.c('#4d9a6a', .15));
  }, 22],
  tiananmen: [(c, S, x, y, h) => {
    const red = S.c('#b13a32', .15), gold = S.c('#e0b04a', .15);
    poly(c, [[x - .55 * h, y], [x - .5 * h, y - .36 * h], [x + .5 * h, y - .36 * h], [x + .55 * h, y]], red); rect(c, x - .6 * h, y - .06 * h, 1.2 * h, .06 * h, S.c('#e8e1d2', .15));
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * .17 * h - .045 * h, y - .06 * h); c.lineTo(x + i * .17 * h - .045 * h, y - .2 * h); c.arc(x + i * .17 * h, y - .2 * h, .045 * h, Math.PI, 0); c.lineTo(x + i * .17 * h + .045 * h, y - .06 * h); c.fillStyle = S.c('#5a2420', .2); c.fill(); }
    rect(c, x - .38 * h, y - .6 * h, .76 * h, .24 * h, red);
    poly(c, [[x - .5 * h, y - .6 * h], [x - .4 * h, y - .66 * h], [x + .4 * h, y - .66 * h], [x + .5 * h, y - .6 * h]], gold); rect(c, x - .26 * h, y - .78 * h, .52 * h, .12 * h, red); poly(c, [[x - .36 * h, y - .78 * h], [x - .26 * h, y - .86 * h], [x + .26 * h, y - .86 * h], [x + .36 * h, y - .78 * h]], gold);
  }, 22],
  ntower: [(c, S, x, y, h) => {
    poly(c, [[x - .5 * h, y], [x - .08 * h, y - .3 * h], [x + .08 * h, y - .3 * h], [x + .5 * h, y]], S.c('#4f7a48', .25));
    const k = S.c('#d9dde3', .12); rect(c, x - .014 * h, y - .96 * h, .028 * h, .66 * h, k); ell(c, x, y - .6 * h, .09 * h, .035 * h, k); ell(c, x, y - .66 * h, .05 * h, .03 * h, S.c('#aeb6c2', .12)); line(c, x, y - .96 * h, x, y - h, .008 * h, k);
  }, 36],
  cntower: [(c, S, x, y, h) => {
    const k = S.c('#c9ced6', .12), k2 = S.c('#aab1bd', .12);
    poly(c, [[x - .035 * h, y], [x + .035 * h, y], [x + .014 * h, y - .6 * h], [x - .014 * h, y - .6 * h]], k); ell(c, x, y - .6 * h, .1 * h, .03 * h, k2); ell(c, x, y - .57 * h, .075 * h, .02 * h, k); ell(c, x, y - .65 * h, .05 * h, .02 * h, k2);
    poly(c, [[x - .014 * h, y - .66 * h], [x + .014 * h, y - .66 * h], [x + .005 * h, y - h], [x - .005 * h, y - h]], k);
  }, 44],
  parthenon: [(c, S, x, y, h) => {
    poly(c, [[x - .6 * h, y], [x - .5 * h, y - .3 * h], [x + .5 * h, y - .3 * h], [x + .6 * h, y]], S.c('#a68d6b', .25));
    const k = S.c('#dbd0b8', .15); rect(c, x - .42 * h, y - .36 * h, .84 * h, .06 * h, k); for (let i = 0; i < 8; i++) rect(c, x - .38 * h + i * .105 * h, y - .74 * h, .045 * h, .38 * h, k);
    rect(c, x - .44 * h, y - .8 * h, .88 * h, .06 * h, S.c('#c4b89c', .15)); poly(c, [[x - .44 * h, y - .8 * h], [x, y - .98 * h], [x + .44 * h, y - .8 * h]], k);
  }, 20],
  ayasofya: [(c, S, x, y, h) => {
    const k = S.c('#d8ad86', .15), k2 = S.c('#bd8d68', .15), dm = S.c('#9aa7b6', .15);
    rect(c, x - .42 * h, y - .3 * h, .84 * h, .3 * h, k2); rect(c, x - .2 * h, y - .46 * h, .4 * h, .16 * h, k); dome(c, x - .27 * h, y - .3 * h, .15 * h, dm); dome(c, x + .27 * h, y - .3 * h, .15 * h, dm);
    rect(c, x - .17 * h, y - .5 * h, .34 * h, .07 * h, k); dome(c, x, y - .5 * h, .2 * h, dm); rect(c, x - .006 * h, y - .78 * h, .012 * h, .1 * h, S.c('#c9a14a', .1));
    minaret(S, c, x - .54 * h, y, .72 * h, .035 * h, .15); minaret(S, c, x + .54 * h, y, .72 * h, .035 * h, .15); minaret(S, c, x - .46 * h, y, .62 * h, .03 * h, .15, '#e2d8c6'); minaret(S, c, x + .46 * h, y, .62 * h, .03 * h, .15, '#e2d8c6');
  }, 26],
  anitkabir: [(c, S, x, y, h) => {
    const k = S.c('#dcd2b8', .15), k2 = S.c('#b8ad92', .15);
    for (let i = 0; i < 3; i++) rect(c, x - (.6 - i * .03) * h, y - .1 * h + i * .03 * h, (1.2 - i * .06) * h, .035 * h, k2);
    rect(c, x - .5 * h, y - .62 * h, h, .52 * h, k); rect(c, x - .54 * h, y - .68 * h, 1.08 * h, .07 * h, k2);
    for (let i = 0; i < 14; i++) rect(c, x - .46 * h + i * .07 * h, y - .6 * h, .03 * h, .48 * h, k2);
    rect(c, x - .86 * h, y - .5 * h, .26 * h, .5 * h, k); rect(c, x - .88 * h, y - .55 * h, .3 * h, .05 * h, k2); rect(c, x + .6 * h, y - .5 * h, .26 * h, .5 * h, k); rect(c, x + .58 * h, y - .55 * h, .3 * h, .05 * h, k2);
  }, 14],
  saatkulesi: [(c, S, x, y, h) => {
    const k = S.c('#e8dfc9', .15), k2 = S.c('#cfc3a8', .15), g = S.c('#c9a14a', .15);
    rect(c, x - .2 * h, y - .3 * h, .4 * h, .3 * h, k); for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - .15 * h + i * .11 * h, y); c.lineTo(x - .15 * h + i * .11 * h, y - .12 * h); c.arc(x - .115 * h + i * .11 * h, y - .12 * h, .035 * h, Math.PI, 0); c.lineTo(x - .08 * h + i * .11 * h, y); c.fillStyle = S.c('#6b5a40', .2); c.fill(); }
    rect(c, x - .15 * h, y - .72 * h, .3 * h, .42 * h, k); rect(c, x + .06 * h, y - .72 * h, .09 * h, .42 * h, k2); rect(c, x - .18 * h, y - .3 * h, .36 * h, .03 * h, g);
    circ(c, x, y - .56 * h, .07 * h, S.c('#f6f2e6', .1)); c.beginPath(); c.arc(x, y - .56 * h, .07 * h, 0, 6.3); c.lineWidth = .012 * h; c.strokeStyle = g; c.stroke(); rect(c, x - .17 * h, y - .76 * h, .34 * h, .04 * h, g);
    rect(c, x - .1 * h, y - .86 * h, .2 * h, .1 * h, k); dome(c, x, y - .86 * h, .1 * h, S.c('#8aa2ba', .15)); line(c, x, y - .96 * h, x, y - h, .01 * h, g);
  }, 26],
  mevlana: [(c, S, x, y, h) => {
    const k = S.c('#e2d8c4', .15);
    rect(c, x - .5 * h, y - .3 * h, .6 * h, .3 * h, k); dome(c, x - .2 * h, y - .3 * h, .2 * h, S.c('#8aa2ba', .15));
    rect(c, x + .12 * h, y - .5 * h, .2 * h, .5 * h, S.c('#d8cdb6', .15)); poly(c, [[x + .1 * h, y - .5 * h], [x + .22 * h, y - .98 * h], [x + .34 * h, y - .5 * h]], S.c('#2e9c8c', .15)); poly(c, [[x + .22 * h, y - .98 * h], [x + .34 * h, y - .5 * h], [x + .26 * h, y - .5 * h]], S.c('#23857a', .15));
    for (let i = 0; i < 4; i++) line(c, x + .22 * h, y - .96 * h, x + (.13 + i * .06) * h, y - .5 * h, .006 * h, S.c('#1f6f66', .15));
    minaret(S, c, x + .5 * h, y, .7 * h, .035 * h, .15);
  }, 22],
  yivli: [(c, S, x, y, h) => {
    rect(c, x - .5 * h, y - .24 * h, .6 * h, .24 * h, S.c('#e3d9c6', .15)); dome(c, x - .2 * h, y - .24 * h, .2 * h, S.c('#8aa2ba', .15));
    rect(c, x + .2 * h, y - .78 * h, .12 * h, .78 * h, S.c('#a87654', .15)); for (let i = 0; i < 5; i++) line(c, x + .205 * h + i * .025 * h, y - .78 * h, x + .205 * h + i * .025 * h, y, .006 * h, S.c('#8a5c3e', .15));
    rect(c, x + .18 * h, y - .78 * h, .16 * h, .03 * h, S.c('#8a5c3e', .15)); poly(c, [[x + .2 * h, y - .81 * h], [x + .26 * h, y - h], [x + .32 * h, y - .81 * h]], S.c('#6f7d8c', .15));
  }, 28],
  kale: [(c, S, x, y, h) => {
    const k = S.c('#bba886', .15), k2 = S.c('#a2906f', .15);
    rect(c, x - .55 * h, y - .45 * h, 1.1 * h, .45 * h, k); for (let i = 0; i < 12; i++) rect(c, x - .55 * h + i * .1 * h, y - .52 * h, .06 * h, .07 * h, k);
    [[-.5, .85], [-.12, 1], [.4, .78]].forEach(([dx, hh]) => { rect(c, x + dx * h - .09 * h, y - hh * h * .72, .18 * h, hh * h * .72, k2); poly(c, [[x + dx * h - .11 * h, y - hh * h * .72], [x + dx * h, y - hh * h], [x + dx * h + .11 * h, y - hh * h * .72]], S.c('#8f5a44', .15)); });
    c.beginPath(); c.moveTo(x + .12 * h, y); c.lineTo(x + .12 * h, y - .22 * h); c.arc(x + .2 * h, y - .22 * h, .08 * h, Math.PI, 0); c.lineTo(x + .28 * h, y); c.fillStyle = S.c('#4a3a2c', .2); c.fill();
  }, 18],
  camii: [(c, S, x, y, h) => {
    const k = S.c('#e1d9c8', .15);
    rect(c, x - .5 * h, y - .3 * h, h, .3 * h, k); dome(c, x, y - .3 * h, .3 * h, S.c('#8aa2ba', .15)); dome(c, x - .32 * h, y - .3 * h, .12 * h, S.c('#8aa2ba', .15)); dome(c, x + .32 * h, y - .3 * h, .12 * h, S.c('#8aa2ba', .15));
    rect(c, x - .006 * h, y - .66 * h, .012 * h, .08 * h, S.c('#c9a14a', .1)); minaret(S, c, x - .6 * h, y, .8 * h, .04 * h, .15); minaret(S, c, x + .6 * h, y, .8 * h, .04 * h, .15);
  }, 22],
  wat: [(c, S, x, y, h) => {
    const k = S.c('#ece4d2', .15), k2 = S.c('#cfc6b0', .15);
    rect(c, x - .3 * h, y - .12 * h, .6 * h, .12 * h, k2); poly(c, [[x - .14 * h, y - .12 * h], [x - .09 * h, y - .5 * h], [x - .05 * h, y - .7 * h], [x, y - h], [x + .05 * h, y - .7 * h], [x + .09 * h, y - .5 * h], [x + .14 * h, y - .12 * h]], k);
    for (let i = 0; i < 4; i++) rect(c, x - (.14 - i * .025) * h, y - (.2 + i * .12) * h, (.28 - i * .05) * h, .02 * h, k2);
    [-.26, .26].forEach(dx => poly(c, [[x + dx * h - .05 * h, y - .12 * h], [x + dx * h, y - .5 * h], [x + dx * h + .05 * h, y - .12 * h]], k));
  }, 32],
  skyline: [(c, S, x, y, h) => {
    [[-.26, .12, .62], [-.14, .1, .8], [-.02, .12, 1], [.1, .1, .74], [.21, .12, .56]].forEach(([dx, w, hh], i) => { bldg(S, c, x + dx * h - w * h / 2, y, w * h, hh * h, TOWER[i % 5], .12, i === 2 ? 'ant' : 'box'); });
    poly(c, [[x - .06 * h, y - h], [x, y - 1.12 * h], [x + .06 * h, y - h]], S.c('#9aa8ba', .12));
  }, 36]
};
export const LM_KEYS = Object.keys(LM);
const LMW = { eiffel: .3, bigben: .62, empire: .12, tokyotower: .18, burj: .1, stbasil: .46, colosseum: .62, sagrada: .34, brandenburg: .46, opera: .55, cristo: .55, piramit: .9, tajmahal: .6, petronas: .2, marinabay: .66, tiananmen: .6, ntower: .5, cntower: .1, parthenon: .6, ayasofya: .6, anitkabir: .88, saatkulesi: .2, mevlana: .5, yivli: .5, kale: .55, camii: .65, wat: .3, skyline: .3 };
const lmScale = k => (LMW[k] || .3) > .4 ? 1.45 : 1.12;
const lmHalf = (S, k) => ((LM[k] || LM.skyline)[1] * lmScale(k) * (LMW[k] || .3) + 3) * S.u;
function landmark(S, c, key, x, y) { const L = LM[key] || LM.skyline; const h = L[1] * S.u * lmScale(key); c.save(); c.fillStyle = rg(c, x, y - h * .5, h * .1, h * .95, [[0, S.night ? 'rgba(255,205,130,.30)' : 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(x - h * 1.1, y - h * 1.5, h * 2.2, h * 1.6); c.restore(); if (S.night) c.save(), c.fillStyle = rg(c, x, y - h * .45, h * .1, h * .85, [[0, 'rgba(255,200,120,.30)'], [1, 'rgba(255,200,120,0)']]), c.fillRect(x - h, y - h * 1.4, h * 2, h * 1.5), c.restore(); L[0](c, S, x, y, h); }

/* Kent kıyısı: s deniz/körfez, r nehir, l göl, n yok. Elle girilmiş coğrafi bilgi (canlı veri değil); tabloda olmayan kent nehir sayılır. */
const WATER = Object.fromEntries('İstanbul:s,Ankara:n,İzmir:s,Bursa:n,Adana:r,Gaziantep:n,Konya:n,Antalya:s,Şanlıurfa:n,Mersin:s,Diyarbakır:r,Kayseri:n,Kocaeli:s,Paris:r,Londra:r,New York:s,Los Angeles:n,Chicago:l,Houston:n,Toronto:l,Mexico City:n,Philadelphia:r,Phoenix:n,Dallas:n,Washington:r,Miami:s,Atlanta:n,Boston:s,San Francisco:s,Montréal:r,Tokyo:s,Osaka:s,Nagoya:s,Seul:r,Busan:s,Pekin:n,Şanghay:r,Hong Kong:s,Shenzhen:s,Guangzhou:r,Chongqing:r,Chengdu:r,Wuhan:r,Tianjin:r,Xi\'an:n,Nanjing:r,Hangzhou:l,Taipei:r,Singapur:s,Kuala Lumpur:n,Bangkok:r,Cakarta:s,Manila:s,Ho Chi Minh:r,Hanoi:r,Yangon:r,Mumbai:s,Delhi:r,Agra:r,Kalküta:r,Bengaluru:n,Chennai:s,Haydarabad:n,Ahmedabad:r,Karaçi:s,Lahor:n,Dakka:r,Tahran:n,Bağdat:r,Riyad:n,Cidde:s,Dubai:s,Abu Dabi:s,Doha:s,Kuveyt:s,Tel Aviv:s,Amman:n,Şam:n,Beyrut:s,Kabil:n,Taşkent:n,Almatı:n,Astana:r,Bakü:s,Tiflis:r,Erivan:n,Kahire:r,İskenderiye:s,Lagos:s,Nairobi:n,Johannesburg:n,Cape Town:s,Kazablanka:s,Cezayir:s,Addis Ababa:n,Kinşasa:r,Akra:s,Dar es Salaam:s,Sidney:s,Melbourne:s,Brisbane:r,Perth:r,Auckland:s,São Paulo:n,Rio de Janeiro:s,Buenos Aires:r,Lima:s,Bogotá:n,Santiago:n,Karakas:n,Brasília:l,Belo Horizonte:n,Medellín:n,Madrid:n,Barselona:s,Roma:r,Milano:n,Berlin:r,Hamburg:r,Münih:r,Viyana:r,Budapeşte:r,Prag:r,Varşova:r,Bükreş:n,Sofya:n,Atina:n,Moskova:r,St. Petersburg:r,Kiev:r,Minsk:n,Brüksel:n,Stockholm:s,Helsinki:n'.split(',').map(p => { const i = p.lastIndexOf(':'); return [p.slice(0, i), p.slice(i + 1)]; }));

/* ---------------- yerleşim çizicileri: S.A = arka katman (su öncesi), S.F = ön katman (su sonrası) ---------------- */
export const waterOf = n => n in WATER ? { s: 'sea', r: 'river', l: 'lake', n: null }[WATER[n]] : undefined;
export const BUILD = {
  buyuksehir(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S, yb = hz + 4.4 * u;
    ridge(A, W, H, hz - u, 5 * u, W * .18, rnd() * 6, S.cg('#8ea4b8', .8));
    const lmk = S.big ? S.big.lm : 'skyline', clr = lmHalf(S, lmk);
    for (let x = -10; x < W + 10;) { const w = (3 + rnd() * 4) * u, h = (7 + rnd() * 13) * u * (Math.abs(x + w / 2 - cx) < clr ? .45 : 1); bldg(S, A, x, hz + 2.5 * u, w, h, pick(rnd, TOWER), .78, null); x += w * (.55 + rnd() * .5); }
    for (let x = -10; x < W + 10;) { const w = (3.4 + rnd() * 4.5) * u, h = (9 + rnd() * 18) * u, near = Math.abs(x + w / 2 - cx) < clr; bldg(S, A, x, yb, w, near ? Math.min(h * .4, 9 * u) : h, pick(rnd, TOWER), .42, rnd() < .4 ? 'ant' : rnd() < .5 ? 'box' : 'step'); x += w * (.7 + rnd() * .5); }
    landmark(S, A, lmk, cx, yb);
    const wt = ({ sea: 's', lake: 'l', river: 'r' })[S.wt] || 'n', wh = wt === 'r' ? 6 * u : wt === 'n' ? 5.5 * u : 13.5 * u, y0 = yb + wh;
    if (wt === 'n') {
      rect(A, -10, yb, W + 20, wh, S.c('#b9b3a4', .08)); rect(A, -10, yb, W + 20, .5 * u, S.c('#8d887c', .08));
      for (let x = 0; x < W; x += 5 * u) rect(A, x, yb + 2.6 * u, 2.4 * u, .35 * u, S.c('#e8e4d4', .08));
    } else S.water = { rect: [-10, yb, W + 20, wh], c1: wt === 'r' ? '#4b86ae' : '#3f82b0', c2: wt === 'r' ? '#2b6290' : '#215c8a', amp: (wt === 'r' ? .15 : wt === 'l' ? .14 : .26) * u, kind: wt === 's' ? 'sea' : wt === 'l' ? 'lake' : 'river' };
    ground(S, F, y0, .8 * u, W * .3, S.grass, .02);
    rect(F, 0, y0 - .6 * u, W, 1.2 * u, S.c('#cfc8b8', .02));
    for (let x = 6 * u; x < W; x += (9 + rnd() * 7) * u) { S.tree(F, 'round', x, y0 + 4 * u + rnd() * 2 * u, (8 + rnd() * 4) * u); }
    for (let x = 3 * u; x < W; x += 12 * u) { line(F, x, y0 + 3 * u, x, y0 - 3.2 * u, .35 * u, S.c('#3b4352', 0)); if (S.night) { circ(F, x, y0 - 3.3 * u, 2 * u, 'rgba(255,214,140,.25)'); circ(F, x, y0 - 3.3 * u, .5 * u, css(warm)); } else circ(F, x, y0 - 3.3 * u, .5 * u, '#f3efe0'); }
  },
  sehir(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - .5 * u, 7 * u, W * .22, rnd() * 6, S.cg(S.grass, .75)); ridge(A, W, H, hz + 1 * u, 5 * u, W * .17, rnd() * 6, S.cg(S.grass, .55));
    for (let x = -10; x < W + 10;) { const w = (3 + rnd() * 3.5) * u, h = (5 + rnd() * 9) * u; bldg(S, A, x, hz + 4 * u, w, h, pick(rnd, WALLS), .5, rnd() < .3 ? 'box' : null); x += w * (.75 + rnd() * .5); }
    for (let x = -10; x < W + 10;) { const w = (3.5 + rnd() * 3.5) * u, h = (7 + rnd() * 10) * u; bldg(S, A, x, hz + 8 * u, w, h, pick(rnd, WALLS), .25, null); x += w * (.8 + rnd() * .5); }
    faith(S, A, cx + 6 * u, hz + 8 * u, 7 * u, .2); faith(S, A, cx - 24 * u, hz + 8 * u, 6 * u, .22);
    const y0 = hz + 12 * u, fy = ground(S, F, y0, 1.2 * u, W * .28, S.grass, .02);
    rect(F, 0, y0 + 4 * u, W, 5.5 * u, S.c('#6c6f78', .02)); for (let x = 0; x < W; x += 6 * u) rect(F, x, y0 + 6.5 * u, 3 * u, .4 * u, S.c('#e8e4d4', .02));
    for (let i = 0; i < 14; i++) S.tree(F, rnd() < .3 ? 'poplar' : 'round', rnd() * W, y0 + 1.5 * u + rnd() * 2 * u, (7 + rnd() * 4) * u, { d: .05 });
    for (let i = 0; i < 7; i++) S.dyn(rnd() < .5 ? 'round' : 'pine', rnd() * W, H - 1 * u - rnd() * 3 * u, (13 + rnd() * 6) * u);
  },
  kent(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - 1 * u, 9 * u, W * .24, rnd() * 6, S.cg(S.grass, .7)); ridge(A, W, H, hz + 2 * u, 6 * u, W * .2, rnd() * 6, S.cg(S.grass, .5));
    for (let r = 0; r < 3; r++) for (let x = -20; x < W + 20;) { const w = (3.2 + rnd() * 2.2) * u, h = (3 + rnd() * 3) * u; house(S, A, x, hz + (5 + r * 3.6) * u, w, h, pick(rnd, WALLS), pick(rnd, ROOFS), .42 - r * .13, true); x += w * (1.15 + rnd() * .7); }
    faith(S, A, cx - 8 * u, hz + 12 * u, 7 * u, .08);
    const y0 = hz + 15.5 * u; ground(S, F, y0, 1.4 * u, W * .26, S.grass, .02);
    for (let i = 0; i < 12; i++) S.tree(F, rnd() < .35 ? 'poplar' : 'round', rnd() * W, y0 + rnd() * 3 * u, (7 + rnd() * 4) * u, { d: .04 });
    for (let i = 0; i < 6; i++) S.dyn(rnd() < .5 ? 'round' : 'pine', rnd() * W, H - 1 * u - rnd() * 2.5 * u, (13 + rnd() * 6) * u);
  },
  kasaba(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - 1 * u, 8 * u, W * .26, rnd() * 6, S.cg(S.grass, .68));
    const fc = ['#9cbf5e', '#d8c564', '#b0914f', '#7fb052']; for (let i = 0; i < 6; i++) { const y = hz + 3 * u + i * 2.4 * u; ridge(A, W, H, y, .9 * u, W * .3, i * 1.7, S.cg(fc[i % 4], .45 - i * .05)); }
    for (let i = 0; i < 9; i++) { const x = cx - 38 * u + i * 9 * u + rnd() * 3 * u, y = hz + 10 * u + rnd() * 4 * u; house(S, A, x, y, (3.4 + rnd() * 1.6) * u, (3 + rnd() * 1.6) * u, pick(rnd, WALLS), pick(rnd, ROOFS), .25, true); }
    faith(S, A, cx + 4 * u, hz + 11 * u, 6.5 * u, .15);
    const y0 = hz + 16.5 * u; ground(S, F, y0, 1.4 * u, W * .24, S.grass, .02);
    for (let i = 0; i < 9; i++) S.tree(F, rnd() < .3 ? 'poplar' : 'round', rnd() * W, y0 + rnd() * 4 * u, (7 + rnd() * 3) * u, { d: .05 });
    for (let i = 0; i < 4; i++) S.dyn('round', rnd() * W, H - 1 * u - rnd() * 2.5 * u, (13 + rnd() * 5) * u);
  },
  koy(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - 4 * u, 11 * u, W * .25, rnd() * 6, S.cg(S.grass, .72)); ridge(A, W, H, hz + 1 * u, 8 * u, W * .2, rnd() * 6, S.cg(S.grass, .5));
    for (let i = 0; i < 40; i++) S.tree(A, rnd() < .5 ? 'pine' : 'round', rnd() * W, hz + 2 * u + rnd() * 3 * u, (4 + rnd() * 3) * u, { d: .5 });
    const y0 = hz + 9 * u, fy = ground(S, F, y0, 2 * u, W * .3, S.grass, .02, 3);
    const hx = [-30, -14, 3, 17, 30]; hx.forEach((dx, i) => { const x = cx + dx * u + (rnd() - .5) * 4 * u; house(S, F, x, fy(x) + (5 + rnd() * 3) * u, (5 + rnd() * 2) * u, (4 + rnd()) * u, pick(rnd, WALLS), pick(rnd, ROOFS), .08 - i * 0.005, true); });
    faith(S, F, cx - 6 * u, fy(cx - 6 * u) + 7 * u, 6 * u, .1);
    F.beginPath(); F.moveTo(-10, H); F.lineTo(-10, y0 + 14 * u); F.bezierCurveTo(W * .3, y0 + 7 * u, W * .6, y0 + 12 * u, W + 10, y0 + 6 * u); F.lineTo(W + 10, y0 + 9.5 * u); F.bezierCurveTo(W * .6, y0 + 15 * u, W * .3, y0 + 11 * u, -10, y0 + 18 * u); F.closePath(); F.fillStyle = S.c('#b59b72', .02); F.fill();
    for (let i = 0; i < 4; i++) { const x = rnd() * W, y = y0 + 4 * u + rnd() * 4 * u; ell(F, x, y, 2 * u, 1.3 * u, S.cg('#d9bf62', .05)); }
    for (let i = 0; i < 5; i++) S.dyn(rnd() < .4 ? 'poplar' : 'round', rnd() * W, H - .5 * u - rnd() * 2 * u, (14 + rnd() * 6) * u);
  },
  dag(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S, cap = S.c('#f3f7fb', .35);
    peaks(A, W, hz + 2 * u, 12 * u, 26 * u, 6, rnd, S.cg('#8fa5bd', .6), cap, .38);
    peaks(A, W, hz + 5 * u, 16 * u, 33 * u, 5, rnd, S.cg('#6f8aa3', .4), S.c('#f6f9fc', .25), .4);
    const by = hz + 9 * u; poly(A, [[cx - 28 * u, by], [cx - 2 * u, by - 46 * u], [cx + 4 * u, by - 41 * u], [cx + 30 * u, by]], S.cg('#5d7a95', .22)); poly(A, [[cx - 2 * u, by - 46 * u], [cx + 4 * u, by - 41 * u], [cx + 30 * u, by], [cx + 4 * u, by]], S.cg('#476580', .22));
    poly(A, [[cx - 2 * u, by - 46 * u], [cx - 9 * u, by - 33 * u], [cx - 6 * u, by - 34 * u], [cx - 3 * u, by - 30 * u], [cx + 1 * u, by - 34 * u], [cx + 4 * u, by - 41 * u]], S.c('#f8fbff', .15));
    for (let i = 0; i < 46; i++) S.tree(A, rnd() < .85 ? 'pine' : 'round', rnd() * W, hz + 8 * u + rnd() * 5 * u, (5 + rnd() * 5) * u, { d: .3 });
    S.water = { rect: [-10, hz + 13 * u, W + 20, 9 * u], c1: '#4f86a8', c2: '#2a5d80', amp: .15 * u, kind: 'lake' };
    ground(S, F, hz + 21 * u, 1.6 * u, W * .22, S.grass, .02);
    for (let i = 0; i < 16; i++) S.dyn('pine', rnd() * W, H - rnd() * 4 * u - 1 * u, (11 + rnd() * 9) * u);
  },
  col(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S, sand = S.sand;
    [[-30, 18, 8], [26, 24, 10], [50, 14, 7]].forEach(([dx, w, h]) => { const x = cx + dx * u; poly(A, [[x - w * u, hz + 2 * u], [x - w * .8 * u, hz - h * u], [x + w * .8 * u, hz - h * u], [x + w * u, hz + 2 * u]], S.c('#c98b62', .6)); });
    ridge(A, W, H, hz + 1 * u, 3 * u, W * .3, rnd() * 6, S.cg(shade(hex(sand), -.06), .5)); ridge(A, W, H, hz + 6 * u, 5 * u, W * .26, rnd() * 6, S.cg(sand, .25));
    const fy = ridge(A, W, H, hz + 12 * u, 6 * u, W * .22, rnd() * 6, lg(A, 0, hz + 6 * u, 0, H, [[0, S.cg(shade(hex(sand), .08), .05)], [1, S.cg(shade(hex(sand), -.16), .05)]]));
    for (let i = 0; i < 8; i++) { const x = rnd() * W, y = fy(x) + 3 * u + rnd() * (H - fy(x) - 5 * u); ell(A, x, y, (2 + rnd() * 3) * u, .6 * u, S.cg(shade(hex(sand), .12), .05)); }
    const am = S.lon < -30;
    for (let i = 0; i < 7; i++) { const x = rnd() * W, y = fy(x) + 4 * u + rnd() * 8 * u; if (am) S.tree(A, 'cactus', x, y, (5 + rnd() * 6) * u, { d: .08 }); else S.tree(A, 'bush', x, y, (2.5 + rnd() * 2) * u, { c: '#8f8a4a', d: .08 }); }
    if (!am) { ell(A, cx + 22 * u, fy(cx + 22 * u) + 6 * u, 6 * u, 1.4 * u, S.c('#3f8fb0', .1)); for (let i = 0; i < 4; i++) S.dyn('palm', cx + 17 * u + i * 3.6 * u + rnd() * 2 * u, fy(cx + 22 * u) + 6 * u + rnd() * 1.5 * u, (11 + rnd() * 6) * u); }
    for (let i = 0; i < 5; i++) { const x = rnd() * W, y = fy(x) + 8 * u + rnd() * 8 * u; poly(A, [[x - 2 * u, y], [x - 1.2 * u, y - 1.8 * u], [x + 1 * u, y - 2.2 * u], [x + 2.2 * u, y]], S.c('#9a7a58', .05)); }
  },
  bataklik(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - 1.5 * u, 3 * u, W * .2, rnd() * 6, S.cg('#3f6a45', .7));
    for (let i = 0; i < 70; i++) S.tree(A, rnd() < .3 ? 'dead' : 'round', rnd() * W, hz + .5 * u + rnd() * 2 * u, (4 + rnd() * 4) * u, { d: .6, c: '#35603e' });
    S.water = { rect: [-10, hz + 2.4 * u, W + 20, H - hz], c1: '#5c7d5e', c2: '#2c4a3a', amp: .12 * u, kind: 'swamp' };
    S.mist = [{ y: hz + 1 * u, h: 8 * u, a: .5 }, { y: hz + 9 * u, h: 8 * u, a: .28 }];
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = hz + 6 * u + rnd() * (H - hz - 8 * u); ell(F, x, y, (1.6 + rnd() * 1.6) * u * (y / H + .4), .5 * u * (y / H + .4), S.c('#6fa05a', .05)); }
    [[.1, 12], [.32, 8], [.58, 10], [.84, 14]].forEach(([fx2, w], i) => { const x = W * fx2, y = hz + (9 + (i % 2) * 6) * u; ell(F, x, y + 1.2 * u, w * u, 2 * u, S.c('#3b4a36', .05)); S.tree(F, i % 2 ? 'dead' : 'round', x, y, (9 + rnd() * 6) * u, { c: '#3b6a3e', d: .1 }); });
    for (let i = 0; i < 10; i++) S.dyn('reed', rnd() < .5 ? rnd() * W * .22 : W * (.78 + rnd() * .22), H - rnd() * 6 * u, (9 + rnd() * 8) * u);
    S.fire = night => night ? 36 : 0;
  },
  orman(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - 2 * u, 7 * u, W * .2, rnd() * 6, S.cg(S.pine, .7));
    for (let r = 0; r < 5; r++) {
      const y = hz + (1 + r * 4.4) * u, h = (7 + r * 4.4) * u, d = .5 - r * .1; ridge(A, W, H, y - h * .15, 1.5 * u, W * .2, r * 2, S.cg(shade(hex(S.grass), -.15), d));
      for (let x = -10 + rnd() * 10; x < W + 10; x += h * (.5 + rnd() * .3)) S.tree(A, rnd() < .66 ? 'pine' : 'round', x, y + rnd() * 1.2 * u, h * (.8 + rnd() * .4), { d: Math.max(0, d) });
    }
    S.mist = [{ y: hz + 3 * u, h: 7 * u, a: .35 }, { y: hz + 12 * u, h: 7 * u, a: .22 }];
    const y0 = hz + 24 * u; ground(S, F, y0, 1.5 * u, W * .22, shade(hex(S.grass), -.12), .02);
    F.beginPath(); F.moveTo(cx - 3 * u, hz + 14 * u); F.bezierCurveTo(cx + 12 * u, hz + 22 * u, cx - 20 * u, hz + 28 * u, cx - 14 * u, H); F.lineTo(cx + 36 * u, H); F.bezierCurveTo(cx + 14 * u, hz + 30 * u, cx + 14 * u, hz + 20 * u, cx + 3 * u, hz + 14 * u); F.closePath(); F.fillStyle = S.cg('#b49a6c', .02); F.fill();
    for (let i = 0; i < 9; i++) S.dyn(rnd() < .55 ? 'pine' : 'round', i < 5 ? rnd() * W * .22 : W * (.78 + rnd() * .22), H - rnd() * 4 * u, (22 + rnd() * 12) * u);
    if (!S.night && S.sun > .5) for (let i = 0; i < 4; i++) { const x = W * (.45 + i * .1); poly(A, [[x, 0], [x + 3 * u, 0], [x - 12 * u + i * 3 * u, hz + 20 * u], [x - 24 * u + i * 3 * u, hz + 20 * u]], 'rgba(255,244,190,.07)'); }
  },
  yagmurormani(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - 3 * u, 6 * u, W * .18, rnd() * 6, S.cg('#2a6e3e', .65));
    for (let r = 0; r < 5; r++) {
      const y = hz + (r * 4.4) * u, h = (9 + r * 5) * u, d = .5 - r * .1; ridge(A, W, H, y - h * .25, 2 * u, W * .17, r * 3, S.cg('#1f6a38', Math.max(0, d)));
      for (let x = -10 + rnd() * 10; x < W + 10; x += h * (.45 + rnd() * .25)) S.tree(A, rnd() < .3 ? 'palm' : 'tropical', x, y + rnd() * 1.2 * u, h * (.8 + rnd() * .4), { d: Math.max(0, d), v: (rnd() - .6) * .2 });
    }
    S.mist = [{ y: hz + 1 * u, h: 8 * u, a: .5 }, { y: hz + 12 * u, h: 8 * u, a: .3 }];
    ground(S, F, hz + 26 * u, 1.5 * u, W * .2, '#2f7a3a', .02);
    for (let i = 0; i < 6; i++) S.dyn('fern', rnd() * W, H - rnd() * 3 * u, (10 + rnd() * 8) * u);
    [W * .035, W * .965].forEach(x => { rect(F, x - 2.2 * u, 0, 4.4 * u, H, S.c('#3b2d22', .02)); rect(F, x - .4 * u, 0, 1.2 * u, H, S.c('#54402f', .02)); });
  },
  coltepeleri(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S, band = ['#c9744a', '#b6603c', '#d08a58', '#a85a3a'];
    const mesa = (x, y, w, h, d) => {
      const p = [[x, y], [x + w * .08, y - h * .55], [x + w * .14, y - h * .58], [x + w * .2, y - h], [x + w * .8, y - h], [x + w * .88, y - h * .6], [x + w * .94, y - h * .55], [x + w, y]];
      poly(A, p, S.c(band[0], d)); A.save(); path(A, p); A.clip(); for (let i = 0; i < 6; i++) rect(A, x, y - h + h * (i / 6), w, h / 6 * .55, S.c(band[(i + 1) % 4], d)); rect(A, x + w * .62, y - h, w * .38, h, 'rgba(60,20,10,.14)'); A.restore();
    };
    mesa(cx - 48 * u, hz + 3 * u, 26 * u, 14 * u, .55); mesa(cx - 6 * u, hz + 3 * u, 34 * u, 20 * u, .45); mesa(cx + 34 * u, hz + 3 * u, 20 * u, 11 * u, .55);
    ridge(A, W, H, hz + 5 * u, 4 * u, W * .28, rnd() * 6, S.cg(S.sand, .25)); const fy = ridge(A, W, H, hz + 12 * u, 5 * u, W * .22, rnd() * 6, lg(A, 0, hz + 7 * u, 0, H, [[0, S.cg(shade(hex(S.sand), .06), .05)], [1, S.cg(shade(hex(S.sand), -.16), .05)]]));
    [[-14, 17], [-5, 24], [9, 19], [18, 14]].forEach(([dx, hh]) => { const x = cx + dx * u, y = fy(x) + 7 * u, w = 2.2 * u; poly(A, [[x - w, y], [x - w * .6, y - hh * u * .6], [x - w * .8, y - hh * u * .62], [x - w * .55, y - hh * u], [x + w * .55, y - hh * u], [x + w * .8, y - hh * u * .62], [x + w * .6, y - hh * u * .6], [x + w, y]], S.c('#b8643f', .08)); rect(A, x + w * .2, y - hh * u, w * .6, hh * u, 'rgba(60,20,10,.15)'); });
    for (let i = 0; i < 9; i++) { const x = rnd() * W, y = fy(x) + 4 * u + rnd() * 10 * u; S.tree(A, 'bush', x, y, (2 + rnd() * 2) * u, { c: '#8f8a4a', d: .08 }); }
    S.windStripe = true;
  },
  tepe(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - 1 * u, 6 * u, W * .3, rnd() * 6, S.cg(S.grass, .6)); const f2 = ridge(A, W, H, hz + 4 * u, 8 * u, W * .26, rnd() * 6, S.cg(S.grass2, .35));
    const mx = cx - 22 * u; line(A, mx, f2(mx) + 1 * u, mx, f2(mx) - 9 * u, .9 * u, S.c('#e8e0d0', .3)); S.spin.push({ x: mx, y: f2(mx) - 9 * u, r: 7 * u, sp: 1.1, n: 4, k: 'mill' });
    const f3 = ground(S, F, hz + 12 * u, 9 * u, W * .3, S.grass, .02, 2);
    F.beginPath(); F.moveTo(cx - 26 * u, H); F.bezierCurveTo(cx - 20 * u, hz + 28 * u, cx + 14 * u, hz + 22 * u, cx + 10 * u, hz + 16 * u); F.lineTo(cx + 14 * u, hz + 16 * u); F.bezierCurveTo(cx + 22 * u, hz + 24 * u, cx - 4 * u, hz + 30 * u, cx + 4 * u, H); F.closePath(); F.fillStyle = S.cg('#cdb98a', .03); F.fill();
    for (let i = 0; i < 70; i++) { const x = rnd() * W, y = f3(x) + 2 * u + rnd() * (H - f3(x) - 3 * u); circ(F, x, y, (.3 + rnd() * .35) * u, S.cg(pick(rnd, ['#f4e45a', '#f6f1f1', '#e9758a', '#a98ee8']), .05)); }
    const tx = cx + 12 * u; S.dyn('round', tx, f3(tx) + 1 * u, 22 * u, { v: .06 }); for (let i = 0; i < 5; i++) S.dyn('round', rnd() * W, H - rnd() * 2 * u, (12 + rnd() * 6) * u);
  },
  ormanlitepe(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    [[hz - 1 * u, 7 * u, .65], [hz + 4 * u, 8 * u, .45], [hz + 9.5 * u, 9 * u, .28]].forEach(([y, amp, d], r) => {
      const fy = ridge(A, W, H, y, amp, W * (.3 - r * .04), rnd() * 6, S.cg(shade(hex(S.grass), -.1 - r * .02), d));
      for (let x = -10; x < W + 10; x += (2.2 + r * 1) * u * (.7 + rnd() * .6)) S.tree(A, rnd() < .55 ? 'pine' : 'round', x, fy(x) + 1.2 * u + rnd() * 1.5 * u, (4.5 + r * 2.4 + rnd() * 2) * u, { d: Math.max(0, d - .02), v: (rnd() - .5) * .22 });
    });
    S.mist = [{ y: hz + 3 * u, h: 7 * u, a: .3 }];
    const f3 = ground(S, F, hz + 17 * u, 5 * u, W * .26, S.grass, .02, 4); for (let x = -10; x < W + 10; x += 3.2 * u * (.6 + rnd() * .8)) S.tree(F, rnd() < .5 ? 'pine' : 'round', x, f3(x) + 2 * u + rnd() * 6 * u, (8 + rnd() * 4) * u, { d: .02 });
    for (let i = 0; i < 8; i++) S.dyn(rnd() < .55 ? 'pine' : 'round', rnd() * W, H - rnd() * 3 * u, (18 + rnd() * 10) * u);
  },
  yamac(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - 3 * u, 8 * u, W * .26, rnd() * 6, S.cg('#7f9bb0', .75)); ridge(A, W, H, hz + 1 * u, 7 * u, W * .22, rnd() * 6, S.cg(S.grass, .55)); ridge(A, W, H, hz + 5 * u, 6 * u, W * .2, rnd() * 6, S.cg(S.grass, .38));
    const sy = x => hz + 1 * u + Math.pow(Math.max(0, x) / W, 1.15) * (H - hz) * .62 + 2.4 * u * hn(x, 3, 170);
    A.beginPath(); A.moveTo(-10, H); for (let x = -10; x <= W + 12; x += 8) A.lineTo(x, sy(x)); A.lineTo(W + 12, H); A.closePath(); A.fillStyle = lg(A, 0, hz, 0, H, [[0, S.cg(S.grass2, .08)], [1, S.cg(shade(hex(S.grass), -.2), .02)]]); A.fill();
    A.beginPath(); A.moveTo(W * .18, sy(W * .18) + 2 * u); for (let i = 1; i <= 8; i++) { const x = W * (.18 + i * .1), y = sy(x) + (4 + i * 1.5) * u * (i % 2 ? 1 : .6); A.lineTo(x - (i % 2 ? 6 : -4) * u, y); } A.lineWidth = 1.5 * u; A.strokeStyle = S.cg('#cdb98a', .04); A.lineCap = 'round'; A.lineJoin = 'round'; A.stroke();
    for (let i = 0; i < 9; i++) { const x = rnd() * W, y = sy(x) + (3 + rnd() * 10) * u; poly(A, [[x - 2 * u, y], [x - 1.3 * u, y - 1.6 * u], [x + 1.3 * u, y - 1.9 * u], [x + 2.2 * u, y]], S.c('#8a8f96', .08)); }
    for (let i = 0; i < 30; i++) { const x = rnd() * W, y = sy(x) + (2 + rnd() * 16) * u; S.tree(A, rnd() < .5 ? 'pine' : 'round', x, y, (5 + rnd() * 5 + (y - hz) / u * .22) * u, { d: .05 }); }
    const hx = W * .58; house(S, A, hx, sy(hx) + 5 * u, 6 * u, 4.4 * u, '#d8c29c', '#8f4d38', .04, true);
    for (let i = 0; i < 6; i++) S.dyn(rnd() < .5 ? 'pine' : 'round', rnd() * W, H - rnd() * 3 * u, (16 + rnd() * 9) * u);
  },
  ova(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S, cols = ['#8fb256', '#d8c25a', '#a98a4e', '#6fa04a', '#c9b45e', '#86b05a'];
    ridge(A, W, H, hz, 2 * u, W * .35, rnd() * 6, S.cg('#9fb2bc', .8));
    for (let i = 0; i < 12; i++) S.tree(A, 'poplar', cx - 40 * u + i * 3.4 * u, hz + 1.5 * u, 4.5 * u, { d: .55 });
    for (let k = 0; k < 7; k++) {
      const t0 = Math.pow(k / 7, 1.9), t1 = Math.pow((k + 1) / 7, 1.9), y0 = hz + (H - hz) * t0, y1 = hz + (H - hz) * t1;
      rect(A, 0, y0, W, y1 - y0 + 1, S.cg(cols[k % 6], .25 * (1 - t0))); const n = 26;
      for (let i = -n; i <= n; i++) { const xb = cx + i * W * .08; A.beginPath(); A.moveTo(cx + (xb - cx) * (y0 - hz) / (H - hz), y0); A.lineTo(cx + (xb - cx) * (y1 - hz) / (H - hz), y1); A.lineWidth = Math.max(.5, (y1 - y0) * .04); A.strokeStyle = 'rgba(40,50,20,.16)'; A.stroke(); }
    }
    const bx = cx + 16 * u, by = hz + 3.4 * u; rect(A, bx, by - 4 * u, 5 * u, 4 * u, S.c('#b5523b', .4)); poly(A, [[bx - .4 * u, by - 4 * u], [bx + 2.5 * u, by - 6.6 * u], [bx + 5.4 * u, by - 4 * u]], S.c('#6b3a2a', .4)); rect(A, bx + 5.6 * u, by - 6 * u, 1.8 * u, 6 * u, S.c('#c9c9c4', .4));
    [[-34, 1.5], [-8, 1], [36, 1.8]].forEach(([dx, s]) => { const tx = cx + dx * u, ty = hz + .8 * u; line(A, tx, ty, tx, ty - 7 * u * s, .5 * u * s, S.c('#e8ecef', .5)); S.spin.push({ x: tx, y: ty - 7 * u * s, r: 4.2 * u * s, sp: .8, n: 3, k: 'turb' }); });
    for (let i = 0; i < 8; i++) S.dyn(rnd() < .6 ? 'poplar' : 'round', rnd() * W, H - rnd() * 3 * u, (14 + rnd() * 6) * u);
  },
  vadi(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    peaks(A, W, hz + 2 * u, 10 * u, 22 * u, 5, rnd, S.cg('#8fa5bd', .65), S.c('#f3f7fb', .4), .3);
    ridge(A, W, H, hz + 6 * u, 3 * u, W * .3, rnd() * 6, lg(A, 0, hz + 3 * u, 0, H, [[0, S.cg('#7aa05c', .3)], [1, S.cg(S.grass, .02)]]));
    const wall = (sgn, d, pts) => { A.beginPath(); A.moveTo(sgn > 0 ? W + 10 : -10, H); pts.forEach(([fx2, y]) => A.lineTo(sgn > 0 ? W * (1 - fx2) : W * fx2, y)); A.lineTo(sgn > 0 ? W * (1 - pts[pts.length - 1][0]) : W * pts[pts.length - 1][0], H); A.closePath(); A.fillStyle = lg(A, 0, hz - 30 * u, 0, H, [[0, S.cg('#6f8f6a', d)], [1, S.cg(S.grass, d * .3)]]); A.fill(); };
    wall(-1, .35, [[-.02, hz - 28 * u], [.1, hz - 22 * u], [.2, hz - 9 * u], [.3, hz + 2 * u], [.38, hz + 7 * u], [.44, hz + 12 * u], [.46, H]]); wall(1, .35, [[-.02, hz - 24 * u], [.1, hz - 19 * u], [.19, hz - 8 * u], [.28, hz + 3 * u], [.36, hz + 8 * u], [.42, hz + 13 * u], [.45, H]]);
    for (let i = 0; i < 46; i++) { const sgn = i % 2 ? 1 : -1, t = rnd(), x = sgn < 0 ? W * (.03 + t * .36) : W * (.97 - t * .35), y = hz + 12 * u - (1 - t) * 8 * u + rnd() * 10 * u; S.tree(A, rnd() < .65 ? 'pine' : 'round', x, y, (5 + t * 8 + rnd() * 4) * u, { d: .25 - t * .2 }); }
    const rv = riverPath(S, hz + 7 * u, H + 2 * u, 3 * u, W * .24, 12 * u, 1.3, cx); S.water = { path: rv.p, bbox: [0, hz + 7 * u, W, H - hz], c1: '#6aa0bf', c2: '#2f6a90', amp: .2 * u, kind: 'river' };
    ground(S, F, H - 3 * u, 1 * u, W * .2, S.grass, .02); for (let i = 0; i < 7; i++) S.dyn(rnd() < .5 ? 'pine' : 'round', rnd() < .5 ? rnd() * W * .2 : W * (.8 + rnd() * .2), H - rnd() * 3 * u, (16 + rnd() * 8) * u);
  },
  nehir(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz - 2 * u, 8 * u, W * .28, rnd() * 6, S.cg('#86a0b2', .72)); const f2 = ridge(A, W, H, hz + 2 * u, 6 * u, W * .22, rnd() * 6, S.cg(S.grass, .5));
    for (let i = 0; i < 50; i++) { const x = rnd() * W; S.tree(A, rnd() < .5 ? 'round' : 'poplar', x, f2(x) + 1 * u + rnd() * 3 * u, (4 + rnd() * 3) * u, { d: .45 }); }
    ground(S, A, hz + 6 * u, 3 * u, W * .3, S.grass, .12, 2);
    const rv = riverPath(S, hz + 5 * u, H + 2 * u, 3.5 * u, W * .3, 16 * u, .4, cx); S.water = { path: rv.p, bbox: [0, hz + 5 * u, W, H - hz], c1: '#6aa3c4', c2: '#2d6b93', amp: .2 * u, kind: 'river' };
    const by = hz + 15 * u, [bl, br] = rv.at(by); rect(F, bl - 4 * u, by - 2.6 * u, br - bl + 8 * u, 1.3 * u, S.c('#b9ad96', .1)); rect(F, bl - 4 * u, by - 2.6 * u, br - bl + 8 * u, .35 * u, S.c('#8d826e', .1));
    for (let i = 0; i < 4; i++) { const bw = (br - bl) / 4, bx = bl + bw * (i + .5); F.beginPath(); F.moveTo(bx - bw * .38, by - 1.3 * u); F.arc(bx, by - 1.3 * u, bw * .38, Math.PI, 0); F.closePath(); F.fillStyle = S.c('#4d5f78', .1); F.fill(); }
    rect(F, bl - 4 * u, by - 1.3 * u, br - bl + 8 * u, 1.3 * u, S.c('#a99d86', .1));
    for (let i = 0; i < 16; i++) { const y = hz + 8 * u + rnd() * (H - hz - 8 * u), [l, r] = rv.at(y), side = rnd() < .5, x = side ? l - rnd() * 14 * u : r + rnd() * 14 * u; S.tree(F, rnd() < .6 ? 'round' : 'poplar', x, y + 1 * u, (6 + (y - hz) / u * .3) * u, { d: .06 }); }
    for (let i = 0; i < 7; i++) S.dyn('reed', rnd() < .5 ? rnd() * W * .18 : W * (.82 + rnd() * .18), H - rnd() * 5 * u, (9 + rnd() * 7) * u);
  },
  ada(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz, 1.5 * u, W * .3, rnd() * 6, S.cg('#9bb2c2', .85)); [[-40, 6], [38, 8], [52, 4]].forEach(([dx, w]) => { const x = cx + dx * u; poly(A, [[x - w * u, hz + .5 * u], [x - w * .4 * u, hz - 1.6 * u], [x + w * .4 * u, hz - 1.4 * u], [x + w * u, hz + .5 * u]], S.cg('#8aa3b0', .6)); });
    S.water = { rect: [-10, hz, W + 20, H - hz], c1: '#3c7ea8', c2: '#1a5686', amp: .3 * u, kind: 'sea' };
    const ix = cx, iy = hz + 11 * u; ell(F, ix, iy + 1.2 * u, 30 * u, 3.2 * u, 'rgba(10,30,50,.25)');
    F.beginPath(); F.moveTo(ix - 28 * u, iy); F.bezierCurveTo(ix - 22 * u, iy - 15 * u, ix - 4 * u, iy - 24 * u, ix + 10 * u, iy - 18 * u); F.bezierCurveTo(ix + 22 * u, iy - 14 * u, ix + 26 * u, iy - 6 * u, ix + 30 * u, iy); F.closePath(); F.fillStyle = lg(F, 0, iy - 24 * u, 0, iy, [[0, S.cg(S.grass2, .06)], [1, S.cg(S.grass, .06)]]); F.fill();
    F.beginPath(); F.moveTo(ix - 28 * u, iy); F.bezierCurveTo(ix - 12 * u, iy + 1.5 * u, ix + 16 * u, iy + 2.4 * u, ix + 30 * u, iy); F.lineTo(ix + 29 * u, iy - 3 * u); F.bezierCurveTo(ix + 10 * u, iy - 1.4 * u, ix - 14 * u, iy - 2 * u, ix - 27 * u, iy - 3 * u); F.closePath(); F.fillStyle = S.c('#7b756b', .05); F.fill();
    for (let i = 0; i < 13; i++) { const x = ix - 22 * u + rnd() * 40 * u, y = iy - 3 * u - rnd() * 10 * u * (1 - Math.abs(x - ix) / (28 * u)); S.tree(F, rnd() < .5 ? 'pine' : 'round', x, y, (4 + rnd() * 4) * u, { d: .05 }); }
    lighthouse(S, F, ix + 14 * u, iy - 13 * u, 9 * u, .04);
    for (let i = 0; i < 6; i++) { const x = i < 3 ? rnd() * W * .2 : W * (.82 + rnd() * .18), y = H - rnd() * 4 * u; poly(F, [[x - 6 * u, H + 2 * u], [x - 4 * u, y - 3 * u], [x + 1 * u, y - 4.4 * u], [x + 5 * u, y - 1.4 * u], [x + 7 * u, H + 2 * u]], S.c('#4b4f58', .02)); }
  },
  tropikalada(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz, 1.2 * u, W * .3, rnd() * 6, S.cg('#7fb7c4', .85));
    S.water = { rect: [-10, hz, W + 20, H - hz], c1: '#1c93bf', c2: '#4fe0cc', amp: .25 * u, kind: 'sea', tropic: true };
    const ix = cx, iy = hz + 12 * u; ell(F, ix, iy + 1.5 * u, 36 * u, 6 * u, 'rgba(120,235,225,.35)'); ell(F, ix, iy + 1 * u, 30 * u, 4.2 * u, 'rgba(180,250,240,.4)');
    F.beginPath(); F.moveTo(ix - 28 * u, iy + 1.5 * u); F.bezierCurveTo(ix - 20 * u, iy - 5 * u, ix + 20 * u, iy - 5.5 * u, ix + 28 * u, iy + 1.5 * u); F.bezierCurveTo(ix + 10 * u, iy + 3.4 * u, ix - 10 * u, iy + 3.4 * u, ix - 28 * u, iy + 1.5 * u); F.closePath(); F.fillStyle = lg(F, 0, iy - 5 * u, 0, iy + 3 * u, [[0, S.cg('#f0dca4', .02)], [1, S.cg('#e2c685', .02)]]); F.fill();
    const hx = ix - 8 * u; rect(F, hx - 3 * u, iy - 3 * u, .5 * u, 3 * u, S.c('#7a5a3a', .02)); rect(F, hx + 2.5 * u, iy - 3 * u, .5 * u, 3 * u, S.c('#7a5a3a', .02)); rect(F, hx - 3.2 * u, iy - 3.4 * u, 6.6 * u, .6 * u, S.c('#8a6a46', .02)); poly(F, [[hx - 4.2 * u, iy - 3.4 * u], [hx, iy - 7.4 * u], [hx + 4.4 * u, iy - 3.4 * u]], S.c('#b8924a', .02));
    for (let i = 0; i < 5; i++) S.dyn('palm', ix - 20 * u + i * 9 * u + rnd() * 3 * u, iy - 1.5 * u + rnd() * 2 * u, (12 + rnd() * 6) * u);
    for (let i = 0; i < 4; i++) { const x = rnd() * W, y = H - rnd() * 3 * u; ell(F, x, y + 1 * u, 6 * u, 3 * u, S.c('#5b5f66', .02)); }
    S.dyn('palm', W * .08, H - 1 * u, 26 * u); S.dyn('palm', W * .93, H - 1 * u, 22 * u);
  },
  yarimada(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S;
    ridge(A, W, H, hz, 3 * u, W * .3, rnd() * 6, S.cg('#9bb2c2', .85)); ridge(A, W, H, hz + .5 * u, 2 * u, W * .2, rnd() * 6, S.cg('#7fa08a', .75));
    S.water = { rect: [-10, hz, W + 20, H - hz], c1: '#3a85b0', c2: '#1b5c8c', amp: .3 * u, kind: 'sea' };
    const tip = [cx, hz + 6 * u];
    F.beginPath(); F.moveTo(W * .1, H + 2 * u); F.bezierCurveTo(W * .24, hz + 24 * u, cx - 14 * u, hz + 14 * u, tip[0] - 2 * u, tip[1]); F.quadraticCurveTo(cx + 1 * u, tip[1] - 2 * u, tip[0] + 2 * u, tip[1]); F.bezierCurveTo(cx + 14 * u, hz + 14 * u, W * .8, hz + 22 * u, W * .92, H + 2 * u); F.closePath();
    F.fillStyle = lg(F, 0, tip[1], 0, H, [[0, S.cg(S.grass2, .1)], [1, S.cg(S.grass, .02)]]); F.fill(); F.lineWidth = 1.1 * u; F.strokeStyle = S.cg('#eadcb0', .04); F.stroke();
    lighthouse(S, F, tip[0], tip[1] + .4 * u, 6 * u, .1);
    for (let i = 0; i < 30; i++) { const t = rnd(), y = tip[1] + 3 * u + t * (H - tip[1] - 5 * u), half = lerp(2 * u, W * .38, Math.pow(t, 1.1)) * .8; S.tree(F, rnd() < .5 ? 'pine' : 'round', cx + (rnd() - .5) * 2 * half, y, (3 + t * 12) * u, { d: .08 - t * .06 }); }
    for (let i = 0; i < 6; i++) S.dyn(rnd() < .5 ? 'pine' : 'round', W * (.32 + rnd() * .36), H - rnd() * 2 * u, (16 + rnd() * 8) * u);
  },
  sahil(S) {
    const { A, F, W, H, u, hz, cx, rnd } = S, trop = S.biome === 'trop' || S.biome === 'med';
    ridge(A, W, H, hz, 1.6 * u, W * .3, rnd() * 6, S.cg('#9bb2c2', .85)); const f2 = ridge(A, W, H, hz + .6 * u, 5 * u, W * .18, rnd() * 6, S.cg('#7fa08a', .7)); for (let i = 0; i < 6; i++) { const x = rnd() * W * .35; S.tree(A, 'pine', x, f2(x) + 1 * u, 4 * u, { d: .6 }); }
    S.water = { rect: [-10, hz + .5 * u, W + 20, 15.5 * u], c1: trop ? '#2f8fba' : '#3b7ca8', c2: trop ? '#3dd0c4' : '#2a6a96', amp: .35 * u, kind: 'sea', tropic: trop };
    const sx = W * .72, sy = hz + 6 * u; poly(A, [[sx, sy], [sx, sy - 7 * u], [sx + 3.2 * u, sy - .6 * u]], S.c('#f4f0e6', .15)); poly(A, [[sx - .4 * u, sy], [sx - .4 * u, sy - 5 * u], [sx - 2.8 * u, sy - .4 * u]], S.c('#e4dcc8', .15)); poly(A, [[sx - 3.6 * u, sy + .2 * u], [sx + 4 * u, sy + .2 * u], [sx + 2.6 * u, sy + 1.2 * u], [sx - 2.4 * u, sy + 1.2 * u]], S.c('#6a4a34', .15));
    const y0 = hz + 15.5 * u; ground(S, F, y0, 1 * u, W * .3, '#b9a87c', .02); rect(F, 0, y0 + .2 * u, W, 2.2 * u, S.c('#6f6a58', .02));
    const sf = ground(S, F, y0 + 2.4 * u, 1.2 * u, W * .28, '#e6d3a0', .02, 4);
    S.foam = { y: y0 + .4 * u, amp: .8 * u }; for (let i = 0; i < 4; i++) { const x = W * (.1 + i * .22 + rnd() * .05), y = sf(x) + 5 * u + rnd() * 6 * u; poly(F, [[x - 4.5 * u, y], [x, y - 4.2 * u], [x + 4.5 * u, y]], S.c(pick(rnd, ['#e5584a', '#f0b43a', '#3d8fd0', '#e9e4da']), .02)); line(F, x, y - 4 * u, x, y + 3.6 * u, .3 * u, S.c('#5c4a38', .02)); ell(F, x + 6 * u, y + 2 * u, 3 * u, .8 * u, S.c('#e5d3b0', .02)); }
    for (let i = 0; i < 5; i++) S.dyn(trop ? 'palm' : 'pine', rnd() < .5 ? rnd() * W * .25 : W * (.75 + rnd() * .25), H - rnd() * 3 * u, (16 + rnd() * 9) * u);
    poly(F, [[-10, H], [-10, y0 + 3 * u], [8 * u, y0 + 6 * u], [14 * u, H]], S.c('#6a6e78', .02));
  }
};
