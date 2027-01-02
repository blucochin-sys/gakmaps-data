#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps canlı takip verisi (live-data dalı).
  planes.json : adsb.lol (ADS-B gönüllü alıcı ağı, ODbL) uçak konumları. İstemci hız ve yönle ileri taşır.
  buoys.json  : NOAA NDBC şamandıra ve kıyı istasyonları (son gözlem)
  covid.json  : WHO COVID-19 haftalık vaka/ölüm (ülke başına son dönem)
  health.json : ECDC halk sağlığı olayları (ülke başına vaka/ölüm) ve Avrupa solunum virüsü gözetimi (ERVISS)
  yagis/      : NOAA/NESDIS birleşik uydu yağış şiddeti (GOES, Himawari, Meteosat; 10 dk), 45 derecelik küçük parçalar
  gol.json    : Köyceğiz Gölü su sıcaklığı (NASA VIIRS / MODIS yüzey sıcaklığı)
  ships.json  : NOAA NDBC gönüllü gözlem gemileri; AISSTREAM_KEY tanımlıysa aisstream.io küresel AIS konumları
Bir kaynak hata verirse önceki dosya korunur.
"""
import asyncio
import csv
import datetime
import gzip
import html
import http.client
import io
import json
import math
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path

UA = {"User-Agent": "gakmaps-data/1.0 (+https://gakmap.online)"}
OUT = Path(sys.argv[1])


def get(u, t=40):
    """Toplam süre sınırlı: damla damla gelen (bitmeyen) yanıt işi kilitleyemez."""
    son = time.time() + 3 * t
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t) as r:
        b = []
        while True:
            p = r.read1(1 << 16)
            if not p:
                return b"".join(b)
            b.append(p)
            if time.time() > son:
                raise TimeoutError("yanıt çok yavaş: " + u[:80])


def save(name, obj):
    (OUT / (name + ".yeni")).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.replace(OUT / (name + ".yeni"), OUT / name)
    print(name, (OUT / name).stat().st_size)


def circles():
    # (enlem alt, üst, boylam batı, doğu): yoğun hava sahaları; çember yarıçapı 250 deniz mili
    for la0, la1, lo0, lo1 in ((33, 61, -9, 48), (22, 27, 38, 58), (28, 48, -122, -72), (10, 30, 72, 92), (2, 16, 98, 107), (23, 41, 104, 141), (-38, -27, 116, 152), (-30, -8, -58, -40), (19, 24, -104, -86)):
        la = la0
        k = 0
        while la <= la1 + .1:
            dl = 7.2 / math.cos(math.radians(la))
            lo = lo0 + (dl / 2 if k % 2 else 0)
            while lo <= lo1 + .1:
                yield round(la, 2), round(lo, 2)
                lo += dl
            la += 6.2
            k += 1


UCAK_SURE = 440                                                   # saniye: tur bu sürede biter, o ana kadar toplanan kesin kaydedilir


def planes():
    """Yoğun ve en uzun süredir yenilenmeyen bölge önce istenir. Süre dolunca eldekiler kaydedilir; hiçbir tur boşa gitmez."""
    bas, ac, ask, say = time.time(), {}, set(), Counter()
    try:                                                          # bu turda yetişmeyen bölgelerin son konumları kalsın
        for a in json.loads((OUT / "planes.json").read_text(encoding="utf-8"))["ac"]:
            if bas - a[10] < 1500:
                ac[a[0]] = a
    except Exception:
        pass
    dur = OUT / "planes-durum.json"
    try:
        D = json.loads(dur.read_text(encoding="utf-8"))
    except Exception:
        D = {}
    C = [f"{la}/{lo}" for la, lo in circles()]
    C.sort(key=lambda c: -(bas - D.get(c, [0, 40])[0]) * (D.get(c, [0, 40])[1] + 15) if c in D else -1e12)
    con, ara, yeni, liste, ist = None, .7, 0, ["mil"] + C, 0
    while liste and time.time() - bas < UCAK_SURE:
        c = liste.pop(0)
        ist += 1
        t0 = time.time()
        try:
            if con is None:
                con = http.client.HTTPSConnection("api.adsb.lol", timeout=15)
            con.request("GET", "/v2/mil" if c == "mil" else f"/v2/point/{c}/250", headers={**UA, "Accept-Encoding": "gzip"})
            r = con.getresponse()
            b = r.read()
            if r.status != 200:
                say[r.status] += 1
                if r.status == 429 or r.status >= 500:            # yavaşla, bölgeyi birkaç istek sonrasına al
                    try:
                        bek = float(r.headers.get("Retry-After") or 0)
                    except ValueError:
                        bek = 0
                    ara = min(6, ara * 1.5 + .2)
                    liste.insert(min(len(liste), 4), c)
                    time.sleep(min(20, max(bek, ara)))
                continue
            j = json.loads(gzip.decompress(b) if r.headers.get("Content-Encoding") == "gzip" else b)
        except Exception as e:
            say[type(e).__name__] += 1
            try:
                con.close()
            except Exception:
                pass
            con = None
            liste.append(c)
            time.sleep(1)
            continue
        say["tamam"] += 1
        say["istek ms"] += int((time.time() - t0) * 1000)
        ara = max(.45, ara * .93)
        now = j.get("now", time.time() * 1000) / 1000
        n = 0
        for a in j.get("ac", []):
            h = a["hex"].strip("~")
            if c == "mil":
                a["dbFlags"] = 1
                ask.add(h)
            if "lat" not in a or "lon" not in a or a.get("seen_pos", 0) > (240 if c == "mil" else 90):
                continue
            alt = a.get("alt_baro")
            alt = 0 if alt == "ground" else (alt if isinstance(alt, (int, float)) else a.get("alt_geom") or -1)
            ac[h] = [h, (a.get("flight") or "").strip(), a.get("r") or "", a.get("t") or "", round(a["lat"], 4), round(a["lon"], 4), int(alt),
                     round(a.get("gs") or 0), round(a.get("track") or a.get("true_heading") or 0), int(a.get("baro_rate") or 0), int(now - a.get("seen_pos", 0))] + ([1] if a.get("dbFlags", 0) & 1 or h in ask else [])
            n += 1
        if c != "mil":
            D[c] = [int(time.time()), n]
        time.sleep(ara)
    taze = sum(time.time() - a[10] < 660 for a in ac.values())
    print("uçak", len(ac), "taze", taze, "askerî", sum(len(x) > 11 for x in ac.values()), "istek", ist, dict(say), "kalan bölge", len(liste), "ara", round(ara, 2), "süre", int(time.time() - bas), flush=True)
    if taze < 100:
        raise RuntimeError("yeni uçak gelmedi")
    save("planes.json", {"t": int(time.time()), "src": "adsb.lol (ODbL)", "ask": len(ask), "ac": list(ac.values())})
    save("planes-durum.json", D)


def buoys():
    out = []
    num = lambda x: None if x == "MM" else float(x)
    for ln in get("https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt").decode().splitlines():
        p = ln.split()
        if ln.startswith("#") or len(p) < 22:
            continue
        # STN LAT LON YYYY MM DD hh mm WDIR WSPD GST WVHT DPD APD MWD PRES PTDY ATMP WTMP DEWP VIS TIDE
        out.append([p[0], float(p[1]), float(p[2]), "-".join(p[3:6]) + "T" + ":".join(p[6:8]) + "Z"] + [num(p[i]) for i in (8, 9, 10, 11, 12, 15, 17, 18)])
    if len(out) < 100:
        raise RuntimeError("şamandıra az")
    save("buoys.json", {"t": int(time.time()), "src": "NOAA NDBC", "cols": ["id", "lat", "lon", "time", "wdir", "wspd", "gust", "wvht", "dpd", "pres", "atmp", "wtmp"], "d": out})


def old_ships():
    """Önceki turlarda görülen gemiler (2 saatten yeni) korunur: liste her turda büyür."""
    try:
        return {s[0]: (s + [0])[:10] for s in json.loads((OUT / "ships.json").read_text(encoding="utf-8")).get("ais", []) if time.time() - s[8] < 7200}
    except Exception:
        return {}


async def ais(key, secs=150):
    import websockets
    got = old_ships()
    async with websockets.connect("wss://stream.aisstream.io/v0/stream", open_timeout=20) as ws:
        await ws.send(json.dumps({"APIKey": key, "BoundingBoxes": [[[-90, -180], [90, 180]]], "FilterMessageTypes": ["PositionReport", "StandardClassBPositionReport", "ExtendedClassBPositionReport", "ShipStaticData", "StaticDataReport"]}))
        t0 = time.time()
        while time.time() - t0 < secs:
            m = json.loads(await asyncio.wait_for(ws.recv(), 20))
            md = m.get("MetaData", {})
            i = str(md.get("MMSI", ""))
            if len(i) != 9:
                continue
            s = got.setdefault(i, [i, "", None, None, 0, 0, 0, "", int(time.time()), 0])
            s[8] = int(time.time())
            s[1] = (md.get("ShipName") or s[1]).strip()
            if md.get("latitude") is not None:
                s[2], s[3] = round(md["latitude"], 4), round(md["longitude"], 4)
            ms = m.get("Message", {})
            pr = ms.get("PositionReport") or ms.get("StandardClassBPositionReport") or ms.get("ExtendedClassBPositionReport")
            if pr:
                s[4], s[5] = pr.get("Sog", 0), round(pr.get("Cog", 0))
            sd = m.get("Message", {}).get("ShipStaticData")
            if sd:
                s[6], s[7] = sd.get("Type", 0), (sd.get("Destination") or "").strip()
                dm = sd.get("Dimension") or {}
                s[9] = (dm.get("A") or 0) + (dm.get("B") or 0)
            rb = (ms.get("StaticDataReport") or {}).get("ReportB") or {}
            if rb.get("Valid"):
                dm = rb.get("Dimension") or {}
                s[6], s[9] = rb.get("ShipType") or s[6], (dm.get("A") or 0) + (dm.get("B") or 0) or s[9]
    return [s for s in got.values() if s[2] is not None]


def ships():
    src, out = [], []
    key = os.environ.get("AISSTREAM_KEY", "").strip()
    if key:
        try:
            out = asyncio.run(ais(key))
            src.append("aisstream.io")
        except Exception as e:
            print("ais", e)
            out = [x for x in old_ships().values() if x[2] is not None]
        print("AIS gemi", len(out))
    vos = []
    t = get("https://www.ndbc.noaa.gov/ship_obs.php?uom=M&time=6").decode("utf-8", "replace")
    t = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"</?(?:span|tr|br|div|p)[^>]*>", "\n", t)))
    for ln in t.splitlines():
        p = ln.split()
        if len(p) >= 12 and re.fullmatch(r"[A-Z0-9]{3,8}", p[0]) and re.fullmatch(r"\d{1,2}", p[1]):
            try:
                la, lo = float(p[2]), float(p[3])
            except ValueError:
                continue
            f = lambda x: None if x == "-" else float(x)
            try:
                vos.append([p[0], la, lo, int(p[1]), f(p[4]), f(p[5]), f(p[7]), f(p[10]), f(p[12]), f(p[13]) if len(p) > 13 else None])
            except (ValueError, IndexError):
                vos.append([p[0], la, lo, int(p[1])] + [None] * 6)
    print("gözlem gemisi", len(vos), vos[:3])
    if vos:
        src.append("NOAA NDBC / VOS")
    if not out and not vos:
        raise RuntimeError("gemi yok")
    save("ships.json", {"t": int(time.time()), "src": ", ".join(src), "ais": out, "vos": vos})


def covid():
    f = OUT / "covid.json"
    if f.exists() and time.time() - json.loads(f.read_text(encoding="utf-8")).get("t", 0) < 43200:
        return
    U = "https://srhdpeuwpubsa.blob.core.windows.net/whdh/COVID/WHO-COVID-19-global-data.csv"
    by = {}
    for r in csv.DictReader(io.StringIO(get(U, 120).decode("utf-8-sig"))):
        by.setdefault(r["Country_code"], []).append(r)
    n = lambda x: int(float(x)) if x not in ("", None) else None
    last = max(r["Date_reported"] for v in by.values() for r in v)
    lim = time.strftime("%Y-%m-%d", time.gmtime(time.mktime(time.strptime(last, "%Y-%m-%d")) - 70 * 86400))
    out = {}
    for c, v in by.items():
        v = sorted((r for r in v if r["Date_reported"] >= lim and n(r["New_cases"]) is not None), key=lambda r: r["Date_reported"])
        if len(c.strip()) == 2 and v:
            r = v[-1]
            out[c] = [n(r["New_cases"]), n(r["New_deaths"]) or 0, r["Date_reported"], n(r["Cumulative_cases"]), n(r["Cumulative_deaths"])]
    print("covid", len(out), "son", last)
    if time.time() - time.mktime(time.strptime(last, "%Y-%m-%d")) > 75 * 86400:
        raise RuntimeError("covid verisi eski: " + last)
    if len(out) < 20:
        raise RuntimeError("covid az ülke")
    save("covid.json", {"t": int(time.time()), "last": last, "src": "WHO", "c": out})


ISO = {"Austria": "AT", "Belgium": "BE", "Bulgaria": "BG", "Croatia": "HR", "Cyprus": "CY", "Czechia": "CZ", "Denmark": "DK", "Estonia": "EE", "Finland": "FI", "France": "FR", "Germany": "DE", "Greece": "GR", "Hungary": "HU",
       "Iceland": "IS", "Ireland": "IE", "Italy": "IT", "Latvia": "LV", "Liechtenstein": "LI", "Lithuania": "LT", "Luxembourg": "LU", "Malta": "MT", "Netherlands": "NL", "Norway": "NO", "Poland": "PL", "Portugal": "PT", "Romania": "RO",
       "Slovakia": "SK", "Slovenia": "SI", "Spain": "ES", "Sweden": "SE"}
PAT = {"Influenza": "flu", "SARS-CoV-2": "cov", "RSV": "rsv"}


def erviss(rows_sent, rows_non, rows_sev):
    """Ülke başına son 12 hafta: pozitif test oranı (önce aile hekimi ağı, test azsa laboratuvar bildirimi) ve hastane yatışı."""
    A = {}
    for src, rows in (("s", rows_sent), ("n", rows_non)):
        for x in rows:
            c, k = ISO.get(x["countryname"]), PAT.get(x["pathogen"])
            if not c or not k or x["age"] != "total" or x["pathogentype"] not in (x["pathogen"], "total") or x["pathogensubtype"] not in ("total", x["pathogen"]) or x["indicator"] not in ("tests", "detections"):
                continue
            try:
                A.setdefault(c, {}).setdefault(k, {}).setdefault(x["yearweek"], {}).setdefault(src, {})[x["indicator"]] = float(x["value"])
            except ValueError:
                pass
    weeks = sorted({w for c in A.values() for k in c.values() for w in k})[-12:]
    out = {}
    for c, ks in A.items():
        for k, W in ks.items():
            pick = {}
            for src in "sn":
                L = [(w, W[w][src]) for w in weeks if src in W.get(w, {})]
                pick[src] = [(w, round(100 * v["detections"] / v["tests"], 1), int(v["tests"])) for w, v in L if v.get("tests", 0) >= 20 and v.get("detections", 1e9) <= v["tests"]]
            best = max(("s", "n"), key=lambda q: (pick[q][-1][0] if pick[q] else "", q == "s"))
            P = pick[best]
            if P and P[-1][0] >= weeks[-5]:
                out.setdefault(c, {})[k] = {"p": P[-1][1], "n": P[-1][2], "w": P[-1][0], "s": [[w, p] for w, p, _ in P]}
    sev = {}
    I = {"hospitaladmissions": 0, "ICUadmissions": 1, "deaths": 2}
    for x in rows_sev:
        c, k = ISO.get(x["countryname"]), PAT.get(x["pathogen"])
        if c and k and x["age"] == "total" and x["pathogentype"] in (x["pathogen"], "total") and x["indicator"] in I and x["yearweek"] >= weeks[-5]:
            try:
                sev.setdefault((c, k), {}).setdefault(x["yearweek"], [None] * 3)[I[x["indicator"]]] = int(float(x["value"]))
            except ValueError:
                pass
    for (c, k), W in sev.items():
        w = max(W)
        out.setdefault(c, {}).setdefault(k, {})["h"] = [w] + W[w]
    return out


def ecdc(prev):
    """Sayfa adresi tarih içerir ve değişmez: daha önce okunan sayfa yeniden istenmez. Sunucu 429 derse o tur bırakılır, eldekiler korunur."""
    B, seen, ev = "https://www.ecdc.europa.eu", set(), []
    have = {e["u"]: e for e in prev}
    for pg in range(2):
        h = get(f"{B}/en/public-health-events" + (f"?page={pg}" if pg else "")).decode("utf-8", "replace")
        for u, i, d, t in re.findall(r'<a href="(/en/public-health-events/(20[\w-]+)/(20\d\d-\d\d-\d\d))"[^>]*>(.*?)</a>', h, re.S):
            t = html.unescape(re.sub(r"<[^>]+>", "", t)).strip()
            if i in seen or not t:
                continue
            seen.add(i)
            if re.search(r"variant classification|HIV|Overview of respiratory|botulism|Salmonella|listeri|escherichia|foodborne|gathering", t, re.I):
                continue
            ev.append([i, t, d, u])
        time.sleep(6)
    out, new = [], 0
    for i, t, d, u in ev:
        if B + u in have:
            out.append(have[B + u])
            continue
        old = next((e for e in prev if e["i"] == i), None)
        if new < 0 or new >= 8:
            if old:
                out.append(old)
            continue
        try:
            time.sleep(8)
            h = get(B + u).decode("utf-8", "replace")
            new += 1
        except urllib.error.HTTPError as e:
            print("ecdc", u, e)
            if e.code == 429:
                new = -1
            if old:
                out.append(old)
            continue
        m = re.search(r"<main.*?</main>", h, re.S)
        x = re.sub(r"<(script|style|nav)\b.*?</\1>", " ", m.group(0) if m else h, flags=re.S)
        x = html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"</(p|li|h\d|td|div)>", ". ", x)))
        x = re.sub(r"[\s\u00a0\u202f\u2009]+", " ", x)
        k = x.find("Key facts")
        x = re.sub(r"(\d) (?=\d{3}(?!\d))", r"\1", x[k + 9 if k >= 0 else 0:])
        by, per = {}, ""
        N = r"((?:the )?[A-Z][A-Za-z\u00c0-\u017f'\u2019-]+(?: (?:and |of )?[A-Z][A-Za-z\u00c0-\u017f'\u2019-]+){0,3})"
        for n, v, w in re.findall(N + r" \((\d+) (?:[a-z-]+ ){0,3}?(cases?|deaths?)\b", x):
            c = by.setdefault(re.sub(r"^(and|by|the|in) ", "", n), [None, None])
            j = 0 if w.startswith("case") else 1
            if c[j] is None:
                c[j] = int(v)
        if not by:
            for q in re.findall(r"(?:highest|largest) (?:case counts?|number of cases)[^.]*?by ([^.]+)\.", x)[:1]:
                for n, v in re.findall(N + r" \((\d+)\)", q):
                    by.setdefault(re.sub(r"^(and|by|the|in) ", "", n), [int(v), None])
                p = re.search(r"\bIn ([A-Z][a-z]+ 20\d\d)", x)
                per = p.group(1) if p else ""
        out.append({"i": i, "ti": t, "d": d, "u": B + u, "by": [[n] + v for n, v in by.items()], "per": per, "b": x[:1500]})
    print("ecdc yeni", new, "olay", len(out), [(e["ti"][:30], len(e["by"])) for e in out])
    if not out:
        raise RuntimeError("ecdc az olay")
    return out


def health():
    f = OUT / "health.json"
    new = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    now, did = int(time.time()), 0
    if now - new.get("te", 0) > (3600 if new.get("ev") else 900):
        new["te"] = now
        did = 1
        try:
            new["ev"] = ecdc(new.get("ev") or [])
        except Exception as e:
            print("HATA ecdc", e)
    if now - new.get("t", 0) > 21600:
        try:
            R = "https://raw.githubusercontent.com/EU-ECDC/Respiratory_viruses_weekly_data/main/data/"
            rd = lambda n: csv.DictReader(io.StringIO(get(R + n, 180).decode("utf-8")))
            new["eu"] = erviss(rd("sentinelTestsDetectionsPositivity.csv"), rd("nonSentinelTestsDetections.csv"), rd("nonSentinelSeverity.csv"))
            new["t"] = now
            did = 1
            print("erviss ülke", len(new["eu"]), {c: {k: v.get("p") for k, v in new["eu"].get(c, {}).items()} for c in ("GR", "BG", "IT")})
        except Exception as e:
            print("HATA erviss", e)
    if did:
        save("health.json", new)


YB = "https://noaa-enterprise-rainrate-pds.s3.amazonaws.com/"


def kutuphane():
    try:
        import h5py, numpy, PIL  # noqa: F401,E401
    except ImportError:
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "numpy", "h5py", "pillow"], check=True, timeout=200)
        import site
        sys.path.append(site.getusersitepackages())


def yagis_parcala(ham, dz):
    """Dünya ızgarası (0,02 derece, 70K..60G) -> 0,06 derece, 45 x 65 derecelik 8 bit PNG parçaları: piksel = 16*kök(mm/sa), 255 = ölçüm yok."""
    import h5py
    import numpy as np
    from PIL import Image
    with h5py.File(io.BytesIO(ham), "r") as f:
        a = f["RRQPE"][:6498, :18000]
    if a.shape != (6498, 18000):
        raise RuntimeError("yağış ızgarası değişmiş: %s" % (a.shape,))
    b = a.reshape(2166, 3, 6000, 3).transpose(0, 2, 1, 3).reshape(2166, 6000, 9)
    var = b >= 0
    n = var.sum(2)
    v = np.where(var, b, 0).sum(2, dtype=np.int32) * .1 / np.maximum(n, 1)
    q = np.where(n > 3, np.clip(np.rint(16 * np.sqrt(v)), 0, 254), 255).astype(np.uint8)
    dz.mkdir(parents=True, exist_ok=True)
    for r in range(2):
        for c in range(8):
            Image.fromarray(q[r * 1083:(r + 1) * 1083, c * 750:(c + 1) * 750]).save(dz / ("%d_%d.png" % (c, r)), optimize=True)
    return float((q == 255).mean()), float(((q > 5) & (q < 255)).mean())


def yagis():
    """Son 2 saatin kareleri; her turda yalnız yeni kareler indirilir."""
    bas, D, simdi = time.time(), OUT / "yagis", int(time.time())
    D.mkdir(parents=True, exist_ok=True)
    aday = {}
    for g in range(3):
        t = time.gmtime(simdi - g * 3600)
        x = get(YB + "?list-type=2&prefix=BLEND/RainRate-Blend-INST/" + time.strftime("%Y/%m/%d/%H/", t)).decode("utf-8")
        for k, u, y, n in re.findall(r"<Key>([^<]*INST-GLB-(\d)_[^<]*_s(\d{12})[^<]*\.nc)</Key>.*?<Size>(\d+)", x, re.S):
            z = int(datetime.datetime.strptime(y, "%Y%m%d%H%M").replace(tzinfo=datetime.timezone.utc).timestamp())
            if int(n) > 2e5 and (int(u) >= 5 or simdi - z > 2100) and int(u) > aday.get(z, (0,))[0]:
                aday[z] = (int(u), k)
    son = sorted(aday)[-13:]
    if not son:
        raise RuntimeError("yağış dosyası yok")
    kutuphane()
    for z in reversed(son):
        if (D / str(z) / "7_1.png").exists():
            continue
        if time.time() - bas > 330:
            break
        try:
            print("yagis", z, "uydu", aday[z][0], "bos/yagisli", yagis_parcala(get(YB + aday[z][1], 60), D / str(z)), flush=True)
        except Exception as e:
            print("HATA yagis", z, e, flush=True)
            shutil.rmtree(D / str(z), ignore_errors=True)
    var = []
    for d in D.iterdir():
        if d.is_dir():
            if int(d.name) < simdi - 9600 or not (d / "7_1.png").exists():
                shutil.rmtree(d, ignore_errors=True)
            else:
                var.append(int(d.name))
    save("yagis/i.json", {"t": sorted(var)})


GIBS = "https://gibs.earthdata.nasa.gov/"
GOL = {"koycegiz": (36.93, 28.66)}


def gol():
    """Küçük göllerin su yüzeyi sıcaklığı: NASA VIIRS / MODIS yüzey sıcaklığı (1 km), son 12 günün bulutsuz geçişleri. 6 saatte bir."""
    f, simdi = OUT / "gol.json", int(time.time())
    if f.exists() and simdi - json.loads(f.read_text()).get("t", 0) < 21000:
        return
    kutuphane()
    from PIL import Image
    R = {}
    for e in re.findall(r"<ColorMapEntry([^>]*)>", get(GIBS + "colormaps/v1.3/MODIS_Land_Surface_Temp.xml").decode("utf-8")):
        c, v = re.search(r'rgb="(\d+),(\d+),(\d+)"', e), re.search(r' value="[\[(]?([\d.]+)', e)
        if c and v:
            R[tuple(map(int, c.groups()))] = float(v.group(1)) - 273.15
    out = {}
    for ad, (la, lo) in GOL.items():
        X = (lo + 180) / 360 * 128 * 256
        Y = (1 - math.log(math.tan(math.pi / 4 + math.radians(la) / 2)) / math.pi) / 2 * 128 * 256
        D = []
        for g in range(13):
            gun = time.strftime("%Y-%m-%d", time.gmtime(simdi - g * 86400))
            for k in ("VIIRS_NOAA20_Land_Surface_Temp_Day", "VIIRS_NOAA20_Land_Surface_Temp_Night", "VIIRS_NOAA21_Land_Surface_Temp_Night", "MODIS_Aqua_Land_Surface_Temp_Night"):
                try:
                    im = Image.open(io.BytesIO(get(GIBS + "wmts/epsg3857/best/%s/default/%s/GoogleMapsCompatible_Level7/7/%d/%d.png" % (k, gun, Y // 256, X // 256), 20))).convert("RGBA")
                except Exception:
                    continue
                p = im.getpixel((int(X) % 256, int(Y) % 256))
                if p[3] and p[:3] in R:
                    D.append(R[p[:3]])
        if len(D) >= 4:
            D.sort()
            ust = D[int(len(D) * .9)]
            D = [v for v in D if v > ust - 4]                       # bulut karışan geçişler soğuk çıkar
            out[ad] = {"su": round(D[len(D) // 2], 1), "n": len(D)}
            print("gol", ad, out[ad])
    if out:
        save("gol.json", {"t": simdi, **out})


def gkw_tazele():
    """GitHub zamanlayıcısı gözlem toplamayı günde birkaç kez çalıştırıyor; gözlem verisi 50 dakikadan eskiyse iş buradan başlatılır."""
    R = os.environ.get("GITHUB_REPOSITORY")
    if not R or not os.environ.get("GH_TOKEN"):
        return
    f, simdi = OUT / "tetik.json", int(time.time())
    son = json.loads(f.read_text()).get("gkw", 0) if f.exists() else 0
    m = json.loads(get("https://raw.githubusercontent.com/%s/obs-data/cloud/meta.json?t=%d" % (R, simdi)))
    yas = simdi - datetime.datetime.strptime(m["run"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=datetime.timezone.utc).timestamp()
    print("gozlem yasi", int(yas / 60), "dk")
    if yas > 3000 and simdi - son > 1700:
        subprocess.run(["gh", "workflow", "run", "obs-collect.yml", "--ref", "main", "-R", R], check=True, timeout=60)
        save("tetik.json", {"gkw": simdi})


OUT.mkdir(parents=True, exist_ok=True)
OK = []


def yap(*fs):
    for fn in fs:
        try:
            fn()
            OK.append(fn.__name__)
        except Exception as e:
            print("HATA", fn.__name__, e, flush=True)


# Uçaklar kendi kolunda toplanır; başka bir kaynağın yavaşlığı uçakların 10 dakikalık yenilenmesini geciktiremez.
A = threading.Thread(target=yap, args=(planes,), daemon=True)
B = threading.Thread(target=yap, args=(ships, buoys, health, covid), daemon=True)
C = threading.Thread(target=yap, args=(gkw_tazele, yagis, gol), daemon=True)
A.start()
B.start()
C.start()
A.join(560)
B.join(20 if "planes" in OK else 200)
C.join(5)
print("tamam", OK, "süren", [n for n, t in (("ucak", A), ("diger", B), ("yagis", C)) if t.is_alive()], flush=True)
sys.stdout.flush()
os._exit(0 if OK else 1)
