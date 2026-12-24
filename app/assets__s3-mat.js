/* GakMaps canlı 3B sahne: dokular ve malzemeler. Cephe, asfalt, taş ve gürültü dokuları kodla çizilir;
   yaprak, kabuk, çim ve toprak dokuları ez-tree paketindendir (MIT, © Daniel Greenheck). */
import * as THREE from './s3-three.js';
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function hs(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(a) { a >>>= 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* bütün malzemelerin paylaştığı değerler */
/* deniz ve göl yüzeyi için ortak dalga (parça gölgelendiricide) */
export const WAV = `const float WA[5]=float[5](.38,.25,.16,.09,.26);const vec3 WD[5]=vec3[5](vec3(.86,.5,1.),vec3(.62,.78,.63),vec3(.98,.17,.41),vec3(.35,.94,.27),vec3(.74,.67,1.55));
/* xy eğim, z tepe (-1..1); w: ağ dalgasının bittiği yerde devralır */
vec3 wav5(vec2 p,float D,float nv,float own){vec3 r=vec3(0.);float fp=D*.0011/max(nv,.06);for(int i=0;i<5;i++){float L=uWl*WD[i].z;float k=6.2832/L;float w=(own>.5?1.-smoothstep(.55,.16,D*.055/L):1.)*(1.-smoothstep(.12,.5,fp/L));if(w<=0.)continue;float a=uWv*.625*WA[i]*w;float f=k*dot(WD[i].xy,p)-sqrt(9.81*k)*uT+float(i)*2.1;r.xy+=WD[i].xy*k*a*sin(f);r.z+=WA[i]*w*cos(f);}return r;}
`;
export const U = {
  uWv: { value: 0 }, uWl: { value: 60 }, tGl: { value: (() => { const t = new THREE.DataTexture(new Uint16Array([0, 15360, 0, 15360]), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; return t; })() }, uGl: { value: new THREE.Vector4(0, 0, 1, 0) }, uBul: { value: new THREE.Vector4(0, .5, 0, 0) },
  uT: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, uWind: { value: .2 }, uNight: { value: 0 }, uLit: { value: .1 }, uRip: { value: 0 },
  uLamp: { value: 0 }, uLampP: { value: new THREE.Vector4(90, 30, 7.4, 0) }, uFlash: { value: 0 }, uFlood: { value: new THREE.Vector4(0, 0, 0, 0) }, uNoise: { value: null }, uCam: { value: new THREE.Vector3() }
};

/* ---------------- gürültü ---------------- */
function perlinTile(n, f, seed) {
  const r = rng(seed), g = new Float32Array(f * f * 2), o = new Float32Array(n * n); for (let i = 0; i < f * f; i++) { const a = r() * 6.2832; g[i * 2] = Math.cos(a); g[i * 2 + 1] = Math.sin(a); }
  const q = t => t * t * t * (t * (t * 6 - 15) + 10), d = (ix, iy, x, y) => { const k = ((iy % f) * f + ix % f) * 2; return g[k] * x + g[k + 1] * y; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * f, v = y / n * f, iu = u | 0, iv = v | 0, a = u - iu, b = v - iv, s = q(a), t = q(b); o[y * n + x] = lerp(lerp(d(iu, iv, a, b), d(iu + 1, iv, a - 1, b), s), lerp(d(iu, iv + 1, a, b - 1), d(iu + 1, iv + 1, a - 1, b - 1), s), t); }
  return o;
}
function worleyTile(n, f, seed) {
  const r = rng(seed), p = new Float32Array(f * f * 2), o = new Float32Array(n * n); for (let i = 0; i < p.length; i++) p[i] = r();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * f, v = y / n * f, iu = u | 0, iv = v | 0; let m = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (((iv + j + f) % f) * f + (iu + i + f) % f) * 2, dx = iu + i + p[k] - u, dy = iv + j + p[k + 1] - v, d = dx * dx + dy * dy; if (d < m) m = d; } o[y * n + x] = 1 - Math.min(1, Math.sqrt(m)); }
  return o;
}
function layers(n, L) { const o = new Float32Array(n * n); let w = 0; for (const [arr, a] of L) { w += a; for (let i = 0; i < o.length; i++) o[i] += arr[i] * a; } let lo = 1e9, hi = -1e9; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < o.length; i++) o[i] = (o[i] - lo) / (hi - lo); return o; }
let _noise = null;
/* R: bulut kütlesi, G: karnabahar ayrıntı, B: ince ayrıntı, A: yumuşak gürültü */
export function noiseTex() {
  if (_noise) return _noise; const n = 256, P = (f, s) => perlinTile(n, f, s), Wo = (f, s) => worleyTile(n, f, s);
  const R = layers(n, [[P(4, 1), 1], [P(8, 2), .5], [Wo(6, 3), .55], [Wo(12, 4), .28], [P(16, 5), .22]]), G = layers(n, [[Wo(10, 6), 1], [Wo(20, 7), .5], [Wo(40, 8), .25]]), B = layers(n, [[P(32, 9), 1], [P(64, 10), .6], [Wo(48, 11), .5]]), A = layers(n, [[P(3, 12), 1], [P(6, 13), .5], [P(12, 14), .25], [P(24, 15), .12]]);
  const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = R[i] * 255; d[i * 4 + 1] = G[i] * 255; d[i * 4 + 2] = B[i] * 255; d[i * 4 + 3] = A[i] * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.arr = { n, R, G, B, A };
  U.uNoise.value = t; return (_noise = t);
}
/* bulutlar için 3B gürültü (R: kütle, G: ayrıntı) */
let _n3 = null;
export function noise3() {
  if (_n3) return _n3; const n = 64, wor = (f, seed) => { const r = rng(seed), p = new Float32Array(f * f * f * 3); for (let i = 0; i < p.length; i++) p[i] = r(); const o = new Float32Array(n * n * n), s = f / n; for (let z = 0, q = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, q++) { const u = x * s, v = y * s, w = z * s, a = u | 0, b = v | 0, c = w | 0; let m = 9; for (let k = -1; k < 2; k++) { const C = (c + k + f) % f; for (let j = -1; j < 2; j++) { const B = (b + j + f) % f; for (let i = -1; i < 2; i++) { const t = ((C * f + B) * f + (a + i + f) % f) * 3, dx = a + i + p[t] - u, dy = b + j + p[t + 1] - v, dz = c + k + p[t + 2] - w, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } } } o[q] = 1 - Math.min(1, Math.sqrt(m)); } return o; };
  const a = wor(4, 1), b = wor(8, 2), c = wor(14, 3), d = new Uint8Array(n * n * n * 2); for (let i = 0; i < a.length; i++) { d[i * 2] = clamp((a[i] * .6 + b[i] * .3 + c[i] * .15) * 1.12 - .05, 0, 1) * 255; d[i * 2 + 1] = clamp(b[i] * .55 + c[i] * .5, 0, 1) * 255; }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return (_n3 = t);
}
/* arazi için pürüzsüz gradyan gürültüsü (-1..1) */
export function gn(x, y) { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, g = (I, J, X, Y) => { let h = Math.imul(I, 374761393) + Math.imul(J, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); const t = ((h ^ h >>> 16) >>> 0) / 4294967296 * 6.2832; return Math.cos(t) * X + Math.sin(t) * Y; }, s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10); return 1.45 * lerp(lerp(g(i, j, a, b), g(i + 1, j, a - 1, b), s), lerp(g(i, j + 1, a, b - 1), g(i + 1, j + 1, a - 1, b - 1), s), t); }
export function nAt(ch, x, y) { const a = noiseTex().arr, n = a.n, m = a[ch]; x = ((x % 1) + 1) % 1 * n; y = ((y % 1) + 1) % 1 * n; const i = x | 0, j = y | 0, u = x - i, v = y - j, I = (i + 1) % n, J = (j + 1) % n; return lerp(lerp(m[j * n + i], m[j * n + I], u), lerp(m[J * n + i], m[J * n + I], u), v); }

/* ---------------- tuval yardımcıları ---------------- */
const cvs = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tex(c, srgb, an = 8) { const t = c instanceof Uint8Array ? new THREE.DataTexture(c, Math.sqrt(c.length / 4), Math.sqrt(c.length / 4)) : new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = an; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
function normalFrom(c, k) {
  const n = c.width, s = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, n, n).data, o = new Uint8Array(n * n * 4), h = (x, y) => s[(((y + n) % n) * n + (x + n) % n) * 4];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (h(x - 1, y) - h(x + 1, y)) * k / 255, dy = (h(x, y + 1) - h(x, y - 1)) * k / 255, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), i = ((n - 1 - y) * n + x) * 4; o[i] = (dx * l * .5 + .5) * 255; o[i + 1] = (-dy * l * .5 + .5) * 255; o[i + 2] = (l * .5 + .5) * 255; o[i + 3] = 255; }
  return tex(o, false);
}
function grain(x, n, a, seed, big = 1) { const c = cvs(128), g = c.getContext('2d'), d = g.createImageData(128, 128), r = rng(seed); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 * a; } g.putImageData(d, 0, 0); x.save(); x.globalCompositeOperation = 'overlay'; for (let i = 0; i < n; i += 128 * big) for (let j = 0; j < n; j += 128 * big) x.drawImage(c, i, j, 128 * big, 128 * big); x.restore(); }
function blot(x, n, seed, a, cnt = 60) { const r = rng(seed); for (let i = 0; i < cnt; i++) { const X = r() * n, Y = r() * n, R = (.03 + r() * .14) * n, d = r() < .5 ? 0 : 255; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (X + ox + R < 0 || X + ox - R > n || Y + oy + R < 0 || Y + oy - R > n) continue; const g = x.createRadialGradient(X + ox, Y + oy, 0, X + ox, Y + oy, R); g.addColorStop(0, `rgba(${d},${d},${d},${a})`); g.addColorStop(1, `rgba(${d},${d},${d},0)`); x.fillStyle = g; x.fillRect(X + ox - R, Y + oy - R, R * 2, R * 2); } } }

