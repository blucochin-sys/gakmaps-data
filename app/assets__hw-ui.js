/* GakMaps Donanım: bilgisayar sayfası arayüzü (v19). Bağımlılık: assets/hw-data.js (window.HW) ve assets/hw-pc.js (three.js). */
(async function () {
  'use strict';
  const SRC = document.currentScript && document.currentScript.src || location.href;
  const HW = window.HW, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CATS = [
    { k: 'cs', t: 'Kasa', list: HW.cases }, { k: 'board', t: 'Anakart', list: HW.boards }, { k: 'cpu', t: 'İşlemci', list: HW.cpus },
    { k: 'cooler', t: 'Soğutucu', list: HW.coolers }, { k: 'ram', t: 'Bellek', list: HW.rams }, { k: 'gpu', t: 'Ekran Kartı', list: HW.gpus },
    { k: 'storage', t: 'Depolama', list: HW.storages }, { k: 'psu', t: 'Güç Kaynağı', list: HW.psus }
  ];
  const sel = {}; let cat = 'cs', limit = 60, builder = null, soundOn = true;

  /* ---------------- ASMR yerleştirme sesi (WebAudio, hazır ses dosyası yok) ---------------- */
  let ac = null, master = null, nbuf = null;
  function audio() {
    if (ac) return ac;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.55;
      const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
      nbuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (_) { ac = null; }
    return ac;
  }
  function tone(t, f0, f1, dur, g, type) {
    const o = ac.createOscillator(), v = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.006); v.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(v); v.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  function puff(t, freq, q, dur, g, hp) {
    const s = ac.createBufferSource(); s.buffer = nbuf; const f = ac.createBiquadFilter(); f.type = hp ? 'highpass' : 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const v = ac.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + 0.004); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(v); v.connect(master); s.start(t, Math.random() * 0.2); s.stop(t + dur + 0.02);
  }
  const click = (t, f, g) => { puff(t, f * (0.94 + Math.random() * 0.12), 6, 0.05, g); tone(t, f * 0.6, f * 0.35, 0.04, g * 0.35, 'triangle'); };
  const thud = (t, f, g, d) => { tone(t, f, f * 0.45, d || 0.22, g, 'sine'); puff(t, 260, 0.8, 0.09, g * 0.5); };
  const SND = {
    case(t) { thud(t, 95, 0.9, 0.35); puff(t + 0.02, 1400, 0.7, 0.12, 0.12); },
    board(t) { thud(t, 120, 0.6, 0.2); click(t + 0.08, 2300, 0.45); click(t + 0.15, 2700, 0.35); },
    cpu(t) { click(t, 3200, 0.5); thud(t + 0.07, 180, 0.28, 0.1); click(t + 0.2, 1900, 0.4); },
    ram(t) { click(t, 2500, 0.5); click(t + 0.075, 2900, 0.5); thud(t, 220, 0.25, 0.09); },
    gpu(t) { thud(t, 110, 0.7, 0.28); click(t + 0.12, 2100, 0.55); tone(t + 0.12, 1400, 1100, 0.3, 0.07, 'triangle'); },
    cooler(t) { for (let i = 0; i < 5; i++) click(t + i * 0.06, 1500 + i * 120, 0.35); thud(t + 0.34, 140, 0.35, 0.14); },
    psu(t) { thud(t, 70, 1, 0.4); puff(t, 700, 0.6, 0.18, 0.2); },
    storage(t) { puff(t, 3000, 1.5, 0.12, 0.22, true); click(t + 0.12, 2400, 0.5); },
    remove(t) { puff(t, 1800, 1, 0.1, 0.2); tone(t, 600, 300, 0.1, 0.12, 'triangle'); },
    bad(t) { tone(t, 260, 180, 0.16, 0.25, 'square'); }
  };
  function sfx(name) {
    if (!soundOn) return; const c = audio(); if (!c) return; if (c.state === 'suspended') c.resume();
    const f = SND[name]; if (f) try { f(c.currentTime + 0.005); } catch (_) {}
  }

  /* ---------------- 3D yükleme (CDN'den three; yüklenemezse liste/denetim yine çalışır) ---------------- */
  const cv = $('#hwCanvas');
  async function init3d() {
    try {
      const m = await import(new URL('hw-pc.js', SRC).href); builder = new m.PCBuilder(cv); builder.sfx = n => sfx(n === 'gpu' ? 'gpu' : n);
      $('#hwView').classList.add('ok');
    } catch (err) {
      $('#hwView').classList.add('fail'); $('#hwFail').hidden = false; console.warn('3D yüklenemedi', err);
    }
  }
  const t3 = init3d();

  /* ---------------- uyum ---------------- */
  const without = k => { const o = Object.assign({}, sel); delete o[k]; return o; };
  function conflict(k, it) {
    const base = without(k), b = HW.check(base).err, n = HW.check(Object.assign({}, base, { [k]: it })).err;
    if (n.length > b.length) return n.find(x => !b.includes(x)) || n[0]; return '';
  }

  /* ---------------- sekmeler ve liste ---------------- */
  let q = '', brand = '';
  function drawTabs() {
    $('#hwTabs').innerHTML = CATS.map(c => `<button type="button" class="hw-tab${c.k === cat ? ' on' : ''}${sel[c.k] ? ' has' : ''}" data-k="${c.k}">${c.t}${sel[c.k] ? '<i></i>' : ''}</button>`).join('');
  }
  function drawList() {
    const C = CATS.find(c => c.k === cat), brands = [...new Set(C.list.map(x => x.brand))].sort();
    if (brand && !brands.includes(brand)) brand = '';
    $('#hwBrand').innerHTML = '<option value="">Tüm markalar</option>' + brands.map(b => `<option${b === brand ? ' selected' : ''}>${esc(b)}</option>`).join('');
    const ql = q.trim().toLowerCase();
    let arr = C.list.filter(x => (!brand || x.brand === brand) && (!ql || (x.brand + ' ' + x.name).toLowerCase().includes(ql)));
    const total = arr.length, shown = arr.slice(0, limit);
    $('#hwCount').textContent = total + ' ürün';
    $('#hwList').innerHTML = shown.map(it => {
      const cf = conflict(cat, it), on = sel[cat] && sel[cat].id === it.id;
      return `<button type="button" class="hw-it${on ? ' on' : ''}${cf ? ' bad' : ''}" data-id="${it.id}" title="${esc(cf)}"><span class="b">${esc(it.brand)}</span><span class="n">${esc(it.name)}</span>${spec(cat, it)}${cf ? '<em>Uyumsuz</em>' : (on ? '<em class="ok">Takılı</em>' : '')}${cf ? `<small>${esc(cf)}</small>` : ''}</button>`;
    }).join('') + (total > shown.length ? `<button type="button" class="hw-more" id="hwMore">Daha fazla göster (${total - shown.length})</button>` : '') + (total ? '' : '<p class="hw-none">Sonuç yok.</p>');
  }
  function spec(k, it) {
    const p = [];
    if (k === 'gpu') { if (it.vram) p.push(it.vram + ' GB'); p.push(it.tdp ? it.tdp + ' W' : 'ayrı kart yok'); if (it.year) p.push(it.year); }
    else if (k === 'cpu') { p.push(it.socket); p.push(it.cores + ' çekirdek'); p.push(it.tdp + ' W'); }
    else if (k === 'board') { p.push(it.socket); p.push(it.ram); p.push(it.ff); }
    else if (k === 'ram') { p.push(it.type); p.push(it.mhz + ' MHz'); }
    else if (k === 'cs') { p.push(it.ff + ' kasa'); p.push('GPU ' + it.maxGpu + ' mm'); }
    else if (k === 'cooler') { p.push(it.type === 'aio' ? 'Sıvı ' + it.rad + ' mm' : 'Hava'); }
    else if (k === 'psu') { p.push(it.watt + ' W'); }
    else if (k === 'storage') { p.push(it.type); }
    return p.length ? '<span class="s">' + p.map(esc).join(' · ') + '</span>' : '';
  }

  /* ---------------- seçim ---------------- */
  async function choose(k, it) {
    if (sel[k] && sel[k].id === it.id) { remove(k); return; }
    const cf = conflict(k, it);
    sel[k] = it; await t3; if (builder) builder.place(k, it); else sfx(k === 'cs' ? 'case' : k);
    if (cf) sfx('bad');
    refresh();
  }
  function remove(k) { delete sel[k]; if (builder) builder.remove(k); sfx('remove'); refresh(); }
  function refresh() { drawTabs(); drawList(); drawSummary(); drawVerdict(); }

  function drawSummary() {
    $('#hwSum').innerHTML = CATS.map(c => {
      const it = sel[c.k]; return `<li class="${it ? 'on' : ''}"><b>${c.t}</b><span>${it ? esc(it.brand + ' ' + it.name) : 'Seçilmedi'}</span>${it ? `<button type="button" data-rm="${c.k}" aria-label="${c.t} çıkar">Çıkar</button>` : ''}</li>`;
    }).join('');
  }
  function drawVerdict() {
    const r = HW.check(sel), s = HW.score(sel);
    const badKinds = new Set();
    for (const c of CATS) if (sel[c.k] && conflict(c.k, sel[c.k])) badKinds.add(c.k);
    // yalnızca hata veren parçaları vurgula: çiftlerden hangisi tutarsa
    if (builder) builder.setBad([...badKinds]);
    const msgs = r.err.map(x => `<li class="e">${esc(x)}</li>`).concat(r.warn.map(x => `<li class="w">${esc(x)}</li>`), r.ok.map(x => `<li class="k">${esc(x)}</li>`));
    $('#hwChecks').innerHTML = msgs.length ? msgs.join('') : '<li class="n">Parça seçtikçe uyumluluk burada denetlenir.</li>';
    const box = $('#hwScore');
    if (r.err.length) { box.className = 'hw-score bad'; box.innerHTML = '<h3>Uyumsuz</h3><p>Seçtiğin parçalar birbiriyle çalışmaz. Yukarıdaki kırmızı maddeleri düzelt; sonra yüzde hesaplanır.</p>'; $('#hwPtr').style.left = '0%'; return; }
    if (!s) { box.className = 'hw-score'; box.innerHTML = '<h3>Yüzde bekleniyor</h3><p>Yüzdeyi hesaplamak için en az işlemci, bellek ve ekran kartı seç (ayrı kart yoksa Entegre seçeneğini kullan).</p>'; $('#hwPtr').style.left = '0%'; return; }
    const p = Math.round(s.total), b = HW.band(p);
    box.className = 'hw-score ' + b.k; box.innerHTML = `<h3><span style="color:${b.c}">%${p}</span> · ${b.n}</h3><p>${esc(b.t)}</p><div class="hw-bars"><span>Ekran kartı %${Math.round(s.gp)}</span><span>İşlemci %${Math.round(s.cp)}</span><span>Bellek %${Math.round(s.rp)}</span><span>Depolama %${Math.round(s.sp)}</span></div>`;
    $('#hwPtr').style.left = p + '%';
  }

  /* ---------------- hızlı kurulum ---------------- */
  const pick = (arr, f, cmp) => { const a = arr.filter(f); return cmp ? a.sort(cmp)[0] : a[0]; };
  function autoBuild(level) {
    const T = [{ g: 100, c: 50, ram: 8, w: 450 }, { g: 230, c: 100, ram: 16, w: 650 }, { g: 520, c: 180, ram: 32, w: 850 }][level];
    const near = (v, t) => Math.abs(v - t);
    const o = {};
    o.cpu = pick(HW.cpus, c => c.year >= 2019 && (level === 0 || c.stock !== 1 || level > 0), (a, b) => near(a.perf, T.c) - near(b.perf, T.c));
    o.board = pick(HW.boards, b => b.socket === o.cpu.socket && b.ff === (level === 0 ? 'mATX' : 'ATX') && (b.brand === ['Biostar', 'MSI', 'ASUS'][level]), (a, b) => b.year - a.year) || pick(HW.boards, b => b.socket === o.cpu.socket && b.ff !== 'ITX');
    o.cs = pick(HW.cases, c => HW.check({ board: o.board, cs: c }).err.length === 0 && c.maxGpu >= 330 && c.maxCooler >= 160 && c.rads.includes(240), (a, b) => (a.brand === (['Gamdias', 'Cooler Master', 'NZXT'][level]) ? 0 : 1) - (b.brand === (['Gamdias', 'Cooler Master', 'NZXT'][level]) ? 0 : 1));
    o.ram = pick(HW.rams, r => r.type === o.board.ram && r.gb === T.ram && r.mods <= Math.min(2, o.board.slots) && r.mods === (T.ram >= 16 ? 2 : 1) && r.brand === ['Kingston', 'Crucial', 'Corsair'][level], (a, b) => b.mhz - a.mhz);
    const gp = pick(HW.gpus, g => g.id && HW.check({ cs: o.cs, gpu: g }).err.length === 0, (a, b) => near(a.perf, T.g) - near(b.perf, T.g)); o.gpu = gp;
    o.cooler = level === 2 ? pick(HW.coolers, k => k.type === 'aio' && HW.check({ cs: o.cs, cpu: o.cpu, cooler: k }).err.length === 0 && k.tdp >= o.cpu.tdp, (a, b) => a.rad - b.rad) : pick(HW.coolers, k => k.type === 'air' && k.height >= 120 && HW.check({ cs: o.cs, cpu: o.cpu, cooler: k }).err.length === 0 && k.tdp >= o.cpu.tdp, (a, b) => a.tdp - b.tdp);
    if (!o.cooler) o.cooler = pick(HW.coolers, k => HW.check({ cs: o.cs, cpu: o.cpu, cooler: k }).err.length === 0 && k.tdp >= o.cpu.tdp, (a, b) => a.tdp - b.tdp);
    o.storage = pick(HW.storages, s => s.type === 'NVMe SSD' && s.gb === [500, 1000, 2000][level], (a, b) => b.score - a.score);
    const need = Math.round(((o.gpu.tdp || 0) + o.cpu.tdp + 120) * 1.15 / 50) * 50;
    o.psu = pick(HW.psus, p => p.watt >= Math.max(need, T.w), (a, b) => a.watt - b.watt);
    return o;
  }
  async function quick(level) {
    let o; try { o = autoBuild(level); } catch (e) { console.warn(e); return; }
    for (const k of Object.keys(sel)) { delete sel[k]; }
    await t3; if (builder) builder.reset();
    const order = ['cs', 'board', 'cpu', 'cooler', 'ram', 'gpu', 'storage', 'psu'];
    for (let i = 0; i < order.length; i++) {
      const k = order[i]; if (!o[k]) continue;
      sel[k] = o[k]; if (builder) builder.place(k, o[k], { quiet: true }); sfx(k === 'cs' ? 'case' : k); refresh();
      await new Promise(r => setTimeout(r, 420));
    }
  }

  /* ---------------- olaylar ---------------- */
  $('#hwTabs').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; cat = b.dataset.k; limit = 60; brand = ''; q = ''; $('#hwQ').value = ''; drawTabs(); drawList(); });
  $('#hwList').addEventListener('click', e => {
    if (e.target.closest('#hwMore')) { limit += 80; drawList(); return; }
    const b = e.target.closest('[data-id]'); if (!b) return; const C = CATS.find(c => c.k === cat), it = C.list.find(x => x.id === b.dataset.id); if (it) choose(cat, it);
  });
  $('#hwQ').addEventListener('input', e => { q = e.target.value; limit = 60; drawList(); });
  $('#hwBrand').addEventListener('change', e => { brand = e.target.value; limit = 60; drawList(); });
  $('#hwSum').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) remove(b.dataset.rm); });
  $$('[data-quick]').forEach(b => b.addEventListener('click', () => quick(+b.dataset.quick)));
  $('#hwClear').addEventListener('click', async () => { for (const k of Object.keys(sel)) delete sel[k]; await t3; if (builder) builder.reset(); sfx('remove'); refresh(); });
  $('#hwSound').addEventListener('click', e => { soundOn = !soundOn; e.currentTarget.setAttribute('aria-pressed', soundOn ? 'true' : 'false'); e.currentTarget.textContent = soundOn ? 'Ses: Açık' : 'Ses: Kapalı'; if (soundOn) sfx('psu'); });
  $('#hwSpin').addEventListener('click', e => { if (!builder) return; builder.auto = !builder.auto; e.currentTarget.setAttribute('aria-pressed', builder.auto ? 'true' : 'false'); });
  $('#hwReset').addEventListener('click', () => { if (!builder) return; builder._camSet = false; builder.frame(sel.cs || null); builder.auto = false; });
  refresh();
})();
