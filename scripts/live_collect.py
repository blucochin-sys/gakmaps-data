#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps canlı takip verisi (live-data dalı).
  planes.json : adsb.lol (ADS-B gönüllü alıcı ağı, ODbL) uçak konumları. İstemci hız ve yönle ileri taşır.
  buoys.json  : NOAA NDBC şamandıra ve kıyı istasyonları (son gözlem)
  ships.json  : NOAA NDBC gönüllü gözlem gemileri; AISSTREAM_KEY tanımlıysa aisstream.io küresel AIS konumları
Bir kaynak hata verirse önceki dosya korunur.
"""
import asyncio
import html
import json
import math
import os
import re
import sys
import time
import urllib.request
from pathlib import Path

UA = {"User-Agent": "gakmaps-data/1.0 (+https://gakmap.online)"}
OUT = Path(sys.argv[1])


def get(u, t=40):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=t) as r:
        return r.read()


def save(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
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


def planes():
    ac, fail, n = {}, 0, 0
    try:                                                          # yanıt vermeyen çemberlerde 15 dakikadan yeni önceki konumlar kalsın
        for a in json.loads((OUT / "planes.json").read_text(encoding="utf-8"))["ac"]:
            if time.time() - a[10] < 900:
                ac[a[0]] = a
    except Exception:
        pass
    for la, lo in circles():
        n += 1
        for k in range(2):
            try:
                j = json.loads(get(f"https://api.adsb.lol/v2/point/{la}/{lo}/250", 25))
                now = j.get("now", time.time() * 1000) / 1000
                for a in j.get("ac", []):
                    if "lat" not in a or "lon" not in a or a.get("seen_pos", 0) > 90:
                        continue
                    alt = a.get("alt_baro")
                    alt = 0 if alt == "ground" else (alt if isinstance(alt, (int, float)) else a.get("alt_geom") or -1)
                    ac[a["hex"].strip("~")] = [a["hex"].strip("~"), (a.get("flight") or "").strip(), a.get("r") or "", a.get("t") or "", round(a["lat"], 4), round(a["lon"], 4), int(alt),
                                    round(a.get("gs") or 0), round(a.get("track") or a.get("true_heading") or 0), int(a.get("baro_rate") or 0), int(now - a.get("seen_pos", 0))]
                break
            except Exception as e:
                if k:
                    fail += 1
                    print("planes", la, lo, e)
                time.sleep(6)
        time.sleep(1.1)
    print("uçak", len(ac), "istek", n, "hata", fail)
    if len(ac) < 300:
        raise RuntimeError("çok az uçak")
    save("planes.json", {"t": int(time.time()), "src": "adsb.lol (ODbL)", "ac": list(ac.values())})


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


async def ais(key, secs=75):
    import websockets
    got = {}
    async with websockets.connect("wss://stream.aisstream.io/v0/stream", open_timeout=20) as ws:
        await ws.send(json.dumps({"APIKey": key, "BoundingBoxes": [[[-90, -180], [90, 180]]], "FilterMessageTypes": ["PositionReport", "ShipStaticData"]}))
        t0 = time.time()
        while time.time() - t0 < secs:
            m = json.loads(await asyncio.wait_for(ws.recv(), 20))
            md = m.get("MetaData", {})
            i = str(md.get("MMSI", ""))
            if len(i) != 9:
                continue
            s = got.setdefault(i, [i, "", None, None, 0, 0, 0, "", int(time.time())])
            s[1] = (md.get("ShipName") or s[1]).strip()
            if md.get("latitude") is not None:
                s[2], s[3] = round(md["latitude"], 4), round(md["longitude"], 4)
            pr = m.get("Message", {}).get("PositionReport")
            if pr:
                s[4], s[5] = pr.get("Sog", 0), round(pr.get("Cog", 0))
            sd = m.get("Message", {}).get("ShipStaticData")
            if sd:
                s[6], s[7] = sd.get("Type", 0), (sd.get("Destination") or "").strip()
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


OUT.mkdir(parents=True, exist_ok=True)
ok = 0
for fn in (planes, buoys, ships):
    try:
        fn()
        ok += 1
    except Exception as e:
        print("HATA", fn.__name__, e)
sys.exit(0 if ok else 1)
