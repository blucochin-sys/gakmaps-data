/* GakMaps Hava Olayları statik sayfaları: canlı sahneler, arama, görsel bulma (ilerleyen geliştirme) */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fold = function (s) { return String(s).toLocaleLowerCase('tr').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/i̇/g, 'i'); };
  var reduce = false; try { reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { }
  var SEC = 4, FADE = .45;
  var H = null, minis = [], io = null, raf = 0, last = 0;
  var perf = { q: 1, ema: 0, n: 0 };
  function perfTick(raw) { if (perf.q <= .4 || !(raw > 0) || raw > .25) return; perf.n++; perf.ema = perf.ema ? perf.ema * .92 + raw * .08 : raw; if (perf.n > 80 && perf.ema > .037) { perf.q = Math.max(.4, Math.round((perf.q - .2) * 10) / 10); perf.n = 0; perf.ema = 0; } }
  var ES = (typeof EvScenes !== 'undefined') ? EvScenes : null;

  /* ---------- hero ---------- */
  /* 3B video arka planlar; video yuklenemez ya da oynatilamazsa canvas sahnesi kalir */
  var VBASE = (document.currentScript && document.currentScript.src || '').replace(/[^\/]*(\?.*)?$/, '') || '../assets/';
  var VK = { rain: 1, thunder: 1, hurricane: 1, rainbow: 1, fog: 1, snow: 1, blizzard: 1, sleet: 1, slush: 1, freezing: 1, hail: 1, heat: 1, dust: 1, tornado: 1 };
  function videoMake(cv) {
    var v = document.createElement('video');
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity ' + FADE + 's linear;pointer-events:none';
    cv.parentNode.insertBefore(v, cv.nextSibling);
    return v;
  }
  function videoShow() {
    if (!H || !H.v) return;
    var k = H.list[H.i], old = H.v[H.cur], v;
    if (!VK[k]) { H.seq = (H.seq || 0) + 1; H.ready = false; H.failed = true; H.v.forEach(function (x) { x.style.opacity = '0'; try { x.pause(); } catch (e) { } }); return; }
    H.cur ^= 1; v = H.v[H.cur]; H.ready = false;
    var mine = H.seq = (H.seq || 0) + 1;
    v.style.zIndex = '0'; old.style.zIndex = '0';
    v.parentNode.insertBefore(v, old.nextSibling);
    v.style.opacity = '0';
    v.onloadeddata = function () {
      if (mine !== H.seq) return;
      H.ready = true; H.t = 0; v.style.opacity = '1';
      setTimeout(function () { if (mine === H.seq) { old.style.opacity = '0'; old.pause(); } }, FADE * 1000);
      if (!reduce) { var p = v.play(); if (p && p.catch) p.catch(function () { videoFail(mine); }); }
    };
    v.onerror = function () { videoFail(mine); };
    v.poster = VBASE + 'ev-' + k + '.jpg';
    v.src = VBASE + 'ev-' + k + '.mp4'; v.load();
  }
  function videoFail(mine) {
    if (!H || mine !== H.seq) return;
    H.ready = false; H.failed = true;
    H.v.forEach(function (v) { v.style.opacity = '0'; v.pause(); });
  }
  function heroInit() {
    var cv = $('#evHero'); if (!cv || !ES) return;
    var list = (cv.getAttribute('data-scenes') || 'rain').split(',').filter(function (k) { return ES.make[k]; });
    if (!list.length) return;
    H = { cv: cv, ctx: cv.getContext('2d'), list: list, i: 0, t: 0, sc: ES.make[list[0]](), snap: false, fade: 0, w: 0, h: 0, off: document.createElement('canvas') };
    var dots = $('#evDots');
    if (dots && list.length > 1) dots.innerHTML = list.map(function (k, i) { return '<button type="button" data-evscene="' + i + '" aria-label="' + esc(ES.names[k]) + '"><i></i></button>'; }).join('');
    heroLabel();
    if (cv.parentNode && document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"')) { H.v = [videoMake(cv), videoMake(cv)]; H.cur = 0; videoShow(); }
  }
  function heroSnap() { if (!H || !H.w) return; H.off.width = H.w; H.off.height = H.h; H.off.getContext('2d').drawImage(H.cv, 0, 0); H.snap = true; }
  function heroGo(i) {
    if (!H) return; var n = H.list.length; heroSnap();
    H.i = ((i % n) + n) % n; H.sc = ES.make[H.list[H.i]](); H.t = 0; H.fade = FADE; heroLabel();
    H.failed = false; videoShow();
  }
  function heroLabel() {
    var n = H.list.length, c = $('#evChip');
    if (c) c.innerHTML = (n > 1 ? '<b>' + (H.i + 1) + ' / ' + n + '</b> ' : '<b>Canlı</b> ') + esc(ES.names[H.list[H.i]]);
    $$('#evDots button').forEach(function (b, i) { var f = b.firstElementChild; if (f) f.style.width = i < H.i ? '100%' : '0'; });
  }
  function heroFrame(dt) {
    if (!H) return; var cv = H.cv, n = H.list.length;
    var cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return;
    var ar = cw / ch, h = Math.round(1080 * perf.q), w = Math.round(h * ar); if (w > 2560) { w = 2560; h = Math.round(w / ar); }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; H.snap = false; H.sc = ES.make[H.list[H.i]](); }
    H.w = w; H.h = h; H.t += dt;
    if (n > 1 && !reduce && H.t >= SEC) heroGo(H.i + 1);
    if (!H.ready || H.failed) H.sc.draw(H.ctx, w, h, dt, H.t);
    if (H.fade > 0 && H.snap) { H.fade -= dt; H.ctx.save(); H.ctx.globalAlpha = Math.max(0, H.fade / FADE); H.ctx.drawImage(H.off, 0, 0, w, h); H.ctx.restore(); }
    if (n > 1) { var f = $$('#evDots button')[H.i]; if (f && f.firstElementChild) f.firstElementChild.style.width = Math.min(100, H.t / SEC * 100) + '%'; }
  }

  /* ---------- kartlardaki küçük sahneler ---------- */
  function minisInit() {
    if (!ES) return;
    var cvs = $$('canvas[data-scene]'); if (!cvs.length) return;
    var canMp4 = !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"');
    var vids = [];
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (en) {
          minis.forEach(function (m) { if (m.cv === en.target) m.vis = en.isIntersecting; });
          vids.forEach(function (o) {
            if (o.box !== en.target) return;
            var v = o.v;
            if (en.isIntersecting) {
              if (!v.getAttribute('src')) { v.src = VBASE + 'ev-' + o.k + '.mp4'; v.load(); }
              if (!reduce) { var p = v.play(); if (p && p.catch) p.catch(function () { }); }
            } else { try { v.pause(); } catch (e) { } }
          });
        });
      }, { rootMargin: '80px' });
    }
    cvs.forEach(function (cv) {
      var key = cv.getAttribute('data-scene'), mk = ES.make[key]; if (!mk) return;
      var addCanvas = function () {
        var m = { cv: cv, ctx: cv.getContext('2d'), mk: mk, sc: null, w: 16, h: 9, t: 0, vis: !io, acc: 1 }; cv.width = 16; cv.height = 9;
        cv.style.display = ''; minis.push(m); if (io) io.observe(cv);
      };
      /* 3B video kart görseli: aynı olayın videosu; yüklenemezse canvas sahnesi kalır */
      if (canMp4 && VK[key] && io && cv.parentNode) {
        var box = cv.parentNode, v = document.createElement('video');
        v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
        v.poster = VBASE + 'ev-' + key + '.jpg';
        v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block';
        cv.style.display = 'none'; box.insertBefore(v, cv.nextSibling);
        v.onerror = function () { if (v.getAttribute('src')) { try { box.removeChild(v); } catch (e) { } vids = vids.filter(function (o) { return o.v !== v; }); addCanvas(); } };
        vids.push({ v: v, k: key, box: box }); io.observe(box);
        return;
      }
      addCanvas();
    });
  }

  /* ---------- tek rAF döngüsü ---------- */
  function loop(ts) {
    raf = 0;
    var raw = last ? (ts - last) / 1000 : 0, dt = last ? Math.min(.05, raw) : .016; last = ts; perfTick(raw);
    try {
      heroFrame(dt);
      minis.forEach(function (m) {
        var want = m.vis ? Math.round(1920 * perf.q) : 16;
        if (m.cv.width !== want) { m.cv.width = want; m.cv.height = Math.round(want * 9 / 16); m.w = m.cv.width; m.h = m.cv.height; m.sc = m.vis ? m.mk() : null; m.acc = 1; }
        if (!m.vis || !m.sc) return;
        m.acc += dt; if (m.acc < 1 / 30) return; var d = Math.min(.1, m.acc); m.acc = 0; m.t += d; m.sc.draw(m.ctx, m.w, m.h, d, m.t);
      });
    } catch (e) { console.error('ev-page loop', e); return; }
    raf = requestAnimationFrame(loop);
  }

  /* ---------- toast ---------- */
  function toast(m) { var t = $('#evToast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('on'); }, 2600); }

  /* ---------- Nadir: arama ---------- */
  function filterRare(q) {
    q = fold(q.trim()); var total = 0;
    $$('.evc.rare').forEach(function (c) { var ok = !q || (c.getAttribute('data-hay') || '').indexOf(q) >= 0; c.hidden = !ok; });
    $$('.ev-sec[data-cat]').forEach(function (s) { var v = $$('.evc.rare:not([hidden])', s).length; s.hidden = !v; total += v; });
    var e = $('#evEmpty'); if (e) e.hidden = total > 0;
  }
  /* ---------- Resmi Kurumlar: arama ---------- */
  function filterInst(q) {
    q = fold(q.trim()); var total = 0;
    $$('[data-hay]').forEach(function (el) { var ok = !q || el.getAttribute('data-hay').indexOf(q) >= 0; el.hidden = !ok; });
    $$('.ev-reg').forEach(function (r) { var v = $$('li:not([hidden])', r).length; r.hidden = !!q && !v; if (!r.hidden) total += q ? v : 1; });
    var od = $('#diger-ulkeler'); if (od) { var ov = $$('.ev-ag:not([hidden])', od).length; od.hidden = !!q && !ov; total += q ? ov : 1; }
    var e = $('#evEmpty'); if (e) e.hidden = total > 0;
  }

  /* ---------- Wikimedia Commons görselleri ---------- */
  var imgCache = {};
  function commonsLink(q) { return 'https://commons.wikimedia.org/w/index.php?search=' + encodeURIComponent(q) + '&ns6=1'; }
  function googleLink(q) { return 'https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(q); }
  function showImgs(id, q) {
    var gal = $('#gal-' + id); if (!gal) return; var imgs = imgCache[id] || [];
    gal.innerHTML = '<div class="evc-gal">' + imgs.map(function (i) { return '<a href="' + esc(i.page) + '" target="_blank" rel="noopener noreferrer" title="' + esc(i.title) + '"><img loading="lazy" src="' + esc(i.src) + '" alt="' + esc(i.title) + '"></a>'; }).join('') +
      '<small>Kaynak: Wikimedia Commons (lisans ve telif bilgisi için görsele tıkla). <a href="' + commonsLink(q) + '" target="_blank" rel="noopener noreferrer" style="color:var(--cy)">Daha fazlası</a></small></div>';
  }
  function findImgs(id, q, btn) {
    var gal = $('#gal-' + id); if (!gal) return;
    if (imgCache[id] && imgCache[id].length) { showImgs(id, q); return; }
    btn.setAttribute('aria-disabled', 'true'); var old = btn.textContent; btn.textContent = 'Aranıyor...';
    var url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=8&gsrsearch=' + encodeURIComponent(q + ' filetype:bitmap') + '&prop=imageinfo&iiprop=url|mime&iiurlwidth=1920';
    var ctl = window.AbortController ? new AbortController() : null; var to = setTimeout(function () { if (ctl) ctl.abort(); }, 9000);
    fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) { clearTimeout(to); if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(function (j) {
      var pages = j && j.query && j.query.pages ? Object.keys(j.query.pages).map(function (k) { return j.query.pages[k]; }) : [];
      pages.sort(function (a, b) { return (a.index || 0) - (b.index || 0); });
      var imgs = [];
      pages.forEach(function (p) { var ii = p.imageinfo && p.imageinfo[0]; if (ii && /^image\/(jpeg|png|webp)$/.test(ii.mime || '')) imgs.push({ src: ii.thumburl || ii.url, page: ii.descriptionurl, title: String(p.title || '').replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '') }); });
      imgCache[id] = imgs.slice(0, 4);
      if (!imgCache[id].length) gal.innerHTML = '<div class="evc-gal"><em>Bu olay için görsel bulunamadı.</em><small><a href="' + googleLink(q) + '" target="_blank" rel="noopener noreferrer" style="color:var(--cy)">Google\'da resim ara</a></small></div>';
      else showImgs(id, q);
    }).catch(function () {
      clearTimeout(to);
      gal.innerHTML = '<div class="evc-gal"><em>Görseller şu an yüklenemedi (bağlantı ya da erişim sorunu).</em><small><a href="' + googleLink(q) + '" target="_blank" rel="noopener noreferrer" style="color:var(--cy)">Google\'da resim ara</a></small></div>';
    }).then(function () { btn.removeAttribute('aria-disabled'); btn.textContent = old; });
  }

  /* ---------- olaylar ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return; var b;
    if ((b = t.closest('[data-evscene]'))) { heroGo(+b.getAttribute('data-evscene')); return; }
    if ((b = t.closest('[data-findimg]'))) { e.preventDefault(); if (b.getAttribute('aria-disabled') === 'true') return; findImgs(b.getAttribute('data-findimg'), b.getAttribute('data-q') || '', b); return; }
    if ((b = t.closest('[data-evtoast]'))) { toast(b.getAttribute('data-evtoast')); return; }
  });
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.id === 'evRareQ') filterRare(t.value);
    else if (t && t.id === 'evInstQ') filterInst(t.value);
  });

  function start() {
    heroInit(); minisInit();
    if (!raf && (H || minis.length)) raf = requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !raf && (H || minis.length)) { last = 0; raf = requestAnimationFrame(loop); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
