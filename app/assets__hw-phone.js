/* GakMaps Donanım: telefon sayfası arayüzü (v19). Bağımlılık: assets/hw-data.js ve assets/hw-phone3d.js (three.js). */
(async function () {
  'use strict';
  const SRC = document.currentScript && document.currentScript.src || location.href;
  const HW = window.HW, $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let viewer = null, cur = null, q = '', brand = '', limit = 60;
  const ready = import(new URL('hw-phone3d.js', SRC).href).then(m => { viewer = new m.PhoneViewer($('#hwCanvas')); $('#hwView').classList.add('ok'); apply(); }).catch(err => { $('#hwView').classList.add('fail'); $('#hwFail').hidden = false; console.warn('3D yüklenemedi', err); });
  function apply() { if (viewer) viewer.show(cur || { brand: 'GakMaps', model: 'Model seç', ram: 4, year: 2020 }, cur ? HW.phoneVerdict(cur.ram, cur.year) : null); }
  function verdict() {
    const v = $('#hwVerdict');
    if (!cur) { v.className = 'hw-verdict'; v.innerHTML = '<h3>Model seç</h3><p>Listeden bir model seç ya da RAM ve işlemci yılını elle gir.</p>'; return; }
    const r = HW.phoneVerdict(cur.ram, cur.year);
    v.className = 'hw-verdict ' + (r.ok ? 'ok' : 'no');
    v.innerHTML = `<h3>${esc(cur.brand + ' ' + cur.model)}: ${r.ok ? 'Akıcı Mod' : 'Lite Mod'}</h3><p>${esc(r.t)}</p><p style="margin-top:6px">${cur.ram} GB RAM · işlemci ${cur.year} çıkışlı</p>`;
  }
  function list() {
    const brands = [...new Set(HW.phones.map(p => p.brand))].sort();
    $('#hwBrand').innerHTML = '<option value="">Tüm markalar</option>' + brands.map(b => `<option${b === brand ? ' selected' : ''}>${esc(b)}</option>`).join('');
    const ql = q.trim().toLowerCase(), arr = HW.phones.filter(p => (!brand || p.brand === brand) && (!ql || (p.brand + ' ' + p.model).toLowerCase().includes(ql)));
    $('#hwCount').textContent = arr.length + ' model';
    $('#hwList').innerHTML = arr.slice(0, limit).map((p, i) => { const r = HW.phoneVerdict(p.ram, p.year), on = cur && cur.brand === p.brand && cur.model === p.model;
      return `<button type="button" class="hw-it${on ? ' on' : ''}" data-i="${HW.phones.indexOf(p)}"><span class="b">${esc(p.brand)}</span><span class="n">${esc(p.model)}</span><span class="s">${p.ram} GB RAM · işlemci ${p.year}</span><em class="${r.ok ? 'ok' : ''}" style="${r.ok ? '' : 'color:#fbbf24;border-color:rgba(251,191,36,.45)'}">${r.ok ? 'Akıcı' : 'Lite'}</em></button>`; }).join('')
      + (arr.length > limit ? `<button type="button" class="hw-more" id="hwMore">Daha fazla göster (${arr.length - limit})</button>` : '') + (arr.length ? '' : '<p class="hw-none">Sonuç yok. Aşağıdan RAM ve işlemci yılını elle girebilirsin.</p>');
  }
  function pickPhone(p) { cur = p; $('#hwRam').value = p.ram; $('#hwYear').value = p.year; list(); verdict(); apply(); }
  $('#hwList').addEventListener('click', e => { if (e.target.closest('#hwMore')) { limit += 80; list(); return; } const b = e.target.closest('[data-i]'); if (b) pickPhone(HW.phones[+b.dataset.i]); });
  $('#hwQ').addEventListener('input', e => { q = e.target.value; limit = 60; list(); });
  $('#hwBrand').addEventListener('change', e => { brand = e.target.value; limit = 60; list(); });
  $('#hwManual').addEventListener('click', () => {
    const ram = parseFloat($('#hwRam').value), year = parseInt($('#hwYear').value, 10);
    if (!(ram > 0) || !(year >= 2005)) { $('#hwVerdict').className = 'hw-verdict'; $('#hwVerdict').innerHTML = '<h3>Eksik bilgi</h3><p>RAM (GB) ve işlemci çıkış yılını gir.</p>'; return; }
    cur = { brand: 'Özel', model: ram + ' GB · ' + year, ram, year }; list(); verdict(); apply();
  });
  $('#hwSpin').addEventListener('click', e => { if (!viewer) return; viewer.auto = !viewer.auto; e.currentTarget.setAttribute('aria-pressed', viewer.auto ? 'true' : 'false'); });
  $('#hwFlip').addEventListener('click', () => { if (viewer) viewer.flip(); });
  list(); verdict(); await ready;
})();
