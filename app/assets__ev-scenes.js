
/* ============ v12: Hava Olayları sahneleri (canvas ile üretilen sinematik döngüler) ============ */
const EvScenes = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0], TAU = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  function vignette(c, w, h, a) {
    const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .32, w / 2, h / 2, Math.max(w, h) * .78);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  function grain(c, w, h, n, a) { c.fillStyle = `rgba(255,255,255,${a})`; for (let i = 0; i < n; i++) c.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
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

  const make = {
    rain: () => wetNight({ n0: 240, n1: 170, n2: 80, sky: [[0, '#04070d'], [.5, '#0d192b'], [1, '#26384f']], far: '#0a121d', near: '#05090f', gr0: '#101b2b', gr1: '#03060a', rain: [175, 205, 245], lightK: 1, wind: .12, flash: true }),
    sleet: () => wetNight({ n0: 150, n1: 110, n2: 40, flakes: 120, sky: [[0, '#070b12'], [.5, '#1a2536'], [1, '#3a4b61']], far: '#10192a', near: '#080d16', gr0: '#243246', gr1: '#0a1018', rain: [190, 215, 245], lightK: .8, wind: .1 }),
    slush: () => wetNight({ n0: 40, n1: 20, n2: 0, flakes: 150, slush: true, sky: [[0, '#0a0f18'], [.5, '#2a374a'], [1, '#56667c']], far: '#17202f', near: '#0b111b', gr0: '#3a4659', gr1: '#10161f', rain: [205, 220, 240], flakeCol: 'rgba(225,235,248,.9)', lightK: .7, wind: .06 }),
    snow: snowScene,
    hail: hailScene,
    freezing: () => wetNight({ n0: 170, n1: 110, n2: 40, glaze: true, sky: [[0, '#04090f'], [.5, '#0d2230'], [1, '#2a4d60']], far: '#0a1a26', near: '#04101a', gr0: '#1a3a4d', gr1: '#050e16', rain: [175, 225, 255], lightK: .9, wind: .02 }),
    tornado: tornadoScene
  };
  return { make, names: { rain: 'Yağmur', sleet: 'Karla Karışık Yağmur', slush: 'Sulu Kar', snow: 'Kar', hail: 'Dolu', freezing: 'Donan Yağmur', tornado: 'Kasırga' } };
})();
