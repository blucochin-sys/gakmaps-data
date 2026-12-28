#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps ek veri (ek-data dalı), günde bir çalışır.
  jeo.json   : GDELT 1.0 olay kayıtları ve GDELT DOC haberleri; ülke çiftleri arası gerginlik (son 30 gün) ve sıcak noktalar
  v27.json   : 2027 grip / RSV / COVID-19 haftalık senaryoları; WHO FluNet ve ECDC geçmiş sezonlarından (hafif, beklenen, ağır)
  gemi-*.json: iki geçmiş gün için gemi konumları (NOAA AIS, Hürmüz Sentinel-1 gemi veri seti CC BY 4.0, ICOADS gözlem gemileri); bir kez üretilir
Bir bölüm hata verirse önceki dosyası korunur.
"""
import csv
import datetime as dt
import gzip
import io
import json
import math
import os
import re
import html
import struct
import subprocess
import sys
import time
import traceback
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

OUT = Path(sys.argv[1])
SEC = set((os.environ.get("BOLUM") or "").split())
UA = {"User-Agent": "gakmaps-data/1.0 (+https://gakmap.online)"}
LOG = []


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    LOG.append(s)


def get(u, t=60, n=3):
    for k in range(n):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t) as r:
                return r.read()
        except Exception as e:
            if k == n - 1:
                raise
            time.sleep(6 * (k + 1))


def save(name, o):
    (OUT / name).write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(name, (OUT / name).stat().st_size)


# ---------------------------------------------------------------- jeopolitik
ISO = dict(x.split(":") for x in "AFG:AF ALB:AL DZA:DZ AGO:AO ARG:AR ARM:AM AUS:AU AUT:AT AZE:AZ BHR:BH BGD:BD BLR:BY BEL:BE BEN:BJ BOL:BO BIH:BA BWA:BW BRA:BR BGR:BG BFA:BF BDI:BI KHM:KH CMR:CM CAN:CA CAF:CF TCD:TD CHL:CL CHN:CN COL:CO COD:CD COG:CG CRI:CR CIV:CI HRV:HR CUB:CU CYP:CY CZE:CZ DNK:DK DJI:DJ DOM:DO ECU:EC EGY:EG SLV:SV ERI:ER EST:EE ETH:ET FIN:FI FRA:FR GAB:GA GMB:GM GEO:GE DEU:DE GHA:GH GRC:GR GTM:GT GIN:GN GUY:GY HTI:HT HND:HN HUN:HU ISL:IS IND:IN IDN:ID IRN:IR IRQ:IQ IRL:IE ISR:IL ITA:IT JAM:JM JPN:JP JOR:JO KAZ:KZ KEN:KE PRK:KP KOR:KR KWT:KW KGZ:KG LAO:LA LVA:LV LBN:LB LBR:LR LBY:LY LTU:LT MDG:MG MWI:MW MYS:MY MLI:ML MRT:MR MEX:MX MDA:MD MNG:MN MNE:ME MAR:MA MOZ:MZ MMR:MM NAM:NA NPL:NP NLD:NL NZL:NZ NIC:NI NER:NE NGA:NG MKD:MK NOR:NO OMN:OM PAK:PK PSE:PS PAN:PA PNG:PG PRY:PY PER:PE PHL:PH POL:PL PRT:PT QAT:QA ROM:RO ROU:RO RUS:RU RWA:RW SAU:SA SEN:SN SRB:RS SLE:SL SGP:SG SVK:SK SVN:SI SOM:SO ZAF:ZA SSD:SS ESP:ES LKA:LK SDN:SD SWE:SE CHE:CH SYR:SY TWN:TW TJK:TJ TZA:TZ THA:TH TGO:TG TUN:TN TUR:TR TKM:TM UGA:UG UKR:UA ARE:AE GBR:GB USA:US URY:UY UZB:UZ VEN:VE VNM:VN YEM:YE ZMB:ZM ZWE:ZW".split())
EN = {"US": '"united states"', "KP": '"north korea"', "KR": '"south korea"', "CD": "congo", "GB": "britain", "AE": "uae", "SA": '"saudi arabia"', "CF": '"central african republic"', "SS": '"south sudan"', "BA": "bosnia", "PS": "(palestinian OR gaza)", "MK": '"north macedonia"', "TR": "(turkey OR turkiye)", "ZA": '"south africa"', "LK": '"sri lanka"', "NZ": '"new zealand"', "CZ": "czech"}
NAME3 = {}


def gdelt_day(d):
    b = get(f"http://data.gdeltproject.org/events/{d:%Y%m%d}.export.CSV.zip", 120, 2)
    z = zipfile.ZipFile(io.BytesIO(b))
    pair, geo = {}, defaultdict(lambda: [0, 0, "", 0, 0])
    n = 0
    for ln in io.TextIOWrapper(z.open(z.namelist()[0]), "utf-8", "replace"):
        p = ln.rstrip("\n").split("\t")
        if len(p) < 58:
            continue
        n += 1
        a, b2, q = ISO.get(p[7]), ISO.get(p[17]), p[29]
        try:
            art = int(p[33])
            gs = float(p[30] or 0)
        except ValueError:
            continue
        w = 1 + math.log(max(1, art))
        if a and b2 and a != b2:
            k = "-".join(sorted((a, b2)))
            e = pair.setdefault(k, {"q": [0, 0, 0, 0], "w": [0.0] * 4, "g": 0.0, "c": defaultdict(int), "p": defaultdict(lambda: [0, 0, 0]), "u": {}})
            i = int(q) - 1
            e["q"][i] += 1
            e["w"][i] += w
            e["g"] += gs * w
            if i >= 2:
                e["c"][p[28]] += 1
                if len(p) > 57 and p[57].startswith("http"):
                    e["u"][p[57].strip()] = max(e["u"].get(p[57].strip(), 0), art)
            if q == "4" and p[49] in ("3", "4") and p[53] and p[54]:
                o = e["p"][p[50]]
                o[0] += 1
                o[1], o[2] = float(p[53]), float(p[54])
        if q == "4" and p[28] in ("18", "19", "20") and p[49] in ("3", "4") and p[53] and p[54]:
            o = geo[p[50]]
            o[0] += w
            o[3], o[4] = float(p[53]), float(p[54])
    log("gdelt", d, "olay", n, "çift", len(pair))
    return pair, {k: v for k, v in geo.items() if v[0] > 12}


def jeo():
    ch = OUT / "jeo-gun.json"                                        # günlük özet arşivi: her gün yalnız yeni gün indirilir
    A = json.loads(ch.read_text(encoding="utf-8")) if ch.exists() else {}
    today = dt.datetime.now(dt.timezone.utc).date()
    for i in range(34, 0, -1):
        d = today - dt.timedelta(days=i)
        k = d.isoformat()
        if k in A and (i > 3 or any(len(v) > 4 for v in A[k]["p"].values())):
            continue
        try:
            P, G = gdelt_day(d)
        except Exception as e:
            log("gdelt yok", d, e)
            continue
        A[k] = {"p": {q: [e["q"], [round(x, 1) for x in e["w"]], dict(e["c"]), {n: [v[0], round(v[1], 2), round(v[2], 2)] for n, v in sorted(e["p"].items(), key=lambda t: -t[1][0])[:6]}, [u for u, _ in sorted(e["u"].items(), key=lambda t: -t[1])[:14]]] for q, e in P.items() if sum(e["q"]) >= 4},
                "g": {n: [round(v[0], 1), round(v[3], 2), round(v[4], 2)] for n, v in sorted(G.items(), key=lambda t: -t[1][0])[:160]}}
    days = sorted(A)[-31:]
    for k in days[:-3]:                                              # haber adresleri yalnız son 3 gün için tutulur
        for v in A[k]["p"].values():
            del v[4:]
    A = {k: A[k] for k in days}
    ch.write_text(json.dumps(A, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    if len(days) < 7:
        raise RuntimeError("gdelt günü az")

    AG = {"10": .5, "11": .6, "12": .4, "13": 1.2, "14": .3, "15": 1.5, "16": 1, "17": .6, "18": 2, "19": 2, "20": 3}

    def skor(k, ds):
        """payı: çatışma kayıtlarının tüm kayıtlardaki ağırlıklı payı; hacim: olay türüne göre ağırlıklı sayı (logaritmik)"""
        w, ag = [0.0] * 4, 0.0
        for j, d in enumerate(reversed(ds)):
            v = A[d]["p"].get(k)
            if v:
                f = .86 ** j
                for i in range(4):
                    w[i] += v[1][i] * f
                ag += sum(m * AG.get(c, 0) for c, m in v[2].items())
        con, coo = w[2] + 2.2 * w[3], w[0] * .5 + w[1]
        if con + coo < 1:
            return 0, w
        return min(100, 106 * (con / (con + coo)) ** .7 * min(1, math.log10(1 + ag) / 3.6)), w

    # göçmen işçi haberleri ve ad karışıklığı (Nijer eyaleti gibi) iki ülke arasında gerginlik sayılmaz
    ISCI, KORFEZ = {"PH", "NP", "BD", "LK", "IN", "PK", "ET", "KE", "TH"}, {"SA", "KW", "QA", "AE", "BH", "OM", "IL", "JO", "LB"}
    gurultu = lambda k: k in ("NE-NG", "GE-US", "CD-CG", "GN-GW", "IE-GB") or (lambda a, b: (a in ISCI and b in KORFEZ) or (b in ISCI and a in KORFEZ))(*k.split("-"))
    keys = {k for d in days[-7:] for k in A[d]["p"] if not gurultu(k)}
    S = []
    for k in keys:
        s, w = skor(k, days[-7:])
        n = sum(sum(A[d]["p"][k][0]) for d in days[-7:] if k in A[d]["p"])
        if n >= 60 and s > 12 or n >= 25 and s > 10 and "TR" in k.split("-"):
            S.append((s, k, n, w))
    S.sort(reverse=True)
    log("ilk 40:", ", ".join(f"{k} {s:.0f}({n})" for s, k, n, _ in S[:40]))
    old = {}
    try:
        old = {x["k"]: x.get("h", []) for x in json.loads((OUT / "jeo.json").read_text(encoding="utf-8"))["c"]}
    except Exception:
        pass
    sec = S[:32]
    sec += [x for x in S[32:] if "TR" in x[1].split("-")][:max(0, 6 - sum("TR" in x[1].split("-") for x in sec))]
    C = []
    for s, k, n, w in sec:
        a, b = k.split("-")
        ser = []
        for i in range(max(0, len(days) - 30), len(days)):
            v, _ = skor(k, days[max(0, i - 6):i + 1])
            ser.append(round(v))
        q = [0] * 4
        kod, yer = defaultdict(int), {}
        gun = []
        for d in days[-14:]:
            v = A[d]["p"].get(k)
            gun.append([v[0][0] + v[0][1], v[0][2] + v[0][3]] if v else [0, 0])
        for d in days[-7:]:
            v = A[d]["p"].get(k)
            if v:
                q = [x + y for x, y in zip(q, v[0])]
                for c, m in v[2].items():
                    kod[c] += m
                for nme, m in v[3].items():
                    o = yer.setdefault(nme, [0, m[1], m[2]])
                    o[0] += m[0]
        C.append({"k": k, "s": round(s), "ser": ser, "q": q, "gun": gun, "kod": dict(sorted(kod.items(), key=lambda t: -t[1])[:6]), "yer": [[nme] + v for nme, v in sorted(yer.items(), key=lambda t: -t[1][0])[:5]], "h": old.get(k, [])})
    kes = time.time() + 15 * 60
    tem = lambda t: re.sub(r"\s+([,.!?:;…)%])", r"\1", " ".join(html.unescape(t).split())).strip()

    def ilgi(t, k):                                                  # başlıkta iki ülkeden kaçı geçiyor
        t = t.replace("İ", "i").replace("I", "ı").lower() + " " + t.lower()
        return sum(bool(re.search(r"(^|[^a-zçğıöşü])(" + KOK.get(x, CNT.get(x, "?")[:max(4, len(CNT.get(x, "?")) - 1)]) + ")", t)) for x in k.split("-"))

    def ekle(hs, t, u, dom, day, k):
        t = tem(t)
        ay = ilgi(t, k)
        if len(t) < 22 or not ay or ay == 1 and not GER.search(t.lower()) or any(t.lower()[:28] == x[0].lower()[:28] for x in hs) or dom in {x[2] for x in hs}:
            return
        hs.append([t[:170], u, dom, day])

    bek = 0
    for c in sorted(C, key=lambda c: (0 if c["s"] >= 50 else 1, -c["s"])):
        hs, bos = [], True
        if time.time() < kes and bek < 6:
            try:
                qy = " ".join(EN.get(x, '"' + CNT[x] + '"' if " " in CNT[x] else CNT[x]) for x in c["k"].split("-")) + " sourcelang:turkish"
                j = json.loads(get("https://api.gdeltproject.org/api/v2/doc/doc?" + urllib.parse.urlencode({"query": qy, "mode": "artlist", "maxrecords": 60, "timespan": "4d", "sort": "hybridrel", "format": "json"}), 40, 1).decode("utf-8", "replace") or "{}")
                for r in sorted(j.get("articles", []), key=lambda r: -ilgi(r["title"], c["k"])):
                    ekle(hs, r["title"], r["url"], r["domain"], r["seendate"][:8], c["k"])
                hs = sorted(hs, key=lambda h: -ilgi(h[0], c["k"]))[:4]
                hs = [h for h in hs if ilgi(h[0], c["k"]) == 2] or hs[:2]
                bek = 0
            except Exception as e:
                log("haber", c["k"], e)
                bek += 1
                time.sleep(20)
            time.sleep(9)
        if len(hs) < 4:                                              # olay kaydının kendi haber adresleri: başlık sayfanın kendisinden
            for d in reversed(days[-3:]):
                v = A[d]["p"].get(c["k"])
                for u in (v[4] if v and len(v) > 4 else [])[:9]:
                    if len(hs) >= 6 or time.time() > kes + 300:
                        break
                    dom = (urllib.parse.urlparse(u).hostname or "").replace("www.", "")
                    if dom in {x[2] for x in hs}:
                        continue
                    try:
                        with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=9) as r:
                            b = r.read(200000).decode(r.headers.get_content_charset() or "utf-8", "replace")
                        m = re.search(r'<meta[^>]+property=["\']og:title["\'][^>]*content=["\']([^"\'>]{15,300})', b) or re.search(r"<title[^>]*>([^<]{15,300})", b)
                        if m:
                            ekle(hs, re.split(r"\s+[|–—-]\s+(?=[^|–—-]{2,34}$)", tem(m.group(1)))[0], u, dom, d.replace("-", ""), c["k"])
                    except Exception:
                        pass
        eski = [h for h in c["h"] if ilgi(h[0], c["k"]) == 2 and h[3] >= (today - dt.timedelta(days=5)).strftime("%Y%m%d")]
        c["h"] = (hs or eski)[:6]
    log("haberli çift", sum(bool(c["h"]) for c in C), "/", len(C))
    G = defaultdict(lambda: [0, 0, 0])
    for j, d in enumerate(days[-5:]):
        for nme, v in A[d]["g"].items():
            o = G[nme]
            o[0] += v[0]
            o[1], o[2] = v[1], v[2]
    sic = [[n, round(v[0]), v[1], v[2]] for n, v in sorted(G.items(), key=lambda t: -t[1][0])[:70]]
    save("jeo.json", {"t": int(time.time()), "gun": days[-1], "gunler": days[-30:], "c": C, "sic": sic})


CNT = dict(x.split(":") for x in "AF:afghanistan|AL:albania|DZ:algeria|AO:angola|AR:argentina|AM:armenia|AU:australia|AT:austria|AZ:azerbaijan|BH:bahrain|BD:bangladesh|BY:belarus|BE:belgium|BJ:benin|BO:bolivia|BA:bosnia|BW:botswana|BR:brazil|BG:bulgaria|BF:burkina faso|BI:burundi|KH:cambodia|CM:cameroon|CA:canada|CF:central african republic|TD:chad|CL:chile|CN:china|CO:colombia|CD:congo|CG:congo|CR:costa rica|CI:ivory coast|HR:croatia|CU:cuba|CY:cyprus|CZ:czech|DK:denmark|DJ:djibouti|DO:dominican republic|EC:ecuador|EG:egypt|SV:el salvador|ER:eritrea|EE:estonia|ET:ethiopia|FI:finland|FR:france|GA:gabon|GM:gambia|GE:georgia|DE:germany|GH:ghana|GR:greece|GT:guatemala|GN:guinea|GY:guyana|HT:haiti|HN:honduras|HU:hungary|IS:iceland|IN:india|ID:indonesia|IR:iran|IQ:iraq|IE:ireland|IL:israel|IT:italy|JM:jamaica|JP:japan|JO:jordan|KZ:kazakhstan|KE:kenya|KP:north korea|KR:south korea|KW:kuwait|KG:kyrgyzstan|LA:laos|LV:latvia|LB:lebanon|LR:liberia|LY:libya|LT:lithuania|MG:madagascar|MW:malawi|MY:malaysia|ML:mali|MR:mauritania|MX:mexico|MD:moldova|MN:mongolia|ME:montenegro|MA:morocco|MZ:mozambique|MM:myanmar|NA:namibia|NP:nepal|NL:netherlands|NZ:new zealand|NI:nicaragua|NE:niger|NG:nigeria|MK:north macedonia|NO:norway|OM:oman|PK:pakistan|PS:palestinian|PA:panama|PG:papua new guinea|PY:paraguay|PE:peru|PH:philippines|PL:poland|PT:portugal|QA:qatar|RO:romania|RU:russia|RW:rwanda|SA:saudi arabia|SN:senegal|RS:serbia|SL:sierra leone|SG:singapore|SK:slovakia|SI:slovenia|SO:somalia|ZA:south africa|SS:south sudan|ES:spain|LK:sri lanka|SD:sudan|SE:sweden|CH:switzerland|SY:syria|TW:taiwan|TJ:tajikistan|TZ:tanzania|TH:thailand|TG:togo|TN:tunisia|TR:turkey|TM:turkmenistan|UG:uganda|UA:ukraine|AE:uae|GB:britain|US:united states|UY:uruguay|UZ:uzbekistan|VE:venezuela|VN:vietnam|YE:yemen|ZM:zambia|ZW:zimbabwe".split("|"))


GER = re.compile(r"attack|strike|missile|drone|troop|soldier|militar|war[^a-z]|warn|threat|sanction|tension|border|nuclear|weapon|navy|warship|hezbollah|houthi|ceasefire|truce|tariff|embassy|ambassador|condemn|killed|sabotage|airspace|saldır|füze|iha|siha|asker|savaş|tehdit|yaptırım|gerilim|gerginlik|sınır|nükleer|kınad|ateşkes|gemi|büyükelçi|çatışma")
KOK = {"RU": "rus|moskova|putin|kremlin|russia|moscow", "UA": "ukrayna|kiev|zelensk|ukrain|kyiv", "IL": "israil|i̇srail|ısrail|netanyahu|tel aviv|israel", "IR": "iran|i̇ran|ıran|tahran|hamaney|tehran", "PS": "filistin|gazze|hamas|batı şeria|gaza|palestin|west bank", "US": "abd|amerika|trump|washington|beyaz saray|pentagon|u\\.?s\\.?[^a-z]|united states|america", "TR": "türk|ankara|erdoğan|turk|erdogan", "SY": "suriye|şam|syria|damascus", "LB": "lübnan|hizbullah|beyrut|leban|hezbollah|beirut", "IQ": "irak|ırak|bağdat|iraq|baghdad", "CN": "çin|pekin|china|chinese|beijing", "TW": "tayvan|taiwan|taipei", "JP": "japon|tokyo|japan", "KP": "kuzey kore|kim jong|north korea|pyongyang", "KR": "güney kore|seul|south korea|seoul", "GR": "yunan|atina|miçotakis|greek|greece|athens", "CY": "kıbrıs|rum |cypr", "SA": "suudi|riyad|saudi|riyadh", "YE": "yemen|husi|houthi", "AE": "bae[^a-z]|birleşik arap|dubai|abu dabi|uae|emirat", "KW": "kuveyt|kuwait", "QA": "katar|doha|qatar", "FI": "finland|helsinki|finnish|finn", "PL": "polonya|varşova|poland|polish|warsaw", "GB": "ingilt|i̇ngilt|ıngilt|britanya|londra|britain|british|uk[^a-z]|london", "FR": "fransa|fransız|paris|macron|france|french", "DE": "alman|berlin|merz|german", "CU": "küba|havana|cuba", "VE": "venezu|maduro|karakas|caracas", "AF": "afgan|taliban|kabil|kabul", "PK": "pakistan|islamabad|i̇slamabad", "IN": "hindistan|hint|modi|yeni delhi|india|delhi", "AM": "ermeni|erivan|paşinyan|armenia|yerevan", "AZ": "azerbaycan|bakü|aliyev|azerbaij|baku", "RS": "sırbistan|sırp|belgrad|vucic|vuçiç|serbia", "XK": "kosova|kosovo", "SD": "sudan|hartum|khartoum|rsf", "ET": "etiyopya|ethiop|addis", "ER": "eritre", "EG": "mısır|kahire|sisi|egypt|cairo", "LY": "libya|trablus|hafter", "CO": "kolombiya|bogota|petro|colombia", "MX": "meksika|mexic", "CA": "kanada|canad|carney", "CD": "kongo|m23|congo|goma|drc", "RW": "ruanda|rwanda|kigali", "SO": "somali", "EE": "eston", "LT": "litvanya|lithuan", "LV": "letonya|latvia", "BY": "belarus|lukaşenko|minsk", "MD": "moldova", "RO": "romanya|romania", "BG": "bulgar", "ES": "ispanya|i̇spanya|spain|spanish|madrid", "IT": "italya|i̇talya|ital", "DK": "danimarka|grönland|denmark|danish|greenland", "NG": "nijerya|nigeria", "TD": "çad|chad", "NE": "nijer|niger", "JO": "ürdün|amman|jordan", "SE": "isveç|i̇sveç|swed", "NO": "norveç|norw", "AU": "avustralya|austral", "BR": "brezilya|brazil", "PA": "panama", "KZ": "kazak", "GE": "gürcistan|tiflis|georgia"}


# ---------------------------------------------------------------- 2027 senaryoları
def pct(a, p):
    a = sorted(a)
    i = (len(a) - 1) * p
    f = int(i)
    return a[f] + (a[min(f + 1, len(a) - 1)] - a[f]) * (i - f)


def v27():
    H = {"flu": defaultdict(dict), "rsv": defaultdict(dict), "cov": defaultdict(dict)}     # tür -> ülke -> (yıl, hafta) -> [test, pozitif]
    for y in [2015, 2016, 2017, 2018, 2019, 2022, 2023, 2024, 2025, 2026]:
        u = "https://xmart-api-public.who.int/FLUMART/VIW_FNT?$filter=ISO_YEAR%20eq%20" + str(y) + "&$select=ISO2,ISO_WEEK,SPEC_PROCESSED_NB,INF_ALL,RSV,RSV_PROCESSED"
        n = 0
        while u:
            j = json.loads(get(u, 180))
            for r in j["value"]:
                c, w = r.get("ISO2"), r.get("ISO_WEEK")
                if not c or not w:
                    continue
                c = "GB" if c in ("XE", "XI", "XS", "XW") else c
                n += 1
                for k, t, p in (("flu", r.get("SPEC_PROCESSED_NB"), r.get("INF_ALL")), ("rsv", r.get("RSV_PROCESSED"), r.get("RSV"))):
                    if t and p is not None and t > 0:
                        o = H[k][c].setdefault((y, min(w, 52)), [0, 0])
                        o[0] += t
                        o[1] += min(p, t)
            u = j.get("@odata.nextLink")
        log("flunet", y, n)
    try:                                                                                   # COVID-19: ECDC ERVISS (Avrupa)
        R = csv.DictReader(io.StringIO(get("https://raw.githubusercontent.com/EU-ECDC/Respiratory_viruses_weekly_data/main/data/nonSentinelTestsDetections.csv", 120).decode("utf-8-sig")))
        log("erviss", R.fieldnames)
        I2 = {"Austria": "AT", "Belgium": "BE", "Bulgaria": "BG", "Croatia": "HR", "Cyprus": "CY", "Czechia": "CZ", "Denmark": "DK", "Estonia": "EE", "Finland": "FI", "France": "FR", "Germany": "DE", "Greece": "GR", "Hungary": "HU", "Iceland": "IS", "Ireland": "IE", "Italy": "IT", "Latvia": "LV", "Lithuania": "LT", "Luxembourg": "LU", "Malta": "MT", "Netherlands": "NL", "Norway": "NO", "Poland": "PL", "Portugal": "PT", "Romania": "RO", "Slovakia": "SK", "Slovenia": "SI", "Spain": "ES", "Sweden": "SE"}
        T = defaultdict(lambda: [0, 0])
        for r in R:
            c = I2.get(r["countryname"])
            if c and "SARS" in r["pathogen"] and r.get("age", "total") in ("total", "") and r.get("pathogentype", "SARS-CoV-2") == r["pathogen"] and r["value"] not in ("", "NA"):
                y, w = r["yearweek"].split("-W")
                T[(c, int(y), min(52, int(w)))][0 if r["indicator"] == "tests" else 1 if r["indicator"] == "detections" else 0] += float(r["value"]) if r["indicator"] in ("tests", "detections") else 0
        for (c, y, w), v in T.items():
            if y >= 2023 and v[0] > 0:
                H["cov"][c][(y, w)] = [v[0], min(v[1], v[0])]
    except Exception as e:
        log("erviss hata", e)
    now = dt.datetime.now(dt.timezone.utc).isocalendar()
    out, tut = {}, {}
    for k, C in H.items():
        out[k] = {}
        ic = top = 0
        for c, D in C.items():
            ys = sorted({y for y, _ in D})

            def pencere(w, haric=None):                                                     # hafta ve komşuları (±1), her yıl ayrı oran
                v = []
                for y in ys:
                    if y == haric:
                        continue
                    t = p = 0
                    for d in (-1, 0, 1):
                        q = D.get((y + (-1 if w + d < 1 else 1 if w + d > 52 else 0), (w + d - 1) % 52 + 1))
                        if q:
                            t += q[0]
                            p += q[1]
                    if t >= 20:
                        v.append(100 * p / t)
                return v
            B = [pencere(w) for w in range(1, 53)]
            if sum(len(b) >= 3 for b in B) < 36:
                continue
            # bu sezonun gidişi: son 6 haftanın geçmiş ortancaya oranı, etkisi haftalar geçtikçe söner
            r = []
            for i in range(1, 7):
                d = dt.date.today() - dt.timedelta(days=7 * i)
                y, w, _ = d.isocalendar()
                q, b = D.get((y, min(w, 52))), pencere(min(w, 52), y)
                if q and q[0] >= 20 and len(b) >= 3 and pct(b, .5) > 1:
                    r.append((100 * q[1] / q[0]) / pct(b, .5))
            f = max(.55, min(1.7, pct(r, .5))) if len(r) >= 2 else 1
            L = [[], [], []]
            for w in range(1, 53):
                b = B[w - 1]
                if len(b) < 3:
                    for z in L:
                        z.append(None)
                    continue
                g = 1 + (f - 1) * math.exp(-w / 9)
                for z, q in zip(L, (.2, .5, .85)):
                    z.append(round(min(90, pct(b, q) * g), 1))
            for w in range(1, 53):                                                         # sınama: her geçmiş yıl dışarıda bırakılıp aralığa bakılır
                for y in ys:
                    q, b = D.get((y, w)), pencere(w, y)
                    if q and q[0] >= 20 and len(b) >= 3:
                        x = 100 * q[1] / q[0]
                        top += 1
                        ic += pct(b, .2) - 1 <= x <= pct(b, .85) + 1
            for z in L:                                                                     # hafif yumuşatma
                s = z[:]
                for i in range(52):
                    v = [s[(i + d) % 52] for d in (-1, 0, 1) if s[(i + d) % 52] is not None]
                    z[i] = round(sum(v) / len(v), 1) if s[i] is not None and v else s[i]
            out[k][c] = L
        tut[k] = round(100 * ic / top) if top else None
        log("v27", k, "ülke", len(out[k]), "aralıkta", tut[k], "%", top)
        if out[k].get("TR"):
            log(k, "TR", out[k]["TR"][1][:12], out[k]["TR"][1][-6:])
    if len(out["flu"]) < 30:
        raise RuntimeError("ülke az")
    save("v27.json", {"t": int(time.time()), "b": 2, "k": {k: v for k, v in out.items() if v}, "tut": tut})


# ---------------------------------------------------------------- geçmiş gün gemileri
B36 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def imma(ym, day, box):
    """ICOADS IMMA1 sabit genişlik çekirdeği: yıl(4) ay(2) gün(2) saat(4, 0.01) enlem(5, 0.01) boylam(6, 0.01)... kimlik 35-43"""
    out = defaultdict(list)
    n = 0
    for b in gzip.open(io.BytesIO(get(f"https://www.ncei.noaa.gov/data/international-comprehensive-ocean-atmosphere/v3/archive/preliminary/ncei-gtsmarineobs_ncei-imma1_{ym}.dat.gz", 300))):
        s = b.decode("ascii", "replace")
        n += 1
        try:
            if int(s[6:8]) != day:
                continue
            h, la, lo = int(s[8:12]) / 100, int(s[12:17]) / 100, int(s[17:23]) / 100
        except ValueError:
            continue
        lo = lo - 360 if lo > 180 else lo
        if not (box[0] <= la <= box[2] and box[1] <= lo <= box[3]):
            continue
        out[(s[34:43].strip(), s[163:165] if len(s) > 165 else "")].append([round(h * 60), round(la, 2), round(lo, 2)])
    log("imma", ym, "satır", n, "kimlik", len(out), list(out.items())[:3])
    return out


def aisgun(d, box, step=300):
    subprocess.run(["pip", "install", "-q", "zstandard"], check=True)
    import zstandard
    r = urllib.request.urlopen(urllib.request.Request(f"https://noaaocm.blob.core.windows.net/ais/csv2/csv{d[:4]}/ais-{d}.csv.zst", headers=UA), timeout=120)
    S, last, n = {}, {}, 0
    R = csv.reader(io.TextIOWrapper(io.BufferedReader(zstandard.ZstdDecompressor().stream_reader(r), 1 << 20), "utf-8", "replace"))
    hd = [h.lower() for h in next(R)]
    log("ais başlık", hd)
    ix = {k: next((i for i, h in enumerate(hd) if h in v), None) for k, v in {"m": ("mmsi",), "t": ("base_date_time", "basedatetime"), "la": ("latitude", "lat"), "lo": ("longitude", "lon"), "v": ("sog",), "c": ("cog",), "n": ("vessel_name", "vesselname"), "y": ("vessel_type", "vesseltype"), "l": ("length",)}.items()}
    for p in R:
        n += 1
        try:
            la, lo = float(p[ix["la"]]), float(p[ix["lo"]])
        except (ValueError, IndexError):
            continue
        if not (box[0] <= la <= box[2] and box[1] <= lo <= box[3]):
            continue
        t = p[ix["t"]]
        s = int(t[11:13]) * 3600 + int(t[14:16]) * 60 + int(t[17:19] or 0)
        m = p[ix["m"]]
        if m in last and s - last[m] < step:
            continue
        last[m] = s
        o = S.setdefault(m, {"n": p[ix["n"]].strip(), "y": p[ix["y"]], "l": p[ix["l"]], "p": []})
        o["p"].append([s // 60, round(la, 4), round(lo, 4)])
    log("ais", d, "satır", n, "gemi", len(S))
    return S


def gemi():
    if not (OUT / "gemi-maduro.json").exists() or "gemi" in SEC:
        S = aisgun("2026-01-03", (8, -90, 33, -56))
        out = []
        for m, o in S.items():
            try:
                y = int(float(o["y"] or 0))
                ln = int(float(o["l"] or 0))
            except ValueError:
                y = ln = 0
            out.append([m, o["n"], y, ln, sorted(o["p"])])
        I = [[i[0], v] for i, v in imma("202601", 3, (4, -95, 40, -50)).items()]
        save("gemi-maduro.json", {"ais": out, "vos": I})
    if not (OUT / "gemi-iran.json").exists() or "gemi" in SEC:
        U = "https://zenodo.org/api/records/22335182/files/Hormuz%20Ship%20Dataset."
        dbf, shp = get(U + "dbf/content", 300), get(U + "shp/content", 300)
        n, hl, rl = struct.unpack("<IHH", dbf[4:12])
        by = defaultdict(list)
        q = 100
        for i in range(n):
            ym = dbf[hl + i * rl + 1:hl + (i + 1) * rl].decode().strip()
            num, ln = struct.unpack(">ii", shp[q:q + 8])
            if struct.unpack("<i", shp[q + 8:q + 12])[0] == 1:
                x, y = struct.unpack("<dd", shp[q + 12:q + 28])
                if "20260220" <= ym <= "20260306":
                    by[ym].append([round(y, 4), round(x, 4)])
            q += 8 + ln * 2
        log("hürmüz", {k: len(v) for k, v in sorted(by.items())})
        I = [[i[0], v] for i, v in imma("202602", 28, (5, 15, 48, 78)).items()]
        save("gemi-iran.json", {"sar": by, "vos": I})


def kuba():
    """28 Aralık 2026 Havana saldırısı: adsb.lol ısı dosyalarından (yarım saatlik, tüm dünya) Karayip kutusundaki uçuşlar; bir kez üretilir"""
    f = OUT / "op-kuba.json"
    if f.exists() and "kuba" not in SEC:
        return
    M = {}
    try:                                                             # tescil, tip, askerî işareti: tar1090-db
        import csv as _c
        for r in _c.reader(io.StringIO(gzip.decompress(get("https://raw.githubusercontent.com/wiedehopf/tar1090-db/csv/aircraft.csv.gz", 120)).decode("utf-8", "replace")), delimiter=";"):
            if len(r) > 3:
                M[r[0].lower()] = (r[1], r[2], 1 if r[3][:1] == "1" else 0)
    except Exception as e:
        log("uçak listesi", e)
    A, t = {}, 0
    for n in range(10, 26):
        try:
            b = get(f"https://adsb.lol/globe_history/2026/12/28/heatmap/{n:02d}.bin.ttf", 180, 2)
        except Exception as e:
            log("kuba", n, e)
            continue
        if b[:2] == b"\x1f\x8b":
            b = gzip.decompress(b)
        say = 0
        for h, la, lo, alt, gs in struct.iter_unpack("<Iiihh", b[:len(b) // 16 * 16]):
            if h == 0xe7f7c9d:
                t = (la & 0xffffffff) * 4294967.296 + (lo & 0xffffffff) / 1000
                continue
            x = h & 0xffffff
            if la > 1073741824:
                if x in A:
                    c = struct.pack("<ihh", lo, alt, gs).decode("latin1").strip("\0 ")
                    if c and c.isprintable():
                        A[x]["c"][c] = A[x]["c"].get(c, 0) + 1
                continue
            if t and 9e6 < la < 34e6 and -96e6 < lo < -60e6:
                o = A.setdefault(x, {"c": {}, "p": []})
                if not o["p"] or t - o["p"][-1][0] >= 25:
                    o["p"].append([round(t), round(la / 1e6, 4), round(lo / 1e6, 4), 0 if alt == -123 else alt * 25])
                    say += 1
        log("kuba", n, len(b), "nokta", say, "uçak", len(A))
    R = []
    for x, o in A.items():
        h = f"{x:06x}"
        m = M.get(h, ("", "", 0))
        if len(o["p"]) > 2:
            R.append([h, m[0], m[1], 1 if m[2] or 0xadf7c8 <= x <= 0xafffff else 0, max(o["c"], key=o["c"].get) if o["c"] else "", o["p"]])
    log("kuba uçak", len(R), "askerî", [(r[0], r[1], r[2], r[4], len(r[5])) for r in R if r[3]][:80])
    if len(R) > 50:
        save("op-kuba.json", R)


for ad, f in (("kuba", kuba), ("jeo", jeo), ("v27", v27), ("gemi", gemi)):
    if SEC and ad not in SEC:
        continue
    if ad == "v27" and not SEC and (OUT / "v27.json").exists() and (lambda v: v.get("b") == 2 and time.time() - v["t"] < 6.5 * 86400)(json.loads((OUT / "v27.json").read_text(encoding="utf-8"))):
        continue
    try:
        f()
    except Exception:
        log(ad, "HATA", traceback.format_exc()[-1500:])
(OUT / "log.txt").write_text("\n".join(LOG), encoding="utf-8")