/* ---------------- cepheler: 4 bölme x 4 kat ---------------- */
/* mavi pus: dalga boyuna göre sönüm, uzak dağlar ve binalar gerçekteki gibi mavileşir */
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
#ifdef FOG_EXP2
float fogFactor=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
#else
float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
#endif
vec3 fE=exp(-vFogDepth*vec3(5.8,13.5,33.1)*1.7e-6)*(1.-fogFactor);gl_FragColor.rgb=gl_FragColor.rgb*fE+fogColor*(1.-fE);
#endif`;
export const FAC = { iz1: { bay: 3.4, fl: 3, bal: 5 }, iz2: { bay: 3.2, fl: 3, bal: 15 }, iz3: { bay: 3.6, fl: 3.1, bal: 5 }, iz4: { bay: 3.3, fl: 3, bal: 0, ck: 1 }, iz5: { bay: 3.2, fl: 2.9, bal: 1 }, izshop: { bay: 4.4, fl: 4.2 }, glass: { bay: 3, fl: 3.7 }, office: { bay: 3.2, fl: 3.6 }, apart: { bay: 3.4, fl: 3 }, brick: { bay: 3, fl: 3.3 }, haus: { bay: 2.8, fl: 3.6 }, panel: { bay: 3.2, fl: 2.9 }, stone: { bay: 3.4, fl: 3.5 }, asia: { bay: 3.2, fl: 3 }, shop: { bay: 4.4, fl: 4.2 }, rural: { bay: 3.4, fl: 3 } };
function facade(style, S) {
  const n = 1024, C = cvs(n), H = cvs(n), R = cvs(n), E = cvs(n), c = C.getContext('2d'), h = H.getContext('2d'), m = R.getContext('2d'), e = E.getContext('2d'), r = rng(hs(style)), b = n / 4;
  const all = (x, y, w, hh, col, ht, ro, me = 0) => { if (col) { c.fillStyle = col; c.fillRect(x, y, w, hh); } if (ht != null) { h.fillStyle = `rgb(${ht},${ht},${ht})`; h.fillRect(x, y, w, hh); } if (ro != null) { m.fillStyle = `rgb(0,${ro * 255 | 0},${me * 255 | 0})`; m.fillRect(x, y, w, hh); } };
  all(0, 0, n, n, '#ddd', 128, .86); e.fillStyle = '#000'; e.fillRect(0, 0, n, n);
  /* tek pencere: çerçeve, cam, perde, içerisi */
  const win = (x, y, w, hh, o = {}) => {
    const f = o.f ?? 7, fc = o.fc || '#e9e9e6', nx = o.nx || 2, ny = o.ny || 1, dep = o.dep ?? 60;
    if (o.sill !== 0) { all(x - 8, y + hh, w + 16, 9, o.sc || '#c9c5bb', 190, .8); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x - 6, y + hh + 9, w + 12, 9); }
    all(x, y, w, hh, fc, dep + 22, .55); const g = c.createLinearGradient(0, y, 0, y + hh), t = o.t ?? 0; g.addColorStop(0, t ? '#8398a8' : '#3c4a56'); g.addColorStop(1, t ? '#5b6d7b' : '#222b33');
    const pw = (w - f * (nx + 1)) / nx, ph = (hh - f * (ny + 1)) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) all(x + f + i * (pw + f), y + f + j * (ph + f), pw, ph, g, dep, .07, .72);
    c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(x + f, y + f, w - 2 * f, 8); c.fillRect(x + f, y + f, 5, hh - 2 * f);
    const k = r(); if (o.cur !== 0 && k < .62) { const cl = ['#d8d2c4', '#c7c9c8', '#b9a992', '#dfe3e4'][r() * 4 | 0], cw = (w - 2 * f) * (k < .3 ? .2 : .32); c.globalAlpha = .62; c.fillStyle = cl; c.fillRect(x + f, y + f, cw, hh - 2 * f); c.fillRect(x + w - f - cw, y + f, cw, hh - 2 * f); c.globalAlpha = .2; c.fillStyle = '#000'; for (let q = 0; q < cw; q += 9) { c.fillRect(x + f + q, y + f, 3, hh - 2 * f); c.fillRect(x + w - f - q, y + f, 3, hh - 2 * f); } c.globalAlpha = 1; } else if (o.cur !== 0 && k > .8) { c.fillStyle = 'rgba(214,212,204,.7)'; c.fillRect(x + f, y + f, w - 2 * f, (hh - 2 * f) * (.25 + r() * .4)); }
    const eg = e.createRadialGradient(x + w * (.3 + r() * .4), y + hh * .25, 2, x + w / 2, y + hh * .4, Math.max(w, hh) * .8); eg.addColorStop(0, '#fff'); eg.addColorStop(.35, '#cfcfcf'); eg.addColorStop(1, '#5e5e5e'); e.fillStyle = eg; e.fillRect(x + f, y + f, w - 2 * f, hh - 2 * f);
    e.fillStyle = 'rgba(0,0,0,.45)'; if (r() < .6) { const q = w * (.12 + r() * .16); e.fillRect(x + f, y + f, q, hh); e.fillRect(x + w - f - q, y + f, q, hh); } if (r() < .5) e.fillRect(x + w * (.2 + r() * .4), y + hh * .62, w * .28, hh * .4);
    e.fillStyle = '#000'; for (let i = 1; i < nx; i++) e.fillRect(x + i * (pw + f), y, f, hh); for (let j = 1; j < ny; j++) e.fillRect(x, y + j * (ph + f), w, f);
  };
  const rows = (rh, bw, mo, v, off = 1) => { let k = 0; for (let y = 0; y < n; y += rh, k++) { for (let x = -bw; x < n + bw; x += bw) { const X = x + (off && k % 2 ? bw / 2 : 0), q = (r() - .5) * v; c.fillStyle = q > 0 ? `rgba(255,250,240,${q})` : `rgba(20,12,6,${-q})`; c.fillRect(X, y, bw, rh); } all(0, y, n, mo, null, 96); c.fillStyle = 'rgba(60,50,40,.35)'; c.fillRect(0, y, n, mo); for (let x = -bw; x < n + bw; x += bw) { const X = x + (off && k % 2 ? bw / 2 : 0); all(X, y, mo, rh, null, 96); c.fillStyle = 'rgba(60,50,40,.3)'; c.fillRect(X, y, mo, rh); } } };
  const rail = (x, y, w, hh, col, gap = 13) => { all(x, y, w, 7, col, 205, .5); all(x, y + hh - 5, w, 5, col, 205, .5); for (let q = x; q < x + w; q += gap) all(q, y, 4, hh, col, 200, .5); };
  const klima = (x, y) => { all(x, y, 46, 34, '#dcdedd', 222, .6); c.fillStyle = '#6f7473'; c.beginPath(); c.arc(x + 18, y + 17, 12, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x, y + 34, 46, 7); }, akinti = (k = 34) => { for (let i = 0; i < k; i++) { const X = r() * n, Y = (r() * 4 | 0) * b + b * (.55 + r() * .4), g = c.createLinearGradient(0, Y, 0, Y + 130); g.addColorStop(0, 'rgba(62,54,44,.075)'); g.addColorStop(1, 'rgba(62,54,44,0)'); c.fillStyle = g; c.fillRect(X, Y, 3 + r() * 8, 130); } };
  if (style === 'glass') {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * b, y = j * b, q = (r() - .5) * 26, g = c.createLinearGradient(0, y, 0, y + b); g.addColorStop(0, `rgb(${142 + q},${160 + q},${172 + q})`); g.addColorStop(1, `rgb(${112 + q},${132 + q},${146 + q})`); all(x, y, b, b, g, 128, .05, .92); all(x, y + b * .8, b, b * .2, `rgb(${88 + q},${102 + q},${114 + q})`, 124, .16, .8);
      const eg = e.createLinearGradient(0, y, 0, y + b * .8); eg.addColorStop(0, '#fff'); eg.addColorStop(.14, '#c4c4c4'); eg.addColorStop(1, '#555'); e.fillStyle = eg; e.fillRect(x + 6, y + 8, b - 12, b * .76); e.fillStyle = 'rgba(0,0,0,.5)'; for (let k = 0; k < 3; k++) e.fillRect(x + r() * b * .8, y + b * (.45 + r() * .2), b * .16, b * .4); if (r() < .3) { c.fillStyle = 'rgba(225,228,228,.28)'; c.fillRect(x + 6, y + 6, b - 12, b * (.2 + r() * .4)); } }
    for (let i = 0; i < 8; i++) all(i * b / 2 - 4, 0, i % 2 ? 5 : 10, n, i % 2 ? '#59636c' : '#828c94', 210, .3, .8); for (let j = 0; j < 4; j++) { all(0, j * b - 4, n, 9, '#7c868e', 200, .3, .8); all(0, j * b + b * .8, n, 5, '#626c75', 175, .3, .8); }
  } else if (style === 'office') {
    all(0, 0, n, n, '#d6d4cd', 150, .75); blot(c, n, 5, .05); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { win(i * b + 12, j * b + 40, b - 24, b * .56, { nx: 2, f: 6, fc: '#4d555c', t: 1, sill: 0, dep: 90 }); c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(i * b, j * b, 3, b); all(i * b, j * b, 3, b, null, 110); } for (let j = 0; j < 4; j++) { all(0, j * b + b * .56 + 44, n, 8, '#bdbab1', 190, .7); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, j * b + 34, n, 6); }
  } else if (style === 'apart' || style === 'rural') {
    all(0, 0, n, n, '#e6e2d8', 150, .92); blot(c, n, 7, .045); grain(c, n, .16, 3);
    for (let j = 0; j < 4; j++) { for (let i = 0; i < 4; i++) { const x = i * b, y = j * b; if (style === 'apart' && i % 2 === 0) { win(x + 34, y + 44, b - 68, b * .74, { nx: 3, f: 7, sill: 0, dep: 70 }); all(x + 6, y + b * .55, b - 12, b * .36, '#cfcabd', 200, .8); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + 6, y + b * .91, b - 12, 12); if (r() < .4) { const col = ['#a8483a', '#3f6d8c', '#c79a4a', '#5d7a55'][r() * 4 | 0]; all(x + 20, y + 22, b - 40, 40, col, 215, .9); c.fillStyle = 'rgba(255,255,255,.5)'; for (let q = 0; q < 6; q++) c.fillRect(x + 28 + q * 34, y + 22, 14, 40); } } else { win(x + b * .24, y + 56, b * .52, b * .5, { nx: 2, f: 7 }); if (style === 'apart' && r() < .35) { all(x + b * .78, y + b * .62, 44, 34, '#d9dbda', 220, .6); c.fillStyle = '#777'; c.beginPath(); c.arc(x + b * .78 + 17, y + b * .62 + 17, 12, 0, 7); c.fill(); } if (style === 'rural') { all(x + b * .24 - 34, y + 56, 30, b * .5, '#7c5a3c', 180, .8); all(x + b * .76 + 4, y + 56, 30, b * .5, '#7c5a3c', 180, .8); } } } if (style === 'apart') all(0, j * b + b - 12, n, 14, '#d2cdc1', 178, .9); }
    c.fillStyle = 'rgba(70,60,50,.05)'; for (let i = 0; i < 40; i++) c.fillRect(r() * n, (r() * 4 | 0) * b + b * .55, 3 + r() * 9, 40 + r() * 110);
  } else if (style === 'brick') {
    all(0, 0, n, n, '#b0745a', 150, .93); rows(16, 42, 3, .3); blot(c, n, 9, .07);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * b + b * .24, y = j * b + 46, w = b * .52, hh = b * .6; all(x - 10, y - 24, w + 20, 24, '#d8cdb8', 185, .85); win(x, y, w, hh, { nx: 2, ny: 2, f: 7, sc: '#d8cdb8' }); } all(0, 0, n, 12, '#cfc3ad', 190, .85);
  } else if (style === 'haus') {
    all(0, 0, n, n, '#e8ddc6', 150, .88); rows(43, 128, 3, .1); blot(c, n, 11, .05);
    for (let j = 0; j < 4; j++) { for (let i = 0; i < 4; i++) { const x = i * b + b * .27, y = j * b + 34, w = b * .46, hh = b * .74; all(x - 14, y - 16, w + 28, hh + 16, '#efe6d2', 185, .85); win(x, y, w, hh, { nx: 2, ny: 3, f: 6, sill: 0, fc: '#f3f1ea' }); all(x - 18, y - 26, w + 36, 12, '#f3ead7', 215, .85); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x - 14, y - 14, w + 28, 7); rail(x - 16, y + hh * .62, w + 32, hh * .4, '#20242a', 12); } all(0, j * b + b - 14, n, 16, '#f0e7d4', 205, .85); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, (j * b + b + 2) % n, n, 8); }
  } else if (style === 'panel') {
    all(0, 0, n, n, '#cfccc4', 150, .94); blot(c, n, 13, .08); grain(c, n, .2, 5); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const q = r() * .08; c.fillStyle = `rgba(${r() < .5 ? 0 : 255},${100},${70},${q * .5})`; c.fillRect(i * b, j * b, b, b); win(i * b + b * .17, j * b + 56, b * .66, b * .5, { nx: 3, f: 7 }); } for (let i = 0; i < 4; i++) { all(i * b - 3, 0, 7, n, '#8f8c85', 90, .95); all(0, i * b - 3, n, 7, '#8f8c85', 90, .95); } c.fillStyle = 'rgba(50,46,40,.08)'; for (let i = 0; i < 60; i++) c.fillRect(r() * n, r() * n, 3 + r() * 6, 50 + r() * 140);
  } else if (style === 'stone') {
    all(0, 0, n, n, '#dcc9a4', 150, .92); rows(32, 78, 3, .16); blot(c, n, 15, .06);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * b + b * .3, y = j * b + 70, w = b * .4, hh = b * .52; win(x, y, w, hh, { nx: 2, ny: 1, f: 7, fc: '#6d5238', sc: '#cbb68e' }); for (const [g, col, rr, lw] of [[c, '#ead9b7', w / 2 + 8, 18], [h, 'rgb(190,190,190)', w / 2 + 8, 18]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(x + w / 2, y + 2, rr, Math.PI, 0); g.stroke(); } c.fillStyle = '#5c4631'; c.beginPath(); c.arc(x + w / 2, y + 3, w / 2, Math.PI, 0); c.fill(); }
  } else if (style === 'asia') {
    all(0, 0, n, n, '#dadcd9', 150, .6); for (let q = 0; q < n; q += 32) { c.fillStyle = 'rgba(90,95,95,.14)'; c.fillRect(0, q, n, 2); c.fillRect(q, 0, 2, n); } blot(c, n, 17, .06);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * b, y = j * b; win(x + 26, y + 46, b * .52, b * .54, { nx: 2, ny: 1, f: 6, fc: '#aeb4b6' }); win(x + b * .7, y + 60, b * .18, b * .34, { nx: 1, f: 6, fc: '#aeb4b6', cur: 0 }); all(x + b * .66, y + b * .62, 62, 46, '#e6e8e6', 225, .5); c.fillStyle = '#6f7473'; c.beginPath(); c.arc(x + b * .66 + 24, y + b * .62 + 23, 17, 0, 7); c.fill(); c.strokeStyle = '#d6d8d6'; c.lineWidth = 2; for (let q = 4; q < 17; q += 5) { c.beginPath(); c.arc(x + b * .66 + 24, y + b * .62 + 23, q, 0, 7); c.stroke(); } c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + b * .66, y + b * .62 + 46, 62, 9); } for (let j = 0; j < 4; j++) all(0, j * b, n, 8, '#c4c7c4', 185, .6);
  } else if (style === 'iz1') {
    all(0, 0, n, n, '#f0ede5', 150, .92); blot(c, n, 21, .035); grain(c, n, .13, 21); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * b, y = j * b; if (i % 2 === 0) { win(x + 26, y + 26, b - 52, b * .82, { nx: 3, f: 8, sill: 0, dep: 60, fc: ['#ebebe8', '#7a5a40', '#dfe0de', '#ebebe8'][r() * 4 | 0] }); { const g = c.createLinearGradient(0, y + 20, 0, y + b * .5); g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + 26, y + 26, b - 52, b * .5); } all(x + 6, y + b * .60, b - 12, b * .31, '#e3dfd4', 205, .86); c.fillStyle = 'rgba(0,0,0,.34)'; c.fillRect(x + 6, y + b * .91, b - 12, 9); } else { all(x + b * .22, y + 44, b * .56, 17, '#dcdcd7', 195, .6); win(x + b * .22, y + 60, b * .56, b * .5, { nx: 2, f: 8 }); if (r() < .3) klima(x + b * .80, y + b * .60); } }
    for (let j = 0; j < 4; j++) all(0, j * b + b - 8, n, 9, '#dfdacd', 178, .9); for (let i = 0; i < 2; i++) all(i * 2 * b - 5, 0, 10, n, '#e6e1d5', 188, .9); akinti();
  } else if (style === 'iz2') {
    all(0, 0, n, n, '#efece4', 150, .9); for (let j = 0; j < 4; j++) { const y = j * b; all(0, y + 12, n, b * .6, '#262c32', 70, .2, .4); for (let i = 0; i < 4; i++) { const x = i * b; win(x + 8, y + 20, b - 16, b * .585, { nx: 2 + (r() * 2 | 0), f: 7, sill: 0, dep: 72, fc: r() < .7 ? '#d6d8d8' : '#8a8f92' }); if (i % 2 === 0) all(x - 8, y + 10, 16, b * .62, '#e6e2d8', 165, .88); } c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(0, y + 12, n, 14); all(0, y + b * .625, n, b * .375, j % 2 ? '#ece8df' : '#e6e2d7', 208, .86); all(0, y + b * .625, n, 7, '#f4f1ea', 228, .8); c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(0, y + b * .97, n, 8); } blot(c, n, 23, .03); akinti();
  } else if (style === 'iz3') {
    all(0, 0, n, n, '#e7e8e8', 150, .5); for (let q = 0; q < n; q += 128) { c.fillStyle = 'rgba(90,95,98,.28)'; c.fillRect(0, q, n, 2); c.fillRect(q, 0, 2, n); } for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * b, y = j * b; if (i % 2 === 0) { win(x + 12, y + 12, b - 24, b * .9, { nx: 2, f: 8, sill: 0, dep: 48, fc: '#3b4046', t: r() < .4 }); c.fillStyle = 'rgba(176,206,210,.40)'; c.fillRect(x + 4, y + b * .59, b - 8, b * .34); all(x + 4, y + b * .575, b - 8, 6, '#5a6167', 215, .4, .6); all(x, y + b * .94, b, b * .06, '#f1f1ef', 215, .6); } else { all(x + 16, y, 58, b, i === 1 ? '#8b6040' : '#4c5359', 162, .62); for (let q = 0; q < 5; q++) { c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x + 16 + q * 12, y, 2, b); } win(x + 92, y + 26, b - 128, b * .70, { nx: 1, f: 8, fc: '#3b4046', sill: 0, dep: 80 }); } } blot(c, n, 25, .02);
  } else if (style === 'iz4') {
    all(0, 0, n, n, '#ede8dc', 150, .92); blot(c, n, 27, .04); grain(c, n, .14, 27); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * b, y = j * b; if (i === 1 || i === 2) { all(x, y + 6, b, b * .56, '#f3f3f0', 190, .5); win(x + 3, y + 14, b - 6, b * .52, { nx: 4, f: 6, fc: '#f5f5f3', sill: 0, dep: 118 }); all(x, y + b * .575, b, b * .37, i === 1 ? '#f0ece2' : '#ebe7dc', 200, .75); all(x, y + b * .945, b, b * .055, '#d3cdbf', 218, .85); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(x, y + b * .565, b, 5); if (r() < .2) { const col = ['#8a3b33', '#365e7a', '#c4ae7c', '#4c6b4d', '#b4b4ae'][r() * 5 | 0], g = c.createLinearGradient(0, y + 4, 0, y + 58); g.addColorStop(0, '#fff'); all(x + 5, y + 5, b - 10, 50, col, 226, .9); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x + 5, y + 5, b - 10, 9); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 5, y + 50, b - 10, 8); void g; } } else { win(x + b * .25, y + 50, b * .5, b * .5, { nx: 2, f: 8 }); if (r() < .4) klima(x + b * .04, y + b * .62); } } akinti();
  } else if (style === 'iz5') {
    all(0, 0, n, n, '#e6decd', 150, .95); blot(c, n, 29, .09); grain(c, n, .24, 29); for (let q = 0; q < 5; q++) { const X = r() * n, Y = r() * n, w = 60 + r() * 150, h2 = 40 + r() * 90; for (let v = 0; v < h2; v += 15) for (let u = (v / 15 % 2) * -16; u < w; u += 34) { if (r() < .14) continue; const k = r() * 34; all((X + u) % n, (Y + v) % n, 31, 12, `rgb(${168 + k},${104 + k * .7},${78 + k * .5})`, 128, .95); } }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * b + b * (.24 + r() * .1), y = j * b + 60, w = b * (.36 + r() * .1), hh = b * .45; win(x, y, w, hh, { nx: 2, f: 8, fc: ['#7d5d40', '#ecece8', '#8fa5ae', '#ecece8'][r() * 4 | 0] }); if (r() < .45) rail(x - 5, y - 4, w + 10, hh + 8, '#3b3f42', 17); if (r() < .16) { const X = i * b + b * .86, Y = j * b + b * .4; c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.arc(X + 5, Y + 7, 21, 0, 7); c.fill(); c.fillStyle = '#d4d6d5'; c.beginPath(); c.arc(X, Y, 21, 0, 7); c.fill(); h.fillStyle = '#e8e8e8'; h.beginPath(); h.arc(X, Y, 21, 0, 7); h.fill(); } } akinti(70);
  } else if (style === 'izshop') {
    all(0, 0, n, n, '#8a867d', 150, .8); const ad = ['ECZANE', 'KAFE', 'FIRIN', 'MARKET', 'BERBER', 'KUYUMCU', 'LOKANTA', 'BOYOZCU', 'KIRTASİYE', 'TERZİ', 'OPTİK', 'ÇİÇEKÇİ', 'EMLAK', 'BÜFE', 'PASTANE', 'KUAFÖR'], bg = ['#f2f2ee', '#3a2a20', '#8d2f26', '#d2232a', '#23415c', '#1d1d1f', '#f0e7d3', '#c8862a', '#1f5b7e', '#efece6', '#f4f4f2', '#2f5a3c', '#20446b', '#f0c419', '#5b2b45', '#1f1f22'], fg = ['#c8102e', '#f1e3c6', '#fff3d6', '#ffffff', '#ffffff', '#d9b45a', '#6a2a1e', '#ffffff', '#ffffff', '#33302c', '#16426b', '#f4efdf', '#ffffff', '#1b1b1b', '#f6dfe6', '#e9e9ea'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * b, y = j * b, q = j * 4 + i, W = b - 16; all(x, y, 16, b, '#a09b90', 205, .85); all(x + 16, y + 70, W, b - 70, '#20262b', 88, .07, .62); all(x + 16, y + 10, W, 56, bg[q], 212, .55); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + 16, y + 66, W, 9); c.save(); c.fillStyle = fg[q]; c.textAlign = 'center'; c.textBaseline = 'middle'; let fs = 38; c.font = `700 ${fs}px Arial, sans-serif`; const mw = c.measureText(ad[q]).width; if (mw > W - 26) { fs = Math.floor(fs * (W - 26) / mw); c.font = `700 ${fs}px Arial, sans-serif`; } c.fillText(ad[q], x + 16 + W / 2, y + 40); c.restore(); e.save(); e.fillStyle = '#8c8c8c'; e.textAlign = 'center'; e.textBaseline = 'middle'; e.font = `700 ${fs}px Arial, sans-serif`; e.fillText(ad[q], x + 16 + W / 2, y + 40); e.restore();
      const g = c.createLinearGradient(0, y + 70, 0, y + b); g.addColorStop(0, 'rgba(120,112,98,.55)'); g.addColorStop(.55, 'rgba(70,66,60,.45)'); g.addColorStop(1, 'rgba(30,30,30,.2)'); c.fillStyle = g; c.fillRect(x + 20, y + 74, W - 8, b - 90); const eg = e.createLinearGradient(0, y + 70, 0, y + b); eg.addColorStop(0, '#f4f4f4'); eg.addColorStop(.6, '#8f8f8f'); eg.addColorStop(1, '#3c3c3c'); e.fillStyle = eg; e.fillRect(x + 20, y + 74, W - 8, b - 90); for (let s = 0; s < 3; s++) { const Y = y + 118 + s * 38; for (let u = x + 26; u < x + b * .60; u += 7 + r() * 9) { const hh = 10 + r() * 18, ww = 5 + r() * 7, v = 90 + r() * 120; c.fillStyle = `rgba(${v},${v * (.72 + r() * .3)},${v * (.55 + r() * .4)},.75)`; c.fillRect(u, Y - hh, ww, hh); e.fillStyle = 'rgba(0,0,0,.35)'; e.fillRect(u, Y - hh, ww, hh); } c.fillStyle = 'rgba(150,140,124,.8)'; c.fillRect(x + 22, Y, b * .58, 4); }
      const dx = x + b * .66; all(dx, y + 70, 7, b - 70, '#c3c6c8', 205, .35, .7); all(x + 16, y + 70, 6, b - 70, '#c3c6c8', 205, .35, .7); all(x + b - 7, y + 70, 7, b - 70, '#c3c6c8', 205, .35, .7); all(dx, y + 92, b * .34, 6, '#c3c6c8', 205, .35, .7); all(dx + 14, y + b * .58, 5, 40, '#e8e8e8', 235, .25, .9); all(x + 16, y + b - 24, b * .655, 24, '#6d6a64', 190, .8); c.fillStyle = 'rgba(255,255,255,.10)'; c.beginPath(); c.moveTo(x + 40, y + b - 24); c.lineTo(x + 108, y + 74); c.lineTo(x + 146, y + 74); c.lineTo(x + 78, y + b - 24); c.fill(); }
  } else if (style === 'shop') {
    all(0, 0, n, n, '#77736b', 150, .8); const cols = ['#8c2f2a', '#1f4d6b', '#2f5d43', '#c98a2b', '#2c2f36', '#6b3a5b', '#e2ddd0', '#37606b'];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * b, y = j * b, k = r(), col = cols[(i * 3 + j * 5) % 8]; all(x, y, 16, b, '#8d877c', 200, .85); all(x + 16, y + 58, b - 16, b - 58, '#22282e', 90, .06, .7); all(x + 16, y + 12, b - 16, 46, col, 205, .6); c.fillStyle = 'rgba(255,255,255,.75)'; const w = 60 + r() * 90; for (let q = 0; q < w; q += 14) c.fillRect(x + 40 + q, y + 26, 9, 9 + (q * 7 % 11)); e.fillStyle = '#6a6a6a'; e.fillRect(x + 36, y + 22, w + 10, 26); const g = e.createLinearGradient(0, y + 58, 0, y + b); g.addColorStop(0, '#fff'); g.addColorStop(.7, '#9a9a9a'); g.addColorStop(1, '#4a4a4a'); e.fillStyle = g; e.fillRect(x + 20, y + 62, b - 26, b - 70); for (let q = 0; q < 7; q++) { const cw = 12 + r() * 26, ch = 20 + r() * 70, X = x + 24 + r() * (b - 70); c.fillStyle = ['#a55', '#58a', '#c9b06a', '#ddd', '#6a5'][r() * 5 | 0]; c.globalAlpha = .55; c.fillRect(X, y + b - 14 - ch, cw, ch); c.globalAlpha = 1; e.fillStyle = 'rgba(0,0,0,.45)'; e.fillRect(X, y + b - 14 - ch, cw, ch); } for (const X of [x + b * .36, x + b * .68]) all(X, y + 58, 7, b - 58, '#b8bcbf', 190, .35, .7); if (k < .45) { for (let q = 0; q < b - 16; q += 24) all(x + 16 + q, y + 58, 12, 34, q % 48 ? '#eee6d6' : col, 235, .9); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 16, y + 92, b - 16, 12); e.fillStyle = '#111'; e.fillRect(x + 16, y + 58, b - 16, 34); } all(x + 16, y + b - 14, b - 16, 14, '#4b4a47', 180, .8); }
  }
  if (style !== 'glass') grain(c, n, .1, 21);
  const q = S.low ? 512 : 1024, sc = (s, z) => { if (z === n) return s; const k = cvs(z); k.getContext('2d').drawImage(s, 0, 0, z, z); return k; };
  return { map: tex(sc(C, q), true), nrm: normalFrom(sc(H, S.low ? 512 : 1024), 2.4), rm: tex(sc(R, 512), false, 4), em: tex(sc(E, 512), true, 4) };
}

