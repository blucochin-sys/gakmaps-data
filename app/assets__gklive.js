/* GakMaps · Canlı takip: uçaklar, gemiler ve istasyon ağı (v35)
   Kaynaklar: adsb.lol (ODbL), Fintraffic Digitraffic AIS ve yol kameraları (CC BY 4.0), aisstream.io, NOAA NDBC, NOAA AWC (METAR), SondeHub, Sensor.Community (ODbL),
   TLE API / CelesTrak, EMSC, TfL, data.gov.hk, data.gov.sg. Bütün noktalar tek tuvale, haritayla aynı karede çizilir. */
(function () {
  'use strict';
  const RAW = 'https://raw.githubusercontent.com/blucochin-sys/gakmaps-data/';
  const on = {}, D = {}, T = {}, ST = { tab: 'metar' };
  let layer = null, sel = null, hits = [], card = null, bar = null, tick = 0;
  const M = () => (typeof map !== 'undefined' ? map : null);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = m => { try { toast(m, 3600); } catch (_) {} };
  const OPT = Object.assign({ fl: 0, mil: 0, z: [1, 1, 1] }, (() => { try { return JSON.parse(localStorage.getItem('gk_live') || '{}'); } catch (_) { return {}; } })());
  const keepOpt = () => { try { localStorage.setItem('gk_live', JSON.stringify(OPT)); } catch (_) {} };
  const prem = () => { try { return premiumActive(); } catch (_) { return false; } };
  /* bayrak: araçtan yükselen ince direk ve çatal uçlu bayrak (flag-icons, MIT) */
  const FC = 'adaeafagaialamaoaqarasatauawaxazbabbbdbebfbgbhbibjblbmbnbobqbrbsbtbvbwbybzcacccdcfcgchcickclcmcncocpcrcucvcwcxcyczdedgdjdkdmdodzeceeegehereseteufifjfkfmfofrgagbgdgegfggghgiglgmgngpgqgrgsgtgugwgyhkhmhnhrhthuicidieiliminioiqirisitjejmjojpkekgkhkikmknkpkrkwkykzlalblclilklrlsltlulvlymamcmdmemfmgmhmkmlmmmnmompmqmrmsmtmumvmwmxmymznancnenfngninlnonpnrnunzompapcpepfpgphpkplpmpnprpsptpwpyqarerorsrurwsasbscsdsesgshsisjskslsmsnsosrssstsvsxsysztctdtftgthtjtktltmtntotrtttvtwtzuaugumunusuyuzvavcvevgvivnvuwfwsxkxxyeytzazmzw';
  let FI = null; const fls = new Map();
  function flag(cc) {
    if (!FI) { FI = new Image(); FI.onload = () => { FI.ok = 1; redraw(); }; FI.src = '/assets/gk-flags.webp'; } if (!FI.ok) return null;
    cc = cc.toLowerCase(); let i = -1; for (let k = 0; k < FC.length; k += 2) if (FC[k] === cc[0] && FC[k + 1] === cc[1]) { i = k / 2; break; } if (i < 0) return null;
    let c = fls.get(cc); if (c) return c; const d = Math.min(window.devicePixelRatio || 1, 2) * 1.5; c = document.createElement('canvas'); c.width = 28 * d; c.height = 30 * d; const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = 'round';
    const sh = () => { g.beginPath(); g.moveTo(4, 2.5); g.lineTo(25, 2.5); g.lineTo(20, 9.2); g.lineTo(25, 16); g.lineTo(4, 16); g.closePath(); };
    g.lineCap = 'round'; g.beginPath(); g.moveTo(3.4, 2.2); g.lineTo(3.4, 28.5); g.lineWidth = 3; g.strokeStyle = 'rgba(4,9,18,.6)'; g.stroke(); sh(); g.lineWidth = 2; g.stroke();
    g.save(); sh(); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(FI, (i % 16) * 60, Math.floor(i / 16) * 45, 60, 45, 4, 2.5, 21, 13.5); const G = g.createLinearGradient(4, 0, 25, 0); G.addColorStop(0, 'rgba(0,0,0,.22)'); G.addColorStop(.2, 'rgba(255,255,255,.12)'); G.addColorStop(.6, 'rgba(0,0,0,.08)'); G.addColorStop(1, 'rgba(255,255,255,.08)'); g.fillStyle = G; g.fillRect(4, 2, 21, 15); g.restore();
    g.beginPath(); g.moveTo(3.4, 2.2); g.lineTo(3.4, 28.5); g.lineWidth = 1.5; g.strokeStyle = '#dfe6ef'; g.stroke(); fls.set(cc, c); return c;
  }
  const n1 = (v, d = 0) => Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–';
  const js = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
  const branch = async (b, f) => { const t = Math.floor(Date.now() / 12e4); try { return await js(RAW + b + '/' + f + '?t=' + t); } catch (_) { return js('https://cdn.jsdelivr.net/gh/blucochin-sys/gakmaps-data@' + b + '/' + f); } };
  const ago = t => { const s = Math.max(0, Date.now() / 1000 - t); return s < 90 ? Math.round(s) + ' sn önce' : s < 5400 ? Math.round(s / 60) + ' dk önce' : s < 172800 ? Math.round(s / 3600) + ' sa önce' : Math.round(s / 86400) + ' gün önce'; };
  let rn = null; try { rn = new Intl.DisplayNames(['tr'], { type: 'region' }); } catch (_) {}
  const ulke = c => { try { return c ? rn.of(c) : 'Bilinmiyor'; } catch (_) { return c || 'Bilinmiyor'; } };

  /* ICAO 24 bit adres blokları -> ülke */
  const HEX = '006000-006FFF MZ,008000-00FFFF ZA,010000-017FFF EG,018000-01FFFF LY,020000-027FFF MA,028000-02FFFF TN,038000-038FFF CI,03E000-03EFFF GA,040000-040FFF ET,044000-044FFF GH,04C000-04CFFF KE,054000-054FFF MG,058000-058FFF MW,05C000-05CFFF ML,060000-0603FF MU,064000-064FFF NG,068000-068FFF UG,06A000-06A3FF QA,06E000-06EFFF RW,070000-070FFF SN,074000-0743FF SC,07C000-07CFFF SD,080000-080FFF TZ,088000-088FFF TG,08A000-08AFFF ZM,090000-090FFF AO,0A0000-0A7FFF DZ,0A8000-0A8FFF BS,0AA000-0AA3FF BB,0AC000-0ACFFF CO,0AE000-0AEFFF CR,0B0000-0B0FFF CU,0B2000-0B2FFF SV,0B4000-0B4FFF GT,0B8000-0B8FFF HT,0BA000-0BAFFF HN,0BE000-0BEFFF JM,0C0000-0C0FFF NI,0C2000-0C2FFF PA,0C4000-0C4FFF DO,0C6000-0C6FFF TT,0D0000-0D7FFF MX,0D8000-0DFFFF VE,100000-1FFFFF RU,300000-33FFFF IT,340000-37FFFF ES,380000-3BFFFF FR,3C0000-3FFFFF DE,400000-43FFFF GB,440000-447FFF AT,448000-44FFFF BE,450000-457FFF BG,458000-45FFFF DK,460000-467FFF FI,468000-46FFFF GR,470000-477FFF HU,478000-47FFFF NO,480000-487FFF NL,488000-48FFFF PL,490000-497FFF PT,498000-49FFFF CZ,4A0000-4A7FFF RO,4A8000-4AFFFF SE,4B0000-4B7FFF CH,4B8000-4BFFFF TR,4C0000-4C7FFF RS,4C8000-4C83FF CY,4CA000-4CAFFF IE,4CC000-4CCFFF IS,4D0000-4D03FF LU,4D2000-4D2FFF MT,4D4000-4D43FF MC,500000-5003FF SM,501000-5013FF AL,501C00-501FFF HR,502C00-502FFF LV,503C00-503FFF LT,504C00-504FFF MD,505C00-505FFF SK,506C00-506FFF SI,507C00-507FFF UZ,508000-50FFFF UA,510000-5103FF BY,511000-5113FF EE,512000-5123FF MK,513000-5133FF BA,514000-5143FF GE,515000-5153FF TJ,516000-5163FF ME,600000-6003FF AM,600800-600BFF AZ,601000-6013FF KG,601800-601BFF TM,682000-6823FF MN,683000-6833FF KZ,700000-700FFF AF,702000-702FFF BD,704000-704FFF MM,706000-706FFF KW,708000-708FFF LA,70A000-70AFFF NP,70C000-70C3FF OM,70E000-70EFFF KH,710000-717FFF SA,718000-71FFFF KR,720000-727FFF KP,728000-72FFFF IQ,730000-737FFF IR,738000-73FFFF IL,740000-747FFF JO,748000-74FFFF LB,750000-757FFF MY,758000-75FFFF PH,760000-767FFF PK,768000-76FFFF SG,770000-777FFF LK,778000-77FFFF SY,780000-7BFFFF CN,7C0000-7FFFFF AU,800000-83FFFF IN,840000-87FFFF JP,880000-887FFF TH,888000-88FFFF VN,890000-890FFF YE,894000-894FFF BH,895000-8953FF BN,896000-896FFF AE,899000-8993FF TW,8A0000-8A7FFF ID,A00000-AFFFFF US,C00000-C3FFFF CA,C80000-C87FFF NZ,E00000-E3FFFF AR,E40000-E7FFFF BR,E80000-E80FFF CL,E84000-E84FFF EC,E88000-E88FFF PY,E8C000-E8CFFF PE,E90000-E90FFF UY,E94000-E94FFF BO'
    .split(',').map(x => { const m = /(\w+)-(\w+) (\w+)/.exec(x); return [parseInt(m[1], 16), parseInt(m[2], 16), m[3]]; });
  const hexCc = h => { const v = parseInt(h, 16); for (const r of HEX) if (v >= r[0] && v <= r[1]) return r[2]; return ''; };
  /* askerî uçak: ADS-B veritabanı işareti, devletlerin askerî adres blokları ve askerî çağrı kodları */
  const MHX = 'ADF7C8-AFFFFF 010070-01008F 0A4000-0A4FFF 33FF00-33FFFF 350000-37FFFF 3A8000-3BFFFF 3EA000-3EBFFF 3F4000-3FBFFF 400000-40003F 43C000-43CFFF 444000-446FFF 44F000-44FFFF 457000-457FFF 45F400-45F4FF 468000-4683FF 473C00-473C0F 478100-4781FF 480000-480FFF 48D800-48D87F 497C00-497CFF 498420-49842F 4B7000-4B7FFF 4B8200-4B82FF 506F32-506FFF 70C070-70C07F 710258-71028F 710380-71039F 738A00-738AFF 7CF800-7CFAFF 800200-8002FF C20000-C3FFFF E40000-E41FFF'.split(' ').map(x => x.split('-').map(y => parseInt(y, 16)));
  const milU = a => { if (/^(TWR|GND|SERV)$/.test(a[3])) return false; if (a[11]) return true; const v = parseInt(a[0], 16); for (const r of MHX) if (v >= r[0] && v <= r[1]) return true; return /^(RCH|CNV|RRR|TUAF|HVK|GAF|CTM|IAM|PLF|BAF|NATO|MMF|LAGR|FORTE|HOMER)\d/.test(a[1]); };
  const JET = /^(F14|F15|F16|F18[A-Z]?|F22|F35|F5|F4|EUFI|RFAL|TOR|GRIF|MIR2|MG29|SU\d\d|A10|A4|AJET|HAWK|M346|M339|T38|L39|L159|T45|T50|B1|B2|U2)$/;
  const milG = s => s.ty === 35 || /\b(WARSHIP|NAVY|NAVAL|NATO)\b|^(TCG|USS|USNS|HMS|HNLMS|HDMS|HSWMS|HNOMS|HMCS|HMAS|FGS|ORP|FNS|KNM|BNS|ESPS|ITS|INS) /i.test(s.n || '');
  /* MMSI ilk üç hanesi (MID) -> bayrak ülkesi */
  const MID = {}; 'AL:201,AD:202,AT:203,PT:204 255 263,BE:205,BY:206,BG:207,VA:208,CY:209 210 212,DE:211 218,GE:213,MD:214,MT:215 229 248 249 256,AM:216,DK:219 220,ES:224 225,FR:226 227 228,FI:230,FO:231,GB:232 233 234 235,GI:236,GR:237 239 240 241,HR:238,MA:242,HU:243,NL:244 245 246,IT:247,IE:250,IS:251,LI:252,LU:253,MC:254,NO:257 258 259,PL:261,ME:262,RO:264,SE:265 266,SK:267,SM:268,CH:269,CZ:270,TR:271,UA:272,RU:273,MK:274,LV:275,EE:276,LT:277,SI:278,RS:279,AG:304 305,CW:306,AW:307,BS:308 309 311,BM:310,BZ:312,BB:314,CA:316,KY:319,CR:321,CU:323,DM:325,DO:327,GP:329,GD:330,GL:331,GT:332,HN:334,JM:339,KN:341,LC:343,MX:345,NI:350,PA:351 352 353 354 355 356 357 370 371 372 373 374,PR:358,SV:359,TT:362,US:303 338 366 367 368 369,VC:375 376 377,VG:378,AF:401,SA:403,BD:405,BH:408,BT:410,CN:412 413 414,TW:416,LK:417,IN:419,IR:422,AZ:423,IQ:425,IL:428,JP:431 432,TM:434,KZ:436,UZ:437,JO:438,KR:440 441,PS:443,KP:445,KW:447,LB:450,KG:451,MO:453,MV:455,MN:457,NP:459,OM:461,PK:463,QA:466,SY:468,AE:470 471,TJ:472,YE:473 475,HK:477,BA:478,AU:503,MM:506,BN:508,FM:510,PW:511,NZ:512,KH:514 515,CK:518,FJ:520,ID:525,KI:529,LA:531,MY:533,MH:538,NR:544,PH:548,PG:553,SB:557,SG:563 564 565 566,TH:567,TO:570,TV:572,VN:574,VU:576 577,ZA:601,AO:603,DZ:605,CM:613,KM:616 620,CI:619,DJ:621,EG:622,ET:624,GA:626,GH:627,GM:629,GQ:631,GN:632,KE:634,LR:636 637,LY:642,MU:645,MG:647,MR:654,MZ:650,NA:659,NG:657,SN:663,SC:664,SL:667,SO:666,SD:662,TG:671,TN:672,TZ:674 677,AR:701,BR:710,BO:720,CL:725,CO:730,EC:735,GY:750,PY:755,PE:760,SR:765,UY:770,VE:775'
    .split(',').forEach(x => { const [c, l] = x.split(':'); l.split(' ').forEach(m => { MID[m] = c; }); });
  const TIP = t => t >= 70 && t < 80 ? 'Yük gemisi' : t >= 80 && t < 90 ? 'Tanker' : t >= 60 && t < 70 ? 'Yolcu gemisi' : t >= 40 && t < 50 ? 'Hızlı tekne' : t === 30 ? 'Balıkçı' : t === 52 || t === 31 || t === 32 ? 'Römorkör' : t === 36 ? 'Yelkenli' : t === 37 ? 'Gezi teknesi' : t === 35 ? 'Askerî' : t === 50 ? 'Kılavuz' : t === 51 ? 'Arama kurtarma' : 'Gemi';
  const BOY = ['Küçük', 'Orta', 'Büyük'];
  const boy = (len, t) => len > 0 ? (len < 30 ? 0 : len < 120 ? 1 : 2) : t >= 70 && t < 90 ? 2 : t >= 60 && t < 70 ? 1 : 0;
  const TCOL = t => t >= 70 && t < 80 ? '#5fd38a' : t >= 80 && t < 90 ? '#ff7d6b' : t >= 60 && t < 70 ? '#5aa9ff' : t === 30 ? '#ffb35c' : t === 36 || t === 37 ? '#e58bff' : '#d6dfec';

  /* ---------- veri kaynakları: {ms: yenileme süresi, get: () => Promise<[nokta]>} ---------- */
  const move = (p, sec) => { const d = p.v * sec / 6371000, b = p.h * Math.PI / 180, la = p.lat * Math.PI / 180; const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b)); return [la2 * 180 / Math.PI, p.lon + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(la2)) * 180 / Math.PI]; };
  const altCol = a => a <= 0 ? '#9aa6b8' : a < 6000 ? '#ff9d3c' : a < 15000 ? '#ffe14d' : a < 25000 ? '#6fe06a' : a < 33000 ? '#45c8ff' : a < 38000 ? '#7d8bff' : '#d77bff';
  /* uçaklar: Supabase (pg_cron, 10 dakikada bir); üç bölüm birleşir, bir bölüm gecikirse önceki turda görülenler 15 dakika durur */
  const SB = 'https://fooomakmkcyunxhhrdus.supabase.co/storage/v1/object/public/canli/', UC = new Map();
  async function ucakVeri() {
    const R = await Promise.allSettled(['a', 'b', 'c'].map(k => fetch(SB + 'ucak-' + k + '.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('uçak ' + r.status); return r.json(); }))), s = Date.now() / 1000;
    for (const r of R) if (r.status === 'fulfilled') for (const a of r.value.ac) { const o = UC.get(a[0]); if (!o || a[10] >= o[10]) UC.set(a[0], a); }
    for (const [k, a] of UC) if (s - a[10] > 1200) UC.delete(k);
    if (UC.size > 800) return { t: s, ac: [...UC.values()] };
    return branch('live-data', 'planes.json');
  }
  async function ucaklar(ticari) {
    const j = await ucakVeri();
    return j.ac.filter(a => !ticari || /^[A-Z]{3}\d/.test(a[1])).map(a => ({
      id: a[0], lat: a[4], lon: a[5], h: a[8], v: a[7] * .5144, t: a[10], raw: a, mil: milU(a), ic: JET.test(a[3]) ? 'j' : 'p', c: altCol(a[6]), mv: a[6] > 0 && a[7] > 60,
      get cc() { return hexCc(a[0]); }, info: () => { const cc = hexCc(a[0]); return [a[1] || a[2] || a[0].toUpperCase(), milU(a) ? 'Askerî uçak' : 'Uçak', [['Ülke', ulke(cc)], ['Tip', a[3]], ['Tescil', a[2]], ['İrtifa', a[6] > 0 ? n1(a[6] * .3048 / 1000, 1) + ' km (' + a[6].toLocaleString('tr-TR') + ' ft)' : 'Yerde'], ['Hız', Math.round(a[7] * 1.852) + ' km/sa'], ['Yön', a[8] + '°'], ['Dikey', a[9] > 200 ? 'Tırmanıyor' : a[9] < -200 ? 'Alçalıyor' : 'Düz uçuş'], ['Son sinyal', ago(a[10])]], 'adsb.lol (ODbL)']; } }));
  }
  async function gemiler() {
    const out = new Map(), now = Date.now() / 1000;
    const jobs = [
      (async () => {
        const [l, v] = await Promise.all([js('https://meri.digitraffic.fi/api/ais/v1/locations'), T.ves || (T.ves = js('https://meri.digitraffic.fi/api/ais/v1/vessels').catch(e => { T.ves = null; throw e; }))]);
        const by = new Map(v.map(x => [x.mmsi, x]));
        for (const f of l.features) { const p = f.properties, g = f.geometry.coordinates, t = p.timestampExternal / 1000, x = by.get(p.mmsi) || {}; if (now - t > 10800) continue; out.set(String(p.mmsi), { m: String(p.mmsi), n: x.name, lat: g[1], lon: g[0], sog: p.sog, cog: p.cog, ty: x.shipType || 0, len: (x.referencePointA || 0) + (x.referencePointB || 0), hd: p.heading < 360 ? p.heading : null, to: x.destination, t, src: 'Fintraffic / Digitraffic (CC BY 4.0)' }); }
      })(),
      (async () => {
        const j = await branch('live-data', 'ships.json');
        for (const s of j.ais || []) if (!out.has(s[0])) out.set(s[0], { m: s[0], n: s[1], lat: s[2], lon: s[3], sog: s[4], cog: s[5], ty: s[6], to: s[7], t: s[8], len: s[9] || 0, src: 'aisstream.io' });
        for (const s of j.vos || []) out.set('v' + s[0] + s[1], { vos: s, m: '', n: s[0], lat: s[1], lon: s[2], sog: 0, cog: 0, ty: 0, t: j.t, len: 150, src: 'NOAA NDBC / VOS' });
      })()];
    const r = await Promise.allSettled(jobs); if (!out.size) throw r[0].reason || new Error('gemi yok');
    return [...out.values()].map(s => ({
      id: s.m || s.n, lat: s.lat, lon: s.lon, h: s.sog > .5 || s.hd == null ? s.cog : s.hd, v: s.sog * .5144, t: s.t, sz: boy(s.len, s.ty), len: s.vos ? 0 : s.len, mil: !s.vos && milG(s), nm: s.n, cc: s.vos ? '' : MID[s.m.slice(0, 3)] || '', dim: !s.vos && s.sog <= .5, ic: s.vos ? 'v' : 's', c: s.vos ? '#ffd35c' : TCOL(s.ty), mv: !s.vos && s.sog > 1, mx: 900,
      info: () => s.vos ? [s.n, 'Gözlem gemisi', [['Rüzgâr', s.vos[5] == null ? '' : n1(s.vos[5] * 3.6) + ' km/sa'], ['Gözlem saati', s.vos[3] + ':00 UTC']], s.src]
        : [s.n || 'MMSI ' + s.m, milG(s) ? 'Askerî gemi' : TIP(s.ty), [['Bayrak', ulke(MID[s.m.slice(0, 3)])], ['Boyut', BOY[boy(s.len, s.ty)] + (s.len ? ', ' + n1(s.len) + ' m' : '')], ['Hız', n1(s.sog * 1.852, 1) + ' km/sa (' + n1(s.sog, 1) + ' kn)'], ['Rota', Math.round(s.cog) + '°'], ['Varış', s.to], ['MMSI', s.m], ['Son sinyal', ago(s.t)]], s.src] }));
  }
  const tCol = t => t == null ? '#d6dfec' : t < -10 ? '#b79bff' : t < 0 ? '#7d9bff' : t < 10 ? '#4fc3e8' : t < 20 ? '#62d47c' : t < 28 ? '#ffd24d' : '#ff7a4d';
  const SATS = { m: new Map(), t: 0, p: null, early: 0 };
  try { const j = JSON.parse(localStorage.getItem('gk_tle') || 'null'); if (j) { for (const x of j[1]) SATS.m.set(x.satelliteId, x); SATS.t = j[0]; } } catch (_) {}
  const S = {
    planes: { n: 'Uçak', ms: 9e4, get: () => ucaklar(false) },
    ships: { n: 'Gemi', ms: 9e4, get: gemiler },
    metar: { n: 'İstasyonlar', ms: 6e5, get: async () => (await branch('obs-data', 'metar.json')).map(s => ({ id: s.id, lat: s.lat, lon: s.lon, ic: 'l', c: tCol(s.temp), lab: s.temp == null ? '' : Math.round(s.temp) + '°', info: () => [s.id, 'Hava gözlem istasyonu', [['Sıcaklık', n1(s.temp) + ' °C'], ['Çiy noktası', n1(s.dewp) + ' °C'], ['Rüzgâr', n1(s.ws_ms * 3.6) + ' km/sa' + (s.wdir != null ? ', ' + s.wdir + '°' : '')], ['Hamle', s.gust_ms == null ? '' : n1(s.gust_ms * 3.6) + ' km/sa'], ['Basınç', s.slp_hpa == null ? '' : n1(s.slp_hpa) + ' hPa'], ['Rakım', n1(s.elev) + ' m'], ['Hava', s.wx], ['Gözlem', ago(s.t)]], 'NOAA Aviation Weather Center (METAR)'] })) },
    buoys: { n: 'Şamandıralar', ms: 6e5, get: async () => (await branch('live-data', 'buoys.json')).d.map(b => ({ id: b[0], lat: b[1], lon: b[2], ic: 'b', c: '#ffcf3f', lab: b[11] != null ? Math.round(b[11]) + '°' : '', info: () => [b[0], 'Şamandıra / kıyı istasyonu', [['Su sıcaklığı', b[11] == null ? '' : n1(b[11], 1) + ' °C'], ['Hava', b[10] == null ? '' : n1(b[10], 1) + ' °C'], ['Dalga', b[7] == null ? '' : n1(b[7], 1) + ' m' + (b[8] ? ', ' + n1(b[8]) + ' sn' : '')], ['Rüzgâr', b[5] == null ? '' : n1(b[5] * 3.6) + ' km/sa'], ['Hamle', b[6] == null ? '' : n1(b[6] * 3.6) + ' km/sa'], ['Basınç', b[9] == null ? '' : n1(b[9]) + ' hPa'], ['Gözlem', ago(Date.parse(b[3].replace(/-(\d)-/, '-0$1-')) / 1000)]], 'NOAA NDBC'] })) },
    sats: { n: 'Uydular', ms: 216e5, fast: 1, get: async () => {
      if (!window.satellite) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/satellite.js@5.0.0/dist/satellite.min.js'; s.onload = ok; s.onerror = () => no(new Error('kitaplık')); document.head.appendChild(s); });
      const seen = SATS.m, full = Date.now() - SATS.t < 432e5;                  // yörünge verisi 12 saat cihazda durur
      if (!full && !SATS.p) {
        const U = 'https://tle.ivanstanojevic.me/api/tle/?', add = r => { for (const x of r.member) if (!/\bDEB\b|R\/B/.test(x.name)) seen.set(x.satelliteId, { satelliteId: x.satelliteId, name: x.name, line1: x.line1, line2: x.line2 }); };
        SATS.p = Promise.allSettled([1, 2].map(p => js(U + 'page-size=100&page=' + p + '&sort=popularity&sort-dir=desc').then(add)).concat(['METEOSAT', 'METOP', 'GOES', 'SENTINEL', 'NOAA', 'HIMAWARI', 'TURKSAT', 'GOKTURK', 'FENGYUN'].map(q => js(U + 'page-size=20&search=' + q).then(add))))
          .then(r => { SATS.p = null; if (r.every(x => x.status === 'fulfilled')) { SATS.t = Date.now(); try { localStorage.setItem('gk_tle', JSON.stringify([SATS.t, [...seen.values()]])); } catch (_) {} } });
        SATS.p.then(() => { if (SATS.early) { SATS.early = 0; load('sats', true); } });
      }
      const wait = ms => new Promise(r => setTimeout(r, ms));
      if (SATS.p) { const all = SATS.p; let done = 0; all.then(() => { done = 1; }); while (!done && !seen.size) await Promise.race([all, wait(250)]); if (!done) SATS.early = 1; }
      const pos = (rec, d) => { const e = satellite.propagate(rec, d); if (!e || !e.position) return null; const g = satellite.eciToGeodetic(e.position, satellite.gstime(d)); return [g.latitude * 180 / Math.PI, g.longitude * 180 / Math.PI, g.height, Math.hypot(e.velocity.x, e.velocity.y, e.velocity.z)]; };
      if (!seen.size) throw new Error('uydu yok');
      return [...seen.values()].map(x => {
        let rec; try { rec = satellite.twoline2satrec(x.line1, x.line2); } catch (_) { return null; }
        const met = /METEOSAT|METOP|GOES|NOAA|HIMAWARI|FENGYUN|SUOMI|ELEKTRO/i.test(x.name), iss = /ISS|TIANHE|CSS/i.test(x.name);
        const o = { id: 's' + x.satelliteId, lat: 0, lon: 0, ic: 'u', c: iss ? '#ff6b6b' : met ? '#4fe0c0' : '#c5d2ff', name: iss || met ? x.name.replace(/\s*\[.*$/, '') : '',
          upd: () => { const p = pos(rec, new Date()); if (!p || !Number.isFinite(p[0])) { o.bad = 1; return; } o.lat = p[0]; o.lon = p[1]; o.alt = p[2]; o.sp = p[3]; },
          path: () => { const r = [], per = 2 * Math.PI / rec.no; for (let m = -per * .5; m <= per * .5; m += per / 90) { const p = pos(rec, new Date(Date.now() + m * 6e4)); if (p) r.push(p); } return r; },
          info: () => [x.name, met ? 'Hava uydusu' : iss ? 'Uzay istasyonu' : 'Uydu', [['Yükseklik', n1(o.alt) + ' km'], ['Hız', n1(o.sp * 3600) + ' km/sa'], ['Tur süresi', n1(2 * Math.PI / rec.no) + ' dk'], ['Konum', n1(o.lat, 1) + '°, ' + n1(o.lon, 1) + '°'], ['NORAD no', x.satelliteId]], 'CelesTrak / TLE API'] };
        o.upd(); return o;
      }).filter(o => o && !o.bad);
    } },
    sonde: { n: 'Radyosonde', beta: 1, ms: 12e4, get: async () => { const j = await js('https://api.v2.sondehub.org/sondes'), out = []; for (const k in j) { const s = j[k], t = Date.parse(s.datetime) / 1000, age = Date.now() / 1000 - t; if (age > 43200 || !Number.isFinite(s.lat)) continue; const fly = age < 900; out.push({ id: k, lat: s.lat, lon: s.lon, ic: 'r', c: fly ? '#ff5c7a' : '#8d99ab', lab: fly ? n1(s.alt / 1000, 1) + ' km' : '', info: () => [s.manufacturer ? s.manufacturer + ' ' + (s.subtype || s.type || '') : (s.type || 'Radyosonde'), fly ? 'Havada, ' + (s.vel_v > 0 ? 'yükseliyor' : 'iniyor') : 'Uçuşu bitti', [['Yükseklik', n1(s.alt / 1000, 2) + ' km'], ['Sıcaklık', s.temp > -200 ? n1(s.temp, 1) + ' °C' : ''], ['Nem', s.humidity >= 0 ? n1(s.humidity) + '%' : ''], ['Dikey hız', n1(s.vel_v, 1) + ' m/s'], ['Yatay hız', n1(s.vel_h * 3.6) + ' km/sa'], ['Seri no', k], ['Son sinyal', ago(t)]], 'SondeHub (CC BY-SA 2.0)'] }); } return out; } },
    air: { n: 'Ticari Uçaklar', ms: 18e4, get: () => ucaklar(true) },
    sensor: { n: 'Sensörler', ms: 3e5, near: 1, get: async () => {
      const m = M(), c = m.getCenter(), km = Math.min(400, Math.max(40, c.distanceTo(m.getBounds().getNorthEast()) / 1000)), lo = ((c.lng + 180) % 360 + 360) % 360 - 180;
      const j = await js('https://data.sensor.community/airrohr/v1/filter/area=' + c.lat.toFixed(2) + ',' + lo.toFixed(2) + ',' + Math.round(km)), by = new Map();
      for (const s of j) { const L = s.location, k = L.id; if (L.indoor) continue; const o = by.get(k) || { id: 'c' + k, lat: +L.latitude, lon: +L.longitude, v: {}, t: 0 }; for (const v of s.sensordatavalues) o.v[v.value_type] = +v.value; o.t = Math.max(o.t, Date.parse(s.timestamp.replace(' ', 'T') + 'Z') / 1000); by.set(k, o); }
      return [...by.values()].map(o => { const p = o.v.P2, c2 = p == null ? tCol(o.v.temperature) : p < 12 ? '#62d47c' : p < 35 ? '#ffd24d' : p < 55 ? '#ff9d3c' : '#ff5c5c'; return { id: o.id, lat: o.lat, lon: o.lon, ic: 'c', c: c2, lab: '', info: () => ['Sensör ' + o.id.slice(1), 'Gönüllü ölçüm', [['PM2.5', p == null ? '' : n1(p, 1) + ' µg/m³'], ['PM10', o.v.P1 == null ? '' : n1(o.v.P1, 1) + ' µg/m³'], ['Sıcaklık', o.v.temperature == null ? '' : n1(o.v.temperature, 1) + ' °C'], ['Nem', o.v.humidity == null ? '' : n1(o.v.humidity) + '%'], ['Basınç', o.v.pressure_at_sealevel ? n1(o.v.pressure_at_sealevel / 100) + ' hPa' : ''], ['Ölçüm', ago(o.t)]], 'Sensor.Community (ODbL)'] }; });
    } },
    cam: { n: 'Web Kamerası', ms: 36e5, get: async () => {
      const out = [], add = (id, lat, lon, name, img, src) => { if (Number.isFinite(lat) && Number.isFinite(lon)) out.push({ id, lat, lon, ic: 'k', c: '#7fd4ff', info: () => [name, 'Canlı yol kamerası', [], src, img + (img.includes('?') ? '&' : '?') + 'z=' + Math.floor(Date.now() / 6e4)] }); };
      await Promise.allSettled([
        js('https://tie.digitraffic.fi/api/weathercam/v1/stations').then(j => j.features.forEach(f => { const p = f.properties, q = p.presets && p.presets.find(x => x.inCollection); if (q) add('f' + p.id, f.geometry.coordinates[1], f.geometry.coordinates[0], String(p.name).replace(/^[a-z]+\d+_/i, '').replace(/_/g, ' '), 'https://weathercam.digitraffic.fi/' + q.id + '.jpg', 'Fintraffic / Digitraffic (CC BY 4.0)'); })),
        js('https://api.tfl.gov.uk/Place/Type/JamCam').then(j => j.forEach(p => { const u = p.additionalProperties.find(x => x.key === 'imageUrl'); if (u) add(p.id, p.lat, p.lon, p.commonName, u.value, 'Transport for London'); })),
        js('https://api.data.gov.sg/v1/transport/traffic-images').then(j => j.items[0].cameras.forEach(c => add('g' + c.camera_id, c.location.latitude, c.location.longitude, 'Singapur ' + c.camera_id, c.image, 'data.gov.sg'))),
        fetch('https://static.data.gov.hk/td/traffic-snapshot-images/code/Traffic_Camera_Locations_En.xml').then(r => r.text()).then(t => new DOMParser().parseFromString(t, 'text/xml').querySelectorAll('image').forEach(e => { const g = k => (e.querySelector(k) || {}).textContent; add('h' + g('key'), +g('latitude'), +g('longitude'), g('description'), g('url'), 'data.gov.hk'); }))]);
      if (!out.length) throw new Error('kamera yok'); return out;
    } },
    quake: { n: 'Depremler', ms: 12e4, get: async () => { const j = await js('https://www.seismicportal.eu/fdsnws/event/1/query?limit=500&format=json&minmag=2'); return j.features.map(f => { const p = f.properties, t = Date.parse(p.time) / 1000, h = (Date.now() / 1000 - t) / 3600; return { id: f.id, lat: p.lat, lon: p.lon, ic: 'q', mag: p.mag, c: h < 2 ? '#ff3d3d' : h < 12 ? '#ff9d3c' : '#ffe14d', lab: p.mag >= 4 ? n1(p.mag, 1) : '', info: () => ['M ' + n1(p.mag, 1) + ' · ' + p.flynn_region, 'Deprem', [['Derinlik', n1(p.depth) + ' km'], ['Zaman', new Date(t * 1000).toLocaleString('tr-TR')], ['', ago(t)]], 'EMSC'] }; }); } }
  };
  const TABS = ['metar', 'buoys', 'sats', 'sonde', 'air', 'sensor', 'cam', 'quake'];

  /* ---------- çizim ---------- */
  const spr = new Map();
  function sprite(ic, c, h, k) {
    const q = ic === 'p' || ic === 's' || ic === 'j' ? Math.round((((h || 0) % 360) + 360) % 360 / 10) % 36 : 0, key = ic + c + q + '|' + k, hit = spr.get(key); if (hit) return hit;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), z = 36, cv = document.createElement('canvas'); cv.width = cv.height = z * dpr; const g = cv.getContext('2d');
    g.scale(dpr, dpr); g.translate(z / 2, z / 2); g.rotate(q * 10 * Math.PI / 180); g.scale(k, k); g.lineJoin = 'round'; g.lineWidth = 1.1; g.strokeStyle = 'rgba(4,9,18,.85)'; g.fillStyle = c; g.beginPath();
    if (ic === 'p') { [[0, -10], [1.5, -7.4], [1.6, -2.6], [9.6, 3], [9.6, 4.8], [1.6, 2.4], [1.2, 7], [3.8, 9], [3.8, 10.2], [0, 9.2], [-3.8, 10.2], [-3.8, 9], [-1.2, 7], [-1.6, 2.4], [-9.6, 4.8], [-9.6, 3], [-1.6, -2.6], [-1.5, -7.4]].forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); }
    else if (ic === 'j') { [[0, -11], [1.3, -6], [1.8, -2], [8.4, 5], [8.4, 6.6], [2, 5.2], [2, 7.4], [4.6, 10], [4.6, 11], [0, 9.6], [-4.6, 11], [-4.6, 10], [-2, 7.4], [-2, 5.2], [-8.4, 6.6], [-8.4, 5], [-1.8, -2], [-1.3, -6]].forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); }
    else if (ic === 's') { g.moveTo(0, -11); g.quadraticCurveTo(4.6, -6, 4.6, 0); g.lineTo(4, 9); g.quadraticCurveTo(0, 11, -4, 9); g.lineTo(-4.6, 0); g.quadraticCurveTo(-4.6, -6, 0, -11); }
    else if (ic === 'v') { g.moveTo(-10, 2); g.lineTo(10, 2); g.lineTo(7, 8); g.lineTo(-7, 8); g.closePath(); g.rect(-6, -3, 9, 5); g.rect(-3, -8, 3, 5); }
    else if (ic === 'd') g.rect(-3.6, -3.6, 7.2, 7.2);
    else if (ic === 'u') { g.rect(-2.6, -3.4, 5.2, 6.8); g.rect(-11, -2.4, 7, 4.8); g.rect(4, -2.4, 7, 4.8); }
    else if (ic === 'r') { g.arc(0, -3, 5.6, 0, 6.3); g.moveTo(0, 2.6); g.lineTo(0, 8); g.rect(-1.7, 8, 3.4, 3); }
    else if (ic === 'b') { g.moveTo(0, -9); g.lineTo(5, 3); g.lineTo(-5, 3); g.closePath(); g.moveTo(-7, 5); g.lineTo(7, 5); g.lineTo(4, 9); g.lineTo(-4, 9); }
    else if (ic === 'k') { g.rect(-8, -5, 11, 10); g.moveTo(3, -1); g.lineTo(9, -5); g.lineTo(9, 5); g.lineTo(3, 1); }
    else g.arc(0, 0, ic === 'l' ? 5.6 : ic === 'c' ? 4.6 : 5, 0, 6.3);
    g.closePath(); g.fill(); g.stroke(); if (ic === 's') { g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(-2.5, 3.6, 5, 3.4); g.fillStyle = 'rgba(4,9,18,.4)'; g.fillRect(-2.2, -4.5, 4.4, 1.4); g.fillRect(-2.2, -1.2, 4.4, 1.4); }
    if (spr.size > 1500) spr.clear(); spr.set(key, cv); return cv;
  }
  const active = () => { const a = []; if (on.planes) a.push('planes'); if (on.ships) a.push('ships'); if (on.stations) a.push(ST.tab); return a; };
  const Lay = () => L.Layer.extend({
    onAdd(m) { this._map = m; if (!m.getPane('livePane')) { const p = m.createPane('livePane'); p.style.zIndex = 610; p.style.pointerEvents = 'none'; } const c = this._c = L.DomUtil.create('canvas', '', m.getPane('livePane')); c.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none'; this.draw(); },
    onRemove() { L.DomUtil.remove(this._c); this._c = null; },
    getEvents() { return { move: this.draw, zoom: this.draw, moveend: this.draw, zoomend: this.draw, resize: this.draw, viewreset: this.draw }; },
    draw() {
      const m = this._map, c = this._c; if (!m || !c) return;
      const s = m.getSize(), dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.round(s.x * dpr), H = Math.round(s.y * dpr);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; c.style.width = s.x + 'px'; c.style.height = s.y + 'px'; }
      L.DomUtil.setPosition(c, m.containerPointToLayerPoint([0, 0]));
      const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, s.x, s.y);
      const z = m.getZoom(), S0 = 256 * Math.pow(2, z), ct = m.project(m.getCenter(), z), ox = ct.x - s.x / 2, oy = ct.y - s.y / 2, now = Date.now() / 1000;
      const k = (z < 4 ? .5 : z < 5.5 ? .62 : z < 7 ? .78 : 1) * (OPT.mil && z < 7 ? 1.35 : 1); hits = [];
      const XY = (la, lo) => { const q = Math.sin(Math.max(-85, Math.min(85, la)) * Math.PI / 180); return [(lo + 180) / 360 * S0 - ox, (.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * S0 - oy]; };
      if (sel && sel.path && sel._p) { g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.65)'; g.setLineDash([6, 5]); for (let w = -2; w <= 2; w++) { g.beginPath(); let pv = null; for (const p of sel._p) { const a = XY(p[0], p[1]), x = a[0] + w * S0; if (pv === null || Math.abs(p[1] - pv) > 180) g.moveTo(x, a[1]); else g.lineTo(x, a[1]); pv = p[1]; } g.stroke(); } g.setLineDash([]); }
      const lab = new Set(), FO = OPT.fl && prem(), fg = new Set(), fq = [], fc = z < 5 ? 96 : z < 7 ? 76 : z < 9 ? 50 : 30; g.font = '700 11px system-ui,sans-serif'; g.textAlign = 'center';
      for (const key of active()) for (const p of D[key] || []) {
        if (OPT.mil && (key === 'planes' || key === 'ships') && !p.mil) continue; if (key === 'ships' && !OPT.mil && !OPT.z[p.sz]) continue; let la = p.lat, lo = p.lon; if (p.mv) { const q = move(p, Math.min(p.mx || 1500, Math.max(0, now - p.t))); la = q[0]; lo = q[1]; }
        const a = XY(la, lo), y = a[1]; if (y < -14 || y > s.y + 14) continue;
        let x = a[0] % S0; if (x < -14) x += S0;
        for (; x < s.x + 14; x += S0) {
          if (x < -14) continue;
          if (p.ic === 'q') { const r = Math.max(3, Math.pow(1.62, p.mag) * .95) * (z < 5 ? .7 : 1); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fillStyle = p.c + '66'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = p.c; g.stroke(); }
          else { const sk = p.ic === 'u' ? Math.max(.7, k) : p.sz != null ? [.72, .98, 1.3][p.sz] * (z < 4 ? .62 : z < 6 ? .8 : z < 8 ? .95 : 1.1) * (OPT.mil ? 1.5 : 1) : p === sel ? 1.25 : k; if (p.dim) g.globalAlpha = .72; g.drawImage(sprite(p.ic, p.c, p.h, Math.round(sk * 20) / 20), x - 18, y - 18, 36, 36); g.globalAlpha = 1; }
          if (FO && p.cc !== undefined) { const u = Math.floor((x + ox) / fc) + ',' + Math.floor((y + oy) / fc * 1.2); if (p === sel || !fg.has(u)) { fg.add(u); fq.push([x, y, p.cc]); } }
          if (p === sel) { g.beginPath(); g.arc(x, y, 15, 0, 6.3); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
          const tx = p.name || (p.mil && OPT.mil && z >= 3.5 ? (p.raw ? p.raw[1] || p.raw[3] : p.nm) : z >= 5.5 ? p.lab : '');
          if (tx) { const q = Math.round(x / 46) + ',' + Math.round(y / 22); if (!lab.has(q)) { lab.add(q); g.lineWidth = 3; g.strokeStyle = 'rgba(4,9,18,.85)'; g.fillStyle = '#fff'; g.strokeText(tx, x, y - 10); g.fillText(tx, x, y - 10); } }
          hits.push([x, y, p]);
        }
      }
      if (FO && fq.length) { const f = z < 5 ? .72 : z < 8 ? .86 : 1; g.globalAlpha = .93; for (const q of fq) { const c = q[2] && flag(q[2]); if (c) g.drawImage(c, q[0] - 3.4 * f, q[1] - 31 * f, 28 * f, 30 * f); } g.globalAlpha = 1; }
    }
  });
  function redraw() { if (layer && layer._map) layer.draw(); }

  /* ---------- arayüz ---------- */
  const css = document.createElement('style');
  css.textContent = `#lvBar{position:fixed;left:50%;transform:translateX(-50%);top:max(64px,calc(env(safe-area-inset-top) + 60px));z-index:1200;display:none;gap:6px;max-width:min(980px,calc(100vw - 180px));overflow-x:auto;padding:6px;border-radius:14px;background:#0c1523;border:1px solid #20304a;scrollbar-width:none;font-family:system-ui,sans-serif}
#lvBar::-webkit-scrollbar{display:none}#lvBar.on{display:flex}
#lvBar button{flex:none;border:1px solid transparent;background:rgba(255,255,255,.07);color:#dfe8f5;border-radius:11px;padding:8px 12px;font:700 12.5px system-ui,sans-serif;cursor:pointer;white-space:nowrap}
#lvBar button.on{background:#fff;color:#0c1626}#lvBar button i{font-style:normal;font-size:9px;background:#e8a21d;color:#1c1300;border-radius:5px;padding:1px 4px;margin-left:5px}#lvBar button u{text-decoration:none;opacity:.7;margin-left:4px;font-variant-numeric:tabular-nums}#lvBar button img{width:18px;height:18px;vertical-align:-4px;margin-right:5px}#lvBar .x{background:rgba(255,90,90,.18);color:#ffb3b3}
#lvCard{position:fixed;left:14px;top:120px;z-index:1201;width:min(290px,calc(100vw - 28px));display:none;background:rgba(9,15,27,.95);border:1px solid rgba(255,255,255,.16);border-radius:16px;padding:14px 16px;color:#eaf1fb;font:13px/1.5 system-ui,sans-serif;box-shadow:0 14px 40px rgba(0,0,0,.5)}
#lvCard.on{display:block}#lvCard h4{margin:0 26px 0 0;font-size:16.5px;color:#fff;overflow-wrap:anywhere}#lvCard small{color:#8fa1bb}#lvCard .r{display:flex;justify-content:space-between;gap:12px;padding:4px 0;border-top:1px solid rgba(255,255,255,.07)}#lvCard .r span{color:#9fb0c8}#lvCard .r b{text-align:right;font-weight:650;overflow-wrap:anywhere}#lvCard .c{position:absolute;right:10px;top:8px;border:0;background:none;color:#fff;font-size:22px;cursor:pointer;line-height:1}#lvCard img{width:100%;border-radius:10px;margin:8px 0;display:block;background:#18243a;min-height:90px}#lvCard .s{margin-top:8px;font-size:11px;color:#7f90aa}
@media(max-width:700px){#lvBar{left:8px;right:112px;transform:none;max-width:none;top:calc(env(safe-area-inset-top) + 104px)}#lvCard{left:8px;right:8px;top:auto;bottom:190px;width:auto;max-height:44vh;overflow:auto}#lvBar button{padding:11px 13px;font-size:13px}body.strat #lvBar{top:auto;bottom:calc(env(safe-area-inset-bottom) + 24px);left:8px;right:8px;width:auto;flex-wrap:wrap;overflow:visible}body.strat #lvBar button{flex:1 1 auto}body.strat #lvCard{bottom:calc(var(--lvb,120px) + 34px);max-height:50vh}}`;
  document.head.appendChild(css);
  function ui() {
    if (bar) return;
    bar = document.createElement('div'); bar.id = 'lvBar'; document.body.appendChild(bar);
    card = document.createElement('div'); card.id = 'lvCard'; document.body.appendChild(card);
    M().getContainer().addEventListener('click', ev => {
      if (!active().length) return; const m = M();
      if (m.dragging && m.dragging.moved && m.dragging.moved()) return;
      const r = m.getContainer().getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top, tol = ev.pointerType === 'touch' || matchMedia('(pointer:coarse)').matches ? 22 : 13; let b = null, bd = tol;
      for (const h of hits) { const d = Math.hypot(h[0] - x, h[1] - y); if (d < bd) { bd = d; b = h[2]; } }
      if (b) { ev.stopPropagation(); ev.preventDefault(); pick(b); } else if (sel) pick(null);
    }, true);
    let mt = 0; M().on('moveend', () => { if (on.stations && S[ST.tab].near) { clearTimeout(mt); mt = setTimeout(() => load(ST.tab, true), 900); } });
  }
  function pick(p) {
    sel = p; if (p && p.path) try { p._p = p.path(); } catch (_) {}
    document.body.classList.toggle('lvO', !!p); if (!p) { card.classList.remove('on'); redraw(); return; }
    show(); redraw();
  }
  function show(keepImg) {
    const f = sel.info(), im = keepImg && card.querySelector('img');
    card.innerHTML = `<button class="c" aria-label="Kapat">×</button><h4>${esc(f[0])}</h4><small>${esc(f[1])}</small>${f[4] ? '<img alt="">' : ''}${f[2].filter(r => r[1] != null && r[1] !== '' && !/^–/.test(String(r[1]))).map(r => `<div class="r"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}<div class="s">Kaynak: ${esc(f[3])}</div>`;
    if (f[4]) { const n = card.querySelector('img'); if (im) n.replaceWith(im); else { n.onerror = () => { n.replaceWith(Object.assign(document.createElement('p'), { textContent: 'Kamera şu an görüntü vermiyor.' })); }; n.src = f[4]; } }
    card.querySelector('.c').onclick = () => pick(null); card.classList.add('on');
  }
  function bars() {
    const b = []; if (on.planes || on.ships) b.push(['f:flag', '<svg viewBox="0 0 16 16" width="13" height="13" style="vertical-align:-2px;margin-right:5px" aria-hidden="true"><path d="M3 1v14M3 2h11l-3 3.5L14 9H3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>Bayraklar' + (prem() ? '' : '<i>PREMIUM</i>'), OPT.fl && prem() ? 'on' : '']);
    if (on.planes || on.ships) { const n = ['planes', 'ships'].reduce((a, q) => a + (on[q] && D[q] ? D[q].filter(p => p.mil).length : 0), 0); b.push(['m:mil', 'Askerî' + (n ? ' <u>' + n.toLocaleString('tr-TR') + '</u>' : ''), OPT.mil ? 'on' : '']); }
    if (on.ships && !OPT.mil) BOY.forEach((n, i) => b.push(['z:' + i, n, OPT.z[i] ? 'on' : '']));
    if (on.planes || on.ships) { const im = document.querySelector('#kitosHead img'); b.push(['k:kit', (im ? '<img src="' + im.src + '" alt="">' : '') + 'Kitos 1.6', 'kt']); }
    if (on.planes) b.push(['x:planes', 'Uçaklar ×', 'x']); if (on.ships) b.push(['x:ships', 'Gemiler ×', 'x']);
    if (on.stations) { for (const t of TABS) b.push(['t:' + t, S[t].n + (S[t].beta ? '<i>BETA</i>' : ''), t === ST.tab ? 'on' : '']); b.push(['x:stations', 'Kapat ×', 'x']); }
    bar.innerHTML = b.map(x => `<button type="button" data-a="${x[0]}" class="${x[2]}">${x[1]}</button>`).join(''); bar.classList.toggle('on', !!b.length); document.body.style.setProperty('--lvb', bar.offsetHeight + 'px');
    bar.querySelectorAll('button').forEach(e => { e.onclick = () => { const [a, k] = e.dataset.a.split(':'); if (a === 'x') return toggle(k); if (a === 'k') { if (window.GKKITOS) GKKITOS.ac(on.planes ? 'planes' : 'ships'); return; }
      if (a === 'm') { OPT.mil = OPT.mil ? 0 : 1; keepOpt(); if (sel && OPT.mil && !sel.mil) pick(null); bars(); redraw(); if (OPT.mil && layer && layer._map) { layer.draw(); const m = M(); const s1 = m.getSize(); if (!hits.some(h => h[0] > 20 && h[0] < s1.x - 100 && h[1] > 110 && h[1] < s1.y - 60)) { const A = active().flatMap(q => (D[q] || []).filter(p => p.mil)), c = m.getCenter(); if (A.length && A.length < 8) { const n = A.sort((p, q) => c.distanceTo([p.lat, p.lon]) - c.distanceTo([q.lat, q.lon]))[0]; m.flyTo([n.lat, n.lon], 6, { duration: 1 }); } else if (A.length && m.getZoom() > 3) m.flyTo(c, 3, { duration: .9 }); } } if (OPT.mil && ['planes', 'ships'].every(q => !on[q] || (D[q] && !D[q].some(p => p.mil)))) say('Şu an sinyali alınan askerî ' + (on.planes ? 'uçak' : 'gemi') + ' yok.'); return; }
      if (a === 'f') { if (!prem()) { say('Ülke bayrakları Premium ile açılır.'); try { openGakPremium(); } catch (_) {} return; } OPT.fl = OPT.fl ? 0 : 1; keepOpt(); bars(); redraw(); return; }
      if (a === 'z') { OPT.z[k] = OPT.z[k] ? 0 : 1; if (!OPT.z.some(Boolean)) OPT.z = [1, 1, 1]; keepOpt(); bars(); redraw(); return; } { ST.tab = k; pick(null); bars(); redraw(); load(k); } }; });
  }
  const busy = {}, last = {};
  function load(k, force) {
    if (busy[k] || (!force && D[k] && Date.now() - last[k] < S[k].ms)) return;
    if (S[k].near && M().getZoom() < 5) { D[k] = []; redraw(); say('Sensörleri görmek için bir bölgeye yakınlaş.'); return; }
    busy[k] = 1; if (!D[k]) say(S[k].n + ' yükleniyor…');
    S[k].get().then(a => { const id = sel && sel.id, open = sel && (D[k] || []).includes(sel); D[k] = a; last[k] = Date.now(); if (open) { const n = a.find(x => x.id === id); if (n) { sel = n; if (n.path) n._p = n.path(); show(true); } else pick(null); } if (!a.length) say(S[k].n + ': bu bölgede kayıt yok.'); if (k === 'planes' || k === 'ships') bars(); redraw(); })
      .catch(e => { console.warn('canlı', k, e && e.message || e); last[k] = Date.now() - S[k].ms + 25000; if (!D[k]) say(S[k].n + ' verisi şu an alınamadı, birazdan yeniden denenecek.'); })
      .then(() => { busy[k] = 0; });
  }
  function toggle(k) {
    if (!M()) return; ui(); on[k] = !on[k]; if (window.GKSTRAT) GKSTRAT.use(k, on[k]); try { if (on[k]) { GKHAZ._.world().catch(() => {}); GKHAZ._.vz(); } else if (window.GKKITOS) GKKITOS.kapat(k); } catch (_) {}
    if (!layer) layer = new (Lay())(); const a = active();
    if (a.length && !layer._map) layer.addTo(M()); if (!a.length && layer._map) M().removeLayer(layer);
    if (!on[k]) pick(null); bars(); redraw(); try { GKHAZ.mark(); } catch (_) {} a.forEach(x => load(x));
    clearInterval(tick);
    if (a.length) tick = setInterval(() => { if (document.hidden) return; const c = active(); for (const x of c) { if (S[x].fast) for (const o of D[x] || []) if (o.upd) o.upd(); load(x); } if (sel && sel.upd) show(); redraw(); }, 1000);
  }
  /* katman kartı görseli: kendi simgelerimizle */
  window.gkLiveThumb = k => {
    if (k === 'eco') { const c = document.createElement('canvas'); c.width = 264; c.height = 168; const g = c.getContext('2d'), G = g.createLinearGradient(0, 0, 264, 168); G.addColorStop(0, '#12343a'); G.addColorStop(1, '#0c1424'); g.fillStyle = G; g.fillRect(0, 0, 264, 168); const q = [['#45c8ff', 132, 26], ['#5fd38a', 202, 70], ['#ff5b45', 176, 142], ['#e2663a', 88, 142], ['#ffd23f', 62, 70]]; g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.5)'; for (const p of q) { g.beginPath(); g.moveTo(132, 88); g.lineTo(p[1], p[2]); g.stroke(); } for (const p of [['#fff', 132, 88, 24], ...q]) { g.beginPath(); g.arc(p[1], p[2], p[3] || 17, 0, 6.3); g.fillStyle = p[0]; g.fill(); } return c; }
    if (k === 'current' || k === 'snowd') return previewCanvas(k, k === 'current' ? 4 : 2.2);
    if (k === 'jeo' || k === 'op') { const c = document.createElement('canvas'); c.width = 264; c.height = 168; const g = c.getContext('2d'), G = g.createLinearGradient(0, 0, 264, 168); G.addColorStop(0, k === 'jeo' ? '#3a1218' : '#2b2410'); G.addColorStop(1, '#0c1424'); g.fillStyle = G; g.fillRect(0, 0, 264, 168); g.lineCap = 'round';
      if (k === 'jeo') { for (const [a, b, d, e, q, w] of [[44, 118, 214, 104, '#d23c33', 7], [80, 52, 214, 104, '#df6a2e', 5], [44, 118, 128, 140, '#cf9235', 4]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo((a + d) / 2, Math.min(b, e) - 46, d, e); g.lineWidth = w; g.strokeStyle = q; g.stroke(); } for (const [x, y] of [[44, 118], [214, 104], [80, 52], [128, 140]]) { g.beginPath(); g.arc(x, y, 8, 0, 6.3); g.fillStyle = '#fff'; g.fill(); } }
      else { g.fillStyle = '#e9e9e9'; g.fillRect(24, 134, 128, 12); g.fillStyle = '#a30d0d'; g.fillRect(152, 134, 88, 12); g.fillStyle = '#d99100'; g.fillRect(147, 124, 11, 32); g.drawImage(sprite('p', '#ffb01f', 62, 1), 52, 8, 118, 118); g.drawImage(sprite('p', '#dbe8f7', 250, 1), 168, 28, 66, 66); } return c; }
    if (k === 'quake' || k === 'virus') { const c = document.createElement('canvas'); c.width = 264; c.height = 168; const g = c.getContext('2d'); g.fillStyle = k === 'quake' ? '#2a1a1c' : '#1d1630'; g.fillRect(0, 0, 264, 168);
      if (k === 'quake') { for (let i = 1; i < 6; i++) { g.beginPath(); g.arc(132, 84, i * 20, 0, 6.3); g.lineWidth = 5; g.strokeStyle = 'rgba(255,' + (60 + i * 28) + ',60,' + (1 - i * .16) + ')'; g.stroke(); } g.beginPath(); g.arc(132, 84, 11, 0, 6.3); g.fillStyle = '#ff3b3b'; g.fill(); }
      else { const f = [['M12 1.8 17 4.7v5.7l-5 2.9-5-2.9V4.7Z', 1], ['M7 4.7l5 2.9 5-2.9M12 7.6v5.7M7 10.4l5-2.8 5 2.8', 0], ['M12 13.3v5M8.7 18.3h6.6M8.7 18.3 6 15.4 3.2 21.6M15.3 18.3 18 15.4l2.8 6.2M10.5 18.3 9.3 22.2M13.5 18.3l1.2 3.900', 0]]; g.lineCap = g.lineJoin = 'round'; for (const [x, y, k2, a] of [[36, 34, 2.6, .28], [190, 78, 3, .34], [66, 12, 5.9, 1]]) { g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(k2, k2); f.forEach((q, n) => { const p = new Path2D(q[0]); if (q[1]) { g.fillStyle = '#e2663a'; g.fill(p); } g.lineWidth = n === 1 ? .7 : 1.25; g.strokeStyle = n === 1 ? '#1d1630' : '#ffb199'; g.stroke(p); }); g.restore(); } } return c; }
    const c = document.createElement('canvas'); c.width = 264; c.height = 168; const g = c.getContext('2d'), G = g.createLinearGradient(0, 0, 264, 168); G.addColorStop(0, k === 'ships' ? '#0d3a5c' : '#1a2740'); G.addColorStop(1, k === 'ships' ? '#0a2238' : '#0d1626'); g.fillStyle = G; g.fillRect(0, 0, 264, 168);
    const P = k === 'planes' ? [['p', '#45c8ff', 45, 132, 84, 66], ['p', '#ffe14d', 120, 46, 40, 34], ['p', '#d77bff', 300, 214, 44, 34], ['p', '#6fe06a', 20, 60, 128, 34], ['p', '#7d8bff', 250, 212, 130, 30]] : k === 'ships' ? [['s', '#5fd38a', 60, 132, 84, 66], ['s', '#ff7d6b', 200, 52, 44, 36], ['s', '#5aa9ff', 320, 214, 50, 34], ['s', '#ffb35c', 100, 206, 130, 32]] : [['l', '#62d47c', 0, 60, 52, 44], ['b', '#ffcf3f', 0, 132, 60, 54], ['u', '#4fe0c0', 0, 206, 48, 56], ['r', '#ff5c7a', 0, 60, 118, 50], ['k', '#7fd4ff', 0, 134, 124, 50], ['p', '#45c8ff', 45, 206, 120, 50]];
    for (const p of P) g.drawImage(sprite(p[0], p[1], p[2], 1), p[3] - p[5] * 1.2, p[4] - p[5] * 1.2, p[5] * 2.4, p[5] * 2.4); return c;
  };
  window.GKLIVE = { on, toggle, _: { D, S, OPT, FC, redraw, hexCc, get sel() { return sel; } } };
})();
