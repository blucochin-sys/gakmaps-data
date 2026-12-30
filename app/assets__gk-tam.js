/* GakMaps Tam Sürüm tanıtım ekranı: geri sayım, yılbaşı ışıkları, biriken kar, eşyükselti gibi renklenen harita görüntüleri.
   Ampul görseli: Microsoft Fluent Emoji 3D (MIT). */
(function () {
  'use strict';
  const V = '1', R = n => `/assets/tam-${n}.webp?v=${V}`;
  const B = [
    ['yagis', 'Yağış, şimşek ve fırtına', 'Atmosfer verilerinin çözünürlüğünü ve opaklığını arttırıp yeni ihtimal verilerini ve yeni modelleri ekleyeceğiz. Meteorolojideki temel terim olan yağışı bu şekilde çok daha net okuyabileceksin.'],
    ['kar', 'Kar ve kar birikimleri', 'Kışın vazgeçilmezi kar yağışının nereye yağacağını, o gün kaç cm örtü tutacağını ve toplam örtü ihtimallerini doğrudan geliştireceğiz. Kar verileri senin elinde olacak.'],
    ['sicaklik', 'Sıcaklıklar', 'Meteorolojinin temel taşı sıcaklık haritasında kökten değişimler ve yeni eklentiler göreceksin, opaklık ayarlamalarını da eklemeyi hedefliyoruz. Sıcak ve soğuk artık rekabete başlayacak.'],
    ['deniz', 'Denizler', 'İnsanlığın korkusu ve umudu olan deniz verilerinde daha önce görülmemiş bir eklenti ekleyeceğiz. Hedefimiz sayılı harita uygulamaları arasına girmek.'],
    ['eko', 'GakEco', 'Hava durumu dışında salgın, deprem, jeopolitik durumları, gemi ve uçak hareketlerini ve askerî haritaları gösteren GakEco sistemimizi en üst seviyede donatmayı hedefliyoruz. Hava demek sadece yağış ve rüzgâr demek değildir.'],
    ['radar', 'Radar', 'Radar verilerinde anlık kurulabilecek senaryolar, 3D harita desteği ile ihtimaller, 3D bulut göstergesi ve kabartma haritaları ile bu alanda devrim yaratmak istiyoruz. Radar alanında inovasyonumuz öne çıkacak.'],
    ['atmosfer', 'Atmosfer', 'Sadece yeryüzü havasını analiz etmek yetmez. Biz 850 hPa dahil onlarca atmosferik veriyi hava sitemize eklemek istiyor ve bunun için çalışıyoruz. Atmosfer verilerini birçok kişi hava durumunda hafife alıyor.'],
    ['diger', 'Diğerleri', 'Masaüstü uygulaması, premium güncellemesi, opak ve saydam haritalar, Play Store hedefleri, anlık askerî haritalar, haber ağı GakMedia ve çok daha fazlası 22 Ocak 2027\'den sonra karşına çıkacak. Hava meraklıları için bu siteyi donatıyor ve özelleştiriyoruz!']
  ];
  const CSS = `#gkT{position:fixed;inset:0;z-index:99990;background:#070b13;color:#f3f7fd;font-family:Onest,system-ui,sans-serif;display:none}
#gkT.on{display:block}
#gkT .ka{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:#2b384f transparent;-webkit-overflow-scrolling:touch}
#gkT .kar{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4}
#gkT .isik{position:absolute;left:0;right:0;top:0;height:150px;z-index:5;pointer-events:none}
#gkT .isik svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
#gkT .am{position:absolute;width:30px;height:49px;transform-origin:50% 0;animation:tSal 4.6s ease-in-out infinite alternate}
#gkT .am i{position:absolute;inset:0;background:url(/assets/gk-ampul.webp) no-repeat;background-size:500% 100%;background-position:calc(var(--n)*25%) 0}
#gkT .am::before{content:"";position:absolute;left:50%;top:64%;width:128px;height:128px;margin:-64px;border-radius:50%;background:radial-gradient(circle,var(--r) 0,transparent 66%);animation:tYan var(--s) linear infinite}
@keyframes tSal{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}
@keyframes tYan{0%,100%{opacity:.5}42%{opacity:.52}50%{opacity:.12}58%{opacity:.46}}
#gkT .kp{position:absolute;right:20px;top:18px;z-index:8;width:44px;height:44px;padding:11px;border-radius:12px;background:#141d2c;border:1px solid #2b384f;color:#fff}#gkT .kp:hover{background:#223049}#gkT .kp svg{width:100%;height:100%;display:block}
#gkT .bs{position:relative;min-height:max(560px,86vh);min-height:max(560px,86dvh);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:130px 20px 70px;box-sizing:border-box}
#gkT h1{margin:0;font-size:clamp(50px,11.4vw,176px);font-weight:760;letter-spacing:-.055em;line-height:.95;white-space:nowrap}
#gkT .sy{display:flex;gap:clamp(18px,3.4vw,46px);margin-top:clamp(20px,3.4vh,38px)}
#gkT .sy div{min-width:62px}#gkT .sy b{display:block;font-size:clamp(24px,3vw,38px);font-weight:650;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.1}#gkT .sy span{display:block;margin-top:3px;font-size:14px;color:#9fafc7}
#gkT .bl{position:relative;display:grid;grid-template-columns:minmax(0,1.72fr) minmax(280px,1fr);gap:clamp(24px,4.4vw,72px);align-items:center;width:min(1360px,100%);margin:0 auto;padding:clamp(34px,7vh,74px) clamp(16px,4vw,56px);box-sizing:border-box}
#gkT .rs{position:relative;aspect-ratio:16/9.4;border-radius:10px;overflow:visible}
#gkT .rs canvas.g{position:absolute;inset:0;width:100%;height:100%;border-radius:10px;background:#0b111c}
#gkT .rs canvas.y{position:absolute;left:0;bottom:calc(100% - 7px);width:100%;height:46px;pointer-events:none}
#gkT h2{margin:0 0 14px;font-size:clamp(28px,3.1vw,46px);font-weight:700;letter-spacing:-.035em;line-height:1.06;text-wrap:balance}
#gkT .bl p{margin:0;font-size:clamp(16px,1.25vw,18.5px);line-height:1.62;color:#b9c6da;max-width:46ch}
#gkT .sn{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;padding:40px 20px 90px}
#gkT .sn button{height:50px;padding:0 24px;border-radius:12px;font-size:16px;font-weight:650;background:#1a2537;border:1px solid #2f3e58;color:#fff}#gkT .sn button:hover{background:#25334b}#gkT .sn .a{background:#f3f7fd;color:#0b111c;border-color:#f3f7fd}#gkT .sn .a:hover{background:#fff}
@media(max-width:860px){#gkT .bl{grid-template-columns:1fr;gap:18px;padding:30px 16px 34px}#gkT .rs{aspect-ratio:4/3}#gkT .am{width:23px;height:38px}#gkT .am::before{width:92px;height:92px;margin:-46px}#gkT .isik{height:108px}#gkT .sy div{min-width:54px}#gkT .kp{right:12px;top:12px}#gkT .bs{padding-top:110px}#gkT .bl p{max-width:none}}`;
  const RNK = ['rgba(255,60,50,.62)', 'rgba(255,196,60,.6)', 'rgba(60,240,130,.5)', 'rgba(70,140,255,.62)', 'rgba(255,130,40,.6)'];
  let T = null, acik = false, raf = 0, say = 0;
  const yukle = s => new Promise((a, b) => { const i = new Image(); i.decoding = 'async'; i.onload = () => a(i); i.onerror = b; i.src = s; });
  function isiklar() {
    const k = T.querySelector('.isik'), W = innerWidth, dar = W < 860, ar = dar ? 150 : 270, n = Math.max(2, Math.round(W / ar)), w = W / n, d = dar ? 26 : 44, y0 = -6; let yol = '', h = '', no = 0;
    for (let i = 0; i < n; i++) { const x = i * w; yol += `${i ? '' : `M${x},${y0}`}Q${x + w / 2},${y0 + d * 2} ${x + w},${y0}`; const m = dar ? 3 : 5; for (let j = 0; j < m; j++) { const t = (j + .5) / m, px = x + w * t, py = y0 + 2 * t * (1 - t) * d * 2; h += `<div class="am" style="left:${(px - (dar ? 11.5 : 15)).toFixed(1)}px;top:${(py - 3).toFixed(1)}px;--n:${no % 5};--r:${RNK[no % 5]};--s:${(2.6 + (no * 7 % 5) * .55).toFixed(2)}s;animation-delay:-${(no * 1.37 % 4.6).toFixed(2)}s"><i></i></div>`; no++; } }
    k.innerHTML = `<svg aria-hidden="true"><path d="${yol}" fill="none" stroke="#0f2a1c" stroke-width="5"/><path d="${yol}" fill="none" stroke="#2f6b48" stroke-width="2"/></svg>${h}`;
  }
  /* görüntü önce eşyükselti çizgileriyle belirir, sonra renk tek noktadan harita gibi yayılır */
  class Resim {
    constructor(kap, ad, i) { this.kap = kap; this.c = kap.querySelector('.g'); this.y = kap.querySelector('.y'); this.ad = ad; this.t = -1; this.cx = [.36, .62, .5, .3, .66, .52, .42, .6][i]; this.cy = [.55, .4, .62, .5, .44, .5, .36, .56][i]; this.f = i * 1.7; this.yig = null; this.ist = 0; }
    async al() { if (this.ist) return; this.ist = 1; try { const [a, b] = await Promise.all([yukle(R(this.ad)), yukle(R(this.ad + '-c'))]); this.a = a; this.b = b; } catch (_) { this.ist = 0; } }
    boy() { const r = this.kap.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.6), w = Math.round(r.width * d), h = Math.round(r.height * d); if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; this.bitti = 0; this.y.width = Math.round(r.width); this.y.height = 46; this.yig = new Float32Array(Math.ceil(r.width / 3) + 1); } this.r = r; }
    ciz(im, g, w, h) { const o = Math.max(w / im.width, h / im.height), a = im.width * o, b = im.height * o; g.drawImage(im, (w - a) / 2, (h - b) / 2, a, b); }
    kare(dt) {
      if (!this.a) return; if (this.t < 0) this.t = 0; this.t += dt; if (this.bitti) return; const c = this.c, g = c.getContext('2d'), w = c.width, h = c.height, s = this.t;
      g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.fillStyle = '#0b111c'; g.fillRect(0, 0, w, h);
      if (s > 3.1) { this.ciz(this.a, g, w, h); this.bitti = 1; return; }
      const kes = (k, bz) => { g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * 6.2832, d = 1 + bz * (Math.sin(a * 3 + this.f) * .16 + Math.sin(a * 7 - this.f) * .06 + Math.sin(a * 5 + s * .5) * .07), q = k * Math.hypot(w, h) * d; const x = this.cx * w + Math.cos(a) * q, y = this.cy * h + Math.sin(a) * q; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
      const e = x => { x = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - x, 2.4); };
      const k1 = e(s / 1.5), k2 = Math.min(1, Math.max(0, (s - .85) / 2.1)), kk = k2 * k2 * (3 - 2 * k2);
      g.save(); kes(k1 * 1.12, 1); g.clip(); this.ciz(this.b, g, w, h); g.restore();
      if (kk > 0) { g.save(); kes(kk * 1.16, 1); g.clip(); this.ciz(this.a, g, w, h); g.restore(); for (let i = 0; i < 3; i++) { kes(kk * 1.16 + i * .022, 1); g.lineWidth = i ? 1 : 2; g.strokeStyle = `rgba(255,255,255,${(i ? .3 - i * .1 : .85) * (1 - kk)})`; g.stroke(); } }
    }
    kondur(x) { const i = Math.round((x - this.r.left) / 3), y = this.yig; if (!y || i < 1 || i >= y.length - 1) return; const s = Math.min(1, i / 8, (y.length - 1 - i) / 8); if (y[i] < 30 * s) { y[i] += .9; for (const j of [i - 1, i + 1]) if (y[i] - y[j] > 1.1) { const f = (y[i] - y[j]) * .42; y[i] -= f; y[j] += f; } } this.kirli = 1; }
    karCiz() { if (!this.kirli) return; this.kirli = 0; const g = this.y.getContext('2d'), y = this.yig, h = 46; g.clearRect(0, 0, this.y.width, h); g.beginPath(); g.moveTo(0, h); for (let i = 0; i < y.length; i++) { const o = (y[Math.max(0, i - 2)] + y[Math.max(0, i - 1)] * 2 + y[i] * 3 + y[Math.min(y.length - 1, i + 1)] * 2 + y[Math.min(y.length - 1, i + 2)]) / 9; g.lineTo(i * 3, h - 7 - o + (o > .6 ? 0 : 7)); } g.lineTo(this.y.width, h); const r = g.createLinearGradient(0, h - 34, 0, h); r.addColorStop(0, '#ffffff'); r.addColorStop(1, '#c9d8ec'); g.fillStyle = r; g.fill(); }
  }
  function kur() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    T = document.createElement('div'); T.id = 'gkT'; T.setAttribute('role', 'dialog'); T.setAttribute('aria-modal', 'true'); T.setAttribute('aria-label', 'GakMaps Tam Sürüm, 22 Ocak 2027');
    T.innerHTML = `<div class="ka" tabindex="-1"><div class="bs"><h1>22 Ocak, 2027</h1><div class="sy" role="timer">${['Hafta', 'Saat', 'Dakika', 'Saniye'].map(x => `<div><b>0</b><span>${x}</span></div>`).join('')}</div></div>
      ${B.map(b => `<section class="bl"><div class="rs"><canvas class="g" role="img" aria-label="${b[1]} haritası"></canvas><canvas class="y" aria-hidden="true"></canvas></div><div><h2>${b[1]}</h2><p>${b[2]}</p></div></section>`).join('')}
      <div class="sn"><button type="button" class="a" data-b="tk">Takvimime ekle</button><button type="button" data-b="py">Arkadaşına gönder</button><button type="button" data-b="hr">Haritaya dön</button></div></div>
      <canvas class="kar" aria-hidden="true"></canvas><div class="isik" aria-hidden="true"></div><button type="button" class="kp" aria-label="Kapat">${window.gkIkon ? gkIkon('x') : '×'}</button>`;
    document.body.appendChild(T);
    const kapat = () => gkGecis(() => { acik = false; T.classList.remove('on'); cancelAnimationFrame(raf); clearInterval(say); if (/[?&]tam=1/.test(location.search)) history.replaceState(null, '', location.pathname); });
    T.querySelector('.kp').onclick = kapat; T._kapat = kapat;
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && acik) kapat(); });
    T.querySelector('.sn').onclick = async e => { const b = e.target.closest('button'); if (!b) return; const u = 'https://gakmap.online/?tam=1';
      if (b.dataset.b === 'hr') return kapat();
      if (b.dataset.b === 'tk') { const s = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GakMaps//TR', 'BEGIN:VEVENT', 'UID:tam-surum@gakmap.online', 'DTSTAMP:20261230T000000Z', 'DTSTART;VALUE=DATE:20270122', 'DTEND;VALUE=DATE:20270123', 'SUMMARY:GakMaps Tam Sürüm', 'URL:https://gakmap.online/', 'BEGIN:VALARM', 'TRIGGER:-PT15H', 'ACTION:DISPLAY', 'DESCRIPTION:GakMaps Tam Sürüm yarın', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/calendar' })); a.download = 'gakmaps-22-ocak.ics'; a.click(); return; }
      const m = 'GakMaps Tam Sürüm 22 Ocak 2027\'de geliyor'; if (navigator.share) { try { await navigator.share({ title: 'GakMaps', text: m, url: u }); return; } catch (_) { return; } } try { await navigator.clipboard.writeText(m + ' ' + u); b.textContent = 'Bağlantı kopyalandı'; } catch (_) { b.textContent = u; } setTimeout(() => { b.textContent = 'Arkadaşına gönder'; }, 2600); };
    T._yz = [...T.querySelectorAll('.bl p,.bl h2,.sy')]; T._r = [...T.querySelectorAll('.rs')].map((k, i) => new Resim(k, B[i][0], i));
  }
  const sayYaz = () => { const k = gkKalan(), b = T.querySelectorAll('.sy b'); [k.h, k.sa, k.dk, k.sn].forEach((v, i) => { const t = String(v).padStart(i ? 2 : 1, '0'); if (b[i].textContent !== t) b[i].textContent = t; }); };
  function kar() {
    const c = T.querySelector('.kar'), g = c.getContext('2d'); let W = 0, H = 0, D = 1, P = []; const tane = [];
    for (let i = 0; i < 3; i++) { const s = document.createElement('canvas'); s.width = s.height = 32; const x = s.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16), b = [.28, .55, .72][i]; r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(b, `rgba(244,249,255,${[.5, .8, .92][i]})`); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32); tane.push(s); }
    const yeni = (p, ust) => { const z = Math.random(); p.z = z; p.x = Math.random() * (W + 200) - 100; p.y = ust ? -20 : Math.random() * H; p.r = z > .93 ? 6 + Math.random() * 6 : 1.2 + z * 3.8; p.v = 26 + z * 72; p.f = Math.random() * 6.28; p.w = .5 + Math.random() * 1.1; p.a = z > .93 ? .5 : .3 + z * .62; p.t = z > .93 ? 0 : z > .5 ? 2 : 1; };
    const boy = () => { W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, 1.5); c.width = Math.round(W * D); c.height = Math.round(H * D); const n = Math.min(640, Math.round(W * H / 2300)); P = Array.from({ length: n }, () => { const p = {}; yeni(p); return p; }); T._r.forEach(r => r.boy()); isiklar(); };
    boy(); T._boy = boy; let son = performance.now(), ruz = 0;
    const dongu = t => { if (!acik) return; raf = requestAnimationFrame(dongu); const dt = Math.min(.05, (t - son) / 1000); son = t; if (document.hidden) return; ruz = Math.sin(t / 5300) * 26 + Math.sin(t / 1900) * 9;
      const gr = T._r.filter(r => { r.r = r.kap.getBoundingClientRect(); if (r.r.top < H + 500 && r.r.bottom > -200) r.al(); return r.r.top < H * .86 && r.r.bottom > 30; });
      gr.forEach(r => r.kare(dt)); const yz = []; T._yz.forEach(e => { const q = e.getBoundingClientRect(); if (q.bottom > 0 && q.top < H) yz.push(q); }); g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
      for (const p of P) { const y0 = p.y; p.y += p.v * dt; p.f += p.w * dt; p.x += (ruz * (.35 + p.z) + Math.sin(p.f) * 14) * dt; if (p.y > H + 12 || p.x < -120 || p.x > W + 120) { yeni(p, 1); continue; }
        if (p.z > .35 && p.z < .93) for (const r of gr) { const u = r.r.top; if (y0 < u && p.y >= u && p.x > r.r.left && p.x < r.r.right) { r.kondur(p.x); yeni(p, 1); break; } }
        g.globalAlpha = yz.some(q => p.x > q.left - 6 && p.x < q.right + 6 && p.y > q.top - 4 && p.y < q.bottom + 4) ? p.a * .16 : p.a; g.drawImage(tane[p.t], p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
      g.globalAlpha = 1; gr.forEach(r => r.karCiz()); };
    raf = requestAnimationFrame(dongu);
  }
  addEventListener('resize', () => { if (acik) { clearTimeout(T._z); T._z = setTimeout(() => T._boy && T._boy(), 180); } });
  window.gkTam = function (hemen) {
    const ac = () => { if (!T) kur(); T.classList.add('on'); acik = true; T.querySelector('.ka').scrollTop = 0; T._r.forEach(r => { r.t = -1; r.bitti = 0; r.yig = null; r.c.width = 1; }); sayYaz(); clearInterval(say); say = setInterval(sayYaz, 250); cancelAnimationFrame(raf); kar(); T.querySelector('.ka').focus({ preventScroll: true }); };
    if (acik) return; gkGecis(ac);
  };
})();
