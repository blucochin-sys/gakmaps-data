/* GakMaps Donanım: üç boyutlu telefon. Tamamen kodla çizilir; model ailesine göre temsilî tasarım, gerçek cihazın birebir kopyası ya da gerçek logo değildir. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TAU, hash, rnd, studioEnv, backdrop, contactShadow, canvasTex, mat, rbox, cyl, slab, face, disposeTree, memo } from './hw-kit.js';

const u = v => v / 22; // mm → sahne birimi

/* diğer markalar: [kamera yerleşimi, renk, arka yüzey] */
const BRANDS = {
  Motorola: ['moto', null, 'matte'], 'General Mobile': ['pillH', ['#1f3f6e', '#122845']], Casper: ['corner2', ['#5b2a86', '#2d1546']], Reeder: ['centerV', ['#0f5f5a', '#083331']], HMD: ['pillStack', ['#c2477a', '#8a2b52'], 'matte'],
  ASUS: ['duoBig', ['#3a3f48', '#22252c'], 'matte'], ZTE: ['wideBar', ['#24486b', '#142a42']], Nubia: ['wideBar', ['#17181d', '#08090c']], Lenovo: ['centerV', ['#2b2f36', '#14161a']], LG: ['topRow', ['#7d2a3c', '#4a1522']],
  HTC: ['centerTop', ['#1d6f8c', '#0f3f52']], BlackBerry: ['corner2', ['#1c1d20', '#0c0d0f'], 'matte'], Fairphone: ['triRing', ['#4a6b5c', '#2b4238'], 'matte'], Meizu: ['pillV', ['#e8e9ee', '#c7c9d1']], TCL: ['topRow', ['#1b5e9a', '#0e3659']],
  Alcatel: ['pillH', ['#37474f', '#1f2a30']], Sharp: ['circleC', ['#d8d3c8', '#b5aea0'], 'matte'], Cubot: ['corner2', ['#8a1c1c', '#4e0d0d']], UMIDIGI: ['centerTop', ['#20306b', '#111b3f']], Itel: ['duoBig', ['#2f6fb0', '#1a416a']], Vestel: ['centerV', ['#8d939e', '#656b76']]
};
/* ---------- model ailesi → biçim ---------- */
function spec(p) {
  const b = p.brand, m = String(p.model), y = p.year || 2021, hs = hash(b + m);
  const s = { w: 74.5, h: 162, d: 8.2, r: 9, front: y >= 2021 ? 'punch' : y >= 2018 ? 'drop' : 'bezel', cam: 'square3', frame: 'plastic', back: 'gloss', col: null, lines: false };
  const pick = a => a[hs % a.length];
  s.col = pick([['#2b3242', '#161b26'], ['#3d5a8a', '#1e2c4a'], ['#cfd8e4', '#9aa8bd'], ['#35524a', '#1b2d28'], ['#6a4c7d', '#35264a'], ['#14161b', '#08090c']]);
  if (b === 'Apple') {
    s.frame = 'alu'; const pro = /Pro/.test(m), max = /Max|Plus/.test(m), mini = /mini/.test(m), n = +(m.match(/iPhone (\d+)/) || [])[1] || 0;
    s.w = max ? 77.6 : mini ? 64.2 : 71.6; s.h = max ? 160 : mini ? 131.5 : 147; s.d = 7.8; s.r = 11.5;
    if (/6s|iPhone 7|iPhone 8|SE/.test(m)) { s.front = 'home'; s.w = /Plus/.test(m) ? 77.9 : /SE \(1/.test(m) ? 58.6 : 67.2; s.h = /Plus/.test(m) ? 158 : /SE \(1/.test(m) ? 123.8 : 138.4; s.cam = /Plus/.test(m) ? 'duoH' : 'single'; s.r = 10; }
    else { s.front = (pro && n >= 14) || n >= 15 || /Air/.test(m) ? 'island' : 'notch'; if (/16e/.test(m)) s.front = 'notch';
      s.cam = /Air/.test(m) ? 'airbar' : /XR|16e/.test(m) ? 'single' : /iPhone X/.test(m) ? 'pillV' : pro && n >= 17 ? 'plateau' : pro ? 'iphonePro' : n >= 16 ? 'iphonePill' : n >= 13 ? 'iphoneDiag' : 'iphoneDuo'; }
    s.back = pro ? 'matte' : 'gloss'; if (pro) s.frame = n >= 15 && n < 17 ? 'titan' : n >= 17 ? 'alu' : 'steel';
    s.col = pro ? (n >= 17 ? pick([['#d9641e', '#b84c10'], ['#1f2a44', '#141c30'], ['#d9dbe0', '#bfc3ca']]) : n >= 15 ? pick([['#8f8a82', '#6f6a63'], ['#3d4350', '#2a2f3a'], ['#d6d3cc', '#bdb9b1'], ['#43464c', '#2d3035']]) : pick([['#4a5a6a', '#33414f'], ['#d8d4cc', '#bcb6aa'], ['#2c2e33', '#1c1e22'], ['#5a4d64', '#3e3547']]))
      : pick([['#1c1e23', '#101115'], ['#e9ecf1', '#cbd2dc'], ['#3b6ea8', '#27517f'], ['#e7b8c4', '#cf94a5'], ['#8fb8a0', '#6b9b80'], ['#b3242f', '#86161f']]);
    if (/Air/.test(m)) { s.d = 5.6; s.frame = 'titan'; s.w = 74.7; s.h = 156; }
    return s;
  }
  if (/Fold|Find N|^Open/.test(m)) { s.front = 'fold'; s.w = 140; s.h = 155; s.d = 5.6; s.r = 7; s.cam = 'pillV3'; s.frame = 'alu'; s.back = 'matte'; if (b === 'Google') s.cam = 'visor'; if (b === 'OnePlus') s.cam = 'circleL'; return s; }
  if (/Flip|Razr/.test(m)) { s.front = 'punch'; s.w = 72; s.h = 166; s.d = 7.2; s.cam = 'flip'; s.frame = 'alu'; return s; }
  if (b === 'Samsung') {
    const ultra = /Ultra/.test(m), sn = +(m.match(/Galaxy S(\d+)/) || [])[1] || 0, a = /Galaxy [AMFJ]/.test(m), an = +(m.match(/Galaxy [AMF](\d+)/) || [])[1] || 0;
    if (!a) { s.frame = 'alu'; s.w = /\+|Ultra|Note/.test(m) ? 77 : 70.6; s.h = /\+|Ultra|Note/.test(m) ? 163 : 147; s.back = sn >= 21 ? 'matte' : 'gloss'; }
    if (/S6|S7/.test(m)) { s.front = 'home'; s.cam = 'centerBox'; }
    else if (/S8|S9|Note 8|Note 9/.test(m)) { s.front = 'curvy'; s.cam = 'centerH'; }
    else if (/S10/.test(m)) { s.front = 'punch'; s.cam = 'centerH'; }
    else if (/Note 10/.test(m)) s.cam = 'pillV3';
    else if (/Note 20|S20/.test(m)) s.cam = 'tallBox';
    else if (ultra && sn >= 22) { s.cam = 'ultra'; s.r = sn >= 24 ? 7 : 3.5; s.w = 78; s.frame = sn >= 24 ? 'titan' : 'alu'; }
    else if (/S21/.test(m)) s.cam = ultra ? 'tallBox' : 'contour';
    else if (sn >= 22 || (a && y >= 2023)) s.cam = 'rings3';
    else if (a) { s.cam = an < 10 || y < 2019 ? 'rings3' : 'square4'; if (/J/.test(m)) { s.front = 'bezel'; s.cam = 'single'; } if (y < 2023 && an < 30) s.front = 'drop'; if (an >= 30 && y >= 2020) s.front = 'punch'; }
    return s;
  }
  if (b === 'Google') { s.frame = 'alu'; const n = +(m.match(/Pixel (\d+)/) || [])[1] || 0; s.w = /XL|Pro/.test(m) ? 76 : 71; s.h = /XL|Pro/.test(m) ? 163 : 152; s.cam = n >= 9 ? 'pixelPill' : n >= 6 ? 'visor' : n >= 4 ? 'square3' : 'single'; if (n < 4) s.front = 'bezel'; s.col = pick([['#e8e6df', '#d2cfc5'], ['#23262b', '#15171b'], ['#9db4c8', '#7b95ab'], ['#d7b9a5', '#bd9a82'], ['#b9c9b4', '#96aa90']]); return s; }
  if (b === 'Nothing') { s.cam = /\(2a\)|\(3a\)|2 Pro/.test(m) ? 'centerDuo' : /\(3\)/.test(m) ? 'nothing3' : 'duoGlyph'; s.back = 'nothing'; s.frame = 'alu'; s.col = pick([['#e9eaec', '#cfd2d7'], ['#1b1d21', '#0e0f12']]); return s; }
  if (b === 'Sony') { s.w = 71; s.h = 165; s.r = 6; s.front = 'bezel'; s.cam = 'pillV3'; s.back = 'matte'; s.frame = 'alu'; return s; }
  if (/ROG|Red Magic|Black Shark|Legion/.test(b + m)) { s.cam = 'gaming'; s.back = 'matte'; s.frame = 'alu'; s.r = 6; s.col = ['#16181e', '#07080b']; s.lines = true; return s; }
  const flag = /Ultra|Pro\b|Pro\+|Magic|Find|Mate|X\d|^1[2-5]\b|Mi \d|Xiaomi 1/.test(m); if (flag) s.frame = 'alu';
  if (b === 'Huawei') s.cam = /Mate|nova 1|Pura 70/.test(m) && y >= 2018 ? 'bigCircle' : /P\d\d/.test(m) ? 'stripV' : 'pillV3';
  else if (b === 'Xiaomi') s.cam = /Ultra/.test(m) ? 'bigCircle' : /^Xiaomi 1[3-5]|14T|15T/.test(m) ? 'square4' : 'redmi';
  else if (b === 'OnePlus') s.cam = /^1[1-3]/.test(m) ? 'circleL' : /Nord/.test(m) ? 'rings3' : 'pillV3';
  else if (b === 'Oppo') s.cam = /Find X[6-8]/.test(m) ? 'bigCircle' : y >= 2023 ? 'ovalV' : 'redmi';
  else if (b === 'Vivo') s.cam = /^X[0-9]{2,3}/.test(m) && y >= 2022 ? 'bigCircle' : y >= 2022 ? 'ovalV' : 'redmi';
  else if (b === 'Honor') s.cam = /Magic|X9|Lite/.test(m) && y >= 2022 ? 'bigCircle' : y >= 2023 ? 'ovalV' : 'square3';
  else if (b === 'Realme') s.cam = /^1[1-4]/.test(m) ? 'bigCircle' : 'redmi';
  else if (b === 'Nokia') s.cam = 'bigCircle';
  else if (/Tecno|Infinix|Itel/.test(b)) s.cam = y >= 2023 && hs % 2 ? 'bigCircle' : 'redmi';
  else if (/Ulefone|Doogee|Blackview|Oukitel/.test(b)) { s.cam = 'square4'; s.back = 'rugged'; s.d = 14; s.r = 7; const v = ['Ulefone', 'Doogee', 'Blackview', 'Oukitel'].indexOf(b); s.cam = ['square4', 'circleC', 'centerV', 'duoBig'][v]; s.col = [['#23262c', '#121317'], ['#4a3a1c', '#241c0c'], ['#1f3a2a', '#0f1d15'], ['#4a1f22', '#240f11']][v]; s.accent = ['#f59e0b', '#ef4444', '#84cc16', '#38bdf8'][v]; }
  else if (BRANDS[b]) { const q = BRANDS[b]; s.cam = q[0]; if (q[1]) s.col = q[1]; if (q[2]) s.back = q[2]; if (b === 'BlackBerry') { s.front = 'keys'; s.r = 8; s.frame = 'alu'; s.h = 149; s.w = 72; } }
  else s.cam = pick(['square3', 'redmi', 'pillV3', 'square4']);
  if (y < 2018) s.cam = 'single';
  return s;
}

/* ---------- ekran ---------- */
function screenTex(model, verdict, s, sw, sh) {
  const w = Math.round(s.front === 'fold' ? 1040 : 540), h = Math.round(w * sh / sw);
  return canvasTex(w, h, x => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1a38'); g.addColorStop(1, '#050a14'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const blobs = [[0.3, 0.38, 0.32, 'rgba(56,189,248,.55)'], [0.7, 0.48, 0.28, 'rgba(52,211,153,.45)'], [0.45, 0.62, 0.3, 'rgba(250,204,21,.38)'], [0.78, 0.3, 0.22, 'rgba(244,114,182,.38)'], [0.25, 0.7, 0.2, 'rgba(168,85,247,.4)']];
    for (const [bx, by, br, col] of blobs) { const r = x.createRadialGradient(bx * w, by * h, 0, bx * w, by * h, br * w); r.addColorStop(0, col); r.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = r; x.fillRect(0, 0, w, h); }
    x.strokeStyle = 'rgba(255,255,255,.3)'; x.lineWidth = 1.6; for (let i = 0; i < 16; i++) { x.beginPath(); const y0 = 200 + i * (h - 420) / 15; x.moveTo(-10, y0); for (let k = 0; k <= 16; k++) x.lineTo(k * w / 16, y0 + Math.sin(k * 0.55 + i * .8) * 18); x.stroke(); }
    const top = s.front === 'notch' || s.front === 'island' ? 34 : 0;
    x.fillStyle = 'rgba(5,10,20,.78)'; x.fillRect(0, 0, w, 170 + top);
    x.fillStyle = '#eef3fb'; x.font = '600 24px Arial'; x.fillText('23:41', 38, 44); // durum çubuğu
    for (let i = 0; i < 4; i++) x.fillRect(w - 150 + i * 9, 44 - 6 - i * 4, 6, 6 + i * 4);
    x.strokeStyle = '#eef3fb'; x.lineWidth = 2; x.strokeRect(w - 90, 26, 46, 20); x.fillRect(w - 87, 29, 32, 14); x.fillRect(w - 42, 32, 4, 8);
    x.font = '700 40px Arial'; x.fillText('GakMaps', 34, 108 + top);
    x.font = '500 24px Arial'; x.fillStyle = '#9fb0cc'; x.fillText(String(model).slice(0, 26), 34, 146 + top);
    x.fillStyle = 'rgba(8,14,26,.92)'; x.fillRect(0, h - 250, w, 250);
    x.fillStyle = verdict ? (verdict.ok ? '#34d399' : '#fbbf24') : '#6b7a92'; x.font = '800 54px Arial'; x.fillText(verdict ? (verdict.ok ? 'Akıcı Mod' : 'Lite Mod') : 'Model seç', 34, h - 150);
    x.font = '500 26px Arial'; x.fillStyle = '#b6c3da'; x.fillText(verdict ? (verdict.ok ? 'Bu cihazda rahat çalışır' : 'Bu cihazda hafif görünüm') : 'Listeden bir telefon seç', 34, h - 100);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(w / 2 - 70, h - 28, 140, 7);
  });
}

/* ---------- arka yüz dokusu ---------- */
function backTex(p, s, bw, bh) {
  const w = 768, h = Math.round(w * bh / bw), r = rnd(hash(p.brand + p.model));
  return canvasTex(w, h, x => {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, s.col[0]); g.addColorStop(1, s.col[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (s.back === 'gloss') { const gl = x.createRadialGradient(w * .7, h * .28, 0, w * .7, h * .28, w); gl.addColorStop(0, 'rgba(255,255,255,.17)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gl; x.fillRect(0, 0, w, h); }
    else { for (let i = 0; i < 9000; i++) { x.fillStyle = r() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; x.fillRect(r() * w, r() * h, 2, 2); } }
    const light = parseInt(s.col[0].slice(3, 5), 16) > 150; const ink = light ? 'rgba(30,34,44,.6)' : 'rgba(255,255,255,.62)';
    if (s.back === 'nothing') {
      x.strokeStyle = light ? 'rgba(40,45,55,.28)' : 'rgba(255,255,255,.16)'; x.lineWidth = 3;
      for (let i = 0; i < 16; i++) { const px = r() * w, py = h * .25 + r() * h * .6; x.strokeRect(px, py, 40 + r() * 170, 30 + r() * 90); x.beginPath(); x.arc(px, py, 8, 0, TAU); x.stroke(); }
      x.beginPath(); x.arc(w * .5, h * .52, w * .27, 0, TAU); x.stroke(); x.beginPath(); x.arc(w * .5, h * .52, w * .23, 0, TAU); x.stroke();
    }
    if (s.back === 'rugged') { x.fillStyle = 'rgba(0,0,0,.35)'; for (let i = -10; i < 26; i++) { x.save(); x.translate(i * 60, 0); x.rotate(.45); x.fillRect(0, -100, 16, h * 1.4); x.restore(); } x.fillStyle = s.accent || '#f59e0b'; x.fillRect(0, h * .72, w, 10); }
    if (s.lines) { x.strokeStyle = '#ff2b4d'; x.lineWidth = 6; x.beginPath(); x.moveTo(w * .1, h * .46); x.lineTo(w * .55, h * .46); x.lineTo(w * .78, h * .62); x.lineTo(w * .9, h * .62); x.stroke(); x.strokeStyle = '#22d3ee'; x.lineWidth = 3; x.beginPath(); x.moveTo(w * .1, h * .49); x.lineTo(w * .5, h * .49); x.lineTo(w * .73, h * .65); x.stroke(); }
    x.textAlign = 'center'; x.fillStyle = ink; x.font = '600 46px Arial'; x.fillText(String(p.brand).toUpperCase().split('').join(' '), w / 2, h - 150);
    x.font = '400 26px Arial'; x.fillText(String(p.model).slice(0, 28), w / 2, h - 105);
  });
}

/* ---------- parçalar ---------- */
function lathe(key, pts, m, seg = 56) { const me = new THREE.Mesh(memo(key, () => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg)), m); me.rotation.x = -Math.PI / 2; return me; }
/* mercek: -z yönüne bakar, taban z=0 */
function lens(r, ringCol, h = u(1.6)) {
  const g = new THREE.Group(), R = u(r), k = r.toFixed(2) + h.toFixed(3);
  g.add(lathe('ring' + k, [[R, 0], [R, h * .8], [R * .96, h * .96], [R * .9, h], [R * .82, h * .96], [R * .8, h * .5]], mat.chrome(ringCol)));
  g.add(lathe('barrel' + k, [[R * .8, h * .5], [R * .78, h * .72], [R * .66, h * .7], [R * .64, h * .5], [R * .5, h * .5], [R * .48, h * .38], [0, h * .36]], mat.plastic('#04050a', .25)));
  for (const [a, col] of [[.57, '#2a3040'], [.34, '#1b2236']]) { const t = new THREE.Mesh(memo('lt' + k + a, () => new THREE.TorusGeometry(R * a, R * .025, 6, 40)), mat.chrome(col)); t.position.z = -h * .55; g.add(t); }
  const iris = new THREE.Mesh(memo('iris' + k, () => new THREE.SphereGeometry(R * .34, 28, 14, 0, TAU, 0, .9)), memo('irisM', () => new THREE.MeshPhysicalMaterial({ color: '#0a1230', roughness: .05, metalness: .6, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 })));
  iris.rotation.x = -Math.PI / 2; iris.position.z = -h * .36 + R * .22; g.add(iris);
  const dome = new THREE.Mesh(memo('dome' + k, () => new THREE.SphereGeometry(R * 1.5, 36, 16, 0, TAU, 0, Math.asin(.52))), mat.glass(.16, '#9fb4ff'));
  dome.rotation.x = -Math.PI / 2; dome.position.z = -h + R * 1.5 * Math.cos(Math.asin(.52)) - R * .08; g.add(dome);
  for (const [dx, dy, d, col] of [[-.2, .2, .07, '#cfe0ff'], [.16, -.14, .04, '#b07cff']]) { const dot = new THREE.Mesh(memo('dot' + k + d, () => new THREE.CircleGeometry(R * d, 12)), memo('dm' + col, () => new THREE.MeshBasicMaterial({ color: col }))); dot.rotation.y = Math.PI; dot.position.set(R * dx, R * dy, -h * 1.02); g.add(dot); }
  return g;
}
const flash = r => { const g = new THREE.Group(), a = cyl(u(r), u(r), u(.8), mat.chrome('#c9ced8'), 32, 'z'), b = new THREE.Mesh(memo('fl' + r, () => new THREE.CircleGeometry(u(r * .74), 32)), mat.glow('#fff1b8', .55)); b.rotation.y = Math.PI; b.position.z = -u(.45); g.add(a, b); return g; };
const dotPart = r => { const g = cyl(u(r), u(r), u(.5), mat.gloss('#05060a'), 24, 'z'); return g; };

/* kamera adası: koordinatlar mm; x = arkadan bakınca soldan, y = üstten */
function camera(s, ringCol) {
  const g = new THREE.Group(), W = s.front === 'fold' ? s.w / 2 : s.w;
  const at = (o, x, y, z = 0) => { o.position.set(u(W / 2 - x + (s.front === 'fold' ? W / 2 : 0)), u(s.h / 2 - y), -u(s.d / 2 + z)); g.add(o); return o; };
  // back-view: +x sahnede sola düşer (yüz π döndürülünce), bu yüzden x aynalanır
  const plate = (x, y, pw, ph, rad, th, m) => at(slab(u(pw), u(ph), u(th), u(rad), m || mat.gloss(s.col[1]), u(Math.min(th * .4, .9))), x, y, th / 2);
  const glassPlate = () => new THREE.MeshPhysicalMaterial({ color: s.col[0], roughness: s.back === 'matte' ? .12 : .35, metalness: .35, clearcoat: 1 });
  const L = (x, y, r, z = 0, h) => at(lens(r, ringCol, h ? u(h) : undefined), x, y, z);
  const F = (x, y, z = 0, r = 2.4) => at(flash(r), x, y, z + .3), M = (x, y, z = 0, r = 1) => at(dotPart(r), x, y, z + .15);
  switch (s.cam) {
    case 'moto': plate(20, 22, 31, 33, 9, 1.4, glassPlate()); L(13.5, 15, 6.6, 1.4); L(13.5, 30, 6.6, 1.4); L(27.5, 15, 4, 1.4); F(27.5, 30, 1.4); at(cyl(u(8), u(8.4), u(.5), mat.gloss(s.col[1]), 48, 'z'), W / 2, s.h * .42, .1); break;
    case 'pillH': plate(W / 2, 18, 44, 17, 8.5, 1.4, mat.gloss('#090b10')); L(W / 2 - 12, 18, 5.6, 1.4); L(W / 2 + 2, 18, 5.6, 1.4); F(W / 2 + 15, 18, 1.4); break;
    case 'corner2': L(14, 14, 6.4, 0, 2.2); L(30, 14, 5.2, 0, 1.8); F(43, 14); break;
    case 'centerV': plate(W / 2, 31, 16, 44, 8, 1.3, mat.gloss('#07080d')); L(W / 2, 17, 5.6, 1.3); L(W / 2, 31, 5.6, 1.3); L(W / 2, 45, 4.4, 1.3); F(W / 2 + 15, 17); break;
    case 'pillStack': plate(18, 27, 20, 40, 10, 2, mat.anod(s.col[1], .3)); L(18, 17, 7.6, 2, 2); L(18, 36, 6, 2); F(35, 17); M(35, 26); break;
    case 'duoBig': L(16, 17, 9, 0, 3); L(16, 39, 7.4, 0, 2.6); F(30, 17); M(30, 27); break;
    case 'wideBar': plate(W / 2, 22, W - 8, 22, 5, 2, mat.anod('#15171d', .26)); L(W * .2, 22, 7, 2); L(W * .46, 22, 7, 2); L(W * .68, 22, 4.4, 2); F(W * .84, 22, 2); break;
    case 'topRow': L(W / 2 - 15, 17, 5.4); L(W / 2, 17, 5.4); L(W / 2 + 15, 17, 5.4); F(W / 2 + 27, 17); break;
    case 'centerTop': plate(W / 2, 17, 25, 15, 4, 1.5, mat.alu('#aab1be', .25)); L(W / 2, 17, 6.4, 1.5); F(W / 2 + 19, 14); M(W / 2 + 19, 20); break;
    case 'triRing': L(14, 15, 7.4, 0, 3); L(14, 34, 7.4, 0, 3); L(31, 24.5, 7.4, 0, 3); F(31, 9); M(31, 40); break;
    case 'circleC': at(cyl(u(15), u(15.6), u(2), mat.chrome(ringCol), 72, 'z'), W / 2, 26, 1); at(cyl(u(13.6), u(13.6), u(2.4), mat.gloss('#07080d'), 72, 'z'), W / 2, 26, 1.2); L(W / 2, 26, 8.4, 2.4, 1.2); F(W / 2 + 23, 18); break;
    case 'single': L(13, 13, 5.6); F(23, 13); M(19, 13); break;
    case 'duoH': plate(21, 13.5, 29, 13.5, 6.75, 1.1); L(13.5, 13.5, 5.3, 1.1); L(28, 13.5, 5.3, 1.1); F(42, 13.5); break;
    case 'pillV': plate(13, 22, 13.5, 30, 6.75, 1.2, mat.gloss('#05060a')); L(13, 14, 5.6, 1.2); L(13, 30, 5.6, 1.2); F(13, 22, 1.2, 2); break;
    case 'iphoneDuo': plate(19, 19, 29, 29, 8, 1.6, glassPlate()); L(13, 13, 6.6, 1.6); L(13, 26.5, 6.6, 1.6); F(26, 13, 1.6); M(26, 22, 1.6); break;
    case 'iphoneDiag': plate(19, 19, 29, 29, 8, 1.6, glassPlate()); L(12.6, 12.6, 6.8, 1.6); L(25.4, 25.4, 6.8, 1.6); F(26.5, 11.5, 1.6); M(11.5, 26.5, 1.6); break;
    case 'iphonePill': plate(14, 22, 17, 33, 8.5, 1.7, glassPlate()); L(14, 14, 6.6, 1.7); L(14, 30, 6.6, 1.7); F(28, 22); M(28, 30); break;
    case 'iphonePro': plate(21, 21, 35, 35, 9.5, 1.8, glassPlate()); L(13.4, 12.8, 7.5, 1.8, 2.2); L(13.4, 29.2, 7.5, 1.8, 2.2); L(29.4, 21, 7.5, 1.8, 2.2); F(30, 10, 1.8); M(30, 32.5, 1.8, 2.1); M(22.5, 32.5, 1.8, .6); break;
    case 'plateau': plate(W / 2, 22, W - 3.5, 37, 10, 2.6, mat.anod(s.col[0], .34)); L(14, 13.8, 7.6, 2.6, 2.4); L(14, 30.5, 7.6, 2.6, 2.4); L(29.5, 22, 7.6, 2.6, 2.4); F(W - 11, 12, 2.6); M(W - 11, 31, 2.6, 2.3); M(W - 11, 22, 2.6, .7); break;
    case 'airbar': plate(W / 2, 14, W - 4, 20, 10, 3, mat.anod(s.col[0], .34)); L(14, 14, 7.4, 3, 2.2); F(W - 18, 14, 3, 2.6); M(W - 11, 14, 3); break;
    case 'centerBox': plate(W / 2, 17, 17, 16, 3, 1.4, mat.chrome('#9aa3b2')); L(W / 2, 17, 6.2, 1.4); F(W / 2 + 14, 14); M(W / 2 + 14, 20, 0, 1.8); break;
    case 'centerH': plate(W / 2, 20, 46, 14, 7, .9, mat.gloss('#05070c')); L(W / 2 - 14, 20, 5, .9); L(W / 2, 20, 5, .9); L(W / 2 + 13, 20, 4.6, .9); F(W / 2 + 30, 20); break;
    case 'centerDuo': plate(W / 2, 27, 38, 20, 10, 1.6, mat.gloss('#05070c')); L(W / 2 - 9, 27, 6.6, 1.6); L(W / 2 + 9, 27, 6.6, 1.6); F(W / 2 + 27, 27); glyph(at, s, 'a'); break;
    case 'nothing3': L(W - 13, 14, 5.8); L(W - 13, 30, 5.8); L(W - 27, 30, 5.8); F(W - 27, 14); for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i - 3) ** 2 + (j - 3) ** 2 <= 10) at(cyl(u(.7), u(.7), u(.4), mat.glow('#e8ecf5', (i + j) % 3 ? .9 : .25), 10, 'z'), 8 + i * 2.5, 8 + j * 2.5, .2); break;
    case 'duoGlyph': L(14, 14, 6.6, 0, 2); L(14, 31, 6.6, 0, 2); F(24, 40); M(24, 14); glyph(at, s, 'b'); break;
    case 'contour': plate(13, 27, 22, 50, 6, 1.6, mat.anod(s.col[1], .3)); L(13, 14, 6, 1.6); L(13, 28, 6, 1.6); L(13, 42, 6, 1.6); F(30, 14); break;
    case 'tallBox': plate(19, 29, 30, 52, 8, 1.8, mat.gloss('#0c0e14')); L(14, 15, 7, 1.8, 2); L(14, 31, 7, 1.8, 2); L(14, 47, 6, 1.8); F(28, 13, 1.8); M(28, 24, 1.8, 2.6); M(28, 38, 1.8); break;
    case 'rings3': L(13, 14, 6.3, 0, 2.2); L(13, 30, 6.3, 0, 2.2); L(13, 46, 6.3, 0, 2.2); F(25, 14); break;
    case 'ultra': L(13.5, 13.5, 7.2, 0, 2.6); L(13.5, 32, 7.2, 0, 2.6); L(13.5, 50.5, 7.2, 0, 2.6); L(31, 23, 5, 0, 1.8); L(31, 40, 5, 0, 1.8); F(31, 10); M(31, 52, 0, 2.4); break;
    case 'square3': plate(19, 20, 30, 31, 7, 1.5, glassPlate()); L(12.5, 13, 6, 1.5); L(12.5, 27, 6, 1.5); L(26, 13, 6, 1.5); F(26, 26, 1.5); break;
    case 'square4': plate(22, 22, 38, 38, 10, 2.2, mat.gloss('#0b0d12')); for (const [x, y] of [[13.5, 13.5], [30.5, 13.5], [13.5, 30.5]]) L(x, y, 7, 2.2); F(30.5, 30.5, 2.2, 3.2); break;
    case 'redmi': plate(21, 24, 34, 40, 6, 1.6, glassPlate()); plate(14, 18, 17, 24, 8.5, 2.2, mat.gloss('#07080c')); L(14, 13.6, 5.6, 2.2); L(14, 25, 5.6, 2.2); L(31, 15, 3.6, 1.6); L(31, 27, 3.6, 1.6); F(23, 38, 1.6); break;
    case 'pillV3': plate(13, 30, 15, 46, 7.5, 1.2, mat.gloss('#090b10')); L(13, 14, 5.6, 1.2); L(13, 28, 5.6, 1.2); L(13, 42, 5.6, 1.2); F(13, 58); break;
    case 'ovalV': plate(15, 27, 20, 40, 10, 1.6, glassPlate()); L(15, 17, 8, 1.6, 2); L(15, 37, 8, 1.6, 2); F(31, 17); M(31, 26); break;
    case 'stripV': plate(14, 30, 17, 47, 5, 1.2, mat.gloss('#05060a')); L(14, 14.5, 6, 1.2); L(14, 29, 6, 1.2); L(14, 43.5, 6, 1.2); F(29, 14); break;
    case 'flip': plate(W / 2, 40, W - 6, 68, 8, .7, mat.gloss('#05070d')); L(W - 17, 17, 6.4, .7); L(W - 33, 17, 6.4, .7); F(W - 46, 17, .7); break;
    case 'visor': plate(W / 2, 30, W - .5, 21, 3.5, 3, mat.alu(s.col[1], .28)); plate(W * .4, 30, W * .62, 13, 6.5, 3.4, mat.gloss('#05060a')); L(W * .2, 30, 5.4, 3.4, .8); L(W * .42, 30, 5.4, 3.4, .8); L(W * .61, 30, 4.4, 3.4, .8); F(W - 11, 30, 3); break;
    case 'pixelPill': plate(W / 2, 28, W - 11, 23, 11.5, 3, mat.alu(s.col[1], .26)); plate(W * .42, 28, W * .56, 16, 8, 3.4, mat.gloss('#05060a')); L(W * .22, 28, 5.8, 3.4, .8); L(W * .42, 28, 5.8, 3.4, .8); L(W * .61, 28, 4.6, 3.4, .8); F(W - 17, 24, 3, 2); M(W - 17, 32, 3); break;
    case 'bigCircle': at(cyl(u(23), u(23.6), u(2.4), mat.chrome(ringCol), 72, 'z'), W / 2, 34, 1.2); at(cyl(u(21.4), u(21.4), u(2.8), mat.gloss('#06070b'), 72, 'z'), W / 2, 34, 1.4); for (const [x, y] of [[-9, -9], [9, -9], [-9, 9]]) L(W / 2 + x, 34 + y, 6.2, 2.8, 1); F(W / 2 + 9, 43, 2.8, 3); break;
    case 'circleL': at(cyl(u(19), u(19.6), u(2.6), mat.chrome(ringCol), 72, 'z'), 22, 27, 1.3); at(cyl(u(17.6), u(17.6), u(3), mat.gloss('#07080d'), 72, 'z'), 22, 27, 1.5); for (const [x, y] of [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5]]) L(22 + x, 27 + y, 5.4, 3, 1); F(29.5, 34.5, 3); break;
    case 'gaming': plate(W / 2, 21, 48, 24, 4, 1.4, mat.anod('#262a33', .3)); L(W / 2 - 14, 21, 6.6, 1.4); L(W / 2 + 2, 21, 6.6, 1.4); L(W / 2 + 17, 21, 3.8, 1.4); F(W / 2 + 29, 21); at(rbox(u(26), u(3), u(.5), mat.glow('#ff2b4d', 1.8), u(1)), W / 2, 74, .2); break;
  }
  return g;
}
function glyph(at, s, kind) {
  const white = mat.glow('#f4f6fb', .75), W = s.w;
  const arc = (x, y, r, from, len) => { const t = new THREE.Mesh(new THREE.TorusGeometry(u(r), u(1), 8, 40, len), white); t.rotation.z = from; at(t, x, y, .4); };
  if (kind === 'a') { arc(W / 2, 27, 27, Math.PI * .75, Math.PI * .5); arc(W / 2, 27, 27, -Math.PI * .2, Math.PI * .28); at(rbox(u(2), u(17), u(.6), white, u(.9)), W / 2 - 22, 46, .4).rotation.z = -.6; return; }
  arc(14, 22.5, 12.5, Math.PI * .1, Math.PI * .8); arc(W / 2, s.h * .52, 23, Math.PI * .08, Math.PI * .84); arc(W / 2, s.h * .52, 23, Math.PI * 1.08, Math.PI * .84);
  at(rbox(u(2), u(13), u(.6), white, u(.9)), W - 12, 17, .4).rotation.z = .75; at(rbox(u(2), u(18), u(.6), white, u(.9)), W / 2, s.h * .84, .4); at(cyl(u(1.3), u(1.3), u(.6), white, 16, 'z'), W / 2, s.h * .9, .4);
}

