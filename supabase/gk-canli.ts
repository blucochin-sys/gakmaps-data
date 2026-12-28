// GakMaps canlı veri: GitHub'dan ve bilgisayardan bağımsız çalışır (Supabase Edge Function adı: gk-canli).
// Zamanlayıcı pg_cron'dur. Çıktılar herkese açık "canli" depolama kovasına yazılır.
//   ?p=a , b , c : dünyadaki uçaklar, tiplerine göre üç bölüm (adsb.lol, ODbL) -> ucak-a.json, ucak-b.json, ucak-c.json (her biri 10 dakikada bir)
//   ?p=jeo      : GDELT 2.0 olay kayıtlarından ülke çiftleri gerginliği -> jeo.json                (3 saatte bir)
// Dışarıdan çağrılsa bile son çalışmadan beri yeterli süre geçmediyse hiçbir şey yapmaz.
const U = Deno.env.get("SUPABASE_URL")!, K = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: K, authorization: "Bearer " + K, "content-type": "application/json" };
const UA = { "user-agent": "gakmaps-data/1.0 (+https://gakmap.online)" };
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sn = () => Math.floor(Date.now() / 1000);

async function oku(k: string): Promise<any> {
  const r = await fetch(`${U}/rest/v1/gk_canli?k=eq.${encodeURIComponent(k)}&select=d`, { headers: H });
  if (!r.ok) throw new Error("oku " + k + " " + r.status + " " + (await r.text()).slice(0, 200));
  return (await r.json())[0]?.d ?? null;
}
async function yazSatir(R: { k: string; d: unknown }[]) {
  const r = await fetch(`${U}/rest/v1/gk_canli?on_conflict=k`, { method: "POST", headers: { ...H, prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(R.map((x) => ({ ...x, t: new Date().toISOString() }))) });
  if (!r.ok) throw new Error("yaz " + r.status + " " + (await r.text()).slice(0, 200));
  await r.body?.cancel();
}
async function kilit(k: string, dk: number): Promise<boolean> {          // tek satırlık atomik kilit: süre dolmadıysa çalışmaz
  const s = new Date(Date.now() - dk * 60000).toISOString();
  const r = await fetch(`${U}/rest/v1/gk_canli?k=eq.kilit-${k}&t=lt.${s}`, { method: "PATCH", headers: { ...H, prefer: "return=representation" }, body: JSON.stringify({ t: new Date().toISOString() }) });
  const j = await r.json();
  if (!r.ok) throw new Error("kilit " + JSON.stringify(j).slice(0, 200));
  return j.length > 0;
}
async function depo(ad: string, o: unknown) {
  const r = await fetch(`${U}/storage/v1/object/canli/${ad}`, { method: "POST", headers: { apikey: K, authorization: "Bearer " + K, "content-type": "application/json", "x-upsert": "true", "cache-control": "max-age=60" }, body: JSON.stringify(o) });
  if (!r.ok) throw new Error("depo " + ad + " " + r.status + " " + (await r.text()).slice(0, 200));
  await r.body?.cancel();
}

/* ---------------------------------------------------------------- uçaklar */
// Uçak tipine göre istek: tek yanıtta o tipin dünyadaki bütün uçakları gelir (okyanuslar dahil). Sık tipler başta.
const TIP = "B738 A320 A21N B38M A20N A321 A319 BCS3 B789 E75L A359 B77W A333 B788 B737 B739 E190 B763 B39M B77L CRJ9 E295 AT76 B772 PC12 CRJ7 A339 A388 A332 B78X E195 A35K E170 E55P B752 EC45 C56X EC35 B712 BCS1 DH8D C68A B748 CL35 E550 P28A P208 C208 CL60 C172 SR22 B744 A139 CRJX E145 GLEX E35L AT75 BE20 PC24 AS50 B764 CRJ2 GLF6 BE40 C25A B407 B773 A169 GLF5 E45X B350 C25B B753 SU95 GLF4 B734 GL7T F2TH H25B B190 DA42 S22T C680".split(" ");
async function ucak(p: "a" | "b" | "c") {
  const t0 = Date.now(), C = TIP.filter((_, i) => i % 3 === "abc".indexOf(p)), ac = new Map<string, unknown[]>(), ask = new Set<string>();
  let hata = 0, istek = 0; const son: string[] = [];
  const al = async (u: string, mil: boolean): Promise<boolean> => {
    istek++;
    try {
      const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) });
      if (!r.ok) { son.push(String(r.status)); await r.body?.cancel(); return false; }
      const j = await r.json(), now = (j.now ?? Date.now()) / 1000;
      for (const a of j.ac ?? []) {
        const h = String(a.hex).replace("~", ""); if (mil) ask.add(h);
        if (a.lat == null || a.lon == null || (a.seen_pos ?? 0) > 240) continue;
        const al2 = a.alt_baro === "ground" ? 0 : typeof a.alt_baro === "number" ? a.alt_baro : a.alt_geom ?? -1;
        const x: unknown[] = [h, String(a.flight ?? "").trim(), a.r ?? "", a.t ?? "", +a.lat.toFixed(4), +a.lon.toFixed(4), Math.trunc(al2), Math.round(a.gs ?? 0), Math.round(a.track ?? a.true_heading ?? 0), Math.trunc(a.baro_rate ?? 0), Math.trunc(now - (a.seen_pos ?? 0))];
        if ((a.dbFlags ?? 0) & 1 || ask.has(h)) x.push(1);
        ac.set(h, x);
      }
      return true;
    } catch (e) { son.push(String(e).slice(0, 60)); return false; }
  };
  const Q: { u: string; m: boolean; n: number }[] = [...(p === "a" ? [{ u: "https://api.adsb.lol/v2/mil", m: true, n: 0 }] : []), ...C.map((x) => ({ u: "https://api.adsb.lol/v2/type/" + x, m: false, n: 0 }))];
  const yaz = async () => { if (ac.size < 60) throw new Error(`çok az uçak ${ac.size} istek ${istek} ${son.slice(-4).join(" | ")}`); await depo(`ucak-${p}.json`, { t: sn(), src: "adsb.lol (ODbL)", ask: ask.size, istek, hata, sure: Math.round((Date.now() - t0) / 1000), ac: [...ac.values()] }); };
  let ara = 1500, ara1 = 0; const kos: Promise<void>[] = [];
  while (Date.now() - t0 < 126000) {                                      // istekler sırayla başlar, yanıt beklenirken sıradaki yola çıkar
    if (!ara1 && Date.now() - t0 > 72000 && ac.size > 200) { ara1 = 1; await yaz(); }     // ara kayıt: iş yarıda kesilirse eldeki veri yayında kalır
    const q = Q.shift();
    if (!q) { if (!kos.length) break; await Promise.all(kos.splice(0)); if (!Q.length) break; continue; }
    const is = al(q.u, q.m).then((ok) => { if (ok) { ara = Math.max(900, ara * .92); return; } ara = Math.min(5000, ara * 1.35); if (++q.n < 6) Q.splice(Math.min(Q.length, 3), 0, q); else hata++; });
    if (q.m) await is; else kos.push(is);
    await bekle(ara);
  }
  await Promise.race([Promise.all(kos), bekle(6000)]);
  hata += Q.length;
  await yaz();
  return { n: ac.size, ask: ask.size, istek, hata, sure: Math.round((Date.now() - t0) / 1000), kalan: Q.map((q) => q.u.slice(-4)), son: son.slice(-3) };
}

