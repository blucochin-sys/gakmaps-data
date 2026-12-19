/* GakMaps Donanım: ortak stüdyo kiti (ışık, malzeme, geometri). Her şey kodla üretilir. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const TAU = Math.PI * 2;
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rnd(seed) { let s = (seed % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/* ---------- stüdyo: yumuşak kutu ışıklar + geçişli fon ---------- */
export function studioEnv(renderer) {
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float t=normalize(p).y*.5+.5;vec3 c=mix(vec3(.025,.028,.036),vec3(.30,.33,.40),smoothstep(.1,.95,t));gl_FragColor=vec4(c,1.);}' })));
  const soft = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#ddd'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const panel = (w, h, pos, col, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: soft, color: new THREE.Color(col).multiplyScalar(i), transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); m.position.set(...pos); m.lookAt(0, 0, 0); sc.add(m); };
  panel(46, 30, [0, 34, 8], '#ffffff', 5.5); panel(8, 42, [-34, 8, 16], '#dce8ff', 5); panel(5, 42, [34, 6, -14], '#fff0dc', 4.5); panel(30, 14, [8, 8, 36], '#ffffff', 1.4); panel(4, 36, [-14, 10, -34], '#9fc4ff', 3.5); panel(40, 4, [0, -10, 34], '#ffffff', .9);
  const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromScene(sc, 0.015).texture; pm.dispose(); return t;
}
export function backdrop() {
  return canvasTex(512, 512, (x) => { const g = x.createRadialGradient(256, 200, 20, 256, 256, 420); g.addColorStop(0, '#26303f'); g.addColorStop(.55, '#121826'); g.addColorStop(1, '#05080f'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); });
}
export function contactShadow(w, d) {
  const t = canvasTex(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 6, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.userData.noShadow = 1; return m;
}

/* ---------- dokular ---------- */
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const cache = new Map();
export function memo(k, f) { if (!cache.has(k)) { const v = f(); if (v && v.isBufferGeometry) v.userData.shared = 1; if (v && (v.isMaterial || v.isTexture)) v.userData.shared = 1; cache.set(k, v); } return cache.get(k); }
export function brushed() {
  return memo('brushed', () => { const t = canvasTex(256, 256, (x) => { x.fillStyle = '#999'; x.fillRect(0, 0, 256, 256); const r = rnd(9); for (let i = 0; i < 1600; i++) { const v = 90 + r() * 140 | 0; x.fillStyle = `rgba(${v},${v},${v},.35)`; x.fillRect(r() * 256 - 40, r() * 256, 40 + r() * 160, 1); } }, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
}
export function grain() {
  return memo('grain', () => { const t = canvasTex(128, 128, (x) => { const d = x.createImageData(128, 128), r = rnd(5); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 100 + r() * 56; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); }, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t; });
}
export function meshAlpha(rx, ry) {
  const t = canvasTex(64, 112, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 112); x.fillStyle = '#000'; const hex = (cx, cy) => { x.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * 28, cy + Math.sin(a) * 28); } x.fill(); }; hex(32, 0); hex(32, 112); hex(0, 56); hex(64, 56); }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t;
}

/* ---------- malzemeler ---------- */
const std = o => new THREE.MeshStandardMaterial(o), phys = o => new THREE.MeshPhysicalMaterial(o);
export const mat = {
  alu: (c = '#b9c0cc', r = .34) => memo('alu' + c + r, () => std({ color: c, metalness: .95, roughness: r, roughnessMap: brushed() })),
  anod: (c = '#2a2f38', r = .42) => memo('anod' + c + r, () => std({ color: c, metalness: .72, roughness: r, roughnessMap: grain() })),
  chrome: (c = '#e6e9ef') => memo('chr' + c, () => std({ color: c, metalness: 1, roughness: .14 })),
  gold: () => memo('gold', () => std({ color: '#e2b552', metalness: 1, roughness: .25 })),
  copper: () => memo('cop', () => std({ color: '#cf8552', metalness: 1, roughness: .28 })),
  plastic: (c = '#15171c', r = .46) => memo('pl' + c + r, () => std({ color: c, metalness: .05, roughness: r, bumpMap: grain(), bumpScale: .15 })),
  gloss: (c = '#0b0d12') => memo('gl' + c, () => phys({ color: c, metalness: .2, roughness: .16, clearcoat: 1, clearcoatRoughness: .06 })),
  glass: (o = .1, c = '#b4cbe8') => memo('gs' + o + c, () => phys({ color: c, transparent: true, opacity: o, roughness: .02, metalness: 0, clearcoat: 1, depthWrite: false, envMapIntensity: 2.2 })),
  glow: (c, i = 1.6) => memo('glow' + c + i, () => std({ color: c, emissive: c, emissiveIntensity: i, roughness: .4 })),
  label: t => new THREE.MeshStandardMaterial({ map: t, roughness: .55, metalness: .1 })
};

/* ---------- geometri ---------- */
export function rbox(w, h, d, m, r) {
  const rad = Math.min(r === undefined ? Math.min(w, h, d) * .18 : r, w / 2.02, h / 2.02, d / 2.02);
  const k = 'rb' + [w, h, d, rad].map(v => v.toFixed(3)).join();
  return new THREE.Mesh(memo(k, () => rad > .004 ? new RoundedBoxGeometry(w, h, d, rad > .25 ? 4 : 2, rad) : new THREE.BoxGeometry(w, h, d)), m);
}
export function cyl(r1, r2, h, m, seg = 24, axis = 'y') {
  const me = new THREE.Mesh(memo('cy' + [r1, r2, h, seg].map(v => v.toFixed(3)).join(), () => new THREE.CylinderGeometry(r1, r2, h, seg)), m);
  if (axis === 'x') me.rotation.z = -Math.PI / 2; else if (axis === 'z') me.rotation.x = Math.PI / 2; return me;
}
export function rrShape(w, h, r, path) {
  const s = path || new THREE.Shape(), x = -w / 2, y = -h / 2; r = Math.max(.001, Math.min(r, w / 2, h / 2));
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false); return s;
}
/* yuvarlak köşeli plaka: XY düzleminde, kalınlık Z (ortalı), pahlı kenar */
export function slab(w, h, d, rad, m, bevel = 0, holes) {
  const b = Math.min(bevel, d / 2.2), s = rrShape(w - b * 2, h - b * 2, Math.max(.001, rad - b)); if (holes) s.holes.push(...holes);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, d - b * 2), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 24 });
  g.translate(0, 0, -(d - b * 2) / 2); return new THREE.Mesh(g, m);
}
/* ShapeGeometry için 0..1 doku koordinatı */
export function face(w, h, rad, m) {
  const g = new THREE.ShapeGeometry(rrShape(w, h, rad), 24), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  return new THREE.Mesh(g, m);
}
export function many(geo, m, list) {
  const im = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D();
  list.forEach((t, i) => { o.position.set(t[0], t[1], t[2]); o.rotation.set(t[3] || 0, t[4] || 0, t[5] || 0); o.scale.set(t[6] || 1, t[7] || 1, t[8] || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.computeBoundingSphere(); im.computeBoundingBox(); return im;
}
export const unit = () => memo('unit', () => new THREE.BoxGeometry(1, 1, 1));
export function screw(r, m) {
  const g = new THREE.Group(), head = cyl(r, r * 1.08, r * .7, m || mat.chrome('#aeb4be'), 20, 'z'); g.add(head);
  const hx = cyl(r * .48, r * .48, r * .1, mat.plastic('#05060a', .7), 6, 'z'); hx.position.z = r * .36; g.add(hx); return g;
}

/* ---------- fan: ekseni +z, blades grubu döner ---------- */
function bladeGeometry(sweep, chord) {
  return memo('blade' + sweep + chord, () => {
    const nu = 14, nv = 8, pos = [], idx = [];
    for (let side = 0; side < 2; side++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, r = .3 + u * .645, width = chord * (.62 + .38 * Math.sin(u * Math.PI * .8)) * (1 - .25 * u * u * u);
      for (let j = 0; j <= nv; j++) {
        const v = j / nv, a = sweep * u * u + (v - .5) * width, pitch = .2 * (1 - u * .35);
        const z = (v - .5) * pitch + Math.sin(v * Math.PI) * .035 + (side ? -1 : 1) * (.011 * Math.sin(v * Math.PI) + .002);
        pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
      }
    }
    const row = nv + 1, half = (nu + 1) * row, q = (a, b, c, d) => idx.push(a, b, c, b, d, c);
    for (let s = 0; s < 2; s++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = s * half + i * row + j, b = a + row; if (s) q(a, a + 1, b, b + 1); else q(a, b, a + 1, b + 1); }
    for (let i = 0; i < nu; i++) { const a = i * row, b = a + row; q(a, a + half, b, b + half); const c = a + nv, d = b + nv; q(c, d, c + half, d + half); }
    for (let j = 0; j < nv; j++) { q(j, j + 1, j + half, j + 1 + half); const t = nu * row + j; q(t, t + half, t + 1, t + 1 + half); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  });
}
export function fan(R, o = {}) {
  const g = new THREE.Group(), n = o.blades || 9, dep = R * (o.depth || .4), frameM = mat.plastic(o.frameColor || '#101216', .42);
  if (o.frame !== false) {
    const s = rrShape(R * 2.14, R * 2.14, R * .2), h = new THREE.Path(); h.absarc(0, 0, R * .985, 0, TAU, true); s.holes.push(h);
    for (const x of [-1, 1]) for (const y of [-1, 1]) { const q = new THREE.Path(); q.absarc(x * R * .89, y * R * .89, R * .065, 0, TAU, true); s.holes.push(q); }
    const fg = memo('fr' + R.toFixed(3) + dep.toFixed(3), () => { const eg = new THREE.ExtrudeGeometry(s, { depth: dep - R * .05, bevelEnabled: true, bevelThickness: R * .025, bevelSize: R * .02, bevelSegments: 3, curveSegments: 40 }); eg.translate(0, 0, -(dep - R * .05) / 2); return eg; });
    g.add(new THREE.Mesh(fg, frameM));
    for (const x of [-1, 1]) for (const y of [-1, 1]) { const pad = new THREE.Mesh(memo('pad' + R.toFixed(3), () => new THREE.TorusGeometry(R * .09, R * .028, 8, 20)), mat.plastic(o.pad || '#262a33', .85)); pad.position.set(x * R * .89, y * R * .89, dep / 2); g.add(pad); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5, st = rbox(R * .99, R * .07, R * .06, frameM); st.position.set(Math.cos(a) * R * .49, Math.sin(a) * R * .49, -dep / 2 + R * .04); st.rotation.z = a; g.add(st); }
  }
  const bl = new THREE.Group(), bg = bladeGeometry(o.sweep === undefined ? .55 : o.sweep, TAU / n * 1.05);
  const bm = memo('bm' + (o.bladeColor || '') + (o.glass ? 1 : 0), () => { const m = o.glass ? phys({ color: '#dfe8f5', transparent: true, opacity: .55, roughness: .25, clearcoat: 1 }) : std({ color: o.bladeColor || '#1b1f27', roughness: .34, metalness: .12 }); m.side = THREE.DoubleSide; return m; });
  for (let i = 0; i < n; i++) { const b = new THREE.Mesh(bg, bm); b.scale.set(R, R, R * (o.depth || .4) * 2.4); b.rotation.z = i / n * TAU; bl.add(b); }
  const hub = cyl(R * .31, R * .31, dep * .66, mat.plastic(o.hubColor || '#12141a', .35), 36, 'z'); bl.add(hub);
  const cap = new THREE.Mesh(memo('hubcap' + R.toFixed(3), () => new THREE.CircleGeometry(R * .265, 36)), o.hubTex ? mat.label(o.hubTex) : mat.alu('#9aa3b2', .25)); cap.position.z = dep * .33 + .006; bl.add(cap);
  const rim = new THREE.Mesh(memo('hubrim' + R.toFixed(3), () => new THREE.TorusGeometry(R * .285, R * .016, 8, 40)), mat.chrome()); rim.position.z = dep * .33; bl.add(rim);
  if (o.ring) bl.add(new THREE.Mesh(memo('oring' + R.toFixed(3), () => new THREE.TorusGeometry(R * .945, R * .022, 8, 56)), bm));
  g.add(bl); g.userData.blades = bl;
  if (o.led) { for (const z of [dep * .44, -dep * .44]) { const l = new THREE.Mesh(memo('led' + R.toFixed(3), () => new THREE.TorusGeometry(R * 1.005, R * .022, 8, 64)), mat.glow(o.led, 1.7)); l.position.z = z; g.add(l); } }
  return g;
}
export function disposeTree(o) {
  o.traverse(m => { if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); const a = m.material; if (a && !a.userData.shared) { if (a.map && !a.map.userData.shared) a.map.dispose(); a.dispose(); } });
}