/* ---------------- zemin dokuları ---------------- */
function plain(kind) {
  const n = 512, C = cvs(n), H = cvs(n), c = C.getContext('2d'), h = H.getContext('2d'), r = rng(hs(kind)); const fill = (col, g = 128) => { c.fillStyle = col; c.fillRect(0, 0, n, n); h.fillStyle = `rgb(${g},${g},${g})`; h.fillRect(0, 0, n, n); };
  if (kind === 'asphalt') { fill('#55575a'); for (let i = 0; i < 26000; i++) { const v = 50 + r() * 90, x = r() * n, y = r() * n, s = 1 + r() * 2; c.fillStyle = `rgba(${v},${v},${v + 3},.5)`; c.fillRect(x, y, s, s); h.fillStyle = `rgba(${v * 2},${v * 2},${v * 2},.6)`; h.fillRect(x, y, s, s); } blot(c, n, 3, .09, 40); c.strokeStyle = 'rgba(20,20,22,.5)'; for (let i = 0; i < 5; i++) { let x = r() * n, y = r() * n; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 14; k++) { x += (r() - .4) * 30; y += (r() - .4) * 30; c.lineTo(x, y); } c.stroke(); } }
  else if (kind === 'pave') { fill('#b3aea4', 170); const s = 64; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const q = (r() - .5) * 26; c.fillStyle = `rgb(${176 + q},${171 + q},${161 + q})`; c.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); } for (let i = 0; i < 8; i++) for (const g of [c, h]) { g.fillStyle = g === c ? '#7d796f' : '#404040'; g.fillRect(i * s - 1, 0, 3, n); g.fillRect(0, i * s - 1, n, 3); } grain(c, n, .25, 8); blot(c, n, 4, .07); }
  else if (kind === 'stone') { fill('#d8d4ca', 170); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const q = (r() - .5) * 22, x = i * 128 + (j % 2 ? 64 : 0); c.fillStyle = `rgb(${220 + q},${216 + q},${206 + q})`; c.fillRect(x + 1, j * 64 + 1, 126, 62); for (const g of [c, h]) { g.fillStyle = g === c ? 'rgba(120,112,98,.55)' : '#505050'; g.fillRect(x, j * 64, 3, 64); } } for (let j = 0; j < 8; j++) for (const g of [c, h]) { g.fillStyle = g === c ? 'rgba(120,112,98,.55)' : '#505050'; g.fillRect(0, j * 64, n, 3); } blot(c, n, 6, .06); grain(c, n, .22, 9); }
  else if (kind === 'plaster') { fill('#e6e4df', 150); blot(c, n, 8, .05); blot(h, n, 9, .08, 90); grain(c, n, .16, 10); }
  else if (kind === 'tile') { fill('#b5573a', 128); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const q = (r() - .5) * 44, x = i * 32, y = j * 32, g = c.createLinearGradient(x, 0, x + 32, 0); g.addColorStop(0, `rgb(${120 + q},${56 + q * .6},${38 + q * .5})`); g.addColorStop(.5, `rgb(${204 + q},${108 + q * .7},${76 + q * .6})`); g.addColorStop(1, `rgb(${112 + q},${52 + q * .6},${36 + q * .5})`); c.fillStyle = g; c.fillRect(x, y, 32, 32); const k = h.createLinearGradient(x, 0, x + 32, 0); k.addColorStop(0, '#222'); k.addColorStop(.5, '#ddd'); k.addColorStop(1, '#222'); h.fillStyle = k; h.fillRect(x, y, 32, 32); c.fillStyle = 'rgba(30,10,5,.45)'; c.fillRect(x, y + 28, 32, 4); h.fillStyle = 'rgba(0,0,0,.5)'; h.fillRect(x, y + 28, 32, 4); } blot(c, n, 12, .09); }
  else if (kind === 'gravel') { fill('#9b9890', 128); for (let i = 0; i < 9000; i++) { const v = 110 + r() * 90, x = r() * n, y = r() * n; c.fillStyle = `rgba(${v},${v},${v - 6},.6)`; c.fillRect(x, y, 3, 3); } blot(c, n, 14, .12); }
  else if (kind === 'metal') { fill('#c9cdd0', 128); for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(60,66,72,.35)'; c.fillRect(i * 32, 0, 2, n); h.fillStyle = '#fff'; h.fillRect(i * 32, 0, 3, n); } blot(c, n, 16, .06); }
  else if (kind === 'sand') { fill('#dcc08c', 128); const id = c.getImageData(0, 0, n, n), ih = h.getImageData(0, 0, n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const w = nAt('A', x / n, y / n), v = Math.sin((y / n * 22 + w * 3) * 6.2832) * .5 + .5, k = (y * n + x) * 4, g = r() * 16 - 8 + v * 12; id.data[k] += g; id.data[k + 1] += g; id.data[k + 2] += g; ih.data[k] = ih.data[k + 1] = ih.data[k + 2] = 80 + v * 110 + r() * 14; } c.putImageData(id, 0, 0); h.putImageData(ih, 0, 0); }
  else if (kind === 'rock') { fill('#8f887c', 128); const id = c.getImageData(0, 0, n, n), ih = h.getImageData(0, 0, n, n); const PL = [[4, 1], [8, .55], [17, .34], [35, .2], [70, .11]].map(([f, w], i) => [perlinTile(n, f, 50 + i), w]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let vv = 0; for (const [p, w] of PL) vv += (1 - Math.min(1, Math.abs(p[y * n + x]) * 2.6)) * w; const v = 1.05 - vv / 1.75, k = (y * n + x) * 4, q = v * 150 - 80; id.data[k] += q; id.data[k + 1] += q * .97; id.data[k + 2] += q * .92; ih.data[k] = ih.data[k + 1] = ih.data[k + 2] = v * 220; } c.putImageData(id, 0, 0); h.putImageData(ih, 0, 0); }
  const nk = { asphalt: .7, pave: 1.4, stone: 1.5, plaster: .7, tile: 2.2, gravel: .8, metal: 1.2, sand: 2, rock: 5 }[kind] || 1; if (kind === 'gravel') h.drawImage(C, 0, 0);
  return { map: tex(C, true), nrm: normalFrom(H, nk) };
}

