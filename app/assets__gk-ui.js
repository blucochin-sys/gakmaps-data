/* GakMaps arayüzü (v35): sağ katman paneli, menü ve ayar merkezi, harita araçları, çıktı ve paylaşım, geçiş animasyonu.
   index.html içindeki klasik betikten sonra yüklenir; oradaki menuShow / openMenu / closeMenu / renderSettingsView işlevlerinin yerine geçer. */
(function () {
  'use strict';
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const ik = n => `<span class="gki">${window.gkIkon ? gkIkon(n) : ''}</span>`;
  const q = (s, k) => (k || document).querySelector(s);
  const logo = () => { const i = q('#brand img'); return i ? i.getAttribute('src') : '/apple-touch-icon.png'; };
  const tel = () => innerWidth <= 760 || innerHeight <= 480, cekmece = () => tel() || innerWidth < 1000;
  const kaydet = () => { try { saveSettings(); } catch (_) {} };

  /* ================= katman grupları ================= */
  const G = [
    { k: 'ruzgar', n: 'Rüzgâr', i: 'wind', c: '#5fb6e8', l: [['wind', 'Rüzgâr', 'wind'], ['gust', 'Ani rüzgâr', 'windmill'], ['shear', 'Rüzgâr makası', 'waveform']] },
    { k: 'yagis', n: 'Yağış', i: 'cloud-rain', c: '#6f9dff', l: [['rain', 'Yağmur', 'cloud-rain'], ['ptype', 'Yağış türü', 'drop-half'], ['tprec', 'Toplam yağış', 'drop'], ['radar', 'Radar', 'broadcast']] },
    { k: 'kar', n: 'Kar', i: 'cloud-snow', c: '#c4dcff', l: [['snow', 'Yeni kar', 'cloud-snow'], ['snowd', 'Kar kalınlığı', 'snowflake'], ['tsnow', 'Toplam kar', 'mountains']] },
    { k: 'sicaklik', n: 'Sıcaklık', i: 'thermometer-hot', c: '#ff9a62', l: [['temp', 'Sıcaklık', 'thermometer-simple'], ['feels', 'Hissedilen', 'thermometer-hot'], ['dew', 'Çiy noktası', 'drop-simple'], ['t850', '850 hPa sıcaklık', 'thermometer-cold']] },
    { k: 'firtina', n: 'Fırtına', i: 'cloud-lightning', c: '#ffd166', l: [['lightning', 'Şimşek', 'lightning'], ['storm', 'Fırtına', 'cloud-lightning'], ['cape', 'Konvektif enerji', 'sun-horizon'], ['*tc', 'Kasırga takipçisi', 'hurricane'], ['*scen', 'Kasırga senaryosu', 'tornado']] },
    { k: 'deniz', n: 'Deniz', i: 'waves', c: '#45cbb2', l: [['wave', 'Dalga', 'waves'], ['swell', 'Ölü dalga', 'wave-sine'], ['swellp', 'Dalga periyodu', 'clock'], ['sst', 'Su sıcaklığı', 'thermometer'], ['current', 'Akıntı', 'path']] },
    { k: 'atmosfer', n: 'Atmosfer', i: 'cloud', c: '#b8c4d8', l: [['cloud', 'Bulut örtüsü', 'cloud'], ['rh', 'Bağıl nem', 'drop-half-bottom'], ['pressure', 'Basınç', 'gauge'], ['fog', 'Sis ve görüş', 'cloud-fog'], ['ozone', 'Ozon tabakası', 'sun'], ['aqi', 'Hava kalitesi', 'leaf'], ['pm', 'Partikül madde', 'dots-nine']] },
    { k: 'eko', n: 'GakEco', i: 'globe-hemisphere-west', c: '#8fd06a', l: [['!planes', 'Uçaklar', 'airplane'], ['!ships', 'Gemiler', 'boat'], ['!quake', 'Depremler', 'waveform'], ['!virus', 'Salgın', 'virus'], ['!jeo', 'Jeopolitik', 'flag'], ['!op', 'Operasyonlar', 'clock-counter-clockwise'], ['*stations', 'İstasyonlar', 'crosshair'], ['*d3', '3D Dünya', 'planet']] }
  ];
  const KG = 'wind|gust|shear|rain|ptype|tprec|radar|snow|snowd|tsnow|temp|feels|dew|t850|lightning|storm|cape|wave|swell|sst|current|cloud|rh|pressure|fog|ozone|aqi|pm|!planes|!ships|!quake|!virus|!jeo|!op|*tc|*scen|*stations|*d3'.split('|');
  const kg = k => { const i = KG.indexOf(k === 'swellp' ? 'swell' : k); return `background-position:0 ${(Math.max(0, i) / (KG.length - 1) * 100).toFixed(3)}%`; };
  const GG = { ruzgar: 'wind', yagis: 'rain', kar: 'snowd', sicaklik: 'temp', firtina: 'cape', deniz: 'wave', atmosfer: 'cloud', eko: '!quake' };
  const SERIT = [['wind', 'Rüzgâr', 'wind', '#5fb6e8'], ['rain', 'Yağmur', 'cloud-rain', '#6f9dff'], ['temp', 'Sıcaklık', 'thermometer-simple', '#ff9a62'], ['snow', 'Kar', 'cloud-snow', '#c4dcff'], ['wave', 'Dalga', 'waves', '#45cbb2'], ['cloud', 'Bulut', 'cloud', '#b8c4d8']];
  let acik = null;
  const hazir = k => /^[*!]/.test(k) || (() => { try { return layerReady(k); } catch (_) { return true; } })();
  function sec(k) {
    if (k[0] === '!') { gkLive(k.slice(1)); }
    else if (k === '*tc') tcOpenGuvenli();
    else if (k === '*d3') gkOpenD3('/dunya3d/');
    else if (k[0] === '*') { try { buildLayersPanel(); lpPick({ k: k.slice(1), live: k === '*stations' }, null); } catch (e) { console.warn(e); } }
    else setLayer(k);
    document.body.classList.remove('dk-ac', 'gk-cek');
  }
  function tcOpenGuvenli() { try { tcOpen(); } catch (_) { menuShow('tc'); } }
  function dockCiz() {
    const sb = q('#sidebar'); if (!sb) return;
    const eski = sb.scrollTop; sb.innerHTML = ''; sb.className = '';
    sb.setAttribute('aria-label', 'Katmanlar');
    const ust = el('div', 'dk-ust', `<b>Katmanlar</b><button type="button" id="dkDar" aria-label="Paneli daralt">${ik('sidebar-simple')}</button>`); sb.appendChild(ust);
    const tam = el('button', 'dk-tam', `<span><b>GakMaps Tam Sürüm</b><small data-say></small></span>`); tam.type = 'button'; tam.onclick = () => { document.body.classList.remove('dk-ac'); window.gkTam && gkTam(); }; sb.appendChild(tam);
    const gov = el('div', 'dk-gov'); sb.appendChild(gov);
    for (const g of G) {
      const d = el('div', 'dk-g'); d.dataset.g = g.k; d.style.setProperty('--c', g.c);
      const b = el('button', 'dk-b', `<i class="kg" style="${kg(GG[g.k])}"></i><span>${g.n}</span><span class="gki ok">${gkIkon('caret-right')}</span>`); b.type = 'button';
      b.onclick = () => { acik = acik === g.k ? '' : g.k; grupla(); }; d.appendChild(b);
      const l = el('div', 'dk-l'); for (const [k, n, i] of g.l) { if (!hazir(k)) continue; const x = el('button', 'dk-k', `<i class="kg" style="${kg(k)}"></i><span>${n}</span>`); x.type = 'button'; x.dataset[k[0] === '!' ? 'canli' : k[0] === '*' ? 'ozel' : 'layer'] = k.replace(/^[*!]/, ''); x.onclick = () => sec(k); l.appendChild(x); }
      d.appendChild(l); gov.appendChild(d);
    }
    const alt = el('div', 'dk-alt', [['share-fat', 'Paylaş', () => gkCikti('paylas')], ['camera', 'Çıktı al', () => gkCikti()], ['sliders-horizontal', 'Ayarlar', () => menuShow('settings')], ['list', 'Menü', () => openMenu()]].map((x, i) => `<button type="button" data-i="${i}">${ik(x[0] === 'camera' ? 'image' : x[0])}${x[1]}</button>`).join(''));
    alt.onclick = e => { const b = e.target.closest('button'); if (!b) return; document.body.classList.remove('dk-ac'); [() => gkCikti('paylas'), () => gkCikti(), () => menuShow('settings'), () => openMenu()][+b.dataset.i](); };
    sb.appendChild(alt);
    q('#dkDar', sb).onclick = () => { if (cekmece()) document.body.classList.remove('dk-ac'); else dar(true); };
    sb.scrollTop = eski; isaretle(true); sayac();
  }
  function seritCiz() {
    let s = q('#dkSerit'); if (!s) { s = el('nav'); s.id = 'dkSerit'; s.setAttribute('aria-label', 'Hızlı katmanlar'); document.body.appendChild(s); const p = el('div'); p.id = 'dkPerde'; p.onclick = () => document.body.classList.remove('dk-ac'); document.body.appendChild(p); }
    s.innerHTML = `<button type="button" id="menuBtn" aria-label="Katmanlar">${ik('stack')}<span class="y">Katman</span></button>` + SERIT.map(x => `<button type="button" data-layer="${x[0]}" style="--c:${x[3]}"><i class="kg" style="${kg(x[0])}"></i><span class="y">${x[1]}</span></button>`).join('')
      + `<button type="button" id="ecoBtn" ><i class="kg" style="${kg('!quake')}"></i><span class="y">GakEco</span></button><button type="button" class="tam" aria-label="GakMaps Tam Sürüm"><i class="kg" style="${kg('*d3')}"></i><span class="y">Yeni</span></button>`;
    q('#menuBtn', s).onclick = () => { if (cekmece()) document.body.classList.toggle('dk-ac'); else dar(false); };
    q('.tam', s).onclick = () => window.gkTam && gkTam();
    s.querySelectorAll('[data-layer]').forEach(b => { b.onclick = () => setLayer(b.dataset.layer); });
  }
  window.gkUI = { G, kg, sec, hazir, satir: d => satir(d), ayar: n => S.find(d => d[2] === n), arac: a => { const b = A && q(`[data-a=${a}]`, A); if (b) b.click(); }, gorunum: () => degerBekle() };
  function dar(v) { settings.dockDar = !!v; kaydet(); yerles(); }
  function yerles() { document.body.classList.toggle('dk-dar', !!settings.dockDar || innerWidth < 1000); try { map.invalidateSize({ pan: false }); } catch (_) {} try { renderScale(); } catch (_) {} }
  function grupla() { document.querySelectorAll('.dk-g').forEach(d => d.classList.toggle('ac', d.dataset.g === acik)); }
  function isaretle(ac) {
    let k = 'wind'; try { k = state.layer; } catch (_) {}
    document.querySelectorAll('#sidebar [data-layer],#dkSerit [data-layer],#gkCek [data-layer]').forEach(b => { const o = b.dataset.layer === k; b.classList.toggle('on', o); if (o && b.classList.contains('dk-k')) try { b.style.setProperty('--rampa', rampGradientCss(k === 'swell' ? 'swell' : k)); } catch (_) {} });
    document.querySelectorAll('#sidebar [data-canli],#gkCek [data-canli]').forEach(b => { try { b.classList.toggle('on', gkEcoOn(b.dataset.canli)); } catch (_) {} });
    if (ac) { const g = G.find(x => x.l.some(y => y[0] === k)); acik = g ? g.k : 'ruzgar'; grupla(); }
  }
  const _setLayer = window.setLayer; window.setLayer = function (k) { const r = _setLayer.apply(this, arguments); isaretle(true); try { aracGuncelle(); } catch (_) {} return r; };
  if (window.gkLive) { const _l = window.gkLive; window.gkLive = function () { const r = _l.apply(this, arguments); setTimeout(() => isaretle(), 60); setTimeout(() => isaretle(), 900); return r; }; }
  const HEDEF = Date.parse('2027-01-22T00:00:00+03:00');
  window.gkKalan = () => { let s = Math.max(0, Math.floor((HEDEF - Date.now()) / 1000)); const h = Math.floor(s / 604800); s -= h * 604800; const sa = Math.floor(s / 3600); s -= sa * 3600; return { h, sa, dk: Math.floor(s / 60), sn: s % 60, bitti: Date.now() >= HEDEF }; };
  function sayac() { const k = gkKalan(), t = k.bitti ? 'Yayında' : `${k.h ? k.h + ' hafta ' : ''}${k.sa} saat ${k.dk} dk`; document.querySelectorAll('[data-say]').forEach(e => { if (e.textContent !== t) e.textContent = t; }); }
  setInterval(sayac, 20000);

  /* ================= hesap düğmesi ================= */
  window.gkHesapCiz = function () {
    const b = q('#gkLogin'); if (!b) return; const u = window.gkUser, m = (u && u.user_metadata) || {}, P = settings.profile || {};
    b.classList.toggle('yok', !u); if (!u) { b.innerHTML = '<span>Giriş yap</span>'; b.setAttribute('aria-label', 'Giriş yap ya da hesap oluştur'); return; }
    const ad = P.name || (u.email || 'Hesap').split('@')[0], foto = (/^data:image\//.test(P.img || '') && P.img) || (/^https:\/\//.test(m.avatar_url || m.picture || '') && (m.avatar_url || m.picture)) || '';
    b.innerHTML = '<i></i><span></span>'; const i = b.firstChild; b.lastChild.textContent = ad; b.setAttribute('aria-label', 'Hesap: ' + ad);
    if (P.color && /^#[0-9a-f]{6}$/i.test(P.color)) i.style.backgroundColor = P.color;
    if (foto) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.onload = () => { i.style.backgroundImage = `url("${foto.replace(/["\\]/g, '')}")`; i.textContent = ''; }; im.src = foto; }
    i.textContent = ad.slice(0, 1).toLocaleUpperCase('tr');
  };

  /* ================= merkez panel ================= */
  const BOL = [
    ['home', 'Menü', 'list'], 0,
    ['settings', 'Görünüm', 'eye'], ['ay-cizgi', 'Harita çizgileri', 'map-trifold'], ['ay-hareket', 'Hareket', 'wind'], ['ay-birim', 'Birimler', 'ruler'], ['palette', 'Renkler', 'palette'], ['ay-acilis', 'Açılış', 'rocket-launch'], ['ay-perf', 'Performans', 'speedometer'], 0,
    ['notify', 'Bildirimler', 'bell'], ['places', 'Yerlerim', 'map-pin'], ['favs', 'Favoriler', 'star'], ['lang', 'Dil', 'translate'], ['ay-veri', 'Veri ve gizlilik', 'shield-check']
  ];
  const AD = {}; BOL.forEach(b => { if (b) AD[b[0]] = b[1]; });
  let P = null;
  function panel() {
    if (P) return P;
    P = el('div'); P.id = 'gkP'; P.setAttribute('role', 'dialog'); P.setAttribute('aria-modal', 'true'); P.setAttribute('aria-label', 'Menü ve ayarlar');
    P.innerHTML = `<div class="kutu"><nav class="sol"><div class="marka"><img src="${logo()}" alt="">GakMaps</div>${BOL.map(b => b ? `<button type="button" data-v="${b[0]}">${ik(b[2])}${b[1]}</button>` : '<hr>').join('')}</nav><section class="sag"><div class="bas"><button type="button" class="geri" aria-label="Geri" hidden>${ik('caret-left')}</button><h2></h2><div class="ara">${ik('magnifying-glass')}<input type="search" placeholder="Ayar ara" aria-label="Ayar ara" autocomplete="off"></div><button type="button" class="x" aria-label="Kapat">${ik('x')}</button></div><div class="ic"></div></section></div>`;
    document.body.appendChild(P);
    P.addEventListener('mousedown', e => { if (e.target === P) closeMenu(); });
    q('.x', P).onclick = closeMenu; q('.geri', P).onclick = () => menuBackV12();
    q('.sol', P).onclick = e => { const b = e.target.closest('button'); if (b) menuShow(b.dataset.v); };
    const ic = q('.ic', P), sub = q('#mSub'); if (sub) ic.appendChild(sub);
    ic.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.tagName === 'A') { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); } handleMenuAct(b.dataset.act, b); });
    ic.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.pal) palInput(t); if (t.id === 'placeName') PLACE_DRAFT.name = t.value; });
    ic.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.pal) palInput(t, true); });
    q('.ara input', P).oninput = e => { const s = e.target.value.trim(); if (s.length < 2) return menuShow(menuView === 'ara' ? 'settings' : menuView, false); araCiz(s); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && P.classList.contains('on')) closeMenu(); });
    return P;
  }
  window.openMenu = () => menuShow('home');
  window.closeMenu = function () { if (P) P.classList.remove('on'); menuHist = []; try { document.body.classList.remove('dk-ac'); } catch (_) {} };
  const _show = window.menuShow;
  window.menuShow = function (v, push = true) {
    if (v === 'subs') { closeMenu(); openGakPremium(); return; }
    panel(); const on = P.classList.contains('on'); P.classList.add('on'); const sub = q('#mSub');
    if (on && push && menuView !== v && menuView !== 'ara') menuHist.push(menuView);
    menuView = v; sub.style.display = 'block';
    if (v === 'home') anaCiz(sub); else if (AY[v]) AY[v](sub); else { const ev = menuHist.slice(); _show(v, false); menuHist = ev; }
    q('.bas h2', P).textContent = AD[v] || MENU_TITLES[v] || 'Menü';
    q('.geri', P).hidden = !!AD[v] || !menuHist.length;
    P.querySelectorAll('.sol button').forEach(b => { const o = b.dataset.v === v; b.classList.toggle('on', o); if (o && tel()) b.scrollIntoView({ inline: 'center', block: 'nearest' }); });
    if (v !== 'ara') q('.ara input', P).value = '';
    if (push) q('.ic', P).scrollTop = 0;
  };
  window.refreshSettingsView = () => { if (P && P.classList.contains('on') && AY[menuView]) { const s = q('.ic', P), t = s.scrollTop; AY[menuView](q('#mSub')); s.scrollTop = t; } };
  function anaCiz(s) {
    s.innerHTML = `<div class="mb"><a class="bk" href="/15-gunluk-hava-durumu/" target="_blank" rel="noopener" style="background-image:url(/assets/tam-radar.webp?v=2),url(/assets/ev-snow.jpg)"><b>Hava durumu ve olasılık</b><small>Şehrini seç: 7, 15 ve 30 gün</small></a>
      <button type="button" data-b="tam" style="background-image:url(/assets/tam-hero.webp?v=2),url(/assets/ev-blizzard.jpg)"><b>GakMaps Tam Sürüm</b><small data-say></small></button>
      <button type="button" data-b="kitos" style="background-image:url(/assets/kitos-kart.webp?v=1),url(/assets/ev-thunder.jpg)"><b>Kitos</b><small>Haritaya soru sor</small></button></div>
      <div class="ml">${[['book-open-text', 'Hava olayları', 'events'], ['hurricane', 'Kasırga takipçisi', 'tc'], ['chart-line-up', 'Seçili nokta analizi', 'weather'], ['house', 'Ülke seç', 'countries'], ['video-camera', 'Animasyon üret', 'anim'], ['planet', '3D Dünya', 'world3d'], ['newspaper', 'GakMedia haberleri', '/haberler/'], ['chats-teardrop', 'GakCommunity', '/community/'], ['user-circle', 'Profilim', 'profile'], ['crown', 'GakMaps planları', 'subs'], ['fan', 'GakMaps API', '/diger/gakmaps-api/'], ['question', 'Yardım', 'help'], ['device-mobile', 'Donanım gereksinimleri', 'hw'], ['corners-out', 'Tam ekran', 'fullscreen']]
        .map(x => x[2][0] === '/' ? `<a href="${x[2]}" target="_blank" rel="noopener">${ik(x[0])}${x[1]}</a>` : `<button type="button" data-act="${x[2]}">${ik(x[0])}${x[1]}</button>`).join('')}</div>
      <div class="ys"><a href="/gizlilik/" target="_blank" rel="noopener">Gizlilik</a><a href="/sartlar/" target="_blank" rel="noopener">Kullanım şartları</a><a href="/mesafeli-satis/" target="_blank" rel="noopener">Mesafeli satış</a><a href="/iade-politikasi/" target="_blank" rel="noopener">İptal ve iade</a><a href="/kvkk/" target="_blank" rel="noopener">KVKK</a><a href="/cerez-politikasi/" target="_blank" rel="noopener">Çerezler</a><a href="https://www.instagram.com/gakweather" target="_blank" rel="noopener noreferrer">Instagram</a><a href="https://www.gakweather.online/forum" target="_blank" rel="noopener noreferrer">Forum</a><a href="https://www.ownious.com" target="_blank" rel="noopener noreferrer">Ownius</a></div>`;
    s.querySelector('[data-b=tam]').onclick = () => { closeMenu(); window.gkTam && gkTam(); }; s.querySelector('[data-b=kitos]').onclick = () => { closeMenu(); openKitos(); }; sayac();
  }

  /* ---- ayarlar: her satır tek yerde tanımlı, arama da buradan çalışır ---- */
  const yenile = () => { try { clearLayerLuts(); if (forecastLayer && map.hasLayer(forecastLayer)) forecastLayer.redraw(); } catch (_) {} };
  const S = [
    ['settings', 'Harita', 'Harita türü', '', 'sec', () => readMapType(), v => { setMapType(v); }, [['acik', 'Açık hava'], ['kabartma', 'Kabartma'], ['uydu', 'Uydu']]],
    ['settings', 'Harita', 'Katman opaklığı', 'Düşürdükçe altlık haritası daha çok görünür', 'kay', () => Math.round((+settings.op || 1) * 100), v => { settings.op = v / 100; yenile(); }, [40, 100, 5, '%']],
    ['settings', 'Harita', 'Yakınlaşınca altlığı göster', 'Yakın zumda renk hafifler, yollar ve sokaklar öne çıkar', 'an', () => settings.fade !== false, v => setFade(v)],
    ['settings', 'Harita', 'Arazi kabartması', '', 'an', () => settings.relief !== false, v => setRelief(v)],
    ['settings', 'Panel', 'Katman paneli', 'Dar seçenekte yalnız simge şeridi kalır', 'sec', () => settings.dockDar ? 'd' : 'g', v => dar(v === 'd'), [['g', 'Geniş'], ['d', 'Dar']]],
    ['settings', 'Panel', 'Harita araçları', 'Sol kenardaki araç çubuğu', 'an', () => settings.arac == null ? !tel() : settings.arac, v => { settings.arac = v; aracGuncelle(); }],
    ['settings', 'Panel', 'Yazı boyutu', 'Haritadaki yer adları', 'sec', () => settings.yazi || 'n', v => { settings.yazi = v; yaziBoyu(); }, [['k', 'Küçük'], ['n', 'Normal'], ['b', 'Büyük']]],
    ['ay-cizgi', 'Çizgiler', 'Ülke ve il sınırları', '', 'an', () => !!settings.borders, v => setBorders(v)],
    ['ay-cizgi', 'Çizgiler', 'Basınç çizgileri', 'Her katmanın üstünde 4 hPa aralıklı izobarlar', 'an', () => !!settings.izobar, v => { settings.izobar = v; izobar(); }],
    ['ay-cizgi', 'Çizgiler', 'Şehirlerde değer göster', 'Seçili katmanın o saatteki değeri', 'an', () => !!settings.deger, v => { settings.deger = v; degerCiz(); }],
    ['ay-cizgi', 'İşaretler', 'Yer işaretlerim', 'Kapatınca işaretler listede kalır', 'an', () => settings.placeShow !== false, v => { settings.placeShow = v; placesRender(); }],
    ['ay-cizgi', 'İşaretler', 'Yer işaretinde kendi fotoğrafım', '', 'an', () => premiumActive() && settings.placeImg === true, v => { if (!premiumActive()) { menuShow('subs'); return; } settings.placeImg = v; placesRender(); }],
    ['ay-hareket', 'Parçacıklar', 'Rüzgâr akışı', '', 'an', () => !!settings.particles, v => setParticles(v)],
    ['ay-hareket', 'Parçacıklar', 'Akış yoğunluğu', '', 'sec', () => String(settings.pyog || 1), v => { settings.pyog = +v; try { stopWindParticles(); windParticles = []; updateWindParticles(); } catch (_) {} }, [['0.5', 'Az'], ['1', 'Normal'], ['1.7', 'Çok']]],
    ['ay-hareket', 'Parçacıklar', 'Dalga çizgileri', '', 'an', () => settings.wavePart !== false, v => setWaveParticles(v)],
    ['ay-hareket', 'Geçişler', 'Ekran geçişleri', 'Büyük ekranlar açılırken oynayan kısa animasyon', 'an', () => settings.gecis !== false, v => { settings.gecis = v; }],
    ['ay-birim', 'Birimler', 'Rüzgâr', '', 'birim', 'wind'], ['ay-birim', 'Birimler', 'Sıcaklık', '', 'birim', 'temp'], ['ay-birim', 'Birimler', 'Yağış', '', 'birim', 'rain'], ['ay-birim', 'Birimler', 'Kar', '', 'birim', 'snow'], ['ay-birim', 'Birimler', 'Dalga', '', 'birim', 'wave'], ['ay-birim', 'Birimler', 'Basınç', '', 'birim', 'press'], ['ay-birim', 'Birimler', 'Görüş', '', 'birim', 'vis'], ['ay-birim', 'Birimler', 'Akıntı', '', 'birim', 'cur'],
    ['ay-acilis', 'Açılış', 'Başlangıç katmanı', 'Bir bağlantıyla gelindiğinde bağlantıdaki katman açılır', 'liste', () => settings.ilkKatman || '', v => { settings.ilkKatman = v; }, () => [['', 'Rüzgâr (varsayılan)']].concat(G.flatMap(g => g.l.filter(x => !/^[*!]/.test(x[0]) && x[0] !== 'wind').map(x => [x[0], x[1]])))],
    ['ay-acilis', 'Açılış', 'Başlangıç konumu', '', 'sec', () => settings.ilkYer || 'd', v => { settings.ilkYer = v; yerKaydet(); }, [['d', 'Dünya'], ['s', 'Son baktığım yer'], ['t', 'Türkiye']]],
    ['ay-perf', 'Performans', 'Hafif mod', 'Zayıf cihazlarda akan çizgileri azaltır', 'sec', () => settings.hafif || 'o', v => { settings.hafif = v; hafif(); }, [['o', 'Otomatik'], ['a', 'Açık'], ['k', 'Kapalı']]],
    ['ay-perf', 'Performans', 'Tam ekran', '', 'dug', () => handleMenuAct('fullscreen'), 'Aç veya kapat'],
    ['ay-perf', 'Performans', 'Donanım gereksinimleri', 'Cihazının ne kadar akıcı çalıştıracağını gör', 'dug', () => menuShow('hw'), 'Aç'],
    ['ay-veri', 'Ayar dosyası', 'Ayarları dışa aktar', 'Başka cihazda aynı görünümü kurmak için', 'dug', () => ayarIndir(), 'İndir'],
    ['ay-veri', 'Ayar dosyası', 'Ayarları içe aktar', '', 'dug', () => ayarYukle(), 'Dosya seç'],
    ['ay-veri', 'Ayar dosyası', 'Ayarları sıfırla', 'Yerlerin, favorilerin ve hesabın silinmez', 'dug', b => sifirla(b), 'Sıfırla', 'kr'],
    ['ay-veri', 'Veri', 'Harita önbelleği', 'Eski görünen haritayı yeniden indirir', 'dug', () => onbellek(), 'Temizle'],
    ['ay-veri', 'Veri', 'Gizlilik politikası', '', 'dug', () => window.open('/gizlilik/', '_blank', 'noopener'), 'Oku'],
    ['ay-veri', 'Veri', 'KVKK aydınlatma metni', '', 'dug', () => window.open('/kvkk/', '_blank', 'noopener'), 'Oku']
  ];
  function satir(d) {
    const [, , ad, ac, tur, oku, yaz, ek, cls] = d, r = el('div', 'st'), s = el('div', '', `<b>${ad}</b>${ac ? `<small>${ac}</small>` : ''}`); r.appendChild(s);
    if (tur === 'an') { r.style.cursor = 'pointer'; const a = el('span', 'an' + (oku() ? ' on' : '')); a.setAttribute('role', 'switch'); a.tabIndex = 0; a.setAttribute('aria-label', ad); a.setAttribute('aria-checked', !!oku()); const f = () => { yaz(!oku()); kaydet(); const o = !!oku(); a.classList.toggle('on', o); a.setAttribute('aria-checked', o); }; r.onclick = f; a.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); f(); } }; r.appendChild(a); }
    else if (tur === 'sec') { const g = el('div', 'sg'); for (const [v, n] of ek) { const b = el('button', oku() === v ? 'on' : '', n); b.type = 'button'; b.onclick = () => { yaz(v); kaydet(); g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; g.appendChild(b); } r.appendChild(g); }
    else if (tur === 'birim') { const g = el('div', 'sg'); for (const u of UNIT_OPTS[oku]) { const b = el('button', settings[oku] === u ? 'on' : '', u); b.type = 'button'; b.onclick = () => { try { cycleUnit(oku, u); } catch (_) { settings[oku] = u; kaydet(); } g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); degerCiz(); }; g.appendChild(b); } r.appendChild(g); }
    else if (tur === 'kay') { const [mn, mx, st, bi] = ek, k = el('div', 'sr', `<input type="range" min="${mn}" max="${mx}" step="${st}" value="${oku()}" aria-label="${ad}"><output>${bi}${oku()}</output>`), i = q('input', k); i.oninput = () => { q('output', k).textContent = bi + i.value; }; i.onchange = () => { yaz(+i.value); kaydet(); }; r.appendChild(k); }
    else if (tur === 'liste') { const c = el('select', 'sc'); c.setAttribute('aria-label', ad); for (const [v, n] of ek()) { const o = el('option', '', n); o.value = v; c.appendChild(o); } c.value = oku(); c.onchange = () => { yaz(c.value); kaydet(); }; r.appendChild(c); }
    else if (tur === 'dug') { const b = el('button', 'dg ' + (ek || ''), yaz); b.type = 'button'; b.onclick = () => oku(b); r.appendChild(b); }
    return r;
  }
  function ayCiz(s, l) { s.innerHTML = ''; let h = ''; for (const d of l) { if (d[1] !== h) { h = d[1]; s.appendChild(el('h3', '', h)); } s.appendChild(satir(d)); } }
  const AY = {}; ['settings', 'ay-cizgi', 'ay-hareket', 'ay-birim', 'ay-acilis', 'ay-perf', 'ay-veri'].forEach(v => { AY[v] = s => ayCiz(s, S.filter(d => d[0] === v)); });
  function araCiz(m) { const t = m.toLocaleLowerCase('tr'), l = S.filter(d => (d[1] + ' ' + d[2] + ' ' + d[3] + ' ' + AD[d[0]]).toLocaleLowerCase('tr').includes(t)); menuView = 'ara'; const s = q('#mSub'); s.style.display = 'block'; q('.bas h2', P).textContent = 'Sonuçlar'; P.querySelectorAll('.sol button').forEach(b => b.classList.remove('on')); if (l.length) ayCiz(s, l.map(d => { const x = d.slice(); x[1] = AD[d[0]]; return x; })); else s.innerHTML = '<div class="mnote">Bu adla bir ayar yok. Birim, sınır, opaklık ya da açılış yazmayı dene.</div>'; }
  const AYAR_DIS = ['premiumUntil', 'premiumPlan', 'premiumGift', 'profile', 'notify'];
  function ayarIndir() { const o = {}; for (const k of Object.keys(settings)) if (!AYAR_DIS.includes(k)) o[k] = settings[k]; indir(new Blob([JSON.stringify({ gakmaps: 1, ayar: o }, null, 1)], { type: 'application/json' }), 'gakmaps-ayarlar.json'); }
  function ayarYukle() { const i = el('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { try { const j = JSON.parse(await i.files[0].text()); if (!j || j.gakmaps !== 1 || typeof j.ayar !== 'object') throw 0; for (const k of Object.keys(j.ayar)) if (!AYAR_DIS.includes(k) && k !== '__proto__') settings[k] = j.ayar[k]; kaydet(); location.reload(); } catch (_) { toast('Bu dosya bir GakMaps ayar dosyası değil.', 3500); } }; i.click(); }
  function sifirla(b) { if (!b.dataset.e) { b.dataset.e = 1; b.textContent = 'Onayla: sıfırla'; setTimeout(() => { delete b.dataset.e; b.textContent = 'Sıfırla'; }, 4000); return; } const s = {}; for (const k of AYAR_DIS) if (settings[k] != null) s[k] = settings[k]; for (const k of Object.keys(settings)) delete settings[k]; Object.assign(settings, s); try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (_) {} location.reload(); }
  async function onbellek() { try { for (const k of await caches.keys()) await caches.delete(k); } catch (_) {} location.reload(); }
  function yaziBoyu() { let s = q('#gkYazi'); if (!s) { s = el('style'); s.id = 'gkYazi'; document.head.appendChild(s); } const k = { k: .85, b: 1.22 }[settings.yazi] || 1; s.textContent = k === 1 ? '' : `.geo-lbl span{scale:${k}}`; try { const m = GLB.maps[1]; if (m && m.getStyle) for (const l of m.getStyle().layers) if (l.type === 'symbol' && /^place/.test(l.id)) { l.__s = m.__ts || (m.__ts = {}); if (!m.__ts[l.id]) m.__ts[l.id] = m.getLayoutProperty(l.id, 'text-size') || 12; const o = m.__ts[l.id]; m.setLayoutProperty(l.id, 'text-size', k === 1 ? o : typeof o === 'number' ? o * k : carp(o, k)); } } catch (_) {} }
  const carp = (o, k) => { if (o && o.stops) return { ...o, stops: o.stops.map(s => [s[0], s[1] * k]) }; if (Array.isArray(o) && /^interpolate/.test(o[0])) return o.map((x, i) => i > 3 && i % 2 === 0 && typeof x === 'number' ? x * k : x); return o; };
  function hafif() { const z = settings.hafif === 'a' || (settings.hafif !== 'k' && ((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency || 8) <= 2)); window.gkHafif = z; try { stopWindParticles(); windParticles = []; updateWindParticles(); } catch (_) {} }
  let yerT = 0; function yerKaydet() { if (settings.ilkYer !== 's') return; clearTimeout(yerT); yerT = setTimeout(() => { try { const c = map.getCenter(); settings.sonYer = [+c.lat.toFixed(3), +normLon(c.lng).toFixed(3), +map.getZoom().toFixed(2)]; kaydet(); } catch (_) {} }, 700); }

  /* ================= harita araçları ================= */
  const RENK = ['#ffffff', '#ff4d43', '#ffd84d', '#4da3ff', '#3ddc84', '#ff8a3d', '#b47cff', '#111827'];
  let A = null, cz = null, kip = '', renk = '#ff4d43', kal = 1, sekil = [], cizilen = null;
  const sv = d => `<span class="gki"><svg viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round">${d}</svg></span>`;
  const SK = { dz: sv('<path d="M48 208 208 48"/>'), dr: sv('<circle cx="128" cy="128" r="88"/>'), kt: sv('<rect x="36" y="56" width="184" height="144" rx="10"/>'), al: sv('<path d="M128 32 224 104 188 216H68L32 104Z" fill="currentColor" fill-opacity=".28"/>'), kl: sv('<path d="M40 68h176" stroke-width="10"/><path d="M40 122h176" stroke-width="20"/><path d="M40 190h176" stroke-width="36"/>') };
  const SEK = ['ok', 'dz', 'dr', 'kt', 'al'], KAL = [1, 1.9, .55];
  function aracKur() {
    A = el('div'); A.id = 'gkArac'; A.innerHTML = [['iz', 'gauge', 'Basınç çizgileri'], ['de', 'hash', 'Şehir değerleri'], ['ol', 'ruler', 'Mesafe ölç'], ['ci', 'pencil-line', 'Haritaya çiz'], ['ck', 'image', 'Çıktı al']].map(x => `<button type="button" data-a="${x[0]}" aria-label="${x[2]}">${ik(x[1])}</button>`).join('')
      + `<div class="cz"><button type="button" data-a="dz" aria-label="Düz çizgi">${SK.dz}</button><button type="button" data-a="dr" aria-label="Daire">${SK.dr}</button><button type="button" data-a="kt" aria-label="Dikdörtgen">${SK.kt}</button><button type="button" data-a="al" aria-label="Alan boya">${SK.al}</button><button type="button" data-a="ok" aria-label="Ok">${ik('arrow-up-right')}</button><button type="button" data-a="ya" aria-label="Yazı">${ik('text-t')}</button><button type="button" data-a="sl" aria-label="Silgi">${ik('eraser')}</button><button type="button" data-a="kl" aria-label="Çizgi kalınlığı">${SK.kl}</button><button type="button" class="rk" data-a="rk" aria-label="Renk"><i></i></button><button type="button" data-a="ge" aria-label="Geri al">${ik('arrow-u-up-left')}</button><button type="button" data-a="si" aria-label="Tümünü sil">${ik('trash')}</button><div class="pl">${RENK.map(c => `<button type="button" data-a="rs" data-c="${c}" aria-label="Renk" style="--r:${c}"><i></i></button>`).join('')}</div></div>`;
    document.body.appendChild(A); A.style.setProperty('--r', renk);
    A.onclick = e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a;
      if (a === 'iz') { settings.izobar = !settings.izobar; kaydet(); izobar(); } else if (a === 'de') { settings.deger = !settings.deger; kaydet(); degerCiz(); }
      else if (a === 'ck') gkCikti(); else if (a === 'ol') kipSec(kip === 'olc' ? '' : 'olc'); else if (a === 'ci') kipSec(kip && kip !== 'olc' ? '' : 'kalem'); else if (SEK.includes(a) || a === 'sl') kipSec(kip === a ? 'kalem' : a); else if (a === 'kl') { kal = KAL[(KAL.indexOf(kal) + 1) % KAL.length]; } else if (a === 'rs') { renk = b.dataset.c; A.style.setProperty('--r', renk); } else if (a === 'ya') kipSec(kip === 'yazi' ? 'kalem' : 'yazi');
      else if (a === 'rk') { renk = RENK[(RENK.indexOf(renk) + 1) % RENK.length]; A.style.setProperty('--r', renk); } else if (a === 'ge') { sekil.pop(); cizTum(); } else if (a === 'si') { sekil = []; cizTum(); }
      aracGuncelle(); };
    cz = el('canvas'); cz.id = 'gkCiz'; map.getContainer().appendChild(cz); map.on('move zoom resize moveend', cizTum);
    const ll = e => { const r = map.getContainer().getBoundingClientRect(), p = map.containerPointToLatLng([e.clientX - r.left, e.clientY - r.top]); return [p.lat, p.lng]; };
    for (const n of ['mousedown', 'touchstart', 'pointerdown', 'dblclick', 'click', 'wheel', 'mousemove', 'touchmove']) cz.addEventListener(n, e => { if (n !== 'wheel') e.stopPropagation(); }, { passive: true });
    cz.onpointerdown = e => { cz.setPointerCapture(e.pointerId);
      if (kip === 'yazi') { yaziKoy(e, ll(e)); return; }
      if (kip === 'olc') { let s = cizilen; if (!s || s.t !== 'olc') { sekil = sekil.filter(x => x.t !== 'olc'); s = cizilen = { t: 'olc', r: '#ffffff', p: [] }; sekil.push(s); } s.p.push(ll(e)); s.u = null; if (s.p.length >= 2 && e.detail >= 2) cizilen = null; cizTum(); return; }
      if (kip === 'sl') { sil(e); return; } cizilen = { t: kip, r: renk, k: kal, p: [ll(e)] }; sekil.push(cizilen); };
    /* silgi: dokunulan şekli kaldırır */ const sil = e => { const r = map.getContainer().getBoundingClientRect(), X = e.clientX - r.left, Y = e.clientY - r.top, n = sekil.length; for (let i = n - 1; i >= 0; i--) { const o = sekil[i], p = yol(o); let v = 0; if (o.t === 'yazi') v = Math.abs(Y - p[0].y + 6) < 18 && X > p[0].x - 8 && X < p[0].x + o.y.length * 11 + 10; else for (let j = 1; j < p.length && !v; j++) { const a = p[j - 1], b = p[j], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((X - a.x) * dx + (Y - a.y) * dy) / (dx * dx + dy * dy || 1))); v = Math.hypot(X - a.x - dx * t, Y - a.y - dy * t) < 14; } if (v) { sekil.splice(i, 1); cizTum(); return; } } };
    cz.onpointermove = e => { if (kip === 'sl' && e.buttons) { sil(e); return; } if (!cizilen) return; if (kip === 'olc') { cizilen.u = ll(e); cizTum(); return; } if (!e.buttons) return; if (SEK.includes(kip) && kip !== 'al') cizilen.p[1] = ll(e); else cizilen.p.push(ll(e)); cizTum(); };
    cz.onpointerup = () => { if (kip === 'olc' || !cizilen) return; if (cizilen.p.length < 2) sekil.pop(); cizilen = null; cizTum(); };
    aracGuncelle();
  }
  function yaziKoy(e, p) { const i = el('input'); i.maxLength = 60; i.placeholder = 'Yazıp Enter\'a bas'; i.style.cssText = `position:fixed;z-index:900;left:${Math.min(e.clientX, innerWidth - 220)}px;top:${e.clientY - 18}px;width:210px;height:36px;padding:0 10px;border-radius:9px;border:1px solid #33415c;background:#0d131f;color:#fff;font:600 14px var(--yazi);outline:0`; document.body.appendChild(i); setTimeout(() => i.focus(), 20); let b = 0; const f = () => { if (b++) return; const t = i.value.trim(); i.remove(); if (t) { sekil.push({ t: 'yazi', r: renk, p: [p], y: t }); cizTum(); } }; i.onkeydown = x => { x.stopPropagation(); if (x.key === 'Enter') f(); if (x.key === 'Escape') { b++; i.remove(); } }; i.onblur = f; }
  function kipSec(k) { kip = k; cizilen = null; if (k !== 'olc') sekil.forEach(s => { s.u = null; }); cz.classList.toggle('ac', !!k); A.classList.toggle('ciz', !!k && k !== 'olc'); if (k === 'olc') toast('Noktalara tıkla; aradaki mesafe yazılır. Bitirmek için araca yeniden bas.', 4200); if (!k) sekil = sekil.filter(s => s.t !== 'olc'); cizTum(); aracGuncelle(); }
  const km = (a, b) => { const R = 6371, r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const kmY = v => (v < 10 ? v.toFixed(1).replace('.', ',') : Math.round(v).toLocaleString('tr-TR')) + ' km';
  /* şeklin ekrandaki çizgisi */
  function yol(o) { const p = o.p.concat(o.u ? [o.u] : []).map(x => map.latLngToContainerPoint(x)); if (p.length < 2) return p; const [a, b] = p; if (o.t === 'kt') return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }, a]; if (o.t === 'dr') { const r = Math.hypot(b.x - a.x, b.y - a.y); return Array.from({ length: 73 }, (_, i) => ({ x: a.x + Math.cos(i / 72 * 6.28319) * r, y: a.y + Math.sin(i / 72 * 6.28319) * r })); } return o.t === 'al' ? p.concat([p[0]]) : p; }
  function cizTum() {
    if (!cz) return; const s = map.getSize(), d = Math.min(devicePixelRatio || 1, 2); if (cz.width !== Math.round(s.x * d) || cz.height !== Math.round(s.y * d)) { cz.width = Math.round(s.x * d); cz.height = Math.round(s.y * d); cz.style.width = s.x + 'px'; cz.style.height = s.y + 'px'; }
    const g = cz.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, s.x, s.y); g.lineCap = g.lineJoin = 'round';
    for (const o of sekil) {
      const p = yol(o), kk = o.k || 1; if (!p.length) continue;
      const cizgi = (w, c) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); p.forEach((x, i) => i ? g.lineTo(x.x, x.y) : g.moveTo(x.x, x.y)); g.stroke(); };
      if (o.t === 'yazi') { g.font = '700 18px Onest,system-ui'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(o.y, p[0].x, p[0].y); g.fillStyle = o.r; g.fillText(o.y, p[0].x, p[0].y); continue; }
      if (o.t === 'al' || o.t === 'dr' || o.t === 'kt') { g.beginPath(); p.forEach((x, i) => i ? g.lineTo(x.x, x.y) : g.moveTo(x.x, x.y)); g.globalAlpha = o.t === 'al' ? .3 : .1; g.fillStyle = o.r; g.fill(); g.globalAlpha = 1; } cizgi(o.t === 'olc' ? 5 : 3.6 * kk + 3.4, 'rgba(0,0,0,.45)'); cizgi(o.t === 'olc' ? 2 : 3.6 * kk, o.r);
      if (o.t === 'ok' && p.length > 1) { const a = p[0], b = p[1], t = Math.atan2(b.y - a.y, b.x - a.x); g.fillStyle = o.r; g.beginPath(); g.moveTo(b.x + Math.cos(t) * 9, b.y + Math.sin(t) * 9); g.lineTo(b.x + Math.cos(t + 2.5) * 15, b.y + Math.sin(t + 2.5) * 15); g.lineTo(b.x + Math.cos(t - 2.5) * 15, b.y + Math.sin(t - 2.5) * 15); g.fill(); }
      if (o.t === 'olc') { let top = 0; const L0 = o.p.concat(o.u ? [o.u] : []); p.forEach((x, i) => { g.fillStyle = '#ea3b32'; g.beginPath(); g.arc(x.x, x.y, 5, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); if (!i) return; top += km(L0[i - 1], L0[i]); if (i !== p.length - 1) return; const y = kmY(top); g.font = '650 14px Onest,system-ui'; const w = g.measureText(y).width + 18; g.fillStyle = '#0d131f'; g.beginPath(); g.roundRect(x.x + 12, x.y - 34, w, 27, 8); g.fill(); g.fillStyle = '#fff'; g.fillText(y, x.x + 21, x.y - 15.5); }); }
    }
  }
  function aracGuncelle() { if (!A) return; document.body.classList.toggle('gk-kip', !!kip); A.style.display = (settings.arac == null ? !tel() : settings.arac) ? '' : 'none'; const s = (a, v) => { const b = q(`[data-a=${a}]`, A); if (b) b.classList.toggle('on', !!v); }; s('iz', settings.izobar); s('de', settings.deger); s('ol', kip === 'olc'); s('ci', kip && kip !== 'olc'); for (const x of SEK) s(x, kip === x); s('sl', kip === 'sl'); A.querySelectorAll('[data-a=rs]').forEach(b => b.classList.toggle('on', b.dataset.c === renk)); A.style.setProperty('--k', kal); s('ya', kip === 'yazi'); izobar(); degerBekle(); }

  /* izobarlar her katmanda */
  const _iso = window.auxIsoUpdate; let isoB = '';
  window.auxIsoUpdate = function () {
    if (state.layer === 'pressure' || state.layer === 't850') { isoB = ''; return _iso(); }
    if (!settings.izobar) { isoB = ''; return _iso(); }
    izobar();
  };
  async function izobar() {
    if (state.layer === 'pressure' || state.layer === 't850') return;
    if (!settings.izobar) { try { if (isoLayer && map.hasLayer(isoLayer)) map.removeLayer(isoLayer); } catch (_) {} isoB = ''; return; }
    const ms = auxTargetMs(), k = 'ust|' + Math.round(ms / 36e5 / 3); if (isoB === k) return; isoB = k;
    try { await auxFetchManifest(); const im = await auxFieldAt('msl', Math.round(ms / 108e5) * 108e5, false); if (isoB !== k || !settings.izobar || state.layer === 'pressure' || state.layer === 't850') return;
      if (!map.getPane('isoPane')) { map.createPane('isoPane'); const p = map.getPane('isoPane'); p.style.zIndex = '452'; p.style.pointerEvents = 'none'; }
      if (!isoLayer) isoLayer = new IsoLayer(); if (!map.hasLayer(isoLayer)) isoLayer.addTo(map);
      const v = isoBlur(im.arr, im.f.rows, im.f.cols, 2); isoLayer.setData({ lines: isoContours(v, im.f.rows, im.f.cols, im.f.grid, 900, 1090, 4), centers: isoCenters(v, im.f.rows, im.f.cols, im.f.grid), major: 20 }); isoKey = '';
    } catch (e) { isoB = ''; console.warn('izobar', e && e.message); }
  }
  /* şehir adları ve altında seçili katmanın o saatteki değeri. Ad ve değer aynı etikettir: haritayla birlikte kayar, birbirine ve düğmelere binmez */
  let dT = 0, dE = null, dY = [], dP = null, dS = null, dH = ''; function degerBekle() { clearTimeout(dT); dT = setTimeout(degerCiz, 120); }
  const dO = el('canvas').getContext('2d'), dG = new Map(), dEn = t => { let w = dG.get(t); if (w == null) { dO.font = '650 13px Onest,system-ui'; w = dO.measureText(t).width; dG.set(t, w); } return w; };
  const SINIF = { city: 0, town: 1, village: 2 }, YER_K = /^place_(city|town|village)/;
  /* haritanın Türkçe ad alanında kalan eski adların bugün kullanılanı */ const AD_D = { 'Böğürtlen': 'Podgorica', 'Balyabadra': 'Patras', 'Akyar': 'Sivastopol', 'Katanya': 'Catania' };
  const kutu = e => { const r = e.getBoundingClientRect(); return r.width && r.height ? [r.left - 4, r.top - 4, r.right + 4, r.bottom + 4] : null; };
  const dolu = L => [...document.querySelectorAll(L)].map(kutu).filter(Boolean), binis = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  /* altlık haritanın kendi şehir adları, değer açıkken gizlenir: aynı ad iki kez yazılmaz */
  function altAd(v) { try { const m = GLB.on && GLB.maps[1]; if (!m || m.__ad === v || !m.isStyleLoaded()) return; for (const l of m.getStyle().layers) if (YER_K.test(l.id)) m.setLayoutProperty(l.id, 'visibility', v ? 'visible' : 'none'); m.__ad = v; if (!m.__adD) { m.__adD = 1; m.on('idle', () => { if (settings.deger) degerBekle(); }); } } catch (_) {} }
  function yerler(z) {
    const L = []; if (z >= 5) try { const m = GLB.on && GLB.maps[1], st = m && m.getStyle(), k = st && Object.keys(st.sources).find(x => st.sources[x].type === 'vector'); if (k) for (const f of m.querySourceFeatures(k, { sourceLayer: 'place' })) { const p = f.properties, c = SINIF[p.class]; if (c == null || (c === 1 && z < 7.5) || (c === 2 && z < 10) || f.geometry.type !== 'Point') continue; L.push([AD_D[p['name:tr']] || p['name:tr'] || p.name, f.geometry.coordinates[1], f.geometry.coordinates[0], c * 100 + (p.rank || 50) - (p.capital ? 20 : 0)]); } } catch (_) {}
    if (L.length > 3) return L.sort((a, b) => a[3] - b[3]); try { return CITIES.slice(0, 3).map(c => [c.n, c.lat, c.lon]).concat(TC_WORLD.filter(c => c[0] !== 'Kuzey Kutbu'), CITIES.slice(3).map(c => [c.n, c.lat, c.lon])); } catch (_) { return tcAll(); }
  }
  function degerYer() { if (!dE || !dY.length) return; if (dS != null && Math.abs(map.getZoom() - dS) < 1e-6) { const p = L.DomUtil.getPosition(map.getPane('mapPane')) || dP; dE.style.transform = `translate3d(${p.x - dP.x}px,${p.y - dP.y}px,0)`; return; }
    dE.style.transform = ''; const c = dE.children; for (let i = 0; i < dY.length; i++) { const p = map.latLngToContainerPoint(dY[i]); c[i].style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; } }
  function degerCiz() {
    if (!dE) { dE = el('div'); dE.id = 'gkDeg'; map.getContainer().appendChild(dE); map.on('move zoom', degerYer); }
    const ac = !!settings.deger; altAd(!ac); if (!ac) { if (dY.length) { dE.innerHTML = ''; dY = []; dH = ''; } return; } if (map.__mv) return degerBekle();
    const k = state.layer, sz = map.getSize(), z = map.getZoom(), qn = quantityOf(k), u = settings[qn], ax = typeof AUXL !== 'undefined' && AUXL[k], yok = k === 'ptype' || k === 'storm' || k === 'lightning' || k === 'radar';
    const o = [], yer = [], ad = new Set(), top = tel() ? 24 : 70, bo = tel() ? 8 : 12, R = dolu('#gkWm,#scale,#topbar,#bottombar,#sidebar,#dkSerit,#gkAlt button,#gkArac,#gkZoom,#mapType,.gm-pin .pn-box,.gm-pin .pn-line,.gm-pin .pn-dot,.leaflet-popup,.geo-lbl span,#lvBar,#lvCard,#hzP,#kkP');
    for (const c of yerler(z)) { if (o.length >= top) break; if (!c[0]) continue; const lo = map.getCenter().lng, ll = L.latLng(c[1], c[2] + 360 * Math.round((lo - c[2]) / 360)), p = map.latLngToContainerPoint(ll); if (p.x < 10 || p.y < 20 || p.x > sz.x - 10 || p.y > sz.y - 20) continue; const an = c[0] + '|' + Math.round(c[1]); if (ad.has(an)) continue;
      const w = dEn(c[0]) / 2, kk = [p.x - w, p.y - 18, p.x + w, p.y + 18]; if (kk[0] < 4 || kk[2] > sz.x - 4 || R.some(r => binis(kk, r))) continue; let v = null; if (!yok) try { v = ax ? auxValueAt(c[1], c[2], k) : localLayerValue(c[1], c[2], k); } catch (_) {}
      if (!Number.isFinite(v) || ((qn === 'rain' || qn === 'snow') && v < .1) || (k === 'cape' && v < 50) || (k === 'fog' && v > 15) || (k === 'cloud' && v < 1)) v = null; ad.add(an); R.push([kk[0] - bo, kk[1] - bo, kk[2] + bo, kk[3] + bo]); yer.push(ll);
      o.push(`<div style="transform:translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)"><p><b>${esc(c[0])}</b>${v == null ? '' : `<i>${esc(formatUnitValue(qn, v, u, false))}${qn === 'temp' ? '°' : ''}</i>`}</p></div>`); }
    const h = o.join(''); dP = L.DomUtil.getPosition(map.getPane('mapPane')) || L.point(0, 0); dP = L.point(dP.x, dP.y); dS = z; dY = yer; dE.style.transform = ''; if (h !== dH) { dH = h; dE.innerHTML = h; }
  }
  /* kıta ve okyanus adları logonun ve düğmelerin altına girmez */
  let fT = 0; function adAyikla() { fT = 0; const L9 = document.querySelectorAll('.geo-lbl span'); if (!L9.length) return; const R = dolu('#gkWm,#gkAlt button,#gkArac,#gkZoom,#mapTypeBtn,#d3Btn,#scale,#topbar,#sidebar,#dkSerit'), K = [...L9].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }); L9.forEach((e, i) => { const g = R.some(r => binis(K[i], r)) ? 'hidden' : ''; if (e.style.visibility !== g) e.style.visibility = g; }); }
  const adBekle = () => { if (!fT) fT = setTimeout(adAyikla, 90); };

  /* ================= çıktı ve paylaşım ================= */
  function indir(b, ad) { const a = el('a'); a.href = URL.createObjectURL(b); a.download = ad; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  const gorsel = s => new Promise((a, b) => { const i = new Image(); i.onload = () => a(i); i.onerror = b; i.src = s; }); let lgIm = null;
  gorsel(logo()).then(i => { lgIm = i; }).catch(() => {});
  /* GIF ve video karelerinin üstündeki GakMaps imzası */
  window.gkImza = (cv, d) => { const g = cv.getContext('2d'), h = Math.round(Math.max(30, cv.width / 30)), y = h * .5; g.save(); g.fillStyle = '#0a0f18'; g.fillRect(0, 0, cv.width, h * 1.5); g.font = `700 ${Math.round(h * .8)}px Onest,system-ui`; const w = g.measureText('GakMaps').width, x = (cv.width - w - h * 1.25) / 2; if (lgIm) g.drawImage(lgIm, x, h * .22, h * 1.06, h * 1.06); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText('GakMaps', x + h * 1.25, y + h * .28); g.restore(); };
  const baslik = () => { try { return (AUXL[state.layer] ? AUXL[state.layer].title : ({ rain: 'Yağış', wind: 'Rüzgâr', gust: 'Ani rüzgâr', temp: 'Sıcaklık', snow: 'Yeni kar', wave: 'Dalga yüksekliği', storm: 'Fırtına', lightning: 'Şimşek', radar: 'Radar' })[state.layer]) || 'Hava haritası'; } catch (_) { return 'Hava haritası'; } };
  const zaman = () => { try { const t = targetForecastHour(state.dayIndex), d = new Date(t.slice(0, 10) + 'T12:00:00'); return d.getDate() + ' ' + ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][d.getMonth()] + ' ' + d.getFullYear() + ', ' + (t.slice(11, 16).length === 2 ? t.slice(11, 13) + ':00' : t.slice(11, 16) || ''); } catch (_) { return ''; } };
  let C = null, ck = { or: 'ekran', bil: true, olc: true, ham: null, cv: null };
  function kompoz(ham, en) {
    const O = { ekran: ham.width / ham.height, kare: 1, dikey: 9 / 16, genis: 16 / 9 }[ck.or], W = en, H0 = Math.round(W / O), c = el('canvas'), b = Math.round(Math.max(W, H0) * .012 + W * .012), ust = Math.round(b * 4), alt = ck.olc && window.scaleLayerKey && scaleLayerKey() ? Math.round(b * 3.1) : 0, H = ck.or === 'ekran' ? H0 + ust + alt : H0; c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#0a0f18'; g.fillRect(0, 0, W, H); const mh = H - ust - alt, o = W / mh, r = ham.width / ham.height; let sw = ham.width, sh = ham.height; if (r > o) sw = sh * o; else sh = sw / o; g.imageSmoothingQuality = 'high'; g.drawImage(ham, (ham.width - sw) / 2, (ham.height - sh) / 2, sw, sh, 0, ust, W, mh);
    const lh = ust * .62; if (lgIm) g.drawImage(lgIm, b * 1.1, (ust - lh) / 2, lh, lh); g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `750 ${Math.round(ust * .42)}px Onest,system-ui`; g.fillText('GakMaps', b * 1.1 + lh * 1.16, ust * .52);
    if (ck.bil) { g.textAlign = 'right'; g.font = `650 ${Math.round(ust * .27)}px Onest,system-ui`; g.fillText(baslik(), W - b * 1.3, ust * .35); g.fillStyle = '#a9b6ca'; g.font = `500 ${Math.round(ust * .225)}px Onest,system-ui`; g.fillText(zaman(), W - b * 1.3, ust * .68); g.textAlign = 'left'; }
    if (alt) { const k = scaleLayerKey(), rp = RASTER_RAMPS[k], x0 = b * 1.3, w = W - 2 * x0, y = H - alt + alt * .2, hh = alt * .26, gr = g.createLinearGradient(x0, 0, x0 + w, 0); for (const s of rp) gr.addColorStop(Math.min(1, Math.max(0, layerNorm(k, s[0]))), `rgb(${s[1]},${s[2]},${s[3]})`); g.fillStyle = gr; g.beginPath(); g.roundRect(x0, y, w, hh, hh / 2); g.fill(); g.fillStyle = '#d6deeb'; g.font = `600 ${Math.round(alt * .24)}px Onest,system-ui`; const qn = quantityOf(k), u = settings[qn]; let sn = -1e9; for (const t of SCALE_TICKS[k]) { const m = formatUnitValue(qn, t, u, false), x = x0 + layerNorm(k, t) * w, tw = g.measureText(m).width, xx = Math.min(x0 + w - tw, Math.max(x0, x - tw / 2)); if (xx < sn + 8) continue; g.fillText(m, xx, y + hh + alt * .25); sn = xx + tw; } g.textAlign = 'right'; g.fillStyle = '#8b99b1'; g.textAlign = 'left'; }
    return c;
  }
  async function hamAl() { const g = q('#gkGec'); if (g) g.style.display = 'none'; const c = await gkCapture(0, true); if (cz && sekil.length) { const x = c.getContext('2d'); x.drawImage(cz, 0, 0, c.width, c.height); } if (settings.deger && dE) { const x = c.getContext('2d'), k = c.width / map.getSize().x; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 3 * k; x.strokeStyle = 'rgba(0,0,0,.7)'; x.fillStyle = '#fff'; dY.forEach((l, i) => { const p = map.latLngToContainerPoint(l), d = dE.children[i], t = d ? [...d.querySelectorAll('b,i')] : []; t.forEach((e, n) => { x.font = `${n ? 750 : 650} ${13 * k}px Onest,system-ui`; const y = (p.y + (t.length < 2 ? 0 : n ? 8 : -8)) * k; x.strokeText(e.textContent, p.x * k, y); x.fillText(e.textContent, p.x * k, y); }); }); }
    const R = map.getSize(), s = parseInt(getComputedStyle(document.body).getPropertyValue('--dock')) || 0, alt = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--bottombar-h')) || 104, k = c.width / R.x, o = el('canvas'); o.width = Math.round((R.x - s) * k); o.height = Math.round((R.y - alt) * k); o.getContext('2d').drawImage(c, 0, 0); return o; }
  function onizle() { if (!ck.ham) return; ck.cv = kompoz(ck.ham, 1080); const y = q('.on-iz', C); y.innerHTML = ''; y.appendChild(ck.cv); }
  const blob = (t, en, ka) => new Promise(r => kompoz(ck.ham, en).toBlob(r, t, ka));
  const metin = () => `${baslik()}, ${zaman()} | GakMaps`;
  window.gkCikti = async function (m) {
    if (!C) {
      C = el('div'); C.id = 'gkCk'; C.setAttribute('role', 'dialog'); C.setAttribute('aria-modal', 'true'); C.setAttribute('aria-label', 'Çıktı al ve paylaş');
      C.innerHTML = `<div class="kutu"><div class="on-iz"></div><div class="yn"><div class="bs"><h2>Çıktı ve paylaşım</h2><button type="button" class="x" aria-label="Kapat">${ik('x')}</button></div>
        <div><label>Boyut</label><div class="sg" data-or><button type="button" data-v="ekran">Ekran</button><button type="button" data-v="kare">1:1</button><button type="button" data-v="dikey">9:16</button><button type="button" data-v="genis">16:9</button></div></div>
        <button type="button" class="sat" data-t="bil">Katman adı ve saat<span class="an on"></span></button><button type="button" class="sat" data-t="olc">Renk ölçeği<span class="an on"></span></button>
        <div class="iki"><button type="button" class="bb a" data-b="paylas">${ik('share-fat')}Paylaş</button><button type="button" class="bb" data-b="png">${ik('download-simple')}PNG</button><button type="button" class="bb" data-b="gif">GIF</button><button type="button" class="bb" data-b="vid">Video</button></div>
        <div class="sos">${[['wa', 'whatsapp-logo', 'WhatsApp'], ['x', 'x-logo', 'X'], ['tg', 'telegram-logo', 'Telegram'], ['fb', 'facebook-logo', 'Facebook']].map(x => `<button type="button" data-s="${x[0]}">${ik(x[1])}${x[2]}</button>`).join('')}</div>
        <button type="button" class="bb" data-b="bag">${ik('link-simple')}<span>Bağlantıyı kopyala</span></button></div></div>`;
      document.body.appendChild(C); const kap = () => C.classList.remove('on'); q('.x', C).onclick = kap; C.addEventListener('mousedown', e => { if (e.target === C) kap(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') kap(); });
      q('[data-or]', C).onclick = e => { const b = e.target.closest('button'); if (!b) return; ck.or = b.dataset.v; isr(); onizle(); };
      C.querySelectorAll('.sat').forEach(b => { b.onclick = () => { ck[b.dataset.t] = !ck[b.dataset.t]; isr(); onizle(); }; });
      const U = () => location.origin + location.pathname + location.search;
      C.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => { const u = encodeURIComponent(U()), t = encodeURIComponent(metin()); window.open({ wa: `https://wa.me/?text=${t}%20${u}`, x: `https://twitter.com/intent/tweet?text=${t}&url=${u}`, tg: `https://t.me/share/url?url=${u}&text=${t}`, fb: `https://www.facebook.com/sharer/sharer.php?u=${u}` }[b.dataset.s], '_blank', 'noopener'); }; });
      C.addEventListener('click', async e => { const b = e.target.closest('[data-b]'); if (!b || !ck.ham) return; const n = b.dataset.b;
        if (n === 'png') { if (!gkPlusOk()) return; indir(await blob('image/png', premiumLevel() >= 2 ? 2160 : 1600), 'gakmaps-' + state.layer + '.png'); }
        else if (n === 'gif') { kap(); gkGif(); } else if (n === 'vid') { kap(); gkAnimOpen(); }
        else if (n === 'bag') { const s = q('span:last-child', b); try { await navigator.clipboard.writeText(U()); s.textContent = 'Kopyalandı'; } catch (_) { s.textContent = 'Kopyalanamadı'; } setTimeout(() => { s.textContent = 'Bağlantıyı kopyala'; }, 1800); }
        else { const f = new File([await blob('image/jpeg', 1080, .92)], 'gakmaps.jpg', { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text: metin() + ' ' + U() }); } catch (_) {} } else { try { const p = await blob('image/png', 1080); await navigator.clipboard.write([new ClipboardItem({ 'image/png': p })]); toast('Görsel panoya kopyalandı. İstediğin yere yapıştırabilirsin.', 3600); } catch (_) { indir(f, 'gakmaps.jpg'); } } } });
    }
    const isr = () => { C.querySelectorAll('[data-or] button').forEach(b => b.classList.toggle('on', b.dataset.v === ck.or)); C.querySelectorAll('.sat').forEach(b => q('.an', b).classList.toggle('on', ck[b.dataset.t])); }; window.__ckIsr = isr;
    try { closeMenu(); } catch (_) {} kipSec2(); ck.or = tel() && innerHeight > innerWidth ? 'dikey' : 'ekran'; isr(); q('.on-iz', C).innerHTML = ''; C.classList.add('on');
    try { ck.ham = await hamAl(); onizle(); } catch (e) { console.warn(e); toast('Görüntü alınamadı.', 3000); }
  };
  const isr = () => window.__ckIsr && window.__ckIsr(); const kipSec2 = () => { if (kip) { kip = ''; cz.classList.remove('ac'); A.classList.remove('ciz'); aracGuncelle(); } };
  window.gkShot = () => gkCikti();

  /* ================= geçiş: izobarlar merkezden kapanır, GakMaps logosu, harita gibi açılır ================= */
  let gecT = null;
  const perdeKalk = () => { const p = q('#gkOn'); if (p) p.remove(); };
  window.gkGecis = function (ortada, yazi) {
    if (!yazi) perdeKalk();
    if (settings.gecis === false && !yazi) { ortada && ortada(); return; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { perdeKalk(); ortada && ortada(); return; }
    if (gecT) { ortada && ortada(); return; } const bekledi = yazi ? performance.now() : 0;
    const o = el('div'); o.id = 'gkGec'; o.innerHTML = `<canvas></canvas><div class="lg"><div><img src="${logo()}" alt=""><b>GakMaps</b></div>${yazi ? `<small>${yazi}</small>` : ''}</div>`; document.body.appendChild(o);
    const c = q('canvas', o), g = c.getContext('2d'), W = c.width = Math.min(1600, innerWidth), H = c.height = Math.round(W * innerHeight / innerWidth), lg = q('.lg', o), N = 120, R = Math.hypot(W, H) * .58, ilk = !!yazi;
    const kenar = (t, f, k) => { const p = []; for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, d = 1 + .13 * Math.sin(a * 3 + f) + .08 * Math.sin(a * 5 - f * 1.7) + .05 * Math.sin(a * 2 + f * .6); const r = Math.max(0, t) * R * 1.32 * d * k; p.push([W * .5 + Math.cos(a) * r * 1.12, H * .5 + Math.sin(a) * r * .94]); } return p; };
    const yol = p => { g.beginPath(); p.forEach((x, i) => i ? g.lineTo(x[0], x[1]) : g.moveTo(x[0], x[1])); g.closePath(); };
    const e1 = x => 1 - Math.pow(1 - x, 3), e2 = x => x * x * (3 - 2 * x), T1 = ilk ? 0 : 380, T2 = ilk ? Math.max(420, 1150 - bekledi) : 330, T3 = 560; let t0 = 0, yapildi = 0;
    gecT = 1; const kare = t => { if (!t0) t0 = t; const s = t - t0; g.clearRect(0, 0, W, H);
      const f = s / 900;
      if (s < T1) { const k = e1(s / T1); yol(kenar(k * 1.05, f, 1)); g.fillStyle = '#0a0f18'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#ea3b32'; g.stroke(); for (let i = 1; i < 5; i++) { yol(kenar(k - i * .13, f, 1)); g.lineWidth = 1.4; g.strokeStyle = `rgba(150,176,214,${.34 - i * .05})`; g.stroke(); } lg.style.opacity = Math.max(0, (s - T1 * .55) / (T1 * .45)); }
      else if (s < T1 + T2) { g.fillStyle = '#0a0f18'; g.fillRect(0, 0, W, H); const h = (s - T1) / T2; for (let i = 0; i < 9; i++) { const k = ((i / 9 + h * .16 + .05) % 1); yol(kenar(k, f, 1)); g.lineWidth = i === 4 ? 2 : 1.3; g.strokeStyle = `rgba(150,176,214,${.26 * Math.sin(k * 3.14)})`; g.stroke(); } lg.style.opacity = 1; if (ilk) perdeKalk(); if (!yapildi) { yapildi = 1; try { ortada && ortada(); } catch (e) { console.warn(e); } } }
      else { if (!yapildi) { yapildi = 1; ortada && ortada(); } const h = Math.min(1, (s - T1 - T2) / T3), k = e2(h); g.fillStyle = '#0a0f18'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'destination-out'; yol(kenar(k * 1.15, f, 1)); g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 4; i++) { yol(kenar(k * 1.15 + i * .1 * k, f, 1)); g.lineWidth = i ? 1.4 : 3.2; g.strokeStyle = i ? `rgba(150,176,214,${.34 - i * .07})` : '#ea3b32'; g.stroke(); } lg.style.opacity = Math.max(0, 1 - h * 3.2); if (h >= 1) { o.remove(); gecT = null; return; } }
      requestAnimationFrame(kare); }; requestAnimationFrame(kare);
    setTimeout(() => { if (gecT) { if (!yapildi) { yapildi = 1; ortada && ortada(); } o.remove(); gecT = null; } }, 5200);
  };
  const sar = (ad) => { const f = window[ad]; if (typeof f !== 'function') return; window[ad] = function () { const a = arguments; gkGecis(() => f.apply(window, a)); }; };
  sar('gkOpenD3'); sar('openGakPremium');

  /* ================= başlat ================= */
  function basla() {
    dockCiz(); seritCiz(); yerles(); gkHesapCiz(); addEventListener('resize', () => { clearTimeout(basla.t); basla.t = setTimeout(yerles, 160); });
    const bek = setInterval(() => { try { if (!map || !map.getSize) return; } catch (_) { return; } clearInterval(bek);
      seritCiz(); isaretle(); gkHesapCiz(); aracKur(); map.on('moveend zoomend resize', degerBekle); map.on('move zoom moveend resize', adBekle); setTimeout(adBekle, 1500); setInterval(adBekle, 4000); map.on('moveend', yerKaydet); yaziBoyu(); hafif(); yerles();
      hdManifest().then(() => { const o = acik; dockCiz(); if (o !== null) { acik = o; grupla(); } });
      if (!/^\?(?!odeme|premium|d3|nokta)[a-z0-9]+,/.test(location.search)) { if (settings.ilkYer === 's' && Array.isArray(settings.sonYer)) map.setView([settings.sonYer[0], settings.sonYer[1]], settings.sonYer[2], { animate: false }); else if (settings.ilkYer === 't') map.setView([39, 35.2], tel() ? 5 : 6, { animate: false }); if (settings.ilkKatman) setTimeout(() => { try { setLayer(settings.ilkKatman); } catch (_) {} }, 600); }
      for (const n of ['buildTimeline', 'updateLegend']) { const f = window[n]; if (typeof f === 'function') window[n] = function () { const r = f.apply(this, arguments); degerBekle(); if (settings.izobar) izobar(); return r; }; }
      setInterval(() => { if (settings.deger && !document.hidden) degerCiz(); }, 2500);
      if (/[?&]premium=1\b/.test(location.search)) setTimeout(() => openGakPremium(), 900);
      if (/[?&]tam=1\b/.test(location.search)) setTimeout(() => window.gkTam && gkTam(true), 300);
    }, 120);
    if (!/[?&](d3|premium|tam|odeme|code|access_token)=/.test(location.href)) gkGecis(null, 'Ext. Alpha V1'); else perdeKalk();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', basla); else basla();
})();
