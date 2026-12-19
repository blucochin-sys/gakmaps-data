/* GakMaps Donanım: bilgisayar prototipi (üç boyutlu) - v19
   Tamamen kodla üretilir (hazır model dosyası yok). Marka işaretleri gerçek logo değildir: marka adı ve basit, özgün bir amblemle çizilir.
   Koordinatlar: 1 birim = 10 mm. Kasa orijinde; anakart tepsisi x = -G/2 (sol), cam panel +x tarafında, kasanın arkası +z, önü -z. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TAU, rnd, hash, studioEnv, backdrop, contactShadow, canvasTex, meshAlpha, mat, rbox, cyl, rrShape, slab, many, unit, screw, fan, disposeTree } from './hw-kit.js';
import { colOf, idx } from './hw-brands.js';

const S = 0.1;
const mm = v => v * S;
/* Özgün amblem + yazı: gerçek logoyu kopyalamaz; markadan türetilen basit çokgen ve harf aralıklı marka adı. */
function markTexture(brand, w = 512, h = 128, bg = '#0b0f18') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  const col = colOf(brand), hs = hash(brand), sides = 3 + (hs % 4), rot = (hs >> 3) % 6, cy = h / 2, r = h * 0.3;
  x.save(); x.translate(h * 0.5, cy); x.rotate(rot * Math.PI / 6);
  x.beginPath(); for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.closePath();
  x.fillStyle = col; x.fill(); x.beginPath(); x.arc(0, 0, r * 0.38, 0, Math.PI * 2); x.fillStyle = bg; x.fill(); x.restore();
  x.fillStyle = '#eef3fb'; x.textBaseline = 'middle'; x.font = '700 ' + Math.round(h * 0.34) + 'px "Segoe UI",Arial,sans-serif';
  x.fillText(String(brand).toUpperCase().split('').join(' '), h * 0.95, cy + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let _braid = null;
function braid(rep) {
  if (!_braid) _braid = {};
  if (!_braid[rep]) { const t = canvasTex(64, 64, x => { x.fillStyle = '#0b0c0f'; x.fillRect(0, 0, 64, 64); x.lineWidth = 7; for (let i = -64; i < 128; i += 16) { x.strokeStyle = '#2b2f38'; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); x.strokeStyle = '#1a1d23'; x.beginPath(); x.moveTo(i + 64, 0); x.lineTo(i, 64); x.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, 2); _braid[rep] = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.2, roughness: .6, metalness: .15 }); _braid[rep].userData.shared = 1; t.userData.shared = 1; }
  return _braid[rep];
}
function textTexture(text, w, h, size, fg = '#dfe7f5', bg = '#12161e', weight = 600) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = weight + ' ' + size + 'px "Segoe UI",Arial,sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
  String(text).split('\n').forEach((ln, i, a) => x.fillText(ln, w / 2, h / 2 + (i - (a.length - 1) / 2) * size * 1.2));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const M = { metal: c => mat.anod(c, .42), plastic: (c, r = .5) => mat.plastic(c, r), glow: (c, i = 1.6) => mat.glow(c, i), label: tex => mat.label(tex) };
