/* GakMaps Donanım: bilgisayar prototipi (üç boyutlu) - v19
   Tamamen kodla üretilir (hazır model dosyası yok). Marka işaretleri gerçek logo değildir: marka adı ve basit, özgün bir amblemle çizilir.
   Koordinatlar: 1 birim = 10 mm. Kasa orijinde; anakart tepsisi x = -G/2 (sol), cam panel +x tarafında, kasanın arkası +z, önü -z. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const S = 0.1;
const mm = v => v * S;
const BRAND_COL = { ASUS: '#d6a437', MSI: '#e5333b', Gigabyte: '#2b78e4', ASRock: '#f0742a', Biostar: '#2fb36b', NVIDIA: '#76b900', AMD: '#ee3b3b', Intel: '#2aa0e8', Entegre: '#7a8ba5',
  Corsair: '#f2c500', Kingston: '#d6313a', 'G.Skill': '#e63030', Crucial: '#2c7be5', Patriot: '#d13c3c', TeamGroup: '#e8442c', ADATA: '#e83a3a', Samsung: '#2d62c8', Hynix: '#e5402a', Kingmax: '#38a169',
  NZXT: '#9d8cf0', 'Lian Li': '#9aa6b8', 'Fractal Design': '#d8d8d8', 'Cooler Master': '#9b5cf6', Phanteks: '#35c6a0', DeepCool: '#2fd1b9', Thermaltake: '#e04040', Noctua: '#c9a46b', 'be quiet!': '#8a93a3', Arctic: '#3b9fe8' };
const colOf = b => BRAND_COL[b] || ('hsl(' + (hash(String(b)) % 360) + ',62%,56%)');
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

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
function textTexture(text, w, h, size, fg = '#dfe7f5', bg = '#12161e', weight = 600) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = weight + ' ' + size + 'px "Segoe UI",Arial,sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center';
  String(text).split('\n').forEach((ln, i, a) => x.fillText(ln, w / 2, h / 2 + (i - (a.length - 1) / 2) * size * 1.2));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function pcbTexture(base) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(190,205,230,0.10)'; x.lineWidth = 1.2;
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) { let px = rnd() * 256, py = rnd() * 256; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 4; k++) { if (rnd() < 0.5) px += (rnd() - 0.5) * 120; else py += (rnd() - 0.5) * 120; x.lineTo(px, py); } x.stroke(); }
  x.fillStyle = 'rgba(200,215,240,0.12)'; for (let i = 0; i < 90; i++) x.fillRect(rnd() * 256, rnd() * 256, 2.5, 2.5);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const M = {
  metal: (c, r = 0.35, m = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: Math.max(r, 0.4), metalness: Math.min(m, 0.6) }),
  plastic: (c, r = 0.55) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.1 }),
  glow: (c, i = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.4, metalness: 0 }),
  label: tex => new THREE.MeshBasicMaterial({ map: tex })
};
function box(w, h, d, mat, rad = 0) {
  const g = rad > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(rad, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
  return new THREE.Mesh(g, mat);
}
function plane(w, h, tex) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), M.label(tex)); }
/* Fan: ekseni +z; fan.userData.blades döner (z ekseni etrafında). */
let _bladeGeo = null;
function bladeGeo() {                                     // v21: kıvrık, gerçek pervane kanadı (birim yarıçap); tüm fanlar paylaşır
  if (_bladeGeo) return _bladeGeo;
  const sh = new THREE.Shape(); sh.moveTo(0.2, -0.05); sh.bezierCurveTo(0.45, -0.22, 0.8, -0.2, 0.94, 0.02); sh.bezierCurveTo(0.8, 0.26, 0.5, 0.3, 0.2, 0.12); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(0.0); const pos = g.attributes.position;                  // kanat boyunca burulma (kök → uç)
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), t = (x - 0.2) / 0.74, a = 0.15 + t * 0.55; pos.setY(i, y * Math.cos(a) - z * Math.sin(a)); pos.setZ(i, y * Math.sin(a) + z * Math.cos(a)); }
  g.computeVertexNormals(); return (_bladeGeo = g);
}
/* Fan: ekseni +z; fan.userData.blades döner (z ekseni etrafında). */
function fanMesh(radius, col, spokes = 9) {
  const g = new THREE.Group();
  const fr = new THREE.Shape(), q = radius * 1.04; fr.moveTo(-q, -q); fr.lineTo(q, -q); fr.lineTo(q, q); fr.lineTo(-q, q); fr.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, radius * 0.97, 0, Math.PI * 2, true); fr.holes.push(hole);
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(fr, { depth: radius * 0.14, bevelEnabled: true, bevelSize: radius * 0.012, bevelThickness: radius * 0.012, bevelSegments: 1, curveSegments: 28 }), M.plastic('#12161d', 0.5));
  frame.position.z = -radius * 0.07; g.add(frame);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.27, radius * 0.27, radius * 0.16, 24), M.plastic('#1d232d', 0.4)); hub.rotation.x = Math.PI / 2; g.add(hub);
  const bl = new THREE.Group(), bg = bladeGeo(), bm = M.plastic('#2a3342', 0.4); bm.side = THREE.DoubleSide;
  for (let i = 0; i < spokes; i++) { const b = new THREE.Mesh(bg, bm); b.scale.setScalar(radius); b.position.z = -radius * 0.02; b.rotation.z = i / spokes * Math.PI * 2; bl.add(b); }
  g.add(bl); g.userData.blades = bl;
  const led = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.99, radius * 0.03, 6, 48), M.glow(col, 1.6)); led.position.z = radius * 0.07; g.add(led);
  return g;
}

