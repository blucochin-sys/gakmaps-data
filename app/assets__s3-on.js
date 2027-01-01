/* GakMaps: 3B sahnenin dosyaları ve bulunulan yerin harita karoları sayfa açılırken birlikte istenir; sahne kurulurken hiçbiri sırayla beklenmez. */
(function () {
  var k = document.currentScript && document.currentScript.src || location.origin + '/assets/s3-on.js', K = k.replace(/[^/]*$/, ''), h = document.head, ek = function (rel, href, o) { var l = document.createElement('link'); l.rel = rel; l.href = href; for (var a in o || {}) l.setAttribute(a, o[a]); h.appendChild(l); };
  try { var c = document.createElement('canvas'); if (!window.WebGL2RenderingContext) return; void c; } catch (e) { return; }
  "fc-bg fc-bg-lib fc-bg-places s3 s3-anit s3-avm s3-bl s3-deniz s3-draco s3-geo s3-gltf s3-gpu s3-harita s3-hava s3-izmir s3-karo s3-konak s3-kopru s3-kule s3-lm s3-mat s3-model s3-ozel s3-parts s3-pier s3-sky s3-sokak s3-tepe s3-three s3-tunel s3-ui s3-ulasim s3-ulke s3-uzak s3-world s3-yemek s3-yol s3-zerre".split(' ').forEach(function (f) { ek('modulepreload', K + f + '.js'); });
  ek('modulepreload', 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js', { crossorigin: 'anonymous' });
  ['s3-trees.bin', 'model/liste.json', 'model/sokak-lambasi.glb'].forEach(function (f) { ek('preload', K + f, { as: 'fetch', crossorigin: 'anonymous' }); });
  ['grass', 'dirt', 'leaf-oak', 'leaf-ash', 'leaf-pine', 'bark1', 'bark2'].forEach(function (f) { ek('preload', K + 's3-' + f + '.webp', { as: 'image' }); });
  /* karolar: sahnenin isteyeceği adreslerin aynısı */
  var q = new URLSearchParams(location.search), la = parseFloat(q.get('lat')), lo = parseFloat(q.get('lon')); if (!isFinite(la) || !isFinite(lo)) { try { var s = JSON.parse(localStorage.getItem('gakmaps:fc-last') || 'null'); la = s && s.lat; lo = s && s.lon; } catch (e) { /* yok */ } }
  if (!isFinite(la) || !isFinite(lo) || la == null || lo == null) return; var m = Math.PI / 180, sn = Math.sin(la * m), X = (lo + 180) / 360, Y = .5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI), EQ = 40075016.686 * Math.cos(la * m);
  var al = function (z, r, f) { var n = Math.pow(2, z), d = r / EQ * n, x = X * n, y = Y * n; for (var a = Math.floor(x - d); a <= Math.floor(x + d); a++) for (var b = Math.floor(y - d); b <= Math.floor(y + d); b++) f(z, a, b); }, al2 = function (u) { fetch(u).then(function (r) { return r.arrayBuffer(); }).catch(function () {}); }, res = function (u) { var i = new Image(); i.crossOrigin = 'anonymous'; i.src = u; };
  var D = ['https://s3.amazonaws.com/elevation-tiles-prod', 'https://elevation-tiles-prod.s3.amazonaws.com', 'https://s3.us-east-1.amazonaws.com/elevation-tiles-prod'], S = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/', dem = function (z, a, b) { res(D[(a + b) % 3] + '/terrarium/' + z + '/' + a + '/' + b + '.png'); }, sat = function (z, a, b) { res(S + z + '/' + b + '/' + a + '.jpg'); };
  al(13, 3100 + EQ / 8192, dem); al(14, 2900, sat); var tel = matchMedia('(pointer:coarse)').matches;
  var ag = 0; try { ag = +localStorage.getItem('gakmaps:karo') > Date.now() - 1728e5; } catch (e) { /* yok */ }
  /* sokak verisi: yalnız hızlı sunucu önden istenir; OpenFreeMap'e önden yük bindirilmez */
  if (ag) al(14, 1900, function (z, a, b) { al2('https://tiles.versatiles.org/tiles/osm/' + z + '/' + a + '/' + b); });
  setTimeout(function () { al(11, 11000, dem); al(9, 64000, dem); al(tel ? 12 : 13, 11000, sat); al(10, 64000, sat); }, 120);
})();