/* ---------------- ortak gölgelendirici eki: ıslaklık, kar, sokak lambası, içerisi yanan pencere ---------------- */
const HASH = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}';
export function patch(mt, o = {}) {
  mt.onBeforeCompile = s => {
    for (const k in U) s.uniforms[k] = U[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;varying vec3 vWN;uniform float uT,uWind;${o.leaf || o.sway ? 'attribute float aAO;varying float vAO;' : ''}${o.terr ? 'attribute vec4 aW;varying vec4 vW;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${o.leaf || o.sway ? `vAO=aAO;{vec3 ip=vec3(0.);
      #ifdef USE_INSTANCING
      ip=instanceMatrix[3].xyz;
      #endif
      float hh=max(0.,position.y);float uW2=min(uWind,2.2);float sw=uW2*(.018+.03*uW2)*hh*hh;float ph=ip.x*.13+ip.z*.17;transformed.x+=sw*(1.1+sin(uT*(1.3+uWind)+ph)+.4*sin(uT*3.1+ph*2.));transformed.z+=sw*.5*sin(uT*1.7+ph*1.7);
      ${o.leaf ? 'float fl=(.0025+.006*min(uWind,1.8))*uv.y;transformed+=fl*vec3(sin(uT*5.+position.y*40.+ph),cos(uT*6.1+position.x*47.),sin(uT*5.7+position.z*43.));' : ''}}` : ''}
      ${o.terr ? 'vW=aW;' : ''}
      {vec4 wp=vec4(transformed,1.);vec3 wn=objectNormal;
      #ifdef USE_INSTANCING
      wp=instanceMatrix*wp;wn=mat3(instanceMatrix)*wn;
      #endif
      vWP=(modelMatrix*wp).xyz;vWN=normalize(mat3(modelMatrix)*wn);}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP;varying vec3 vWN;uniform float uT,uWet,uSnow,uNight,uLit,uLamp,uFlash,uRip;uniform vec4 uLampP,uFlood;uniform sampler2D uNoise;uniform vec3 uCam;${o.leaf || o.sway ? 'varying float vAO;' : ''}${o.terr ? 'varying vec4 vW;uniform sampler2D tG,tD,tR,tS,nR,nS;' : ''}
      ${HASH}
      uniform sampler2D tGl;uniform vec4 uGl,uBul;float gSun=1.,gAO=1.;float gWet,gSn;vec3 lampL(vec3 p,vec3 n){float P=uLampP.x,D=uLampP.y,off=uLampP.z;vec2 q=p.xz;float a=1e3;vec2 c;
        float kx=floor(q.x/P+.5)*P;float sx=q.x>kx?1.:-1.;c=vec2(kx+sx*off,(floor(q.y/D)+.5)*D);vec3 l1=vec3(c.x,6.2,c.y)-p;
        float kz=floor(q.y/P+.5)*P;float sz=q.y>kz?1.:-1.;c=vec2((floor(q.x/D)+.5)*D,kz+sz*off);vec3 l2=vec3(c.x,6.2,c.y)-p;
        float d1=dot(l1,l1),d2=dot(l2,l2);float i1=(q.y>9.&&q.y<uLampP.w-9.)?0.:max(0.,dot(normalize(l1),n)*.8+.2)*30./(d1+14.)*exp(-d1*.0022);float i2=max(0.,dot(normalize(l2),n)*.8+.2)*30./(d2+14.)*exp(-d2*.0022);vec3 fl=vec3(1.,.72,.42)*uFlood.w*smoothstep(uFlood.z,uFlood.z*.75,length(q-uFlood.xy))*(.12+.88*exp(-p.y*.012))*clamp(1.-n.y*.9,0.,1.)*step(.3,p.y);return vec3(1.,.74,.44)*(i1+i2)*smoothstep(26.,8.,p.y)+fl;}`)
      .replace('#include <lights_pars_begin>', THREE.ShaderChunk.lights_pars_begin.replace('light.color = directionalLight.color;', 'light.color = directionalLight.color*gSun;')).replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=mix(1.,gAO,.75);')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      if(uBul.x>.01){vec2 cp=vWP.xz+uBul.zw*(1500.-vWP.y)+uT*vec2(9.,3.4);float cb=texture2D(uNoise,cp*.00021).a*.62+texture2D(uNoise,cp*.00068).r*.38;gSun*=1.-uBul.x*smoothstep(-.02,.13,cb-(1.-uBul.y));}
      if(uGl.w>.5){vec2 gu=(vWP.xz+vWN.xz*8.-uGl.xy)/(2.*uGl.z)+.5;vec2 ge=min(gu,1.-gu);float gw=smoothstep(0.,.03,min(ge.x,ge.y));if(gw>0.){vec4 gl=texture2D(tGl,gu);gSun*=mix(1.,smoothstep(-1.6,1.4,vWP.y-gl.r+.8),smoothstep(95.,150.,length(vWP-uCam))*gw);gAO=mix(1.,mix(clamp(.30+gl.g*.88,0.,1.),1.,smoothstep(1.,24.,vWP.y-gl.b)),gw*.85);}}
      float up=clamp(vWN.y,0.,1.);float nz=texture2D(uNoise,vWP.xz*.021).a;float nz2=texture2D(uNoise,vWP.xz*.17).b;
      ${o.leaf ? 'diffuseColor.rgb*=mix(.34,1.05,vAO);' : o.sway ? 'diffuseColor.rgb*=mix(.6,1.,vAO);' : ''}
      ${o.ao ? 'diffuseColor.rgb*=mix(.62,1.,smoothstep(-1.,14.,vWP.y))*(.93+.14*texture2D(uNoise,vWP.xz*.004+vWP.y*.002).a);' : ''}
      gWet=uWet*(${o.leaf ? '.35' : 'mix(.35,1.,up)'});float pud=${o.pud ? 'gWet*smoothstep(.9,.99,vWN.y)*smoothstep(.40,.58,nz+nz2*.10+uWet*.10)' : '0.'};
      diffuseColor.rgb*=mix(1.,.62,gWet)*mix(1.,.75,pud);roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.34),gWet*${o.leaf ? '.5' : '.8'});roughnessFactor=mix(roughnessFactor,.035,pud);
      gSn=uSnow*${o.leaf ? 'smoothstep(.1,.95,vWN.y+vAO*.2)*.72' : 'smoothstep(.55,.85,vWN.y+(nz2-.5)*.35)'}*${o.road ? 'smoothstep(.15,.9,uSnow*.95+nz*.5-.45+nz2*.15)' : 'smoothstep(-.1,.35,uSnow*1.4-nz*.6)'};
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.95)*(.93+.1*nz2),gSn);roughnessFactor=mix(roughnessFactor,.82,gSn);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor*=1.-gSn;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      ${o.win ? `{vec2 cell=floor(vEmissiveMapUv*4.);float k=h21(cell+.5);float on=step(k,uLit*${o.win === 2 ? '6.' : '1.'});float k2=h21(cell+7.3);vec3 w=mix(vec3(1.,.66,.34),vec3(1.,.9,.74),k2);w=mix(w,vec3(.72,.86,1.),step(.9,k2));totalEmissiveRadiance*=w*on*(.16+.62*h21(cell+3.1));diffuseColor.rgb*=.86+.28*k2;}` : ''}
      ${o.noLamp ? '' : 'if(uLamp>0.)totalEmissiveRadiance+=diffuseColor.rgb*lampL(vWP,normalize(vWN))*uLamp;'}
      ${o.leaf ? 'totalEmissiveRadiance+=diffuseColor.rgb*uFlash*.25;' : ''}`);
    if (o.pud) f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {normal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,pud*.96));float dc=length(vWP-uCam);if(uRip>0.&&dc<45.&&pud>.02){vec2 g=vec2(0.);for(int k=0;k<2;k++){vec2 q=vWP.xz*(k==0?1.7:2.6)+float(k)*3.7;vec2 id=floor(q),fr=fract(q)-.5;float r0=h21(id+float(k)*9.);float t=fract(uT*1.3+r0);vec2 o2=(vec2(h21(id+1.7),h21(id+4.1))-.5)*.5;float d=length(fr-o2);float w=sin((d-t*.5)*42.)*smoothstep(.08,0.,abs(d-t*.5))*(1.-t);g+=normalize(fr-o2+1e-4)*w;}normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*.35*uRip*pud*smoothstep(45.,15.,dc));}}`);
    if (o.terr) f = f.replace('#include <map_fragment>', `
      {vec2 p=vWP.xz;float mac=texture2D(uNoise,p*.0021).a,mic=texture2D(uNoise,p*.013).a;vec3 gr=mix(texture2D(tG,p*.21).rgb,texture2D(tG,p*.047).rgb,.45)*2.9;gr*=vec3(.80,1.02,.74);gr*=mix(vec3(.74,.80,.66),vec3(1.2,1.1,.98),mac*.6+mic*.4);
      vec3 di=mix(texture2D(tD,p*.17).rgb,texture2D(tD,p*.043).rgb,.4)*1.9;vec3 an=abs(vWN);an/=an.x+an.y+an.z;vec3 q=vWP*.017;vec3 ro=texture2D(tR,q.zy).rgb*an.x+texture2D(tR,q.xz).rgb*an.y+texture2D(tR,q.xy).rgb*an.z;{vec3 q2=q*.21;ro=mix(ro,texture2D(tR,q2.zy).rgb*an.x+texture2D(tR,q2.xz).rgb*an.y+texture2D(tR,q2.xy).rgb*an.z,.35+.2*smoothstep(400.,1500.,length(vWP-uCam)));}ro*=.75+.5*texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*3.)*.004).a;vec3 sa=texture2D(tS,p*.11).rgb*(.88+.24*mic);
      vec4 w=vW;w.x=w.x+.0001;w*=1.;float tw=w.x+w.y+w.z+w.w;w/=tw;diffuseColor.rgb*=1.;vec3 cc=gr*diffuse*w.x*min(vColor,vec3(1.6))+di*w.y+ro*w.z+sa*w.w;cc=mix(cc,vec3(.80,.86,.94),smoothstep(2.,6.,vColor.r)*(1.-.75*smoothstep(.55,.8,w.z)));diffuseColor.rgb=cc;}`).replace('#include <color_fragment>', '')
      .replace('#include <normal_fragment_maps>', `{float d=length(vWP-uCam);float k=smoothstep(140.,10.,d);vec3 a=texture2D(nS,vWP.xz*.11).xyz*2.-1.;vec3 b=texture2D(nR,vWP.xz*.024+vWP.y*.02).xyz*2.-1.;vec2 g=a.xy*vW.w*.7*k+b.xy*vW.z*.9*smoothstep(900.,20.,d);g+=(vec2(texture2D(uNoise,vWP.xz*.31).b,texture2D(uNoise,vWP.zx*.29).b)-.5)*vW.x*.9*k;normal=normalize(normal+(viewMatrix*vec4(g.x,0.,-g.y,0.)).xyz);}`);
    if (o.geo) { Object.assign(s.uniforms, o.geo, { uWv: U.uWv, uWl: U.uWl }); f = f.replace('#include <common>', '#include <common>\nuniform sampler2D tSat,tMk,tG,tD,tR,nR;' + (o.iz ? 'uniform sampler2D tPv;' : '') + 'uniform vec3 uRc,uIn;float gWa;vec3 gWv;uniform float uWv,uWl;').replace('void main() {', WAV + 'void main() {')
      .replace('#include <map_fragment>', `{vec2 p=vWP.xz;${o.gi ? 'vec2 q0=abs(p-uIn.xy);if(max(q0.x,q0.y)<uIn.z)discard;' : ''}vec2 gu=(p-uRc.xy)/(2.*uRc.z)+.5;vec4 mk=texture2D(tMk,gu);vec3 st=texture2D(tSat,gu).rgb;float lm=dot(st,vec3(.3,.6,.1));st=max(st-vec3(0.,.003,.0085),vec3(.002));st=mix(vec3(lm),st,mix(.92,.74,smoothstep(.06,.22,lm)))*1.95/(1.+lm*4.6);float dk=smoothstep(.075,.03,lm);st=mix(st,vec3(.052,.078,.030)*(.7+lm*9.),dk*.6);
        float veg=clamp(max(mk.g*.8,smoothstep(.0,.035,st.g-.52*(st.r+st.b))),0.,1.);float d=length(vWP-uCam);float mac=texture2D(uNoise,p*.0023).a,mic=texture2D(uNoise,p*.019).a;st*=.86+.28*mic;st*=mix(1.,.5+1.*texture2D(uNoise,p*.031).g,dk*veg*smoothstep(150.,500.,d)*smoothstep(9000.,2500.,d));
        ${o.gi ? 'st*=.92+.18*texture2D(uNoise,p*.0009).a;' : `vec3 gr=mix(texture2D(tG,p*.23).rgb,texture2D(tG,p*.051).rgb,.45)/max(textureLod(tG,p*.05,9.).rgb,vec3(.02));vec3 di=mix(texture2D(tD,p*.19).rgb,texture2D(tD,p*.045).rgb,.45)/max(textureLod(tD,p*.05,9.).rgb,vec3(.02));vec3 dt=mix(di,gr,veg);st=mix(st,mix(st,vec3(.075,.115,.032)*(.8+.6*mac),.45),veg*smoothstep(260.,20.,d));st*=mix(vec3(1.),clamp(dt,.25,2.2),smoothstep(900.,60.,d));${o.iz ? 'float sr=mk.b*(1.-veg*.65);vec3 pv=mix(texture2D(tPv,p*.82).rgb,texture2D(tPv,p*.13).rgb,.3)*vec3(1.95,2.12,2.2);st=mix(st,pv*(.62+.3*mac),sr*smoothstep(700.,60.,d)*.92);vec3 cm=mix(texture2D(tG,p*.37).rgb,texture2D(tG,p*.083).rgb,.35);st=mix(st,cm*vec3(.78,1.22,.62)*(.9+.4*mac),veg*(1.-mk.b)*smoothstep(260.,20.,d)*.8);' : ''}`}
        float sl=smoothstep(.80,.62,vWN.y);vec3 an=abs(vWN);an/=an.x+an.y+an.z;vec3 q=vWP*.021;vec3 ro=texture2D(tR,q.zy).rgb*an.x+texture2D(tR,q.xz).rgb*an.y+texture2D(tR,q.xy).rgb*an.z;st=mix(st,st*ro/.26,sl*.8);
        gWa=smoothstep(.35,.65,mk.r);gWv=vec3(0.);if(gWa>.01){vec3 vv=uCam-vWP;gWv=wav5(p,d,abs(vv.y)/max(d,1.),0.);float fm=smoothstep(.3,.75,gWv.z)*smoothstep(.02,.07,uWv/uWl)+smoothstep(2.,8.,uWv)*.35;st=mix(st,mix(vec3(.018,.045,.05)*(1.+.5*gWv.z*min(uWv,2.)),vec3(.62,.66,.68),clamp(fm*smoothstep(.45,.75,texture2D(uNoise,p*.05+uT*.01).b*.6+texture2D(uNoise,p*.013).g*.5),0.,.85)),gWa);}diffuseColor.rgb=st;}`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.06,gWa);')
      .replace('#include <normal_fragment_maps>', `{float d=length(vWP-uCam);vec2 g=vec2(0.);if(gWa>.01)g=(vec2(texture2D(uNoise,vWP.xz*.06+uT*.012).a,texture2D(uNoise,vWP.zx*.055-uT*.01).a)-.5)*.08*gWa+gWv.xy*gWa;${o.gi ? '' : 'g+=(vec2(texture2D(uNoise,vWP.xz*.31).b,texture2D(uNoise,vWP.zx*.29).b)-.5)*.8*(1.-gWa)*smoothstep(220.,10.,d);'}normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz);}`); }
    if (o.terr) Object.assign(s.uniforms, o.terr);
    if (o.leaf) f = f.replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    s.fragmentShader = f;
  };
  mt.customProgramCacheKey = () => 's3' + JSON.stringify({ ...o, terr: !!o.terr, geo: !!o.geo });
  return mt;
}