export class PCBuilder {
  constructor(canvas) {
    this.sel = {}; this.parts = {}; this.anims = []; this.fans = []; this.badHelpers = [];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace; this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#070b14');
    const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 1.5;
    this.camera = new THREE.PerspectiveCamera(36, 1, 1, 4000);
    this.controls = new OrbitControls(this.camera, canvas); this.controls.enableDamping = true; this.controls.dampingFactor = 0.08; this.controls.minDistance = 25; this.controls.maxDistance = 240; this.controls.maxPolarAngle = Math.PI * 0.58;
    this.scene.add(new THREE.HemisphereLight('#b4c6e6', '#1a2234', 1.1));
    const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(60, 90, 70); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); const sc = key.shadow.camera; sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 10; sc.far = 330; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.06; key.shadow.radius = 3;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight('#7aa7ff', 0.9); rim.position.set(-70, 40, -60); this.scene.add(rim);
    const r1 = new THREE.PointLight('#2dd4ff', 140, 170); r1.position.set(-30, 10, -60); this.scene.add(r1);
    const r2 = new THREE.PointLight('#a855f7', 110, 170); r2.position.set(10, -20, 70); this.scene.add(r2);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(170, 48), new THREE.MeshStandardMaterial({ color: '#0a101c', roughness: 0.75, metalness: 0.3, envMapIntensity: 0.18 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.scene.add(this.floor);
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
    this.floor.position.y = -mm(H) / 2 - 0.2;
    if (!this._camSet) { this.camera.position.set(R * 0.9, R * 0.28, -R * 0.62); this._camSet = true; }
    else if (this.auto) this.camera.position.setLength(R * 1.14);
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
    if (this._shT > 0.2) { this._shT = 0; this.root.traverse(o => { if (o.isMesh && !o.userData.sh) { o.userData.sh = 1; const m = o.material; if (!(m && (m.transparent || m.isMeshBasicMaterial))) { o.castShadow = true; o.receiveShadow = true; } } }); this.cableG.traverse(o => { if (o.isMesh && !o.userData.sh) { o.userData.sh = 1; o.castShadow = true; o.receiveShadow = true; } }); }
    for (const h of this.badHelpers) h.update();
    this.controls.update(); this.renderer.render(this.scene, this.camera);
  }
  anim(obj, from, to, dur, done, delay = 0) { obj.position.copy(from); this.anims.push({ obj, from: from.clone(), to: to.clone(), t: -delay / dur, dur, done }); }
  addFan(f, owner, spd = 6) { this.fans.push({ b: f.userData.blades, spd, owner }); }
  dropFans(owner) { this.fans = this.fans.filter(f => f.owner !== owner); }

  /* ---------- kasa ---------- */
  buildCase(cs) {
    const g = new THREE.Group(), W = mm(cs.w), H = mm(cs.h), D = mm(cs.d), t = 0.5;
    const shell = M.metal('#10151f', 0.5, 0.6), edge = M.metal('#2a3445', 0.35, 0.9), col = colOf(cs.brand);
    const tray = box(t, H, D, shell); tray.position.x = -W / 2; g.add(tray);
    const top = box(W, t, D, M.metal('#0c1018', 0.6, 0.5)); top.position.y = H / 2; g.add(top);
    const bot = box(W, t, D, shell); bot.position.y = -H / 2; g.add(bot);
    const rear = box(W, H, t, shell); rear.position.z = D / 2; g.add(rear);
    const front = box(W, H, t * 1.6, M.metal('#0c1018', 0.6, 0.5)); front.position.z = -D / 2; g.add(front);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, D), new THREE.MeshPhysicalMaterial({ color: '#8fb4e0', transparent: true, opacity: 0.09, roughness: 0.05, clearcoat: 1, depthWrite: false }));
    glass.position.x = W / 2; g.add(glass);
    for (const y of [-1, 1]) for (const z of [-1, 1]) { const e = box(W + t, 0.5, 0.5, edge); e.position.set(0, y * H / 2, z * D / 2); g.add(e); const f = box(0.5, 0.5, D, edge); f.position.set(W / 2, y * H / 2, 0); g.add(f); const v = box(0.5, H, 0.5, edge); v.position.set(W / 2, 0, z * D / 2); v.visible = y > 0; g.add(v); }
    const n = cs.h > 430 ? 3 : cs.h > 330 ? 2 : 1;
    for (let i = 0; i < n; i++) { const f = fanMesh(mm(60), col); f.position.set(-W / 2 + mm(75) + 1, -H / 2 + mm(140) + i * mm(128), -D / 2 + 1.2); g.add(f); this.addFan(f, g, 4 + i); }
    const lab = plane(mm(60), mm(15), markTexture(cs.brand, 512, 128, '#0c1018')); lab.position.set(W / 2 - 0.4, -H / 2 + mm(30), -D / 2 + mm(40)); lab.rotation.y = Math.PI / 2; g.add(lab);
    const stripe = box(0.3, 0.3, D * 0.92, M.glow(col, 1.1)); stripe.position.set(W / 2 - 0.4, -H / 2 + 0.9, 0); g.add(stripe);
    // v21: ayaklar, ön panel (güç düğmesi + USB), üst ızgara, ön ağ hava kanalı, cam kenar contası
    for (const x of [-1, 1]) for (const z of [-1, 1]) { const ft = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.2, 14), M.plastic('#0a0b0e', 0.8)); ft.position.set(x * (W / 2 - 3), -H / 2 - 0.8, z * (D / 2 - 4)); g.add(ft); }
    const pb = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.5, 20), M.glow(col, 1.3)); pb.rotation.x = Math.PI / 2; pb.position.set(W / 2 - 3, H / 2 - 1.8, -D / 2 - 0.7); g.add(pb);
    for (let i = 0; i < 2; i++) { const us = box(1.6, 0.6, 0.3, M.plastic('#06070a', 0.5)); us.position.set(W / 2 - 7 - i * 2.4, H / 2 - 1.8, -D / 2 - 0.7); g.add(us); }
    for (let i = 0; i < 18; i++) { const sl = box(W * 0.62, 0.12, 0.5, M.plastic('#000', 0.9)); sl.position.set(W * 0.12, H / 2 + 0.3, -D * 0.38 + i * 1.4); g.add(sl); }
    for (let i = 0; i < 28; i++) { const sl = box(W * 0.7, 0.45, 0.14, M.plastic('#07090d', 0.9)); sl.position.set(0, -H / 2 + 2 + i * (H - 4) / 28, -D / 2 - 0.55); sl.visible = i % 2 === 0; g.add(sl); }
    const gk = box(0.16, H - 1, 0.5, M.plastic('#07090d', 0.7)); gk.position.set(W / 2 + 0.1, 0, D / 2 - 0.3); g.add(gk); const gk2 = gk.clone(); gk2.position.z = -D / 2 + 0.3; g.add(gk2);
    g.userData = { W, H, D, trayX: -W / 2 + t / 2 };
    return g;
  }
  /* ---------- anakart (yerel eksenler: u ekran sağı = -z, v yukarı, h kart yüzeyinden dışa = +x) ---------- */
  dims(ff) { return ff === 'ITX' ? [170, 170] : ff === 'mATX' ? [244, 244] : [305, 244]; }
  buildBoard(b) {
    const [bw, bh] = this.dims(b.ff), g = new THREE.Group(), accent = colOf(b.brand), L = bw / 2, T = bh / 2;
    const at = (m, u, v, h = 0.6) => { m.position.set(h, mm(v), -mm(u)); g.add(m); return m; };
    const pm = new THREE.MeshStandardMaterial({ map: pcbTexture(({ ASUS: '#262a35', MSI: '#1f2128', Gigabyte: '#232a38', ASRock: '#262630', Biostar: '#1f3028' })[b.brand] || '#242832'), roughness: 0.6, metalness: 0.15 }); g.add(box(0.3, mm(bh), mm(bw), pm));
    at(box(mm(40), mm(Math.min(150, bh * 0.5)), mm(36), M.metal('#1a1f29', 0.4, 0.8)), -L + 14, T - 90, 1.6);                  // I/O kalkanı
    for (let i = 0; i < 6; i++) at(box(mm(8), mm(12), mm(14), M.plastic(i % 2 ? '#2d6cdf' : '#0a0a0c', 0.5)), -L + 14, T - 40 - i * 17, 3.4);
    const su = -L + 96, sv = T - 88; this.sock = { u: su, v: sv };
    at(box(0.5, mm(56), mm(56), M.metal('#2b3340', 0.5, 0.7)), su, sv, 0.5);                                                    // soket
    const vrm = M.metal('#222a36', 0.35, 0.85);
    at(box(mm(16), mm(24), mm(Math.min(130, bw * 0.55)), vrm, 0.2), su + 10, T - 16, 1.2);
    at(box(mm(16), mm(Math.min(120, bh * 0.4)), mm(26), vrm, 0.2), -L + 56, sv, 1.2);
    for (let i = 0; i < 6; i++) at(box(0.2, mm(2), mm(Math.min(120, bw * 0.5)), M.metal('#3a4558', 0.3, 0.9)), su + 10, T - 8 - i * 3.4, 2.1);
    this.ramSlots = [];
    for (let i = 0; i < b.slots; i++) { const u = su + 62 + i * 9.2; at(box(mm(8), mm(Math.min(135, bh * 0.45)), mm(5.5), M.plastic(i % 2 ? '#0c0d10' : '#1a1c22', 0.6)), u, sv + 14, 0.8); this.ramSlots.push({ u, v: sv + 14 }); }
    const gv = b.ff === 'ATX' ? -10 : b.ff === 'mATX' ? -35 : -50;
    at(box(mm(11), mm(8), mm(92), M.plastic('#1d2028', 0.6)), -L + 16 + 46, gv, 0.9); this.gpuSlot = { u: -L + 16, v: gv };
    if (b.ff === 'ATX') for (const v of [gv - 45, gv - 90]) at(box(mm(11), mm(8), mm(Math.min(60, bw * 0.3)), M.plastic('#101216', 0.6)), -L + 16 + 30, v, 0.9);
    const chip = at(box(mm(8), mm(40), mm(40), M.metal('#2a3140', 0.35, 0.8), 0.3), Math.min(L - 35, -L + 175), -T + 52, 1.5);
    const lab = plane(mm(36), mm(9), markTexture(b.brand, 384, 96, '#1d232e')); lab.rotation.y = Math.PI / 2; lab.position.set(mm(4.1), 0, 0); chip.add(lab);
    at(box(mm(5), mm(70), mm(22), M.metal('#2a3140', 0.4, 0.8)), su + 6, sv - 62, 0.9);
    at(box(mm(10), mm(52), mm(8), M.plastic('#e7e4dc', 0.6)), L - 8, T - 130, 0.9);
    at(box(0.3, mm(3), mm(Math.min(150, bw * 0.6)), M.glow(accent, 1.3)), 0, -T + 6, 0.6);
    // v21: gerçek anakart ayrıntıları: kondansatörler, VRM kanatçıkları, yonga seti kanatçıkları, vidalar, SATA, CPU güç soketi
    const capM = M.metal('#9aa6b8', 0.3, 0.9), capB = M.plastic('#1a1d24', 0.5);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(mm(3.4), mm(3.4), mm(9), 14), i % 3 === 2 ? capB : capM); c.rotation.z = Math.PI / 2; at(c, su + 40 + r * 8, sv - 32 + i * 8, mm(5)); }
    for (let i = 0; i < 10; i++) at(box(mm(15), mm(1.2), mm(Math.min(118, bw * 0.48)), M.metal('#3a4558', 0.35, 0.9)), su + 10, T - 9 - i * 2.4, mm(15.5));
    for (let i = 0; i < 7; i++) at(box(mm(11), mm(34), mm(1.2), M.metal('#3a4558', 0.35, 0.9)), -L + 49 + i * 3.6, sv, mm(14));
    for (let i = 0; i < 6; i++) at(box(mm(10), mm(1.2), mm(36), M.metal('#3a4558', 0.35, 0.9)), Math.min(L - 35, -L + 175), -T + 36 + i * 5.6, mm(10.5));
    const sc = M.metal('#c9d1de', 0.3, 1); for (const [u, v] of [[-L + 5, T - 5], [L - 5, T - 5], [-L + 5, -T + 5], [L - 5, -T + 5], [su + 100, -T + 5], [-L + 5, 0]]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(mm(2.6), mm(2.6), mm(2), 12), sc); o.rotation.z = Math.PI / 2; at(o, u, v, 0.45); }
    for (let i = 0; i < 4; i++) at(box(mm(7), mm(5), mm(16), M.plastic('#0a0a0c', 0.5)), L - 20, -T + 14 + i * 7, mm(3.5));
    at(box(mm(11), mm(8), mm(22), M.plastic('#e8e6df', 0.55)), -L + 110, T - 6, mm(5.5));                                         // CPU 8 pin güç soketi
    g.userData = { bw, bh };
    return g;
  }
  buildCPU(c) {
    const intel = c.brand === 'Intel', g = new THREE.Group(), w = c.socket.startsWith('AM') ? 40 : 37.5, h = intel && (c.socket === 'LGA1700' || c.socket === 'LGA1851') ? 45 : (intel ? 37.5 : w);
    g.add(box(0.35, mm(h + 3), mm(w + 3), M.plastic(intel ? '#1d6a46' : '#6b4f2a', 0.5)));
    const ihs = box(0.45, mm(h - 4), mm(w - 4), M.metal('#c9d1de', 0.28, 1), 0.1); ihs.position.x = 0.3; g.add(ihs);
    const l = plane(mm(w - 10), mm((h - 10) * 0.6), textTexture(c.name.replace(/^Core /, ''), 256, 128, 30, '#2b3340', '#c3ccd9')); l.rotation.y = Math.PI / 2; l.position.x = 0.56; g.add(l);
    return g;
  }
  buildRAM(r) {
    const g = new THREE.Group(), col = colOf(r.brand);
    g.add(box(mm(31), mm(133), mm(1.6), M.plastic('#14161a', 0.6)));
    const hs = box(mm(27), mm(122), mm(6.6), M.metal(r.type === 'DDR5' ? '#262c37' : '#2d3440', 0.35, 0.85), 0.15); hs.position.set(mm(1.5), 0, 0); g.add(hs);
    const top = box(mm(3), mm(112), mm(7), M.glow(col, r.type === 'DDR5' ? 1.7 : 1), 0.1); top.position.set(mm(14.5), 0, 0); g.add(top);
    for (let i = 0; i < 6; i++) { const rg = box(mm(2), mm(1.6), mm(7.2), M.metal('#3f4a5c', 0.3, 0.9)); rg.position.set(mm(14.8), mm(-48 + i * 4.2), 0); g.add(rg); }
    const hs2 = box(mm(27), mm(122), mm(2.2), M.metal('#262c37', 0.35, 0.85), 0.15); hs2.position.set(mm(1.5), 0, mm(-4.4)); g.add(hs2);
    const gold = box(mm(4), mm(112), mm(1.9), M.metal('#d9b44a', 0.25, 1)); gold.position.set(-mm(13.6), 0, 0); g.add(gold);
    const lb = plane(mm(60), mm(16), textTexture(r.type + ' ' + r.gb + 'GB', 256, 64, 30, '#cfd8e8', '#262c37')); lb.rotation.set(0, -Math.PI / 2, Math.PI / 2); lb.position.set(mm(-3), mm(10), mm(3.4)); lb.rotation.y = Math.PI; lb.rotation.set(0, 0, Math.PI / 2); lb.position.set(mm(1), mm(-8), mm(3.45)); g.add(lb);
    return g;
  }
  /* soğutucu: eksen +x (anakarttan dışa) */
  buildCooler(k) {
    const g = new THREE.Group(), col = colOf(k.brand);
    if (k.type === 'stock') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(mm(46), mm(46), mm(26), 32), M.plastic('#15181e', 0.5)); base.rotation.z = Math.PI / 2; base.position.x = mm(13); g.add(base);
      const fan = fanMesh(mm(38), '#7a8ba5'); fan.rotation.y = Math.PI / 2; fan.position.x = mm(27); g.add(fan); this.addFan(fan, g, 5);
      return g;
    }
    if (k.type === 'aio') {
      const pump = new THREE.Mesh(new THREE.CylinderGeometry(mm(33), mm(33), mm(42), 32), M.plastic('#12151b', 0.35)); pump.rotation.z = Math.PI / 2; pump.position.x = mm(21); g.add(pump);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(mm(28), 32), M.label(markTexture(k.brand, 384, 192, '#0b0e14'))); cap.rotation.y = Math.PI / 2; cap.position.x = mm(42.2); g.add(cap);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(mm(30), mm(1.2), 8, 40), M.glow(col, 1.6)); ring.rotation.y = Math.PI / 2; ring.position.x = mm(42.4); g.add(ring);
      return g;
    }
    const hh = mm(k.height), low = k.height < 70, dual = /çift/.test(k.name);
    { const bp = box(mm(10), mm(60), mm(60), M.metal('#8b97a8', 0.3, 1)); bp.position.set(mm(5), 0, 0); g.add(bp); }
    if (low) {
      const fin = box(hh - mm(20), mm(90), mm(90), M.metal('#b8c2d1', 0.35, 1)); fin.position.x = mm(10) + (hh - mm(20)) / 2; g.add(fin);
      const fan = fanMesh(mm(42), col); fan.rotation.y = Math.PI / 2; fan.position.x = hh - mm(4); g.add(fan); this.addFan(fan, g, 5);
    } else {
      const th = hh - mm(34), zw = dual ? mm(52) : mm(96);
      for (const sd of dual ? [-1, 1] : [0]) {
        const fins = box(th, mm(110), zw, M.metal('#b8c2d1', 0.42, 1)); fins.position.set(mm(26) + th / 2, 0, sd * mm(30)); g.add(fins);
        for (let i = 1; i < 14; i++) { const s = box(th + 0.02, 0.12, zw + 0.02, M.metal('#7f8a9a', 0.5, 1)); s.position.set(mm(26) + th / 2, -mm(55) + i * mm(110) / 14, sd * mm(30)); g.add(s); }
      }
      for (let i = -2; i <= 2; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(mm(3), mm(3), mm(34), 8), M.metal('#c98a4a', 0.3, 1)); p.rotation.z = Math.PI / 2; p.position.set(mm(14), i * mm(12), 0); g.add(p); }
      const fw = box(mm(25), mm(120), mm(25), M.plastic('#12151b', 0.5), 0.2); fw.position.set(mm(26) + th * 0.5, 0, dual ? 0 : -(zw / 2) - mm(13)); fw.scale.x = th / mm(25); g.add(fw);
      const fan = fanMesh(mm(54), col); fan.position.set(mm(26) + th * 0.5, 0, (dual ? 0 : -(zw / 2) - mm(13)) - mm(13.5)); g.add(fan); this.addFan(fan, g, 5);
      { const bk = box(mm(3), mm(112), zw + (dual ? mm(60) : 0), M.metal('#7e8899', 0.4, 0.8)); bk.position.set(mm(26) + th + 0.1, 0, 0); g.add(bk); const cl = plane(zw * 0.8, mm(30), markTexture(k.brand, 384, 96, '#1b212c')); cl.rotation.y = Math.PI / 2; cl.position.set(mm(26) + th + mm(1.8), 0, 0); g.add(cl); }
    }
    return g;
  }
  buildGPU(gp) {
    const g = new THREE.Group(), col = colOf(gp.chip || gp.brand), L = mm(gp.len), tdp = gp.tdp, hgt = mm(110);
    const slots = tdp < 80 ? 1.6 : tdp < 160 ? 2.1 : tdp < 300 ? 2.8 : 3.5, th = mm(slots * 20), fans = tdp < 60 ? 1 : tdp < 190 ? 2 : 3;
    const body = tdp === 0 ? '#0c0e12' : ((gp.chip || gp.brand) === 'AMD' ? '#1a1214' : '#13161a');
    const pcb = box(hgt, 0.16, L, M.plastic('#10161c', 0.7)); pcb.position.set(hgt / 2, 0, -L / 2); g.add(pcb);
    const shroud = box(hgt - 0.1, th, L, M.plastic(body, 0.4), mm(3)); shroud.position.set(hgt / 2 + 0.05, -th / 2 - 0.1, -L / 2); g.add(shroud);
    const back = box(hgt, 0.18, L, M.metal('#222833', 0.35, 0.9)); back.position.set(hgt / 2, 0.15, -L / 2); g.add(back);
    for (let i = 0; i < fans; i++) { const f = fanMesh(mm(40), col, 11); f.rotation.x = Math.PI / 2; f.position.set(hgt * 0.42, -th - 0.12, -(i + 0.5) * (L / fans)); g.add(f); this.addFan(f, g, 5 + i); }
    const br = box(mm(110), mm(1.5), mm(20), M.metal('#9aa6b8', 0.3, 1)); br.position.set(hgt * 0.5, -th * 0.5, mm(8)); g.add(br);
    const lab = plane(L * 0.55, Math.min(th * 0.8, mm(26)), markTexture(gp.brand === 'Entegre' ? 'GPU' : gp.brand, 512, 128, body)); lab.rotation.y = Math.PI / 2; lab.position.set(hgt + 0.06, -th * 0.5, -L * 0.45); g.add(lab);
    const strip = box(0.12, mm(3), L * 0.8, M.glow(col, 1.9)); strip.position.set(hgt + 0.08, -th * 0.12, -L * 0.5); g.add(strip);
    // v21: PCIe altın parmaklar, güç soketi, soğutma kanatçıkları, arka plaka havalandırması, kart kenarında oluklar
    const pf = box(0.4, 0.2, mm(80), M.metal('#d9b44a', 0.25, 1)); pf.position.set(0.1, 0, -mm(52)); g.add(pf);
    const pw = box(mm(12), mm(9), mm(22), M.plastic('#0b0c0f', 0.5)); pw.position.set(hgt + mm(4), -th * 0.45, -L + mm(30)); g.add(pw);
    for (let i = 0; i < 8; i++) { const pin = box(mm(1.2), mm(1.2), mm(2.4), M.metal('#d9b44a', 0.3, 1)); pin.position.set(hgt + mm(10.2), -th * 0.45 + (i % 2 ? mm(2) : -mm(2)), -L + mm(30) + (i >> 1) * mm(2.8) - mm(4.2)); g.add(pin); }
    const finT = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#0a0c10'; x.fillRect(0, 0, 256, 64); for (let i = 0; i < 64; i++) { x.fillStyle = i % 2 ? '#8e99ab' : '#3a4352'; x.fillRect(i * 4, 0, 2.4, 64); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const endp = new THREE.Mesh(new THREE.PlaneGeometry(hgt * 0.92, th * 0.8), new THREE.MeshStandardMaterial({ map: finT, roughness: 0.5, metalness: 0.5 })); endp.rotation.y = Math.PI; endp.position.set(hgt * 0.5, -th * 0.5, -L - 0.03); g.add(endp);
    for (let i = 0; i < 14; i++) { const vt = box(hgt * 0.5, 0.05, mm(2.2), M.plastic('#050608', 0.8)); vt.position.set(hgt * 0.55, 0.26, -L * 0.2 - i * mm(5)); if (-L * 0.2 - i * mm(5) > -L + mm(14)) g.add(vt); }
    for (let i = 0; i < 3; i++) { const rb = box(hgt + 0.12, mm(1.4), mm(1.4), M.metal('#2c3442', 0.35, 0.9)); rb.position.set(hgt / 2, -th * (0.2 + i * 0.3), -L * 0.04); g.add(rb); }
    g.userData = { L, th, hgt };
    return g;
  }
  buildPSU(p, cs) {
    const g = new THREE.Group(), W = Math.min(mm(150), mm(cs.w) * 0.72), D = mm(Math.min(160, cs.d * 0.36)), H = mm(86);
    g.add(box(W, H, D, M.metal('#171c26', 0.45, 0.8), 0.2));
    const fan = fanMesh(Math.min(W, D) * 0.38, '#9aa6b8'); fan.rotation.x = Math.PI / 2; fan.position.y = -H / 2 - 0.05; g.add(fan); this.addFan(fan, g, 3);
    const lab = plane(D * 0.5, H * 0.4, textTexture(p.watt + ' W', 256, 96, 52, '#e6edf8', '#171c26', 700)); lab.position.x = W / 2 + 0.03; lab.rotation.y = Math.PI / 2; g.add(lab);
    g.userData = { W, H, D };
    return g;
  }
  buildStorage(s) {
    const g = new THREE.Group();
    if (s.type === 'NVMe SSD') { g.add(box(0.35, mm(80), mm(22), M.plastic('#14181f', 0.5))); const l = plane(mm(70), mm(18), textTexture(s.brand + ' ' + (s.gb >= 1000 ? s.gb / 1000 + 'TB' : s.gb + 'GB'), 256, 64, 28, '#e6edf8', '#1b2230')); l.rotation.y = Math.PI / 2; l.position.x = 0.2; g.add(l); }
    else {
      const hdd = s.type === 'HDD', d = box(mm(hdd ? 26 : 10), mm(hdd ? 100 : 70), mm(hdd ? 147 : 100), M.metal(hdd ? '#9aa6b8' : '#232a36', 0.4, 0.9), 0.3); g.add(d);
      const l = plane(mm(hdd ? 92 : 64), mm(hdd ? 60 : 40), textTexture(s.brand + '\n' + s.type + ' ' + s.gb, 256, 128, 24, '#e6edf8', hdd ? '#1e2a3d' : '#12161e')); l.rotation.y = Math.PI / 2; l.position.x = mm(hdd ? 13.2 : 5.2); g.add(l);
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
    if (!this.caseG) return;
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
  addRadiator(cooler, k, to, delay, quiet) {
    const ud = this.caseG.userData, n = Math.round(k.rad / 120), rl = mm(k.rad), rw = mm(120), rt = mm(27), col = colOf(k.brand);
    const rad = new THREE.Group();
    rad.add(box(rw, rt, rl, M.metal('#1a1f29', 0.45, 0.8)));
    for (let i = 0; i < n; i++) { const f = fanMesh(mm(58), col); f.rotation.x = Math.PI / 2; f.position.set(0, -rt / 2 - 0.1, -rl / 2 + rw / 2 + i * rw); rad.add(f); this.addFan(f, cooler, 5 + i); }
    const rp = new THREE.Vector3(ud.trayX + rw / 2 + mm(18), ud.H / 2 - rt / 2 - 0.8, -ud.D / 2 + rl / 2 + mm(12));
    this.root.add(rad); this.anim(rad, rp.clone().add(new THREE.Vector3(0, 30, 0)), rp, 0.7, null, delay);
    cooler.userData.rad = rad;
    const bgp = this.boardG.position, loc = p => p.clone().sub(bgp);
    const sp = to.clone();                                           // pompa (anakart yerel)
    for (const sgn of [-1, 1]) {
      const a = new THREE.Vector3(sp.x + mm(22), sp.y + sgn * mm(14), sp.z), endW = new THREE.Vector3(rp.x, rp.y - rt / 2, rp.z + sgn * (rl / 2 - mm(14))), b = loc(endW);
      const m = new THREE.Vector3(a.x + mm(40), (a.y + b.y) / 2, (a.z + b.z) / 2);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, b]), 28, mm(4.5), 8), M.plastic('#0d0f13', 0.6)); cooler.add(tube);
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
    const sleeve = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.1 });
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
    if (o.userData && o.userData.rad) { this.root.remove(o.userData.rad); }
    this.dropFans(o); this.anims = this.anims.filter(a => a.obj !== o && !(o.children && o.children.includes(a.obj)));
    delete this.parts[kind]; this.cableG.clear();
    if (kind === 'board') { for (const k of ['cpu', 'ram', 'gpu', 'cooler']) { if (this.parts[k]) { this.dropFans(this.parts[k]); delete this.parts[k]; } } this.boardG = null; }
  }
  remove(kind) {
    delete this.sel[kind];
    if (kind === 'cs') { this.cableG.clear(); this.root.clear(); this.parts = {}; this.fans = []; this.anims = []; this.caseG = null; this.boardG = null; this.setBad([]); this.frame(null); return; }
    this.removePart(kind);
  }
  rebuildAll(cs, opts) {
    this.cableG.clear(); this.root.clear(); this.fans = []; this.anims = []; this.parts = {}; this.boardG = null;
    const g = this.buildCase(cs); this.caseG = g; this.root.add(g); this.parts.cs = g; this.frame(cs);
    this.anim(g, new THREE.Vector3(0, mm(cs.h) * 0.8 + 14, 0), new THREE.Vector3(0, 0, 0), 0.7, () => { if (!opts.quiet) this.sfx && this.sfx('case'); });
    const keep = ['board', 'psu', 'cpu', 'ram', 'gpu', 'cooler', 'storage'];
    for (const k of keep) if (this.sel[k]) this.place(k, this.sel[k], { quiet: true, delay: 0.55 });
  }
  setBad(kinds) {
    for (const h of this.badHelpers) { this.scene.remove(h); h.geometry.dispose(); }
    this.badHelpers = [];
    for (const k of kinds) { const o = this.parts[k]; if (!o) continue; const h = new THREE.BoxHelper(o, 0xff3040); this.scene.add(h); this.badHelpers.push(h); }
  }
  reset() { this.sel = {}; this.remove('cs'); }
  dispose() { this.renderer.setAnimationLoop(null); removeEventListener('resize', this._rz); this.renderer.dispose(); }
}