const box = (w, h, d, m, r = 0) => rbox(w, h, d, m, r || Math.min(w, h, d) * .12);
export class PCBuilder {
  constructor(canvas) {
    this.sel = {}; this.parts = {}; this.anims = []; this.fans = []; this.badHelpers = [];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene(); this.scene.background = backdrop();
    this.scene.environment = studioEnv(this.renderer); this.scene.environmentIntensity = 1.05;
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 4000);
    this.controls = new OrbitControls(this.camera, canvas); this.controls.enableDamping = true; this.controls.dampingFactor = 0.08; this.controls.minDistance = 7; this.controls.maxDistance = 260; this.controls.maxPolarAngle = Math.PI * 0.62;
    const key = new THREE.DirectionalLight('#fff4e8', 2.1); key.position.set(60, 90, 40); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); const sc = key.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 10; sc.far = 330; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.05; key.shadow.radius = 4;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight('#8ab4ff', 1.1); rim.position.set(-60, 30, -70); this.scene.add(rim);
    const fill = new THREE.DirectionalLight('#dfe8ff', 0.45); fill.position.set(40, 10, -80); this.scene.add(fill);
    this.floor = new THREE.Group(); const sh = contactShadow(90, 90); this.floor.add(sh);
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: .28 })); catcher.rotation.x = -Math.PI / 2; catcher.position.y = -.05; catcher.receiveShadow = true; catcher.userData.noShadow = 1; this.floor.add(catcher);
    this.scene.add(this.floor);
    this.cableG = new THREE.Group(); this.scene.add(this.cableG); this._shT = 0;
    this.root = new THREE.Group(); this.scene.add(this.root);
    this._t0 = performance.now(); this.auto = true; this._camSet = false;
    this.controls.addEventListener('start', () => { this.auto = false; });
    this.resize(); this._rz = () => this.resize(); addEventListener('resize', this._rz);
    this.frame(null);
    this.renderer.setAnimationLoop(() => this.tick());
  }
  resize() { const c = this.renderer.domElement, w = c.clientWidth || 800, h = c.clientHeight || 500; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  frame(cs) {
    const H = cs ? cs.h : 470, D = cs ? cs.d : 440, R = Math.max(H, D) * S * 1.62 + 14;
    this.floor.position.y = -mm(H) / 2 - 1.8;
    if (!this._camSet || this._show) { this.camera.position.set(R * 0.8, R * 0.3, -R * 0.76); this._camSet = true; this._show = false; }
    else if (this.auto) this.camera.position.setLength(R * 1.18);
    this.controls.target.set(0, 0, 0); this.controls.update();
  }
  tick() {
    const now = performance.now(), dt = Math.min((now - this._t0) / 1000, 0.05); this._t0 = now;
    for (const f of this.fans) f.b.rotation.z += dt * f.spd;
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i]; a.t += dt / a.dur;
      if (a.t < 0) continue;
      const k = Math.min(1, a.t), e = 1 - Math.pow(1 - k, 3);
      a.obj.position.lerpVectors(a.from, a.to, e);
      if (k >= 1) { a.obj.position.copy(a.to); this.anims.splice(i, 1); if (a.done) a.done(); }
    }
    if (this.auto && !this.anims.length) { const p = this.camera.position, a = 0.0014, x = p.x, z = p.z; p.x = x * Math.cos(a) - z * Math.sin(a); p.z = x * Math.sin(a) + z * Math.cos(a); }
    this._shT += dt;
    if (this._shT > 0.2) { this._shT = 0; this.root.traverse(o => { if (o.isMesh && !o.userData.sh) { o.userData.sh = 1; const m = o.material; if (!o.userData.noShadow && !(m && (m.transparent || m.isMeshBasicMaterial))) { o.castShadow = true; o.receiveShadow = true; } } }); this.cableG.traverse(o => { if (o.isMesh && !o.userData.sh) { o.userData.sh = 1; o.castShadow = true; o.receiveShadow = true; } }); }
    for (const h of this.badHelpers) h.update();
    this.controls.update(); this.renderer.render(this.scene, this.camera);
  }
  anim(obj, from, to, dur, done, delay = 0) { obj.position.copy(from); this.anims.push({ obj, from: from.clone(), to: to.clone(), t: -delay / dur, dur, done }); }
  addFan(f, owner, spd = 6) { this.fans.push({ b: f.userData.blades, spd, owner }); }
  dropFans(owner) { this.fans = this.fans.filter(f => f.owner !== owner); }

  /* ---------- kasa ---------- */
  buildCase(cs) {
    const g = new THREE.Group(), W = mm(cs.w), H = mm(cs.h), D = mm(cs.d), t = .45, col = colOf(cs.brand);
    const bi = idx('cs', cs.brand);
    // markaya özel ön yüz ve gövde
    const FIX = { NZXT: ['solid', 1], Corsair: ['mesh', 0], 'Lian Li': ['glass', 3], 'Fractal Design': ['wood', 0], 'Cooler Master': ['hex', 0], Phanteks: ['facet', 2], 'be quiet!': ['solid', 0], Hyte: ['glass', 1], 'Lian Li Dynamic': ['glass', 0], Jonsbo: ['solid', 3], Streacom: ['hslat', 3], NCASE: ['hex', 3] };
    const FRONTS = ['mesh', 'vslat', 'hslat', 'glass', 'solid', 'facet', 'hex', 'wave', 'wood'];
    const front_ = FIX[cs.brand] ? FIX[cs.brand][0] : FRONTS[bi % FRONTS.length], tone = FIX[cs.brand] ? FIX[cs.brand][1] : (bi + Math.floor(bi / 9)) % 4;
    const white = tone === 1, BODY = ['#171a21', '#d8dbe0', '#3a3f4a', '#8d929c'][tone], TRIM = ['#3a414e', '#eef0f4', '#666e7d', '#c3c8d1'][tone];
    const light = (Math.floor(bi / 4) + bi) % 4, foot = bi % 3;
    const shell = mat.anod(BODY, .46), edge = mat.alu(TRIM, .28), dark = mat.plastic('#07080b', .6);
    const at = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    // anakart tepsisi ve kablo geçişleri
    at(rbox(t, H, D, shell), -W / 2, 0, 0);
    for (let i = 0; i < 3; i++) { const y = H * .28 - i * H * .22; at(rbox(.16, H * .14, 1.5, dark, .6), -W / 2 + t / 2 + .05, y, -D * .23); at(rbox(.22, H * .11, .5, mat.plastic('#1d2028', .9), .2), -W / 2 + t / 2 + .08, y, -D * .23); }
    for (let y = 0; y < 7; y++) for (const z of [-.05, .3]) at(rbox(.14, .25, 1.1, dark, .1), -W / 2 + t / 2 + .04, -H * .36 + y * H * .115, D * z);
    // köşe direkleri, üst ve alt çerçeve
    for (const x of [-1, 1]) for (const z of [-1, 1]) if (!(x === 1 && z === -1)) at(rbox(.85, H, .85, edge, .3), x * (W / 2 - .2), 0, z * (D / 2 - .2));
    for (const y of [-1, 1]) { at(rbox(W, .75, .9, edge, .3), 0, y * H / 2, D / 2 - .25); at(rbox(W, .75, .9, edge, .3), 0, y * H / 2, -D / 2 + .25); for (const x of [-1, 1]) at(rbox(.9, .75, D, edge, .3), x * (W / 2 - .2), y * H / 2, 0); }
    // taban ve üst: delikli toz filtresi
    at(rbox(W - .6, t, D - .6, shell), 0, -H / 2, 0);
    const meshM = new THREE.MeshStandardMaterial({ color: white ? '#c4c8cf' : '#20242c', metalness: .7, roughness: .4, alphaMap: meshAlpha(30, 34), alphaTest: .5, side: THREE.DoubleSide });
    const top = at(new THREE.Mesh(new THREE.PlaneGeometry(W - 2.4, D - 8), meshM), 0, H / 2 + .25, 1.6); top.rotation.x = -Math.PI / 2; top.userData.noShadow = 1;
    for (const x of [-1, 1]) at(rbox(1.3, .3, D - 1.4, shell, .12), x * (W / 2 - 1), H / 2 + .12, 0);
    // arka panel: G/Ç boşluğu, PCIe kapakları, arka fan, altta güç kaynağı yuvası
    const rearZ = D / 2;
    at(rbox(W - .6, H * .05, t, shell), 0, H * .47, rearZ);
    at(rbox(W * .3, H * .34, t, shell), -W * .34, H * .28, rearZ);
    at(rbox(W - .6, H * .14, t, shell), 0, -H * .14, rearZ);
    for (let i = 0; i < 7; i++) { const y = -H * .02 - i * .0 ; const s = at(rbox(W * .5, .5, t * .6, edge, .1), -W * .14, -H * .02 - i * .95 + H * .05, rearZ + .05); s.userData.y = y; at(screw(.18), W * .14, s.position.y, rearZ + .3); }
    const rf = fan(mm(58), { led: col }); at(rf, W * .12, H * .29, rearZ - .9); this.addFan(rf, g, 4.6);
    // ön: aydınlatmalı fanlar + markaya özel ön panel
    const fr = cs.h > 430 ? 3 : cs.h > 330 ? 2 : 1, R = Math.min(mm(60), (W - 2) / 2.2, (H - 3) / fr / 2.2);
    for (let i = 0; i < fr; i++) { const f = fan(R, { led: light === 3 ? undefined : col, blades: 7 + (bi % 3) * 2 }); f.rotation.y = Math.PI; at(f, 0, (fr - 1) * R * 1.12 - i * R * 2.24, -D / 2 + 1.55); this.addFan(f, g, 4 + i); }
    const fz = -D / 2 - .2, iw = W - 1.4, ih = H - 1.2;
    const sheet = (rx, ry, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), new THREE.MeshStandardMaterial({ color: c, metalness: .7, roughness: .4, alphaMap: meshAlpha(rx, ry), alphaTest: .5, side: THREE.DoubleSide })); m.userData.noShadow = 1; return at(m, 0, 0, fz); };
    const bars = (n, vert, m, thick = .55, deep = .4) => { for (let i = 0; i < n; i++) { const o = -.5 + (i + .5) / n; at(rbox(vert ? iw / n * thick : iw, vert ? ih : ih / n * thick, deep, m, .1), vert ? o * iw : 0, vert ? 0 : o * ih, fz); } };
    if (front_ === 'mesh') sheet(22, 30, white ? '#c4c8cf' : '#262b35');
    else if (front_ === 'hex') sheet(8, 11, white ? '#e2e5ea' : '#4a515f');
    else if (front_ === 'vslat') bars(13, true, edge);
    else if (front_ === 'hslat') bars(24, false, shell);
    else if (front_ === 'wood') { const wt = canvasTex(64, 512, x => { x.fillStyle = tone === 1 ? '#c9a57a' : '#6e4a30'; x.fillRect(0, 0, 64, 512); const r = rnd(7); for (let i = 0; i < 90; i++) { x.fillStyle = r() < .5 ? 'rgba(0,0,0,.18)' : 'rgba(255,220,170,.14)'; x.fillRect(r() * 64, r() * 512, 1 + r() * 2, 60 + r() * 260); } }); bars(10, true, mat.label(wt), .72, .55); }
    else if (front_ === 'glass') { const gf = at(rbox(iw, ih, .2, mat.glass(.1), .08), 0, 0, fz); gf.userData.noShadow = 1; at(rbox(iw, .9, .25, mat.gloss('#050609'), .05), 0, ih / 2 - .45, fz - .02); at(rbox(iw, .9, .25, mat.gloss('#050609'), .05), 0, -ih / 2 + .45, fz - .02); }
    else if (front_ === 'solid') { at(rbox(iw * .78, ih, .45, white ? mat.gloss('#e8eaee') : mat.anod(BODY, .26), .2), 0, 0, fz - .5); for (const x of [-1, 1]) for (let i = 0; i < 22; i++) at(rbox(.14, ih / 40, .9, shell, .05), x * iw * .45, -ih / 2 + (i + .5) * ih / 22, fz - .1); }
    else if (front_ === 'facet') { sheet(22, 30, '#1b1f27'); for (let i = 0; i < 6; i++) { const b2 = at(rbox(iw * .72, .65, .45, i % 2 ? edge : shell, .2), (i % 2 ? .1 : -.1) * iw, -ih / 2 + (i + .7) * ih / 6.4, fz - .28); b2.rotation.z = (i % 2 ? -1 : 1) * .34; } }
    else { for (let i = 0; i < 17; i++) { const o = -.5 + (i + .5) / 17, dp = .35 + .75 * Math.abs(Math.sin(i * .62 + bi)); at(rbox(iw / 17 * .5, ih, dp, i % 2 ? edge : shell, .1), o * iw, 0, fz - dp / 2 + .2); } }
    for (const x of [-1, 1]) at(rbox(.7, H, .6, shell, .25), x * (W / 2 - .35), 0, -D / 2 - .2);
    if (light === 1) at(rbox(.22, H * .82, .22, mat.glow(col, 2), .1), (bi % 2 ? 1 : -1) * (W / 2 - .7), 0, -D / 2 - 1);
    if (light === 2) at(rbox(W * .86, .22, .22, mat.glow(col, 2), .1), 0, -H / 2 + .5, -D / 2 - 1);
    if (light === 0) { at(rbox(.14, .2, D * .9, mat.glow(col, 1.8), .06), W / 2 + .12, -H / 2 - .25, 0); }
    // temperli cam: siyah baskı çerçeve + parmak vidaları
    const glass = at(rbox(.22, H - .5, D - .5, mat.glass(.075), .08), W / 2 + .12, 0, 0); glass.userData.noShadow = 1;
    for (const y of [-1, 1]) at(rbox(.06, .9, D - .6, mat.gloss('#050609'), .02), W / 2 + .26, y * (H / 2 - .75), 0);
    for (const z of [-1, 1]) at(rbox(.06, H - .6, .7, mat.gloss('#050609'), .02), W / 2 + .26, 0, z * (D / 2 - .6));
    for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = screw(.42, mat.chrome('#c7ccd6')); s.rotation.y = Math.PI / 2; at(s, W / 2 + .42, y * (H / 2 - .75), z * (D / 2 - .75)); }
    // güç kaynağı odası kapağı
    if (cs.h >= 400) { at(rbox(W - 1, .22, D * .56, shell, .08), 0, -H / 2 + 10.6, D * .19); const side = at(rbox(.22, 10.4, D * .56, shell, .08), W / 2 - .6, -H / 2 + 5.3, D * .19); side.userData.noShadow = 1; const tx = at(new THREE.Mesh(new THREE.PlaneGeometry(D * .22, 2), mat.label(markTexture(cs.brand, 512, 128, white ? '#d8dbe0' : '#171a21'))), W * .1, -H / 2 + 10.73, D * .1); tx.rotation.set(-Math.PI / 2, 0, Math.PI / 2); }
    // üst G/Ç: güç düğmesi, USB-A, USB-C, ses
    const io = -D / 2 + 2.2;
    at(cyl(.8, .8, .36, mat.chrome(), 36), W * .2, H / 2 + .55, io); const pr = at(new THREE.Mesh(new THREE.TorusGeometry(.86, .07, 8, 40), mat.glow(col, 1.8)), W * .2, H / 2 + .68, io); pr.rotation.x = Math.PI / 2;
    for (let i = 0; i < 2; i++) { at(rbox(1.45, .2, .72, mat.chrome('#9aa1ad'), .08), -W * .02 - i * 1.9, H / 2 + .48, io); at(rbox(1.2, .12, .42, dark, .04), -W * .02 - i * 1.9, H / 2 + .57, io); at(rbox(1.05, .08, .17, mat.plastic('#1f6fe0', .4), .02), -W * .02 - i * 1.9, H / 2 + .63, io + .07); }
    at(rbox(.95, .22, .38, mat.chrome('#9aa1ad'), .11), -W * .25, H / 2 + .48, io); for (let i = 0; i < 2; i++) at(cyl(.24, .24, .24, dark, 20), W * .34 - i * .75, H / 2 + .5, io);
    // ayaklar ve kauçuk tabanlar
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      if (foot === 0) at(rbox(2.6, 1.3, 3.6, edge, .5), x * (W / 2 - 2), -H / 2 - .9, z * (D / 2 - 3.4));
      else if (foot === 1) at(cyl(1.15, 1.35, 1.3, edge, 32), x * (W / 2 - 2), -H / 2 - .9, z * (D / 2 - 3.4));
      else { const leg = at(rbox(1.1, 1.5, 3.2, edge, .4), x * (W / 2 - 1.6), -H / 2 - .95, z * (D / 2 - 3)); leg.rotation.x = z * .34; }
      at(rbox(1.9, .3, 2.6, mat.plastic('#08090c', .95), .12), x * (W / 2 - (foot === 2 ? 1.6 : 2)), -H / 2 - 1.62, z * (D / 2 - (foot === 2 ? 2.6 : 3.4)));
    }
    // ön marka plakası
    const lab = at(new THREE.Mesh(new THREE.PlaneGeometry(mm(58), mm(14.5)), mat.label(markTexture(cs.brand, 512, 128, '#0c0f15'))), 0, -H / 2 + 1.7, -D / 2 - .52); lab.rotation.y = Math.PI;
    g.userData = { W, H, D, trayX: -W / 2 + t / 2 };
    return g;
  }
  /* ---------- anakart (u ekran sağı = -z, v yukarı, h kart yüzeyinden dışa = +x) ---------- */
  dims(ff) { return ff === 'ITX' ? [170, 170] : ff === 'mATX' ? [244, 244] : [305, 244]; }
  buildBoard(b) {
    const [bw, bh] = this.dims(b.ff), g = new THREE.Group(), accent = colOf(b.brand), L = bw / 2, T = bh / 2;
    const at = (m, u, v, h = 0.6) => { m.position.set(h, mm(v), -mm(u)); g.add(m); return m; };
    // bx: u genişliği, v yüksekliği, h kalınlığı (mm)
    const bx = (uw, vh, hh, m, r) => rbox(mm(hh), mm(vh), mm(uw), m, r === undefined ? undefined : mm(r));
    const su = -L + 96, sv = T - 88, bs = idx('board', b.brand) % 9; this.sock = { u: su, v: sv };
    const gv = b.ff === 'ATX' ? -10 : b.ff === 'mATX' ? -35 : -50; this.gpuSlot = { u: -L + 16, v: gv };
    this.ramSlots = []; for (let i = 0; i < b.slots; i++) this.ramSlots.push({ u: su + 62 + i * 9.2, v: sv + 14 });
    const seed = hash(b.brand + b.name), r = rnd(seed);
    const base = ({ ASUS: '#14161c', MSI: '#101218', Gigabyte: '#121822', ASRock: '#16161c', Biostar: '#0f1a14', EVGA: '#111114', Colorful: '#17171f', ECS: '#10231a', NZXT: '#151515' })[b.brand] || '#14171e';
    const pcb = canvasTex(1536, Math.round(1536 * bh / bw), (x, w, h) => {
      const k = w / bw, P = (u, v) => [(u + L) * k, (T - v) * k], q = rnd(seed + 3);
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      x.lineWidth = 1.3; x.strokeStyle = 'rgba(170,190,220,.13)';
      for (let i = 0; i < 190; i++) { let px = q() * w, py = q() * h; const n = 3 + q() * 4, gap = 4; const pts = [[px, py]]; for (let s = 0; s < n; s++) { const d = 25 + q() * 110, m = q() * 3 | 0; px += m === 1 ? 0 : d * (q() < .5 ? -1 : 1); py += m === 0 ? 0 : d * (q() < .5 ? -1 : 1) * (m === 2 ? 1 : 1); pts.push([px, py]); } for (let l = 0; l < 3; l++) { x.beginPath(); pts.forEach(([a, c], j) => x[j ? 'lineTo' : 'moveTo'](a + l * gap, c + l * gap)); x.stroke(); } }
      x.fillStyle = 'rgba(214,180,90,.45)'; for (let i = 0; i < 1500; i++) { x.beginPath(); x.arc(q() * w, q() * h, 1.6, 0, TAU); x.fill(); }
      x.fillStyle = 'rgba(235,240,250,.45)'; x.font = '600 11px monospace'; for (let i = 0; i < 150; i++) x.fillText('RCULQD'[q() * 6 | 0] + (q() * 999 | 0), q() * w, q() * h);
      x.strokeStyle = 'rgba(235,240,250,.3)'; for (let i = 0; i < 90; i++) x.strokeRect(q() * w, q() * h, 8 + q() * 26, 8 + q() * 18);
      x.fillStyle = 'rgba(255,255,255,.9)'; x.font = '800 34px Arial'; const [tx, ty] = P(-L + 92, -T + 16); x.fillText(b.brand.toUpperCase() + '  ' + b.name, tx, ty);
      x.strokeStyle = accent; x.lineWidth = 3; x.beginPath(); x.moveTo(...P(-L + 4, -T + 62)); x.lineTo(...P(-L + 70, -T + 62)); x.lineTo(...P(-L + 108, -T + 6)); x.stroke();
    });
    const sheet = rbox(mm(1.8), mm(bh), mm(bw), mat.plastic(base, .55), .02); g.add(sheet);
    const skin = new THREE.Mesh(new THREE.PlaneGeometry(mm(bw), mm(bh)), new THREE.MeshStandardMaterial({ map: pcb, roughness: .5, metalness: .2 })); skin.rotation.y = Math.PI / 2; skin.position.x = mm(.95); g.add(skin);
    // yüzey montajlı küçük elemanlar (yüzlerce)
    const caps = [], res = [], pads = [];
    const free = (u, v) => !(Math.abs(u - su) < 32 && Math.abs(v - sv) < 32) && !(u > su + 56 && u < su + 96 && Math.abs(v - sv - 14) < 72);
    for (let i = 0; i < 900; i++) { const u = -L + 8 + r() * (bw - 16), v = -T + 8 + r() * (bh - 16); if (!free(u, v)) continue; const rot = r() < .5 ? Math.PI / 2 : 0; (r() < .55 ? caps : res).push([mm(1.5), mm(v), -mm(u), rot, 0, 0]); pads.push([mm(1.05), mm(v), -mm(u), rot, 0, 0]); }
    g.add(many(unit(), mat.plastic('#8b6b45', .4), caps.map(c => [c[0], c[1], c[2], c[3], 0, 0, mm(.9), mm(1.1), mm(1.9)])));
    g.add(many(unit(), mat.plastic('#0b0c0f', .35), res.map(c => [c[0], c[1], c[2], c[3], 0, 0, mm(.8), mm(1.1), mm(2.1)])));
    g.add(many(unit(), mat.chrome('#c9ced8'), pads.map(c => [c[0], c[1], c[2], c[3], 0, 0, mm(.25), mm(1.3), mm(3)])));
    // işlemci soketi
    const amd = /^AM|^FM|sTR/.test(b.socket);
    at(bx(46, 46, 2.4, mat.plastic('#d9cfb4', .55), 1), su, sv, mm(2));
    const holes = canvasTex(256, 256, (x) => { x.fillStyle = amd ? '#d6ccb2' : '#2a2620'; x.fillRect(0, 0, 256, 256); x.fillStyle = amd ? '#3a342a' : '#d9b354'; for (let i = 0; i < 38; i++) for (let j = 0; j < 38; j++) { if (i > 14 && i < 23 && j > 14 && j < 23) continue; x.beginPath(); x.arc(9 + i * 6.45, 9 + j * 6.45, amd ? 1.7 : 2.1, 0, TAU); x.fill(); } });
    const pins = at(new THREE.Mesh(new THREE.PlaneGeometry(mm(38), mm(38)), mat.label(holes)), su, sv, mm(3.25)); pins.rotation.y = Math.PI / 2;
    const steel = mat.alu('#aeb6c4', .3);
    for (const s of [-1, 1]) { at(bx(5, 58, 2.4, steel, .8), su + s * 27.5, sv, mm(3)); at(bx(50, 4.6, 2.4, steel, .8), su, sv + s * 27.5, mm(3)); }
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const s = screw(mm(2.6)); s.rotation.y = Math.PI / 2; at(s, su + a * 27, sv + c * 27, mm(4.6)); }
    const lever = at(cyl(mm(.9), mm(.9), mm(62), mat.chrome(), 12, 'y'), su + 32.5, sv, mm(3.6)); lever.userData.noShadow = 1; at(bx(7, 2.2, 2, mat.chrome(), .8), su + 35, sv - 31, mm(3.6));
    // VRM: bobinler, katı kondansatörler, kanatçıklı soğutucu bloklar
    const choke = canvasTex(64, 64, (x) => { x.fillStyle = '#33373f'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#c9ced8'; x.font = '700 22px Arial'; x.textAlign = 'center'; x.fillText('R15', 32, 40); });
    const chokeAt = (u, v) => { at(bx(7.4, 7.4, 6, mat.anod('#3b4049', .55), .8), u, v, mm(3.9)); const t = at(new THREE.Mesh(new THREE.PlaneGeometry(mm(6), mm(6)), mat.label(choke)), u, v, mm(6.95)); t.rotation.y = Math.PI / 2; };
    for (let i = 0; i < 9; i++) chokeAt(su - 40, sv - 34 + i * 8.6);
    for (let i = 0; i < 6; i++) chokeAt(su - 24 + i * 9, sv + 36);
    const capAt = (u, v, rr, hh) => { at(cyl(mm(rr), mm(rr), mm(hh), mat.chrome('#b9c0cc'), 20, 'x'), u, v, mm(1 + hh / 2)); at(cyl(mm(rr * 1.02), mm(rr * 1.02), mm(hh * .28), mat.plastic(accent, .4), 20, 'x'), u, v, mm(1 + hh * .14)); for (const a of [0, Math.PI / 2]) { const k = rbox(mm(.15), mm(rr * 1.5), mm(.35), mat.plastic('#555b66', .7), 0); k.rotation.x = a; at(k, u, v, mm(1.1 + hh)); } };
    for (let i = 0; i < 9; i++) capAt(su - 32, sv - 34 + i * 8.6, 2.8, 8);
    for (let i = 0; i < 6; i++) capAt(su - 22 + i * 9, sv + 30, 2.8, 8);
    const sink = (u, v, uw, vh, hh) => {
      const base_ = mat.anod(['#22262f', '#1a1c22', '#2b3140', '#3a2a22', '#17281f', '#1d1d20', '#33203a', '#20302f', '#2c2940'][bs]);
      at(bx(uw, vh, hh * .42, base_, 1), u, v, mm(1 + hh * .21));
      const vert = vh > uw, long = vert ? vh : uw, short = vert ? uw : vh, n = Math.max(4, Math.floor(short / 3.4)), top = mat.alu(['#4a5263', '#6b2a30', '#8b96ab', '#b06a35', '#2f6b4c', '#9aa0aa', '#8a3f74', '#3f7d78', '#6f63b8'][bs], .32);
      // w: enine konum, l: boyuna konum
      const bar = (w, l, sw, sl, z, th, m, rot) => { const o = at(bx(vert ? sw : sl, vert ? sl : sw, th, m, .35), u + (vert ? w : l), v + (vert ? l : w), mm(1 + z)); if (rot) o.rotation.x = rot; return o; };
      const zt = hh * .72, th = hh * .62, off = i => -short / 2 + 1.6 + i * (short - 3.2) / (n - 1);
      if (bs === 0) for (let i = 0; i < n; i++) bar(off(i), 0, 1.5, long, zt, th, top);
      else if (bs === 1) { const k = Math.floor(long / 6); for (let i = 0; i < k; i++) bar(0, -long / 2 + 3 + i * (long - 6) / (k - 1), short, 2.4, zt, th, top); }
      else if (bs === 2) { bar(0, 0, short, long, hh * .6, hh * .36, mat.anod('#141519', .3)); for (let i = 0; i < 5; i++) bar(0, -long * .36 + i * long * .18, short * 1.02, 2.2, hh * .8, 1.4, top, .55); }
      else if (bs === 3) for (let i = 0; i < 3; i++) bar(-short * .12 * i, 0, short * (1 - i * .26), long * (1 - i * .18), hh * (.52 + i * .2), hh * .2, i === 2 ? top : mat.anod('#2c303a', .3));
      else if (bs === 4) { for (let i = 0; i < n; i++) for (let j = 0; j < Math.floor(long / 6); j++) bar(off(i), -long / 2 + 3 + j * 6, 2.2, 2.6, zt, th, top); }
      else if (bs === 5) { bar(0, 0, short, long, hh * .55, hh * .26, mat.alu('#aeb5c2', .24)); for (let i = 0; i < 3; i++) bar((i - 1) * short * .28, 0, 1.2, long * (.9 - i * .14), hh * .72, 1.2, i === 1 ? mat.glow(accent, 1.5) : top); }
      else if (bs === 6) for (let i = 0; i < n; i++) { const c = at(cyl(mm(1.5), mm(1.5), mm(long), top, 14, vert ? 'y' : 'z'), u + (vert ? off(i) : 0), v + (vert ? 0 : off(i)), mm(1 + hh * .62)); c.userData.noShadow = 1; }
      else if (bs === 7) { bar(0, 0, short * .86, long * .92, hh * .66, hh * .5, mat.anod('#1a1f26', .24)); bar(short * .22, 0, 1, long * .8, hh * .93, .8, mat.glow(accent, 1.7)); for (let i = 0; i < 4; i++) bar(-short * .16, -long * .3 + i * long * .2, short * .5, 1.2, hh * .94, .8, top); }
      else for (let i = 0; i < n; i += 2) bar(off(i), 0, 2.6, long * (i % 4 ? .7 : 1), zt, th, top);
    };
    sink(-L + 40, sv - 4, 22, Math.min(112, bh * .48), 26);
    sink(su + 8, T - 12, Math.min(104, bw * .42), 18, 24);
    // arka G/Ç kapağı ve portlar
    at(bx(22, Math.min(150, bh * .62), 30, mat.anod('#1b1f27', .36), 4), -L + 15, T - 62, mm(16));
    const io = at(new THREE.Mesh(new THREE.PlaneGeometry(mm(70), mm(17)), mat.label(markTexture(b.brand, 512, 128, '#1b1f27'))), -L + 15, T - 62, mm(31.3)); io.rotation.set(0, Math.PI / 2, 0); io.rotateZ(Math.PI / 2);
    at(bx(1.6, Math.min(130, bh * .55), 1.4, mat.glow(accent, 1.5), .4), -L + 25, T - 62, mm(31.4));
    for (let i = 0; i < 5; i++) { const v = T - 14 - i * 17; at(bx(14, 13, 15, mat.chrome('#b7bec9'), .6), -L + 1, v, mm(8.5)); for (const d of [-3.4, 3.4]) at(bx(1, 4.6, 10, mat.plastic(i < 2 ? '#1f6fe0' : i === 2 ? '#c73a3a' : '#0a0a0c', .4), .1), -L - 6.2, v + d * .9, mm(8.5)); }
    ['#6ec04a', '#e58ab0', '#4a9be5'].forEach((c, i) => { const ring = at(cyl(mm(4), mm(4), mm(13), mat.plastic(c, .35), 24, 'z'), -L + 1, sv - 62 - i * 10, mm(7)); ring.rotation.set(0, 0, Math.PI / 2); ring.rotation.set(Math.PI / 2, 0, 0); });
    // bellek yuvaları: kanal, temas pinleri, mandallar
    this.ramSlots.forEach((sl, i) => {
      const len = Math.min(142, bh * .57), m = mat.plastic(i % 2 ? '#111319' : (seed % 3 === 0 ? '#3a3f4a' : '#1c1f27'), .5);
      for (const s of [-1, 1]) at(bx(1.9, len, 6, m, .4), sl.u + s * 2.6, sl.v, mm(4));
      at(bx(3.4, len - 4, 1.2, mat.plastic('#050608', .6), 0), sl.u, sl.v, mm(1.6));
      const pin = []; for (let k = 0; k < 66; k++) pin.push([mm(2.5), mm(sl.v - len / 2 + 5 + k * (len - 10) / 65), -mm(sl.u), 0, 0, 0, mm(.8), mm(.55), mm(3)]); g.add(many(unit(), mat.gold(), pin));
      for (const s of [-1, 1]) { const c = at(bx(6.6, 7, 14, mat.plastic('#e8e9ec', .4), 1), sl.u, sl.v + s * (len / 2 + 3), mm(8)); c.rotation.z = s * .12; }
    });
    // PCIe yuvaları
    const slot = (u, v, len, armored) => { at(bx(len, 7.6, 9, mat.plastic('#14171e', .5), .8), u + len / 2, v, mm(5.5)); if (armored) { at(bx(len + 2, 1, 10, mat.alu('#c6ccd8', .3), .25), u + len / 2, v + 4.3, mm(5.8)); at(bx(len + 2, 1, 10, mat.alu('#c6ccd8', .3), .25), u + len / 2, v - 4.3, mm(5.8)); for (let k = 0; k < 6; k++) at(bx(2.4, 9.6, .8, mat.alu('#c6ccd8', .3), .2), u + 6 + k * (len - 12) / 5, v, mm(10.4)); } at(bx(len - 6, 1.6, .5, mat.plastic('#020203', .8), 0), u + len / 2, v, mm(10.1)); at(bx(7, 9, 9, mat.plastic('#d9dbe0', .4), 1), u + len + 5, v, mm(6)); };
    slot(-L + 16, gv, 90, true); if (b.ff === 'ATX') { slot(-L + 16, gv - 45, 56, false); slot(-L + 16, gv - 88, Math.min(92, bw * .3), false); }
    // yonga seti soğutucusu ve M.2 kalkanı
    const cu = Math.min(L - 36, -L + 190), cv = -T + 56;
    at(bx(50, 50, 9, mat.anod('#20242d'), 3), cu, cv, mm(5.5));
    if (bs % 3 === 0) for (let i = 0; i < 9; i++) { const s = at(bx(2.2, 40 - Math.abs(i - 4) * 4, 2.4, mat.alu('#525b6d'), .5), cu - 18 + i * 4.5, cv, mm(11)); s.rotation.x = -.5; }
    else if (bs % 3 === 1) { for (let i = 0; i < 4; i++) at(bx(40 - i * 6, 4, 2.4, mat.alu('#525b6d'), .8), cu, cv - 6 + i * 8, mm(11)); }
    else { const d1 = at(cyl(mm(17), mm(17), mm(2.4), mat.alu('#525b6d'), 6, 'x'), cu, cv + 4, mm(11)); d1.userData.noShadow = 1; at(cyl(mm(7), mm(7), mm(3), mat.glow(accent, 1.4), 6, 'x'), cu, cv + 4, mm(11.4)); }
    const cl = at(new THREE.Mesh(new THREE.PlaneGeometry(mm(40), mm(11)), mat.label(markTexture(b.brand, 384, 96, '#1d232e'))), cu, cv - 17, mm(12.4)); cl.rotation.y = Math.PI / 2;
    const mu = su + 8, mv = sv - 62;
    at(bx(Math.min(86, bw * .5), 25, 1.2, mat.plastic('#0c0e13', .5), .2), mu, mv, mm(1.6));
    for (const s of [-1, 1]) { const sc = screw(mm(2.4)); sc.rotation.y = Math.PI / 2; at(sc, mu + s * Math.min(47, bw * .27), mv, mm(3)); }
    // güç ve veri soketleri, pinler
    const conn = (u, v, uw, vh, cols, rows, m) => { at(bx(uw, vh, 11, m, .7), u, v, mm(6.5)); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) at(bx(uw / cols * .6, vh / rows * .6, .5, mat.plastic('#020203', .9), 0), u - uw / 2 + (i + .5) * uw / cols, v - vh / 2 + (j + .5) * vh / rows, mm(12.1)); };
    conn(L - 8, T - 100, 10, 52, 2, 12, mat.plastic('#0d0e12', .45));
    conn(su - 22, T - 4, 19, 8, 4, 2, mat.plastic('#0d0e12', .45));
    for (let i = 0; i < 3; i++) conn(L - 8, -T + 36 + i * 13, 11, 10, 1, 1, mat.plastic('#14161c', .45));
    for (let h = 0; h < 5; h++) { const u = -L + 40 + h * 30; if (u > L - 20) break; at(bx(22, 6, 2.4, mat.plastic('#101116', .5), .4), u, -T + 5, mm(2.2)); const pin = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) pin.push([mm(6), mm(-T + 3.6 + j * 2.8), -mm(u - 9 + i * 2.25), 0, 0, 0, mm(6), mm(.6), mm(.6)]); g.add(many(unit(), mat.gold(), pin)); }
    // pil, ses bölümü, altın hat, vidalar
    at(cyl(mm(10), mm(10), mm(3.4), mat.chrome('#cfd3da'), 40, 'x'), Math.min(L - 70, -L + 138), -T + 46, mm(3));
    at(bx(17, 17, 3, mat.anod('#8a6a2c', .35), 1.5), -L + 26, -T + 30, mm(2.6));
    for (let i = 0; i < 6; i++) capAt(-L + 12 + (i % 2) * 8, -T + 14 + (i >> 1) * 10, 2.5, 7);
    const audio = []; for (let i = 0; i < 40; i++) audio.push([mm(1.2), mm(-T + 8 + i * 1.5), -mm(-L + 40 + i * .7), 0, 0, 0, mm(.5), mm(1.6), mm(.8)]); g.add(many(unit(), mat.glow(accent, 1.6), audio));
    for (const [u, v] of [[-L + 6, T - 5], [L - 5, T - 5], [-L + 5, -T + 5], [L - 5, -T + 5], [su + 100, -T + 6], [-L + 6, -8]]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(mm(3.8), mm(.6), 8, 28), mat.chrome('#d4d8df')); ring.rotation.y = Math.PI / 2; at(ring, u, v, mm(1.2)); const s = screw(mm(2.6)); s.rotation.y = Math.PI / 2; at(s, u, v, mm(2)); }
    g.userData = { bw, bh };
    return g;
  }
  buildCPU(c) {
    const intel = c.brand === 'Intel', g = new THREE.Group(), am5 = c.socket === 'AM5';
    const w = c.socket.startsWith('AM') ? 40 : 37.5, h = intel && (c.socket === 'LGA1700' || c.socket === 'LGA1851') ? 45 : w;
    g.add(rbox(mm(1.6), mm(h + 2), mm(w + 2), mat.plastic(intel ? '#1d5c40' : '#2f5a38', .42), mm(.5)));
    const smd = []; for (let i = 0; i < 70; i++) { const s = i % 4, o = -.42 + (i >> 2) / 17 * .84; smd.push([mm(1.2), s < 2 ? mm(o * h) : mm((s - 2.5) * (h - .5)), s < 2 ? mm((s - .5) * (w - .5)) : mm(o * w), 0, 0, 0, mm(.8), mm(1), mm(1)]); }
    g.add(many(unit(), mat.plastic('#a98a58', .35), smd));
    const sh = rrShape(mm(w - 5), mm(h - 5), mm(3));
    if (am5) { sh.holes.length = 0; for (const [a, b] of [[-1, -.42], [-1, .42], [1, -.42], [1, .42], [-.42, -1], [.42, -1], [-.42, 1], [.42, 1]]) { const p = new THREE.Path(); p.absarc(a * mm(w - 9.5) / 2 * (Math.abs(a) === 1 ? 1 : 1), b * mm(h - 9.5) / 2, mm(2.3), 0, TAU, true); sh.holes.push(p); } }
    const ihsG = new THREE.ExtrudeGeometry(sh, { depth: mm(2.2), bevelEnabled: true, bevelThickness: mm(.55), bevelSize: mm(.55), bevelSegments: 4, curveSegments: 20 });
    const ihs = new THREE.Mesh(ihsG, mat.alu('#cfd4dd', .26)); ihs.rotation.y = Math.PI / 2; ihs.position.x = mm(1.1); g.add(ihs);
    const txt = canvasTex(512, 512, (x) => { x.clearRect(0, 0, 512, 512); x.fillStyle = 'rgba(38,43,52,.88)'; x.textAlign = 'center'; x.font = '800 74px Arial'; x.fillText(c.brand.toUpperCase(), 256, 150); x.font = '700 54px Arial'; x.fillText(c.name.slice(0, 20), 256, 250); x.font = '500 38px monospace'; x.fillText(c.socket + '  ' + c.cores + 'C  ' + c.tdp + 'W', 256, 320); x.fillText('GKM' + (hash(c.name) % 900000 + 100000), 256, 372); });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(mm(w - 11), mm(h - 11)), new THREE.MeshStandardMaterial({ map: txt, transparent: true, roughness: .45, metalness: .3 })); l.rotation.y = Math.PI / 2; l.position.x = mm(4); l.userData.noShadow = 1; g.add(l);
    const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(mm(3.4), 0); tri.lineTo(0, mm(3.4)); const tm = new THREE.Mesh(new THREE.ShapeGeometry(tri), mat.gold()); tm.rotation.y = Math.PI / 2; tm.position.set(mm(.9), -mm(h / 2), mm(w / 2)); g.add(tm);
    return g;
  }
  buildRAM(r) {
    const g = new THREE.Group(), col = colOf(r.brand), seed = hash(r.brand), ri = idx('ram', r.brand), ddr5 = r.type === 'DDR5', rgb = ddr5 || r.mhz >= 3200;
    const bare = false;
    g.add(rbox(mm(31), mm(133), mm(1.3), mat.plastic(bare ? '#14512f' : '#0f1319', .45), mm(.3)));
    const pin = []; for (let i = 0; i < 70; i++) { const y = -62 + i * 1.78; if (Math.abs(y - 6) < 2) continue; for (const s of [-1, 1]) pin.push([-mm(13.6), mm(y), s * mm(.72), 0, 0, 0, mm(3.6), mm(1.1), mm(.14)]); }
    g.add(many(unit(), mat.gold(), pin));
    const shell = mat.anod(['#1b1e25', '#2b303a', '#c9ced8', '#3a1517', '#101d33', '#e4e6ea', '#2b2140'][(ri + Math.floor(ri / 8)) % 7], .34);
    if (bare) {
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const c = rbox(mm(11), mm(9.5), mm(1.1), mat.plastic('#0a0b0e', .3), mm(.3)); c.position.set(mm(1), mm(-54 + i * 15.5), s * mm(1.2)); g.add(c); }
      for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(mm(58), mm(13)), mat.label(canvasTex(512, 116, (x) => { x.fillStyle = '#e9ebef'; x.fillRect(0, 0, 512, 116); x.fillStyle = col; x.fillRect(0, 0, 22, 116); x.fillStyle = '#12151c'; x.font = '900 54px Arial'; x.fillText(r.brand.toUpperCase(), 40, 56, 450); x.font = '600 32px Arial'; x.fillText(r.type + '  ' + r.gb + 'GB  ' + r.mhz + ' MHz', 40, 100, 450); })));
        st.position.set(mm(1), mm(-8), s * mm(1.95)); st.rotation.set(0, s > 0 ? 0 : Math.PI, -Math.PI / 2 * s); g.add(st); }
    } else {
      const TOPS = [[[10, 63], [14, 56], [14, 24], [11, 18], [11, -18], [14, -24], [14, -56], [10, -63]], [[13, 63], [13, -63]], [[9, 63], [16, 40], [16, -40], [9, -63]], [[14, 63], [14, 36], [9, 26], [9, -26], [14, -36], [14, -63]], [[10, 63], [15, 54], [10, 45], [15, 36], [10, 27], [15, 18], [10, 9], [15, 0], [10, -9], [15, -18], [10, -27], [15, -36], [10, -45], [15, -54], [10, -63]], [[9, 63], [12, 30], [17, 0], [12, -30], [9, -63]], [[15, 63], [10, -50], [10, -63]], [[15, 63], [15, 46], [11, 42], [11, 8], [15, 4], [15, -4], [11, -8], [11, -42], [15, -46], [15, -63]]];
      const sh = new THREE.Shape(), P = [[-9, -63], [-9, 63], ...TOPS[ri % 8]];
      P.forEach(([x, y], i) => sh[i ? 'lineTo' : 'moveTo'](mm(x), mm(y)));
      const eg = new THREE.ExtrudeGeometry(sh, { depth: mm(2), bevelEnabled: true, bevelThickness: mm(.45), bevelSize: mm(.45), bevelSegments: 3 });
      for (const s of [1, -1]) { const m = new THREE.Mesh(eg, shell); m.position.z = s > 0 ? mm(1.1) : mm(-3.1); g.add(m); }
      for (const s of [-1, 1]) {
        const deco = (Math.floor(ri / 8) + ri) % 4, am = mat.alu('#8d96a8', .3), add3 = (m, x, y, rz) => { m.position.set(mm(x), mm(y), s * mm(3.5)); m.rotation.z = rz || 0; g.add(m); };
        if (deco === 0) for (let i = 0; i < 7; i++) add3(rbox(mm(17), mm(1.3), mm(.5), am, mm(.2)), 0, 26 + i * 4.4, -.55 * s);
        else if (deco === 1) for (let i = 0; i < 4; i++) for (const q of [-1, 1]) add3(rbox(mm(9), mm(1.6), mm(.5), am, mm(.2)), q * 3.6, 24 + i * 8 + Math.abs(q), q * .75);
        else if (deco === 2) for (let i = 0; i < 5; i++) for (let q = -1; q <= 1; q++) add3(cyl(mm(2), mm(2), mm(.6), am, 6, 'z'), q * 5.6, 26 + i * 6.4 + (q ? 0 : 3.2), 0);
        else for (let q = -1; q <= 1; q++) add3(rbox(mm(1.6), mm(34), mm(.5), q ? am : mat.glow(col, 1.4), mm(.3)), q * 4.6, 40, 0);
        const lb = new THREE.Mesh(new THREE.PlaneGeometry(mm(50), mm(12)), mat.label(canvasTex(512, 128, (x) => { x.fillStyle = '#0c0f15'; x.fillRect(0, 0, 512, 128); x.fillStyle = col; x.fillRect(0, 0, 14, 128); x.fillStyle = '#fff'; x.font = '800 54px Arial'; x.fillText(r.brand.toUpperCase(), 34, 58, 460); x.font = '500 34px Arial'; x.fillStyle = '#b9c4d8'; x.fillText(r.type + '  ' + r.gb + 'GB  ' + r.mhz + ' MHz', 34, 106); })));
        lb.position.set(mm(1), mm(-22), s * mm(3.62)); lb.rotation.set(0, s > 0 ? 0 : Math.PI, -Math.PI / 2 * s); g.add(lb);
      }
    }
    if (rgb && !bare) { const d = rbox(mm(5), mm(116), mm(6), mat.glow(col, 1.25), mm(2)); d.position.x = mm(16); g.add(d); for (const s of [-1, 1]) { const e = rbox(mm(6.5), mm(5), mm(6.6), shell, mm(1.2)); e.position.set(mm(15.4), mm(s * 60), 0); g.add(e); } }
    return g;
  }
  /* soğutucu: eksen +x (anakarttan dışa) */
  buildCooler(k) {
    const g = new THREE.Group(), col = colOf(k.brand), noct = k.brand === 'Noctua', quiet = k.brand === 'be quiet!';
    const ci = idx('cooler', k.brand), ct = ci % 7, cf = Math.floor(ci / 7);
    const fo = noct ? { bladeColor: '#5a3426', frameColor: '#c7b08a', hubColor: '#5a3426', pad: '#5a3426', blades: 7 } : quiet ? { bladeColor: '#0c0d10', blades: 7, pad: '#3a3f4a' } : { led: cf % 3 === 2 ? undefined : col, blades: [9, 7, 11][ci % 3], sweep: [.55, .8, .34, -.6][ci % 4], ring: ci % 5 === 4, bladeColor: ['#1b1f27', '#d9dde4', '#1b1f27', '#3a2024', '#16313a'][ci % 5], frameColor: ci % 5 === 1 ? '#e6e8ec' : '#101216' };
    const hubTex = markTexture(k.brand, 256, 256, '#0d1016');
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const nickel = mat.alu('#d3d8e0', .24);
    if (k.type === 'stock') {
      const prism = /Prism/.test(k.name), copper = k.brand === 'Intel', h = mm(k.height || 55), R = mm(46);
      add(cyl(mm(18), mm(18), h - mm(16), copper ? mat.copper() : mat.alu('#b9c0cc'), 32, 'x'), (h - mm(16)) / 2, 0, 0);
      const fins = []; for (let i = 0; i < 54; i++) { const a = i / 54 * TAU; fins.push([(h - mm(16)) / 2, Math.cos(a) * mm(31), Math.sin(a) * mm(31), a + .22, 0, 0, h - mm(17), mm(27), mm(1)]); }
      g.add(many(unit(), mat.alu('#aab2c0', .35), fins));
      const f = fan(R * .86, { frame: false, blades: 7, led: prism ? '#ff3b6b' : undefined, ring: prism, glass: prism, hubTex }); f.rotation.y = Math.PI / 2; add(f, h - mm(8), 0, 0); this.addFan(f, g, 5);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R * .93, mm(3.4), 12, 64), mat.plastic('#101217', .4)); ring.rotation.y = Math.PI / 2; add(ring, h - mm(7), 0, 0);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const arm = add(rbox(mm(5), mm(8), mm(34), mat.plastic('#101217', .4), mm(2)), mm(6), a * mm(27), b * mm(27)); arm.rotation.x = a * b * .78; add(cyl(mm(4), mm(4), mm(14), mat.plastic('#d9dade', .4), 16, 'x'), mm(8), a * mm(38), b * mm(38)); }
      return g;
    }
    if (k.type === 'aio') {
      add(rbox(mm(6), mm(52), mm(52), mat.copper(), mm(2)), mm(3), 0, 0);
      const sides = [64, 4, 6, 8, 64, 5][ci % 6], rotA = sides === 4 ? Math.PI / 4 : 0, finish = [mat.anod('#15181f', .35), mat.alu('#c8ced9', .24), mat.gloss('#0b0d12'), mat.anod('#4a2d12', .34)][(ci + cf) % 4];
      const prism = (rad1, len, m, x) => { const o = add(cyl(mm(rad1), mm(rad1 * 1.04), mm(len), m, sides, 'x'), mm(x), 0, 0); o.rotateY(rotA); return o; };
      prism(34, 30, finish, 21);
      if (sides === 64) for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, s2 = add(rbox(mm(22), mm(2.2), mm(2.2), mat.anod('#2a2f3a'), mm(.8)), mm(21), Math.cos(a) * mm(35.4), Math.sin(a) * mm(35.4)); s2.rotation.x = a; }
      prism(35.4, 7, mat.alu('#8f98a8', .25), 39);
      const cap = add(new THREE.Mesh(new THREE.CircleGeometry(mm(29), sides), mat.label(markTexture(k.brand, 512, 512, ['#07090e', '#10131b', '#1a0d10', '#081417'][ci % 4]))), mm(42.8), 0, 0); cap.rotation.y = Math.PI / 2;
      for (let i = 0; i < 1 + ci % 3; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(mm(31 - i * 2.6) * (sides === 4 ? .94 : 1), mm(.9 - i * .2), 10, sides), mat.glow(col, 2.2 - i * .6)); ring.rotation.y = Math.PI / 2; add(ring, mm(43.1), 0, 0); }
      add(new THREE.Mesh(new THREE.CircleGeometry(mm(32.6), sides), mat.glass(.12, '#ffffff')), mm(43.8), 0, 0).rotation.y = Math.PI / 2;
      for (const s of [-1, 1]) { add(cyl(mm(6.5), mm(6.5), mm(16), mat.chrome(), 24, 'z'), mm(22), s * mm(14), mm(40)); add(cyl(mm(8.4), mm(8.4), mm(5), mat.anod('#3a404c'), 8, 'z'), mm(22), s * mm(14), mm(37)); }
      for (const a of [-1, 1]) for (const b of [-1, 1]) { add(rbox(mm(3), mm(8), mm(30), mat.anod('#20242c'), mm(1)), mm(8), a * mm(30), b * mm(20)).rotation.x = a * b * .75; const s = screw(mm(4.5)); s.rotation.y = Math.PI / 2; add(s, mm(12), a * mm(40), b * mm(30)); }
      return g;
    }
    const hh = mm(k.height), low = k.height < 70, dual = /çift/.test(k.name);
    const black = quiet || cf % 3 === 1;
    const finM = black ? mat.anod('#1c1f26', .36) : mat.alu(['#c3cad6', '#c3cad6', '#dfe3ea', '#a9b4c6', '#d3bfa6'][ci % 5], .3);
    add(rbox(mm(9), mm(46), mm(46), mat.copper(), mm(1.6)), mm(4.5), 0, 0);
    add(rbox(mm(10), mm(58), mm(42), nickel, mm(2.5)), mm(13), 0, 0);
    for (const s of [-1, 1]) { add(rbox(mm(3), mm(9), mm(86), mat.anod('#2b303a'), mm(1.2)), mm(19), s * mm(36), 0); for (const z of [-1, 1]) { const sc = screw(mm(4)); sc.rotation.y = Math.PI / 2; add(sc, mm(22), s * mm(36), z * mm(38)); } }
    const pipe = pts => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .25), 56, mm(3), 14), black ? mat.anod('#2a2e37', .25) : nickel));
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    if (low) {
      const x0 = mm(22), x1 = hh - mm(13), n = Math.max(6, Math.floor((x1 - x0) / mm(1.9))), fins = [];
      for (let i = 0; i < n; i++) fins.push([x0 + (x1 - x0) * i / (n - 1), 0, 0, 0, 0, 0, mm(.55), mm(94), mm(94)]);
      g.add(many(unit(), finM, fins));
      for (let i = -2; i <= 2; i++) pipe([V(mm(13), mm(-26), i * mm(8)), V(mm(13), mm(30), i * mm(10)), V((x0 + x1) / 2, mm(40), i * mm(15)), V(x1, mm(30), i * mm(16)), V(x1, mm(-42), i * mm(16))]);
      const f = fan(mm(44), Object.assign({ hubTex, depth: .3 }, fo)); f.rotation.y = Math.PI / 2; add(f, hh - mm(4), 0, 0); this.addFan(f, g, 5);
      return g;
    }
    const x0 = mm(32), x1 = hh - mm(3), zw = dual ? mm(44) : mm(56), stacks = dual ? [-mm(38), mm(38)] : [mm(8)];
    const n = Math.floor((x1 - x0) / mm(2.1));
    stacks.forEach((zc, si) => {
      const fs = rrShape(zw, mm(122), mm(6)); const notch = [];
      for (let i = 0; i < n; i++) notch.push([x0 + (x1 - x0) * i / (n - 1), 0, zc, 0, Math.PI / 2, 0]);
      const eg = new THREE.ExtrudeGeometry(fs, { depth: mm(.55), bevelEnabled: false, curveSegments: 8 }); eg.translate(0, 0, -mm(.27));
      g.add(many(eg, finM, notch));
      const tm = mat.anod(black ? '#14161b' : ['#565f70', '#2a2e37', '#7d8595', '#3b2a22', '#22343a'][ci % 5], .3);
      if (ct === 0) add(rbox(mm(3), mm(124), zw + mm(2), tm, mm(1.2)), x1 + mm(2), 0, zc);
      else if (ct === 1) { for (const sy of [-1, 1]) add(rbox(mm(3), mm(52), zw + mm(2), tm, mm(1.2)), x1 + mm(2), sy * mm(36), zc); add(rbox(mm(1), mm(14), zw * .4, mat.glow(col, 1.6), mm(.4)), x1 + mm(1.4), 0, zc); }
      else if (ct === 2) { const hx = add(cyl(mm(62), mm(62), mm(3), tm, 6, 'x'), x1 + mm(2), 0, zc); hx.scale.set(1, 1, 1); hx.rotation.set(0, 0, -Math.PI / 2); hx.scale.z = (zw + mm(2)) / mm(108); }
      else if (ct === 3) { add(rbox(mm(3), mm(124), zw * .5, tm, mm(1.2)), x1 + mm(2), 0, zc); for (const sz of [-1, 1]) add(rbox(mm(4), mm(124), mm(2), mat.glow(col, 1.5), mm(.8)), x1 + mm(2), 0, zc + sz * zw * .42); }
      else if (ct === 4) for (let q = -2; q <= 2; q++) add(rbox(mm(3), mm(17), zw + mm(2), q % 2 ? mat.alu('#aeb5c2', .25) : tm, mm(1)), x1 + mm(2), q * mm(24), zc);
      else if (ct === 5) { add(rbox(mm(3), mm(124), zw + mm(2), tm, mm(8)), x1 + mm(2), 0, zc); add(cyl(mm(17), mm(17), mm(1.4), mat.alu('#c9ced8', .2), 40, 'x'), x1 + mm(3.6), mm(44), zc); }
      else { add(rbox(mm(3), mm(124), zw + mm(2), tm, mm(1.2)), x1 + mm(2), 0, zc); for (let q = -3; q <= 3; q++) { const sl = add(rbox(mm(1.6), mm(3), zw * .8, mat.alu('#9aa2b2'), mm(.6)), x1 + mm(3.8), q * mm(15), zc); sl.rotation.x = .5; } }
      const cl = add(new THREE.Mesh(new THREE.PlaneGeometry(mm(96), mm(24)), mat.label(markTexture(k.brand, 512, 128, black ? '#14161b' : '#2a303b'))), x1 + mm(ct === 0 || ct === 5 ? 3.8 : 4.6), 0, zc); cl.rotation.y = Math.PI / 2; cl.rotateZ(Math.PI / 2);
      for (let i = 0; i < 6; i++) { const y = mm(-45 + i * 18), dz = (i % 2 ? 1 : -1) * zw * .2; add(cyl(mm(3.4), mm(3.4), mm(1.2), nickel, 24, 'x'), x1 + mm(3.8), y, zc + dz); add(cyl(mm(1.8), mm(1.8), mm(.6), black ? mat.anod('#0b0c0f') : mat.copper(), 20, 'x'), x1 + mm(4.6), y, zc + dz); }
    });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
      const zc = dual ? (s < 0 ? stacks[0] : stacks[1]) : stacks[0] + s * zw * .2, y = mm(-36 + i * 18) + (s > 0 ? mm(18) : 0);
      pipe([V(mm(13), mm(-24 + i * 9), s * mm(-6)), V(mm(14), y * .7, s * mm(14)), V(mm(22), y, zc * .85), V(mm(36), y, zc), V(x1 + mm(4), y, zc)]);
    }
    const fz = dual ? [0, stacks[0] - zw / 2 - mm(13.5)] : [stacks[0] - zw / 2 - mm(13.5)];
    const R = Math.min(mm(58), (x1 - x0) / 2.1);
    fz.forEach(z => { const f = fan(R, Object.assign({ hubTex }, fo)); f.rotation.y = Math.PI; add(f, (x0 + x1) / 2, 0, z); this.addFan(f, g, 5); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V((x0 + x1) / 2 + s * R * .8, R * 1.09, z - mm(10)), V((x0 + x1) / 2 + s * R * .8, mm(64), z), V((x0 + x1) / 2 + s * R * .7, mm(62), z + mm(30))]), 20, mm(.7), 8), mat.chrome()); g.add(w); } });
    return g;
  }
  buildGPU(gp) {
    const g = new THREE.Group(), L = mm(gp.len), tdp = gp.tdp, hgt = mm(112), seed = hash(gp.brand + (gp.chip || ''));
    const slots = tdp < 80 ? 1.7 : tdp < 160 ? 2.1 : tdp < 300 ? 2.6 : 3.3, th = mm(slots * 20), fans = tdp < 75 || gp.len < 180 ? 1 : tdp < 190 ? 2 : 3;
    const chip = gp.chip || gp.brand, brand = gp.brand === 'Entegre' ? 'GPU' : gp.brand;
    const gi = idx('gpu', gp.brand);
    // gövde rengi, metal parça rengi, süs biçimi (0..7)
    const STYLE = { ASUS: ['#17191f', '#8d95a5', 0], MSI: ['#14151a', '#b9bec8', 1], Gigabyte: ['#1a1d24', '#6d7688', 2], Zotac: ['#1b1b20', '#c9ced8', 4], Palit: ['#141418', '#777f90', 5], Gainward: ['#1c1416', '#a14a4a', 6], Inno3D: ['#12151a', '#9aa58a', 7], PNY: ['#101512', '#6f8f7f', 4], Colorful: ['#e4e2ea', '#b7a6e0', 2], Galax: ['#e8e9ee', '#c7b8ff', 0], Manli: ['#1f1a16', '#c08a5a', 5], EVGA: ['#17181a', '#7d8288', 6], Sapphire: ['#10141c', '#5d6e8f', 7], PowerColor: ['#15121a', '#8f2630', 2], XFX: ['#0d0e11', '#a7acb6', 1], ASRock: ['#20222a', '#c0c4cc', 6], Yeston: ['#f3dbe8', '#e89ac4', 5], Acer: ['#15171a', '#8d9096', 7], Sparkle: ['#1c3452', '#9fc4e8', 4], Gunnir: ['#23233a', '#8f96d8', 1], NVIDIA: ['#2b2f38', '#c9ced8', 3], AMD: ['#121216', '#b32b35', 3], Intel: ['#16191f', '#394256', 3] };
    const st0 = STYLE[gp.brand] || ['#171a21', '#8a93a3', gi % 8];
    const st = [st0[0], st0[1], colOf(gp.brand === 'Entegre' ? chip : gp.brand), st0[2]];
    const [body, trim, accent, style] = st;
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    // baskılı devre + arka plaka
    add(rbox(hgt - mm(6), mm(1.6), L - mm(6), mat.plastic('#0d1410', .55), mm(.3)), hgt / 2 - mm(3), -mm(1), -L / 2);
    const bp = canvasTex(512, 1024, (x, w, h) => { x.fillStyle = body; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 3; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(0, 80 + i * 36); x.lineTo(160 + i * 20, 80 + i * 36); x.lineTo(300 + i * 20, 230 + i * 36); x.lineTo(512, 230 + i * 36); x.stroke(); } x.fillStyle = trim; x.strokeStyle = trim; x.lineWidth = 14;
      if (gi % 4 === 0) { x.beginPath(); x.moveTo(0, h * .62); x.lineTo(w, h * .48); x.lineTo(w, h * .53); x.lineTo(0, h * .67); x.fill(); }
      else if (gi % 4 === 1) { for (let i = 0; i < 4; i++) x.fillRect(0, h * (.56 + i * .045), w * (.9 - i * .18), 14); }
      else if (gi % 4 === 2) { for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(0, h * (.55 + i * .06)); x.lineTo(w / 2, h * (.64 + i * .06)); x.lineTo(w, h * (.55 + i * .06)); x.stroke(); } }
      else { for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(w * .5, h * .66, 40 + i * 46, 0, TAU); x.stroke(); } } x.save(); x.translate(w * .52, h * .34); x.rotate(Math.PI / 2); x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 72px Arial'; x.fillText(brand.toUpperCase(), 0, 0); x.font = '600 38px Arial'; x.fillStyle = accent; x.fillText(gp.name.replace(/^(GeForce|Radeon) /, ''), 0, 56); x.restore(); });
    const plateM = new THREE.MeshStandardMaterial({ map: bp, metalness: .7, roughness: .36 });
    add(rbox(hgt, mm(2), L, mat.anod(body, .36), mm(.8)), hgt / 2, mm(1.4), -L / 2);
    const skin = add(new THREE.Mesh(new THREE.PlaneGeometry(hgt - mm(3), L - mm(3)), plateM), hgt / 2, mm(2.5), -L / 2); skin.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 9; i++) add(rbox(hgt * .46, mm(.5), mm(3), mat.plastic('#030304', .9), mm(.2)), hgt * .52, mm(2.7), -L + mm(16) + i * mm(5.6));
    for (const x of [mm(8), hgt - mm(8)]) for (const z of [mm(-10), -L + mm(8), -L * .5]) { const s = screw(mm(2.2)); s.rotation.x = -Math.PI / 2; add(s, x, mm(3), z); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const s = screw(mm(2)); s.rotation.x = -Math.PI / 2; add(s, hgt * .42 + x * mm(21), mm(3.2), -mm(72) + z * mm(21)); }
    // soğutucu: kanat paketi + ısı boruları (yanlardan görünür)
    const finH = th - mm(9), fl = []; for (let z = mm(8); z < L - mm(5); z += mm(2.6)) fl.push([hgt / 2, -finH / 2 - mm(2), -z, 0, 0, 0, hgt - mm(9), finH, mm(.6)]);
    g.add(many(unit(), mat.alu('#aeb6c4', .34), fl));
    for (let i = 0; i < (tdp > 180 ? 6 : 4); i++) { const x = hgt * (.2 + i * .12); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, -mm(4), -mm(70)), new THREE.Vector3(x, -finH * .45, -L * .45), new THREE.Vector3(x, -finH * .7, -L + mm(14)), new THREE.Vector3(x, -mm(6), -L + mm(2)), new THREE.Vector3(x, -mm(3), -L + mm(10))]), 40, mm(3), 12), tdp > 220 ? mat.copper() : mat.alu('#d3d8e0', .24))); }
    // fan yüzü: gerçek fan açıklıklı kapak
    const R = Math.min(mm(48), hgt * .43, (L - mm(10)) / fans / 2.08), xs = hgt * .5;
    const zs = []; for (let i = 0; i < fans; i++) zs.push(-(mm(4) + (i + .5) * (L - mm(8)) / fans));
    const holes = zs.map(z => { const p = new THREE.Path(); p.absarc(0, z + L / 2, R * 1.03, 0, TAU, true); return p; });
    const cover = slab(hgt - mm(1), L, mm(5), mm(7), mat.plastic(body, .34), mm(1.4), holes); cover.rotation.x = Math.PI / 2; add(cover, hgt / 2, -th + mm(2.5), -L / 2);
    zs.forEach((z, i) => {
      const f = fan(R, { frame: false, blades: fans > 2 ? 11 : 9, ring: true, depth: .22, sweep: i % 2 ? -.6 : .6, hubTex: markTexture(brand, 256, 256, '#0d1016'), bladeColor: gp.brand === 'NVIDIA' ? '#0c0d10' : '#1a1e26' });
      f.rotation.x = Math.PI / 2; add(f, xs, -th + mm(4.5), z); this.addFan(f, g, (i % 2 ? -1 : 1) * (6 + i));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.04, mm(1.5), 10, 72), style === 3 ? mat.alu(trim, .24) : mat.anod('#262b35', .3)); rim.rotation.x = Math.PI / 2; add(rim, xs, -th - mm(.2), z);
      if (style === 0) { const l = new THREE.Mesh(new THREE.TorusGeometry(R * 1.09, mm(.7), 8, 40, Math.PI * .6), mat.glow(accent, 1.8)); l.rotation.set(Math.PI / 2, 0, i * 2.1); add(l, xs, -th - mm(.4), z); }
    });
    // marka tasarım parçaları
    const plate = (x, z, wx, lz, ang, m) => { const p = add(rbox(wx, mm(1.6), lz, m, mm(.7)), x, -th - mm(.2), z); p.rotation.y = ang; return p; };
    for (let i = 1; i < fans; i++) { const z = (zs[i - 1] + zs[i]) / 2;
      if (style === 4) { for (const x of [.14, .86]) for (let k = -1; k <= 1; k++) plate(hgt * x, z + k * mm(6), mm(18), mm(2.4), 0, k ? mat.alu(trim) : mat.glow(accent, 1.6)); continue; }
      if (style === 5) { for (const x of [.15, .85]) { const h6 = add(cyl(mm(9), mm(9), mm(1.8), mat.alu(trim, .3), 6), hgt * x, -th - mm(.4), z); h6.rotation.y = .5; add(cyl(mm(4), mm(4), mm(2.2), mat.glow(accent, 1.5), 6), hgt * x, -th - mm(.6), z); } continue; }
      if (style === 6) { for (const x of [.18, .82]) for (let k = 0; k < 4; k++) add(cyl(mm(2), mm(2), mm(1.8), k % 2 ? mat.alu(trim) : mat.glow(accent, 1.4), 16), hgt * x + (k % 2) * mm(5), -th - mm(.4), z + mm(-9 + k * 6)); continue; }
      if (style === 7) { for (const x of [.16, .84]) { plate(hgt * x, z, mm(3), mm(30), 0, mat.alu(trim)); plate(hgt * x + (x < .5 ? mm(6) : -mm(6)), z, mm(1.6), mm(22), 0, mat.glow(accent, 1.5)); } continue; }
      if (style === 0) { plate(hgt * .2, z, mm(5), mm(30), .55, mat.alu(trim)); plate(hgt * .8, z, mm(5), mm(30), .55, mat.alu(trim)); } else if (style === 1) { plate(hgt * .12, z, mm(16), mm(20), 0, mat.anod(trim, .3)); plate(hgt * .88, z, mm(16), mm(20), 0, mat.anod(trim, .3)); plate(hgt * .12, z, mm(2), mm(16), .6, mat.glow(accent, 1.6)); } else if (style === 2) { plate(hgt * .17, z, mm(3), mm(34), -.7, mat.glow(accent, 1.5)); plate(hgt * .83, z, mm(3), mm(34), .7, mat.anod(trim)); } else { plate(hgt * .5, z, mm(3), mm(40), .9, mat.alu(trim)); plate(hgt * .5, z, mm(3), mm(40), -.9, mat.alu(trim)); } }
    plate(mm(5), -L / 2, mm(4), L * .92, 0, mat.alu(trim, .28)); plate(hgt - mm(5), -L / 2, mm(4), L * .92, 0, mat.alu(trim, .28));
    // üst kenar: aydınlatmalı yazı
    add(rbox(mm(5), th - mm(7), L * .97, mat.plastic(body, .36), mm(1.6)), hgt - mm(2.4), -th / 2 - mm(.5), -L / 2);
    const nameT = canvasTex(1024, 96, (x) => { x.fillStyle = body; x.fillRect(0, 0, 1024, 96); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = '900 54px Arial'; x.fillText(brand.toUpperCase(), 24, 50); const w = x.measureText(brand.toUpperCase()).width; x.fillStyle = accent; x.font = '700 40px Arial'; x.fillText(gp.name.replace(/^(GeForce|Radeon) /, ''), w + 56, 52); });
    const nl = add(new THREE.Mesh(new THREE.PlaneGeometry(Math.min(L * .72, mm(200)), Math.min(th * .55, mm(19))), new THREE.MeshStandardMaterial({ map: nameT, emissiveMap: nameT, emissive: '#ffffff', emissiveIntensity: .55, roughness: .4 })), hgt + mm(.25), -th * .52, -L * .48); nl.rotation.y = Math.PI / 2;
    add(rbox(mm(.8), mm(1.6), L * .8, mat.glow(accent, 2), mm(.3)), hgt + mm(.2), -th * .12, -L * .5);
    // güç soketi: 16 pin ya da 8 pin
    const n16 = /RTX [45]0/.test(gp.name), pw = tdp < 80 ? 0 : n16 ? 1 : tdp > 250 ? 2 : 1;
    for (let k = 0; k < pw; k++) { const z = -L * .68 - k * mm(26); add(rbox(mm(9), mm(9), mm(22), mat.plastic('#0b0c0f', .45), mm(1)), hgt + mm(3), mm(-5), z); for (let i = 0; i < (n16 ? 6 : 4); i++) for (let j = 0; j < 2; j++) add(rbox(mm(.6), mm(2.4), mm(2.4), mat.plastic('#020203', .9), 0), hgt + mm(7.6), mm(-3 - j * 3.8), z - mm(n16 ? 8 : 6.4) + i * mm(n16 ? 3.2 : 4.2)); }
    // PCIe altın parmaklar
    add(rbox(mm(7), mm(1.4), mm(86), mat.plastic('#0d1410', .5), 0), mm(-1.5), -mm(1), -mm(62));
    const pins = []; for (let i = 0; i < 72; i++) { const z = 21 + i * 1.14; if (i === 11) continue; for (const s of [-1, 1]) pins.push([-mm(2.6), -mm(1) + s * mm(.75), -mm(z), 0, 0, 0, mm(4.4), mm(.14), mm(.72)]); }
    g.add(many(unit(), mat.gold(), pins));
    // arka braket ve görüntü çıkışları
    const br = mat.alu('#c2c8d3', .28);
    add(rbox(hgt + mm(8), th + mm(4), mm(1), br, mm(.3)), hgt / 2, -th / 2 + mm(1), mm(1));
    add(rbox(hgt * .1, th, mm(10), br, mm(.4)), hgt + mm(6), -th / 2 + mm(1), -mm(3)); add(cyl(mm(2.6), mm(2.6), mm(1), mat.plastic('#05060a'), 20, 'z'), hgt + mm(7), -th / 2 + mm(1), mm(2.1));
    const ports = tdp === 0 ? 1 : 4;
    for (let i = 0; i < ports; i++) { const x = mm(16 + i * 19), hdmi = i === ports - 1; add(rbox(mm(17), mm(7), mm(2.4), mat.chrome('#aab1bd'), mm(hdmi ? 2.2 : .6)), x, -mm(5), mm(1.8)); add(rbox(mm(14), mm(4), mm(.8), mat.plastic('#030305', .7), mm(hdmi ? 1.6 : .4)), x, -mm(5), mm(3)); add(rbox(mm(9), mm(1.2), mm(.5), mat.gold(), 0), x, -mm(5), mm(3.3)); }
    for (let i = 0; i < 9; i++) for (let j = 0; j < (slots > 2 ? 3 : 2); j++) add(rbox(mm(7), mm(3.4), mm(.6), mat.plastic('#030305', .9), mm(1.4)), mm(12 + i * 10.6), -mm(16 + j * 6.5), mm(1.5));
    g.userData = { L, th, hgt };
    return g;
  }
  buildPSU(p, cs) {
    const g = new THREE.Group(), W = Math.min(mm(150), mm(cs.w) * 0.72), D = mm(Math.min(160, cs.d * 0.36)), H = mm(86), col = colOf(p.brand);
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const pi = idx('psu', p.brand), ptone = (pi + Math.floor(pi / 6)) % 5, PC = ['#15171d', '#d9dce2', '#34383f', '#1a1f2c', '#241a1a'][ptone];
    const shell = mat.anod(PC, .46);
    add(rbox(W, H, D, shell, mm(2)), 0, 0, 0);
    const R = Math.min(W, D) * .4;
    const f = fan(R, { frame: false, blades: 7, led: p.watt >= 750 ? col : undefined, depth: .16 }); f.rotation.x = Math.PI / 2; add(f, 0, -H / 2 - mm(1.5), 0); this.addFan(f, g, 3);
    const wire = mat.chrome('#8c93a0');
    const gy = -H / 2 - mm(4.5), gk = pi % 6, bar = (l, w, x, z, ry) => { add(rbox(l, mm(1.4), w, wire, mm(.6)), x, gy, z).rotation.y = ry || 0; };
    const ring = (rr, seg, rot) => { const t = add(new THREE.Mesh(new THREE.TorusGeometry(rr, mm(.8), 8, seg), wire), 0, gy, 0); t.rotation.set(Math.PI / 2, 0, rot || 0); };
    if (gk === 0) { for (let i = 1; i <= 6; i++) ring(R * 1.08 * i / 6, 56); for (let i = 0; i < 4; i++) bar(R * 2.2, mm(1.4), 0, 0, i * Math.PI / 4); }
    else if (gk === 1) { for (let i = 1; i <= 5; i++) ring(R * 1.1 * i / 5, 6); for (let i = 0; i < 3; i++) bar(R * 2.2, mm(1.4), 0, 0, i * Math.PI / 3); }
    else if (gk === 2) { for (let i = -6; i <= 6; i++) bar(mm(1.6), Math.sqrt(1 - (i / 7) ** 2) * R * 2.1, i / 6.4 * R, 0); ring(R * 1.08, 56); }
    else if (gk === 3) { for (let i = -4; i <= 4; i++) { bar(R * 2, mm(1.2), 0, i / 4.6 * R); bar(mm(1.2), R * 2, i / 4.6 * R, 0); } ring(R * 1.1, 4, Math.PI / 4); }
    else if (gk === 4) { for (let i = 0; i < 18; i++) { const a2 = i / 18 * TAU; bar(R * .86, mm(1.3), Math.cos(a2) * R * .65, Math.sin(a2) * R * .65, -a2 - .55); } ring(R * 1.08, 56); ring(R * .24, 40); }
    else { for (let i = 1; i <= 4; i++) ring(R * 1.1 * i / 4, 8, Math.PI / 8); for (let i = 0; i < 4; i++) bar(R * 2.2, mm(2.4), 0, 0, i * Math.PI / 4 + .3); }
    add(cyl(R * .22, R * .22, mm(1.6), mat.label(markTexture(p.brand, 256, 256, '#10131a')), 40), 0, -H / 2 - mm(5.2), 0);
    const label = canvasTex(1024, 512, (x) => { x.fillStyle = ['#0d1016', '#141821', '#1a1010'][pi % 3]; x.fillRect(0, 0, 1024, 512); x.fillStyle = col; const lay = Math.floor(pi / 3) % 4;
      if (lay === 0) x.fillRect(0, 0, 1024, 16); else if (lay === 1) x.fillRect(984, 0, 40, 512); else if (lay === 2) { x.beginPath(); x.moveTo(760, 0); x.lineTo(1024, 0); x.lineTo(1024, 320); x.fill(); } else { for (let i = 0; i < 4; i++) x.fillRect(700 + i * 70, 40, 34, 260); } x.fillStyle = '#fff'; x.font = '900 70px Arial'; x.fillText(p.brand.toUpperCase(), 40, 110); x.font = '900 180px Arial'; x.fillText(p.watt + 'W', 40, 300); x.strokeStyle = '#5b6578'; x.lineWidth = 2; x.font = '500 30px Arial'; x.fillStyle = '#aeb9cd'; ['+3.3V 20A', '+5V 20A', '+12V ' + Math.floor(p.watt / 12.5) + 'A', '-12V 0.3A', '+5Vsb 3A'].forEach((s, i) => { x.strokeRect(40 + i * 190, 350, 190, 70); x.fillText(s, 52 + i * 190, 396); }); x.fillText('AC 100-240V ~ 50-60Hz', 40, 480); });
    for (const s of [1, -1]) { const l = add(new THREE.Mesh(new THREE.PlaneGeometry(D * .86, H * .78), mat.label(label)), s * (W / 2 + mm(.3)), 0, 0); l.rotation.y = s * Math.PI / 2; }
    // arka: petek ızgara, güç girişi, anahtar
    const back = add(new THREE.Mesh(new THREE.PlaneGeometry(W * .6, H * .84), new THREE.MeshStandardMaterial({ color: '#3a404c', metalness: .8, roughness: .35, alphaMap: meshAlpha(9, 7), alphaTest: .5 })), W * .17, 0, D / 2 + mm(.8));
    back.userData.noShadow = 1; add(new THREE.Mesh(new THREE.PlaneGeometry(W * .6, H * .84), mat.plastic('#030305', .9)), W * .17, 0, D / 2 + mm(.2));
    add(rbox(mm(30), mm(22), mm(2), mat.plastic('#0a0b0e', .4), mm(3)), -W * .3, H * .18, D / 2 + mm(1)); for (const [a, b] of [[-7, -2], [7, -2], [0, 5]]) add(rbox(mm(3), mm(6), mm(1), mat.chrome(), mm(.4)), -W * .3 + mm(a), H * .18 + mm(b), D / 2 + mm(2.2));
    add(rbox(mm(14), mm(20), mm(3), mat.gloss('#101218'), mm(1.5)), -W * .3, -H * .2, D / 2 + mm(1.5)).rotation.x = .16;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const s = screw(mm(3)); add(s, a * (W / 2 - mm(7)), b * (H / 2 - mm(7)), D / 2 + mm(1)); }
    // modüler soketler
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { add(rbox(mm(24), mm(12), mm(3), mat.plastic('#08090c', .45), mm(1)), -W * .33 + i * mm(31), H * .16 - j * mm(30), -D / 2 - mm(1)); for (let q = 0; q < 8; q++) add(rbox(mm(3), mm(3), mm(.4), mat.gold(), 0), -W * .33 + i * mm(31) + mm((q % 4) * 5 - 7.5), H * .16 - j * mm(30) + mm(q < 4 ? 2.4 : -2.4), -D / 2 - mm(2.6)); }
    g.userData = { W, H, D };
    return g;
  }
  buildStorage(s) {
    const g = new THREE.Group(), col = colOf(s.brand), si = idx('storage', s.brand), cap = s.gb >= 1000 ? s.gb / 1000 + ' TB' : s.gb + ' GB';
    const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
    const sticker = (w, h) => canvasTex(w, h, (x) => { x.fillStyle = ['#0e1219', '#161018', '#0b1614', '#1a1a1d', '#0d1530'][si % 5]; x.fillRect(0, 0, w, h); x.fillStyle = col; const lay = Math.floor(si / 5) % 5;
      if (lay === 0) x.fillRect(0, 0, w, h * .1); else if (lay === 1) x.fillRect(w * .965, 0, w * .035, h); else if (lay === 2) { x.beginPath(); x.moveTo(w * .7, 0); x.lineTo(w, 0); x.lineTo(w, h * .6); x.fill(); } else if (lay === 3) for (let i = 0; i < 5; i++) x.fillRect(w * (.62 + i * .075), h * .08, w * .03, h * .22); else { x.beginPath(); x.arc(w * .87, h * .28, h * .18, 0, TAU); x.fill(); } x.fillStyle = '#fff'; x.font = '900 ' + h * .22 + 'px Arial'; x.fillText(s.brand.toUpperCase(), w * .05, h * .42, w * .9); x.font = '600 ' + h * .17 + 'px Arial'; x.fillStyle = '#c3cde0'; x.fillText(s.type + '  ' + cap, w * .05, h * .66); for (let i = 0; i < 46; i++) x.fillRect(w * .05 + i * w * .009, h * .74, (i * 7 % 3 + 1) * w * .0022, h * .18); });
    if (s.type === 'NVMe SSD') {
      add(rbox(mm(1), mm(22), mm(80), mat.plastic('#0b1a14', .45), mm(.2)), 0, 0, 0);
      add(rbox(mm(1.4), mm(14), mm(14), mat.alu('#b9c0cc', .25), mm(.5)), mm(1.1), 0, mm(20));
      for (const z of [-2, -20]) add(rbox(mm(1.2), mm(18), mm(15), mat.plastic('#0a0b0e', .28), mm(.4)), mm(1), 0, mm(z));
      const l = add(new THREE.Mesh(new THREE.PlaneGeometry(mm(36), mm(19)), mat.label(sticker(512, 270))), mm(1.75), 0, mm(-11)); l.rotation.y = Math.PI / 2;
      for (let i = 0; i < 16; i++) if (i !== 11) add(rbox(mm(1.2), mm(.8), mm(4.4), mat.gold(), 0), 0, mm(-9.4 + i * 1.25), mm(39.5));
      const h = add(new THREE.Mesh(new THREE.TorusGeometry(mm(3), mm(.8), 8, 24, Math.PI * 1.3), mat.gold()), 0, 0, mm(-40)); h.rotation.y = Math.PI / 2;
      // bazı markalarda soğutucu kapak (etiketin arkasında kalan uçta)
      if (si % 3 === 0) { const hm = mat.anod(['#2a2f39', '#3b2730', '#1e3540', '#43392a'][si % 4], .3); add(rbox(mm(2), mm(22), mm(22), hm, mm(.8)), mm(1.8), 0, mm(29)); for (let i = 0; i < 6; i++) add(rbox(mm(2.4), mm(si % 2 ? 1.6 : 2.6), mm(22), hm, mm(.5)), mm(3.6), mm(-9 + i * 3.6), mm(29)); }
    } else {
      const hdd = s.type === 'HDD', t = mm(hdd ? 26 : 7), w = mm(hdd ? 101 : 70), len = mm(hdd ? 147 : 100);
      add(rbox(t, w, len, hdd ? mat.anod(['#6d737e', '#8a8f99', '#555a64'][si % 3], .5) : mat.anod(['#20242c', '#c4c9d2', '#2b1d24', '#152a35', '#3a3d44'][si % 5], .3), mm(hdd ? 3 : 2.4)), 0, 0, 0);
      if (!hdd) for (let i = 0; i < 1 + si % 4; i++) add(rbox(mm(.4), mm(1.6), len * .86, i ? mat.alu('#8d96a8') : mat.glow(col, .8), 0), t / 2 + mm(.1), w / 2 - mm(4 + i * 3.2), 0);
      if (hdd) {
        add(rbox(mm(3), w - mm(8), len - mm(8), mat.alu('#c4cad5', .3), mm(1.2)), t / 2, 0, 0);
        add(new THREE.Mesh(new THREE.TorusGeometry(mm(40), mm(1.4), 10, 72), mat.alu('#aeb5c2', .25)), t / 2 + mm(1.6), 0, mm(20)).rotation.y = Math.PI / 2;
        add(cyl(mm(13), mm(13), mm(2), mat.alu('#d3d8e0', .2), 40, 'x'), t / 2 + mm(2), 0, mm(20));
        for (const [y, z] of [[-44, -66], [44, -66], [-44, 66], [44, 66], [0, -68], [0, 20]]) { const sc = screw(mm(3.2)); sc.rotation.y = Math.PI / 2; add(sc, t / 2 + mm(z === 20 ? 3.4 : 2), mm(y), mm(z)); }
        const l = add(new THREE.Mesh(new THREE.PlaneGeometry(mm(70), mm(46)), mat.label(sticker(512, 336))), t / 2 + mm(1.9), 0, mm(-42)); l.rotation.y = Math.PI / 2;
        add(rbox(mm(1.6), w - mm(10), len * .7, mat.plastic('#0f3d28', .5), 0), -t / 2 - mm(.4), 0, mm(14));
      } else {
        const l = add(new THREE.Mesh(new THREE.PlaneGeometry(mm(80), mm(52)), mat.label(sticker(512, 332))), t / 2 + mm(.2), 0, 0); l.rotation.y = Math.PI / 2;
        for (const y of [-1, 1]) for (const z of [-1, 1]) { const sc = screw(mm(1.8)); sc.rotation.y = Math.PI / 2; add(sc, t / 2 + mm(.4), y * (w / 2 - mm(5)), z * (len / 2 - mm(5))); }
      }
      add(rbox(t * .45, mm(30), mm(3), mat.plastic('#08090c', .45), mm(.6)), -t * .1, mm(8), len / 2 + mm(1));
      for (let i = 0; i < 14; i++) add(rbox(mm(.4), mm(1), mm(1.6), mat.gold(), 0), -t * .1 + t * .23, mm(-3 + i * 1.7), len / 2 + mm(2));
    }
    return g;
  }

  /* ---------- yerleştirme ---------- */
  toWorld(boardLocal) { return boardLocal; }
  bpos(u, v, h) { return new THREE.Vector3(h, mm(v), -mm(u)); }       // anakart yerel koordinatı
  place(kind, item, opts = {}) {
    const sel = this.sel, quiet = !!opts.quiet, delay = opts.delay || 0;
    sel[kind] = item;
    if (kind === 'cs') { this.rebuildAll(item, opts); return; }
    if (!this.caseG) { this.showcase(kind, item, quiet); return; }
    this.removePart(kind, true);
    clearTimeout(this._cbT); this._cbT = setTimeout(() => { try { this.updateCables(); } catch (_) {} }, 1500);
    const ud = this.caseG.userData;
    if (kind === 'board') {
      const bg = this.buildBoard(item), { bw, bh } = bg.userData;
      const y = Math.min(ud.H / 2 - mm(bh) / 2 - mm(12), mm(item.ff === 'ATX' ? 40 : 10)), z = Math.max(-ud.D / 2 + mm(bw) / 2 + mm(8), Math.min(mm(item.ff === 'ATX' ? -10 : 0), ud.D / 2 - mm(bw) / 2 - mm(8)));
      const to = new THREE.Vector3(ud.trayX + 0.8, y, z);
      this.boardG = bg; this.root.add(bg); this.parts.board = bg;
      this.anim(bg, to.clone().add(new THREE.Vector3(34, 6, 0)), to, 0.65, () => { if (!quiet) this.sfx && this.sfx('board'); }, delay);
      for (const k of ['cpu', 'ram', 'gpu', 'cooler', 'storage']) if (sel[k]) this.place(k, sel[k], { quiet: true, delay: delay + 0.7 });
      return;
    }
    if (kind === 'psu') {
      const o = this.buildPSU(item, sel.cs), u = o.userData;
      const to = new THREE.Vector3(-ud.W / 2 + u.W / 2 + 1.2, -ud.H / 2 + u.H / 2 + 0.6, ud.D / 2 - u.D / 2 - 0.8);
      this.root.add(o); this.parts.psu = o; this.anim(o, to.clone().add(new THREE.Vector3(26, 8, 14)), to, 0.55, () => { if (!quiet) this.sfx && this.sfx('psu'); }, delay);
      return;
    }
    if (kind === 'storage' && item.type !== 'NVMe SSD') {
      const o = this.buildStorage(item), hdd = item.type === 'HDD';
      const to = new THREE.Vector3(-ud.W / 2 + mm(hdd ? 36 : 22), -ud.H / 2 + mm(hdd ? 160 : 270), -ud.D / 2 + mm(hdd ? 110 : 90));
      this.root.add(o); this.parts.storage = o; this.anim(o, to.clone().add(new THREE.Vector3(26, 6, 0)), to, 0.5, () => { if (!quiet) this.sfx && this.sfx('storage'); }, delay);
      return;
    }
    if (!this.boardG) return;                                           // anakart yoksa diğer parçalar bekler (seçim saklanır)
    const bg = this.boardG, add = (o, to, dur, snd) => { bg.add(o); this.parts[kind] = o; this.anim(o, to.clone().add(new THREE.Vector3(mm(110), mm(14), 0)), to, dur, () => { if (!quiet && snd) this.sfx && this.sfx(snd, item); }, delay); };
    const { u: su, v: sv } = this.sock, { bw, bh } = bg.userData;
    if (kind === 'cpu') add(this.buildCPU(item), this.bpos(su, sv, 0.45), 0.5, 'cpu');
    else if (kind === 'ram') {
      const o = new THREE.Group(), n = item.mods, idx = (n === 1 ? [1] : n === 2 ? [1, 3] : [0, 1, 2, 3]).filter(i => i < this.ramSlots.length);
      idx.forEach((i, j) => { const s = this.buildRAM(item), sl = this.ramSlots[i], to = this.bpos(sl.u, sl.v, mm(15.5)); o.add(s); this.anim(s, to.clone().add(new THREE.Vector3(mm(110), mm(18 + j * 4), 0)), to, 0.5 + j * 0.1, () => { if (!quiet) this.sfx && this.sfx('ram', item); }, delay + j * 0.18); });
      bg.add(o); this.parts.ram = o;
    }
    else if (kind === 'gpu') { const o = this.buildGPU(item); o.userData.isGpu = 1; add(o, this.bpos(this.gpuSlot.u - 6, this.gpuSlot.v, 0.9), 0.75, 'gpu'); }
    else if (kind === 'cooler') {
      const o = this.buildCooler(item), to = this.bpos(su, sv, 0.9);
      if (item.type === 'aio') this.addRadiator(o, item, to, delay, quiet);
      add(o, to, 0.55, 'cooler');
    }
    else if (kind === 'storage') add(this.buildStorage(item), this.bpos(su, sv - 62, 1.0), 0.45, 'storage');
  }
  buildRadiator(k, cooler) {
    const n = Math.round(k.rad / 120), rl = mm(k.rad + 30), rw = mm(120), rt = mm(27), col = colOf(k.brand), rad = new THREE.Group();
    const add = (m, x, y, z) => { m.position.set(x, y, z); rad.add(m); return m; };
    const shell = mat.anod('#14171d', .4);
    for (const s of [-1, 1]) { add(rbox(mm(4), rt, rl, shell, mm(1.4)), s * (rw / 2 - mm(2)), 0, 0); add(rbox(rw, rt, mm(15), shell, mm(3)), 0, 0, s * (rl / 2 - mm(7.5))); }
    const fins = []; for (let z = -rl / 2 + mm(17); z < rl / 2 - mm(16); z += mm(2.4)) fins.push([0, 0, z, 0, 0, 0, rw - mm(8), rt - mm(5), mm(.45)]);
    rad.add(many(unit(), mat.alu('#3b424f', .4), fins));
    for (let i = 0; i < 6; i++) add(rbox(mm(.9), mm(1.2), rl - mm(30), mat.anod('#20242d'), 0), mm(-45 + i * 18), rt / 2 - mm(2), 0);
    const lab = add(new THREE.Mesh(new THREE.PlaneGeometry(mm(90), mm(11)), mat.label(markTexture(k.brand, 512, 64, '#14171d'))), rw / 2 + mm(.2), 0, 0); lab.rotation.y = Math.PI / 2;
    for (let i = 0; i < n; i++) { const f = fan(mm(56), { led: col, hubTex: markTexture(k.brand, 256, 256, '#0d1016') }); f.rotation.x = Math.PI / 2; add(f, 0, -rt / 2 - mm(12), -mm(k.rad) / 2 + rw / 2 + i * rw); this.addFan(f, cooler, 5 + i); }
    return rad;
  }
  addRadiator(cooler, k, to, delay, quiet) {
    const ud = this.caseG.userData, rl = mm(k.rad), rw = mm(120), rt = mm(27);
    const rad = this.buildRadiator(k, cooler);
    const rp = new THREE.Vector3(ud.trayX + rw / 2 + mm(18), ud.H / 2 - rt / 2 - 0.8, -ud.D / 2 + rl / 2 + mm(12));
    this.root.add(rad); this.anim(rad, rp.clone().add(new THREE.Vector3(0, 30, 0)), rp, 0.7, null, delay);
    cooler.userData.rad = rad;
    const ba = this.anims.find(a => a.obj === this.boardG), bgp = ba ? ba.to : this.boardG.position, loc = p => p.clone().sub(bgp);
    const sp = to.clone();                                           // pompa (anakart yerel)
    for (const sgn of [-1, 1]) {
      const a = new THREE.Vector3(sp.x + mm(22), sp.y + sgn * mm(14), sp.z - mm(48)), endW = new THREE.Vector3(rp.x, rp.y - rt / 2, rp.z + sgn * (rl / 2 - mm(14))), b = loc(endW);
      const m = new THREE.Vector3(a.x + mm(34), (a.y + b.y) / 2, (a.z + b.z) / 2 - mm(20));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, new THREE.Vector3(a.x + mm(4), a.y + sgn * mm(4), a.z - mm(22)), m, b]), 64, mm(5.6), 16), braid(34)); cooler.add(tube);
    }
    // tüpler pompa grubunun içinde: pompa yerel koordinatı anakartla aynı olduğundan tüp noktaları grup konumuna göre kaydır
    cooler.children.filter(c => c.geometry && c.geometry.type === 'TubeGeometry').forEach(t => t.position.copy(sp).multiplyScalar(-1));
  }
  /* v21: PSU kabloları (24 pin, CPU 8 pin, ekran kartı 8 pin); noktalar kasa/anakart/kart yerleşiminden hesaplanır */
  updateCables() {
    this.cableG.clear();
    const ps = this.parts.psu, bg = this.boardG, cs = this.caseG;
    if (!ps || !cs || !bg) return;
    const ud = cs.userData, pu = ps.userData, pp = new THREE.Vector3(-ud.W / 2 + pu.W / 2 + 1.2, -ud.H / 2 + pu.H / 2 + 0.6, ud.D / 2 - pu.D / 2 - 0.8);
    const bto = new THREE.Vector3(ud.trayX + 0.8, bg.position.y, bg.position.z); const bAnim = this.anims.find(a => a.obj === bg); if (bAnim) bto.copy(bAnim.to);
    const bl = (u, v, h) => new THREE.Vector3(bto.x + h, bto.y + mm(v), bto.z - mm(u));
    const { bw, bh } = bg.userData, L = bw / 2, T = bh / 2, xr = bto.x + 3.4;
    const sleeve = c => braid(60);
    const tube = (pts, r, col) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4), 48, r, 10), sleeve(col, r)); this.cableG.add(m); return m; };
    const pstart = new THREE.Vector3(pp.x + pu.W / 2 + 0.2, pp.y + pu.H * 0.18, pp.z - pu.D / 2 + 1.0);
    const c24 = bl(L - 8, T - 130, mm(10)), top24 = bl(L - 8, T - 100, mm(10));
    tube([pstart.clone().setZ(pstart.z - 1), new THREE.Vector3(xr + 1.8, pstart.y + 3, pstart.z - 6), new THREE.Vector3(xr + 1.6, c24.y - 8, c24.z + 4), c24.clone().setX(c24.x + 0.8), top24.clone().setX(top24.x + 0.2)], mm(5.5), '#111418');
    const cpuC = bl(-L + 110, T - 6, mm(11));
    tube([new THREE.Vector3(pp.x + pu.W / 2 + 0.2, pp.y + pu.H * 0.3, pp.z + pu.D / 2 - 2), new THREE.Vector3(xr - 0.4, ud.H * 0.1, ud.D / 2 - 1.6), new THREE.Vector3(xr - 0.4, cpuC.y - 1, ud.D / 2 - 1.6 - 1), new THREE.Vector3(cpuC.x + 0.8, cpuC.y + 0.4, cpuC.z + 4), cpuC], mm(3.2), '#16191f');
    const gp = this.parts.gpu;
    if (gp && gp.userData && gp.userData.L) {
      const gu = gp.userData, gpuTo = this.bpos(this.gpuSlot.u - 6, this.gpuSlot.v, 0.9), gA = this.anims.find(a => a.obj === gp), gl = gA ? gA.to : gpuTo;
      const cn = new THREE.Vector3(bto.x + gl.x + gu.hgt + mm(12), bto.y + gl.y - gu.th * 0.45, bto.z + gl.z - gu.L + mm(30));
      tube([new THREE.Vector3(pp.x + pu.W / 2 + 0.2, pp.y + pu.H * 0.05, pp.z - pu.D / 2 + 3), new THREE.Vector3(xr + 3.4, cn.y - 2.4, cn.z + 6), new THREE.Vector3(cn.x + 1.0, cn.y - 0.6, cn.z + 1.5), cn], mm(4), '#0e1014');
    }
  }
  removePart(kind, silent) {
    const o = this.parts[kind]; if (!o) return;
    if (o.parent) o.parent.remove(o);
    if (o.userData && o.userData.rad) disposeTree(o.userData.rad);
    disposeTree(o);
    if (o.userData && o.userData.rad) { this.root.remove(o.userData.rad); }
    this.dropFans(o); this.anims = this.anims.filter(a => a.obj !== o && !(o.children && o.children.includes(a.obj)));
    delete this.parts[kind]; this.cableG.clear();
    if (kind === 'board') { for (const k of ['cpu', 'ram', 'gpu', 'cooler']) { if (this.parts[k]) { this.dropFans(this.parts[k]); delete this.parts[k]; } } this.boardG = null; }
  }
  remove(kind) {
    delete this.sel[kind];
    if (kind === 'cs') { this.clearAll(); this.caseG = null; this.setBad([]); const k = Object.keys(this.sel).pop(); if (k) this.showcase(k, this.sel[k], true); else this.frame(null); return; }
    if (!this.caseG) { if (this._showKind === kind) { this.clearAll(); const k = Object.keys(this.sel).pop(); if (k) this.showcase(k, this.sel[k], true); } return; }
    this.removePart(kind);
  }
  rebuildAll(cs, opts) {
    this.clearAll();
    const g = this.buildCase(cs); this.caseG = g; this.root.add(g); this.parts.cs = g; this.frame(cs);
    this.anim(g, new THREE.Vector3(0, mm(cs.h) * 0.8 + 14, 0), new THREE.Vector3(0, 0, 0), 0.7, () => { if (!opts.quiet) this.sfx && this.sfx('case'); });
    const keep = ['board', 'psu', 'cpu', 'ram', 'gpu', 'cooler', 'storage'];
    for (const k of keep) if (this.sel[k]) this.place(k, this.sel[k], { quiet: true, delay: 0.55 });
  }
  clearAll() {
    for (const o of this.cableG.children) disposeTree(o); for (const o of this.root.children) disposeTree(o);
    this.cableG.clear(); this.root.clear(); this.fans = []; this.anims = []; this.parts = {}; this.boardG = null; this._showKind = null;
  }
  /* kasa seçilmeden önce: seçilen parça tek başına stüdyoda gösterilir */
  showcase(kind, item, quiet) {
    this.clearAll(); this._showKind = kind;
    const wrap = new THREE.Group(), cs = { w: 215, h: 470, d: 440 };
    const o = kind === 'board' ? this.buildBoard(item) : kind === 'cpu' ? this.buildCPU(item) : kind === 'ram' ? this.buildRAM(item) : kind === 'gpu' ? this.buildGPU(item)
      : kind === 'cooler' ? this.buildCooler(item) : kind === 'psu' ? this.buildPSU(item, cs) : this.buildStorage(item);
    if (kind === 'gpu') o.rotation.z = Math.PI / 2;
    if (kind === 'ram') { o.rotation.z = Math.PI / 2; wrap.rotation.y = 2.2; }
    if (kind === 'psu') o.rotation.z = 2.25;
    wrap.add(o);
    if (kind === 'cooler' && item.type === 'aio') {
      const rad = this.buildRadiator(item, o); rad.rotation.z = Math.PI / 2; rad.position.set(-mm(30), mm(20), mm(165)); wrap.add(rad);
      for (const s of [-1, 1]) wrap.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(mm(22), s * mm(14), mm(46)), new THREE.Vector3(mm(24), s * mm(18), mm(72)), new THREE.Vector3(mm(8), s * mm(52), mm(100)), new THREE.Vector3(-mm(16), mm(20) + s * mm(20), mm(165) - mm(item.rad / 2 + 8))]), 64, mm(5.6), 16), braid(34)));
    }
    if (kind === 'cooler' && item.type !== 'aio') { o.rotation.z = Math.PI / 2; wrap.rotation.y = -.55; }
    wrap.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(wrap, true), c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3()), rad = size.length() / 2;
    for (const ch of wrap.children) ch.position.sub(c);
    this.root.add(wrap); this.parts[kind] = wrap;
    this.floor.position.y = -size.y / 2 - rad * .12;
    const d = rad / Math.sin(this.camera.fov * Math.PI / 360) * Math.max(.82, .82 / this.camera.aspect);
    this.camera.position.set(d * .84, d * .3, -d * .46); this.controls.minDistance = Math.min(7, d * .25); this.controls.target.set(0, 0, 0); this.controls.update(); this._show = true; this.auto = true;
    this.anim(wrap, new THREE.Vector3(0, rad * .5, 0), new THREE.Vector3(0, 0, 0), .55, () => { if (!quiet) this.sfx && this.sfx(kind, item); });
  }
  setBad(kinds) {
    for (const h of this.badHelpers) { this.scene.remove(h); h.geometry.dispose(); }
    this.badHelpers = [];
    for (const k of kinds) { const o = this.parts[k]; if (!o) continue; const h = new THREE.BoxHelper(o, 0xff3040); this.scene.add(h); this.badHelpers.push(h); }
  }
  reset() { this.sel = {}; this.remove('cs'); }
  dispose() { this.clearAll(); this.renderer.setAnimationLoop(null); removeEventListener('resize', this._rz); this.renderer.dispose(); }
}