/* ---------------------------------------------------------------- jeopolitik */
const ISO: Record<string, string> = {"AFG":"AF","ALB":"AL","DZA":"DZ","AGO":"AO","ARG":"AR","ARM":"AM","AUS":"AU","AUT":"AT","AZE":"AZ","BHR":"BH","BGD":"BD","BLR":"BY","BEL":"BE","BEN":"BJ","BOL":"BO","BIH":"BA","BWA":"BW","BRA":"BR","BGR":"BG","BFA":"BF","BDI":"BI","KHM":"KH","CMR":"CM","CAN":"CA","CAF":"CF","TCD":"TD","CHL":"CL","CHN":"CN","COL":"CO","COD":"CD","COG":"CG","CRI":"CR","CIV":"CI","HRV":"HR","CUB":"CU","CYP":"CY","CZE":"CZ","DNK":"DK","DJI":"DJ","DOM":"DO","ECU":"EC","EGY":"EG","SLV":"SV","ERI":"ER","EST":"EE","ETH":"ET","FIN":"FI","FRA":"FR","GAB":"GA","GMB":"GM","GEO":"GE","DEU":"DE","GHA":"GH","GRC":"GR","GTM":"GT","GIN":"GN","GUY":"GY","HTI":"HT","HND":"HN","HUN":"HU","ISL":"IS","IND":"IN","IDN":"ID","IRN":"IR","IRQ":"IQ","IRL":"IE","ISR":"IL","ITA":"IT","JAM":"JM","JPN":"JP","JOR":"JO","KAZ":"KZ","KEN":"KE","PRK":"KP","KOR":"KR","KWT":"KW","KGZ":"KG","LAO":"LA","LVA":"LV","LBN":"LB","LBR":"LR","LBY":"LY","LTU":"LT","MDG":"MG","MWI":"MW","MYS":"MY","MLI":"ML","MRT":"MR","MEX":"MX","MDA":"MD","MNG":"MN","MNE":"ME","MAR":"MA","MOZ":"MZ","MMR":"MM","NAM":"NA","NPL":"NP","NLD":"NL","NZL":"NZ","NIC":"NI","NER":"NE","NGA":"NG","MKD":"MK","NOR":"NO","OMN":"OM","PAK":"PK","PSE":"PS","PAN":"PA","PNG":"PG","PRY":"PY","PER":"PE","PHL":"PH","POL":"PL","PRT":"PT","QAT":"QA","ROM":"RO","ROU":"RO","RUS":"RU","RWA":"RW","SAU":"SA","SEN":"SN","SRB":"RS","SLE":"SL","SGP":"SG","SVK":"SK","SVN":"SI","SOM":"SO","ZAF":"ZA","SSD":"SS","ESP":"ES","LKA":"LK","SDN":"SD","SWE":"SE","CHE":"CH","SYR":"SY","TWN":"TW","TJK":"TJ","TZA":"TZ","THA":"TH","TGO":"TG","TUN":"TN","TUR":"TR","TKM":"TM","UGA":"UG","UKR":"UA","ARE":"AE","GBR":"GB","USA":"US","URY":"UY","UZB":"UZ","VEN":"VE","VNM":"VN","YEM":"YE","ZMB":"ZM","ZWE":"ZW"};
const CNT: Record<string, string> = {"AF":"afghanistan","AL":"albania","DZ":"algeria","AO":"angola","AR":"argentina","AM":"armenia","AU":"australia","AT":"austria","AZ":"azerbaijan","BH":"bahrain","BD":"bangladesh","BY":"belarus","BE":"belgium","BJ":"benin","BO":"bolivia","BA":"bosnia","BW":"botswana","BR":"brazil","BG":"bulgaria","BF":"burkina faso","BI":"burundi","KH":"cambodia","CM":"cameroon","CA":"canada","CF":"central african republic","TD":"chad","CL":"chile","CN":"china","CO":"colombia","CD":"congo","CG":"congo","CR":"costa rica","CI":"ivory coast","HR":"croatia","CU":"cuba","CY":"cyprus","CZ":"czech","DK":"denmark","DJ":"djibouti","DO":"dominican republic","EC":"ecuador","EG":"egypt","SV":"el salvador","ER":"eritrea","EE":"estonia","ET":"ethiopia","FI":"finland","FR":"france","GA":"gabon","GM":"gambia","GE":"georgia","DE":"germany","GH":"ghana","GR":"greece","GT":"guatemala","GN":"guinea","GY":"guyana","HT":"haiti","HN":"honduras","HU":"hungary","IS":"iceland","IN":"india","ID":"indonesia","IR":"iran","IQ":"iraq","IE":"ireland","IL":"israel","IT":"italy","JM":"jamaica","JP":"japan","JO":"jordan","KZ":"kazakhstan","KE":"kenya","KP":"north korea","KR":"south korea","KW":"kuwait","KG":"kyrgyzstan","LA":"laos","LV":"latvia","LB":"lebanon","LR":"liberia","LY":"libya","LT":"lithuania","MG":"madagascar","MW":"malawi","MY":"malaysia","ML":"mali","MR":"mauritania","MX":"mexico","MD":"moldova","MN":"mongolia","ME":"montenegro","MA":"morocco","MZ":"mozambique","MM":"myanmar","NA":"namibia","NP":"nepal","NL":"netherlands","NZ":"new zealand","NI":"nicaragua","NE":"niger","NG":"nigeria","MK":"north macedonia","NO":"norway","OM":"oman","PK":"pakistan","PS":"palestinian","PA":"panama","PG":"papua new guinea","PY":"paraguay","PE":"peru","PH":"philippines","PL":"poland","PT":"portugal","QA":"qatar","RO":"romania","RU":"russia","RW":"rwanda","SA":"saudi arabia","SN":"senegal","RS":"serbia","SL":"sierra leone","SG":"singapore","SK":"slovakia","SI":"slovenia","SO":"somalia","ZA":"south africa","SS":"south sudan","ES":"spain","LK":"sri lanka","SD":"sudan","SE":"sweden","CH":"switzerland","SY":"syria","TW":"taiwan","TJ":"tajikistan","TZ":"tanzania","TH":"thailand","TG":"togo","TN":"tunisia","TR":"turkey","TM":"turkmenistan","UG":"uganda","UA":"ukraine","AE":"uae","GB":"britain","US":"united states","UY":"uruguay","UZ":"uzbekistan","VE":"venezuela","VN":"vietnam","YE":"yemen","ZM":"zambia","ZW":"zimbabwe"};
const KOK: Record<string, string> = {"RU":"rus|moskova|putin|kremlin|russia|moscow","UA":"ukrayna|kiev|zelensk|ukrain|kyiv","IL":"israil|i̇srail|ısrail|netanyahu|tel aviv|israel","IR":"iran|i̇ran|ıran|tahran|hamaney|tehran","PS":"filistin|gazze|hamas|batı şeria|gaza|palestin|west bank","US":"abd|amerika|trump|washington|beyaz saray|pentagon|u\\.?s\\.?[^a-z]|united states|america","TR":"türk|ankara|erdoğan|turk|erdogan","SY":"suriye|şam|syria|damascus","LB":"lübnan|hizbullah|beyrut|leban|hezbollah|beirut","IQ":"irak|ırak|bağdat|iraq|baghdad","CN":"çin|pekin|china|chinese|beijing","TW":"tayvan|taiwan|taipei","JP":"japon|tokyo|japan","KP":"kuzey kore|kim jong|north korea|pyongyang","KR":"güney kore|seul|south korea|seoul","GR":"yunan|atina|miçotakis|greek|greece|athens","CY":"kıbrıs|rum |cypr","SA":"suudi|riyad|saudi|riyadh","YE":"yemen|husi|houthi","AE":"bae[^a-z]|birleşik arap|dubai|abu dabi|uae|emirat","KW":"kuveyt|kuwait","QA":"katar|doha|qatar","FI":"finland|helsinki|finnish|finn","PL":"polonya|varşova|poland|polish|warsaw","GB":"ingilt|i̇ngilt|ıngilt|britanya|londra|britain|british|uk[^a-z]|london","FR":"fransa|fransız|paris|macron|france|french","DE":"alman|berlin|merz|german","CU":"küba|havana|cuba","VE":"venezu|maduro|karakas|caracas","AF":"afgan|taliban|kabil|kabul","PK":"pakistan|islamabad|i̇slamabad","IN":"hindistan|hint|modi|yeni delhi|india|delhi","AM":"ermeni|erivan|paşinyan|armenia|yerevan","AZ":"azerbaycan|bakü|aliyev|azerbaij|baku","RS":"sırbistan|sırp|belgrad|vucic|vuçiç|serbia","XK":"kosova|kosovo","SD":"sudan|hartum|khartoum|rsf","ET":"etiyopya|ethiop|addis","ER":"eritre","EG":"mısır|kahire|sisi|egypt|cairo","LY":"libya|trablus|hafter","CO":"kolombiya|bogota|petro|colombia","MX":"meksika|mexic","CA":"kanada|canad|carney","CD":"kongo|m23|congo|goma|drc","RW":"ruanda|rwanda|kigali","SO":"somali","EE":"eston","LT":"litvanya|lithuan","LV":"letonya|latvia","BY":"belarus|lukaşenko|minsk","MD":"moldova","RO":"romanya|romania","BG":"bulgar","ES":"ispanya|i̇spanya|spain|spanish|madrid","IT":"italya|i̇talya|ital","DK":"danimarka|grönland|denmark|danish|greenland","NG":"nijerya|nigeria","TD":"çad|chad","NE":"nijer|niger","JO":"ürdün|amman|jordan","SE":"isveç|i̇sveç|swed","NO":"norveç|norw","AU":"avustralya|austral","BR":"brezilya|brazil","PA":"panama","KZ":"kazak","GE":"gürcistan|tiflis|georgia"};
const GER = new RegExp("attack|strike|missile|drone|troop|soldier|militar|war[^a-z]|warn|threat|sanction|tension|border|nuclear|weapon|navy|warship|hezbollah|houthi|ceasefire|truce|tariff|embassy|ambassador|condemn|killed|sabotage|airspace|saldır|füze|iha|siha|asker|savaş|tehdit|yaptırım|gerilim|gerginlik|sınır|nükleer|kınad|ateşkes|gemi|büyükelçi|çatışma");
const AG: Record<string, number> = { "10": .5, "11": .6, "12": .4, "13": 1.2, "14": .3, "15": 1.5, "16": 1, "17": .6, "18": 2, "19": 2, "20": 3 };
// q, w, olay kodu sayıları, yerler, haber adresleri
type Cift = [number[], number[], Record<string, number>, Record<string, [number, number, number]>, Record<string, number>?];
type Gun = { p: Record<string, Cift>; g: Record<string, [number, number, number]> };

