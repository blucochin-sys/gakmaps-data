/* GakMaps kare hızı yönetimi (v32)
   Hedef her cihazda ekranın kendi yenileme hızıdır (en çok 165). Ekran hızı sürekli izlenir: telefon açılışta 60'ta olup sonra 90/120'ye çıkarsa hedef de çıkar.
   Cihaz yetişemezse önce akan çizgilerin çözünürlüğü iner (S.kal), ancak ondan sonra kare hızı ekranın tam bölenlerine düşer (120, 60, 40, 30). Rahatlayınca geri çıkar.
   ?fps=60 gibi bir parametre hedefi elle sabitler (deneme için). */
(function () {
  'use strict';
  const S = { target: 60, ceiling: 60, hz: 60, kal: 1, gpu: '', why: '', forced: 0, gate: null };
  function snapHz(v) { const c = [30, 48, 60, 75, 90, 120, 144, 165, 240]; let b = 60, d = 1e9; for (const x of c) { const k = Math.abs(x - v); if (k < d) { d = k; b = x; } } return b; }
  /* 240 Hz ve üstünde ekranın tam böleni */
  function tavan(hz) { let n = 1; while (hz / n > 166) n++; return hz / n; }
  const bolen = () => Math.max(1, Math.round(S.hz / S.target));
  const m = /[?&]fps=(\d+)/.exec(location.search);
  if (m) { S.forced = Math.max(15, Math.min(240, +m[1])); S.target = S.ceiling = S.forced; }
  function hizAl(hz, ilk) { if (S.forced || (!ilk && hz <= S.hz)) return; S.hz = hz; S.ceiling = tavan(hz); S.target = S.ceiling; S.why = 'ekran ' + hz + ' Hz'; }

  /* ekranın yenileme hızı: kare aralıklarının kısa ucu (takılan kareler ölçümü bozmaz) */
  let D = [], son = 0, ol = 0, dus = 0;
  function aralik(t) {
    const d = t - son; son = t; if (d > 3 && d < 60) D.push(d);
    if (D.length < 60) return; D.sort((a, b) => a - b); const q = D[18], sabit = D[52] - D[8] < 3; D = []; const h = snapHz(1000 / q);
    /* aralıklar hep eşitse bu takılma değil, telefonun ekranı yavaşlatmasıdır (pil tasarrufu): hedef iner, kalite inmez */
    if (ol && sabit && h < S.hz * .8) { if (++dus > 1) { dus = 0; hizAl(h, 1); } return; } dus = 0; hizAl(h, !ol); ol = 1;
  }
  (function ilkOlcum() { let n = 0; function f(t) { aralik(t); if (++n < 64) requestAnimationFrame(f); } requestAnimationFrame(f); })();

  /* kapı: sürekli animasyon döngüsü her karede çağırır; false dönerse bu kare atlanır */
  let last = 0, cnt = 0, wStart = 0, bas = 0, low = 0, high = 0, kd = 0;
  const hareket = () => { try { return !!(map && map.__mv); } catch (_) { return false; } };
  S.gate = function (now) {
    if (!bas) bas = now; aralik(now);
    const iv = 1000 / S.target;
    if (now - last < iv - Math.min(2.5, iv * .3)) return false;
    last = now;
    if (!wStart || hareket()) { wStart = now; cnt = 0; return true; }
    cnt++;
    const el = now - wStart;
    if (el >= 1500) {
      const fps = cnt * 1000 / el; cnt = 0; wStart = now; S.fps = Math.round(fps); if (fps < 12) { low = 0; return true; }   /* pencere örtülü: tarayıcı kareyi kısmış */
      if (!S.forced && el < 3000 && now - bas > 5000) {
        if (fps < S.target * .84) {
          high = 0; if (++low < 2) return true; low = 0;
          if (S.kal > .62) { S.kal = S.kal > .9 ? .75 : .6; } else if (S.target > 31) { S.target = S.hz / (bolen() + 1); kd = now; }
        } else { low = 0; if (fps > S.target * .95 && ++high >= 4) { high = 0;
          if (S.target < S.ceiling - 1) { if (now - kd > 15000) { S.target = Math.min(S.ceiling, S.hz / Math.max(1, bolen() - 1)); kd = now; } } } }
      }
    }
    return true;
  };
  window.GKFPS = S;
})();
