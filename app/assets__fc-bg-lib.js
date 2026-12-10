/* GakMaps vektörel arka plan: ortak yardımcılar (renk, rastgele, çizim, ağaç). Üç boyut yok, harici kütüphane yok. */
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export function hex(c) { if (Array.isArray(c)) return c.slice(); c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
export const rgbOf = c => typeof c === 'string' ? hex(c) : c;
export function mix(a, b, t) { const A = rgbOf(a), B = rgbOf(b); return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)]; }
export const css = (c, a = 1) => a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a.toFixed(3)})`;
export const shade = (c, v) => v >= 0 ? mix(c, [255, 255, 255], v) : mix(c, [0, 0, 0], -v);
export function hs(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const path = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
export const poly = (c, pts, f) => { path(c, pts); c.fillStyle = f; c.fill(); };
export const rect = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
export const circ = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 6.2832); c.fillStyle = f; c.fill(); };
export const ell = (c, x, y, rx, ry, f, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(.01, rx), Math.max(.01, ry), rot, 0, 6.2832); c.fillStyle = f; c.fill(); };
export const lg = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; };
export const rg = (c, x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; };
export const line = (c, x0, y0, x1, y1, w, f) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w; c.strokeStyle = f; c.lineCap = 'round'; c.stroke(); };

/* yumuşak tepe gürültüsü, -1..1 */
export const hn = (x, ph, wl) => Math.sin(x / wl + ph) * .5 + Math.sin(x / (wl * .47) + ph * 1.9) * .3 + Math.sin(x / (wl * .21) + ph * 2.7) * .2;
/* tepe silueti çizer; yükseklik fonksiyonunu döndürür */
export function ridge(c, W, H, y, amp, wl, ph, f) {
  const fy = x => y - amp * hn(x, ph, wl);
  c.beginPath(); c.moveTo(-10, H);
  for (let x = -10; x <= W + 12; x += 8) c.lineTo(x, fy(x));
  c.lineTo(W + 12, H); c.closePath(); c.fillStyle = f; c.fill();
  return fy;
}
/* sivri dağ silueti; zirve listesini döndürür */
export function peaks(c, W, y, hmin, hmax, n, rnd, f, capF, capK) {
  const pts = [[-20, y + 2]], pk = [];
  for (let i = 0; i <= n; i++) {
    const x = -20 + (W + 40) * (i / n) + (rnd() - .5) * (W / n) * .5, h = hmin + (hmax - hmin) * rnd();
    pts.push([x, y - h]); pk.push([x, y - h, h]);
    pts.push([x + (W / n) * (.25 + rnd() * .3), y - h * (.25 + rnd() * .3)]);
  }
  pts.push([W + 20, y + 2]);
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = f; c.fill();
  if (capF && capK > 0) for (const [x, py, h] of pk) {
    const ch = h * capK * (.5 + rnd() * .5), hw = ch * .62;
    c.beginPath(); c.moveTo(x, py); c.lineTo(x + hw, py + ch); c.lineTo(x + hw * .45, py + ch * .78); c.lineTo(x + hw * .1, py + ch * 1.02); c.lineTo(x - hw * .35, py + ch * .8); c.lineTo(x - hw, py + ch); c.closePath(); c.fillStyle = capF; c.fill();
  }
  return pk;
}

/* ağaç ve bitkiler: t = {x,y,s,k,ph,d,v}; (x,y) taban, s toplam yükseklik (px) */
export function drawTree(c, S, t, time) {
  const s = t.s, k = t.k, w = S.wind, d = t.d || 0, v = t.v || 0;
  const big = k === 'palm' || k === 'reed' || k === 'fern' || k === 'tropical';
  const sway = Math.sin(time * (1.1 + w * 1.6) + t.ph) * (.015 + w * .06) + w * (big ? .1 : .05);
  c.save(); c.translate(t.x, t.y); c.transform(1, 0, -sway, 1, 0, 0);
  const trunk = S.c('#6b4a2f', d), fol = S.ct(shade(t.c || S.foliage, v), d), fol2 = S.ct(shade(t.c || S.foliage, v + .16), d), sn = S.snow;
  switch (k) {
    case 'pine': {
      const pc = S.ct(shade(t.c || S.pine, v), d), pc2 = S.ct(shade(t.c || S.pine, v + .14), d);
      rect(c, -.04 * s, -.16 * s, .08 * s, .16 * s, trunk);
      for (let i = 0; i < 3; i++) {
        const y0 = -.1 * s - i * .24 * s, hw = (.27 - i * .06) * s, ap = y0 - .4 * s;
        poly(c, [[-hw, y0], [hw, y0], [0, ap]], pc); poly(c, [[0, y0], [hw, y0], [0, ap]], pc2);
        if (sn > .2) poly(c, [[-hw * .55, y0 - .21 * s], [hw * .55, y0 - .21 * s], [0, ap]], css([250, 252, 255], .55 * sn));
      }
      break;
    }
    case 'round':
      rect(c, -.035 * s, -.34 * s, .07 * s, .34 * s, trunk);
      circ(c, 0, -.62 * s, .3 * s, fol); circ(c, -.2 * s, -.48 * s, .2 * s, fol); circ(c, .2 * s, -.5 * s, .21 * s, fol);
      circ(c, .06 * s, -.7 * s, .17 * s, fol2);
      if (sn > .2) { ell(c, 0, -.88 * s, .2 * s, .05 * s, css([250, 252, 255], .7 * sn)); }
      break;
    case 'poplar':
      rect(c, -.025 * s, -.2 * s, .05 * s, .2 * s, trunk); ell(c, 0, -.58 * s, .12 * s, .42 * s, fol); ell(c, .03 * s, -.6 * s, .06 * s, .36 * s, fol2);
      break;
    case 'palm': {
      const tx = .1 * s, ty = -.78 * s;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-.06 * s, -.4 * s, tx, ty); c.lineWidth = .07 * s; c.lineCap = 'round'; c.strokeStyle = S.c('#8a6a46', d); c.stroke();
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * (.05 + .9 * i / 6), lx = Math.cos(a), ly = Math.sin(a), droop = .1 * s + Math.abs(lx) * .12 * s;
        c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + lx * .28 * s, ty + ly * .26 * s - .04 * s, tx + lx * .5 * s, ty + ly * .2 * s + droop);
        c.lineWidth = .075 * s; c.strokeStyle = i % 2 ? fol : fol2; c.stroke();
      }
      circ(c, tx, ty + .02 * s, .035 * s, S.c('#5b4028', d));
      break;
    }
    case 'tropical':
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(.03 * s, -.4 * s, 0, -.66 * s); c.lineWidth = .06 * s; c.lineCap = 'round'; c.strokeStyle = trunk; c.stroke();
      ell(c, 0, -.76 * s, .44 * s, .2 * s, fol); ell(c, -.22 * s, -.66 * s, .24 * s, .13 * s, fol2); ell(c, .24 * s, -.68 * s, .26 * s, .13 * s, fol); ell(c, .03 * s, -.88 * s, .26 * s, .12 * s, fol2);
      break;
    case 'dead':
      c.lineCap = 'round'; c.strokeStyle = S.c('#4a3a2c', d); c.lineWidth = .05 * s; c.beginPath(); c.moveTo(0, 0); c.lineTo(.02 * s, -.6 * s); c.stroke();
      c.lineWidth = .028 * s; c.beginPath(); c.moveTo(.015 * s, -.34 * s); c.lineTo(-.18 * s, -.55 * s); c.moveTo(.02 * s, -.46 * s); c.lineTo(.2 * s, -.7 * s); c.moveTo(.02 * s, -.58 * s); c.lineTo(-.08 * s, -.8 * s); c.stroke();
      break;
    case 'cactus': {
      const cc = S.ct('#4f8a4a', d), c2 = S.ct('#62a05a', d);
      c.beginPath(); c.roundRect(-.07 * s, -s, .14 * s, s, .07 * s); c.fillStyle = cc; c.fill();
      c.beginPath(); c.roundRect(-.2 * s, -.62 * s, .06 * s, .3 * s, .03 * s); c.roundRect(-.2 * s, -.4 * s, .15 * s, .06 * s, .03 * s); c.fillStyle = cc; c.fill();
      c.beginPath(); c.roundRect(.14 * s, -.78 * s, .06 * s, .34 * s, .03 * s); c.roundRect(.05 * s, -.46 * s, .15 * s, .06 * s, .03 * s); c.fillStyle = c2; c.fill();
      break;
    }
    case 'bush':
      circ(c, -.18 * s, -.2 * s, .22 * s, fol); circ(c, .16 * s, -.18 * s, .2 * s, fol); circ(c, 0, -.3 * s, .24 * s, fol2);
      break;
    case 'reed':
      for (let i = 0; i < 7; i++) {
        const dx = (i - 3) * .06 * s, hh = s * (.7 + ((i * 37) % 7) / 20), lean = (i - 3) * .03 * s;
        c.beginPath(); c.moveTo(dx, 0); c.quadraticCurveTo(dx + lean, -hh * .5, dx + lean * 2, -hh); c.lineWidth = .028 * s; c.lineCap = 'round'; c.strokeStyle = i % 2 ? fol : fol2; c.stroke();
        if (i % 2 === 0) { c.beginPath(); c.roundRect(dx + lean * 2 - .022 * s, -hh - .12 * s, .044 * s, .15 * s, .022 * s); c.fillStyle = S.c('#6a4a2e', d); c.fill(); }
      }
      break;
    case 'fern':
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * (.08 + .84 * i / 6), lx = Math.cos(a), ly = Math.sin(a);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(lx * .3 * s, ly * .4 * s, lx * .55 * s, ly * .3 * s + .1 * s); c.lineWidth = .09 * s; c.lineCap = 'round'; c.strokeStyle = i % 2 ? fol : fol2; c.stroke();
      }
      break;
    default: break;
  }
  c.restore();
}
