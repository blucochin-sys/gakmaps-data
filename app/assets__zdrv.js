/* GakMaps zoom sürücüsü (v31)
   Leaflet'in CSS zoom animasyonu kapalıdır. Kamera her karede kesirli zoom ile sürülür; harita, rüzgâr dokusu,
   parçacıklar ve çizgi katmanları aynı karede, aynı kameradan çizilir (kayma ve bulanık büyütme yok).
   Tekerlek, çift tık, + / - tuşları ve iki parmakla kıstırma burada işlenir. */
(function () {
  'use strict';
  window.installZoomDriver = function (map) {
    if (!map || map.__zdrv || !window.L) return;
    const L = window.L, cont = map.getContainer();
    const S = { act: false, target: 0, ll: null, pt: null, raf: 0, last: 0, pinch: null };
    const clampZ = z => Math.max(map.getMinZoom(), Math.min(map.getMaxZoom(), z));

    function apply(z, ll, pt) {
      const size = map.getSize();
      const px = map.project(ll, z).subtract(pt).add(size.divideBy(2));
      let c = map.unproject(px, z);
      try { const b = map.options.maxBounds; if (b) c = map._limitCenter(c, z, b) || c; } catch (_) {}
      map._move(c, z, { flyTo: true });
    }
    function begin() {
      if (S.act) return;
      S.act = true;
      try { map._stop(); } catch (_) {}
      map._moveStart(true, false);
    }
    function end() {
      if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
      if (!S.act) return;
      S.act = false; S.pinch = null;
      map._moveEnd(true);
    }
    function tick(now) {
      S.raf = 0;
      if (!S.act || S.pinch) return;
      const dt = S.last ? Math.min(3, (now - S.last) / 16.667) : 1; S.last = now;
      const z0 = map.getZoom();
      let z = z0 + (S.target - z0) * (1 - Math.pow(0.78, dt));
      if (Math.abs(S.target - z) < 0.003) z = S.target;
      apply(z, S.ll, S.pt);
      if (z !== S.target) S.raf = requestAnimationFrame(tick); else { S.last = 0; end(); }
    }
    function zoomTo(z, pt) {
      const size = map.getSize();
      pt = pt || size.divideBy(2);
      if (!S.act) { S.ll = map.containerPointToLatLng(pt); S.pt = pt; }
      else if (!S.pt || Math.abs(pt.x - S.pt.x) > 2 || Math.abs(pt.y - S.pt.y) > 2) { S.ll = map.containerPointToLatLng(pt); S.pt = pt; }
      begin();
      S.target = clampZ(z);
      if (!S.raf) S.raf = requestAnimationFrame(tick);
    }
    function zoomBy(dz, pt) { zoomTo((S.act ? S.target : map.getZoom()) + dz, pt); }
    S.zoomTo = zoomTo; S.zoomBy = zoomBy;

    /* tekerlek */
    cont.addEventListener('wheel', function (e) {
      if (e.ctrlKey && false) return;
      e.preventDefault();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 33; else if (e.deltaMode === 2) dy *= 300;
      dy = Math.max(-240, Math.min(240, dy));
      const rate = e.ctrlKey ? 0.012 : 0.0030;
      const r = cont.getBoundingClientRect();
      zoomBy(-dy * rate, L.point(e.clientX - r.left, e.clientY - r.top));
    }, { passive: false });

    /* iki parmak */
    const tp = e => { const r = cont.getBoundingClientRect(), a = e.touches[0], b = e.touches[1]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), m: L.point((a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top) }; };
    cont.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 2) return;
      const t = tp(e);
      if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
      S.pinch = { d0: Math.max(10, t.d), z0: map.getZoom(), ll: map.containerPointToLatLng(t.m) };
      begin();
    }, { passive: true });
    cont.addEventListener('touchmove', function (e) {
      if (!S.pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const t = tp(e), p = S.pinch;
      apply(clampZ(p.z0 + Math.log2(Math.max(10, t.d) / p.d0)), p.ll, t.m);
    }, { passive: false });
    const tend = function (e) { if (S.pinch && e.touches.length < 2) end(); };
    cont.addEventListener('touchend', tend, { passive: true });
    cont.addEventListener('touchcancel', tend, { passive: true });

    /* Leaflet'in kendi yakınlaştırma çağrılarını sürücüye yönlendir (+/- düğmeleri, çift tık, klavye) */
    const _setZoom = map.setZoom.bind(map), _setZoomAround = map.setZoomAround.bind(map);
    map.setZoom = function (z, o) { if (o && o.animate === false) return _setZoom(z, o); zoomTo(z); return map; };
    map.setZoomAround = function (c, z, o) {
      if (o && o.animate === false) return _setZoomAround(c, z, o);
      const pt = (c && c.lat !== undefined) ? map.latLngToContainerPoint(c) : L.point(c);
      zoomTo(z, pt); return map;
    };
    map.zoomIn = function (d, o) { zoomBy((d || map.options.zoomDelta || 1), null); return map; };
    map.zoomOut = function (d, o) { zoomBy(-(d || map.options.zoomDelta || 1), null); return map; };
    /* başka bir hareket (uçuş, setView) başlarsa sürücüyü bırak */
    map.on('movestart', function (e) { if (!S.act && S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; } });
    map.__zdrv = S;
  };
})();
