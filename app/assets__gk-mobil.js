/* GakMaps telefon özellikleri: uygulama indirme (gerçek indirme sayısıyla), parçacıkların üstünde kalan yakınlaştırma,
   konumum, rüzgâr pusulası, temiz görünüm, saat kaydırırken dokunsal geri bildirim, oynatırken ekranın açık kalması. */
(function () {
  'use strict';
  const el = (t, id, h) => { const e = document.createElement(t); if (id) e.id = id; if (h != null) e.innerHTML = h; return e; };
  const ik = n => `<span class="gki">${window.gkIkon ? gkIkon(n) : ''}</span>`, q = (s, k) => (k || document).querySelector(s);
  const oku = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } }, yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  const QR = `<svg viewBox="0 0 31 31" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fff" d="M0 0h31v31H0z"/><path d="M1 1h1v1h-1zM2 1h1v1h-1zM3 1h1v1h-1zM4 1h1v1h-1zM5 1h1v1h-1zM6 1h1v1h-1zM7 1h1v1h-1zM10 1h1v1h-1zM11 1h1v1h-1zM13 1h1v1h-1zM14 1h1v1h-1zM15 1h1v1h-1zM16 1h1v1h-1zM18 1h1v1h-1zM20 1h1v1h-1zM23 1h1v1h-1zM24 1h1v1h-1zM25 1h1v1h-1zM26 1h1v1h-1zM27 1h1v1h-1zM28 1h1v1h-1zM29 1h1v1h-1zM1 2h1v1h-1zM7 2h1v1h-1zM10 2h1v1h-1zM11 2h1v1h-1zM12 2h1v1h-1zM13 2h1v1h-1zM14 2h1v1h-1zM15 2h1v1h-1zM16 2h1v1h-1zM17 2h1v1h-1zM18 2h1v1h-1zM21 2h1v1h-1zM23 2h1v1h-1zM29 2h1v1h-1zM1 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM5 3h1v1h-1zM7 3h1v1h-1zM9 3h1v1h-1zM12 3h1v1h-1zM14 3h1v1h-1zM16 3h1v1h-1zM20 3h1v1h-1zM21 3h1v1h-1zM23 3h1v1h-1zM25 3h1v1h-1zM26 3h1v1h-1zM27 3h1v1h-1zM29 3h1v1h-1zM1 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM5 4h1v1h-1zM7 4h1v1h-1zM9 4h1v1h-1zM10 4h1v1h-1zM15 4h1v1h-1zM16 4h1v1h-1zM18 4h1v1h-1zM20 4h1v1h-1zM23 4h1v1h-1zM25 4h1v1h-1zM26 4h1v1h-1zM27 4h1v1h-1zM29 4h1v1h-1zM1 5h1v1h-1zM3 5h1v1h-1zM4 5h1v1h-1zM5 5h1v1h-1zM7 5h1v1h-1zM9 5h1v1h-1zM10 5h1v1h-1zM11 5h1v1h-1zM13 5h1v1h-1zM16 5h1v1h-1zM17 5h1v1h-1zM18 5h1v1h-1zM19 5h1v1h-1zM20 5h1v1h-1zM23 5h1v1h-1zM25 5h1v1h-1zM26 5h1v1h-1zM27 5h1v1h-1zM29 5h1v1h-1zM1 6h1v1h-1zM7 6h1v1h-1zM9 6h1v1h-1zM19 6h1v1h-1zM21 6h1v1h-1zM23 6h1v1h-1zM29 6h1v1h-1zM1 7h1v1h-1zM2 7h1v1h-1zM3 7h1v1h-1zM4 7h1v1h-1zM5 7h1v1h-1zM6 7h1v1h-1zM7 7h1v1h-1zM9 7h1v1h-1zM11 7h1v1h-1zM13 7h1v1h-1zM15 7h1v1h-1zM17 7h1v1h-1zM19 7h1v1h-1zM21 7h1v1h-1zM23 7h1v1h-1zM24 7h1v1h-1zM25 7h1v1h-1zM26 7h1v1h-1zM27 7h1v1h-1zM28 7h1v1h-1zM29 7h1v1h-1zM9 8h1v1h-1zM12 8h1v1h-1zM13 8h1v1h-1zM15 8h1v1h-1zM17 8h1v1h-1zM21 8h1v1h-1zM1 9h1v1h-1zM3 9h1v1h-1zM4 9h1v1h-1zM5 9h1v1h-1zM6 9h1v1h-1zM7 9h1v1h-1zM12 9h1v1h-1zM13 9h1v1h-1zM17 9h1v1h-1zM18 9h1v1h-1zM23 9h1v1h-1zM24 9h1v1h-1zM25 9h1v1h-1zM26 9h1v1h-1zM27 9h1v1h-1zM8 10h1v1h-1zM11 10h1v1h-1zM12 10h1v1h-1zM14 10h1v1h-1zM15 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM19 10h1v1h-1zM20 10h1v1h-1zM21 10h1v1h-1zM22 10h1v1h-1zM23 10h1v1h-1zM24 10h1v1h-1zM25 10h1v1h-1zM29 10h1v1h-1zM2 11h1v1h-1zM5 11h1v1h-1zM6 11h1v1h-1zM7 11h1v1h-1zM9 11h1v1h-1zM10 11h1v1h-1zM11 11h1v1h-1zM14 11h1v1h-1zM15 11h1v1h-1zM16 11h1v1h-1zM17 11h1v1h-1zM18 11h1v1h-1zM22 11h1v1h-1zM24 11h1v1h-1zM25 11h1v1h-1zM3 12h1v1h-1zM4 12h1v1h-1zM5 12h1v1h-1zM6 12h1v1h-1zM8 12h1v1h-1zM10 12h1v1h-1zM12 12h1v1h-1zM14 12h1v1h-1zM16 12h1v1h-1zM19 12h1v1h-1zM20 12h1v1h-1zM21 12h1v1h-1zM24 12h1v1h-1zM26 12h1v1h-1zM28 12h1v1h-1zM2 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h1v1h-1zM12 13h1v1h-1zM15 13h1v1h-1zM16 13h1v1h-1zM18 13h1v1h-1zM20 13h1v1h-1zM26 13h1v1h-1zM27 13h1v1h-1zM1 14h1v1h-1zM3 14h1v1h-1zM8 14h1v1h-1zM9 14h1v1h-1zM10 14h1v1h-1zM13 14h1v1h-1zM16 14h1v1h-1zM17 14h1v1h-1zM19 14h1v1h-1zM20 14h1v1h-1zM21 14h1v1h-1zM23 14h1v1h-1zM24 14h1v1h-1zM25 14h1v1h-1zM29 14h1v1h-1zM3 15h1v1h-1zM7 15h1v1h-1zM8 15h1v1h-1zM9 15h1v1h-1zM10 15h1v1h-1zM12 15h1v1h-1zM21 15h1v1h-1zM22 15h1v1h-1zM24 15h1v1h-1zM26 15h1v1h-1zM27 15h1v1h-1zM1 16h1v1h-1zM2 16h1v1h-1zM3 16h1v1h-1zM4 16h1v1h-1zM5 16h1v1h-1zM6 16h1v1h-1zM11 16h1v1h-1zM15 16h1v1h-1zM17 16h1v1h-1zM19 16h1v1h-1zM22 16h1v1h-1zM28 16h1v1h-1zM2 17h1v1h-1zM4 17h1v1h-1zM7 17h1v1h-1zM9 17h1v1h-1zM17 17h1v1h-1zM18 17h1v1h-1zM20 17h1v1h-1zM22 17h1v1h-1zM26 17h1v1h-1zM27 17h1v1h-1zM1 18h1v1h-1zM3 18h1v1h-1zM5 18h1v1h-1zM9 18h1v1h-1zM10 18h1v1h-1zM13 18h1v1h-1zM14 18h1v1h-1zM15 18h1v1h-1zM16 18h1v1h-1zM18 18h1v1h-1zM19 18h1v1h-1zM20 18h1v1h-1zM21 18h1v1h-1zM22 18h1v1h-1zM23 18h1v1h-1zM24 18h1v1h-1zM25 18h1v1h-1zM27 18h1v1h-1zM29 18h1v1h-1zM1 19h1v1h-1zM3 19h1v1h-1zM4 19h1v1h-1zM5 19h1v1h-1zM6 19h1v1h-1zM7 19h1v1h-1zM8 19h1v1h-1zM10 19h1v1h-1zM11 19h1v1h-1zM14 19h1v1h-1zM15 19h1v1h-1zM16 19h1v1h-1zM17 19h1v1h-1zM19 19h1v1h-1zM23 19h1v1h-1zM24 19h1v1h-1zM25 19h1v1h-1zM27 19h1v1h-1zM1 20h1v1h-1zM4 20h1v1h-1zM6 20h1v1h-1zM11 20h1v1h-1zM12 20h1v1h-1zM14 20h1v1h-1zM16 20h1v1h-1zM21 20h1v1h-1zM22 20h1v1h-1zM23 20h1v1h-1zM25 20h1v1h-1zM28 20h1v1h-1zM1 21h1v1h-1zM4 21h1v1h-1zM7 21h1v1h-1zM8 21h1v1h-1zM10 21h1v1h-1zM11 21h1v1h-1zM13 21h1v1h-1zM15 21h1v1h-1zM16 21h1v1h-1zM18 21h1v1h-1zM20 21h1v1h-1zM21 21h1v1h-1zM22 21h1v1h-1zM23 21h1v1h-1zM24 21h1v1h-1zM25 21h1v1h-1zM27 21h1v1h-1zM28 21h1v1h-1zM29 21h1v1h-1zM9 22h1v1h-1zM12 22h1v1h-1zM13 22h1v1h-1zM16 22h1v1h-1zM17 22h1v1h-1zM21 22h1v1h-1zM25 22h1v1h-1zM26 22h1v1h-1zM27 22h1v1h-1zM28 22h1v1h-1zM29 22h1v1h-1zM1 23h1v1h-1zM2 23h1v1h-1zM3 23h1v1h-1zM4 23h1v1h-1zM5 23h1v1h-1zM6 23h1v1h-1zM7 23h1v1h-1zM11 23h1v1h-1zM12 23h1v1h-1zM18 23h1v1h-1zM19 23h1v1h-1zM20 23h1v1h-1zM21 23h1v1h-1zM23 23h1v1h-1zM25 23h1v1h-1zM26 23h1v1h-1zM27 23h1v1h-1zM1 24h1v1h-1zM7 24h1v1h-1zM9 24h1v1h-1zM11 24h1v1h-1zM15 24h1v1h-1zM17 24h1v1h-1zM19 24h1v1h-1zM20 24h1v1h-1zM21 24h1v1h-1zM25 24h1v1h-1zM28 24h1v1h-1zM29 24h1v1h-1zM1 25h1v1h-1zM3 25h1v1h-1zM4 25h1v1h-1zM5 25h1v1h-1zM7 25h1v1h-1zM9 25h1v1h-1zM12 25h1v1h-1zM13 25h1v1h-1zM18 25h1v1h-1zM19 25h1v1h-1zM21 25h1v1h-1zM22 25h1v1h-1zM23 25h1v1h-1zM24 25h1v1h-1zM25 25h1v1h-1zM27 25h1v1h-1zM29 25h1v1h-1zM1 26h1v1h-1zM3 26h1v1h-1zM4 26h1v1h-1zM5 26h1v1h-1zM7 26h1v1h-1zM9 26h1v1h-1zM13 26h1v1h-1zM14 26h1v1h-1zM15 26h1v1h-1zM16 26h1v1h-1zM18 26h1v1h-1zM21 26h1v1h-1zM26 26h1v1h-1zM27 26h1v1h-1zM1 27h1v1h-1zM3 27h1v1h-1zM4 27h1v1h-1zM5 27h1v1h-1zM7 27h1v1h-1zM9 27h1v1h-1zM10 27h1v1h-1zM11 27h1v1h-1zM12 27h1v1h-1zM13 27h1v1h-1zM16 27h1v1h-1zM17 27h1v1h-1zM20 27h1v1h-1zM21 27h1v1h-1zM22 27h1v1h-1zM23 27h1v1h-1zM24 27h1v1h-1zM25 27h1v1h-1zM26 27h1v1h-1zM27 27h1v1h-1zM28 27h1v1h-1zM1 28h1v1h-1zM7 28h1v1h-1zM13 28h1v1h-1zM14 28h1v1h-1zM15 28h1v1h-1zM16 28h1v1h-1zM21 28h1v1h-1zM23 28h1v1h-1zM24 28h1v1h-1zM26 28h1v1h-1zM28 28h1v1h-1zM1 29h1v1h-1zM2 29h1v1h-1zM3 29h1v1h-1zM4 29h1v1h-1zM5 29h1v1h-1zM6 29h1v1h-1zM7 29h1v1h-1zM9 29h1v1h-1zM12 29h1v1h-1zM13 29h1v1h-1zM14 29h1v1h-1zM16 29h1v1h-1zM17 29h1v1h-1zM18 29h1v1h-1zM19 29h1v1h-1zM20 29h1v1h-1zM23 29h1v1h-1zM24 29h1v1h-1zM25 29h1v1h-1zM27 29h1v1h-1z"/></svg>`;

  /* ================= uygulama indirme ================= */
  const API = 'https://api.github.com/repos/blucochin-sys/gakmaps-data/releases?per_page=30', KB = 'gk_indirme';
  const SABIT = { u: 'https://github.com/blucochin-sys/gakmaps-data/releases/download/android-1.0.0/GakMaps.apk', s: '1.0.0', b: 321197, n: null, t: 0 };
  let bilgi = Object.assign({}, SABIT, oku(KB) || {}), sayT = 0;
  const uygulamada = () => { try { if (/[?&]uyg=1\b/.test(location.search)) sessionStorage.setItem('gk_uyg', '1'); return sessionStorage.getItem('gk_uyg') === '1' || matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches && !document.fullscreenElement; } catch (_) { return false; } };
  const sayi = n => n < 1000 ? String(n) : n < 1e6 ? (n / 1000).toLocaleString('tr', { maximumFractionDigits: n < 1e4 ? 1 : 0 }) + ' B' : (n / 1e6).toLocaleString('tr', { maximumFractionDigits: 1 }) + ' Mn';
  const boy = b => (b / 1048576).toLocaleString('tr', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MB';
  /* Sayı GakMaps'in kendi sayacından gelir: İndir'e basıldığı an artar, açık olan her ekranda birkaç saniyede görünür. */
  const SY = 'https://fooomakmkcyunxhhrdus.supabase.co/rest/v1/rpc/gk_indir', SK = 'sb_publishable_NEdom2JneMddDeDJcerOpA_GQUeGkwd';
  let surT = 0, sayYol = 0;
  async function indirmeSay(artir) {
    if (sayYol && !artir) return; sayYol++;
    try { const r = await fetch(SY, { method: 'POST', keepalive: true, headers: { apikey: SK, 'content-type': 'application/json' }, body: JSON.stringify({ artir: artir === true }) }); const n = r.ok ? await r.json() : null; if (typeof n === 'number') { bilgi.n = Math.max(n, bilgi.g || 0, artir ? bilgi.n || 0 : 0); yaz(KB, bilgi); indirYaz(); } } catch (_) {} finally { sayYol--; }
  }
  /* hangi telefonlara iniyor: yalnız model ve Android sürümü toplu sayılır, kişiye ait bir bilgi gönderilmez */
  async function cihazYaz(t) {
    const ua = navigator.userAgent; if (!/Android/.test(ua)) return; let m = '', s = ''; try { const h = await navigator.userAgentData.getHighEntropyValues(['model', 'platformVersion']); m = h.model || ''; s = (h.platformVersion || '').split('.')[0]; } catch (_) {} const u = /Android ([\d.]+);(?: [a-z]{2}[-_][a-z]{2};)? ([^;)]+?)(?: Build|;|\))/i.exec(ua); if (!m && u && u[2] !== 'K') m = u[2]; if (!s && u) s = u[1];
    try { const r = await fetch(SY.replace('gk_indir', 'gk_cihaz_yaz'), { method: 'POST', keepalive: true, headers: { apikey: SK, 'content-type': 'application/json' }, body: JSON.stringify({ t, m, s }) }); return r.ok; } catch (_) { return false; }
  }
  const acikMi = () => { const k = q('#gkIn'); return !!(k && k.classList.contains('on')); };
  function sayDongu() { clearTimeout(sayT); sayT = setTimeout(async () => { if (!document.hidden) { await indirmeSay(); surumBak(); } sayDongu(); }, acikMi() ? 4000 : 15000); }
  /* yalnız son sürümün adresi, boyutu ve numarası */
  async function surumBak() {
    if (Date.now() - surT < 3e5) return; surT = Date.now();
    try {
      const r = await fetch(API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-cache' }); if (!r.ok) return; const l = await r.json(); let son = null, top = 0;
      for (const x of l) { if (x.draft) continue; for (const a of x.assets || []) if (/\.apk$/i.test(a.name)) { top += +a.download_count || 0; if (!son || Date.parse(x.published_at) > son.p) son = { p: Date.parse(x.published_at), u: a.browser_download_url, b: a.size, s: x.tag_name.replace(/^android-v?/, '') }; } }
      if (!son) return; bilgi.u = son.u; bilgi.s = son.s; bilgi.b = son.b; /* dosyanın gerçekten indirilme sayısı: düğme sayacı geride kalırsa bu geçerlidir */ if (top > (bilgi.n || 0)) bilgi.n = top; bilgi.g = top; yaz(KB, bilgi); indirYaz();
    } catch (_) {}
  }
  function indirYaz() {
    const d = q('#gkIndir small'); if (d) { d.textContent = bilgi.n == null ? 'Android' : sayi(bilgi.n) + ' indirme'; }
    const k = q('#gkIn'); if (!k) return; const s = (x, v) => { const e = q(`[data-s=${x}]`, k); if (e) e.textContent = v; };
    s('n', bilgi.n == null ? '–' : sayi(bilgi.n)); s('b', boy(bilgi.b)); s('v', bilgi.s); q('.bt', k).href = bilgi.u;
  }
  function indirAc() {
    let k = q('#gkIn'); const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!k) {
      k = el('div', 'gkIn', `<div class="kt" role="dialog" aria-modal="true" aria-label="GakMaps uygulamasını indir"><button type="button" class="x" aria-label="Kapat">${ik('x')}</button>
        <div class="us"><img src="/icon-512.png" alt=""><div><b>GakMaps</b><span>Canlı hava haritası, Android uygulaması</span></div></div>
        <div class="sy"><div><b data-s="n"></b><span>indirme</span></div><div><b data-s="b"></b><span>boyut</span></div><div><b>5.0+</b><span>Android</span></div><div><b data-s="v"></b><span>sürüm</span></div></div>
        <a class="bt" download="GakMaps.apk" rel="noopener">${ik('download-simple')}İndir</a>
        ${ios ? '<p class="io">iPhone ve iPad için: Safari\'de Paylaş düğmesine bas, "Ana Ekrana Ekle"yi seç. GakMaps tam ekran uygulama gibi açılır.</p>' : '<ol><li>İnen GakMaps.apk dosyasına dokun.</li><li>Telefon sorarsa tarayıcına "Bu kaynaktan yükle" iznini ver.</li><li>Yükle\'ye bas, GakMaps ana ekranına gelir.</li></ol>'}
        <div class="kr">${QR}<span>Telefonuna indirmek için kamerayı bu koda tut.</span></div></div>`);
      document.body.appendChild(k); const kapa = () => k.classList.remove('on');
      k.addEventListener('mousedown', e => { if (e.target === k) kapa(); }); q('.x', k).onclick = kapa; document.addEventListener('keydown', e => { if (e.key === 'Escape') kapa(); });
      q('.bt', k).addEventListener('click', () => { const e = q('[data-s=n]', k); e.classList.remove('art'); void e.offsetWidth; e.classList.add('art'); bilgi.g = (bilgi.g || bilgi.n || 0) + 1; bilgi.n = Math.max(bilgi.n || 0, bilgi.g); indirYaz(); surT = 0; indirmeSay(true); cihazYaz('indirme'); sayDongu(); });
    }
    indirYaz(); k.classList.add('on'); indirmeSay(); surumBak(); sayDongu();
  }
  window.gkIndirAc = indirAc;
  function indirKur() {
    if (uygulamada()) { document.documentElement.classList.add('gk-uyg'); if (!oku('gk_cihaz1')) setTimeout(() => cihazYaz('uygulama').then(r => r && yaz('gk_cihaz1', 1)), 4000); return; }
    const t = q('#topbar'); if (!t || q('#gkIndir')) return;
    const b = el('button', 'gkIndir', `${ik('android-logo')}<span><b>İndir</b><small></small></span>`); b.type = 'button'; b.setAttribute('aria-label', 'GakMaps Android uygulamasını indir'); b.onclick = indirAc;
    const s = q('#searchWrap'); s.after(b); indirYaz(); setTimeout(() => { indirmeSay(); surumBak(); sayDongu(); }, 1200); document.addEventListener('visibilitychange', () => { if (!document.hidden) indirmeSay(); });
    if (/[?&]indir=1\b/.test(location.search)) setTimeout(indirAc, 1200);
  }

  /* ================= yakınlaştırma düğmeleri: harita katmanlarının dışına alınır ================= */
  function zoomKur() { const z = q('.leaflet-control-zoom'); if (!z || q('#gkZoom')) return; const k = el('div', 'gkZoom'); document.body.appendChild(k); k.appendChild(z); }

  /* ================= konumum ================= */
  let ben = null, benIm = null;
  const say = (m, ms) => { try { toast(m, ms); } catch (_) {} };
  function konum(cb) {
    if (!navigator.geolocation) { say('Bu tarayıcı konum vermiyor.'); return; }
    const b = q('#gkAlt [data-m=ko]'); b && b.classList.add('bk');
    navigator.geolocation.getCurrentPosition(p => { b && b.classList.remove('bk'); ben = { lat: p.coords.latitude, lng: p.coords.longitude, t: Date.now() };
      try { if (benIm) map.removeLayer(benIm); benIm = L.marker([ben.lat, ben.lng], { icon: L.divIcon({ className: 'gk-ben', iconSize: [18, 18] }), interactive: false, keyboard: false }).addTo(map); } catch (_) {} cb && cb(ben);
    }, () => { b && b.classList.remove('bk'); say('Konum alınamadı. Konum iznini kontrol et.', 4200); }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }
  function konumaGit() { konum(b => { try { map.flyTo([b.lat, b.lng], Math.max(8, map.getZoom()), { duration: 1.1 }); map.once('moveend', () => { try { pickSet(L.latLng(b.lat, b.lng)); } catch (_) {} }); } catch (e) { console.warn(e); } }); }

  /* ================= rüzgâr pusulası ================= */
  const YON = ['Kuzeyden', 'Kuzeydoğudan', 'Doğudan', 'Güneydoğudan', 'Güneyden', 'Güneybatıdan', 'Batıdan', 'Kuzeybatıdan'];
  const GORE = ['tam karşından', 'sağ önünden', 'sağından', 'sağ arkandan', 'arkandan', 'sol arkandan', 'solundan', 'sol önünden'];
  let ps = null, bas = null, psT = 0, dA = 0, oA = 0;
  const yakin = (eski, yeni) => eski + ((yeni - eski) % 360 + 540) % 360 - 180;
  function pusVeri() { if (!ben) return null; try { const a = clampLat(ben.lat), o = normLon(ben.lng), y = interpolateDenseValue(a, o, 'direction'), h = localLayerValue(a, o, 'wind'), g = localLayerValue(a, o, 'gust'); return h == null ? null : { y, h, g }; } catch (_) { return null; } }
  const clampLat = v => Math.max(-85, Math.min(85, v));
  function pusCiz() {
    if (!ps || !ps.classList.contains('on')) return; const v = pusVeri(), b = bas == null ? 0 : bas;
    dA = yakin(dA, -b); q('.dn', ps).style.transform = `rotate(${dA}deg)`;
    const ok = q('.ok', ps); ok.style.display = v && Number.isFinite(v.y) ? '' : 'none';
    if (v && Number.isFinite(v.y)) { oA = yakin(oA, v.y + 180 - b); ok.style.transform = `rotate(${oA}deg)`; }
    q('.hz', ps).textContent = v ? formatUnitValue('wind', v.h, settings.wind, true) : '–';
    q('.yn', ps).textContent = !v ? (ben ? 'Rüzgâr verisi yükleniyor' : 'Konum bekleniyor') : !Number.isFinite(v.y) ? '' : bas == null ? YON[Math.round(v.y / 45) % 8] + ' esiyor' : 'Rüzgâr ' + GORE[Math.round((((v.y - b) % 360 + 360) % 360) / 45) % 8] + ' esiyor';
    q('.hm', ps).textContent = v ? (v.g != null ? 'Hamle ' + formatUnitValue('wind', Math.max(v.g, v.h), settings.wind, true) + ' · ' : '') + (bas != null && Number.isFinite(v.y) ? YON[Math.round(v.y / 45) % 8] + ' · ' : '') + q('#hourLbl').textContent.replace(/^.*· /, '') : '';
  }
  function yonOku(e) { let h = null; if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading; else if (e.absolute && e.alpha != null) h = 360 - e.alpha; if (h == null) return; h += (screen.orientation && screen.orientation.angle) || 0; h = (h % 360 + 360) % 360; bas = bas == null ? h : ((bas + (((h - bas) % 360 + 540) % 360 - 180) * .3) % 360 + 360) % 360; if (!psT) psT = requestAnimationFrame(() => { psT = 0; pusCiz(); }); }
  let pusSay = 0;
  async function pusula() {
    if (ps && ps.classList.contains('on')) return pusKapa();
    if (!ps) { ps = el('div', 'gkPus', `<button type="button" class="x" aria-label="Kapat">${ik('x')}</button><div class="gl"><div class="dn">${ik('compass-rose')}<i class="k">K</i><i class="d">D</i><i class="g">G</i><i class="b">B</i></div><div class="ok">${ik('navigation-arrow')}</div></div><div class="hz"></div><div class="yn"></div><span class="hm"></span>`); ps.setAttribute('role', 'dialog'); ps.setAttribute('aria-label', 'Rüzgâr pusulası'); document.body.appendChild(ps); q('.x', ps).onclick = pusKapa; q('.ok .gki', ps).style.transform = 'rotate(45deg)'; }
    ps.classList.add('on'); bas = null; pusCiz();
    try { if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission) await DeviceOrientationEvent.requestPermission(); } catch (_) {}
    addEventListener('deviceorientationabsolute', yonOku); addEventListener('deviceorientation', yonOku);
    if (!ben || Date.now() - ben.t > 6e5) konum(pusCiz); clearInterval(pusSay); pusSay = setInterval(pusCiz, 1000);
  }
  function pusKapa() { ps && ps.classList.remove('on'); removeEventListener('deviceorientationabsolute', yonOku); removeEventListener('deviceorientation', yonOku); clearInterval(pusSay); }

  /* ================= temiz görünüm ================= */
  let tzTam = false, tzSay = 0, tzBas = null;
  const temizMi = () => document.body.classList.contains('gk-temiz');
  const tzYaz = () => { const e = q('#gkTz'); if (!e) return; let k = ''; try { k = LAYER_TITLE[state.layer] || (AUXL[state.layer] && AUXL[state.layer].title) || ''; } catch (_) {} const t = (k ? k + ' · ' : '') + q('#hourLbl').textContent; if (e.textContent !== t) e.textContent = t; };
  function temiz(v) {
    if (v === temizMi()) return; if (v) { if (ps) pusKapa(); if (!q('#gkTz')) document.body.appendChild(el('div', 'gkTz')); tzYaz(); tzSay = setInterval(tzYaz, 250); } else clearInterval(tzSay);
    document.body.classList.toggle('gk-temiz', v); setTimeout(() => { try { renderScale(); updateScalePointer(); } catch (_) {} }, 60);
    if (v) { const d = document.documentElement; if (d.requestFullscreen && !document.fullscreenElement) d.requestFullscreen({ navigationUI: 'hide' }).then(() => { tzTam = true; }).catch(() => {}); }
    else if (tzTam) { tzTam = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && tzTam) { tzTam = false; temiz(false); } });
  document.addEventListener('pointerdown', e => { if (temizMi()) tzBas = [e.clientX, e.clientY, Date.now()]; }, true);
  document.addEventListener('click', e => { if (!temizMi()) return; e.stopImmediatePropagation(); e.preventDefault(); if (tzBas && Math.hypot(e.clientX - tzBas[0], e.clientY - tzBas[1]) < 10 && Date.now() - tzBas[2] < 600) temiz(false); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && temizMi()) temiz(false); });
  window.gkTemiz = temiz;

  /* ================= dokunsal geri bildirim ve açık ekran ================= */
  function dokunus() {
    let son = null; const t = v => { try { navigator.vibrate && navigator.vibrate(v); } catch (_) {} };
    document.addEventListener('input', e => { if (e.target.id !== 'hourRange' || !matchMedia('(pointer:coarse)').matches) return; const v = Math.floor(+e.target.value); if (v !== son) { t(v % 24 === 0 ? 18 : 6); son = v; } });
    let kilit = null; const pb = q('#playBtn'); if (!pb || !navigator.wakeLock) return;
    const esle = async () => { const o = pb.classList.contains('on') && !document.hidden; try { if (o && !kilit) { kilit = await navigator.wakeLock.request('screen'); kilit.addEventListener('release', () => { kilit = null; }); } else if (!o && kilit) { await kilit.release(); kilit = null; } } catch (_) { kilit = null; } };
    new MutationObserver(esle).observe(pb, { attributes: true, attributeFilter: ['class'] }); document.addEventListener('visibilitychange', esle);
  }

  /* ================= telefon: haritanın üstünde yalnız iki düğme (konumum, menü); katman, model, görünüm ve araçlar sağdan açılan tek menüdedir ================= */
  const MQ = matchMedia('(max-width:760px),(max-height:480px) and (orientation:landscape)');
  const ILK = ['wind', 'rain', 'temp', 'radar', 'cloud', 'wave', 'storm', 'snow', 'gust'];
  let ck = null, grup = '', hepsi = false;
  function cekKapa() { document.body.classList.remove('gk-cek'); }
  function izgara() {
    const U = window.gkUI, g = q('.iz', ck), D = U.G.filter(x => !grup || x.k === grup).flatMap(x => x.l).filter(x => U.hazir(x[0])), L = grup || hepsi ? D : ILK.map(k => D.find(x => x[0] === k)).filter(Boolean);
    if (!grup && !hepsi) for (const x of D) { if (L.length >= 9) break; if (!L.includes(x)) L.push(x); }
    g.innerHTML = ''; g.classList.toggle('ilk', !grup && !hepsi); for (const [k, n] of L) { const b = el('button', null, `<i class="kg" style="${U.kg(k)}"></i><span>${n}</span>`); b.type = 'button'; b.dataset[k[0] === '!' ? 'canli' : k[0] === '*' ? 'ozel' : 'layer'] = k.replace(/^[*!]/, ''); b.onclick = () => { U.sec(k); cekKapa(); }; g.appendChild(b); }
    const d = q('.dh', ck), kal = D.length - L.length; d.hidden = !!grup || (!hepsi && kal < 1); d.innerHTML = hepsi ? `Daha az göster${ik('caret-down')}` : `Tüm katmanlar (${D.length})${ik('caret-down')}`; d.classList.toggle('ac', hepsi);
    ck.querySelectorAll('.cp button').forEach(b => b.classList.toggle('on', b.dataset.g === grup)); cekIsaret();
  }
  function cekIsaret() { let k = ''; try { k = state.layer; } catch (_) {} ck.querySelectorAll('.iz [data-layer]').forEach(b => b.classList.toggle('on', b.dataset.layer === k)); ck.querySelectorAll('.iz [data-canli]').forEach(b => { try { b.classList.toggle('on', gkEcoOn(b.dataset.canli)); } catch (_) {} }); }
  function ayarlar() { const a = q('.ay', ck); a.innerHTML = ''; for (const n of ['Harita türü', 'Şehirlerde değer göster', 'Rüzgâr akışı', 'Basınç çizgileri', 'Ülke ve il sınırları']) { const d = gkUI.ayar(n); if (d) { const x = d.slice(); x[3] = ''; a.appendChild(gkUI.satir(x)); } } }
  const ARAC = [['planet', '3D Dünya', () => gkOpenD3('/dunya3d/')], ['compass', 'Rüzgâr pusulası', () => pusula()], ['corners-out', 'Temiz görünüm', () => temiz(true)], ['ruler', 'Mesafe ölç', () => gkUI.arac('ol')], ['pencil-line', 'Haritaya çiz', () => gkUI.arac('ci')], ['image', 'Çıktı al', () => gkCikti()], ['sparkle', 'Kitos', () => openKitos()], ['list', 'Tüm menü', () => openMenu()]];
  const UST = [['star', 'Favoriler', () => menuShow('favs')], ['bell', 'Bildirimler', () => menuShow('notify')], ['share-fat', 'Paylaş', () => gkCikti('paylas')], ['gear-six', 'Ayarlar', () => menuShow('settings')]];
  function cekKur() {
    ck = el('aside', 'gkCek', `<div class="us">${UST.map((x, i) => `<button type="button" data-u="${i}">${ik(x[0])}<span>${x[1]}</span></button>`).join('')}<button type="button" class="x" aria-label="Kapat">${ik('x')}</button></div><div class="ka">
      <div class="cp"><button type="button" data-g="">Tümü</button>${gkUI.G.map(g => `<button type="button" data-g="${g.k}">${g.n}</button>`).join('')}</div><div class="iz"></div><button type="button" class="dh"></button>
      <h3>Tahmin modeli</h3><div class="mo"></div><h3>Haritada göster</h3><div class="ay"></div><h3>Zaman</h3><div class="za"><label>Dakika</label><label>Oynatma hızı</label></div>
      <h3>Araçlar</h3><div class="ar">${ARAC.map((x, i) => `<button type="button" data-a="${i}">${ik(x[0])}<span>${x[1]}</span></button>`).join('')}</div>
      <button type="button" class="ta"><b>GakMaps Tam Sürüm</b><small data-say></small></button></div>`);
    ck.setAttribute('role', 'dialog'); ck.setAttribute('aria-label', 'Katmanlar ve harita menüsü'); document.body.appendChild(ck); const p = el('div', 'gkCekP'); p.onclick = cekKapa; document.body.appendChild(p);
    q('.x', ck).onclick = cekKapa; q('.dh', ck).onclick = () => { hepsi = !hepsi; izgara(); }; q('.cp', ck).onclick = e => { const b = e.target.closest('button'); if (b) { grup = b.dataset.g; izgara(); } };
    ck.addEventListener('click', e => { const b = e.target.closest('[data-u],.ar [data-a]'); if (!b) return; cekKapa(); (b.dataset.u != null ? UST[+b.dataset.u] : ARAC[+b.dataset.a])[2](); });
    q('.ta', ck).onclick = () => { cekKapa(); window.gkTam && gkTam(); }; q('.mo', ck).addEventListener('click', e => { if (e.target.closest('button')) setTimeout(cekKapa, 60); });
    /* sağa kaydırınca kapanır */ let t0 = null; ck.addEventListener('touchstart', e => { t0 = e.target.closest('input') ? null : [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true }); ck.addEventListener('touchend', e => { if (!t0) return; const a = e.changedTouches[0], dx = a.clientX - t0[0], dy = Math.abs(a.clientY - t0[1]); t0 = null; if (dx > 70 && dy < 60) cekKapa(); }, { passive: true });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') cekKapa(); });
  }
  function cekAc() { if (!window.gkUI) return; if (!ck) { cekKur(); yerDegis(); } izgara(); ayarlar(); const k = window.gkKalan && gkKalan(), s = q('.ta small', ck); if (k) s.textContent = k.bitti ? 'Yayında' : `${k.h ? k.h + ' hafta ' : ''}${k.sa} saat ${k.dk} dk`; void ck.offsetWidth; document.body.classList.add('gk-cek'); }
  /* model düğmeleri, dakika ve hız telefonda menüde, geniş ekranda alt çubukta durur; düğmelerin kendisi taşınır, hiçbiri kaybolmaz */
  function yerDegis() {
    const m = q('#modelRow'), d = q('#minRange'), h = q('#playSpd'); if (!m || !d || !h) return; const tl = MQ.matches;
    if (tl && !ck) { if (!window.gkUI) return; cekKur(); } if (!ck) return;
    if (tl) { if (m.parentNode !== q('.mo', ck)) { q('.mo', ck).appendChild(m); const L = ck.querySelectorAll('.za label'); L[0].appendChild(d); L[1].appendChild(h); } }
    else if (m.parentNode.id !== 'bottombar') { q('#bottombar').prepend(m); q('#hourNow').before(d); q('#playBtn').after(h); cekKapa(); }
  }
  function mobKur() {
    const m = el('div', 'gkAlt', `<button type="button" data-m="ko" aria-label="Konumum">${ik('crosshair')}</button><button type="button" data-m="me" aria-label="Katmanlar ve menü">${ik('stack')}</button>`); document.body.appendChild(m);
    m.onclick = e => { const b = e.target.closest('button'); if (b) b.dataset.m === 'ko' ? konumaGit() : cekAc(); };
    const bek = () => { if (window.gkUI) { yerDegis(); return; } setTimeout(bek, 60); }; bek(); MQ.addEventListener ? MQ.addEventListener('change', yerDegis) : addEventListener('resize', yerDegis);
  }
  window.gkCekAc = cekAc;
  function basla() { indirKur(); mobKur(); dokunus(); const b = setInterval(() => { if (!q('.leaflet-control-zoom')) return; clearInterval(b); zoomKur(); }, 120); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();
})();
