/* GakMaps: sokak verisi karoları. İki ücretsiz sunucu yarışır: OpenFreeMap (OpenMapTiles şeması) ve VersaTiles / OpenStreetMap (Shortbread şeması).
   Hangisi önce yanıt verirse o kullanılır; ikincisi aynı alan adlarına çevrilir. Verinin kaynağı ikisinde de OpenStreetMap'tir. */
/* bu iki işlev iş parçacıklarına metin olarak da gönderilir: dışarıdan hiçbir şeye başvurmaz */
export async function karoAl(u, ge) {
  const m = /\/(\d+)\/(\d+)\/(\d+)(?:\.pbf)?(?:\?|$)/.exec(u), k = m[1] + '/' + m[2] + '/' + m[3], A = []; let bit = 0;
  const al = async (a, vt, ms) => { const c = new AbortController(), z = setTimeout(() => c.abort(), ms); A.push(c); try { const r = await fetch(a, { signal: c.signal }); if (r.status === 404 || r.status === 204) return { b: null, vt }; if (!r.ok) throw new Error('karo ' + r.status); return { b: await r.arrayBuffer(), vt, c }; } finally { clearTimeout(z); } };
  return new Promise((ok, no) => { let n = 0, son = 0; const t0 = performance.now(), ac = (a, vt, ms) => { if (bit) return; n++; al(a, vt, ms).then(r => { if (bit) return; bit = 1; r.ms = performance.now() - t0; for (const c of A) if (c !== r.c) c.abort(); ok(r); }, e => { if (!--n && son && !bit) { bit = 1; no(e); } }); };
    ac(u, 0, 25000); setTimeout(() => ac('https://tiles.versatiles.org/tiles/osm/' + k, 1, 20000), ge); setTimeout(() => ac('https://vector.openstreetmap.org/shortbread_v1/' + k + '.mvt', 1, 20000), ge + 2500); setTimeout(() => { son = 1; if (!bit) { if (n < 1) { bit = 1; no(new Error('karo')); } else ac(u + '?y=1', 0, 20000); } }, ge + 6000); });
}
export function sbOmt(d) {
  const o = { transportation: [], landuse: [], landcover: [], water: [], waterway: [], building: [], poi: [], park: [], aeroway: [], place: [], transportation_name: [] }, YU = /unpaved|ground|gravel|dirt|grass|sand|earth|compacted|mud|soil/, yol = f => {
    const p = f.p, k = p.kind; if (!k) return; const q = { brunnel: p.tunnel ? 'tunnel' : p.bridge ? 'bridge' : undefined, oneway: p.oneway ? 1 : p.oneway_reverse ? -1 : 0, ramp: p.link ? 1 : 0, surface: p.surface ? YU.test(p.surface) ? 'unpaved' : 'paved' : undefined }; if (p.bridge) q.layer = 1;
    if (k === 'runway' || k === 'taxiway') { o.aeroway.push({ t: f.t, g: f.g, p: { class: k } }); return; } if (/rail$|^narrow_gauge|^monorail|^funicular|^subway|^tram/.test(k)) { q.class = /^(rail|narrow_gauge)$/.test(k) ? 'rail' : 'transit'; q.subclass = k; } else if (/^(footway|steps|path|cycleway|pedestrian|bridleway|corridor|platform)$/.test(k)) { q.class = 'path'; q.subclass = k; } else if (/^(unclassified|residential|living_street|road)$/.test(k)) q.class = 'minor'; else q.class = k; o.transportation.push({ t: f.t, g: f.g, p: q }); };
  for (const f of d.streets || []) yol(f); for (const f of d.street_polygons || []) yol(f);
  for (const f of d.ocean || []) o.water.push({ t: f.t, g: f.g, p: { class: 'ocean' } });
  for (const f of d.water_polygons || []) { const k = f.p.kind; if (k === 'glacier') o.landcover.push({ t: f.t, g: f.g, p: { class: 'ice', subclass: 'glacier' } }); else o.water.push({ t: f.t, g: f.g, p: { class: k === 'swimming_pool' ? k : k === 'river' || k === 'canal' ? 'river' : 'lake' } }); }
  for (const f of d.water_lines || []) o.waterway.push({ t: f.t, g: f.g, p: { class: f.p.kind, brunnel: f.p.tunnel ? 'tunnel' : undefined } });
  for (const f of d.land || []) { const k = f.p.kind, lc = (c, s) => o.landcover.push({ t: f.t, g: f.g, p: { class: c, subclass: s || k } }), lu = c => o.landuse.push({ t: f.t, g: f.g, p: { class: c || k } });
    if (k === 'forest') lc('wood'); else if (k === 'farmland' || k === 'farmyard' || k === 'allotments' || k === 'greenhouse_horticulture') lc('farmland', 'farmland'); else if (k === 'orchard' || k === 'vineyard' || k === 'plant_nursery') lc('farmland', k === 'vineyard' ? k : 'orchard'); else if (k === 'sand' || k === 'beach') lc('sand'); else if (/rock|scree|shingle/.test(k)) lc('rock'); else if (/swamp|bog|marsh|wet/.test(k)) lc('wetland'); else if (k === 'grave_yard' || k === 'cemetery') lu('cemetery'); else if (/^(residential|commercial|retail|industrial|railway|quarry|garages|playground)$/.test(k)) lu(); else if (/landfill|brownfield|greenfield/.test(k)) lu('industrial'); else { lc('grass'); if (k === 'park' || k === 'nature_reserve') o.park.push({ t: f.t, g: f.g, p: { class: k } }); } }
  for (const f of d.sites || []) o.landuse.push({ t: f.t, g: f.g, p: { class: f.p.kind === 'sports_center' || f.p.kind === 'sports_centre' ? 'stadium' : f.p.kind } });
  for (const f of d.buildings || []) o.building.push({ t: f.t, g: f.g, p: { render_height: f.p.height || 0, render_min_height: f.p.min_height || 0 } });
  for (const f of d.pois || []) if (f.p.amenity === 'place_of_worship') o.poi.push({ t: 1, g: f.t === 3 ? [[f.g[0].reduce((a, q) => [a[0] + q[0] / f.g[0].length, a[1] + q[1] / f.g[0].length], [0, 0])]] : f.g, p: { class: 'place_of_worship', subclass: f.p.religion || '', name: f.p.name || '' } });
  for (const f of d.place_labels || []) o.place.push({ t: f.t, g: f.g, p: { class: /capital|^city/.test(f.p.kind) ? 'city' : f.p.kind, name: f.p.name, rank: 10 } });
  for (const f of d.street_labels || []) o.transportation_name.push({ t: f.t, g: f.g, p: { name: f.p.name, ref: f.p.ref, class: f.p.kind } });
  return o;
}
/* ikinci sunucuya ne kadar sonra sorulacağı: ilki ağırsa neredeyse hemen */
const AD = 'gakmaps:karo'; let ge = 650; try { if (+localStorage.getItem(AD) > Date.now() - 1728e5) ge = 60; } catch (_) { /* önemsiz */ }
export const gecik = () => ge;
export function sonuc(r) { const y = r.vt ? 60 : r.ms < 500 ? 650 : ge; if (y === ge) return; ge = y; try { if (y < 100) localStorage.setItem(AD, String(Date.now())); else localStorage.removeItem(AD); } catch (_) { /* önemsiz */ } }
