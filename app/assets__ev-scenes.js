
/* ============ v12: Hava Olayları sahneleri (canvas ile üretilen sinematik döngüler) ============ */
const EvScenes = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0], TAU = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  function vignette(c, w, h, a) {
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .32, w / 2, h / 2, Math.max(w, h) * .78);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  function grain(c, w, h, n, a) { const k = Math.max(1, h / 360), m = Math.min(2600, Math.round(n * k * k * .8)), s = Math.max(1, k * .55); c.fillStyle = `rgba(255,255,255,${a})`; for (let i = 0; i < m; i++) c.fillRect(Math.random() * w, Math.random() * h, s, s); }
  function sky(c, w, h, stops, y1) { const g = c.createLinearGradient(0, 0, 0, y1 || h); stops.forEach(s => g.addColorStop(s[0], s[1])); c.fillStyle = g; c.fillRect(0, 0, w, h); }
  function skyline(n, base, hmax) { const a = []; let x = 0; while (x < 1.05) { const bw = rnd(.025, .07); a.push({ x, w: bw, h: rnd(.15, 1) * hmax }); x += bw + rnd(0, .01); } return a; }
  function drawSkyline(c, w, y, b, col, u) { c.fillStyle = col; for (const s of b) c.fillRect(s.x * w, y - s.h * u, s.w * w, s.h * u + 2); }
  function lightsMake(n, y0, y1) { const P = [[255, 190, 110], [255, 160, 90], [120, 190, 255], [255, 110, 140], [170, 255, 210]]; return Array.from({ length: n }, () => ({ x: rnd(.02, .98), y: rnd(y0, y1), r: rnd(.008, .035), c: pick(P), a: rnd(.3, .85), ph: rnd(0, 6) })); }
  function drawLights(c, w, h, L, t, k) {
    c.globalCompositeOperation = 'lighter';
    for (const l of L) {
      const r = l.r * h * 2.2, a = l.a * k * (.75 + .25 * Math.sin(t * 2 + l.ph)), x = l.x * w, y = l.y * h;
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${l.c[0]},${l.c[1]},${l.c[2]},${a})`); g.addColorStop(.35, `rgba(${l.c[0]},${l.c[1]},${l.c[2]},${a * .35})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.globalCompositeOperation = 'source-over';
  }
  function reflections(c, w, h, L, y, t, k) {
    c.globalCompositeOperation = 'lighter';
    for (const l of L) {
      const x = l.x * w, len = h * (.12 + l.r * 5), a = l.a * k * .22 * (.7 + .3 * Math.sin(t * 3 + l.ph));
      const g = c.createLinearGradient(0, y, 0, y + len); g.addColorStop(0, `rgba(${l.c[0]},${l.c[1]},${l.c[2]},${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x - l.r * h * .5, y, l.r * h, len);
    }
    c.globalCompositeOperation = 'source-over';
  }

  /* ---- Yağmur / karla karışık / sulu kar / donan yağmur (gece şehri, sinematik) ---- */
  function wetNight(o) {
    const bld = skyline(0, 0, 1), far = skyline(0, 0, .6), L = lightsMake(26, .5, .66);
    let drops = null, fl = [], splash = [], flash = 0, nextFlash = rnd(.8, 2.4), glaze = [];
    const init = (w, h) => {
      const u = h / 360; drops = [];
      [[o.n0, .5, 1.2, 640, .18, 26], [o.n1, .8, 1.6, 880, .3, 38], [o.n2, 1.2, 2.4, 1250, .55, 60]].forEach(([n, wd, wd2, v, a, len], layer) => {
        for (let i = 0; i < n; i++) drops.push({ x: rnd(-.1, 1.1) * w, y: rnd(0, 1) * h, v: v * u * rnd(.85, 1.15), len: len * u * rnd(.8, 1.2), w: rnd(wd, wd2) * Math.max(.7, u), a: a * rnd(.7, 1.1), layer });
      });
      fl = Array.from({ length: o.flakes || 0 }, () => ({ x: rnd(0, 1) * w, y: rnd(0, 1) * h, v: rnd(60, 130) * u, r: rnd(1.2, 3.2) * u, ph: rnd(0, 6), s: rnd(.6, 1.4) }));
      glaze = Array.from({ length: 14 }, () => ({ x: rnd(.04, .96), len: rnd(.03, .1), ph: rnd(0, 1) }));
    };
    return {
      draw(c, w, h, dt, t) {
        if (!drops) init(w, h);
        const u = h / 360, hy = h * .6;
        sky(c, w, h, o.sky, hy);
        drawSkyline(c, w, hy, far, o.far, 62 * u);
        drawSkyline(c, w, hy, bld, o.near, 96 * u);
        drawLights(c, w, h, L, t, o.lightK);
        const g = c.createLinearGradient(0, hy, 0, h); g.addColorStop(0, o.gr0); g.addColorStop(1, o.gr1); c.fillStyle = g; c.fillRect(0, hy, w, h - hy);
        reflections(c, w, h, L, hy, t, o.lightK);
        const wind = (o.wind || 0.12) * 160 * u;
        c.lineCap = 'round';
        for (const d of drops) {
          d.y += d.v * dt; d.x -= wind * dt * (d.layer + 1) * .5;
          if (d.y > h + d.len) { d.y = -d.len; d.x = rnd(-.1, 1.1) * w; if (d.layer === 2 && Math.random() < .5) splash.push({ x: rnd(0, w), y: rnd(hy + 14 * u, h - 4 * u), r: 1, a: .55 }); }
          const dx = -wind * (d.layer + 1) * .5 / d.v * d.len;
          c.strokeStyle = `rgba(${o.rain[0]},${o.rain[1]},${o.rain[2]},${d.a})`; c.lineWidth = d.w;
          c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + dx, d.y - d.len); c.stroke();
        }
        for (let i = splash.length - 1; i >= 0; i--) {
          const s = splash[i]; s.r += 30 * u * dt; s.a -= 1.7 * dt;
          if (s.a <= 0) { splash.splice(i, 1); continue; }
          c.strokeStyle = `rgba(${o.rain[0]},${o.rain[1]},${o.rain[2]},${s.a})`; c.lineWidth = 1; c.beginPath(); c.ellipse(s.x, s.y, s.r, s.r * .28, 0, 0, TAU); c.stroke();
        }
        if (splash.length > 220) splash.splice(0, 60);
        for (const f of fl) {
          f.y += f.v * dt; f.x += Math.sin(t * 1.6 * f.s + f.ph) * 22 * u * dt - wind * dt * .4;
          if (f.y > h) { f.y = -6; f.x = rnd(0, w); }
          const a = .85; c.fillStyle = o.flakeCol || `rgba(240,248,255,${a})`;
          c.beginPath(); c.ellipse(f.x, f.y, f.r * (o.slush ? 1.7 : 1), f.r * (o.slush ? 1.2 : 1), 0, 0, TAU); c.fill();
        }
        if (o.glaze) {                                                    // donan yağmur: tel/dal üzerinde büyüyen buz
          const p = clamp01(t / 3.6), y0 = h * .27;
          c.strokeStyle = 'rgba(8,12,18,.92)'; c.lineWidth = 3.2 * u; c.beginPath(); c.moveTo(-10, y0 + 12 * u); c.quadraticCurveTo(w * .5, y0 + 46 * u, w + 10, y0 + 10 * u); c.stroke();
          c.strokeStyle = `rgba(200,235,255,${.25 + .5 * p})`; c.lineWidth = (3.2 + 4 * p) * u; c.stroke();
          c.strokeStyle = `rgba(255,255,255,${.35 * p})`; c.lineWidth = 1.2 * u; c.beginPath(); c.moveTo(-10, y0 + 10 * u); c.quadraticCurveTo(w * .5, y0 + 43 * u, w + 10, y0 + 8 * u); c.stroke();
          for (const g2 of glaze) {
            const x = g2.x * w, yy = y0 + 12 * u + Math.sin(g2.x * Math.PI) * 33 * u, len = g2.len * h * 2 * clamp01(p * 1.3 - g2.ph * .5);
            if (len < 1) continue;
            const gg = c.createLinearGradient(0, yy, 0, yy + len); gg.addColorStop(0, 'rgba(230,246,255,.95)'); gg.addColorStop(1, 'rgba(160,210,245,.15)');
            c.fillStyle = gg; c.beginPath(); c.moveTo(x - 2.4 * u, yy + 2 * u); c.lineTo(x + 2.4 * u, yy + 2 * u); c.lineTo(x, yy + len); c.closePath(); c.fill();
          }
          c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(190,230,255,${.18 * p})`; c.fillRect(0, hy, w, h - hy); c.globalCompositeOperation = 'source-over';
        }
        nextFlash -= dt; if (o.flash && nextFlash <= 0) { flash = 1; nextFlash = rnd(1.4, 3.2); }
        if (flash > 0) { c.fillStyle = `rgba(200,215,255,${flash * .35})`; c.fillRect(0, 0, w, h); flash -= dt * 3.2; }
        vignette(c, w, h, .6); grain(c, w, h, 160, .05);
      }
    };
  }
  const clamp01 = v => Math.max(0, Math.min(1, v));

  /* ---- Kar: sakin, bokeh'li, rüzgârda salınan taneler ---- */
  function snowScene() {
    const L = lightsMake(16, .42, .6); let fl = null; const trees = Array.from({ length: 26 }, () => ({ x: rnd(-.02, 1.02), h: rnd(.12, .3), w: rnd(.03, .06) }));
    return {
      draw(c, w, h, dt, t) {
        const u = h / 360, hy = h * .62;
        if (!fl) { fl = []; [[170, .7, 1.6, 26], [120, 1.5, 3.2, 52], [40, 3.5, 7.5, 80]].forEach(([n, r0, r1, v], layer) => { for (let i = 0; i < n; i++) fl.push({ x: rnd(0, 1) * w, y: rnd(0, 1) * h, r: rnd(r0, r1) * u, v: v * u * rnd(.8, 1.2), ph: rnd(0, 6), layer, a: layer === 2 ? rnd(.25, .55) : rnd(.55, .95) }); }); }
        sky(c, w, h, [[0, '#0a1424'], [.55, '#27405e'], [1, '#6b84a2']], hy);
        drawLights(c, w, h, L, t, .55);
        c.fillStyle = '#0b1522'; for (const tr of trees) { const x = tr.x * w, bw = tr.w * w, bh = tr.h * h; c.beginPath(); c.moveTo(x - bw, hy + 4); c.lineTo(x, hy - bh); c.lineTo(x + bw, hy + 4); c.closePath(); c.fill(); }
        const g = c.createLinearGradient(0, hy, 0, h); g.addColorStop(0, '#c6d6ea'); g.addColorStop(1, '#6f86a6'); c.fillStyle = g; c.fillRect(0, hy, w, h - hy);
        c.globalCompositeOperation = 'lighter'; const lg = c.createRadialGradient(w * .5, hy + 10 * u, 0, w * .5, hy + 10 * u, w * .45); lg.addColorStop(0, 'rgba(255,200,130,.22)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = lg; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
        for (const f of fl) {
          f.y += f.v * dt; f.x += (Math.sin(t * .9 + f.ph) * 20 + 18) * u * dt * (f.layer === 2 ? .6 : 1);
          if (f.y > h + 10) { f.y = -10; f.x = rnd(-20, w); } if (f.x > w + 10) f.x = -10;
          const gr = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * (f.layer === 2 ? 2.2 : 1.4));
          gr.addColorStop(0, `rgba(255,255,255,${f.a})`); gr.addColorStop(f.layer === 2 ? .2 : .55, `rgba(240,248,255,${f.a * .7})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = gr; c.beginPath(); c.arc(f.x, f.y, f.r * (f.layer === 2 ? 2.2 : 1.4), 0, TAU); c.fill();
        }
        vignette(c, w, h, .5); grain(c, w, h, 120, .045);
      }
    };
  }

  /* ---- Dolu: ağır bulut, hızlı buz taneleri ve zıplamalar ---- */
  function hailScene() {
    let P = null, flash = 0, nf = rnd(.6, 1.6), bounce = [];
    return {
      draw(c, w, h, dt, t) {
        const u = h / 360, hy = h * .66;
        if (!P) P = Array.from({ length: 150 }, () => ({ x: rnd(0, 1) * w, y: rnd(-1, 1) * h, v: rnd(620, 980) * u, r: rnd(1.4, 4.2) * u, big: Math.random() < .06 }));
        sky(c, w, h, [[0, '#06080c'], [.4, '#1c2a24'], [1, '#4d5d52']], hy);
        c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const x = ((i * .21 + t * .012) % 1.3 - .15) * w, g = c.createRadialGradient(x, h * .12, 0, x, h * .12, w * .3); g.addColorStop(0, 'rgba(120,150,130,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, hy); } c.globalCompositeOperation = 'source-over';
        const gg = c.createLinearGradient(0, hy, 0, h); gg.addColorStop(0, '#273126'); gg.addColorStop(1, '#0a0f0a'); c.fillStyle = gg; c.fillRect(0, hy, w, h - hy);
        c.fillStyle = '#05080a'; for (let i = 0; i < 9; i++) { const x = (i / 8) * w, bh = (30 + ((i * 53) % 40)) * u; c.fillRect(x - 3 * u, hy - bh, 6 * u, bh); }
        for (const p of P) {
          p.y += p.v * dt; p.x -= 40 * u * dt;
          if (p.y > hy + rnd(8, h - hy - 6) * .9) { bounce.push({ x: p.x, y: p.y, vy: -p.v * .28, vx: rnd(-40, 40) * u, r: p.r, life: 1, hops: 0, gy: p.y }); p.y = rnd(-.4, 0) * h; p.x = rnd(0, 1.1) * w; }
          c.strokeStyle = 'rgba(225,240,250,.35)'; c.lineWidth = p.r * .8; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + 5 * u, p.y - 30 * u); c.stroke();
          c.fillStyle = p.big ? '#ffffff' : 'rgba(240,250,255,.95)'; c.beginPath(); c.arc(p.x, p.y, p.r * (p.big ? 1.9 : 1), 0, TAU); c.fill();
        }
        for (let i = bounce.length - 1; i >= 0; i--) {
          const b = bounce[i]; b.vy += 1500 * u * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.life -= dt * .9;
          if (b.y > b.gy) { b.y = b.gy; b.vy *= -.45; b.hops++; }
          if (b.life <= 0 || b.hops > 3) { bounce.splice(i, 1); continue; }
          c.fillStyle = `rgba(245,252,255,${Math.min(1, b.life * 1.5)})`; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill();
        }
        if (bounce.length > 260) bounce.splice(0, 80);
        nf -= dt; if (nf <= 0) { flash = 1; nf = rnd(1.2, 2.6); }
        if (flash > 0) { c.fillStyle = `rgba(210,235,225,${flash * .3})`; c.fillRect(0, 0, w, h); flash -= dt * 3; }
        vignette(c, w, h, .62); grain(c, w, h, 140, .05);
      }
    };
  }

  /* ---- Kasırga: dönen huni, enkaz ve şimşek ---- */
  function tornadoScene() {
    let deb = null, flash = 0, nf = rnd(.5, 1.5);
    return {
      draw(c, w, h, dt, t) {
        const u = h / 360, hy = h * .7;
        if (!deb) deb = Array.from({ length: 90 }, () => ({ a: rnd(0, TAU), hh: rnd(.05, 1), r: rnd(.15, 1), sp: rnd(1.5, 4), s: rnd(1, 3) }));
        sky(c, w, h, [[0, '#0a0f0c'], [.45, '#2c3f33'], [.8, '#6d7f62'], [1, '#8d9b74']], hy);
        c.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 9; i++) { const x = (i / 8) * w + Math.sin(t * .3 + i) * 20 * u, y = h * (.08 + (i % 3) * .06), g = c.createRadialGradient(x, y, 0, x, y, w * .32); g.addColorStop(0, 'rgba(10,16,12,.75)'); g.addColorStop(1, 'rgba(10,16,12,0)'); c.fillStyle = g; c.fillRect(0, 0, w, hy); }
        const gg = c.createLinearGradient(0, hy, 0, h); gg.addColorStop(0, '#4a4a2c'); gg.addColorStop(1, '#17180d'); c.fillStyle = gg; c.fillRect(0, hy, w, h - hy);
        const cx0 = w * (.5 + .07 * Math.sin(t * .6)), top = h * .16, bot = hy + 6 * u, segs = 36;
        for (let k = 0; k < 14; k++) {                                                          // huninin bağlandığı duvar bulutu
          const ax = cx0 + Math.sin(t * .35 + k * 1.7) * w * .34, ay = top - 6 * u + Math.cos(t * .4 + k) * 12 * u, rx = w * (.22 + .05 * Math.sin(k)), ry = h * (.07 + .02 * Math.cos(k * 2));
          const cg = c.createRadialGradient(ax, ay, 0, ax, ay, rx); cg.addColorStop(0, 'rgba(8,12,10,.85)'); cg.addColorStop(.6, 'rgba(18,26,20,.5)'); cg.addColorStop(1, 'rgba(18,26,20,0)');
          c.fillStyle = cg; c.beginPath(); c.ellipse(ax, ay, rx, ry * 2.2, 0, 0, TAU); c.fill();
        }
        for (let s = 0; s < segs; s++) {                                                       // huni: üstten alta yığılan dönen elipsler
          const f = s / (segs - 1), y = mix(top, bot, f), rw = mix(w * .2, w * .022, Math.pow(f, 1.4)) * (1 + .08 * Math.sin(t * 2 + s)), x = cx0 + Math.sin(f * 3.2 + t * .8) * w * .035 * (1 - f * .4);
          const g = c.createLinearGradient(x - rw, 0, x + rw, 0), a = .9; g.addColorStop(0, `rgba(30,36,30,${a})`); g.addColorStop(.35 + .2 * Math.sin(t * 5 + s), `rgba(120,128,112,${a})`); g.addColorStop(1, `rgba(18,22,18,${a})`);
          c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rw, Math.max(2, rw * .12), 0, 0, TAU); c.fill();
        }
        c.strokeStyle = 'rgba(200,205,190,.12)'; c.lineWidth = 1.2 * u;
        for (let k = 0; k < 22; k++) { const f = (k / 22 + t * .55) % 1, y = mix(top, bot, f), rw = mix(w * .2, w * .022, Math.pow(f, 1.4)), x = cx0 + Math.sin(f * 3.2 + t * .8) * w * .035 * (1 - f * .4); c.beginPath(); c.ellipse(x, y, rw * .92, rw * .12, 0, .1, Math.PI - .1); c.stroke(); }
        for (const d of deb) {                                                                   // dönen enkaz
          d.a += d.sp * dt * (1.4 - d.hh * .6); const f = d.hh, y = mix(top, bot, f), rw = mix(w * .2, w * .022, Math.pow(f, 1.4)) * (.9 + d.r * .5), x = cx0 + Math.sin(f * 3.2 + t * .8) * w * .035 * (1 - f * .4) + Math.cos(d.a) * rw, yy = y + Math.sin(d.a) * rw * .12;
          const front = Math.sin(d.a) > 0; c.fillStyle = front ? 'rgba(20,18,12,.95)' : 'rgba(40,40,30,.7)'; c.fillRect(x, yy, d.s * u * (front ? 1.4 : 1), d.s * u * .8);
        }
        const dg = c.createRadialGradient(cx0, bot, 0, cx0, bot, w * .26); dg.addColorStop(0, 'rgba(120,108,70,.75)'); dg.addColorStop(1, 'rgba(90,80,50,0)'); c.fillStyle = dg; c.beginPath(); c.ellipse(cx0, bot, w * .26, 40 * u, 0, 0, TAU); c.fill();
        c.fillStyle = '#07090a'; for (let i = 0; i < 7; i++) { const x = (i / 6) * w * 1.05 - 8, bh = 44 * u; c.fillRect(x, hy - bh, 2.4 * u, bh); c.fillRect(x - 8 * u, hy - bh + 4 * u, 18 * u, 1.6 * u); }
        nf -= dt; if (nf <= 0) { flash = 1; nf = rnd(1, 2.4); }
        if (flash > 0) { c.fillStyle = `rgba(215,235,205,${flash * .32})`; c.fillRect(0, 0, w, h); flash -= dt * 3.4; }
        vignette(c, w, h, .6); grain(c, w, h, 160, .05);
      }
    };
  }

  /* ============ v14: ortak yardımcılar (önbellekli arka planlar, yumuşak lekeler) ============ */
  function mkCache(k, fn) {
    return { cv: null, w: 0, h: 0, get(w, h) {
      if (this.cv && this.w === w && this.h === h) return this.cv;
      const cw = Math.max(2, Math.round(w * k)), ch = Math.max(2, Math.round(h * k));
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const g = cv.getContext('2d'); g.scale(cw / w, ch / h); fn(g, w, h);
      this.cv = cv; this.w = w; this.h = h; return cv;
    } };
  }
  const _blobs = {};
  function blobTex(col) {
    col = col || '255,255,255'; if (_blobs[col]) return _blobs[col];
    const s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(.4, `rgba(${col},.55)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, s, s); return (_blobs[col] = cv);
  }
  function blob(c, col, x, y, r, a) { c.globalAlpha = a; c.drawImage(blobTex(col), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
  function bolt(x0, y0, y1, w, h) {                                    // dallı yıldırım yolu
    const pts = [[x0, y0]]; let x = x0, y = y0; const n = 15, dy = (y1 - y0) / n, drift = rnd(-.09, .09) * w / n;
    for (let i = 0; i < n; i++) { x += drift + rnd(-.035, .035) * w; y += dy * rnd(.7, 1.3); pts.push([x, Math.min(y, y1)]); }
    const br = [];
    for (let k = 0; k < 4; k++) {
      const i = 3 + ((Math.random() * 9) | 0); let bx = pts[i][0], by = pts[i][1]; const dir = Math.random() < .5 ? -1 : 1, p = [[bx, by]];
      for (let j = 0; j < 6; j++) { bx += dir * rnd(.008, .03) * w; by += rnd(.015, .04) * h; p.push([bx, by]); }
      br.push(p);
    }
    return { pts, br };
  }
  function strokePts(c, pts) { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke(); }
  function drawBolt(c, b, a, u) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    const pass = [[9 * u, `rgba(150,175,255,${.14 * a})`, 1], [3.6 * u, `rgba(200,215,255,${.55 * a})`, 1], [1.3 * u, `rgba(255,255,255,${a})`, 1]];
    for (const [lw, col] of pass) { c.strokeStyle = col; c.lineWidth = lw; strokePts(c, b.pts); c.lineWidth = lw * .55; for (const p of b.br) strokePts(c, p); }
  }

  /* ---- Kasırga: denizin üzerinde, kıyı şehrinden bakış (göz duvarı, spiral bantlar, dalgalar, rüzgârda eğilen palmiyeler) ---- */
  function hurricaneScene() {
    let rain = null, debris = null, caps = null, plumes = [], bolts = [], flash = 0, nextBolt = rnd(.5, 1.2), nextPlume = 1, beacons = [];
    const EX = .56, YH = .54, YS = .84;                                   // fırtına merkezi, ufuk ve kıyı çizgisi
    const wallPath = (g, ex, yh, w, h, spread, tall, seed) => {          // karnabahar kenarlı kule bulut silüeti
      const pts = []; const ph = [seed, seed * 1.7, seed * 2.9];
      for (let x = ex - spread; x <= ex + spread; x += w * .004) { const q = (x - ex) / spread, prof = Math.exp(-q * q * 2.1); pts.push([x, yh - (h * .06 + tall * prof) + (Math.sin(x * .011 + ph[0]) * .5 + Math.sin(x * .027 + ph[1]) * .3 + Math.sin(x * .061 + ph[2]) * .2) * h * .035 * (.3 + prof)]); }
      g.beginPath(); g.moveTo(pts[0][0], yh); for (const p of pts) g.lineTo(p[0], p[1]); g.lineTo(pts[pts.length - 1][0], yh); g.closePath(); return pts;
    };
    const skyC = mkCache(.5, (g, w, h) => {
      const u = h / 360, yh = h * YH, ex = w * EX; let gr;
      sky(g, w, h, [[0, '#18222d'], [.3, '#38454f'], [.52, '#788184'], [.62, '#a8a590'], [.7, '#cbb68e']], yh);
      gr = g.createRadialGradient(w * .1, yh, 0, w * .1, yh, w * .5); gr.addColorStop(0, 'rgba(255,184,100,.75)'); gr.addColorStop(.4, 'rgba(226,140,76,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, yh);
      g.lineCap = 'round';                                               // cirrus perdesi: merkezden dönerek yayılan çizgiler
      for (let i = 0; i < 150; i++) {
        const a0 = rnd(Math.PI * 1.02, Math.PI * 1.98), r1 = rnd(.2, 1.0), curl = rnd(.6, 1.3), steps = 12, dark = Math.random() < .45; g.beginPath();
        for (let s = 0; s <= steps; s++) { const f = s / steps, r = (.06 + f * r1) * w, a = a0 + curl * f * f; const px = ex + Math.cos(a) * r, py = yh + Math.sin(a) * r * .55; if (s) g.lineTo(px, py); else g.moveTo(px, py); }
        g.strokeStyle = dark ? `rgba(20,26,34,${rnd(.05, .14)})` : `rgba(206,206,198,${rnd(.04, .13)})`; g.lineWidth = rnd(2, 8) * u; g.stroke();
      }
      for (let k = 0; k < 4; k++) {                                       // dış yağmur bantları: ufuk boyunca uzanan koyu şeritler
        const yb = yh - (3 + k * 6) * u, ww = w * (.62 - k * .09); g.fillStyle = `rgba(14,20,27,${.55 - k * .08})`; g.beginPath(); g.moveTo(ex - ww * 1.2, yh); g.quadraticCurveTo(ex - ww * .4, yb - 8 * u, ex + ww, yb); g.lineTo(ex + ww, yh); g.closePath(); g.fill();
      }
      const puffs = [];                                                   // göz duvarı: üst üste binen kule bulutlar (karnabahar kenar)
      const tower = (cx, tall, rad, spread) => { let y = yh + rad * .3; while (y > yh - tall) { const f = (yh - y) / tall, r = rad * (1 - .55 * f) * rnd(.75, 1.15); puffs.push({ x: cx + rnd(-1, 1) * spread * (1 - f * .3) + Math.sin(f * 7 + cx) * rad * .25, y, r }); y -= r * rnd(.35, .6); } };
      for (let i = 0; i < 22; i++) { const q = rnd(-1, 1), prof = Math.exp(-q * q * 1.3); tower(ex + q * w * .42, h * (.07 + .42 * prof * rnd(.6, 1)), h * rnd(.055, .1), h * .05); }
      for (let x = ex - w * .5; x < ex + w * .5; x += w * .035) { const q = (x - ex) / (w * .5); tower(x, h * (.06 + .1 * Math.exp(-q * q * 2)), h * rnd(.07, .11), h * .03); }
      tower(ex - w * .05, h * .5, h * .11, h * .06); tower(ex + w * .06, h * .47, h * .105, h * .06); tower(ex, h * .52, h * .12, h * .05);
      puffs.sort((p1, p2) => p1.y - p2.y);
      for (const p of puffs) {                                            // 1) açık kenar kabarcığı (gün batımından gelen ışık sol üstten)
        const lx = p.x - p.r * .22, ly = p.y - p.r * .3; gr = g.createRadialGradient(lx, ly, 0, lx, ly, p.r * 1.05); gr.addColorStop(0, 'rgba(120,124,128,.5)'); gr.addColorStop(.7, 'rgba(96,102,108,.3)'); gr.addColorStop(1, 'rgba(90,96,100,0)'); g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, p.r * 1.05, 0, TAU); g.fill();
      }
      for (const p of puffs) {                                            // 2) koyu gövde
        gr = g.createRadialGradient(p.x, p.y + p.r * .1, 0, p.x, p.y + p.r * .1, p.r * .95); gr.addColorStop(0, 'rgba(7,10,14,.97)'); gr.addColorStop(.7, 'rgba(10,14,19,.9)'); gr.addColorStop(1, 'rgba(12,17,22,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y + p.r * .1, p.r * .95, 0, TAU); g.fill();
      }
      gr = g.createLinearGradient(0, yh - h * .1, 0, yh); gr.addColorStop(0, 'rgba(60,64,66,0)'); gr.addColorStop(1, 'rgba(78,82,82,.55)'); g.fillStyle = gr; g.fillRect(ex - w * .5, yh - h * .1, w, h * .1);          // taban: yağış sisi
      for (let i = 0; i < 40; i++) { const x = ex + rnd(-.4, .4) * w, ww = rnd(.012, .05) * w, y0 = yh - rnd(.04, .2) * h; gr = g.createLinearGradient(0, y0, 0, yh); gr.addColorStop(0, 'rgba(120,128,132,0)'); gr.addColorStop(1, `rgba(150,156,156,${rnd(.06, .16)})`); g.fillStyle = gr; g.fillRect(x, y0, ww, yh - y0); }         // yağmur perdeleri
      gr = g.createLinearGradient(0, yh, 0, h * YS); gr.addColorStop(0, '#59605a'); gr.addColorStop(.25, '#2b3739'); gr.addColorStop(1, '#091014'); g.fillStyle = gr; g.fillRect(0, yh, w, h * YS - yh);
      gr = g.createRadialGradient(w * .12, yh + 2 * u, 0, w * .12, yh + 2 * u, w * .4); gr.addColorStop(0, 'rgba(240,170,96,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.translate(0, yh); g.scale(1, .2); g.translate(0, -yh - 2 * u); g.fillStyle = gr; g.fillRect(0, yh - w * .5, w, w); g.restore();
    });
    const fgC = mkCache(.75, (g, w, h) => {
      const u = h / 360, ys = h * YS; beacons = [];
      const bl = [], addB = (x0, x1, hmin, hmax) => { let x = x0; while (x < x1) { const bw = rnd(.03, .055) * w, bh = rnd(hmin, hmax) * h; bl.push({ x, bw, bh }); x += bw + rnd(0, .005) * w; } };
      addB(-.01 * w, .2 * w, .16, .4); addB(.9 * w, 1.01 * w, .12, .26);
      for (const b of bl) {
        const gr = g.createLinearGradient(b.x, 0, b.x + b.bw, 0); gr.addColorStop(0, '#0a0f15'); gr.addColorStop(1, '#04070a'); g.fillStyle = gr; g.fillRect(b.x, ys - b.bh, b.bw, b.bh + 3 * u);
        const cw = 5.5 * u, ch = 7.5 * u; for (let yy = ys - b.bh + 6 * u; yy < ys - 10 * u; yy += ch) for (let xx = b.x + 3 * u; xx < b.x + b.bw - 4 * u; xx += cw) {
          if (Math.random() < .34) { g.fillStyle = Math.random() < .86 ? `rgba(255,${190 + (Math.random() * 40) | 0},${110 + (Math.random() * 50) | 0},${rnd(.55, .95)})` : 'rgba(170,215,255,.8)'; g.fillRect(xx, yy, cw * .62, ch * .55); }
        }
        if (Math.random() < .5) { g.fillStyle = '#05080b'; g.fillRect(b.x + b.bw * .5 - .6 * u, ys - b.bh - 14 * u, 1.2 * u, 14 * u); beacons.push([b.x + b.bw * .5, ys - b.bh - 14 * u]); }
      }
      g.fillStyle = '#2b333a'; g.fillRect(0, ys, w, 6 * u); g.fillStyle = '#4a545d'; g.fillRect(0, ys, w, 1.6 * u);
      const pg = g.createLinearGradient(0, ys + 6 * u, 0, h); pg.addColorStop(0, '#1a2128'); pg.addColorStop(.4, '#0d1217'); pg.addColorStop(1, '#05080b'); g.fillStyle = pg; g.fillRect(0, ys + 6 * u, w, h - ys);
      g.fillStyle = 'rgba(190,210,225,.06)'; for (let i = 0; i < 6; i++) g.fillRect(0, ys + (12 + i * 11) * u, w, 1.2 * u);
      g.strokeStyle = '#06090c'; g.lineWidth = 1.6 * u; g.beginPath(); g.moveTo(0, ys - 8 * u); g.lineTo(w, ys - 8 * u); g.stroke();
      g.fillStyle = '#06090c'; for (let x = 0; x < w; x += 20 * u) g.fillRect(x, ys - 8 * u, 1.6 * u, 9 * u);
      for (const lx of [.36, .72]) { const x = lx * w; g.strokeStyle = '#05080b'; g.lineWidth = 2.4 * u; g.beginPath(); g.moveTo(x, ys + 16 * u); g.lineTo(x, ys - 62 * u); g.quadraticCurveTo(x, ys - 72 * u, x + 12 * u, ys - 72 * u); g.stroke(); g.fillStyle = '#05080b'; g.fillRect(x + 8 * u, ys - 73.5 * u, 10 * u, 3 * u); }
    });
    function palm(c, w, h, x, s, ph, t, u) {
      const base = h * YS + 40 * u, H = h * .4 * s, lean = .05 * w * s, sway = Math.sin(t * 2.3 + ph) * .01 * w, cx = x * w + lean + sway * 1.2, cy = base - H;
      c.fillStyle = '#04070a'; c.beginPath(); c.moveTo(x * w - 4 * u * s, base); c.quadraticCurveTo(x * w + lean * .15 + sway * .2, base - H * .55, cx - 2 * u * s, cy); c.lineTo(cx + 2 * u * s, cy); c.quadraticCurveTo(x * w + lean * .15 + sway * .2 + 5 * u * s, base - H * .55, x * w + 4 * u * s, base); c.closePath(); c.fill();
      const n = 15, L = H * .56;
      for (let k = 0; k < n; k++) {
        const a = -Math.PI * (.99 - .98 * (k / (n - 1))), dx = Math.cos(a), dy = Math.sin(a), wind = .62 + .16 * Math.sin(t * 5.4 + k * 1.3 + ph), droop = .8 + .12 * Math.sin(t * 3.3 + k) + Math.abs(dx) * .15, len = L * (.8 + .25 * Math.sin(k * 1.9 + 1));
        const P = [], N = 10; for (let j = 0; j <= N; j++) { const f = j / N; P.push([cx + len * (dx * f + wind * f * f), cy + len * (dy * f + droop * f * f)]); }
        const left = [], right = [], Wm = len * .05;
        for (let j = 0; j <= N; j++) {
          const p0 = P[Math.max(0, j - 1)], p1 = P[Math.min(N, j + 1)], tx = p1[0] - p0[0], ty = p1[1] - p0[1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl, f = j / N, hw = Wm * Math.pow(Math.sin(Math.PI * (.05 + f * .92)), .7) * (1 + .5 * (j % 2));
          left.push([P[j][0] + nx * hw, P[j][1] + ny * hw]); right.push([P[j][0] - nx * hw, P[j][1] - ny * hw]);
        }
        c.beginPath(); c.moveTo(left[0][0], left[0][1]); for (let j = 1; j <= N; j++) c.lineTo(left[j][0], left[j][1]); for (let j = N; j >= 0; j--) c.lineTo(right[j][0], right[j][1]); c.closePath(); c.fill();
      }
    }
    return {
      poke() { nextBolt = 0; },
      draw(c, w, h, dt, t) {
        const u = h / 360, yh = h * YH, ys = h * YS, ex = w * EX;
        if (!rain) {
          rain = Array.from({ length: 460 }, (_, i) => ({ x: rnd(-.2, 1.1) * w, y: rnd(0, 1) * h, v: (i % 3 ? 820 : 1120) * u * rnd(.85, 1.15), len: (i % 3 ? 18 : 30) * u * rnd(.8, 1.2), l: i % 3 ? 0 : 1 }));
          debris = Array.from({ length: 16 }, () => ({ x: rnd(0, 1) * w, y: rnd(.45, .85) * h, v: rnd(500, 900) * u, ph: rnd(0, 6), s: rnd(1.4, 3.4) * u }));
          caps = Array.from({ length: 170 }, () => ({ x: rnd(-.1, 1.1) * w, f: rnd(.04, 1), life: rnd(0, 1), sp: rnd(.35, .8) }));
        }
        c.drawImage(skyC.get(w, h), 0, 0, w, h);
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 5; i++) { const x = ((i * .27 + t * .018) % 1.5 - .25) * w; const gr = c.createLinearGradient(x - w * .1, 0, x + w * .1, 0); gr.addColorStop(0, 'rgba(150,150,150,0)'); gr.addColorStop(.5, 'rgba(150,150,150,.05)'); gr.addColorStop(1, 'rgba(150,150,150,0)'); c.fillStyle = gr; c.fillRect(x - w * .1, 0, w * .2, yh); }
        c.globalCompositeOperation = 'source-over';
        for (let i = 0; i < 6; i++) {
          const x = ((i * .21 + t * .045) % 1.4 - .15) * w, tw = w * (.05 + .03 * Math.sin(i * 2)), top = yh - h * .24, sk = (ex - x) * -.1;
          const gr = c.createLinearGradient(0, top, 0, yh); gr.addColorStop(0, 'rgba(70,80,90,0)'); gr.addColorStop(.6, 'rgba(110,118,122,.14)'); gr.addColorStop(1, 'rgba(140,146,146,.22)');
          c.fillStyle = gr; c.beginPath(); c.moveTo(x, top); c.lineTo(x + tw, top); c.lineTo(x + tw + sk, yh); c.lineTo(x + sk, yh); c.closePath(); c.fill();
        }
        const N = 26;                                                       // deniz: gezen şişkinlik bantları + ince dalga çizgileri + köpük
        for (let i = 0; i < N; i++) {
          const f0 = i / N, f1 = (i + 1) / N, y0 = yh + (ys - yh) * Math.pow(f0, 1.8), y1 = yh + (ys - yh) * Math.pow(f1, 1.8);
          c.fillStyle = `rgba(210,222,226,${(.04 + .06 * f1) * (.5 + .5 * Math.sin(i * 1.1 - t * (1.3 + f1)))})`; c.fillRect(0, y0, w, y1 - y0 + 1);
        }
        c.lineCap = 'round';
        for (let i = 0; i < N; i++) {
          const f = (i + 1) / N, y0 = yh + (ys - yh) * Math.pow(f, 1.8), amp = (.3 + 5.4 * Math.pow(f, 1.6)) * u, lam = (14 + 120 * Math.pow(f, 1.2)) * u, sp = 1.5 + f * 1.3, step = (5 + 14 * f) * u, ph = i * 1.37;
          c.strokeStyle = `rgba(190,205,210,${.04 + .12 * f})`; c.lineWidth = (.4 + 1.5 * f) * u; c.beginPath();
          for (let x = -step; x <= w + step; x += step) { const y = y0 + amp * (Math.sin(x / lam * TAU - t * sp + ph) + .55 * Math.sin(x / (lam * .43) * TAU - t * sp * 1.7 + ph * 2.1)); if (x <= -step) c.moveTo(x, y); else c.lineTo(x, y); }
          c.stroke();
        }
        c.strokeStyle = 'rgba(238,246,248,.7)'; c.beginPath();               // organik beyaz köpüklü tepeler
        for (const p of caps) {
          p.life += dt * p.sp; p.f += dt * .035 * p.sp; p.x += dt * 40 * u * p.f; if (p.life > 1 || p.f > 1 || p.x > w + 20) { p.life = 0; p.f = rnd(.04, .9); p.x = rnd(-.1, 1.1) * w; }
          const a = Math.sin(p.life * Math.PI), y = yh + (ys - yh) * Math.pow(p.f, 1.8), len = (3 + 34 * p.f) * u * (.6 + .6 * a);
          c.globalAlpha = a * (.25 + .6 * p.f); c.lineWidth = (.8 + 3 * p.f) * u * .8; c.moveTo(p.x, y); c.lineTo(p.x + len, y + .4 * u * p.f);
          if (c.globalAlpha > 0) { c.stroke(); c.beginPath(); }
        }
        c.globalAlpha = 1;
        c.drawImage(fgC.get(w, h), 0, 0, w, h);
        for (const bc of beacons) { const a = .5 + .5 * Math.sin(t * 3.2 + bc[0]); c.fillStyle = `rgba(255,60,50,${a})`; c.beginPath(); c.arc(bc[0], bc[1], 1.6 * u, 0, TAU); c.fill(); }
        c.globalCompositeOperation = 'lighter';
        for (const lx of [.36, .72]) {
          const x = lx * w + 15 * u, y = ys - 71 * u, fl = .78 + .22 * Math.sin(t * 9 + lx * 40), r = 60 * u;
          let gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,210,140,${.8 * fl})`); gr.addColorStop(.25, `rgba(255,180,100,${.28 * fl})`); gr.addColorStop(1, 'rgba(255,160,80,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
          c.save(); c.translate(x - 4 * u, ys + 26 * u); c.scale(1, .26); gr = c.createRadialGradient(0, 0, 0, 0, 0, 56 * u); gr.addColorStop(0, `rgba(255,190,110,${.34 * fl})`); gr.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = gr; c.fillRect(-56 * u, -56 * u, 112 * u, 112 * u); c.restore();
        }
        c.globalCompositeOperation = 'source-over';
        nextPlume -= dt; if (nextPlume <= 0) { nextPlume = rnd(.5, 1.4); const px = rnd(.24, .84) * w; for (let i = 0; i < 38; i++) plumes.push({ x: px + rnd(-14, 14) * u, y: ys + 2 * u, vx: rnd(10, 90) * u, vy: -rnd(90, 230) * u, r: rnd(1.4, 4.2) * u, a: rnd(.35, .8) }); }
        for (let i = plumes.length - 1; i >= 0; i--) {
          const p = plumes[i]; p.vy += 330 * u * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a -= dt * .9; if (p.a <= 0 || p.y > ys + 8 * u) { plumes.splice(i, 1); continue; }
          c.fillStyle = `rgba(230,240,246,${p.a * .8})`; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill();
        }
        palm(c, w, h, .035, .95, 0, t, u); palm(c, w, h, .125, .7, 1.7, t, u); palm(c, w, h, .96, .9, 3.1, t, u);
        c.lineCap = 'butt';
        const wx = 560 * u;
        for (let layer = 0; layer < 2; layer++) {
          c.strokeStyle = layer ? 'rgba(210,222,235,.26)' : 'rgba(190,204,216,.12)'; c.lineWidth = (layer ? 1.1 : .7) * u; c.beginPath();
          for (const d of rain) {
            if (d.l !== layer) continue;
            d.y += d.v * dt; d.x += wx * dt; if (d.y > h + d.len) { d.y = -d.len; d.x = rnd(-.45, 1.05) * w; } if (d.x > w + 40) d.x -= w * 1.5;
            c.moveTo(d.x, d.y); c.lineTo(d.x - wx / d.v * d.len, d.y - d.len);
          }
          c.stroke();
        }
        c.fillStyle = 'rgba(8,10,12,.8)';
        for (const d of debris) { d.x += d.v * dt; if (d.x > w + 10) { d.x = -10; d.y = rnd(.42, .9) * h; } const yy = d.y + Math.sin(t * 6 + d.ph) * 10 * u; c.save(); c.translate(d.x, yy); c.rotate(t * 5 + d.ph); c.fillRect(-d.s, -d.s * .35, d.s * 2, d.s * .7); c.restore(); }
        nextBolt -= dt; if (nextBolt <= 0) { nextBolt = rnd(1.1, 3); bolts.push({ b: bolt(ex + rnd(-.25, .25) * w, yh - rnd(.2, .3) * h, yh - rnd(0, .03) * h, w, h), life: .26 }); flash = 1; }
        for (let i = bolts.length - 1; i >= 0; i--) { const bt = bolts[i]; bt.life -= dt; if (bt.life <= 0) { bolts.splice(i, 1); continue; } drawBolt(c, bt.b, bt.life > .14 ? 1 : .35 + Math.random() * .5, u); }
        if (flash > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(150,170,225,${flash * .16})`; c.fillRect(0, 0, w, ys); const gr = c.createRadialGradient(ex, yh - h * .15, 0, ex, yh - h * .15, w * .5); gr.addColorStop(0, `rgba(200,215,255,${flash * .4})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; flash -= dt * 3.4; }
        vignette(c, w, h, .55); grain(c, w, h, 150, .05);
      }
    };
  }

  /* ---- Gökkuşağı: yağmur sonrası vadi, güneş solda arkamızda, sağda dinen sağanak ---- */
  function rainbowScene() {
    let drops = null, spark = null;
    const clouds = Array.from({ length: 8 }, () => ({ x: rnd(-.1, 1.1), y: rnd(.04, .32), s: rnd(.8, 1.6), v: rnd(.004, .014), a: rnd(.5, .9) }));
    const skyC = mkCache(.5, (g, w, h) => {
      const u = h / 360, yh = h * .66;
      sky(g, w, h, [[0, '#2f6aa8'], [.4, '#6aa3d0'], [.8, '#b9d6e2'], [1, '#e6eee8']], yh);
      let gr = g.createRadialGradient(w * .02, h * .02, 0, w * .02, h * .02, w * .7); gr.addColorStop(0, 'rgba(255,236,190,.28)'); gr.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {                                                                                  // sağda koyu yağmur bulutu
        const x = w * rnd(.58, 1.02), y = h * rnd(.02, .3), r = w * rnd(.07, .17); gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(52,66,88,.8)'); gr.addColorStop(.6, 'rgba(78,94,118,.5)'); gr.addColorStop(1, 'rgba(100,118,140,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
      for (let i = 0; i < 40; i++) { const x = w * rnd(.6, 1.0), top = h * rnd(.1, .3), ww = w * rnd(.004, .02); gr = g.createLinearGradient(0, top, 0, yh); gr.addColorStop(0, 'rgba(110,125,145,0)'); gr.addColorStop(1, `rgba(150,165,180,${rnd(.1, .22)})`); g.fillStyle = gr; g.fillRect(x, top, ww, yh - top); }
    });
    const bowC = mkCache(.6, (g, w, h) => {
      const u = h / 360, yh = h * .66, cx = w * .46, cy = yh + h * .24, R = h * .74, bw = h * .03;
      const COL = ['255,64,64', '255,150,46', '255,226,74', '90,225,96', '58,170,255', '86,92,255', '160,86,255'];
      g.lineCap = 'butt';
      g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = bw * 8; g.beginPath(); g.arc(cx, cy, R - bw * 3.5, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
      const R2 = R * 1.22, bw2 = bw * .8;                                                                           // ikinci yay: sönük, ters renk sırası, arada Alexander koyu bandı
      g.strokeStyle = 'rgba(28,52,84,.2)'; g.lineWidth = R2 - bw2 * 7 - R; g.beginPath(); g.arc(cx, cy, (R + R2 - bw2 * 7) / 2, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
      for (let i = 0; i < 7; i++) { g.strokeStyle = `rgba(${COL[6 - i]},.26)`; g.lineWidth = bw2 * 1.1; g.beginPath(); g.arc(cx, cy, R2 - (i + .5) * bw2, Math.PI * 1.02, Math.PI * 1.98); g.stroke(); }
      for (let i = 0; i < 7; i++) {
        const r = R - (i + .5) * bw;
        g.strokeStyle = `rgba(${COL[i]},.16)`; g.lineWidth = bw * 1.9; g.beginPath(); g.arc(cx, cy, r, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
        g.strokeStyle = `rgba(${COL[i]},.62)`; g.lineWidth = bw * 1.04; g.beginPath(); g.arc(cx, cy, r, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
      }
    });
    const landC = mkCache(.75, (g, w, h) => {
      const u = h / 360, yh = h * .66;
      const ridge = (base, amp, f1, f2, ph, c0, c1) => { const gr = g.createLinearGradient(0, base - amp * 2, 0, h); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, base + Math.sin(x / w * f1 + ph) * amp + Math.sin(x / w * f2 + ph * 2) * amp * .45); g.lineTo(w, h); g.closePath(); g.fill(); };
      ridge(yh - 4 * u, 14 * u, 7, 17, .6, '#8aa59a', '#5f8473');
      g.fillStyle = 'rgba(210,225,220,.16)'; g.fillRect(0, yh - 24 * u, w, 30 * u);
      ridge(yh + 14 * u, 15 * u, 5, 13, 2.1, '#5b8a5e', '#3d6a47');
      for (let i = 0; i < 7; i++) {                                                                                  // köy evleri
        const x = w * rnd(.1, .9), y = yh + rnd(10, 30) * u, bw = rnd(9, 15) * u; g.fillStyle = '#e8e0d0'; g.fillRect(x, y - bw * .7, bw, bw * .7); g.fillStyle = '#b8523d'; g.beginPath(); g.moveTo(x - 1.5 * u, y - bw * .7); g.lineTo(x + bw / 2, y - bw * 1.3); g.lineTo(x + bw + 1.5 * u, y - bw * .7); g.closePath(); g.fill();
      }
      for (let i = 0; i < 26; i++) { const x = w * rnd(0, 1), y = yh + rnd(8, 36) * u, r = rnd(3, 7) * u; g.fillStyle = '#2f5e3a'; g.beginPath(); g.ellipse(x, y - r, r * .6, r * 1.2, 0, 0, TAU); g.fill(); }
      ridge(yh + 40 * u, 16 * u, 4, 11, 4.2, '#3f7a45', '#264f30');
      const mg = g.createLinearGradient(0, yh + 70 * u, 0, h); mg.addColorStop(0, '#2c6a3a'); mg.addColorStop(1, '#16381f'); g.fillStyle = mg; g.fillRect(0, yh + 74 * u, w, h);
      g.lineCap = 'round'; for (let i = 0; i < 900; i++) { const x = rnd(0, w), y = rnd(yh + 70 * u, h), l = rnd(3, 9) * u; g.strokeStyle = `rgba(${30 + (Math.random() * 50) | 0},${110 + (Math.random() * 70) | 0},${50 + (Math.random() * 40) | 0},.7)`; g.lineWidth = rnd(.8, 1.6) * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-2, 2) * u, y - l); g.stroke(); }
    });
    return {
      draw(c, w, h, dt, t) {
        const u = h / 360, yh = h * .66;
        if (!drops) { drops = Array.from({ length: 140 }, () => ({ x: rnd(.55, 1.05) * w, y: rnd(0, 1) * h * .75, v: rnd(380, 560) * u, l: rnd(10, 22) * u })); spark = Array.from({ length: 70 }, () => ({ x: rnd(0, 1) * w, y: rnd(.74, .98) * h, ph: rnd(0, 6), s: rnd(1.2, 3.4) })); }
        c.drawImage(skyC.get(w, h), 0, 0, w, h);
        for (const k of clouds) { k.x += k.v * dt; if (k.x > 1.2) k.x = -.25; blob(c, '255,255,255', k.x * w, k.y * h, w * .1 * k.s, .5 * k.a); blob(c, '240,246,252', k.x * w + w * .06 * k.s, k.y * h + h * .01, w * .07 * k.s, .45 * k.a); }
        c.globalCompositeOperation = 'screen';
        const pulse = .78 + .18 * Math.sin(t * .9) + .06 * Math.sin(t * 2.3);
        c.globalAlpha = pulse; c.drawImage(bowC.get(w, h), 0, 0, w, h); c.globalAlpha = 1;
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) { const x = (.12 + i * .16) * w, a = .05 + .03 * Math.sin(t * .8 + i); const gr = c.createLinearGradient(x, 0, x + w * .2, yh); gr.addColorStop(0, `rgba(255,240,200,${a})`); gr.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w * .05, 0); c.lineTo(x + w * .3, yh); c.lineTo(x + w * .18, yh); c.closePath(); c.fill(); }
        c.globalCompositeOperation = 'source-over';
        c.strokeStyle = 'rgba(205,220,235,.35)'; c.lineWidth = .9 * u; c.beginPath();                                    // sağda hâlâ dinen yağmur
        for (const d of drops) { d.y += d.v * dt; d.x -= 40 * u * dt; if (d.y > yh + 30 * u) { d.y = rnd(0, .1) * h; d.x = rnd(.55, 1.05) * w; } c.moveTo(d.x, d.y); c.lineTo(d.x + 3 * u, d.y - d.l); }
        c.stroke();
        c.drawImage(landC.get(w, h), 0, 0, w, h);
        c.globalCompositeOperation = 'lighter';
        for (const s of spark) { const a = Math.max(0, Math.sin(t * s.s + s.ph)); if (a < .5) continue; c.fillStyle = `rgba(255,255,240,${(a - .5) * 1.4})`; c.fillRect(s.x, s.y, 1.6 * u, 1.6 * u); }
        c.globalCompositeOperation = 'source-over';
        vignette(c, w, h, .32); grain(c, w, h, 90, .035);
      }
    };
  }

  /* ---- Sis: sakin yol, kademeli ağaç sıraları, uzaklaşıp kaybolan far ve lambalar ---- */
  function fogScene() {
    let cars = null, fogs = null;
    const rowC = [0, 1, 2, 3].map(d => mkCache(.6, (g, w, h) => {
      const u = h / 360, base = h * (.47 + d * .02), n = [46, 34, 24, 14][d], hh = [20, 34, 54, 88][d] * u, col = ['#c4d1d7', '#a6b7c1', '#8097a4', '#5a7080'][d];
      g.fillStyle = col; for (let i = 0; i < n; i++) {
        const x = (i + rnd(0, 1)) / n * w * 1.06 - w * .03, th = hh * rnd(.6, 1.3), bw = th * rnd(.22, .34);
        if (Math.random() < .7) { for (let k = 0; k < 3; k++) { const yy = base - th * (.15 + k * .27), ww = bw * (1.1 - k * .3); g.beginPath(); g.moveTo(x - ww, yy + th * .28); g.lineTo(x, yy - th * .2); g.lineTo(x + ww, yy + th * .28); g.closePath(); g.fill(); } g.fillRect(x - bw * .06, base - th * .1, bw * .12, th * .12); }
        else { g.fillRect(x - bw * .05, base - th * .5, bw * .1, th * .55); g.beginPath(); g.ellipse(x, base - th * .62, bw * .9, th * .38, 0, 0, TAU); g.fill(); }
      }
      g.fillRect(0, base, w, h);
    }));
    const skyC = mkCache(.4, (g, w, h) => { sky(g, w, h, [[0, '#c9d4da'], [.5, '#dfe6e9'], [1, '#eef1f1']], h * .5); const gr = g.createRadialGradient(w * .22, h * .16, 0, w * .22, h * .16, w * .35); gr.addColorStop(0, 'rgba(255,248,230,.8)'); gr.addColorStop(1, 'rgba(255,248,230,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const roadC = mkCache(.6, (g, w, h) => {
      const u = h / 360, vx = w * .5, vy = h * .5; g.fillStyle = '#9aa7aa'; g.fillRect(0, vy, w, h - vy);
      let gr = g.createLinearGradient(0, vy, 0, h); gr.addColorStop(0, '#a9b6b8'); gr.addColorStop(.5, '#6c7a7e'); gr.addColorStop(1, '#2c3639'); g.fillStyle = gr; g.fillRect(0, vy, w, h - vy);
      g.beginPath(); g.moveTo(vx - 2 * u, vy); g.lineTo(vx + 2 * u, vy); g.lineTo(w * .92, h); g.lineTo(w * .08, h); g.closePath(); gr = g.createLinearGradient(0, vy, 0, h); gr.addColorStop(0, '#b3bfc1'); gr.addColorStop(.25, '#58666a'); gr.addColorStop(1, '#1b2326'); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(235,235,225,.8)'; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(vx - 2 * u, vy); g.lineTo(w * .08 + 8 * u, h); g.moveTo(vx + 2 * u, vy); g.lineTo(w * .92 - 8 * u, h); g.stroke();
    });
    const blobCol = '226,233,238';
    return {
      draw(c, w, h, dt, t) {
        const u = h / 360, vx = w * .5, vy = h * .5;
        if (!cars) { cars = [{ f: .05, dir: 1 }, { f: .55, dir: -1 }]; fogs = Array.from({ length: 18 }, (_, i) => ({ x: rnd(-.2, 1.2) * w, y: rnd(.3, .95) * h, r: rnd(.14, .3) * w, v: rnd(.01, .03) * w, a: rnd(.08, .2), d: i % 3 })); }
        c.drawImage(skyC.get(w, h), 0, 0, w, h);
        const fogLayer = (d) => { for (const f of fogs) { if (f.d !== d) continue; f.x += f.v * dt; if (f.x > w * 1.3) f.x = -w * .3; blob(c, blobCol, f.x, f.y, f.r, f.a * (1 + .25 * Math.sin(t * .5 + f.r))); } };
        for (let d = 0; d < 4; d++) { c.drawImage(rowC[d].get(w, h), 0, 0, w, h); const gr = c.createLinearGradient(0, h * .3, 0, h * .66); gr.addColorStop(0, 'rgba(228,234,236,0)'); gr.addColorStop(.7, `rgba(228,234,236,${.66 - d * .15})`); gr.addColorStop(1, 'rgba(228,234,236,0)'); c.fillStyle = gr; c.fillRect(0, h * .3, w, h * .36); if (d < 3) fogLayer(d); }
        c.drawImage(roadC.get(w, h), 0, 0, w, h);
        c.fillStyle = 'rgba(236,236,226,.85)';                                                                          // akan orta çizgi
        for (let k = 0; k < 14; k++) { const f0 = ((k + t * .9) % 14) / 14, f1 = f0 + .025; const y0 = vy + (h - vy) * Math.pow(f0, 2.3), y1 = vy + (h - vy) * Math.pow(f1, 2.3), w0 = (.4 + 5 * f0) * u, w1 = (.4 + 5 * f1) * u; if (f0 < .12) continue; c.globalAlpha = Math.min(1, (f0 - .12) * 4); c.beginPath(); c.moveTo(vx - w0, y0); c.lineTo(vx + w0, y0); c.lineTo(vx + w1, y1); c.lineTo(vx - w1, y1); c.closePath(); c.fill(); }
        c.globalAlpha = 1;
        const lampAt = (side, f) => { const y = vy + (h - vy) * Math.pow(f, 1.8), x = vx + side * (w * .06 + (w * .36) * Math.pow(f, 1.8)), ph = (y - vy) * .62, a = Math.max(0, Math.min(1, f * 1.8)); return { x, y, ph, a, s: .3 + f * 1.4 }; };
        for (const side of [1, -1]) for (const f of [.34, .56, .82]) {
          const L = lampAt(side, f); c.globalAlpha = L.a * .9; c.strokeStyle = '#4b5a63'; c.lineWidth = Math.max(1, 3 * u * L.s * .5); c.beginPath(); c.moveTo(L.x, L.y); c.lineTo(L.x, L.y - L.ph); c.lineTo(L.x - side * 10 * u * L.s, L.y - L.ph - 4 * u * L.s); c.stroke(); c.globalAlpha = 1;
          c.globalCompositeOperation = 'lighter'; blob(c, '255,226,170', L.x - side * 10 * u * L.s, L.y - L.ph - 4 * u * L.s, 52 * u * L.s, .55 * L.a * (.85 + .15 * Math.sin(t * 3 + f * 9))); c.globalCompositeOperation = 'source-over';
        }
        for (const car of cars) {                                                                                       // sisten çıkıp yaklaşan ve uzaklaşan araçlar
          car.f += dt * .12 * car.dir; if (car.dir > 0 && car.f > 1.08) car.f = .02; if (car.dir < 0 && car.f < .02) car.f = 1.08;
          const f = Math.max(.02, car.f), y = vy + (h - vy) * Math.pow(Math.min(f, 1.1), 1.9) + 2 * u, sx = car.dir > 0 ? -1 : 1, x = vx + sx * (w * .02 + w * .15 * Math.pow(Math.min(f, 1.1), 1.9)), sp = (6 + 70 * Math.pow(Math.min(f, 1.1), 1.9)) * u;
          const vis = Math.max(0, Math.min(1, (f - .05) * 2.2)) * Math.max(0, Math.min(1, (1.12 - f) * 8));
          const col = car.dir > 0 ? '255,244,214' : '255,60,50', gl = car.dir > 0 ? .95 : .8;
          c.globalCompositeOperation = 'lighter';
          for (const o of [-1, 1]) blob(c, col, x + o * sp * .8, y, sp * (car.dir > 0 ? 2.3 : 1.5), vis * gl);
          if (car.dir > 0) { const gr = c.createRadialGradient(x, y, 0, x, y, sp * 5); gr.addColorStop(0, `rgba(255,244,214,${vis * .22})`); gr.addColorStop(1, 'rgba(255,244,214,0)'); c.fillStyle = gr; c.fillRect(x - sp * 5, y - sp * 5, sp * 10, sp * 10); }
          c.globalCompositeOperation = 'source-over';
        }
        const gr = c.createLinearGradient(0, vy - 24 * u, 0, vy + 90 * u); gr.addColorStop(0, 'rgba(232,237,238,0)'); gr.addColorStop(.28, 'rgba(232,237,238,.7)'); gr.addColorStop(1, 'rgba(232,237,238,0)'); c.fillStyle = gr; c.fillRect(0, vy - 24 * u, w, 114 * u);
        fogLayer(2);
        vignette(c, w, h, .28); grain(c, w, h, 110, .04);
      }
    };
  }

  /* ---- Gök gürültülü fırtına: gece, örs bulut, dallı yıldırımlar, ıslak toprak yansıması ---- */
  function thunderScene() {
    let rain = null, bolts = [], flash = 0, nb = rnd(.4, 1), sheet = [];
    const api = { poke() { nb = 0; } };
    const cloudsDraw = (g, w, h, lit, seed) => {
      const u = h / 360, gy = h * .74, cols = lit ? ['170,188,235', '120,140,196'] : ['6,9,16', '20,27,44'];
      const prng = (() => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
      for (let i = 0; i < 160; i++) {
        const x = (prng() * 1.2 - .1) * w, y = h * (.02 + prng() * .26 + (prng() < .3 ? prng() * .1 : 0)), r = w * (.05 + prng() * .13);
        const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${cols[0]},${lit ? .5 : .9})`); gr.addColorStop(.6, `rgba(${cols[1]},${lit ? .3 : .55})`); gr.addColorStop(1, `rgba(${cols[1]},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      }
    };
    const skyC = mkCache(.5, (g, w, h) => { const gy = h * .74; sky(g, w, h, [[0, '#080b13'], [.4, '#1b2438'], [.7, '#3a4668'], [1, '#56628a']], gy); cloudsDraw(g, w, h, false, 17); const gr = g.createLinearGradient(0, h * .3, 0, gy); gr.addColorStop(0, 'rgba(8,12,22,0)'); gr.addColorStop(1, 'rgba(8,12,22,.35)'); g.fillStyle = gr; g.fillRect(0, h * .3, w, gy - h * .3); });
    const litC = mkCache(.5, (g, w, h) => { cloudsDraw(g, w, h, true, 17); });
    const groundC = mkCache(.7, (g, w, h) => {
      const u = h / 360, gy = h * .74; let gr = g.createLinearGradient(0, gy, 0, h); gr.addColorStop(0, '#202733'); gr.addColorStop(.3, '#0d1118'); gr.addColorStop(1, '#030507'); g.fillStyle = gr; g.fillRect(0, gy, w, h - gy);
      g.fillStyle = '#05070b'; let x = 0; while (x < w) { const bw = rnd(4, 11) * u, bh = rnd(3, 14) * u; g.fillRect(x, gy - bh, bw, bh + 1); x += bw + rnd(0, 3) * u; }
      g.fillStyle = 'rgba(255,200,120,.8)'; for (let i = 0; i < 26; i++) g.fillRect(rnd(0, w), gy - rnd(1, 9) * u, 1.2 * u, 1.2 * u);
      g.fillStyle = '#030406'; g.beginPath(); g.moveTo(0, gy + 1); for (let xx = 0; xx <= w; xx += 10) g.lineTo(xx, gy - 3 * u + Math.sin(xx * .006) * 3 * u); g.lineTo(w, gy + 1); g.closePath(); g.fill();
      const tx = w * .14, ty = gy + 12 * u; g.fillStyle = '#020305'; g.beginPath(); g.moveTo(tx - 4 * u, ty); g.lineTo(tx - 1.5 * u, ty - 100 * u); g.lineTo(tx + 1.5 * u, ty - 100 * u); g.lineTo(tx + 4 * u, ty); g.fill();   // tek ağaç
      for (let i = 0; i < 16; i++) { const a = -Math.PI * rnd(.1, .9), l = rnd(26, 52) * u; g.strokeStyle = '#020305'; g.lineWidth = rnd(1.5, 3.2) * u; g.beginPath(); g.moveTo(tx, ty - rnd(70, 100) * u); g.lineTo(tx + Math.cos(a) * l, ty - 100 * u + Math.sin(a) * l); g.stroke(); }
      for (let i = 0; i < 90; i++) { const bx = tx + rnd(-34, 34) * u, by = ty - 100 * u - rnd(-6, 40) * u; g.beginPath(); g.fillStyle = '#020305'; g.arc(bx, by, rnd(4, 9) * u, 0, TAU); g.fill(); }
      const px = w * .83; g.strokeStyle = '#03050a'; g.lineWidth = 1.6 * u; g.beginPath(); g.moveTo(px - 16 * u, ty); g.lineTo(px - 3 * u, ty - 130 * u); g.moveTo(px + 16 * u, ty); g.lineTo(px + 3 * u, ty - 130 * u); g.moveTo(px - 24 * u, ty - 118 * u); g.lineTo(px + 24 * u, ty - 118 * u); g.moveTo(px - 18 * u, ty - 98 * u); g.lineTo(px + 18 * u, ty - 98 * u);
      for (let i = 0; i < 8; i++) { const y1 = ty - i * 16 * u, y2 = ty - (i + 1) * 16 * u, k = 16 - i * 1.6; g.moveTo(px - k * u, y1); g.lineTo(px + (k - 1.6) * u, y2); g.moveTo(px + k * u, y1); g.lineTo(px - (k - 1.6) * u, y2); } g.stroke();
      g.lineWidth = 1 * u; g.beginPath(); g.moveTo(px - 24 * u, ty - 118 * u); g.quadraticCurveTo(px - 160 * u, ty - 90 * u, px - 330 * u, ty - 120 * u); g.moveTo(px + 24 * u, ty - 118 * u); g.quadraticCurveTo(px + 160 * u, ty - 90 * u, px + 330 * u, ty - 120 * u); g.stroke();
    });
    return Object.assign(api, {
      draw(c, w, h, dt, t) {
        const u = h / 360, gy = h * .74;
        if (!rain) rain = Array.from({ length: 360 }, (_, i) => ({ x: rnd(-.1, 1.15) * w, y: rnd(0, 1) * h, v: (i % 2 ? 900 : 1200) * u * rnd(.85, 1.15), len: (i % 2 ? 22 : 38) * u * rnd(.8, 1.2), l: i % 2 }));
        c.drawImage(skyC.get(w, h), 0, 0, w, h);
        nb -= dt; if (nb <= 0) { nb = rnd(.9, 2.6); const n = Math.random() < .35 ? 2 : 1; for (let i = 0; i < n; i++) bolts.push({ b: bolt(rnd(.12, .88) * w, h * rnd(.12, .2), gy + 2 * u, w, h), life: .3 + i * .06, d: i * .08 }); flash = 1; if (Math.random() < .5) sheet.push({ x: rnd(.1, .9) * w, y: h * rnd(.08, .24), r: w * rnd(.1, .22), a: 1 }); }
        if (flash > 0) { c.globalAlpha = Math.min(1, flash * .95); c.drawImage(litC.get(w, h), 0, 0, w, h); c.globalAlpha = 1; }
        c.globalCompositeOperation = 'lighter';
        for (let i = sheet.length - 1; i >= 0; i--) { const s = sheet[i]; s.a -= dt * 3; if (s.a <= 0) { sheet.splice(i, 1); continue; } const gr = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r); gr.addColorStop(0, `rgba(190,200,255,${s.a * .5})`); gr.addColorStop(1, 'rgba(120,140,220,0)'); c.fillStyle = gr; c.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2); }
        c.globalCompositeOperation = 'source-over';
        c.drawImage(groundC.get(w, h), 0, 0, w, h);
        if (flash > 0) { c.globalCompositeOperation = 'lighter'; const g2 = c.createLinearGradient(0, gy, 0, h); g2.addColorStop(0, `rgba(150,170,230,${flash * .38})`); g2.addColorStop(1, 'rgba(60,80,140,0)'); c.fillStyle = g2; c.fillRect(0, gy, w, h - gy); c.globalCompositeOperation = 'source-over'; }
        for (let i = bolts.length - 1; i >= 0; i--) {
          const bt = bolts[i]; if (bt.d > 0) { bt.d -= dt; continue; } bt.life -= dt; if (bt.life <= 0) { bolts.splice(i, 1); continue; }
          const a = bt.life > .18 ? 1 : .3 + Math.random() * .6; drawBolt(c, bt.b, a, u);
          c.save(); c.beginPath(); c.rect(0, gy, w, h - gy); c.clip(); c.translate(0, gy * 2); c.scale(1, -1); c.globalAlpha = .22; drawBolt(c, bt.b, a, u); c.restore(); c.globalAlpha = 1;
        }
        flash -= dt * 2.6;
        c.lineCap = 'butt';
        for (let layer = 0; layer < 2; layer++) {
          c.strokeStyle = layer ? 'rgba(195,210,235,.3)' : 'rgba(170,185,215,.14)'; c.lineWidth = (layer ? 1.4 : .8) * u; c.beginPath();
          for (const d of rain) { if (d.l !== layer) continue; d.y += d.v * dt; d.x -= 150 * u * dt; if (d.y > h + d.len) { d.y = -d.len; d.x = rnd(-.1, 1.15) * w; } c.moveTo(d.x, d.y); c.lineTo(d.x + 150 * u / d.v * d.len, d.y - d.len); }
          c.stroke();
        }
        vignette(c, w, h, .6); grain(c, w, h, 150, .05);
      }
    });
  }

  /* ---- Sıcak hava dalgası: kavurucu güneş, ufukta titreyen şehir, serap, çatlak toprak, yükselen termometre ---- */
  function heatScene() {
    let waves = null;
    const baseC = mkCache(.6, (g, w, h) => {
      const u = h / 360, yh = h * .6;
      sky(g, w, h, [[0, '#f08a3a'], [.45, '#f7b866'], [.8, '#ffe2a8'], [1, '#fff1cf']], yh);
      let x = 0; const col = ['#d4a97c', '#c39a6e'];
      for (let layer = 0; layer < 2; layer++) { x = -10; g.fillStyle = col[layer]; while (x < w) { const bw = rnd(.02, .055) * w, bh = rnd(8, 62 - layer * 18) * u; g.fillRect(x, yh - bh + layer * 3 * u, bw, bh + 4 * u); if (Math.random() < .25) g.fillRect(x + bw * .4, yh - bh - 10 * u + layer * 3 * u, 1.4 * u, 10 * u); x += bw + rnd(0, .008) * w; } }
      g.fillStyle = 'rgba(255,230,180,.28)'; for (let i = 0; i < 90; i++) { const x2 = rnd(0, w), y2 = yh - rnd(4, 60) * u; g.fillRect(x2, y2, 1.8 * u, 2.4 * u); }
      let gr = g.createLinearGradient(0, yh, 0, h); gr.addColorStop(0, '#d9b078'); gr.addColorStop(.3, '#b98650'); gr.addColorStop(1, '#6b4426'); g.fillStyle = gr; g.fillRect(0, yh, w, h - yh);
      g.beginPath(); g.moveTo(w * .46, yh); g.lineTo(w * .54, yh); g.lineTo(w * .9, h); g.lineTo(w * .1, h); g.closePath(); gr = g.createLinearGradient(0, yh, 0, h); gr.addColorStop(0, '#8c8478'); gr.addColorStop(1, '#2e2a26'); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(240,226,176,.8)'; g.lineWidth = 1.6 * u; g.setLineDash([14 * u, 18 * u]); g.beginPath(); g.moveTo(w * .5, yh + 4 * u); g.lineTo(w * .5, h); g.stroke(); g.setLineDash([]);
      g.strokeStyle = 'rgba(60,34,16,.55)'; g.lineCap = 'round';                                                                // kuru toprak çatlakları
      const crack = (x0, y0, a, len, wd, dep) => { if (dep > 4 || len < 3 * u) return; let x1 = x0, y1 = y0; g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); for (let i = 0; i < 4; i++) { a += rnd(-.5, .5); x1 += Math.cos(a) * len / 4; y1 += Math.sin(a) * len / 4 * .6; g.lineTo(x1, y1); } g.stroke(); if (Math.random() < .8) crack(x1, y1, a + rnd(.4, 1), len * .6, wd * .7, dep + 1); if (Math.random() < .5) crack(x1, y1, a - rnd(.4, 1), len * .55, wd * .7, dep + 1); };
      for (let i = 0; i < 60; i++) { const y0 = rnd(yh + 16 * u, h), f = (y0 - yh) / (h - yh); const x0 = rnd(0, w); if (x0 > w * (.5 - .4 * f) && x0 < w * (.5 + .4 * f)) continue; crack(x0, y0, rnd(0, TAU), (14 + 80 * f) * u, (.6 + 2.2 * f) * u, 0); }
    });
    return {
      draw(c, w, h, dt, t) {
        const u = h / 360, yh = h * .6, sx = w * .5, sy = h * .2;
        if (!waves) waves = Array.from({ length: 16 }, () => ({ x: rnd(0, 1) * w, y: rnd(.62, 1) * h, v: rnd(10, 26) * u, ph: rnd(0, 6), l: rnd(40, 90) * u }));
        const img = baseC.get(w, h); c.drawImage(img, 0, 0, w, h);
        const bandY0 = yh - 78 * u, bandY1 = yh + 56 * u, st = Math.max(2, 2 * u), k = img.height / h;             // ufuk bandını şeritlere böl, yatay titret
        for (let y = bandY0; y < bandY1; y += st) {
          const prox = Math.sin(Math.PI * Math.max(0, Math.min(1, (y - bandY0) / (bandY1 - bandY0)))), amp = prox * 3.4 * u, dx = Math.sin(y * .035 / u + t * 2.6) * amp + Math.sin(y * .017 / u - t * 1.5) * amp * .7;
          c.drawImage(img, 0, y * k, img.width, st * k, dx, y, w, st);
        }
        c.globalCompositeOperation = 'lighter';
        const pul = .85 + .15 * Math.sin(t * 1.4); let gr = c.createRadialGradient(sx, sy, 0, sx, sy, h * .7); gr.addColorStop(0, `rgba(255,248,220,${.75 * pul})`); gr.addColorStop(.12, `rgba(255,224,150,${.5 * pul})`); gr.addColorStop(.45, 'rgba(255,170,80,.14)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.globalCompositeOperation = 'source-over'; c.fillStyle = '#fffdf2'; c.beginPath(); c.arc(sx, sy, 24 * u * (1 + .02 * Math.sin(t * 2)), 0, TAU); c.fill();
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 5; i++) { const y = yh + (6 + i * 9) * u, x = w * (.5 + Math.sin(t * .7 + i * 2) * .06), ww = w * (.07 + i * .02); c.strokeStyle = `rgba(190,225,255,${.3 - i * .04})`; c.lineWidth = (1.2 + i * .3) * u; c.beginPath(); for (let k2 = 0; k2 <= 20; k2++) { const xx = x - ww + (k2 / 20) * ww * 2, yy = y + Math.sin(k2 * .9 + t * 3 + i) * 1.3 * u; k2 ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
        c.strokeStyle = 'rgba(255,240,210,.09)'; c.lineWidth = 3 * u;
        for (const wv of waves) { wv.y -= wv.v * dt; if (wv.y < yh - 30 * u) { wv.y = h + 10; wv.x = rnd(0, 1) * w; } c.beginPath(); for (let k2 = 0; k2 <= 12; k2++) { const yy = wv.y - (k2 / 12) * wv.l, xx = wv.x + Math.sin(k2 * .8 + t * 2 + wv.ph) * 6 * u; k2 ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
        c.globalCompositeOperation = 'source-over';
        const tx = w * .9, ty0 = h * .18, ty1 = h * .72, tw = 9 * u, lvl = .62 + .38 * (.5 + .5 * Math.sin(t * .8 - 1.2)), temp = Math.round(34 + lvl * 14);         // termometre
        c.fillStyle = 'rgba(20,10,4,.45)'; c.beginPath(); c.roundRect ? c.roundRect(tx - tw - 5 * u, ty0 - 8 * u, (tw + 5 * u) * 2, ty1 - ty0 + 38 * u, 10 * u) : c.rect(tx - tw - 5 * u, ty0 - 8 * u, (tw + 5 * u) * 2, ty1 - ty0 + 38 * u); c.fill();
        c.fillStyle = 'rgba(255,255,255,.88)'; c.fillRect(tx - tw * .5, ty0, tw, ty1 - ty0); c.beginPath(); c.arc(tx, ty1 + 10 * u, tw * 1.4, 0, TAU); c.fill();
        c.fillStyle = '#e63a1c'; const my = ty1 - (ty1 - ty0) * lvl; c.fillRect(tx - tw * .3, my, tw * .6, ty1 - my); c.beginPath(); c.arc(tx, ty1 + 10 * u, tw * 1.1, 0, TAU); c.fill();
        c.fillStyle = 'rgba(40,20,8,.7)'; for (let i = 0; i <= 8; i++) c.fillRect(tx + tw * .65, ty0 + (ty1 - ty0) * i / 8, tw * .5, 1 * u);
        c.font = `800 ${17 * u}px system-ui,Segoe UI,Roboto,sans-serif`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.shadowColor = 'rgba(70,20,0,.7)'; c.shadowBlur = 6 * u; c.fillText(temp + '°C', tx - tw - 10 * u, ty0 + (ty1 - ty0) * (1 - lvl) + 4 * u); c.shadowBlur = 0;
        vignette(c, w, h, .34); grain(c, w, h, 90, .035);
      }
    };
  }

  /* ---- Kum ve toz fırtınası (haboob): ufku baştan başa kaplayan toz duvarı, savrulan kum, çöl yolu ---- */
  function dustScene() {
    let sand = null, puffs = null;
    const YH = .6;
    const baseC = mkCache(.6, (g, w, h) => {
      const u = h / 360, yh = h * YH;
      sky(g, w, h, [[0, '#3f78a8'], [.4, '#86b0ca'], [.75, '#e6d3ae'], [1, '#f0c58a']], yh);
      let gr = g.createRadialGradient(w * .12, yh - 20 * u, 0, w * .12, yh - 20 * u, w * .45); gr.addColorStop(0, 'rgba(255,232,170,.75)'); gr.addColorStop(1, 'rgba(255,232,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      gr = g.createLinearGradient(0, yh, 0, h); gr.addColorStop(0, '#d2a26a'); gr.addColorStop(.4, '#b4803f'); gr.addColorStop(1, '#6e4a22'); g.fillStyle = gr; g.fillRect(0, yh, w, h - yh);
      g.fillStyle = '#c59458'; g.beginPath(); g.moveTo(0, yh + 2); for (let x = 0; x <= w; x += 10) g.lineTo(x, yh - 3 * u + Math.sin(x / w * 9) * 2.4 * u + Math.sin(x / w * 23) * 1.2 * u); g.lineTo(w, yh + 2); g.fill();
      g.fillStyle = '#6a5036'; g.fillRect(w * .2, yh - 18 * u, 24 * u, 18 * u); g.fillRect(w * .2 + 28 * u, yh - 11 * u, 20 * u, 11 * u); g.fillRect(w * .2 - 18 * u, yh - 9 * u, 16 * u, 9 * u);
      g.fillStyle = '#58452e'; g.fillRect(w * .33, yh - 30 * u, 1.8 * u, 22 * u); g.beginPath(); g.ellipse(w * .33 + u, yh - 33 * u, 8 * u, 6 * u, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(w * .485, yh); g.lineTo(w * .515, yh); g.lineTo(w * .88, h); g.lineTo(w * .04, h); g.closePath(); gr = g.createLinearGradient(0, yh, 0, h); gr.addColorStop(0, '#9b8c78'); gr.addColorStop(1, '#3b3228'); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(245,230,170,.75)'; g.lineWidth = 1.6 * u; g.setLineDash([12 * u, 16 * u]); g.beginPath(); g.moveTo(w * .5, yh + 3 * u); g.lineTo(w * .46, h); g.stroke(); g.setLineDash([]);
      const cac = (x, y, s) => { g.fillStyle = '#2a3a22'; g.fillRect(x - 3.5 * s, y - 56 * s, 7 * s, 56 * s); g.beginPath(); g.arc(x, y - 56 * s, 3.5 * s, Math.PI, 0); g.fill(); g.fillRect(x - 18 * s, y - 36 * s, 4.5 * s, 18 * s); g.fillRect(x - 18 * s, y - 36 * s, 18 * s, 4.5 * s); g.fillRect(x + 13.5 * s, y - 44 * s, 4.5 * s, 22 * s); g.fillRect(x, y - 44 * s, 18 * s, 4.5 * s); };
      cac(w * .08, h * .92, 1.4 * u); cac(w * .94, h * .84, 1.0 * u);
    });
    return {
      draw(c, w, h, dt, t) {
        const u = h / 360, yh = h * YH;
        if (!sand) {
          sand = Array.from({ length: 220 }, () => ({ x: rnd(0, 1) * w, y: rnd(.1, 1) * h, v: rnd(650, 1500) * u, l: rnd(12, 36) * u, a: rnd(.1, .3) }));
          puffs = []; const tower = (x, tall, rad) => { let y = yh + rad * .2; while (y > yh - tall) { const f = (yh - y) / tall, r = rad * (1 - .35 * f) * rnd(.8, 1.15); puffs.push({ x: x + rnd(-1, 1) * rad * .5, y, r, ph: rnd(0, 6), sp: rnd(.5, 1.1), f }); y -= r * rnd(.4, .65); } };
          for (let x = -.08 * w; x < 1.1 * w; x += w * .03) { const q = x / w; tower(x, h * (.2 + .3 * Math.pow(q, 1.3) + rnd(0, .08)), h * rnd(.06, .1)); }
          puffs.sort((a, b) => a.y - b.y);
        }
        c.drawImage(baseC.get(w, h), 0, 0, w, h);
        for (const p of puffs) {                                                                                        // toz duvarı: koyu gövde, güneş yanına sıcak kenar ışığı
          const rx = Math.sin(t * p.sp + p.ph) * p.r * .1, ry = Math.cos(t * p.sp * .8 + p.ph) * p.r * .06;
          blob(c, '222,168,102', p.x + rx - p.r * .2, p.y + ry - p.r * .26, p.r * 1.12, .55);
        }
        for (const p of puffs) {
          const rx = Math.sin(t * p.sp + p.ph) * p.r * .1, ry = Math.cos(t * p.sp * .8 + p.ph) * p.r * .06, dark = .55 + .35 * (1 - p.f);
          blob(c, '112,64,26', p.x + rx, p.y + ry, p.r * .98, dark);
        }
        const gr = c.createLinearGradient(0, yh - h * .1, 0, yh + 46 * u); gr.addColorStop(0, 'rgba(190,130,70,0)'); gr.addColorStop(.7, 'rgba(176,118,64,.7)'); gr.addColorStop(1, 'rgba(176,118,64,0)'); c.fillStyle = gr; c.fillRect(0, yh - h * .1, w, h * .1 + 46 * u);   // yerde yuvarlanan toz
        for (let i = 0; i < 9; i++) { const x = ((i * .14 + t * .02) % 1.2 - .1) * w; blob(c, '200,140,84', x, yh + (4 + (i % 3) * 5) * u, h * .12, .45); }
        c.lineCap = 'round'; c.strokeStyle = 'rgba(244,214,160,.55)';
        for (const s2 of sand) { s2.x -= s2.v * dt; s2.y += 26 * u * dt; if (s2.x < -s2.l) { s2.x = w + rnd(0, 40); s2.y = rnd(.12, 1) * h; } if (s2.y > h) s2.y = rnd(.1, .6) * h; c.globalAlpha = s2.a; c.lineWidth = rnd(.6, 1.3) * u; c.beginPath(); c.moveTo(s2.x, s2.y); c.lineTo(s2.x + s2.l, s2.y - 3 * u); c.stroke(); }
        c.globalAlpha = 1;
        const cx = w * .36, cy = yh + 40 * u;                                                                            // far yakan araç
        c.fillStyle = '#15110c'; c.fillRect(cx - 18 * u, cy - 9 * u, 36 * u, 9 * u); c.fillRect(cx - 11 * u, cy - 16 * u, 22 * u, 8 * u);
        c.globalCompositeOperation = 'lighter'; blob(c, '255,236,190', cx + 19 * u, cy - 5 * u, 22 * u, .95); blob(c, '255,236,190', cx - 19 * u, cy - 5 * u, 15 * u, .55); c.globalCompositeOperation = 'source-over';
        c.fillStyle = `rgba(190,120,60,${.1 + .05 * Math.sin(t * .8)})`; c.fillRect(0, 0, w, h);
        vignette(c, w, h, .4); grain(c, w, h, 110, .04);
      }
    };
  }

  /* ---- Kar fırtınası (tipi): yatay savrulan kar, dalga dalga beyaz perde, kaybolup beliren kulübe ---- */
  function blizzardScene() {
    let fl = null, gusts = null, drift = null;
    const baseC = mkCache(.6, (g, w, h) => {
      const u = h / 360, yh = h * .62;
      sky(g, w, h, [[0, '#2a3a52'], [.5, '#566c88'], [1, '#9db0c6']], yh);
      let gr = g.createLinearGradient(0, yh, 0, h); gr.addColorStop(0, '#c7d4e4'); gr.addColorStop(1, '#8396b0'); g.fillStyle = gr; g.fillRect(0, yh, w, h - yh);
      g.fillStyle = '#d9e3ef'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, yh + 6 * u + Math.sin(x / w * 6 + 1) * 5 * u + Math.sin(x / w * 17) * 2 * u); g.lineTo(w, h); g.fill();
      const pine = (x, y, s) => { g.fillStyle = '#1c2b35'; for (let k = 0; k < 5; k++) { const yy = y - k * 14 * s, ww = (30 - k * 5) * s; g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x, yy - 24 * s); g.lineTo(x + ww, yy); g.closePath(); g.fill(); } g.fillRect(x - 2 * s, y, 4 * s, 8 * s); g.fillStyle = 'rgba(235,242,250,.7)'; for (let k = 0; k < 5; k++) { const yy = y - k * 14 * s, ww = (30 - k * 5) * s; g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x - ww * .3, yy - 14 * s); g.lineTo(x - ww * .3, yy - 9 * s); g.closePath(); g.fill(); } };
      pine(w * .07, yh + 36 * u, 1.9 * u * .6); pine(w * .17, yh + 24 * u, 1.3 * u * .6); pine(w * .26, yh + 14 * u, .9 * u * .6); pine(w * .93, yh + 20 * u, 1.1 * u * .6);
      const kx = w * .62, ky = yh + 18 * u; g.fillStyle = '#3a2a22'; g.fillRect(kx, ky - 30 * u, 54 * u, 30 * u); g.fillStyle = '#e8eef6'; g.beginPath(); g.moveTo(kx - 6 * u, ky - 30 * u); g.lineTo(kx + 27 * u, ky - 52 * u); g.lineTo(kx + 60 * u, ky - 30 * u); g.closePath(); g.fill(); g.fillStyle = '#2a1e18'; g.fillRect(kx + 40 * u, ky - 58 * u, 7 * u, 14 * u);
      g.fillStyle = '#ffc56e'; g.fillRect(kx + 8 * u, ky - 22 * u, 12 * u, 11 * u); g.fillRect(kx + 32 * u, ky - 22 * u, 12 * u, 11 * u);
    });
    return {
      draw(c, w, h, dt, t) {
        const u = h / 360, yh = h * .62;
        if (!fl) {
          fl = []; [[260, .8, 2, 760, 22, .55], [160, 1.4, 3.2, 1050, 38, .75], [60, 2.6, 5, 1450, 70, .85]].forEach(([n, r0, r1, v, len, a], layer) => { for (let i = 0; i < n; i++) fl.push({ x: rnd(0, 1.3) * w, y: rnd(0, 1) * h, r: rnd(r0, r1) * u, v: v * u * rnd(.8, 1.2), len: len * u * rnd(.7, 1.3), a: a * rnd(.6, 1), layer }); });
          gusts = Array.from({ length: 7 }, (_, i) => ({ x: rnd(-.3, 1.1) * w, y: rnd(.1, .8) * h, r: rnd(.2, .4) * w, v: rnd(.45, .9) * w, a: rnd(.18, .4) })); drift = Array.from({ length: 70 }, () => ({ x: rnd(0, 1) * w, y: rnd(.64, 1) * h, v: rnd(240, 620) * u, l: rnd(20, 70) * u }));
        }
        c.drawImage(baseC.get(w, h), 0, 0, w, h);
        c.globalCompositeOperation = 'lighter'; blob(c, '255,200,120', w * .62 + 36 * u, yh - 4 * u, 34 * u, .22 + .1 * Math.sin(t * 9)); c.globalCompositeOperation = 'source-over';
        c.lineCap = 'round'; c.strokeStyle = 'rgba(235,244,255,.5)';
        for (const d of drift) { d.x += d.v * dt; if (d.x > w + 20) { d.x = -d.l; d.y = rnd(.64, 1) * h; } c.lineWidth = rnd(.8, 1.8) * u; c.globalAlpha = .45; c.beginPath(); c.moveTo(d.x - d.l, d.y); c.lineTo(d.x, d.y); c.stroke(); } c.globalAlpha = 1;
        const wo = .12 + .26 * (.5 + .5 * Math.sin(t * .75));
        for (const g2 of gusts) { g2.x += g2.v * dt; if (g2.x > w + g2.r) { g2.x = -g2.r; g2.y = rnd(.1, .8) * h; } blob(c, '240,246,255', g2.x, g2.y, g2.r, g2.a * (.7 + wo * 1.5)); }
        c.fillStyle = `rgba(232,240,250,${wo})`; c.fillRect(0, 0, w, h);
        for (let layer = 0; layer < 3; layer++) {
          c.strokeStyle = `rgba(250,252,255,${[.55, .75, .9][layer]})`; c.lineWidth = [1, 1.6, 2.6][layer] * u; c.beginPath();
          for (const f of fl) {
            if (f.layer !== layer) continue; f.x += f.v * dt; f.y += f.v * .16 * dt + Math.sin(t * 2 + f.x * .01) * 20 * u * dt;
            if (f.x > w + f.len) { f.x = -f.len; f.y = rnd(0, 1) * h; } if (f.y > h) f.y = -4;
            c.moveTo(f.x - f.len, f.y - f.len * .16); c.lineTo(f.x, f.y);
          }
          c.stroke();
        }
        vignette(c, w, h, .45); grain(c, w, h, 160, .05);
      }
    };
  }

  const make = {
    rain: () => wetNight({ n0: 240, n1: 170, n2: 80, sky: [[0, '#04070d'], [.5, '#0d192b'], [1, '#26384f']], far: '#0a121d', near: '#05090f', gr0: '#101b2b', gr1: '#03060a', rain: [175, 205, 245], lightK: 1, wind: .12, flash: true }),
    sleet: () => wetNight({ n0: 150, n1: 110, n2: 40, flakes: 120, sky: [[0, '#070b12'], [.5, '#1a2536'], [1, '#3a4b61']], far: '#10192a', near: '#080d16', gr0: '#243246', gr1: '#0a1018', rain: [190, 215, 245], lightK: .8, wind: .1 }),
    slush: () => wetNight({ n0: 40, n1: 20, n2: 0, flakes: 150, slush: true, sky: [[0, '#0a0f18'], [.5, '#2a374a'], [1, '#56667c']], far: '#17202f', near: '#0b111b', gr0: '#3a4659', gr1: '#10161f', rain: [205, 220, 240], flakeCol: 'rgba(225,235,248,.9)', lightK: .7, wind: .06 }),
    snow: snowScene,
    hail: hailScene,
    freezing: () => wetNight({ n0: 170, n1: 110, n2: 40, glaze: true, sky: [[0, '#04090f'], [.5, '#0d2230'], [1, '#2a4d60']], far: '#0a1a26', near: '#04101a', gr0: '#1a3a4d', gr1: '#050e16', rain: [175, 225, 255], lightK: .9, wind: .02 }),
    tornado: tornadoScene,
    hurricane: hurricaneScene, rainbow: rainbowScene, fog: fogScene, thunder: thunderScene, heat: heatScene, dust: dustScene, blizzard: blizzardScene
  };
  return { make, names: { rain: 'Yağmur', sleet: 'Karla Karışık Yağmur', slush: 'Sulu Kar', snow: 'Kar', hail: 'Dolu', freezing: 'Donan Yağmur', tornado: 'Hortum', hurricane: 'Kasırga', rainbow: 'Gökkuşağı', fog: 'Sis', thunder: 'Gök Gürültülü Fırtına', heat: 'Sıcak Hava Dalgası', dust: 'Kum ve Toz Fırtınası', blizzard: 'Kar Fırtınası' } };
})();
