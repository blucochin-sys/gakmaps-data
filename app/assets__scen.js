/* GakMaps · Kasırga Senaryosu (v30)
   Kullanıcı kendi kasırgasını kurar: başlangıç noktası, kategori (1-5, gayriresmî 6), tarih, gün gün rota.
   Canlandırma: güç, ECMWF deniz suyu sıcaklığına (aux/sst) ve karaya çıkışa göre değişir; arka planda seçilen
   modelin (ECMWF, GKW, GKW-ME) gerçek rüzgâr tahmini gösterilir. Senaryo hiçbir tahmin verisine eklenmez.
   Kural: deniz suyu 10 °C'nin altında olan okyanus noktalarında kasırga başlatılamaz. */
(function () {
  'use strict';
  const KMH = [0, 140, 170, 195, 230, 270, 320];                     // kategoriye göre başlangıç en yüksek rüzgârı (km/sa)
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
    ['Limasol', 34.68, 33.04], ['Girne', 35.34, 33.32], ['Gazimağusa', 35.12, 33.94], ['Beyrut', 33.89, 35.5], ['Hayfa', 32.79, 34.99], ['Tel Aviv', 32.09, 34.78], ['İskenderiye', 31.2, 29.92],
    ['Bingazi', 32.12, 20.07], ['Trablus', 32.89, 13.19], ['Tunus', 36.81, 10.18], ['Valletta', 35.9, 14.51], ['Palermo', 38.12, 13.36], ['Catania', 37.5, 15.09],
    ['Napoli', 40.85, 14.27], ['Roma', 41.9, 12.5], ['Marsilya', 43.3, 5.37], ['Barselona', 41.39, 2.17], ['Valensiya', 39.47, -0.38], ['Cezayir', 36.75, 3.06],
    ['Varna', 43.21, 27.91], ['Köstence', 44.18, 28.65], ['Odesa', 46.48, 30.73], ['Sivastopol', 44.62, 33.52], ['Batum', 41.64, 41.64], ['Lizbon', 38.72, -9.14]
  ];
  const S = { on: false, ok: false, cat: 3, date: '', model: 'ecmwf', pts: [], grp: null, run: null, sst: null, play: false };
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const hav = (a, b, c, d) => { const R = 6371, p = Math.PI / 180, x = Math.sin((c - a) * p / 2), y = Math.sin((d - b) * p / 2); return 2 * R * Math.asin(Math.sqrt(x * x + Math.cos(a * p) * Math.cos(c * p) * y * y)); };
  const fmtDay = (d0, i) => { const d = new Date(d0 + 'T12:00:00'); d.setDate(d.getDate() + i); return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }); };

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
#scenWarn button,#scenP button{padding:8px 14px;border-radius:999px;font-weight:700;font-size:12.5px;border:1px solid var(--bd,#243047);color:inherit;background:transparent;cursor:pointer}
#scenWarn .pri,#scenP .pri{background:var(--grad,linear-gradient(90deg,#22d3ee,#a855f7));border:0;color:#fff}
#scenWarn .pri:disabled{opacity:.4;cursor:not-allowed}
.scen-tag{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.5px;padding:3px 9px;border-radius:999px;background:#b91c1c;color:#fff}
#scenP{position:fixed;left:14px;top:calc(var(--topbar-h,64px) + 62px);z-index:1200;width:330px;max-width:calc(100vw - 28px);max-height:calc(100vh - var(--topbar-h,64px) - var(--bottombar-h,140px) - 80px);overflow:auto;padding:14px}
#scenP h4{margin:0 0 4px;font-size:15px;display:flex;align-items:center;gap:8px;justify-content:space-between}
#scenP .sm{font-size:12px;color:var(--mu,#9fb0c8);line-height:1.5;margin:6px 0}
#scenP .cats{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin:8px 0}
#scenP .cats button{padding:7px 0;border-radius:9px;font-size:13px}
#scenP .cats button.on{background:#dc2626;border-color:#dc2626;color:#fff}
#scenP .cats button.c6{font-size:11px}
#scenP .row{display:flex;gap:8px;margin:8px 0}#scenP .row label{flex:1;font-size:11.5px;color:var(--mu,#9fb0c8);display:flex;flex-direction:column;gap:4px}
#scenP input,#scenP select{background:#0f1a2d;border:1px solid var(--bd,#243047);border-radius:9px;color:inherit;padding:7px 8px;font-size:13px}
#scenP .st{font-size:12.5px;margin:8px 0;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.04)}
#scenP .dmg{margin-top:10px;border-top:1px solid var(--bd,#243047);padding-top:8px}
#scenP .dmg div{font-size:12px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.05)}#scenP .dmg b{font-size:12.5px}
.scen-day{background:#dc2626;color:#fff;border-radius:999px;font:700 11px/20px system-ui;text-align:center;width:22px;height:20px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.5)}
.scen-eye{width:100%;height:100%;animation:scenSpin 1.6s linear infinite;filter:drop-shadow(0 0 6px rgba(0,0,0,.6))}
@keyframes scenSpin{to{transform:rotate(-360deg)}}
.scen-lbl{background:rgba(11,18,32,.92);color:#fff;border:1px solid #dc2626;border-radius:8px;padding:3px 8px;font:600 11.5px system-ui;white-space:nowrap}
@media(max-width:760px){#scenP{left:8px;right:8px;width:auto;top:auto;bottom:calc(var(--bottombar-h,140px) + 8px);max-height:46vh}}`;
    document.head.appendChild(st);
  }

  function warn() {
    css();
    const w = document.createElement('div'); w.id = 'scenWarn'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    w.innerHTML = `<div class="box"><span class="scen-tag">SENARYO</span><h3>Kasırga Senaryosu: önce oku</h3>
      <p>Bu bölüm bir <b>canlandırma aracıdır</b>. Burada oluşturduğun kasırga gerçek değildir, bir hava tahmini değildir ve GakMaps'in hiçbir tahmin modeline (ECMWF, GFS, ICON, GKW, GKW-ME) eklenmez.</p>
      <p><b>Kategori 6 gayriresmîdir.</b> Saffir-Simpson kasırga ölçeği 5 kategorilidir; "Kategori 6" yalnızca 5. kategorinin de üstündeki rüzgârı anlatmak için kullanılan resmî olmayan bir tanımdır.</p>
      <p>Hasar tahminleri kabaca hesaplanır ve gerçek durumu yansıtmaz. Gerçek kasırgalar için Kasırga Takipçisi'ni ve ülkenin resmî meteoroloji kurumunu takip et.</p>
      <label><input type="checkbox" id="scenAgree"> Bunun gerçek bir tahmin olmadığını anladım, kabul ediyorum.</label>
      <div class="bt"><button type="button" id="scenNo">Vazgeç</button><button type="button" class="pri" id="scenYes" disabled>Kabul et ve başla</button></div></div>`;
    document.body.appendChild(w);
    $('scenAgree').onchange = e => { $('scenYes').disabled = !e.target.checked; };
    $('scenNo').onclick = () => w.remove();
    $('scenYes').onclick = () => { S.ok = true; w.remove(); start(); };
  }

  function start() {
    S.on = true; S.pts = []; S.run = null;
    if (!S.date) S.date = new Date().toISOString().slice(0, 10);
    if (!S.grp) S.grp = L.layerGroup().addTo(map); else { S.grp.clearLayers(); if (!map.hasLayer(S.grp)) S.grp.addTo(map); }
    loadSst();
    panel();
  }

  async function loadSst() {
    try { S.sst = await auxFieldAt('sst', Date.parse(S.date + 'T12:00:00Z'), true); } catch (_) { S.sst = null; }
  }
  function sstAt(lat, lon) {
    const s = S.sst; if (!s || !s.arr) return null;
    const f = s.f, g = f.grid, r = Math.round((lat + 90) / g), c = Math.round((((lon + 180) % 360) + 360) % 360 / g) % f.cols;
    if (r < 0 || r >= f.rows) return null;
    let best = NaN;
    for (let dr = 0; dr <= 1 && !(best === best); dr++) for (let i = -dr; i <= dr; i++) for (let j = -dr; j <= dr; j++) {
      const rr = r + i, cc = (c + j + f.cols) % f.cols; if (rr < 0 || rr >= f.rows) continue;
      const v = s.arr[rr * f.cols + cc]; if (v === v) { best = v; }
    }
    return best === best ? best : null;
  }
  function onLand(lat, lon) { try { const l = isLandAt(lat, lon); if (l) return true; } catch (_) {} return false; }

  function panel() {
    let p = $('scenP');
    if (!p) { p = document.createElement('div'); p.id = 'scenP'; document.body.appendChild(p); }
    const n = S.pts.length;
    const stTxt = !n ? 'Haritada kasırganın <b>başlayacağı noktaya</b> tıkla.' : `Başlangıç seçildi. Şimdi her gün için bir nokta ekle: sıradaki <b>${n}. gün</b> (${esc(fmtDay(S.date, n))}).`;
    p.innerHTML = `<h4><span><span class="scen-tag">SENARYO</span> Kasırga Senaryosu</span><button type="button" id="scenX" aria-label="Kapat">×</button></h4>
      <div class="sm">Gerçek tahmin değildir. Rota senin çizdiğin yoldur; güç, ${S.model === 'ecmwf' ? 'ECMWF' : S.model === 'gkw' ? 'GKW' : 'GKW-ME'} arka planı ve ECMWF deniz suyu sıcaklığına göre değişir.</div>
      <div class="sm" style="margin-top:8px">Kategori</div>
      <div class="cats">${[1, 2, 3, 4, 5, 6].map(c => `<button type="button" data-c="${c}" class="${S.cat === c ? 'on' : ''}${c === 6 ? ' c6' : ''}" title="${esc(CAT_NAME[c])}">${c === 6 ? '6*' : c}</button>`).join('')}</div>
      <div class="sm">${esc(CAT_NAME[S.cat])} · başlangıç rüzgârı ${KMH[S.cat]} km/sa${S.cat === 6 ? ' · *gayriresmî' : ''}</div>
      <div class="row"><label>Başlangıç tarihi<input type="date" id="scenDate" value="${esc(S.date)}"></label>
        <label>Canlandıran model<select id="scenModel"><option value="ecmwf"${S.model === 'ecmwf' ? ' selected' : ''}>ECMWF</option><option value="gkw"${S.model === 'gkw' ? ' selected' : ''}>GKW</option><option value="gkwme"${S.model === 'gkwme' ? ' selected' : ''}>GKW-ME</option></select></label></div>
      <div class="st" id="scenSt">${stTxt}${n > 1 ? `<br>Rota: ${n - 1} gün, ${esc(fmtDay(S.date, 0))} - ${esc(fmtDay(S.date, n - 1))}` : ''}</div>
      <div class="bt"><button type="button" id="scenUndo"${n ? '' : ' disabled'}>Son noktayı sil</button><button type="button" id="scenClr"${n ? '' : ' disabled'}>Temizle</button><button type="button" class="pri" id="scenPlay"${n >= 2 ? '' : ' disabled'}>${S.play ? 'Durdur' : 'İzle'}</button></div>
      <div class="dmg" id="scenDmg">${S.run ? dmgHtml() : ''}</div>`;
    $('scenX').onclick = close;
    p.querySelectorAll('.cats button').forEach(b => b.onclick = () => { S.cat = +b.dataset.c; S.run = null; panel(); });
    $('scenDate').onchange = e => { S.date = e.target.value || S.date; loadSst(); S.run = null; draw(); panel(); };
    $('scenModel').onchange = e => { S.model = e.target.value; panel(); };
    $('scenUndo').onclick = () => { S.pts.pop(); S.run = null; draw(); panel(); };
    $('scenClr').onclick = () => { S.pts = []; S.run = null; draw(); panel(); };
    $('scenPlay').onclick = () => { if (S.play) stop(); else play(); };
  }

  function draw() {
    if (!S.grp) return;
    S.grp.clearLayers();
    if (S.pts.length > 1) L.polyline(S.pts.map(p => [p.lat, p.lon]), { color: '#ef4444', weight: 2.5, dashArray: '6 6', opacity: .9, interactive: false }).addTo(S.grp);
    S.pts.forEach((p, i) => L.marker([p.lat, p.lon], { interactive: false, icon: L.divIcon({ className: '', html: `<div class="scen-day">${i}</div>`, iconSize: [26, 24], iconAnchor: [13, 12] }) }).addTo(S.grp));
  }

  /* Harita tıklaması: senaryo açıkken noktaları ekler, normal nokta penceresini engeller. */
  function onPick(e) {
    if (!S.on || S.play || !e || !e.latlng) return false;
    const lat = e.latlng.lat, lon = L.Util.wrapNum(e.latlng.lng, [-180, 180], true);
    if (Math.abs(lat) > 60) { toast('Kasırga bu enlemde oluşturulamaz (60° kuzey ya da güney ötesi).'); return true; }
    if (!S.pts.length) {
      const sst = sstAt(lat, lon);
      if (sst != null && sst < 10 && !onLand(lat, lon)) { toast(`Burada deniz suyu ${sst.toFixed(1)} °C. 10 °C'nin altındaki okyanus noktalarında kasırga başlatılamaz.`, 4200); return true; }
    }
    if (S.pts.length >= 15) { toast('En fazla 14 günlük rota çizilebilir.'); return true; }
    S.pts.push({ lat, lon }); S.run = null; draw(); panel();
    return true;
  }

  /* Saatlik canlandırma: rota noktaları 24 saat arayla; güç deniz suyu sıcaklığına ve karaya göre değişir. */
  function simulate() {
    const pts = S.pts, track = [];
    let V = KMH[S.cat];
    const cap = KMH[S.cat] * 1.05;
    for (let i = 0; i < pts.length - 1; i++) {
      for (let h = 0; h < 24; h++) {
        const f = h / 24, lat = pts[i].lat + (pts[i + 1].lat - pts[i].lat) * f, lon = pts[i].lon + (pts[i + 1].lon - pts[i].lon) * f;
        const land = onLand(lat, lon), sst = land ? null : sstAt(lat, lon);
        if (land) V = 30 + (V - 30) * Math.exp(-0.095);                         // karada sönümlenme (Kaplan-DeMaria benzeri)
        else if (sst == null) V *= 0.997;
        else if (sst >= 26.5) V += (cap - V) * 0.04;
        else if (sst >= 22) V *= 0.994;
        else if (sst >= 10) V *= 0.982;
        else V *= 0.955;
        track.push({ lat, lon, V, land, sst, day: i, hour: h });
        if (V < 63) return { track, died: { day: i, hour: h, lat, lon } };
      }
    }
    const last = pts[pts.length - 1]; track.push({ lat: last.lat, lon: last.lon, V, land: onLand(last.lat, last.lon), day: pts.length - 1, hour: 0 });
    return { track, died: null };
  }
  function cityList() {
    const out = [];
    try { for (const c of CITIES) out.push([c.n, c.lat, c.lon]); } catch (_) {}
    for (const c of CITY_X) out.push(c);
    return out;
  }
  function damage(track) {
    const res = [];
    for (const [n, la, lo] of cityList()) {
      let best = 0;
      for (const t of track) {
        if (Math.abs(t.lat - la) > 6) continue;
        const d = hav(la, lo, t.lat, t.lon), Rm = 35 + 6 * Math.max(0, catOf(t.V));
        const v = d <= Rm ? t.V : t.V * Math.pow(Rm / d, 0.6);
        if (v > best) best = v;
      }
      if (best >= 63) res.push({ n, v: best, c: catOf(best) });
    }
    return res.sort((a, b) => b.v - a.v).slice(0, 25);
  }
  function dmgHtml() {
    const r = S.run; if (!r) return '';
    const peak = Math.max(...r.track.map(t => t.V));
    let h = `<div class="sm"><b>Sonuç:</b> en yüksek rüzgâr ${Math.round(peak)} km/sa (${esc(CAT_NAME[Math.max(0, catOf(peak))])}).${r.died ? ` Kasırga ${esc(fmtDay(S.date, r.died.day))} ${String(r.died.hour).padStart(2, '0')}:00 civarında söndü.` : ''}</div>`;
    if (!r.dmg.length) return h + '<div class="sm">Rota üzerinde etkilenen büyük yerleşim yok.</div>';
    h += '<div class="sm"><b>Olası etki (kaba tahmin):</b></div>';
    h += r.dmg.map(d => `<div><b>${esc(d.n)}</b> · en yüksek ~${Math.round(d.v)} km/sa · ${esc(d.c >= 0 ? CAT_NAME[d.c] : '')}<br><span style="color:var(--mu,#9fb0c8)">${esc(DMG[Math.max(0, d.c)])}</span></div>`).join('');
    return h;
  }

  function eyeSvg(c) {
    const col = c >= 6 ? '#7e22ce' : c >= 5 ? '#be123c' : c >= 4 ? '#dc2626' : c >= 3 ? '#ea580c' : c >= 1 ? '#f59e0b' : '#38bdf8';
    return `<svg class="scen-eye" viewBox="0 0 64 64"><g fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round"><path d="M32 8c13 0 22 8 22 18"/><path d="M32 56C19 56 10 48 10 38"/><path d="M8 30C8 17 18 10 28 10"/><path d="M56 34c0 13-10 20-20 20"/></g><circle cx="32" cy="32" r="9" fill="${col}"/><circle cx="32" cy="32" r="4" fill="#0b1220"/></svg>`;
  }
  async function play() {
    if (S.pts.length < 2) return;
    if (!S.sst) await loadSst();
    try { setModel(S.model); } catch (_) {}
    try { if (state.layer !== 'wind') setLayer('wind'); } catch (_) {}
    const sim = simulate();
    S.run = { track: sim.track, died: sim.died, dmg: damage(sim.track) };
    S.play = true; panel(); draw();
    const grp = S.grp, swath = L.layerGroup().addTo(grp);
    const mk = L.marker([sim.track[0].lat, sim.track[0].lon], { interactive: false, icon: L.divIcon({ className: '', html: eyeSvg(S.cat), iconSize: [44, 44], iconAnchor: [22, 22] }) }).addTo(grp);
    const r34 = L.circle([sim.track[0].lat, sim.track[0].lon], { radius: 1, color: '#f59e0b', weight: 1, fillOpacity: .08, interactive: false }).addTo(grp);
    const r64 = L.circle([sim.track[0].lat, sim.track[0].lon], { radius: 1, color: '#dc2626', weight: 1.5, fillOpacity: .15, interactive: false }).addTo(grp);
    const lbl = L.tooltip({ permanent: true, direction: 'right', offset: [24, 0], className: 'scen-lbl' });
    mk.bindTooltip(lbl).openTooltip();
    try { map.fitBounds(L.latLngBounds(S.pts.map(p => [p.lat, p.lon])).pad(.35), { maxZoom: 6 }); } catch (_) {}
    let i = 0, lastC = null;
    const step = () => {
      if (!S.play) return;
      const t = sim.track[i], c = Math.max(0, catOf(t.V));
      mk.setLatLng([t.lat, t.lon]); r34.setLatLng([t.lat, t.lon]); r64.setLatLng([t.lat, t.lon]);
      r34.setRadius((120 + 35 * c) * 1000); r64.setRadius(catOf(t.V) >= 1 ? (25 + 12 * c) * 1000 : 1);
      if (c !== lastC) { mk.setIcon(L.divIcon({ className: '', html: eyeSvg(catOf(t.V)), iconSize: [30 + c * 5, 30 + c * 5], iconAnchor: [15 + c * 2.5, 15 + c * 2.5] })); lastC = c; }
      if (t.hour % 6 === 0) L.circle([t.lat, t.lon], { radius: (25 + 12 * c) * 1000, stroke: false, fillColor: '#dc2626', fillOpacity: .05, interactive: false }).addTo(swath);
      lbl.setContent(`${esc(fmtDay(S.date, t.day))} ${String(t.hour).padStart(2, '0')}:00 · ${esc(catOf(t.V) >= 0 ? CAT_NAME[catOf(t.V)] : 'Depresyon')} · ${Math.round(t.V)} km/sa${t.land ? ' · karada' : ''}`);
      i++;
      if (i < sim.track.length) S.timer = setTimeout(step, 70);
      else { S.play = false; if (sim.died) lbl.setContent(`${esc(fmtDay(S.date, sim.died.day))} · kasırga söndü`); panel(); }
    };
    step();
  }
  function stop() { S.play = false; clearTimeout(S.timer); panel(); }
  function close() {
    stop(); S.on = false; S.pts = []; S.run = null;
    if (S.grp) { S.grp.clearLayers(); try { map.removeLayer(S.grp); } catch (_) {} }
    $('scenP')?.remove();
  }
  function open() { css(); if (S.on) { panel(); return; } if (!S.ok) warn(); else start(); }

  window.SCEN = { open, close, onPick, get active() { return S.on; } };
})();
