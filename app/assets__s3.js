/* GakMaps canlı 3B hava sahnesi (v36 motoru; site sürüm etiketi değişmez). Arka plan video dosyası değildir: kent, arazi, gökyüzü ve hava tarayıcıda gerçek zamanlı çizilir;
   bu yüzden her kent her havaya ve saate uyar, içinde gezilebilir. FcBg ile aynı arayüz: set(o), start(), stop(), destroy(), robotHit(x, y). */
import * as THREE from './s3-three.js';
import { U, Mats, loadTrees, K, hs, clamp, lerp, smooth, rng } from './s3-mat.js';
import { Sky, Post, Water, Rain, Bolt, tornado } from './s3-sky.js';
import { Kit } from './s3-parts.js';
import { city, land, family, CITY_PROFILES } from './s3-world.js';
import { FcBg, WX } from './fc-bg.js';

/* hava → gökyüzü. cov örtü, den yoğunluk, lum gökyüzü parlaklığı, dk kararma, fog görüş */
const W = {
  gunesli: { cov: .30, den: 2.6, sun: 1, lum: 1, dk: 0, cir: .25, fog: .00016 }, parcali: { cov: .50, den: 3, sun: .92, lum: 1, dk: .04, cir: .4, fog: .00018 },
  cokbulutlu: { cov: .74, den: 3.6, sun: 0, lum: .8, dk: .2, fog: .00026 }, bulutlu: { cov: .92, den: 4, sun: 0, lum: .62, dk: .38, fog: .00032 }, kara: { cov: 1.02, den: 5, sun: 0, lum: .34, dk: .8, bank: .9, fog: .00036 },
  yagmur: { cov: 1, den: 4, sun: 0, lum: .40, dk: .6, bank: .45, fog: .0010, wet: .85, rain: .42 }, saganak: { cov: 1.04, den: 5, sun: 0, lum: .28, dk: .8, bank: .8, fog: .0018, wet: 1, rain: 1 },
  gokgurultulu: { cov: 1.05, den: 5, sun: 0, lum: .19, dk: .9, bank: 1, fog: .0014, wet: 1, rain: .9, bolt: .55 }, firtinali: { cov: 1.05, den: 5, sun: 0, lum: .18, dk: .92, bank: 1, fog: .0013, wet: 1, rain: .75, bolt: .3, wind: 1 },
  ruzgarli: { cov: .55, den: 3.2, sun: .7, lum: .9, dk: .1, cir: .5, fog: .0002, wind: .85 },
  karlakarisik: { cov: 1, den: 4, sun: 0, lum: .46, dk: .45, bank: .25, fog: .0016, wet: .8, snow: .32, rain: .3, sno: .3 }, sulukar: { cov: 1, den: 4, sun: 0, lum: .5, dk: .4, bank: .2, fog: .0018, wet: .6, snow: .55, rain: .14, sno: .5 },
  kar: { cov: 1, den: 4, sun: 0, lum: .66, dk: .22, fog: .0022, wet: .15, snow: 1, sno: .85 }, dolu: { cov: 1.04, den: 5, sun: 0, lum: .22, dk: .88, bank: 1, fog: .0012, wet: .9, snow: .18, rain: .35, hail: .4, bolt: .25 },
  donanyagmur: { cov: 1, den: 4, sun: 0, lum: .48, dk: .42, bank: .2, fog: .0013, wet: 1, snow: .22, rain: .4, ice: .8 }, yagisayaz: { cov: .8, den: 3.6, sun: 0, lum: .62, dk: .28, fog: .0010, wet: .5, snow: .2, rain: .12, sno: .15, ice: .7 },
  hortum: { cov: 1.05, den: 5, sun: 0, lum: .24, dk: .86, bank: 1, fog: .0007, wet: .8, rain: .2, wind: .9, bolt: .3, tor: 1 }, kasirga: { cov: 1.06, den: 5, sun: 0, lum: .22, dk: .88, bank: .75, fog: .0030, wet: 1, rain: 1, wind: 1.3, bolt: .12 },
  buztaneleri: { cov: 1, den: 4, sun: 0, lum: .5, dk: .4, bank: .2, fog: .0014, wet: .6, snow: .3, hail: .7, ice: .4 }
};
const AL = { firtina: 'gokgurultulu', cokruzgarli: 'firtinali', dolu2: 'dolu' };
export const SKINDS = Object.keys(W), KNAME = k => (WX[k] || {}).n || k;
const BIOME = { izmir: 'med', istanbul: 'green', ankara: 'dry', marmara: 'green', karadeniz: 'green', ege: 'med', akdeniz: 'med', icanadolu: 'dry', dogu: 'dry', guneydogu: 'dry', polar: 'polar', desert: 'desert', mountain: 'alp', rainforest: 'rain', steppe: 'dry', tropical: 'trop', temperate: 'green' };
const MUSLIM = 'TR AZ PK BD ID IR IQ SA EG DZ MA TN LY JO SY AE KW QA OM YE AF UZ TM TJ KG KZ BA XK SO SD MR NE ML SN GM'.split(' ');
const URBAN = new Set(['buyuksehir', 'sehir', 'kent']);
/* küçük robot, eski 2B çizimle ayrı bir şeffaf katmanda durur */
class Robot extends FcBg { constructor(cv) { super(cv); } build() { const o = this.o, k = AL[o.kind] || o.kind; this.wx = WX[k] || WX.parcali; this.u = Math.min(this.H / 100, this.W / 90); this.night = !!o.night; this.S = { wind: clamp(Math.max((o.gust || 0) / 75, this.wx.wind || 0), 0, 1.25) }; this.bot = this.bot || { blink: 3, bl: 0 }; } frame(dt) { this.t += dt; const c = this.ctx; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.W, this.H); this.drawRobot(c, this.t); } set(o) { this.o = o; this.build(); if (o.robot === false) { this.stop(); this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); } else this.start(); } }

