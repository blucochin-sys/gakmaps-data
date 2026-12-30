/* GakMaps Tam Sürüm tanıtım ekranı. Kar ve ışıklar gerçek çekimdir (Pexels License: 5485148, 10396195);
   dünya görüntüsü sitenin 3D Dünya ekranından, bölüm görüntüleri sitenin haritalarından alındı. */
(function () {
  'use strict';
  const V = '2', R = n => `/assets/tam-${n}.webp?v=${V}`, tel = () => innerWidth <= 860;
  const PX = (id, b) => `https://videos.pexels.com/video-files/${id}/${id}-${b}_25fps.mp4`;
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
  const CSS = `@font-face{font-family:Gloock;src:url(/assets/gloock-latin-ext.woff2) format("woff2");font-display:swap;unicode-range:U+0100-02BA,U+1E00-1E9F}
@font-face{font-family:Gloock;src:url(/assets/gloock-latin.woff2) format("woff2");font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+2000-206F}
#gkT{position:fixed;inset:0;z-index:99990;background:#03060b;color:#fff;font-family:Onest,system-ui,sans-serif;display:none}
#gkT.on{display:block}
#gkT .ka{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:#2b384f transparent;-webkit-overflow-scrolling:touch}
#gkT .kar{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;z-index:4;mix-blend-mode:screen;opacity:.86}
#gkT .isik{position:absolute;left:0;top:0;width:100%;height:210px;z-index:5;pointer-events:none;mix-blend-mode:screen}
#gkT .kp{position:absolute;right:20px;top:20px;z-index:8;width:46px;height:46px;padding:12px;border-radius:50%;background:#fff;border:0;color:#0a0f18}#gkT .kp:hover{background:#dfe6f0}#gkT .kp svg{width:100%;height:100%;display:block}#gkT .kp svg [opacity]{display:none}
#gkT .bs{position:relative;height:100vh;height:100dvh;min-height:560px;background:#03060b url(${R('hero')}) no-repeat center 41vh/max(100vw,155vh) auto;text-align:center;box-sizing:border-box}
#gkT .bs::after{content:"";position:absolute;left:0;right:0;bottom:0;height:34%;background:linear-gradient(transparent,#03060b)}
#gkT h1{position:absolute;left:0;right:0;top:27vh;transform:translateY(-50%);margin:0;font:400 min(11vw,19vh,190px)/1 Gloock,Georgia,serif;letter-spacing:-.015em;white-space:nowrap}
#gkT .sy{position:absolute;left:0;right:0;top:calc(27vh + min(6.4vw,11vh,112px));display:flex;justify-content:center;gap:clamp(20px,2.6vw,42px);z-index:1}
#gkT .sy div{min-width:54px}#gkT .sy b{display:block;font-size:clamp(20px,1.7vw,28px);font-weight:600;font-variant-numeric:tabular-nums;line-height:1.1}#gkT .sy span{display:block;margin-top:2px;font-size:13px;color:#b9c5d8}
#gkT .bl{width:min(1400px,100%);margin:0 auto;padding:0 clamp(16px,3vw,48px) clamp(64px,11vh,120px);box-sizing:border-box}
#gkT .bl:first-of-type{margin-top:-15vh;position:relative}
#gkT .bl img{display:block;width:100%;aspect-ratio:1568/726;object-fit:cover;border-radius:6px;background:#0b111c}
#gkT .bl div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:clamp(18px,4vw,64px);align-items:start;margin-top:24px}
#gkT h2{margin:0;font:400 clamp(30px,3.5vw,54px)/1.06 Gloock,Georgia,serif;letter-spacing:-.01em;text-wrap:balance}
#gkT .bl p{margin:6px 0 0;font-size:clamp(16px,1.2vw,18px);line-height:1.62;color:#c3cede;max-width:62ch}
#gkT .sn{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;padding:10px 20px 90px;position:relative;z-index:6}
#gkT .sn button{height:50px;padding:0 24px;border-radius:25px;font-size:16px;font-weight:600;background:#1a2537;border:0;color:#fff}#gkT .sn button:hover{background:#25334b}#gkT .sn .a{background:#fff;color:#0b111c}#gkT .sn .a:hover{background:#dfe6f0}
@media(max-width:860px){#gkT .bs{background-image:url(${R('hero-t')});background-size:auto 66vh;background-position:center 40vh}#gkT h1{font-size:min(14.6vw,15vh);top:25vh}#gkT .sy{top:calc(25vh + 11vw);gap:14px}#gkT .isik{height:150px}#gkT .bl:first-of-type{margin-top:-22vh}#gkT .bl img{aspect-ratio:4/3}#gkT .bl div{grid-template-columns:1fr;gap:10px;margin-top:16px}#gkT .bl p{margin:0}#gkT .kp{right:12px;top:12px}}`;
  let T = null, acik = false, raf = 0, say = 0;
  /* ışık çekimi üst kenara sarkar: tek video, yan yana aynalanıp döşenir */
  function isik() {
    const c = T.querySelector('.isik'), v = T._i, g = c.getContext('2d'), b = document.createElement('canvas'), bg = b.getContext('2d'); let W = 0, son = -1;
    const kare = () => { if (!acik) return; raf = requestAnimationFrame(kare); if (v.readyState < 2) return; const d = Math.min(devicePixelRatio || 1, 1.5), r = c.getBoundingClientRect(); if (W !== r.width) { W = r.width; c.width = Math.round(W * d); c.height = Math.round(r.height * d); son = -1; } if (v.currentTime === son) return; son = v.currentTime;
      const n = Math.max(1, Math.round(W / (tel() ? 330 : 600))), w = c.width / n, h = w * 9 / 16; if (!v.videoWidth || T.querySelector('.ka').scrollTop > innerHeight) return; b.width = Math.round(w); b.height = Math.round(h); bg.drawImage(v, 0, 0, b.width, b.height); g.clearRect(0, 0, c.width, c.height);
      for (let i = 0; i < n; i++) { g.save(); g.translate(i * w + (i % 2 ? w : 0), 0); g.scale(i % 2 ? -1 : 1, -1); g.drawImage(b, 0, -h * .7, w + .6, h); g.restore(); } };
    raf = requestAnimationFrame(kare);
  }
  function kur() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    T = document.createElement('div'); T.id = 'gkT'; T.setAttribute('role', 'dialog'); T.setAttribute('aria-modal', 'true'); T.setAttribute('aria-label', 'GakMaps Tam Sürüm, 22 Ocak 2027');
    T.innerHTML = `<div class="ka" tabindex="-1"><div class="bs"><canvas class="isik" aria-hidden="true"></canvas><h1>22 Ocak, 2027</h1><div class="sy" role="timer">${['Hafta', 'Saat', 'Dakika', 'Saniye'].map(x => `<div><b>0</b><span>${x}</span></div>`).join('')}</div></div>
      ${B.map((b, i) => `<section class="bl"><img src="${R(b[0])}" alt="${b[1]} haritası" decoding="async"${i ? ' loading="lazy"' : ''}><div><h2>${b[1]}</h2><p>${b[2]}</p></div></section>`).join('')}
      <div class="sn"><button type="button" class="a" data-b="tk">Takvimime ekle</button><button type="button" data-b="py">Arkadaşına gönder</button><button type="button" data-b="hr">Haritaya dön</button></div></div>
      <video class="kar" muted loop playsinline preload="auto" aria-hidden="true" src="${PX(5485148, tel() ? 'sd_960_540' : 'hd_1280_720')}"></video><button type="button" class="kp" aria-label="Kapat">${window.gkIkon ? gkIkon('x') : '×'}</button>`;
    document.body.appendChild(T); T._k = T.querySelector('.kar'); T._k.muted = true;
    T._i = document.createElement('video'); Object.assign(T._i, { muted: true, loop: true, playsInline: true, preload: 'auto', src: PX(10396195, 'sd_960_540') }); T._i.setAttribute('playsinline', '');
    const kapat = () => gkGecis(() => { acik = false; T.classList.remove('on'); cancelAnimationFrame(raf); clearInterval(say); T._k.pause(); T._i.pause(); if (/[?&]tam=1/.test(location.search)) history.replaceState(null, '', location.pathname); });
    T.querySelector('.kp').onclick = kapat; T._kapat = kapat;
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && acik) kapat(); });
    T.querySelector('.sn').onclick = async e => { const b = e.target.closest('button'); if (!b) return; const u = 'https://gakmap.online/?tam=1';
      if (b.dataset.b === 'hr') return kapat();
      if (b.dataset.b === 'tk') { const s = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GakMaps//TR', 'BEGIN:VEVENT', 'UID:tam-surum@gakmap.online', 'DTSTAMP:20261230T000000Z', 'DTSTART;VALUE=DATE:20270122', 'DTEND;VALUE=DATE:20270123', 'SUMMARY:GakMaps Tam Sürüm', 'URL:https://gakmap.online/', 'BEGIN:VALARM', 'TRIGGER:-PT15H', 'ACTION:DISPLAY', 'DESCRIPTION:GakMaps Tam Sürüm yarın', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/calendar' })); a.download = 'gakmaps-22-ocak.ics'; a.click(); return; }
      const m = 'GakMaps Tam Sürüm 22 Ocak 2027\'de geliyor'; if (navigator.share) { try { await navigator.share({ title: 'GakMaps', text: m, url: u }); return; } catch (_) { return; } } try { await navigator.clipboard.writeText(m + ' ' + u); b.textContent = 'Bağlantı kopyalandı'; } catch (_) { b.textContent = u; } setTimeout(() => { b.textContent = 'Arkadaşına gönder'; }, 2600); };
  }
  const sayYaz = () => { const k = gkKalan(), b = T.querySelectorAll('.sy b'); [k.h, k.sa, k.dk, k.sn].forEach((v, i) => { const t = String(v).padStart(i ? 2 : 1, '0'); if (b[i].textContent !== t) b[i].textContent = t; }); };
  window.gkTam = function () {
    const oyna = () => { for (const v of [T._k, T._i]) { const p = v.play(); if (p) p.catch(() => {}); } };
    const ac = () => { if (!T) kur(); T.classList.add('on'); acik = true; T.querySelector('.ka').scrollTop = 0; sayYaz(); clearInterval(say); say = setInterval(sayYaz, 250); cancelAnimationFrame(raf); oyna(); isik(); T.querySelector('.ka').focus({ preventScroll: true }); T.addEventListener('pointerdown', oyna, { once: true }); };
    if (acik) return; gkGecis(ac);
  };
})();