/* ---------------- malzeme deposu ---------------- */
const base = new URL('s3-', import.meta.url).href;
export class Mats {
  constructor(low) { this.low = low; this.m = {}; this.t = {}; this.pending = []; noiseTex(); }
  img(name, srgb = true) { if (this.t[name]) return this.t[name]; const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; const im = new Image(); this.pending.push(new Promise(ok => { im.onload = () => { t.image = im; t.needsUpdate = true; ok(); }; im.onerror = () => ok(); })); im.src = base + name + '.webp'; return (this.t[name] = t); }
  plain(k) { return this.t['p_' + k] || (this.t['p_' + k] = plain(k)); }
  get(k) {
    if (this.m[k]) return this.m[k]; const S = THREE.MeshStandardMaterial; let m;
    const P = (tx, o, po = {}) => { const t = this.plain(tx); return patch(new S({ map: t.map, normalMap: t.nrm, roughness: .9, vertexColors: true, ...o }), po); };
    if (k === 'f_brickP') { const n = 512, C = cvs(n), x = C.getContext('2d'), r = rng(31); x.fillStyle = '#cfc4b4'; x.fillRect(0, 0, n, n); for (let j = 0; j < 32; j++) for (let i = -1; i < 11; i++) { const q = r() * 40 - 20; x.fillStyle = `rgb(${214 + q},${200 + q},${190 + q})`; x.fillRect(i * 51.2 + (j % 2 ? 25.6 : 0) + 1.5, j * 16 + 1.5, 48, 13); } m = patch(new S({ map: tex(C, true), normalMap: normalFrom(C, 1.6), roughness: .9, vertexColors: true })); }
    else if (k.startsWith('f_')) { const st = k.slice(2), f = facade(st, this); m = patch(new S({ map: f.map, normalMap: f.nrm, normalScale: new THREE.Vector2(1.1, 1.1), roughnessMap: f.rm, metalnessMap: f.rm, roughness: 1, metalness: 1, emissiveMap: f.em, emissive: 0xffffff, emissiveIntensity: /shop/.test(st) ? .75 : 1.35, vertexColors: true, envMapIntensity: 1.15 }), { win: /shop/.test(st) ? 2 : 1, ao: 1 }); }
    else switch (k) {
      case 'asphalt': m = P('asphalt', { roughness: .92 }, { pud: 1, road: 1 }); break;
      case 'pave': m = P('pave', { roughness: .88 }, { pud: 1 }); break;
      case 'mark': m = patch(new S({ color: 0xffffff, vertexColors: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { road: 1 }); break;
      case 'stone': case 'plaster': m = P(k, {}, { ao: 0 }); break;
      case 'tile': m = P('tile', { roughness: .85 }); break;
      case 'lawn': { m = patch(new S({ map: this.img('grass'), roughness: .95, vertexColors: true, color: new THREE.Color(2.6, 2.6, 2.6) }), {}); break; }
      case 'g_bor': m = patch(new S({ color: 0xffffff, vertexColors: true, roughness: .85, polygonOffset: true, polygonOffsetFactor: -1.4, polygonOffsetUnits: -9 }), { road: 1 }); break;
      case 'g_kal': case 'g_yol0': case 'g_yol1': case 'g_yol2': case 'g_cizgi': case 'g_ray': { const i = ['g_kal', 'g_yol0', 'g_yol1', 'g_yol2', 'g_cizgi', 'g_ray'].indexOf(k), po = { polygonOffset: true, polygonOffsetFactor: -1 - i * .8, polygonOffsetUnits: -6 - i * 6 }; m = i > 3 ? patch(new S({ color: 0xffffff, vertexColors: true, roughness: i > 4 ? .4 : .7, metalness: i > 4 ? .7 : 0, ...po }), { road: 1 }) : P(i === 0 ? 'pave' : i === 1 ? 'gravel' : 'asphalt', { roughness: .92, ...po }, { pud: i > 1 ? 1 : 0, road: 1, noLamp: 1 }); break; }
      case 'g_isik': { const c = cvs(128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#8a8a8a'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); m = new THREE.MeshBasicMaterial({ map: tex(c, false), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -60 }); break; }
      case 'gravel': m = P('gravel', { roughness: .97 }); break;
      case 'metal': m = P('metal', { roughness: .42, metalness: .75 }); break;
      case 'steel': m = patch(new S({ roughness: .5, metalness: .45, vertexColors: true })); break;
      case 'gold': m = patch(new S({ color: 0xffc65a, roughness: .24, metalness: 1, vertexColors: true })); break;
      case 'glass': m = patch(new S({ color: 0x9fb4c4, roughness: .06, metalness: .9, vertexColors: true })); break;
      case 'paint': m = patch(new S({ roughness: .28, metalness: .15, vertexColors: true, envMapIntensity: 1.3 })); break;
      case 'sail': m = patch(new S({ roughness: .3, metalness: .05, vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1.1 })); break;
      case 'rockB': m = P('rock', { roughness: .95, side: THREE.DoubleSide }); break;
      case 'glowL': case 'glowC': case 'glowW': m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.userData.night = k; break;
      case 'glow': m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.userData.glow = 1; break;
      case 'leaf-oak': case 'leaf-ash': case 'leaf-pine': m = patch(new S({ map: this.img(k), alphaTest: .42, side: THREE.DoubleSide, roughness: .8, envMapIntensity: .55 }), { leaf: 1 }); m.shadowSide = THREE.DoubleSide; break;
      case 'bark1': case 'bark2': m = patch(new S({ map: this.img(k), roughness: .95 }), { sway: 1 }); m.map.repeat.set(1, 1); break;
      case 'palm': { const c = cvs(256, 512), x = c.getContext('2d'), r = rng(5); x.strokeStyle = '#7d8a42'; x.lineWidth = 7; x.beginPath(); x.moveTo(128, 512); x.lineTo(128, 10); x.stroke(); for (let y = 500; y > 6; y -= 6.5) { const t = 1 - y / 512, L = 118 * Math.pow(Math.sin(Math.min(1, (1 - t) * 1.25 + .1) * 1.57), .8) * (t < .08 ? t * 9 : 1); for (const s of [-1, 1]) { const g = 78 + r() * 60; x.strokeStyle = `rgb(${g * .62},${g},${g * .34})`; x.lineWidth = 4.2; x.beginPath(); x.moveTo(128, y); x.quadraticCurveTo(128 + s * L * .6, y - 22, 128 + s * L, y - 14 - r() * 26); x.stroke(); } } const t = tex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; m = patch(new S({ map: t, alphaTest: .35, side: THREE.DoubleSide, roughness: .55 }), { leaf: 1 }); break; }
      case 'blade': case 'reed': { const c = cvs(256), x = c.getContext('2d'), r = rng(k === 'blade' ? 9 : 19); for (let i = 0; i < (k === 'blade' ? 70 : 34); i++) { const X = 20 + r() * 216, L = (k === 'blade' ? 90 + r() * 150 : 150 + r() * 100), b = (r() - .5) * 90, w = 3 + r() * 3.5, g = 110 + r() * 90, q = x.createLinearGradient(0, 256, 0, 256 - L); q.addColorStop(0, `rgb(${g * .34},${g * .42},${g * .2})`); q.addColorStop(1, `rgb(${g * .82},${g},${g * .42})`); x.fillStyle = q; x.beginPath(); x.moveTo(X - w, 256); x.quadraticCurveTo(X - w * .5, 256 - L * .6, X + b, 256 - L); x.quadraticCurveTo(X + w * .8, 256 - L * .55, X + w, 256); x.fill(); if (k === 'reed' && r() < .12) { x.fillStyle = '#6b4a2c'; x.save(); x.translate(X + b, 256 - L); x.rotate(b / L); x.fillRect(-2.5, -4, 5, 24); x.restore(); } } const t = tex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; m = patch(new S({ map: t, alphaTest: .4, side: THREE.DoubleSide, roughness: .85, envMapIntensity: .5 }), { leaf: 1 }); break; }
      case 'terrain': { const r = this.plain('rock'), s = this.plain('sand'); m = patch(new S({ roughness: .95, vertexColors: true }), { pud: 0, terr: { tG: { value: this.img('grass') }, tD: { value: this.img('dirt') }, tR: { value: r.map }, tS: { value: s.map }, nR: { value: r.nrm }, nS: { value: s.nrm } } }); break; }
    }
    m.name = k; return (this.m[k] = m);
  }
}

/* ---------------- birleşik geometri toplayıcı ---------------- */
export class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(x, y, z, a, b, c, u, w, k) { this.p.push(x, y, z); this.n.push(a, b, c); this.u.push(u, w); this.c.push(k[0], k[1], k[2]); return this.p.length / 3 - 1; }
  quad(A, B, C, D, k, uv = [0, 0, 1, 1], kt = k) { const ux = C[0] - A[0], uy = C[1] - A[1], uz = C[2] - A[2], vx = D[0] - B[0], vy = D[1] - B[1], vz = D[2] - B[2]; let a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx; const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; const s = this.v(...A, a, b, c, uv[0], uv[1], k); this.v(...B, a, b, c, uv[2], uv[1], k); this.v(...C, a, b, c, uv[2], uv[3], kt); this.v(...D, a, b, c, uv[0], uv[3], kt); this.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }
  tri(A, B, C, k, uv = [0, 0, 1, 0, .5, 1]) { const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]; let a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx; const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; const s = this.v(...A, a, b, c, uv[0], uv[1], k); this.v(...B, a, b, c, uv[2], uv[3], k); this.v(...C, a, b, c, uv[4], uv[5], k); this.i.push(s, s + 1, s + 2); }
  /* tabanı pts olan (saat yönü tersine, üstten) dik gövde; uv metre/ölçek */
  prism(pts, y0, y1, k, o = {}) {
    const su = o.su || .25, sv = o.sv || su, t = o.top ?? 1, cx = o.cx ?? 0, cz = o.cz ?? 0, q = pts.map(p => [cx + (p[0] - cx) * t, cz + (p[1] - cz) * t]); let per = o.u0 || 0; const v0 = o.v0 || 0, N = pts.length;
    for (let i = 0; i < N; i++) { const a = pts[i], b = pts[(i + 1) % N], c = q[(i + 1) % N], d = q[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let w = L * su; if (o.snap) w = Math.max(1, Math.round(w * 4)) / 4; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]], k, [per, v0, per + w, v0 + (y1 - y0) * sv]); per += o.snap ? Math.ceil(w * 4) / 4 : w; }
    if (o.cap) o.cap.poly(q, y1, o.capk || [1, 1, 1]);
  }
  poly(pts, y, k, s = .25, up = 1) { const st = this.p.length / 3; for (const p of pts) this.v(p[0], y, p[1], 0, up, 0, p[0] * s, -p[1] * s, k); for (let i = 1; i < pts.length - 1; i++) up > 0 ? this.i.push(st, st + i, st + i + 1) : this.i.push(st, st + i + 1, st + i); }
  box(x, y, z, w, h, d, k, o = {}) { const a = w / 2, b = d / 2, p = [[x - a, z + b], [x + a, z + b], [x + a, z - b], [x - a, z - b]]; this.prism(o.ry ? p.map(q => rot(q, x, z, o.ry)) : p, y, y + h, k, { ...o, cx: x, cz: z, cap: o.nocap ? null : (o.cap || this) }); }
  /* dönel gövde: prof = [[yarıçap, y], ...] */
  lathe(x, z, prof, k, seg = 24, o = {}) {
    const st = this.p.length / 3, N = prof.length, s = o.su || .25, sx = o.sx || 1, sz = o.sz || 1, a0 = o.a0 || 0, aw = o.aw || Math.PI * 2; let L = 0;
    for (let j = 0; j < N; j++) { const [r, y] = prof[j], A = prof[Math.max(0, j - 1)], B = prof[Math.min(N - 1, j + 1)], dr = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dr, dy) || 1; if (j) L += Math.hypot(r - A[0], y - A[1]); for (let i = 0; i <= seg; i++) { const t = a0 + i / seg * aw, cs = Math.cos(t), sn = Math.sin(t), rr = r * (o.rib ? 1 + Math.abs(Math.sin(t * o.rib / 2)) * (o.ra || .04) : 1); this.v(x + cs * rr * sx, y, z + sn * rr * sz, cs * dy / l, -dr / l, sn * dy / l, i / seg * (o.rep || Math.max(2, Math.round(prof[0][0] * 6.28 * s))), L * s, k); } }
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < seg; i++) { const a = st + j * (seg + 1) + i, b = a + seg + 1; this.i.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  cyl(x, y, z, r0, r1, h, k, seg = 16, o = {}) { this.lathe(x, z, [[r0, y], [r1, y + h]], k, seg, o); if (r1 > .05 && !o.nocap) this.disc(x, y + h, z, r1, k, seg); }
  disc(x, y, z, r, k, seg = 16) { this.poly(Array.from({ length: seg }, (_, i) => [x + Math.cos(-i / seg * 6.2832) * r, z + Math.sin(-i / seg * 6.2832) * r]), y, k); }
  dome(x, y, z, r, k, o = {}) { const n = 10, e = o.e || 1; this.lathe(x, z, Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI / 2; return [Math.max(.001, r * Math.cos(a)), y + r * e * Math.sin(a)]; }), k, o.seg || 28, o); }
  ball(x, y, z, r, k, seg = 16) { this.lathe(x, z, Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - .5) * Math.PI; return [Math.max(.001, r * Math.cos(a)), y + r * Math.sin(a)]; }), k, seg); }
  cone(x, y, z, r, h, k, seg = 16) { this.lathe(x, z, [[r, y], [.001, y + h]], k, seg); }
  /* iki nokta arası kare kesitli çubuk */
  beam(A, B, t, k) { let d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; const l = Math.hypot(...d) || 1; d = d.map(q => q / l); const up = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const m = Math.hypot(...s) || 1; s = s.map(q => q / m * t / 2); const w = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]]; const c = (P, a, b) => [P[0] + s[0] * a + w[0] * b, P[1] + s[1] * a + w[1] * b, P[2] + s[2] * a + w[2] * b], K = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const a = K[i], b = K[(i + 1) % 4]; this.quad(c(A, ...b), c(A, ...a), c(B, ...a), c(B, ...b), k); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g; }
}
export function rot(q, x, z, a) { const c = Math.cos(a), s = Math.sin(a), X = q[0] - x, Z = q[1] - z; return [x + X * c + Z * s, z - X * s + Z * c]; }
const lin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
export const K = (h, m = 1) => { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; const n = parseInt(h.slice(1), 16); return [lin((n >> 16) / 255) * m, lin((n >> 8 & 255) / 255) * m, lin((n & 255) / 255) * m]; };

