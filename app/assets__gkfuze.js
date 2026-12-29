/* GakMaps · uçuştaki füze, İHA ve savaş uçağı. Gövdeler hazır 3D modellerden çekilmiş karelerdir (gk-fuze.webp):
   seyir füzesi: FlightGear F-16 paketi, Erik Hofman ve NikolaiVChr (GPL 2) · balistik füze: NASA 3D Resources (kamu malı) · İHA: PX4 gazebo modelleri (BSD 3) · F-15: PolyDucky, Sketchfab (CC BY 4.0).
   Alev ve duman kareleri: Babylon.js Assets (CC BY 4.0). */
const G = { s: [0, 0, 512, 96], b: [0, 96, 512, 96], i: [0, 194, 108, 250], j: [200, 194, 280, 185] }, kis = v => v < 0 ? 0 : v > 1 ? 1 : v;
export function fuzeKur({ TX, kare1, rs }) {
  const im = new Image(), KU = {}; let ok = 0; im.onload = () => { ok = 1; }; im.src = '/assets/gk-fuze.webp';
  /* küçültülmüş gövde: her boy bir kez çizilir, tarayıcının pürüzlü küçültmesi önlenir */
  function gov(t, L) { L = Math.max(8, Math.round(L / 3) * 3); const k = t + L; if (KU[k]) return KU[k]; const [x, y, w, h] = G[t], d = Math.min(devicePixelRatio || 1, 2), W = Math.round(L * d), H = Math.max(2, Math.round(L * d * h / w)); let c = document.createElement('canvas'), cw = w, ch = h; c.width = w; c.height = h; c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h); while (cw / 2 > W) { const q = document.createElement('canvas'); q.width = cw = Math.round(cw / 2); q.height = ch = Math.max(1, Math.round(ch / 2)); const g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, cw, ch); c = q; } const s = document.createElement('canvas'), p = Math.round(3 * d); s.width = W + p * 2; s.height = H + p * 2; const g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.shadowColor = 'rgba(4,8,16,.85)'; g.shadowBlur = 2 * d; g.drawImage(c, p, p, W, H); return KU[k] = { c: s, w: s.width / d, h: s.height / d, L }; }
  function ciz1(g, t, x, y, a, L, al) { const q = gov(t, L); g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = al; g.drawImage(q.c, -q.w / 2, -q.h / 2, q.w, q.h); g.restore(); }
  /* tür: b balistik, s seyir, i İHA, j savaş uçağı. yol(v): [x, y, yükseklik 0-1]; u: 0 kalkış, 1 isabet, 1'den sonra yalnız duman; sn: yolun süresi (sn) */
  function ciz(g, t, yol, u, kr, ts, to, sn, n, taraf) {
    if (!ok || !TX.n || u < 0) return; const A = yol(0), Z = yol(1), D = Math.hypot(Z[0] - A[0], Z[1] - A[1]); if (D < 8) return; const yas = .95, son = Math.min(u, t === 'b' ? 1 : 1);
    /* duman yolda kalır, dağılır ve söner */
    const iz = t === 'b' ? .34 : t === 's' ? .3 : t === 'j' ? .2 : .14, ad = Math.max(1 / 70, Math.min(1 / 12, (t === 'b' ? 8 : 10) * kr / D)), T1 = t === 'j' ? TX.gri : TX.gri;
    for (let v = Math.ceil(Math.max(0, u - iz) / ad) * ad; v <= son; v += ad) { const e = (u - v) / iz, it = t === 'b' ? (v < .36 ? 1 : v > .82 ? .55 : .16) : t === 's' ? .5 : t === 'j' ? .34 : .2; if (e > 1) continue; const p = yol(v), k = Math.round(v / ad), r = (t === 'b' ? 7 + 21 * e : t === 's' ? 5 + 12 * e : 4 + 8 * e) * kr; kare1(g, T1, k * 11 + e * 20, p[0] + (rs(to + 3, k) - .5) * 7 * e * kr, p[1] + ((rs(to + 5, k) - .5) * 7 - 3) * e * kr, r, Math.pow(1 - e, 1.5) * it * kis(u * 9), rs(to, k) * 6.28); }
    g.globalAlpha = 1; if (u >= 1) return;
    const p = yol(u), q0 = yol(Math.max(0, u - .012)), q1 = yol(Math.min(1, u + .012)), an = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]), al = kis(u * 14) * (t === 'j' ? kis((1 - u) * 9) : 1), h = p[2] || 0, c = Math.cos(an), s = Math.sin(an), L = (t === 'b' ? 40 : t === 's' ? 31 : t === 'j' ? 27 : 11.5) * kr * (1 + h * .3);
    /* yerdeki gölge */
    if (p[3]) { g.globalAlpha = .3 * al * (1 - h * .5); g.beginPath(); g.ellipse(p[3][0], p[3][1], L * .42, Math.max(1.2, L * .09), an, 0, 6.3); g.fillStyle = '#02050a'; g.fill(); }
    const N = Math.max(1, n || 1); for (let i = 0; i < N; i++) {
      const yn = i ? (i % 2 ? 1 : -1) * (t === 'i' ? 15 : 17) * Math.ceil(i / 2) * kr : 0, ge = i ? 13 * Math.ceil(i / 2) * kr : 0, sl = t === 'i' ? Math.sin(ts / 170 + i * 2 + to) * 1.1 : 0, X = p[0] - c * ge - s * (yn + sl), Y = p[1] - s * ge + c * (yn + sl);
      /* egzoz alevi */
      const guc = t === 'b' ? (u < .4 ? 1 : u > .8 ? .5 : 0) : t === 's' ? .5 : t === 'j' ? .34 : .1; if (guc) { const bx = X - c * L * .5, by = Y - s * L * .5, F = L * (t === 'b' ? .95 : .5) * guc * (.86 + .14 * Math.sin(ts / 27 + i * 3 + to)); g.save(); g.translate(bx, by); g.rotate(an); g.globalCompositeOperation = 'lighter'; const gr = g.createLinearGradient(0, 0, -F, 0); gr.addColorStop(0, 'rgba(255,252,235,.98)'); gr.addColorStop(.22, 'rgba(255,205,110,.9)'); gr.addColorStop(.6, 'rgba(255,110,30,.45)'); gr.addColorStop(1, 'rgba(255,70,10,0)'); g.globalAlpha = al; g.fillStyle = gr; g.beginPath(); const w = L * (t === 'b' ? .085 : .055) * (.7 + guc * .5); g.moveTo(1, -w); g.quadraticCurveTo(-F * .45, -w * 1.5, -F, 0); g.quadraticCurveTo(-F * .45, w * 1.5, 1, w); g.closePath(); g.fill(); g.restore(); if (t !== 'i') { g.globalCompositeOperation = 'lighter'; kare1(g, TX.kor, ts / 30 + to * 7, bx - c * F * .35, by - s * F * .35, F * .8, .5 * guc * al, an); const R = F * .75; g.globalAlpha = .5 * guc * al; g.drawImage(TX.isi, bx - R, by - R, R * 2, R * 2); g.globalCompositeOperation = 'source-over'; } }
      if (t === 'b' && u > .84) { const k = (u - .84) / .16, R = L * .3 * k; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .75 * k; g.drawImage(TX.isi, X + c * L * .45 - R, Y + s * L * .45 - R, R * 2, R * 2); g.globalCompositeOperation = 'source-over'; }
      ciz1(g, t, X, Y, an, L, al);
    } g.globalAlpha = 1; if (taraf) taraf(p, an, L);
  }
  return { ciz, get ok() { return ok; } };
}