async function zipOku(b: Uint8Array): Promise<string> {                  // tek dosyalık zip
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = b.length - 22; while (e > 0 && d.getUint32(e, true) !== 0x06054b50) e--;
  const c = d.getUint32(e + 16, true), boy = d.getUint32(c + 20, true), l = d.getUint32(c + 42, true), s = l + 30 + d.getUint16(l + 26, true) + d.getUint16(l + 28, true);
  return await new Response(new Blob([b.subarray(s, s + boy) as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
}
function isle(txt: string, A: Record<string, Gun>, gun: string): number {
  const G = A[gun] ??= { p: {}, g: {} }; let n = 0;
  for (const ln of txt.split("\n")) {
    const p = ln.split("\t"); if (p.length < 61) continue; n++;
    const a = ISO[p[7]], b = ISO[p[17]], i = +p[29] - 1, art = +p[33]; if (!(i >= 0 && i < 4) || !Number.isFinite(art)) continue;
    const w = 1 + Math.log(Math.max(1, art)), yer = (p[51] === "3" || p[51] === "4") && p[56] && p[57];
    if (a && b && a !== b) {
      const e = G.p[[a, b].sort().join("-")] ??= [[0, 0, 0, 0], [0, 0, 0, 0], {}, {}, {}]; e[4] ??= {};
      e[0][i]++; e[1][i] = +(e[1][i] + w).toFixed(1);
      if (i >= 2) { e[2][p[28]] = (e[2][p[28]] ?? 0) + 1; const u = p[60].trim(); if (u.startsWith("http")) e[4][u] = Math.max(e[4][u] ?? 0, art); }
      if (i === 3 && yer) { const o = e[3][p[52]] ??= [0, +(+p[56]).toFixed(2), +(+p[57]).toFixed(2)]; o[0]++; }
    }
    if (i === 3 && (p[28] === "18" || p[28] === "19" || p[28] === "20") && yer) { const o = G.g[p[52]] ??= [0, +(+p[56]).toFixed(2), +(+p[57]).toFixed(2)]; o[0] = +(o[0] + w).toFixed(1); }
  }
  return n;
}
const tem = (t: string) => t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&(amp|quot|apos|lt|gt|nbsp|rsquo|lsquo|ldquo|rdquo|ndash|mdash|hellip);/g, (_, n) => (({ amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…" }) as Record<string, string>)[n]).replace(/\s+/g, " ").replace(/\s+([,.!?:;…)%])/g, "$1").trim();
function ilgi(t: string, k: string): number {
  const s = t.replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase() + " " + t.toLowerCase();
  return k.split("-").filter((x) => new RegExp("(^|[^a-zçğıöşü])(" + (KOK[x] ?? (CNT[x] ?? "zzz").slice(0, Math.max(4, (CNT[x] ?? "zzz").length - 1))) + ")").test(s)).length;
}
async function jeo() {
  const bugun = new Date().toISOString().slice(0, 10), M = (await oku("jeo-meta")) ?? { son: 0, h: {} };
  const r0 = await fetch(`${U}/rest/v1/gk_canli?k=like.g:*&select=k,d&order=k.asc`, { headers: H }); if (!r0.ok) throw new Error("günler " + r0.status);
  const A: Record<string, Gun> = {}; for (const x of await r0.json()) A[x.k.slice(2)] = x.d;
  // 15 dakikalık yeni dosyalar
  let t = M.son ? M.son + 900 : Math.floor(Date.parse(bugun + "T00:00:00Z") / 1000), n = 0, dosya = 0; const son = Math.floor((sn() - 600) / 900) * 900, deg = new Set<string>();
  t = Math.max(t, son - 86400 * 2);
  while (t <= son && dosya < 48) {
    const L: number[] = []; while (t <= son && L.length < 6) { L.push(t); t += 900; }
    const R = await Promise.all(L.map(async (q) => { const ad = new Date(q * 1000).toISOString().replace(/\D/g, "").slice(0, 14); try { const r = await fetch(`http://data.gdeltproject.org/gdeltv2/${ad}.export.CSV.zip`, { headers: UA, signal: AbortSignal.timeout(20000) }); if (!r.ok) { await r.body?.cancel(); return null; } return await zipOku(new Uint8Array(await r.arrayBuffer())); } catch (_) { return null; } }));
    R.forEach((x, i) => { dosya++; if (x) { const g = new Date(L[i] * 1000).toISOString().slice(0, 10); n += isle(x, A, g); deg.add(g); M.son = L[i]; } });
  }
  const buda = (g: Gun, son2: boolean) => {                              // satırlar küçük kalsın
    for (const k in g.p) { const e = g.p[k]; e[3] = Object.fromEntries(Object.entries(e[3]).sort((x, y) => y[1][0] - x[1][0]).slice(0, 8)); if (son2) e[4] = Object.fromEntries(Object.entries(e[4] ?? {}).sort((x, y) => y[1] - x[1]).slice(0, 14)); else { e.length = 4; if (e[0].reduce((x, y) => x + y) < 4) delete g.p[k]; } }
    g.g = Object.fromEntries(Object.entries(g.g).sort((x, y) => y[1][0] - x[1][0]).slice(0, 200));
  };
  let D = Object.keys(A).sort(); const at = D.slice(0, -31); D = D.slice(-31); if (D.length < 7) throw new Error("gün az " + D.length);
  for (const g of deg) buda(A[g], true);
  const eskiUrl = D.slice(0, -2).filter((g) => Object.values(A[g].p).some((e) => e.length > 4)); for (const g of eskiUrl) buda(A[g], false);

  const skor = (k: string, ds: string[]): number => {
    const w = [0, 0, 0, 0]; let ag = 0; ds.slice().reverse().forEach((d, j) => { const v = A[d].p[k]; if (!v) return; const f = Math.pow(.86, j); for (let i = 0; i < 4; i++) w[i] += v[1][i] * f; for (const c in v[2]) ag += v[2][c] * (AG[c] ?? 0); });
    const con = w[2] + 2.2 * w[3], coo = w[0] * .5 + w[1]; return con + coo < 1 ? 0 : Math.min(100, 106 * Math.pow(con / (con + coo), .7) * Math.min(1, Math.log10(1 + ag) / 3.6));
  };
  const ISCI = new Set("PH NP BD LK IN PK ET KE TH".split(" ")), KOR = new Set("SA KW QA AE BH OM IL JO LB".split(" ")), KAR = new Set(["NE-NG", "GE-US", "CD-CG", "GN-GW", "IE-GB", "GB-IE"]);
  const gur = (k: string) => { const [a, b] = k.split("-"); return KAR.has(k) || (ISCI.has(a) && KOR.has(b)) || (ISCI.has(b) && KOR.has(a)); };
  const d7 = D.slice(-7), top = (k: string) => d7.reduce((x, d) => x + (A[d].p[k]?.[0].reduce((y, z) => y + z) ?? 0), 0), keys = new Set<string>(); for (const d of d7) for (const k in A[d].p) if (!gur(k)) keys.add(k);
  const S: [number, string][] = []; for (const k of keys) { const m = top(k), tr = k.split("-").includes("TR"); if (m < (tr ? 25 : 60)) continue; const s = skor(k, d7); if ((m >= 60 && s > 12) || (tr && s > 10)) S.push([s, k]); }
  S.sort((x, y) => y[0] - x[0]); const sec = S.slice(0, 32), tr = (x: [number, string]) => x[1].split("-").includes("TR"); sec.push(...S.slice(32).filter(tr).slice(0, Math.max(0, 6 - sec.filter(tr).length)));
  const C = sec.map(([s, k]) => {
    const ser: number[] = []; for (let i = Math.max(0, D.length - 30); i < D.length; i++) ser.push(Math.round(skor(k, D.slice(Math.max(0, i - 6), i + 1))));
    const q = [0, 0, 0, 0], kod: Record<string, number> = {}, yer: Record<string, [number, number, number]> = {};
    for (const d of d7) { const v = A[d].p[k]; if (!v) continue; v[0].forEach((x, i) => q[i] += x); for (const c in v[2]) kod[c] = (kod[c] ?? 0) + v[2][c]; for (const m in v[3]) { const o = yer[m] ??= [0, v[3][m][1], v[3][m][2]]; o[0] += v[3][m][0]; } }
    return { k, s: Math.round(s), ser, q, gun: D.slice(-14).map((d) => { const v = A[d].p[k]; return v ? [v[0][0] + v[0][1], v[0][2] + v[0][3]] : [0, 0]; }), kod: Object.fromEntries(Object.entries(kod).sort((x, y) => y[1] - x[1]).slice(0, 6)), yer: Object.entries(yer).sort((x, y) => y[1][0] - x[1][0]).slice(0, 5).map(([m, v]) => [m, ...v]), h: [] as string[][] };
  });
  // haber başlıkları: olay kaydının kendi adreslerinden, sayfanın kendi başlığı
  const lim = new Date(Date.now() - 4 * 864e5).toISOString().slice(0, 10).replace(/-/g, ""), isl: { c: typeof C[0]; u: string; d: string }[] = [], gor: Record<string, string> = M.b ?? {}, yeniB: Record<string, string> = {};
  for (const c of C) { c.h = (M.h[c.k] ?? []).filter((h: string[]) => h[3] >= lim); let m = 0; for (const d of D.slice(-2).reverse()) for (const u of Object.entries(A[d].p[c.k]?.[4] ?? {}).sort((x, y) => y[1] - x[1]).map((x) => x[0])) { if (m >= 7) break; m++; isl.push({ c, u, d }); } }
  const son1 = Date.now() + 55000; const cek = async () => { for (let x; (x = isl.shift());) { let b = gor[x.u]; if (b === undefined) { if (Date.now() > son1) continue; b = ""; try { const r = await fetch(x.u, { headers: UA, signal: AbortSignal.timeout(7000) }); if (r.ok && r.body) { const rd = r.body.getReader(), dc = new TextDecoder(); let s = ""; while (s.length < 90000) { const { done, value } = await rd.read(); if (done) break; s += dc.decode(value, { stream: true }); if (/<\/title>/i.test(s) && (s.length > 40000 || /og:title/.test(s))) break; } rd.cancel().catch(() => {}); const m = /<meta[^>]+property=["']og:title["'][^>]*content=(?:"([^">]{15,300})"|'([^'>]{15,300})')/i.exec(s), t2 = /<title[^>]*>([^<]{15,300})/i.exec(s); b = tem(m ? m[1] ?? m[2] : t2 ? t2[1] : "").replace(/\s+[|–—-]\s+[^|–—-]{2,34}$/, "").slice(0, 170); } else await r.body?.cancel(); } catch (_) { /* erişilemeyen sayfa */ } } yeniB[x.u] = b; let dom = ""; try { dom = new URL(x.u).hostname.replace("www.", ""); } catch (_) { continue; } const ay = b.length < 22 ? 0 : ilgi(b, x.c.k); if (!ay || (ay === 1 && !GER.test(b.toLowerCase())) || x.c.h.some((h) => h[2] === dom || h[0].toLowerCase().slice(0, 28) === b.toLowerCase().slice(0, 28))) continue; x.c.h.push([b, x.u, dom, x.d.replace(/-/g, "")]); } };
  await Promise.all(Array.from({ length: 10 }, cek));
  for (const c of C) c.h = c.h.sort((x, y) => +y[3] - +x[3] || ilgi(y[0], c.k) - ilgi(x[0], c.k)).slice(0, 6);
  const G: Record<string, [number, number, number]> = {}; for (const d of D.slice(-5)) for (const m in A[d].g) { const o = G[m] ??= [0, 0, 0]; o[0] += A[d].g[m][0]; o[1] = A[d].g[m][1]; o[2] = A[d].g[m][2]; }
  const sic = Object.entries(G).sort((x, y) => y[1][0] - x[1][0]).slice(0, 70).map(([m, v]) => [m, Math.round(v[0]), v[1], v[2]]);
  await depo("jeo.json", { t: sn(), gun: D[D.length - 1], gunler: D.slice(-30), c: C, sic });
  await yazSatir([...new Set([...deg, ...eskiUrl])].filter((g) => D.includes(g)).map((g) => ({ k: "g:" + g, d: A[g] })).concat([{ k: "jeo-meta", d: { son: M.son, h: Object.fromEntries(C.map((c) => [c.k, c.h])), b: yeniB } } as any]));
  for (const g of at) await fetch(`${U}/rest/v1/gk_canli?k=eq.g:${g}`, { method: "DELETE", headers: H }).then((r) => r.body?.cancel());
  return { dosya, olay: n, son: new Date(M.son * 1000).toISOString(), gun: D.length, haberli: C.filter((c) => c.h.length).length, ilk: C.slice(0, 8).map((c) => c.k + " " + c.s).join(", ") };
}
async function tohum() {                                                  // bir kez: önceki 30 günün günlük özetleri
  const j = await (await fetch("https://raw.githubusercontent.com/blucochin-sys/gakmaps-data/ek-data/jeo-gun.json")).json(), bugun = new Date().toISOString().slice(0, 10);
  const R = Object.keys(j).filter((d) => d < bugun).map((d) => ({ k: "g:" + d, d: { p: Object.fromEntries(Object.entries(j[d].p as Record<string, any[]>).map(([k, v]) => [k, v.slice(0, 4)])), g: j[d].g } }));
  for (let i = 0; i < R.length; i += 8) await yazSatir(R.slice(i, i + 8)); return { gun: R.length };
}

const IS: Record<string, [number, () => Promise<unknown>]> = { a: [8.5, () => ucak("a")], b: [8.5, () => ucak("b")], c: [8.5, () => ucak("c")], jeo: [100, jeo], tohum: [1e6, tohum], kur: [1, async () => { await yazSatir([{ k: "anahtar", d: { v: Deno.env.get("SUPABASE_ANON_KEY") ?? "" } }]); return (Deno.env.get("SUPABASE_ANON_KEY") ?? "").length; }] };
Deno.serve((q: Request) => {                                            // JWT denetimi açık kalır; zamanlayıcı genel (anon) anahtarı ?p=kur ile yazılan satırdan okur
  const p = new URL(q.url).searchParams.get("p") ?? "", i = IS[p]; if (!i) return new Response("yok", { status: 404 });
  const is = (async () => {
    if (!await kilit(p, i[0])) return "erken";
    try { const o = await i[1](); await yazSatir([{ k: "durum-" + p, d: { ok: 1, o } }]); return o; } catch (e) { console.error(p, e); await yazSatir([{ k: "durum-" + p, d: { ok: 0, e: String((e as Error)?.stack ?? e).slice(0, 600) } }]); throw e; }
  })();
  // @ts-ignore Supabase çalışma ortamı
  EdgeRuntime.waitUntil(is.catch(() => {}));
  return new Response("tamam", { status: 202 });
});
