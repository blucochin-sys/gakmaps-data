/* GakMaps Donanım: üç boyutlu telefon (v19). Tamamen kodla çizilir; gerçek bir cihazın birebir kopyası değildir. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const PAL = [['#1d4ed8', '#7c3aed'], ['#0f766e', '#22d3ee'], ['#be123c', '#f97316'], ['#334155', '#94a3b8'], ['#4d7c0f', '#a3e635'], ['#a21caf', '#f472b6'], ['#0c4a6e', '#38bdf8'], ['#1f2937', '#6b7280']];

function screenTex(model, verdict, w = 540, h = 1170) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a1a38'); g.addColorStop(1, '#050a14'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  // temsilî hava haritası: renk lekeleri
  const blobs = [[0.3, 0.38, 0.32, 'rgba(56,189,248,.55)'], [0.7, 0.48, 0.28, 'rgba(52,211,153,.45)'], [0.45, 0.62, 0.3, 'rgba(250,204,21,.38)'], [0.78, 0.3, 0.22, 'rgba(244,114,182,.38)'], [0.25, 0.7, 0.2, 'rgba(168,85,247,.4)']];
  for (const [bx, by, br, col] of blobs) { const r = x.createRadialGradient(bx * w, by * h, 0, bx * w, by * h, br * w); r.addColorStop(0, col); r.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = r; x.fillRect(0, 0, w, h); }
  x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1.6; for (let i = 0; i < 14; i++) { x.beginPath(); const y0 = 260 + i * 52; x.moveTo(30, y0); for (let k = 0; k <= 8; k++) x.lineTo(30 + k * 60, y0 + Math.sin(k * 0.9 + i) * 16); x.stroke(); }
  x.fillStyle = 'rgba(5,10,20,.78)'; x.fillRect(0, 0, w, 170); x.fillStyle = '#eef3fb'; x.font = '700 40px "Segoe UI",Arial,sans-serif'; x.fillText('GakMaps', 34, 100);
  x.font = '500 24px "Segoe UI",Arial,sans-serif'; x.fillStyle = '#9fb0cc'; x.fillText(String(model).slice(0, 26), 34, 140);
  x.fillStyle = 'rgba(8,14,26,.92)'; x.fillRect(0, h - 250, w, 250);
  x.fillStyle = verdict ? (verdict.ok ? '#34d399' : '#fbbf24') : '#6b7a92'; x.font = '800 54px "Segoe UI",Arial,sans-serif'; x.fillText(verdict ? (verdict.ok ? 'Akıcı Mod' : 'Lite Mod') : 'Model seç', 34, h - 150);
  x.font = '500 26px "Segoe UI",Arial,sans-serif'; x.fillStyle = '#b6c3da'; x.fillText(verdict ? (verdict.ok ? 'Bu cihazda rahat çalışır' : 'Bu cihazda hafif görünüm') : 'Listeden bir telefon seç', 34, h - 100);
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(w / 2 - 70, h - 28, 140, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function backTex(brand, model, c1, c2, w = 540, h = 1100) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const s = x.createLinearGradient(0, 0, w, 0); s.addColorStop(0, 'rgba(255,255,255,.0)'); s.addColorStop(.5, 'rgba(255,255,255,.14)'); s.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = s; x.save(); x.translate(w / 2, h / 2); x.rotate(-.5); x.fillRect(-w, -90, w * 2, 180); x.restore();
  x.fillStyle = 'rgba(255,255,255,.88)'; x.font = '800 54px "Segoe UI",Arial,sans-serif'; x.textAlign = 'center'; x.fillText(String(brand).toUpperCase().split('').join(' '), w / 2, h - 170);
  x.font = '500 30px "Segoe UI",Arial,sans-serif'; x.fillStyle = 'rgba(255,255,255,.7)'; x.fillText(String(model).slice(0, 26), w / 2, h - 120);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class PhoneViewer {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true }); this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#070b14');
    const pm = new THREE.PMREMGenerator(this.r); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 1.4;
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100); this.cam.position.set(0, 0.1, 15);
    this.ctl = new OrbitControls(this.cam, canvas); this.ctl.enableDamping = true; this.ctl.enablePan = false; this.ctl.minDistance = 7; this.ctl.maxDistance = 24;
    this.ctl.addEventListener('start', () => { this.auto = false; });
    const key = new THREE.DirectionalLight('#ffffff', 2); key.position.set(4, 6, 8); this.scene.add(key);
    const rim = new THREE.PointLight('#38bdf8', 60, 40); rim.position.set(-6, 2, -4); this.scene.add(rim);
    const rim2 = new THREE.PointLight('#a855f7', 50, 40); rim2.position.set(6, -3, -3); this.scene.add(rim2);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ color: '#0b1220', roughness: .85, metalness: .2 })); this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -4.4; this.scene.add(this.floor);
    this.holder = new THREE.Group(); this.scene.add(this.holder); this.auto = true; this.t0 = performance.now(); this.pop = 1;
    this.resize(); addEventListener('resize', this._rz = () => this.resize());
    this.show({ brand: 'GakMaps', model: 'Model seç', ram: 4, year: 2020 }, null);
    this.r.setAnimationLoop(() => this.tick());
  }
  resize() { const c = this.r.domElement, w = c.clientWidth || 600, h = c.clientHeight || 500; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  tick() {
    const now = performance.now(), dt = Math.min((now - this.t0) / 1000, 0.05); this.t0 = now;
    if (this.auto) this.holder.rotation.y += dt * 0.5;
    if (this.pop < 1) { this.pop = Math.min(1, this.pop + dt * 2.4); const e = 1 - Math.pow(1 - this.pop, 3), k = 0.82 + 0.18 * e; this.holder.scale.setScalar(k); this.holder.position.y = (1 - e) * 1.2; }
    this.ctl.update(); this.r.render(this.scene, this.cam);
  }
  flip() { this.auto = false; this.holder.rotation.y = Math.abs(Math.cos(this.holder.rotation.y)) > 0.7 && Math.cos(this.holder.rotation.y) > 0 ? Math.PI : 0; }
  show(p, verdict) {
    this.holder.clear(); const hs = hash(p.brand + p.model), pal = PAL[hs % PAL.length], modern = p.year >= 2020, tall = p.year >= 2019 ? 1.0 : 0.86;
    const W = 3.3, H = 6.9 * (modern ? 1 : 0.94), D = 0.36;
    const frameCol = ['#cfd5df', '#2a2f3a', '#b9a58a', '#8a95a8'][hs % 4];
    const body = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 6, 0.42), new THREE.MeshStandardMaterial({ color: frameCol, metalness: 0.85, roughness: 0.28 })); this.holder.add(body);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, H - 0.12), new THREE.MeshPhysicalMaterial({ map: backTex(p.brand, p.model, pal[0], pal[1]), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }));
    back.position.z = -D / 2 - 0.004; back.rotation.y = Math.PI; this.holder.add(back);
    const sw = W - (modern ? 0.2 : 0.3), sh = H - (modern ? 0.24 : 0.9 * 1.0);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: screenTex(p.model, verdict) })); scr.position.z = D / 2 + 0.004; this.holder.add(scr);
    const bez = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.1, H - 0.1), new THREE.MeshStandardMaterial({ color: '#04060a', roughness: 0.3 })); bez.position.z = D / 2 + 0.002; this.holder.add(bez);
    if (modern) { const hole = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), new THREE.MeshBasicMaterial({ color: '#000' })); hole.position.set(0, sh / 2 - 0.2, D / 2 + 0.008); this.holder.add(hole); }
    else { const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.07), new THREE.MeshBasicMaterial({ color: '#1b212c' })); sp.position.set(0, H / 2 - 0.34, D / 2 + 0.008); this.holder.add(sp); const btn = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: '#10151d' })); btn.position.set(0, -H / 2 + 0.3, D / 2 + 0.008); this.holder.add(btn); }
    // kamera adası (arka yüz): lens sayısı ve yerleşim markadan türer
    const lens = 1 + (hs >> 4) % 3 + (p.year >= 2021 ? 1 : 0), isl = new THREE.Group(); isl.position.set(0, H / 2 - 0.95, -D / 2 - 0.02); this.holder.add(isl);
    const side = (hs >> 8) % 2 === 0;
    const plate = new THREE.Mesh(new RoundedBoxGeometry(side ? 1.15 : 2.0, side ? 0.5 + 0.55 * Math.ceil(lens / 2) : 1.15, 0.1, 4, 0.18), new THREE.MeshPhysicalMaterial({ color: '#10141b', roughness: 0.25, clearcoat: 1 }));
    plate.position.x = side ? -W / 2 + 0.85 : 0; isl.add(plate);
    for (let i = 0; i < lens; i++) {
      const px = side ? -W / 2 + 0.85 + (i % 2 ? 0.28 : -0.28) : (-0.55 + (i % 3) * 0.55), py = side ? 0.22 * (Math.ceil(lens / 2) - 1) - Math.floor(i / 2) * 0.55 : (i >= 3 ? -0.27 : 0.14);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 32), new THREE.MeshStandardMaterial({ color: '#aeb7c6', metalness: 0.9, roughness: 0.25 })); ring.rotation.x = Math.PI / 2; ring.position.set(px, py, -0.1); isl.add(ring);
      const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.14, 32), new THREE.MeshPhysicalMaterial({ color: '#05070c', roughness: 0.05, metalness: 0.4, clearcoat: 1 })); gl.rotation.x = Math.PI / 2; gl.position.set(px, py, -0.11); isl.add(gl);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), new THREE.MeshBasicMaterial({ color: '#3b5cff' })); dot.position.set(px - 0.04, py + 0.04, -0.185); dot.rotation.y = Math.PI; isl.add(dot);
    }
    const fl = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), new THREE.MeshBasicMaterial({ color: '#fff3c4' })); fl.position.set(side ? -W / 2 + 1.25 : 0.95, side ? 0.2 : 0.3, -0.06); fl.rotation.y = Math.PI; isl.add(fl);
    // tuşlar ve alt kenar
    const btnM = new THREE.MeshStandardMaterial({ color: frameCol, metalness: 0.9, roughness: 0.3 });
    const mk = (y, hh) => { const b = new THREE.Mesh(new RoundedBoxGeometry(0.1, hh, 0.16, 2, 0.04), btnM); b.position.set(W / 2 + 0.02, y, 0); this.holder.add(b); };
    mk(1.4, 0.9); mk(0.2, 0.55); mk(-0.6, 0.55);
    const port = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.03, 0.12, 2, 0.04), new THREE.MeshBasicMaterial({ color: '#05070c' })); port.position.set(0, -H / 2 - 0.002, 0); this.holder.add(port);
    this.holder.rotation.y = 0.5; this.pop = 0; this.auto = true;
  }
  dispose() { this.r.setAnimationLoop(null); removeEventListener('resize', this._rz); this.r.dispose(); }
}