const hemiC = S => { if (S.night > .7) return [.62, .74, 1]; const a = S.top.map((q, i) => q + S.hor[i] * 1.2), m = Math.max(...a, 1e-4); return a.map(q => lerp(q / m, .92, .45)); };
export class Scene3D {
  constructor(cv, opt = {}) {
    this.cv = cv; this.o = null; const nav = navigator, small = Math.min(screen.width, screen.height) < 820 && matchMedia('(pointer:coarse)').matches; this.low = opt.low ?? (small || (nav.deviceMemory || 8) <= 3 || (nav.hardwareConcurrency || 8) <= 2);
    const r = this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', alpha: false }); if (!r.capabilities.isWebGL2 || !(r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'))) { r.dispose(); throw new Error('WebGL2 HDR yok'); }
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = true;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.FogExp2(0x888888, .0003); this.cam = new THREE.PerspectiveCamera(42, 1, .15, 9000);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; const s = this.sun.shadow, q = this.low ? 85 : 165; s.mapSize.setScalar(this.low ? 1024 : 3072); Object.assign(s.camera, { left: -q, right: q, top: q, bottom: -q, near: 10, far: 1500 }); s.bias = -.00025; s.normalBias = this.low ? .5 : .22; this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x555555, .3); this.scene.add(this.hemi);
    this.mats = new Mats(this.low); this.sky = new Sky(this.low); this.post = new Post(this.sky.tri); this.water = new Water(this.low); this.rain = new Rain(); this.snowP = new Rain(); this.bolt = new Bolt(); this.tor = null; this.scene.add(this.rain.mesh, this.snowP.mesh, this.bolt.mesh); this.pm = new THREE.PMREMGenerator(r);
    this.t = 0; this.world = null; this.cur = null; this.tgt = null; this.walk = null; this.run = false; this.scale = Math.min(devicePixelRatio || 1, this.low ? 1 : 1.5); this.ms = 16; this.q = 0; this.cache = null; this.shPos = new THREE.Vector3(1e9, 0, 0); this.fl = 0; this.nextBolt = 2; this.vs = 0; this.seq = 0; this.onBolt = null;
    this.rm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.rc = document.createElement('canvas'); this.rc.id = 'fcRobot'; this.rc.setAttribute('aria-hidden', 'true'); cv.after(this.rc); this.robot = new Robot(this.rc);
    this._rs = () => { clearTimeout(this._rt); this._rt = setTimeout(() => this.size(), 100); }; addEventListener('resize', this._rs); this._vis = () => { document.hidden ? this.stop() : this.o && this.start(); }; document.addEventListener('visibilitychange', this._vis);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.fail('context'); }); this.size();
  }
  fail(why) { if (this.dead) return; this.dead = true; this.stop(); this.onFail?.(why); }
  size() { const w = Math.max(320, innerWidth), h = Math.max(320, innerHeight); this.W = w; this.H = h; this.r.setPixelRatio(1); const a = Math.round(w * this.scale), b = Math.round(h * this.scale); this.r.setSize(a, b, false); this.post.size(a, b, this.low ? 0 : 4); this.pw = a; this.ph = b; this.lens(); if (!this.run && this.world) this.frame(0); }
  lens() { const c = this.cam, a = this.W / this.H, wk = this.walk, base = wk ? 62 : this.world?.cam.fov || 42; c.aspect = a; c.fov = a < 1 ? Math.min(80, 2 * Math.atan(Math.tan(base * Math.PI / 360) * Math.min(1.75, 1 / Math.pow(a, .62))) * 180 / Math.PI) : base; if (!wk && this.W > 900) c.setViewOffset(this.W, this.H, -this.W * .15, 0, this.W, this.H); else c.clearViewOffset(); c.updateProjectionMatrix(); }
  robotHit(x, y) { return !this.walk && this.robot.robotHit(x, y); }
  /* ---------- sahne ---------- */
  async set(o) {
    this.o = o; this.robot.set(o); const my = ++this.seq, key = [o.settle, o.big?.name || '', o.name, o.water || ''].join('|');
    if (key !== this.key) {
      const first = !this.world; this.cv.style.opacity = 0; const [T] = await Promise.all([loadTrees(), new Promise(f => setTimeout(f, first ? 0 : 260))]); if (my !== this.seq || this.dead) return; await new Promise(f => setTimeout(f, 20)); if (my !== this.seq) return;
      try { this.build(o, T); } catch (e) { console.warn('3B sahne', e); this.fail(e); return; } this.key = key; await Promise.race([Promise.all(this.mats.pending), new Promise(f => setTimeout(f, 6000))]); if (my !== this.seq) return; this.cur = null;
    }
    this.weather(this.o); this.start(); requestAnimationFrame(() => { this.cv.style.opacity = 1; });
  }
  build(o, T) {
    if (this.world) { this.scene.remove(this.world.group); this.world.group.traverse(m => { if (m.isMesh) { if (!m.userData.keep && !Object.values(T).some(q => q.b === m.geometry || q.l === m.geometry)) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); } }); if (this.water.mesh) this.scene.remove(this.water.mesh); this.water.mesh = null; }
    const st = o.settle || 'kent', big = o.big, cp = big && CITY_PROFILES[big.name] || null, biome = BIOME[o.region] || 'green', fam = cp?.g || family(o.cc, o.lat || 0, o.lon || 0), mos = MUSLIM.includes(String(o.cc || '').toUpperCase()) || (!o.cc && /^(izmir|istanbul|ankara|marmara|karadeniz|ege|akdeniz|icanadolu|dogu|guneydogu)$/.test(o.region || '')); const k = new Kit(this.mats, T, this.low, hs((o.name || '') + '|' + st)); let w; const bh = { alp: [1.1, 'snow'], med: [.5, 'med'], dry: [.4, 'dry'], desert: [.25, 'dry'], polar: [.6, 'snow'], rain: [.5, 'green'], trop: [.4, 'green'], green: [.3, 'green'] }[biome];
    const water = o.water ? { sea: 'sea', lake: 'lake', river: 'river' }[o.water] : null, veg = biome === 'trop' || biome === 'rain' ? ['palm', 'ash'] : biome === 'polar' ? ['pine'] : null;
    if (st === 'buyuksehir') w = city(k, { fam, lm: cp?.lm || 'skyline', dt: cp?.dt, hill: cp ? cp.hill : bh[0], ht: cp ? cp.ht : bh[1], water, biome, veg });
    else if (st === 'sehir') w = city(k, { fam, lm: null, dt: 20, fk: .85, faith: mos ? 'mosque' : 'church', hill: bh[0], ht: bh[1], water, biome, veg }); else if (st === 'kent') w = city(k, { fam, lm: null, dt: 7, fk: .6, faith: mos ? 'mosque' : 'church', hill: bh[0], ht: bh[1], water, biome, veg });
    else w = land(k, st, { fam, biome, mosque: mos, cc: o.cc });
    w.group = k.finish(); w.ticks = k.ticks; w.tuft = k.tuft; w.grass = k.grass; w.urban = URBAN.has(st); w.beam = k.beam; this.world = w; this.scene.add(w.group); this.grid(k.solid);
    if (w.water) { const q = w.water, u = this.water.u; this.scene.add(this.water.set(q.g, q.y)); const d = K(q.deep), s = K(q.shal); u.uDeep.value.set(...d); u.uShal.value.set(...s); u.uAmp.value = this.wAmp = q.amp; u.uShore.value.set(...(q.shore ? [q.shore[0] + 11, 0, 1, .035] : [0, 0, 0, 0])); }
    const st0 = w.start; this.pl = { x: st0[0], z: st0[1], yaw: st0[2], pitch: .04, y: w.h(st0[0], st0[1]) }; if (this.walk) this.enter(); this.shPos.set(1e9, 0, 0); this.lens();
  }
  grid(L) { const g = this.sg = new Map(); L.forEach(b => { for (let i = Math.floor(b[0] / 24); i <= Math.floor(b[1] / 24); i++) for (let j = Math.floor(b[2] / 24); j <= Math.floor(b[3] / 24); j++) { const k = i + ',' + j; g.has(k) ? g.get(k).push(b) : g.set(k, [b]); } }); }
  hit(x, z, y) { const R = .38, L = this.sg.get(Math.floor(x / 24) + ',' + Math.floor(z / 24)); if (L) for (const b of L) if (x > b[0] - R && x < b[1] + R && z > b[2] - R && z < b[3] + R && y < b[4]) return true; const B = this.world.bound; if (x < B[0] || x > B[1] || z < B[2] || z > B[3]) return true; const l = this.world.lvl; return l != null && this.world.h(x, z) < l - .75; }
  /* ---------- hava ---------- */
  state(o) {
    const k = AL[o.kind] || o.kind, w = W[k] || W.parcali, urban = this.world.urban, S = {}; let el; const R = Math.PI / 180;
    if (o.el != null) el = o.el; else { const h = o.night ? (o.hour != null && (o.hour < 7 || o.hour > 17) ? o.hour : 0) : o.hour != null ? o.hour : 13, doy = o.doy || 172, dec = -23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365), la = clamp(o.lat ?? 39, -64, 64); el = Math.asin(Math.sin(la * R) * Math.sin(dec * R) + Math.cos(la * R) * Math.cos(dec * R) * Math.cos((h - 12.4) * 15 * R)) / R; if (o.night) el = Math.min(el, -14); else el = Math.max(el, 5); }
    const hour = o.hour ?? 13, d = smooth(-7, 9, el), gold = d * (1 - smooth(5, 24, el)), ng = 1 - smooth(-10, -1, el), f = w.sun > 0 ? 1 : 0, lum = w.lum;
    let az = (hour <= 12.4 ? lerp(52, 156, clamp((hour - 5) / 7.4, 0, 1)) : 0) * R; if (hour > 12.4) az = lerp(-156, -50, Math.pow(clamp((hour - 12.4) / 7.5, 0, 1), 1.3)) * R; const e2 = Math.max(el, 3.2) * R; S.sd = [Math.sin(az) * Math.cos(e2), Math.sin(e2), -Math.cos(az) * Math.cos(e2)];
    const mix3 = (a, b, t) => a.map((q, i) => lerp(q, b[i], t)), mul = (a, m) => a.map(q => q * m);
    let sc = mix3([1, .93, .82], [1, .52, .22], gold), top = mix3([.085, .23, .60], [.13, .21, .46], gold), hor = mix3([.50, .68, .92], [.98, .55, .30], gold * .92), cl = mix3([1.18, 1.18, 1.2], [1.35, .82, .52], gold), cd = mix3([.36, .42, .53], [.34, .28, .36], gold);
    const g = lum; const gy = mix3([.66, .72, .80], [.62, .64, .68], w.dk); if (!f) { top = mul(gy, g * .8); hor = mul(gy, g * 1.1); cl = mul([1, 1.03, 1.08], g * 1.25 + .10); cd = mul([.44, .49, .58], g * (1 - w.dk * .62)); } else { top = mul(top, .7 + .3 * lum); }
    if (w.bank) hor = mul(hor, 1 - .62 * w.bank); if (k === 'hortum' || k === 'dolu') { hor = [hor[0] * .95, hor[1] * 1.08, hor[2] * .86]; cl = [cl[0] * .94, cl[1] * 1.05, cl[2] * .86]; }
    const glow = urban ? [.070, .054, .044] : [.010, .013, .020], nT = [.0035, .0062, .0155], nH = f ? mix3([.013, .019, .036], glow, .55) : mul(glow, .8), nC = urban ? [.085, .070, .062] : [.020, .024, .034], nD = mul(nC, .3), dm = o2 => o2 * (1 - w.dk * .5);
    S.top = mix3(mul(nT, f ? 1 : .6), top, d); S.hor = mix3(mul(nH, w.bank ? 1 - .75 * w.bank : 1), hor, d); S.cl = mix3(mul(nC, dm(1)), cl, d); S.cd = mix3(mul(nD, dm(1)), cd, d); S.sc = mul(sc, d); S.gnd = mul(mix3([.004, .004, .005], [.20, .19, .17], d), f ? 1 : lum * .9 + .02);
    S.sunV = w.sun * smooth(-4, 2, el); S.sun = w.sun * 5.6 * smooth(-1, 12, el) + (ng > .5 && f ? .16 * (w.sun) : 0); S.sunc = ng > .5 ? [.62, .74, 1] : sc; if (ng > .5) S.sd = [.36 / 1.0, .36, -.86]; S.amb = lerp(urban ? .46 : .30, f ? .62 : (urban ? .42 : .75) + lum * 2.3, d); S.env = 1; S.cov = w.cov; S.den = w.den; S.dk = w.dk; S.bank = w.bank || 0; S.star = ng * clamp(1.15 - w.cov * 1.25, 0, 1) * (f ? 1 : .0); S.cir = (w.cir || 0) * lerp(.12, 1, d);
    const wind = clamp(Math.max((o.gust || o.wind || 10) / 80, w.wind || 0), .06, 1.35); S.wind = wind; S.spd = 6 + wind * 46; S.fog = w.fog * this.world.fog * (urban ? 1.15 : 1); S.night = ng; S.lit = ng > .5 ? (hour >= 0 && hour < 5 ? .13 : .30) : clamp(.01 + Math.max(0, .45 - lum) * .5 + gold * .16, 0, .24); S.lamp = Math.max(ng, smooth(.3, .17, lum) * .6, gold * .3); S.wet = Math.max(w.wet || 0, o.wet || 0); S.rip = w.rain ? clamp(w.rain * 1.5, .3, 1) : 0; let sn = w.snow || 0; if (!w.snow && (o.snowCm || 0) >= 2 && (o.tempC ?? 5) < 1.5) sn = .7; S.snow = sn; S.ice = w.ice || 0;
    S.rain = w.rain || 0; S.sno = w.sno || 0; S.hail = w.hail || 0; S.bolt = w.bolt || 0; S.tor = w.tor || 0; S.wave = clamp((w.wind || 0) * 1.1 + (w.bank || 0) * .35, 0, 1.4); S.ex = lerp(lerp(1.9, 1.05, smooth(.1, .75, lum)), 2.6, ng); if (f) S.ex = lerp(1.0, 2.5, ng); S.ex = lerp(S.ex, S.ex * 1.12, gold); if (/orman/.test(o.settle || '')) S.ex *= f ? 1.15 : 1.7; S.sat = f ? 1.07 : lerp(.8, .96, lum); S.lum = lerp(.05, f ? 1 : Math.max(lum, .1), d); S.bl = lerp(.09, .17, Math.max(ng, S.lamp * .6)); S.blk = w.bank ? w.bank * .85 : 0; return S;
  }
  weather(o, ease = 0) { if (!this.world) return; this.o = { ...this.o, ...o }; this.tgt = this.state(this.o); this.ease = ease; if (!this.cur || !ease) { this.cur = structuredClone(this.tgt); this.apply(this.cur, true); } else this.envT = 0; if (o.kind) this.robot.o && this.robot.set({ ...this.robot.o, kind: o.kind, night: this.tgt.night > .5 }); }
  apply(S, env) {
    const u = this.sky.u, v = (a, b) => a.value.set(...b), n3 = b => new THREE.Vector3(...b); v(u.uTop, S.top); v(u.uHor, S.hor); v(u.uGnd, S.gnd); v(u.uSunC, S.sc); v(u.uCl, S.cl); v(u.uCd, S.cd); const sd = n3(S.sd).normalize(); u.uSun.value.copy(sd); u.uSunV.value = S.sunV; u.uCov.value = S.cov; u.uDen.value = S.den; u.uDark.value = S.dk; u.uBank.value = S.bank; u.uStar.value = S.star; u.uSpd.value = S.spd; u.uCir.value = S.cir;
    this.sd = sd; if (this.world.grass) this.world.grass.visible = S.snow < .65; this.sun.color.setRGB(...S.sunc); this.sun.intensity = S.sun; this.sun.visible = S.sun > .02; this.hc = hemiC(S); this.hemi.color.setRGB(...this.hc); this.hemi.groundColor.setRGB(...S.gnd.map(q => q * 1.6 + .12)); this.hemi.intensity = S.amb;
    const fc = S.hor.map(q => q * (1 - S.blk)); this.fogc = fc; this.scene.fog.color.setRGB(...fc); this.scene.fog.density = S.fog; U.uWind.value = S.wind; U.uNight.value = S.night; U.uLit.value = S.lit; U.uLamp.value = S.lamp * .55; U.uFlood.value.w = this.world.urban ? S.lamp * .34 : 0; U.uWet.value = S.wet; U.uRip.value = S.rip; U.uSnow.value = S.snow;
    const gl = (k, a) => { const m = this.mats.m[k]; if (m) m.color.setRGB(...a); }; gl('glowL', [.5 + 7 * S.lamp, .45 + 4.9 * S.lamp, .38 + 2.7 * S.lamp]); gl('glowC', [.35 + 5 * S.lamp, .35 + 5 * S.lamp, .35 + 5 * S.lamp]); gl('glowW', S.night > .3 ? [2.6, 2.1, 1.3] : [S.lum, S.lum, S.lum]); gl('glow', [.4 + S.night * 1.6, .4 + S.night * 1.6, .4 + S.night * 1.6]);
    const q = this.water.u; q.uSunD.value.copy(sd); v(q.uSunCol, S.sunc.map(c => c * S.sun * 1.6)); v(q.uHz, S.hor); v(q.uZen, S.top); v(q.uFogC, fc); q.uFogD.value = S.fog; q.uAmp.value = (this.wAmp || 1) * (.8 + S.wind * .9 + S.wave * 1.5); q.uFoam.value = S.wave; q.uIce.value = S.ice * .6; q.uAmb.value = S.lum * 1.1;
    this.rain.set(S.hail > .02 ? 2 : 0, S.hail > .02 ? S.hail * .16 : S.rain, S.wind, this.low, S.lum, S.night); this.snowP.set(S.hail > .02 && S.rain > .02 ? 0 : 1, S.hail > .02 ? S.rain : S.sno, S.wind, this.low, S.lum, S.night);
    if (S.tor > .3 && !this.tor) { this.tor = tornado(); this.scene.add(this.tor); } if (this.tor) { this.tor.visible = S.tor > .3; const t = this.tor.userData.u; v(t.uC, S.cl.map(c => c * .62)); v(t.uD, S.cd.map(c => c * .28)); v(t.uFogC, fc); t.uFogD.value = S.fog * .7; }
    const f = this.post.fin.uniforms; f.ex.value = S.ex; f.sat.value = S.sat; f.bl.value = S.bl; if (env) this.env();
  }
  env() { const d = this.sky.dome; d.visible = true; const fl = this.sky.u.uFl.value; this.sky.u.uFl.value = 0; const rt = this.pm.fromScene(this.sky.envS, 0, .1, 100); this.sky.u.uFl.value = fl; this.envRT?.dispose(); this.envRT = rt; this.scene.environment = rt.texture; this.scene.environmentIntensity = 1; this.r.shadowMap.needsUpdate = true; this.shPos.set(1e9, 0, 0); }
  /* ---------- döngü ---------- */
  start() { if (this.run || this.dead || document.hidden || !this.world) return; this.run = true; this.last = performance.now(); let slow = 0, n = 0, acc = 0; const loop = now => { if (!this.run) return; requestAnimationFrame(loop); const dt = (now - this.last) / 1000, cap = this.walk ? 0 : this.low ? 1 / 32 : 1 / 45; if (dt < cap - .004) return; this.last = now; this.frame(Math.min(dt, .1)); acc += Math.min(dt, .5); n++; if (n === 8 && acc / n > .42 && ++this.vs > 1) return this.fail('çok yavaş'); if (n >= 24 || n === 8 && acc / n > .2) { const a = acc / n; n = 0; acc = 0; this.fps = 1 / a; if (a > 1 / 24 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .82); this.size(); slow = 0; } else if (a > 1 / 9 && ++slow > 3) this.fail('yavaş'); } if (this.rm && !this.walk) this.stop(); }; requestAnimationFrame(loop); }
  stop() { this.run = false; }
  destroy() { this.stop(); this.robot.destroy(); this.rc.remove(); removeEventListener('resize', this._rs); document.removeEventListener('visibilitychange', this._vis); this.r.dispose(); }
  strike() { this.bolt.fire(this.cam); this.sky.u.uFlD.value.copy(this.bolt.dir); this.onBolt?.(this.bolt.dist); }
  frame(dt) {
    const w = this.world; if (!w || !this.cur) return; const c = this.cam, u = this.sky.u; this.t += dt; U.uT.value = this.t; u.uTime.value = this.t;
    if (this.ease && this.tgt) { const k = 1 - Math.exp(-dt / this.ease * 3.2); let m = 0; for (const q in this.tgt) { const a = this.cur[q], b = this.tgt[q]; if (Array.isArray(b)) for (let i = 0; i < b.length; i++) { m = Math.max(m, Math.abs(b[i] - a[i])); a[i] += (b[i] - a[i]) * k; } else { m = Math.max(m, Math.abs(b - a)); this.cur[q] = a + (b - a) * k; } } const done = m < .004; if (done) { this.cur = structuredClone(this.tgt); this.ease = 0; } this.envT = (this.envT || 0) + dt; const e = done || this.envT > .7; if (e) this.envT = 0; this.apply(this.cur, e); }
    if (this.walk) this.step(dt); else { const p = w.cam, t = this.t; c.position.set(p.p[0] + Math.sin(t * .07) * p.sway, p.p[1] + Math.sin(t * .11) * .35, p.p[2] + Math.sin(t * .05) * p.sway * .5); const dx = p.l[0] - c.position.x * .55, dz = p.l[2] - c.position.z, yw = Math.atan2(-dx, -dz); c.rotation.order = 'YXZ'; c.rotation.set((p.tilt || 0) + Math.sin(t * .09) * .006, yw, 0); }
    U.uCam.value.copy(c.position); c.updateMatrixWorld(true); w.tuft?.(c.position.x + (this.walk ? 0 : 0), c.position.z - (this.walk ? 0 : 14)); for (const f of w.ticks) f(dt);
    if (this.sun.visible) { const f = this.walk ? { x: this.pl.x, z: this.pl.z } : { x: 0, z: w.cam.p[2] - (this.low ? 60 : 118) }; if (Math.hypot(f.x - this.shPos.x, f.z - this.shPos.z) > 18) { this.shPos.set(f.x, 0, f.z); this.sun.target.position.set(f.x, 0, f.z); this.sun.position.set(f.x, 0, f.z).addScaledVector(this.sd, 700); this.sun.target.updateMatrixWorld(); this.sun.updateMatrixWorld(); this.r.shadowMap.needsUpdate = true; } }
    if (this.cur.bolt > .02 && dt) { this.nextBolt -= dt; if (this.nextBolt < 0) { this.strike(); this.nextBolt = (1.2 + Math.random() * 5) / (this.cur.bolt + .3); } } const fl = this.bolt.tick(dt); this.fl = fl; u.uFl.value = fl * .9; U.uFlash.value = fl; this.hemi.intensity = this.cur.amb + fl * .85; if (fl > 0) this.hemi.color.setRGB(.8, .86, 1); else this.hemi.color.setRGB(...this.hc); this.post.fin.uniforms.fl.value = fl; this.post.fin.uniforms.tm.value = (this.t * 60 | 0) % 97;
    if (this.tor?.visible) { const a = this.t * .012; this.tor.position.set(180 + Math.sin(a) * 160, 0, -880); }
    this.rain.tick(dt, c); this.snowP.tick(dt, c);
    const r = this.r, hs2 = this.low ? .4 : .5; r.autoClear = true; this.sky.render(r, c, Math.max(2, Math.round(this.pw * hs2)), Math.max(2, Math.round(this.ph * hs2)));
    if (this.water.mesh) this.water.mirror(r, this.scene, c, Math.round(this.pw * .5), Math.round(this.ph * .5), this.sky, [this.rain.mesh, this.snowP.mesh]);
    this.post.bg.uniforms.t.value = this.sky.rt.texture; r.setRenderTarget(this.post.rt); r.clear(); r.autoClear = false; this.post.pass(r, this.post.bg, this.post.rt); r.render(this.scene, c); r.autoClear = true; this.post.finish(r);
  }
  /* ---------- gezinti ---------- */
  enter() { this.walk = { f: 0, s: 0, run: 0, bob: 0, vy: 0, air: 0 }; const p = this.pl; for (let i = 0; i < 40 && this.hit(p.x, p.z, p.y); i++) { p.z += 1.5; p.x += i % 2 ? 1 : -1; } p.y = this.world.h(p.x, p.z); this.rc.style.display = 'none'; this.lens(); this.shPos.set(1e9, 0, 0); this.start(); }
  leave() { this.walk = null; this.rc.style.display = ''; this.lens(); this.shPos.set(1e9, 0, 0); }
  jump() { if (this.walk && !this.walk.air) { this.walk.vy = 4.6; this.walk.air = .001; } }
  look(dx, dy) { const p = this.pl; p.yaw -= dx; p.pitch = clamp(p.pitch - dy, -1.35, 1.4); }
  step(dt) {
    const p = this.pl, k = this.walk, sp = k.run ? 11 : 4.4, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), l = Math.max(1, Math.hypot(k.f, k.s)), push = this.cur.wind > .8 ? (this.cur.wind - .7) * .9 : 0, vx = (-sn * k.f + cs * k.s) / l * sp + push * Math.sin(this.t * .7), vz = (-cs * k.f - sn * k.s) / l * sp; const N = Math.ceil(Math.hypot(vx, vz) * dt / .3) || 1; for (let i = 0; i < N; i++) { const a = p.x + vx * dt / N, b = p.z + vz * dt / N; if (!this.hit(a, p.z, p.y)) p.x = a; if (!this.hit(p.x, b, p.y)) p.z = b; }
    const g = this.world.h(p.x, p.z); if (k.air) { k.air += dt; p.y += k.vy * dt; k.vy -= 12 * dt; if (p.y <= g) { p.y = g; k.air = 0; } } else p.y += (Math.max(g, p.y - 9 * dt) - p.y) * Math.min(1, dt * 12); const mv = Math.hypot(k.f, k.s) > .1 && !k.air; k.bob += mv ? dt * (k.run ? 13 : 8.4) : 0; const c = this.cam; c.rotation.order = 'YXZ'; c.position.set(p.x, p.y + 1.7 + (mv ? Math.sin(k.bob) * .035 : 0), p.z); c.rotation.set(p.pitch, p.yaw, this.cur.wind > .8 ? Math.sin(this.t * 2.3) * .004 * this.cur.wind : 0); }
}
void rng;
