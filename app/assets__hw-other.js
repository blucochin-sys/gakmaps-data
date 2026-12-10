/* GakMaps Donanım: Diğerleri sayfası (laptop seçici, cihaz belirt ve bu cihazı denetle) (v19). Bağımlılık: assets/hw-data.js */
(function () {
  'use strict';
  const HW = window.HW, $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* Laptop sınıfları: dizüstü işlemci ve ekran kartları masaüstü listesinde bulunmadığı için sınıf bazlı seçilir (yaklaşık değerler) */
  const CPU = [['Giriş: Celeron, Pentium, Athlon, eski Atom', 28], ['Core i3 / Ryzen 3 (mobil)', 55], ['Core i5 / Ryzen 5 (mobil)', 85], ['Core i7 / Ryzen 7 (mobil)', 115], ['Core i9 / Ryzen 9 (mobil)', 150], ['Apple M1, M2, M3 serisi', 125]];
  const GPU = [['Eski entegre (UHD 620, Vega 3, HD 4000)', 14], ['Yeni entegre (Iris Xe, Radeon 680M, Radeon 780M)', 62], ['GeForce MX250, MX350, MX450', 70], ['GTX 1050 / GTX 1650 mobil', 100], ['GTX 1660 Ti / RTX 3050 mobil', 150], ['RTX 3060 / RTX 4050 mobil', 230], ['RTX 3070 / RTX 4060 mobil', 320], ['RTX 4070 mobil ve üstü', 460], ['Apple M serisi entegre GPU', 120]];
  const RAM = [4, 8, 16, 32, 64], ST = [['HDD', 28], ['SATA SSD', 75], ['NVMe SSD', 96]];
  const fill = (id, arr, f, dflt) => { const el = $(id); if (!el) return; el.innerHTML = arr.map((x, i) => `<option value="${i}"${i === dflt ? ' selected' : ''}>${esc(f(x))}</option>`).join(''); };
  fill('#lpCpu', CPU, x => x[0], 2); fill('#lpGpu', GPU, x => x[0], 1); fill('#lpRam', RAM, x => x + ' GB', 1); fill('#lpSt', ST, x => x[0], 1);
  function laptop() {
    if (!$('#lpCpu')) return;
    const sel = { cpu: { perf: CPU[+$('#lpCpu').value][1] }, gpu: { perf: GPU[+$('#lpGpu').value][1] }, ram: { gb: RAM[+$('#lpRam').value], type: 'DDR4', mods: 2 }, storage: { score: ST[+$('#lpSt').value][1] } };
    const s = HW.score(sel), p = Math.round(s.total), b = HW.band(p), box = $('#lpScore');
    box.className = 'hw-score ' + b.k;
    box.innerHTML = `<h3><span style="color:${b.c}">%${p}</span> · ${esc(b.n)}</h3><p>${esc(b.t)}</p><div class="hw-bars"><span>Ekran kartı %${Math.round(s.gp)}</span><span>İşlemci %${Math.round(s.cp)}</span><span>Bellek %${Math.round(s.rp)}</span><span>Depolama %${Math.round(s.sp)}</span></div>`;
    $('#hwPtr').style.left = p + '%';
  }
  ['#lpCpu', '#lpGpu', '#lpRam', '#lpSt'].forEach(id => { const el = $(id); if (el) el.addEventListener('change', laptop); });
  laptop();

  /* v21: hazır oyun bilgisayarı / dizüstü / konsol seçici (HW.prebuilts) */
  (function () {
    const B = $('#pbBrand'), Mo = $('#pbModel'), box = $('#pbScore'); if (!B || !Mo || !HW.prebuilts) return;
    const brands = [...new Set(HW.prebuilts.map(x => x.brand))].sort((a, b) => a.localeCompare(b, 'tr'));
    B.innerHTML = brands.map(b => `<option>${esc(b)}</option>`).join('');
    function models() { const arr = HW.prebuilts.filter(x => x.brand === B.value); Mo.innerHTML = arr.map((x, i) => `<option value="${HW.prebuilts.indexOf(x)}">${esc(x.model)} · ${esc(x.type)}</option>`).join(''); calc(); }
    function calc() {
      const x = HW.prebuilts[+Mo.value]; if (!x) return;
      const s = HW.score({ cpu: { perf: x.cpu }, gpu: { perf: x.gpu }, ram: { gb: x.ram, type: 'DDR4', mods: 2 }, storage: { score: x.st } });
      const p = Math.round(s.total), b = HW.band(p);
      box.className = 'hw-score ' + b.k;
      box.innerHTML = `<h3>${esc(x.brand + ' ' + x.model)}: <span style="color:${b.c}">%${p}</span> · ${esc(b.n)}</h3><p>${esc(b.t)}</p><div class="hw-bars"><span>Ekran kartı %${Math.round(s.gp)}</span><span>İşlemci %${Math.round(s.cp)}</span><span>Bellek %${Math.round(s.rp)}</span><span>Depolama %${Math.round(s.sp)}</span></div>`;
      $('#pbPtr').style.left = p + '%';
    }
    B.addEventListener('change', models); Mo.addEventListener('change', calc); models();
  })();

  function show(name, ram, year, gl, extra) {
    const v = $('#otVerdict'), r = HW.phoneVerdict(ram, year);
    if (!gl) { v.className = 'hw-verdict no'; v.innerHTML = `<h3>${esc(name)}: Harita açılmaz</h3><p>Tarayıcı WebGL 2 desteklemiyor. GakMaps haritası WebGL 2 ister; tarayıcıyı güncelle, donanım hızlandırmasını aç ya da başka bir tarayıcı dene.</p>${extra || ''}`; return; }
    v.className = 'hw-verdict ' + (r.ok ? 'ok' : 'no');
    v.innerHTML = `<h3>${esc(name)}: ${r.ok ? 'Akıcı Mod' : 'Lite Mod'}</h3><p>${esc(r.t)}</p><p style="margin-top:6px">${ram} GB RAM · işlemci ${year} çıkışlı</p>${extra || ''}`;
  }
  $('#otGo').addEventListener('click', () => {
    const ram = parseFloat($('#otRam').value), year = parseInt($('#otYear').value, 10), name = ($('#otName').value || 'Cihaz').trim() || 'Cihaz';
    if (!(ram > 0) || !(year >= 2000)) { const v = $('#otVerdict'); v.className = 'hw-verdict'; v.innerHTML = '<h3>Eksik bilgi</h3><p>RAM (GB) ve işlemci çıkış yılını gir.</p>'; return; }
    show(name, ram, year, $('#otGl').checked);
  });
  $('#otMe').addEventListener('click', () => {
    const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency, c = document.createElement('canvas');
    let gl = null, rend = '';
    try { gl = c.getContext('webgl2'); if (gl) { const ex = gl.getExtension('WEBGL_debug_renderer_info'); rend = ex ? gl.getParameter(ex.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } } catch (_) {}
    const info = `<p style="margin-top:8px;font-size:12.5px">Tarayıcının bildirdikleri: WebGL 2 ${gl ? 'var' : 'yok'}${rend ? ' · ekran kartı: ' + esc(rend) : ''}${cores ? ' · ' + cores + ' mantıksal çekirdek' : ''}${mem ? ' · bellek bilgisi en çok 8 GB olarak bildirilir: ' + mem + ' GB' : ' · bu tarayıcı bellek bilgisini vermez'}.</p>`;
    $('#otGl').checked = !!gl; if (mem) $('#otRam').value = mem;
    const year = parseInt($('#otYear').value, 10), v = $('#otVerdict');
    if (!gl) { show('Bu cihaz', mem || 0, year || 2020, false, info); return; }
    if (!(year >= 2000)) { v.className = 'hw-verdict'; v.innerHTML = '<h3>İşlemci yılını gir</h3><p>Tarayıcılar işlemcinin çıkış yılını bildirmez. Yılı yukarıya yazıp yeniden denetle.</p>' + info; if (!mem) $('#otRam').focus(); return; }
    if (!mem) { v.className = 'hw-verdict'; v.innerHTML = '<h3>RAM bilgisini gir</h3><p>Bu tarayıcı bellek miktarını vermiyor. RAM değerini yukarıya yazıp denetle.</p>' + info; return; }
    show('Bu cihaz', mem, year, true, info);
  });
})();