/* ---------------- ağaçlar ---------------- */
let _trees = null;
export function loadTrees() {
  return _trees || (_trees = fetch(base + 'trees.bin').then(r => { if (!r.ok) throw new Error('trees ' + r.status); return r.arrayBuffer(); }).then(b => {
    const hl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), o0 = 4 + hl, out = {};
    const mk = ({ a, um }) => { const g = new THREE.BufferGeometry(), P = new Int16Array(b, o0 + a[0][0], a[0][1]), N = new Int8Array(b, o0 + a[1][0], a[1][1]), U2 = new Int16Array(b, o0 + a[2][0], a[2][1]), I = new Uint16Array(b, o0 + a[3][0], a[3][1]), n = P.length / 4, p = new Float32Array(n * 3), q = new Float32Array(n * 3), u = new Float32Array(n * 2), ao = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = P[i * 4] / 16000; p[i * 3 + 1] = P[i * 4 + 1] / 16000; p[i * 3 + 2] = P[i * 4 + 2] / 16000; ao[i] = P[i * 4 + 3] / 16000; q[i * 3] = N[i * 4] / 127; q[i * 3 + 1] = N[i * 4 + 1] / 127; q[i * 3 + 2] = N[i * 4 + 2] / 127; u[i * 2] = U2[i * 2] / 32000 * um; u[i * 2 + 1] = U2[i * 2 + 1] / 32000 * um; }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('aAO', new THREE.BufferAttribute(ao, 1)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1)); return g; };
    for (const k in h) out[k] = { b: mk(h[k].b), l: mk(h[k].l) }; out.palm0 = out.palm1 = palmGeo(); return out;
  }));
}
function palmGeo() {
  const T = new Buf(), L = new Buf(), r = rng(3), k = [1, 1, 1]; const N = 8, pt = i => [Math.sin(i / N * 1.1) * .09, i / N * .82, 0];
  for (let i = 0; i < N; i++) { const A = pt(i), B = pt(i + 1), ra = .026 - i * .0011, rb = .0275 - (i + 1) * .0011, S = 8; for (let s = 0; s < S; s++) { const a = -s / S * 6.2832, b = -(s + 1) / S * 6.2832; T.quad([A[0] + Math.cos(a) * ra, A[1], Math.sin(a) * ra], [A[0] + Math.cos(b) * ra, A[1], Math.sin(b) * ra], [B[0] + Math.cos(b) * rb, B[1], Math.sin(b) * rb], [B[0] + Math.cos(a) * rb, B[1], Math.sin(a) * rb], k, [s / S, i, (s + 1) / S, i + 1]); } }
  const C = pt(N); for (let f = 0; f < 22; f++) { const a = f * 2.4, el = .9 - (f / 22) * 1.35, len = .42 + r() * .08, seg = 6; let P = [...C], e = el, prev = null; for (let i = 0; i <= seg; i++) { const w = .1, sx = -Math.sin(a) * w, sz = Math.cos(a) * w, dr = .03 * Math.cos(e), l = [P[0] + sx, P[1] - .035, P[2] + sz], m = [...P], q = [P[0] - sx, P[1] - .035, P[2] - sz]; if (prev) { const v0 = (i - 1) / seg, v1 = i / seg; L.quad(prev[0], prev[1], m, l, k, [0, v0, .5, v1]); L.quad(prev[1], prev[2], q, m, k, [.5, v0, 1, v1]); } prev = [l, m, q]; const st = len / seg; P = [P[0] + Math.cos(a) * Math.cos(e) * st, P[1] + Math.sin(e) * st, P[2] + Math.sin(a) * Math.cos(e) * st]; e -= .28; void dr; } }
  const fin = (B, ao) => { const g = B.geo(), n = B.p.length / 3; g.deleteAttribute('color'); g.setAttribute('aAO', new THREE.Float32BufferAttribute(new Array(n).fill(ao), 1)); return g; }, l = fin(L, .85), nn = l.attributes.normal; for (let i = 0; i < nn.count; i++) if (nn.getY(i) < 0) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); return { b: fin(T, 1), l };
}