export class PhoneViewer {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene(); this.scene.background = backdrop();
    this.scene.environment = studioEnv(this.r); this.scene.environmentIntensity = 1.1;
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100); this.cam.position.set(0, 0.1, 15);
    this.ctl = new OrbitControls(this.cam, canvas); this.ctl.enableDamping = true; this.ctl.enablePan = false; this.ctl.minDistance = 5; this.ctl.maxDistance = 30;
    this.ctl.addEventListener('start', () => { this.auto = false; });
    const key = new THREE.DirectionalLight('#fff6ec', 1.7); key.position.set(4, 6, 8); this.scene.add(key);
    const back = new THREE.DirectionalLight('#e8eeff', 1.3); back.position.set(-3, 4, -8); this.scene.add(back);
    const rim = new THREE.DirectionalLight('#6fb6ff', 1.2); rim.position.set(-8, 1, -2); this.scene.add(rim);
    this.floor = contactShadow(11, 7); this.floor.position.y = -4.4; this.scene.add(this.floor);
    this.holder = new THREE.Group(); this.scene.add(this.holder); this.auto = true; this.t0 = performance.now(); this.pop = 1;
    this.resize(); addEventListener('resize', this._rz = () => this.resize());
    this.show({ brand: 'GakMaps', model: 'Model seç', ram: 4, year: 2020 }, null);
    this.r.setAnimationLoop(() => this.tick());
  }
  resize() { const c = this.r.domElement, w = c.clientWidth || 600, h = c.clientHeight || 500; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fit(); }
  fit() { if (this._w) { const t = Math.tan(this.cam.fov * Math.PI / 360), d = Math.max(this._h / 2 / t * 1.22, this._w / 2 / t / this.cam.aspect * 1.25); this.cam.position.setLength(d); } }
  tick() {
    const now = performance.now(), dt = Math.min((now - this.t0) / 1000, 0.05); this.t0 = now;
    if (this.auto) this.holder.rotation.y += dt * 0.5;
    if (this.pop < 1) { this.pop = Math.min(1, this.pop + dt * 2.4); const e = 1 - Math.pow(1 - this.pop, 3), k = 0.82 + 0.18 * e; this.holder.scale.setScalar(k); this.holder.position.y = (1 - e) * 1.2; }
    this.ctl.update(); this.r.render(this.scene, this.cam);
  }
  flip() { this.auto = false; this.holder.rotation.y = Math.abs(Math.cos(this.holder.rotation.y)) > 0.7 && Math.cos(this.holder.rotation.y) > 0 ? Math.PI : 0; }
  show(p, verdict) {
    for (const c of this.holder.children) disposeTree(c); this.holder.clear();
    const s = spec(p), W = u(s.w), H = u(s.h), D = u(s.d), R = u(s.r), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); this.holder.add(m); return m; };
    const fcol = s.frame === 'titan' ? s.col[0] : s.frame === 'steel' ? '#d8dbe2' : s.frame === 'alu' ? s.col[0] : s.col[1];
    const frame = s.frame === 'steel' ? mat.chrome(fcol) : s.frame === 'titan' ? mat.alu(fcol, .42) : s.frame === 'alu' ? mat.alu(fcol, .3) : mat.plastic(fcol, .3);
    const ringCol = s.frame === 'plastic' ? '#8d95a5' : '#c9ced8';
    add(slab(W, H, D, R, frame, Math.min(D * .34, u(2.4))));
    // arka cam
    const bm = new THREE.MeshPhysicalMaterial({ map: backTex(p, s, W, H), roughness: s.back === 'matte' ? .46 : s.back === 'rugged' ? .7 : .14, metalness: .12, clearcoat: s.back === 'rugged' ? 0 : 1, clearcoatRoughness: s.back === 'matte' ? .34 : .06 });
    const inset = u(s.back === 'rugged' ? 7 : 2.1);
    const bk = add(face(W - inset, H - inset, Math.max(u(1), R - inset / 2), bm), 0, 0, -D / 2 - u(.04)); bk.rotation.y = Math.PI;
    // ön: ince metal dudak, siyah cam, ekran
    const gi = u(1.6), glassR = Math.max(u(1), R - gi / 2);
    add(face(W - gi, H - gi, glassR, mat.gloss('#020306')), 0, 0, D / 2 + u(.04));
    const sideB = s.front === 'bezel' ? 4.6 : s.front === 'home' ? 9 : s.front === 'drop' ? 5 : s.front === 'curvy' ? 3 : 4.2;
    const topB = s.front === 'keys' ? 9 : s.front === 'home' ? s.h * .13 : s.front === 'bezel' ? 11 : s.front === 'curvy' ? 9 : sideB / 2 + 1;
    const botB = s.front === 'keys' ? 46 : s.front === 'home' ? s.h * .13 : s.front === 'bezel' ? 11 : s.front === 'curvy' ? 9 : s.front === 'drop' ? 8 : sideB / 2 + 1;
    const sw = W - u(sideB), sh = H - u(topB + botB), sy = u(botB - topB) / 2;
    add(face(sw, sh, s.front === 'home' || s.front === 'bezel' || s.front === 'keys' ? u(.4) : Math.max(u(1), R - u(sideB / 2)), new THREE.MeshBasicMaterial({ map: screenTex(p.model, verdict, s, sw, sh), toneMapped: false })), 0, sy, D / 2 + u(.08));
    add(face(W - gi, H - gi, glassR, memo('scrGlass', () => new THREE.MeshPhysicalMaterial({ color: '#000', transparent: true, opacity: .16, roughness: .03, clearcoat: 1, blending: THREE.AdditiveBlending, depthWrite: false }))), 0, 0, D / 2 + u(.16));
    const fz = D / 2 + u(.22), topY = sy + sh / 2, black = mat.gloss('#000104');
    const eye = (x, y, r) => { add(cyl(u(r), u(r), u(.12), black, 28, 'z'), x, y, fz); add(cyl(u(r * .45), u(r * .45), u(.14), mat.gloss('#101a3a'), 20, 'z'), x, y, fz + u(.02)); };
    const grille = y => { add(rbox(u(12), u(.9), u(.2), mat.anod('#3a404c'), u(.45)), 0, y, fz); };
    if (s.front === 'island') { add(slab(u(21), u(6.2), u(.2), u(3.1), black), 0, topY - u(6), fz); eye(u(7), topY - u(6), 1.6); }
    else if (s.front === 'notch') { add(slab(u(33), u(11), u(.2), u(5), black), 0, topY - u(.6), fz); grille(topY - u(1.6)); eye(u(10), topY - u(3), 1.5); }
    else if (s.front === 'punch' || s.front === 'fold') eye(s.front === 'fold' ? W * .25 : 0, topY - u(4.6), 1.9);
    else if (s.front === 'drop') { eye(0, topY - u(2.4), 2.6); grille(H / 2 - u(2.6)); }
    else if (s.front === 'keys') { grille(H / 2 - u(topB / 2)); eye(-u(12), H / 2 - u(topB / 2), 1.6);
      const km = mat.gloss('#14161b'), ky = -H / 2 + u(botB); for (let row = 0; row < 4; row++) { const n = row === 3 ? 5 : 10 - (row === 2 ? 1 : 0); for (let i = 0; i < n; i++) { const space = row === 3 && i === 2, kw = (s.w - 9) / (row === 3 ? 8 : 10), x = row === 3 ? [-2.9, -1.9, 0, 1.9, 2.9][i] * kw : (i - (n - 1) / 2) * kw; add(rbox(u(space ? kw * 2.7 : kw * .86), u(8), u(.8), km, u(1.6)), u(x), ky - u(6.5 + row * 9.4), fz); if (!space) add(rbox(u(1.6), u(.5), u(.1), mat.glow('#cfd6e4', .5), 0), u(x), ky - u(5 + row * 9.4), fz + u(.45)); } } }
    else { grille(H / 2 - u(topB / 2)); eye(-u(12), H / 2 - u(topB / 2), 1.6); add(cyl(u(.9), u(.9), u(.2), black, 16, 'z'), u(10), H / 2 - u(topB / 2), fz); }
    if (s.front === 'island' || s.front === 'punch') grille(H / 2 - u(1.5));
    if (s.front === 'home') { const by = -H / 2 + u(botB / 2), br = Math.min(5.6, botB * .34); add(new THREE.Mesh(new THREE.TorusGeometry(u(br), u(.5), 10, 48), mat.chrome(ringCol)), 0, by, fz); add(cyl(u(br - .5), u(br - .5), u(.2), mat.gloss('#05060a'), 40, 'z'), 0, by, fz); }
    if (s.front === 'fold') { add(rbox(u(.5), H - u(4), u(.1), mat.plastic('#10131c', .2), 0), 0, 0, fz - u(.04)); for (const y of [1, -1]) add(rbox(u(9), u(3.4), D * 1.04, frame, u(1.2)), 0, y * (H / 2 - u(1.7)), 0); add(rbox(u(1.4), H - u(8), u(1), frame, u(.5)), 0, 0, -D / 2 - u(.2)); }
    if (s.cam === 'flip') { add(rbox(W * 1.012, u(1.4), D * 1.08, mat.anod('#0d0f14'), u(.6)), 0, 0, 0); }
    // kamera
    this.holder.add(camera(s, ringCol));
    // yan tuşlar
    const btn = mat.alu(fcol, .26), side = (x, y, len) => { add(rbox(u(1.4), u(len), Math.min(D * .42, u(3.2)), btn, u(.65)), x * (W / 2 + u(.35)), y, 0); };
    if (p.brand === 'Apple') { side(1, H * .16, 17); side(-1, H * .22, 11); side(-1, H * .12, 11); side(-1, H * .32, 6); if (s.front === 'island' && /1[67]/.test(p.model)) side(1, -H * .2, 14); }
    else if (p.brand === 'Sony') { side(1, H * .2, 24); side(1, H * .02, 12); side(1, -H * .22, 7); }
    else { side(1, H * .24, 24); side(1, H * .05, 12); }
    if (s.back === 'rugged') { for (const x of [-1, 1]) for (const y of [-1, 1]) add(rbox(u(12), u(16), D * 1.12, mat.plastic('#0b0c0f', .8), u(4)), x * (W / 2 - u(4)), y * (H / 2 - u(6)), 0); side(-1, H * .1, 14); }
    if (s.lines) { add(rbox(u(.8), u(22), u(1.6), mat.glow('#ff2b4d', 1.8), u(.3)), W / 2 + u(.5), -H * .18, 0); }
    // anten çizgileri
    if (s.frame !== 'plastic') { const am = mat.plastic('#9aa1ad', .55); for (const x of [-1, 1]) for (const y of [-1, 1]) add(rbox(u(.5), u(1.4), D * .7, am, 0), x * (W / 2 - u(.18)), y * (H / 2 - R - u(5)), 0); }
    // alt kenar: USB, hoparlör delikleri, mikrofon, vida
    const by = -H / 2 - u(.02), hole = mat.plastic('#020204', .9), usb = y => { add(rbox(u(9.6), u(.5), u(3.3), mat.chrome('#8d95a5'), u(.2)), 0, y, 0); add(rbox(u(8.2), u(.52), u(2.2), hole, u(.25)), 0, y - u(.04), 0); add(rbox(u(5.6), u(.54), u(.6), mat.gold(), 0), 0, y - u(.06), 0); };
    usb(by);
    for (let i = 0; i < 6; i++) add(cyl(u(.75), u(.75), u(.5), hole, 16), u(10 + i * 2.4), by, 0);
    for (let i = 0; i < (p.brand === 'Apple' ? 6 : 1); i++) add(cyl(u(.75), u(.75), u(.5), hole, 16), -u(10 + i * 2.4), by, 0);
    if (p.brand === 'Apple') for (const x of [-7, 7]) add(cyl(u(.7), u(.7), u(.55), mat.chrome(ringCol), 5), u(x), by, 0);
    if (p.brand !== 'Apple') add(rbox(u(11), u(.4), u(2.2), mat.plastic(fcol, .5), u(.15)), -u(20), by, 0);
    if (p.year < 2019 && p.brand !== 'Apple') add(cyl(u(1.9), u(1.9), u(.5), hole, 24), -u(27), by, 0);
    add(cyl(u(.6), u(.6), u(.5), hole, 12), u(7), H / 2 + u(.02), 0);
    this.floor.position.y = -H / 2 - .55;
    this._w = W * 1.05; this._h = H; this.fit();
    this.holder.rotation.y = 0.5; this.pop = 0; this.auto = true;
  }
  dispose() { this.r.setAnimationLoop(null); removeEventListener('resize', this._rz); this.r.dispose(); }
}
