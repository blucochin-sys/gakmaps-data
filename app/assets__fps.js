/* GakMaps kare hızı yönetimi (v31)
   Cihaza göre hedef kare hızı: yeni telefonlar 120, 2020 sınıfı 90, 2018 sınıfı 60, daha eskiler 30.
   Ekranın yenileme hızını aşamaz (tarayıcı kare hızını ekranla sınırlar). Çalışırken ölçer: hedefi tutamıyorsa bir kademe düşer, rahatsa geri çıkar.
   ?fps=60 gibi bir parametre hedefi elle sabitler (deneme için). */
(function () {
  'use strict';
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const mobile = ios || /Android|Mobile/i.test(ua);
  const STEPS = [30, 45, 60, 90, 120];
  const S = { target: 60, ceiling: 60, hz: 60, gpu: '', why: '', forced: 0, gate: null };

  function gpuName() {
    try {
      const c = document.createElement('canvas'), g = c.getContext('webgl') || c.getContext('experimental-webgl');
      const e = g && g.getExtension('WEBGL_debug_renderer_info');
      return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : '';
    } catch (_) { return ''; }
  }
  function snapHz(v) { const c = [30, 48, 60, 75, 90, 120, 144, 165, 240]; let b = 60, d = 1e9; for (const x of c) { const k = Math.abs(x - v); if (k < d) { d = k; b = x; } } return b; }
  function pickStep(v) { let b = STEPS[0]; for (const s of STEPS) if (s <= v + 0.5) b = s; return b; }

  function ceilingFor(hz) {
    const mem = navigator.deviceMemory || 0, cores = navigator.hardwareConcurrency || 4, gpu = S.gpu;
    let c, why;
    if (!mobile) { c = 120; why = 'masaüstü'; }
    else if (ios) { c = hz >= 100 ? 120 : 60; why = 'iOS'; }
    else {
      const adr = +((/Adreno[^0-9]*(\d{3})/i.exec(gpu) || [])[1]) || 0;
      const mali = +((/Mali-G(\d{2,3})/i.exec(gpu) || [])[1]) || 0;
      if (adr >= 730 || mali >= 710 || (mem >= 8 && cores >= 8)) { c = 120; why = '2023 sınıfı'; }
      else if (adr >= 650 || (mali >= 77 && mali < 100) || (mem >= 6 && cores >= 8)) { c = 90; why = '2020 sınıfı'; }
      else if (adr >= 630 || (mali >= 72 && mali < 100) || mem >= 4 || cores >= 8) { c = 60; why = '2018 sınıfı'; }
      else { c = 30; why = 'eski cihaz'; }
    }
    S.why = why;
    return Math.min(c, pickStep(hz));
  }

  const m = /[?&]fps=(\d+)/.exec(location.search);
  if (m) { S.forced = Math.max(15, Math.min(240, +m[1])); S.target = S.ceiling = S.forced; }

  /* ekranın yenileme hızını ölç */
  (function measure() {
    let n = 0, last = 0; const d = [];
    function f(t) {
      if (last) { const dt = t - last; if (dt > 2 && dt < 100) d.push(dt); }
      last = t;
      if (++n < 40) { requestAnimationFrame(f); return; }
      d.sort((a, b) => a - b);
      const med = d.length ? d[d.length >> 1] : 16.7;
      S.hz = snapHz(1000 / med);
      if (!S.forced) { S.gpu = gpuName(); S.ceiling = ceilingFor(S.hz); S.target = S.ceiling; }
    }
    requestAnimationFrame(f);
  })();

  /* kapı: sürekli animasyon döngüsü her karede çağırır; false dönerse bu kare atlanır */
  let last = 0, cnt = 0, wStart = 0, low = 0, high = 0;
  S.gate = function (now) {
    const iv = 1000 / S.target;
    if (now - last < iv - 2.5) return false;
    last = now;
    if (!wStart) wStart = now;
    cnt++;
    const el = now - wStart;
    if (el >= 2000) {
      const fps = cnt * 1000 / el;
      cnt = 0; wStart = now;
      if (!S.forced && el < 4000) {
        if (fps < S.target * 0.82 && S.target > STEPS[0]) {
          const i = STEPS.indexOf(S.target); S.target = STEPS[Math.max(0, i - 1)]; low = 0; high = 0;
        } else if (fps > S.target * 0.95 && S.target < S.ceiling) {
          if (++high >= 5) { const i = STEPS.indexOf(S.target); S.target = Math.min(S.ceiling, STEPS[Math.min(STEPS.length - 1, i + 1)]); high = 0; }
        } else high = 0;
      }
    }
    return true;
  };
  window.GKFPS = S;
})();
