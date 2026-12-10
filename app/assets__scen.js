/* GakMaps · Kasırga Senaryosu (v30)
   Kullanıcı kendi kasırgasını kurar: kategori (1-5, gayriresmî 6), başlangıç yeri, hedef yeri (arama ya da haritadan),
   oluşma ve vuruş zamanı, isteğe bağlı ara noktalar. Kasırga, seçilen modelin (ECMWF, GKW, GKW-ME) gerçek rüzgâr alanının
   içine girdap olarak işlenir; renk ve parçacıklarla haritada canlanır. Senaryo yalnızca bu tarayıcıda, geçicidir;
   hiçbir tahmin verisine yazılmaz. Kural: deniz suyu 10 °C'nin altındaki okyanus noktalarında kasırga başlatılamaz. */
(function () {
  'use strict';
  const KMH = [0, 140, 170, 195, 230, 270, 320];
  const CAT_NAME = ['Tropik fırtına', 'Kategori 1', 'Kategori 2', 'Kategori 3', 'Kategori 4', 'Kategori 5', 'Kategori 6 (gayriresmî)'];
  const DMG = [
    'Kuvvetli rüzgâr: dal kırılmaları, hafif çatı ve tabela hasarı, yer yer elektrik kesintisi.',
    'Hafif-orta hasar: zayıf çatılar, ağaç dalları ve elektrik hatları zarar görür.',
    'Ciddi hasar: çatı ve cephe hasarı, ağaçlar devrilir, uzun süreli elektrik kesintisi.',
    'Ağır hasar: yapısal hasar, ağaçlar ve direkler devrilir, günlerce elektrik ve su kesintisi.',
    'Yıkıcı hasar: çatıların çoğu uçar, dış duvarlar çöker, bölge haftalarca yaşanmaz olabilir.',
    'Felaket düzeyi: binaların büyük bölümü yıkılır, bölge aylarca yaşanmaz olabilir.',
    'Gayriresmî kategori: 5. kategorinin de üstündeki rüzgâr. Saffir-Simpson ölçeğinde yoktur.'
  ];
  const catOf = v => v >= 300 ? 6 : v >= 252 ? 5 : v >= 209 ? 4 : v >= 178 ? 3 : v >= 154 ? 2 : v >= 119 ? 1 : v >= 63 ? 0 : -1;
  const CITY_X = [
    ['Miami', 25.76, -80.19], ['Havana', 23.11, -82.37], ['New Orleans', 29.95, -90.07], ['Houston', 29.76, -95.37], ['Tampa', 27.95, -82.46],
    ['Nassau', 25.05, -77.35], ['San Juan', 18.47, -66.11], ['Santo Domingo', 18.49, -69.93], ['Kingston', 17.97, -76.79], ['Cancún', 21.16, -86.85],
    ['Veracruz', 19.17, -96.13], ['Acapulco', 16.85, -99.82], ['Charleston', 32.78, -79.93], ['New York', 40.71, -74.0], ['Port-au-Prince', 18.54, -72.34],
    ['Manila', 14.6, 120.98], ['Tokyo', 35.68, 139.69], ['Osaka', 34.69, 135.5], ['Naha', 26.21, 127.68], ['Şanghay', 31.23, 121.47], ['Hong Kong', 22.32, 114.17],
    ['Taipei', 25.03, 121.57], ['Busan', 35.18, 129.08], ['Seul', 37.57, 126.98], ['Ho Chi Minh', 10.82, 106.63], ['Hanoi', 21.03, 105.85], ['Da Nang', 16.05, 108.2],
    ['Bangkok', 13.76, 100.5], ['Yangon', 16.84, 96.17], ['Dakka', 23.81, 90.41], ['Chittagong', 22.36, 91.78], ['Kalküta', 22.57, 88.36], ['Chennai', 13.08, 80.27],
    ['Mumbai', 19.08, 72.88], ['Karaçi', 24.86, 67.0], ['Maskat', 23.59, 58.41], ['Darwin', -12.46, 130.84], ['Cairns', -16.92, 145.77], ['Brisbane', -27.47, 153.03],
    ['Nouméa', -22.27, 166.45], ['Suva', -18.12, 178.44], ['Antananarivo', -18.88, 47.51], ['Port Louis', -20.16, 57.5], ['Maputo', -25.97, 32.57], ['Mogadişu', 2.05, 45.32],
    ['Atina', 37.98, 23.73], ['Selanik', 40.64, 22.94], ['Kandiye', 35.34, 25.13], ['Rodos', 36.43, 28.22], ['Lefkoşa', 35.19, 33.38], ['Larnaka', 34.92, 33.63],
    ['Limasol', 34.68, 33.04], ['Girne', 35.34, 33.32], ['Gazimağusa', 35.12, 33.94], ['Baf', 34.77, 32.42], ['Beyrut', 33.89, 35.5], ['Hayfa', 32.79, 34.99], ['Tel Aviv', 32.09, 34.78],
    ['İskenderiye', 31.2, 29.92], ['Port Said', 31.26, 32.3], ['Bingazi', 32.12, 20.07], ['Trablus', 32.89, 13.19], ['Tunus', 36.81, 10.18], ['Valletta', 35.9, 14.51], ['Palermo', 38.12, 13.36],
    ['Catania', 37.5, 15.09], ['Napoli', 40.85, 14.27], ['Roma', 41.9, 12.5], ['Marsilya', 43.3, 5.37], ['Barselona', 41.39, 2.17], ['Valensiya', 39.47, -0.38], ['Cezayir', 36.75, 3.06],
    ['Varna', 43.21, 27.91], ['Köstence', 44.18, 28.65], ['Odesa', 46.48, 30.73], ['Sivastopol', 44.62, 33.52], ['Batum', 41.64, 41.64], ['Lizbon', 38.72, -9.14]
  ];
  const S = { on: false, ok: false, cat: 3, model: 'ecmwf', a: null, b: null, mid: [], pick: 'a', t0: '', t1: '', grp: null, sst: null, play: false, run: null, bk: null, timer: 0 };
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const hav = (a, b, c, d) => { const R = 6371, p = Math.PI / 180, x = Math.sin((c - a) * p / 2), y = Math.sin((d - b) * p / 2); return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * p) * Math.cos(c * p) * y * y)); };
  const pad = n => String(n).padStart(2, '0');
  const localIso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
  const fmt = ms => new Date(ms).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

  function css() {
    if ($('scenCss')) return;
    const st = document.createElement('style'); st.id = 'scenCss';
    st.textContent = `
#scenWarn{position:fixed;inset:0;z-index:2100;display:flex;align-items:center;justify-content:center;background:rgba(2,5,12,.7)}
#scenWarn .box,#scenP{background:#0b1220;border:1px solid var(--bd,#243047);border-radius:16px;color:var(--tx,#e8eef8);box-shadow:0 24px 70px rgba(0,0,0,.55)}
#scenWarn .box{width:min(560px,94vw);padding:20px}
#scenWarn h3{margin:8px 0 8px;font-size:19px}#scenWarn p{font-size:13.5px;line-height:1.55;color:var(--mu,#9fb0c8);margin:0 0 10px}
#scenWarn label{display:flex;gap:8px;align-items:flex-start;font-size:13px;margin:10px 0 14px;cursor:pointer}
#scenWarn .bt,#scenP .bt{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
#scenWarn button,#scenP button{padding:8px 13px;border-radius:999px;font-weight:700;font-size:12.5px;border:1px solid var(--bd,#243047);color:inherit;background:transparent;cursor:pointer}
#scenWarn .pri,#scenP .pri{background:var(--grad,linear-gradient(90deg,#22d3ee,#a855f7));border:0;color:#fff}
#scenWarn .pri:disabled,#scenP button:disabled{opacity:.4;cursor:not-allowed}
.scen-tag{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.5px;padding:3px 9px;border-radius:999px;background:#b91c1c;color:#fff}
#scenP{position:fixed;left:14px;top:calc(var(--topbar-h,64px) + 62px);z-index:1200;width:340px;max-width:calc(100vw - 28px);max-height:calc(100vh - var(--topbar-h,64px) - var(--bottombar-h,140px) - 80px);overflow:auto;padding:14px}
#scenP h4{margin:0 0 4px;font-size:15px;display:flex;align-items:center;gap:8px;justify-content:space-between}
#scenP .sm{font-size:12px;color:var(--mu,#9fb0c8);line-height:1.5;margin:6px 0}
#scenP .cats{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin:6px 0}
#scenP .cats button{padding:7px 0;border-radius:9px;font-size:13px}
#scenP .cats button.on{background:#dc2626;border-color:#dc2626;color:#fff}
#scenP .fld{margin:8px 0}#scenP .fld>small{display:block;font-size:11.5px;color:var(--mu,#9fb0c8);margin-bottom:4px}
#scenP .srow{display:flex;gap:6px}#scenP .srow input{flex:1;min-width:0}
#scenP .srow button{padding:6px 10px;font-size:11.5px;white-space:nowrap}#scenP .srow button.on{border-color:#dc2626;color:#fca5a5}
#scenP .chosen{font-size:12px;margin-top:4px;color:#fca5a5}
#scenP .res{position:relative}#scenP .res div{background:#0f1a2d;border:1px solid var(--bd,#243047);border-top:0;padding:6px 8px;font-size:12px;cursor:pointer}#scenP .res div:hover{background:#16233b}
#scenP input,#scenP select{background:#0f1a2d;border:1px solid var(--bd,#243047);border-radius:9px;color:inherit;padding:7px 8px;font-size:13px;width:100%;box-sizing:border-box}
#scenP .row{display:flex;gap:8px}#scenP .row .fld{flex:1}
#scenP .dmg{margin-top:10px;border-top:1px solid var(--bd,#243047);padding-top:8px}
#scenP .dmg div{font-size:12px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.05)}#scenP .dmg b{font-size:12.5px}
.scen-pin{background:#dc2626;color:#fff;border-radius:999px;font:700 11px/20px system-ui;text-align:center;min-width:22px;height:20px;padding:0 4px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.5)}
.scen-pin.b{background:#7e22ce}
.scen-lbl{background:rgba(11,18,32,.92);color:#fff;border:1px solid #dc2626;border-radius:8px;padding:3px 8px;font:600 11.5px system-ui;white-space:nowrap}
#scenBadge{position:fixed;top:calc(var(--topbar-h,64px) + 12px);left:50%;transform:translateX(-50%);z-index:1190;background:#b91c1c;color:#fff;font:800 12px system-ui;letter-spacing:.4px;padding:6px 14px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.4);pointer-events:none}
@media(max-width:760px){#scenP{left:8px;right:8px;width:auto;top:auto;bottom:calc(var(--bottombar-h,140px) + 8px);max-height:50vh}}`;
    document.head.appendChild(st);
  }

  function warn() {
    css();
    const w = document.createElement('div'); w.id = 'scenWarn'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    w.innerHTML = `<div class="box"><span class="scen-tag">SENARYO · RESMÎ DEĞİL</span><h3>Kasırga Senaryosu: önce oku</h3>
      <p>Bu bölüm bir <b>canlandırma aracıdır</b>. Burada oluşturduğun kasırga gerçek değildir ve bir hava tahmini değildir. Yalnızca senin ekranında, geçici olarak gösterilir; GakMaps'in tahmin verisine (ECMWF, GFS, ICON, GKW, GKW-ME) yazılmaz ve başkaları görmez.</p>
      <p><b>Kategori 6 gayriresmîdir.</b> Saffir-Simpson kasırga ölçeği 5 kategorilidir; "Kategori 6" yalnızca 5. kategorinin de üstündeki rüzgârı anlatmak için kullanılan resmî olmayan bir tanımdır.</p>
      <p>Hasar tahminleri kabaca hesaplanır. Gerçek kasırgalar için Kasırga Takipçisi'ni ve resmî meteoroloji kurumlarını takip et.</p>
      <label><input type="checkbox" id="scenAgree"> Bunun gerçek bir tahmin olmadığını anladım, kabul ediyorum.</label>
      <div class="bt"><button type="button" id="scenNo">Vazgeç</button><button type="button" class="pri" id="scenYes" disabled>Kabul et ve başla</button></div></div>`;
    document.body.appendChild(w);
    $('scenAgree').onchange = e => { $('scenYes').disabled = !e.target.checked; };
    $('scenNo').onclick = () => w.remove();
    $('scenYes').onclick = () => { S.ok = true; w.remove(); start(); };
  }

  function start() {
    S.on = true; S.a = null; S.b = null; S.mid = []; S.pick = 'a'; S.run = null;
    const now = new Date(); now.setMinutes(0, 0, 0);
    if (!S.t0) S.t0 = localIso(now);
    if (!S.t1) S.t1 = localIso(new Date(now.getTime() + 3 * 864e5));
    if (!S.grp) S.grp = L.layerGroup().addTo(map); else { S.grp.clearLayers(); if (!map.hasLayer(S.grp)) S.grp.addTo(map); }
    if (!$('scenBadge')) { const b = document.createElement('div'); b.id = 'scenBadge'; b.textContent = 'SENARYO · RESMÎ DEĞİL · GERÇEK TAHMİN DEĞİLDİR'; document.body.appendChild(b); }
    loadSst();
    panel();
  }
  async function loadSst() { try { S.sst = await auxFieldAt('sst', Date.parse(S.t0) || Date.now(), true); } catch (_) { S.sst = null; } }
  function sstAt(lat, lon) {
    const s = S.sst; if (!s || !s.arr) return null;
    const f = s.f, g = f.grid, r = Math.round((lat + 90) / g), c = Math.round((((lon + 180) % 360) + 360) % 360 / g) % f.cols;
    for (let d = 0; d <= 1; d++) for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) {
      const rr = r + i, cc = (c + j + f.cols) % f.cols; if (rr < 0 || rr >= f.rows) continue;
      const v = s.arr[rr * f.cols + cc]; if (v === v) return v;
    }
    return null;
  }
  function onLand(lat, lon) { try { return !!isLandAt(lat, lon); } catch (_) { return false; } }

  /* ---------- yer seçimi: arama (Photon) ya da haritaya tıklama ---------- */
  function setPoint(which, lat, lon, name) {
    lon = L.Util.wrapNum(lon, [-180, 180], true);
    if (Math.abs(lat) > 60) { toast('Kasırga 60° enlemin ötesinde oluşturulamaz.'); return false; }
    if (which === 'a') {
      const sst = sstAt(lat, lon);
      if (sst != null && sst < 10 && !onLand(lat, lon)) { toast(`Burada deniz suyu ${sst.toFixed(1)} °C. 10 °C'nin altındaki okyanus noktalarında kasırga başlatılamaz.`, 4500); return false; }
    }
    const p = { lat, lon, name: name || `${lat.toFixed(2)}, ${lon.toFixed(2)}` };
    if (which === 'a') { S.a = p; S.pick = S.b ? 'mid' : 'b'; }
    else if (which === 'b') { S.b = p; S.pick = 'mid'; }
    else S.mid.push(p);
    S.run = null; draw(); panel();
    return true;
  }
  function onPick(e) {
    if (!S.on || !e || !e.latlng) return false;
    if (S.play) return true;
    if (S.pick === 'mid' && (!S.a || !S.b)) S.pick = S.a ? 'b' : 'a';
    setPoint(S.pick, e.latlng.lat, e.latlng.lng);
    return true;
  }
  let searchSeq = 0;
  async function search(which, q, box) {
    const my = ++searchSeq; box.innerHTML = '';
    if (!q || q.length < 2) return;
    try {
      const j = await (await fetch('https://photon.komoot.io/api/?limit=5&q=' + encodeURIComponent(q))).json();
      if (my !== searchSeq) return;
      box.innerHTML = (j.features || []).map((f, i) => { const p = f.properties || {}; return `<div data-i="${i}">${esc(p.name || '')}${p.country ? ', ' + esc(p.country) : ''}</div>`; }).join('');
      box.querySelectorAll('div').forEach(d => d.onclick = () => {
        const f = j.features[+d.dataset.i], c = f.geometry.coordinates, p = f.properties || {};
        if (setPoint(which, c[1], c[0], p.name)) { try { map.flyTo([c[1], c[0]], Math.max(map.getZoom(), 5)); } catch (_) {} }
      });
    } catch (_) { box.innerHTML = '<div>Arama yapılamadı</div>'; }
  }

  function panel() {
    let p = $('scenP');
    if (!p) { p = document.createElement('div'); p.id = 'scenP'; document.body.appendChild(p); }
    const pickTxt = { a: 'Haritada <b>başlangıç</b> noktasına tıkla ya da ara.', b: 'Haritada <b>hedef</b> (vuracağı yer) noktasına tıkla ya da ara.', mid: 'İstersen haritaya tıklayarak <b>ara nokta</b> ekle; rota bu noktalardan geçer.' }[S.pick];
    p.innerHTML = `<h4><span><span class="scen-tag">SENARYO</span> Kasırga Senaryosu</span><button type="button" id="scenX" aria-label="Kapat">×</button></h4>
      <div class="sm">Resmî değildir, gerçek tahmin değildir. Kasırga seçtiğin modelin gerçek rüzgâr alanına işlenir.</div>
      <div class="fld"><small>Kategori</small><div class="cats">${[1, 2, 3, 4, 5, 6].map(c => `<button type="button" data-c="${c}" class="${S.cat === c ? 'on' : ''}" title="${esc(CAT_NAME[c])}">${c === 6 ? '6*' : c}</button>`).join('')}</div>
        <div class="sm" style="margin:2px 0">${esc(CAT_NAME[S.cat])} · ${KMH[S.cat]} km/sa${S.cat === 6 ? ' · *gayriresmî' : ''}</div></div>
      <div class="fld"><small>Başlangıç (oluşacağı yer)</small><div class="srow"><input id="scenQa" placeholder="Yer ara (örn. Girit açıkları)"><button type="button" id="scenPa" class="${S.pick === 'a' ? 'on' : ''}">Haritadan</button></div><div class="res" id="scenRa"></div>${S.a ? `<div class="chosen">● ${esc(S.a.name)}</div>` : ''}</div>
      <div class="fld"><small>Hedef (vuracağı yer)</small><div class="srow"><input id="scenQb" placeholder="Yer ara (örn. Kıbrıs)"><button type="button" id="scenPb" class="${S.pick === 'b' ? 'on' : ''}">Haritadan</button></div><div class="res" id="scenRb"></div>${S.b ? `<div class="chosen">● ${esc(S.b.name)}</div>` : ''}</div>
      <div class="row"><div class="fld"><small>Oluşma zamanı</small><input type="datetime-local" id="scenT0" value="${esc(S.t0)}"></div><div class="fld"><small>Vuruş zamanı</small><input type="datetime-local" id="scenT1" value="${esc(S.t1)}"></div></div>
      <div class="fld"><small>Canlandıran model</small><select id="scenModel"><option value="ecmwf"${S.model === 'ecmwf' ? ' selected' : ''}>ECMWF</option><option value="gkw"${S.model === 'gkw' ? ' selected' : ''}>GKW</option><option value="gkwme"${S.model === 'gkwme' ? ' selected' : ''}>GKW-ME</option></select></div>
      <div class="sm">${pickTxt}${S.mid.length ? ` · ${S.mid.length} ara nokta` : ''}</div>
      <div class="bt"><button type="button" id="scenMid" class="${S.pick === 'mid' ? 'on' : ''}"${S.a && S.b ? '' : ' disabled'}>Ara nokta</button><button type="button" id="scenClr"${S.a || S.b ? '' : ' disabled'}>Temizle</button><button type="button" class="pri" id="scenPlay"${S.a && S.b ? '' : ' disabled'}>${S.play ? 'Durdur' : 'İzle'}</button></div>
      <div class="dmg" id="scenDmg">${S.run ? dmgHtml() : ''}</div>`;
    $('scenX').onclick = close;
    p.querySelectorAll('.cats button').forEach(b => b.onclick = () => { S.cat = +b.dataset.c; S.run = null; panel(); });
    for (const w of ['a', 'b']) {
      const inp = $('scenQ' + w), box = $('scenR' + w); let t = 0;
      inp.oninput = () => { clearTimeout(t); t = setTimeout(() => search(w, inp.value.trim(), box), 350); };
      $('scenP' + w).onclick = () => { S.pick = w; panel(); };
    }
    $('scenT0').onchange = e => { S.t0 = e.target.value || S.t0; S.run = null; loadSst(); };
    $('scenT1').onchange = e => { S.t1 = e.target.value || S.t1; S.run = null; };
    $('scenModel').onchange = e => { S.model = e.target.value; S.run = null; };
    $('scenMid').onclick = () => { S.pick = 'mid'; panel(); };
    $('scenClr').onclick = () => { stop(); restoreGrid(); S.a = S.b = null; S.mid = []; S.pick = 'a'; S.run = null; draw(); panel(); };
    $('scenPlay').onclick = () => { if (S.play) stop(); else play(); };
  }

  function route() {
    if (!S.a || !S.b) return [];
    const mids = S.mid.slice();
    return [S.a, ...mids, S.b];
  }
  function draw() {
    if (!S.grp) return;
    S.grp.clearLayers();
    const r = route();
    if (r.length > 1) L.polyline(r.map(p => [p.lat, p.lon]), { color: '#ef4444', weight: 2.5, dashArray: '6 6', opacity: .9, interactive: false }).addTo(S.grp);
    const pin = (p, txt, cls) => L.marker([p.lat, p.lon], { interactive: false, icon: L.divIcon({ className: '', html: `<div class="scen-pin ${cls || ''}">${txt}</div>`, iconSize: [30, 24], iconAnchor: [15, 12] }) }).addTo(S.grp);
    if (S.a) pin(S.a, 'B');
    S.mid.forEach((p, i) => pin(p, i + 1));
    if (S.b) pin(S.b, 'H', 'b');
  }

  /* ---------- iz: oluşma zamanından vuruş zamanına, sonra 24 saat karada sönümlenme ---------- */
  function simulate() {
    const r = route(), T0 = Date.parse(S.t0), T1 = Date.parse(S.t1);
    if (!(T1 > T0)) return null;
    const seg = []; let tot = 0;
    for (let i = 0; i < r.length - 1; i++) { const d = hav(r[i].lat, r[i].lon, r[i + 1].lat, r[i + 1].lon); seg.push(d); tot += d; }
    const hours = Math.max(1, Math.round((T1 - T0) / 36e5)), V0 = KMH[S.cat], track = [];
    const at = f => { let x = f * tot; for (let i = 0; i < seg.length; i++) { if (x <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, x / seg[i]) : 0; return { lat: r[i].lat + (r[i + 1].lat - r[i].lat) * k, lon: r[i].lon + (r[i + 1].lon - r[i].lon) * k }; } x -= seg[i]; } return r[r.length - 1]; };
    for (let h = 0; h <= hours; h++) {
      const f = h / hours, p = at(f);
      const grow = Math.min(1, 0.55 + f * 3);                      // ilk saatlerde hızla seçilen güce ulaşır
      track.push({ lat: p.lat, lon: p.lon, V: V0 * grow, ms: T0 + h * 36e5, land: onLand(p.lat, p.lon) });
    }
    const last = r[r.length - 1], prev = track.length > 3 ? track[track.length - 4] : track[0];
    const dlat = (last.lat - prev.lat) / 3, dlon = (last.lon - prev.lon) / 3;
    let V = V0;
    for (let h = 1; h <= 24; h++) {
      const lat = last.lat + dlat * h, lon = last.lon + dlon * h, land = onLand(lat, lon);
      V = land ? 30 + (V - 30) * Math.exp(-0.095) : V * 0.985;
      track.push({ lat, lon, V, ms: T1 + h * 36e5, land, after: true });
      if (V < 63) break;
    }
    return track;
  }
  function cityList() { const out = []; try { for (const c of CITIES) out.push([c.n, c.lat, c.lon]); } catch (_) {} for (const c of CITY_X) out.push(c); return out; }
  function damage(track) {
    const res = [];
    for (const [n, la, lo] of cityList()) {
      let best = 0;
      for (const t of track) {
        if (Math.abs(t.lat - la) > 7) continue;
        const d = hav(la, lo, t.lat, t.lon), Rm = rmax(t.V);
        const v = d <= Rm ? t.V : t.V * Math.pow(Rm / d, 0.6);
        if (v > best) best = v;
      }
      if (best >= 63) res.push({ n, v: best, c: catOf(best) });
    }
    return res.sort((a, b) => b.v - a.v).slice(0, 25);
  }
  function dmgHtml() {
    const r = S.run; if (!r) return '';
    const hit = r.track.find(t => !t.after && Math.abs(t.ms - Date.parse(S.t1)) < 36e5) || r.track[r.track.length - 1];
    let h = `<div class="sm"><b>Vuruş:</b> ${esc(S.b ? S.b.name : '')} · ${esc(fmt(Date.parse(S.t1)))} · ${esc(CAT_NAME[Math.max(0, catOf(hit.V))])} (${Math.round(hit.V)} km/sa)</div>`;
    if (!r.dmg.length) return h + '<div class="sm">Rota üzerinde etkilenen büyük yerleşim yok.</div>';
    h += '<div class="sm"><b>Olası etki (kaba tahmin):</b></div>';
    h += r.dmg.map(d => `<div><b>${esc(d.n)}</b> · en yüksek ~${Math.round(d.v)} km/sa · ${esc(d.c >= 0 ? CAT_NAME[d.c] : '')}<br><span style="color:var(--mu,#9fb0c8)">${esc(DMG[Math.max(0, d.c)])}</span></div>`).join('');
    return h;
  }

  /* ---------- girdabı modelin rüzgâr alanına işle (yalnızca bu tarayıcıda, geçici) ---------- */
  const rmax = V => Math.max(18, 48 - 4.5 * Math.max(0, catOf(V)));
  const rout = V => 420 + 70 * Math.max(0, catOf(V));
  function restoreGrid() {
    const b = S.bk; if (!b) return;
    const T = b.g.typed;
    for (let k = 0; k < b.idx.length; k++) { const i = b.idx[k]; T.u[i] = b.u[k]; T.v[i] = b.v[k]; T.wind[i] = b.w[k]; if (T.direction) T.direction[i] = b.d[k]; if (T.gust) T.gust[i] = b.gu[k]; }
    b.g.glVer = (b.g.glVer || 0) + 1;
    S.bk = null;
  }
  function applyVortex(lat0, lon0, V) {
    let g = null; try { g = getCurrentDenseGrid(); } catch (_) {}
    if (!g || !g.typed || !g.typed.u || g.merc) return;
    if (S.bk && S.bk.g !== g) S.bk = null;                       // ızgara değişti: eski kopya geçersiz (yeni ızgara temiz)
    restoreGrid();
    const T = g.typed, ls = g.spec.latStep, os = g.spec.lonStep, R0 = rout(V), Rm = rmax(V), cosl = Math.cos(lat0 * Math.PI / 180);
    const dLat = R0 / 110.6 + ls, dLon = R0 / (111.3 * Math.max(.2, cosl)) + os;
    const r0 = Math.max(0, Math.floor((lat0 - dLat - g.minLat) / ls)), r1 = Math.min(g.rows - 1, Math.ceil((lat0 + dLat - g.minLat) / ls));
    const c0 = Math.floor((lon0 - dLon - g.minLon) / os), c1 = Math.ceil((lon0 + dLon - g.minLon) / os);
    const idx = [], su = [], sv = [], sw = [], sd = [], sg = [];
    const sign = lat0 >= 0 ? 1 : -1, ia = 20 * Math.PI / 180, ca = Math.cos(ia), sa = Math.sin(ia);
    for (let r = r0; r <= r1; r++) {
      const lat = g.minLat + r * ls, dy = (lat - lat0) * 110.6;
      for (let cc = c0; cc <= c1; cc++) {
        let c = cc; if (g.wrapLon) c = ((c % g.cols) + g.cols) % g.cols; else if (c < 0 || c >= g.cols) continue;
        let lon = g.minLon + cc * os, dl = lon - lon0; dl = ((dl + 540) % 360) - 180;
        const dx = dl * 111.3 * cosl, d = Math.hypot(dx, dy);
        if (d > R0) continue;
        const i = r * g.cols + c;
        idx.push(i); su.push(T.u[i]); sv.push(T.v[i]); sw.push(T.wind[i]); sd.push(T.direction ? T.direction[i] : 0); sg.push(T.gust ? T.gust[i] : 0);
        const vt = d < 1 ? 0 : d <= Rm ? V * (d / Rm) : V * Math.pow(Rm / d, 0.6);
        const rx = d < 1 ? 0 : dx / d, ry = d < 1 ? 0 : dy / d, tx = -ry * sign, ty = rx * sign;
        const vu = vt * (tx * ca - rx * sa), vv = vt * (ty * ca - ry * sa);
        const w = d <= R0 * .55 ? 1 : Math.max(0, (R0 - d) / (R0 * .45));
        const bu = T.u[i] === T.u[i] ? T.u[i] : 0, bv = T.v[i] === T.v[i] ? T.v[i] : 0;
        const u = vu * w + bu * (1 - w), v = vv * w + bv * (1 - w), sp = Math.hypot(u, v);
        T.u[i] = u; T.v[i] = v; T.wind[i] = sp;
        if (T.direction) T.direction[i] = (270 - Math.atan2(v, u) * 180 / Math.PI + 720) % 360;
        if (T.gust) T.gust[i] = Math.max(sp * 1.3, (T.gust[i] === T.gust[i] ? T.gust[i] : 0) * (1 - w));
      }
    }
    S.bk = { g, idx: Int32Array.from(idx), u: Float32Array.from(su), v: Float32Array.from(sv), w: Float32Array.from(sw), d: Float32Array.from(sd), gu: Float32Array.from(sg) };
    g.glVer = (g.glVer || 0) + 1;
    try { if (forecastLayer && map.hasLayer(forecastLayer)) forecastLayer.redraw(); } catch (_) {}
  }

  async function play() {
    if (!S.a || !S.b) return;
    if (!(Date.parse(S.t1) > Date.parse(S.t0))) { toast('Vuruş zamanı oluşma zamanından sonra olmalı.'); return; }
    const track = simulate(); if (!track) return;
    S.run = { track, dmg: damage(track) };
    try { setModel(S.model); } catch (_) {}
    try { if (state.layer !== 'wind') setLayer('wind'); } catch (_) {}
    window.__scenHR0 = true;
    S.play = true; draw(); panel();
    const lbl = L.marker([track[0].lat, track[0].lon], { interactive: false, opacity: 0, icon: L.divIcon({ className: '', html: '', iconSize: [1, 1] }) }).addTo(S.grp);
    lbl.bindTooltip('', { permanent: true, direction: 'right', offset: [34, 0], className: 'scen-lbl' }).openTooltip();
    try { map.fitBounds(L.latLngBounds(route().map(p => [p.lat, p.lon])).pad(.6), { maxZoom: 6 }); } catch (_) {}
    let i = 0;
    const step = () => {
      if (!S.play) return;
      const t = track[i], c = catOf(t.V);
      applyVortex(t.lat, t.lon, t.V);
      lbl.setLatLng([t.lat, t.lon]);
      lbl.setTooltipContent(`SENARYO · ${esc(fmt(t.ms))} · ${esc(c >= 0 ? CAT_NAME[c] : 'Depresyon')} · ${Math.round(t.V)} km/sa${t.land ? ' · karada' : ''}`);
      i++;
      if (i < track.length) S.timer = setTimeout(step, Math.max(60, Math.min(220, 24000 / track.length)));
      else { S.play = false; panel(); }
    };
    step();
  }
  function stop() { S.play = false; clearTimeout(S.timer); if ($('scenP')) panel(); }
  function close() {
    stop(); restoreGrid(); window.__scenHR0 = false;
    try { if (forecastLayer && map.hasLayer(forecastLayer)) forecastLayer.redraw(); } catch (_) {}
    try { hrRefresh(); } catch (_) {}
    S.on = false; S.a = S.b = null; S.mid = []; S.run = null;
    if (S.grp) { S.grp.clearLayers(); try { map.removeLayer(S.grp); } catch (_) {} }
    $('scenP')?.remove(); $('scenBadge')?.remove();
  }
  function open() { css(); if (S.on) { panel(); return; } if (!S.ok) warn(); else start(); }

  window.SCEN = { open, close, onPick, get active() { return S.on; } };
})();
