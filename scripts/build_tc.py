#!/usr/bin/env python3
"""Kasırga Takipçisi verisi (v20): NOAA NCEI IBTrACS "ACTIVE" listesinden aktif tropikal siklonları site/tc/active.json olarak yazar.

IBTrACS ACTIVE: son 7 günde etkin olan fırtınalar (NHC, JTWC, JMA, IMD, Météo-France, BoM, Fiji vb. kurumların geçici en iyi izi).
Tarayıcı CORS sorunu yaşamasın diye veri burada, sunucu tarafında alınır ve kendi sitemizden sunulur.
Başarısız olursa çıkış kodu 0 döner (isteğe bağlı adım); varsa eski tc/active.json korunur.

Çalıştırma:  python scripts/build_tc.py --site-root site [--csv yerel.csv]
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

URLS = [
    "https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.ACTIVE.list.v04r01.csv",
    "https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r00/access/csv/ibtracs.ACTIVE.list.v04r00.csv",
]
# ACTIVE listesi alınamaz ya da boş çıkarsa: son 3 yılın tam listesi (büyük dosya), yalnız son 7 günde etkin olanlar alınır
URLS_FALLBACK = [
    "https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs.last3years.list.v04r01.csv",
    "https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r00/access/csv/ibtracs.last3years.list.v04r00.csv",
]
MAX_AGE_H = 7 * 24
BASINS = {"NA": "Kuzey Atlantik", "EP": "Doğu Pasifik", "WP": "Batı Pasifik", "NI": "Kuzey Hint Okyanusu", "SI": "Güney Hint Okyanusu", "SP": "Güney Pasifik", "SA": "Güney Atlantik"}
ACTIVE_HOURS = 48            # son nokta bundan eskiyse "sona erdi" sayılır
MAX_TRACK = 90


def log(m):
    print(f"[tc] {m}", flush=True)


def fnum(x):
    try:
        v = float(str(x).strip())
        return v if v > -900 else None
    except Exception:
        return None


def category(kt):
    """Saffir-Simpson (1 dk ortalama rüzgâr, knot) -> 0 TD, 1 TS, 2.. 6 = Kat. 1-5."""
    if kt is None:
        return None
    if kt < 34:
        return "TD"
    if kt < 64:
        return "TS"
    for lim, c in ((83, 1), (96, 2), (113, 3), (137, 4)):
        if kt < lim:
            return c
    return 5


def parse(text, now=None):
    now = now or datetime.now(timezone.utc)
    rd = csv.reader(io.StringIO(text))
    head = next(rd)
    try:
        next(rd)                                                        # ikinci satır: birimler
    except StopIteration:
        return []
    col = {n: i for i, n in enumerate(head)}
    need = ("SID", "ISO_TIME", "LAT", "LON")
    if any(n not in col for n in need):
        raise ValueError("beklenen sütunlar yok")
    g = lambda r, n: (r[col[n]] if n in col and col[n] < len(r) else "")
    by = {}
    for r in rd:
        if len(r) < 10:
            continue
        sid = g(r, "SID").strip()
        if not sid:
            continue
        by.setdefault(sid, []).append(r)
    storms = []
    for sid, rows in by.items():
        pts = []
        for r in rows:
            try:
                t = datetime.strptime(g(r, "ISO_TIME").strip(), "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
            except ValueError:
                continue
            la, lo = fnum(g(r, "LAT")), fnum(g(r, "LON"))
            if la is None or lo is None:
                continue
            usa, wmo = fnum(g(r, "USA_WIND")), fnum(g(r, "WMO_WIND"))
            kt, src = (usa, "1 dk (ABD/JTWC)") if usa else ((wmo * 1.12, "10 dk (WMO) -> 1 dk kestirimi") if wmo else (None, ""))
            pres = fnum(g(r, "USA_PRES")) or fnum(g(r, "WMO_PRES"))
            pts.append({"t": t, "lat": la, "lon": lo, "kt": kt, "src": src, "pres": pres, "nature": g(r, "NATURE").strip(), "agency": g(r, "WMO_AGENCY").strip() or g(r, "USA_AGENCY").strip(),
                        "spd": fnum(g(r, "STORM_SPEED")), "dir": fnum(g(r, "STORM_DIR")), "name": g(r, "NAME").strip(), "basin": g(r, "BASIN").strip(), "season": g(r, "SEASON").strip()})
        if not pts:
            continue
        pts.sort(key=lambda p: p["t"])
        last = pts[-1]
        if last["nature"] == "NR":
            continue
        peak = max((p["kt"] for p in pts if p["kt"] is not None), default=None)
        name = last["name"] if last["name"] and last["name"].upper() != "NOT_NAMED" else "Adsız"
        age_h = (now - last["t"]).total_seconds() / 3600
        if age_h > MAX_AGE_H:
            continue
        step = max(1, len(pts) // MAX_TRACK)
        trk = [[round(p["lat"], 2), round(p["lon"], 2), None if p["kt"] is None else round(p["kt"]), p["t"].strftime("%Y-%m-%dT%H:%MZ")] for p in pts[::step]]
        if trk[-1][3] != last["t"].strftime("%Y-%m-%dT%H:%MZ"):
            trk.append([round(last["lat"], 2), round(last["lon"], 2), None if last["kt"] is None else round(last["kt"]), last["t"].strftime("%Y-%m-%dT%H:%MZ")])
        storms.append({
            "id": sid, "name": name.title() if name != "Adsız" else name, "basin": last["basin"], "basinName": BASINS.get(last["basin"], last["basin"]), "season": last["season"],
            "nature": last["nature"], "agency": last["agency"],
            "lat": round(last["lat"], 2), "lon": round(last["lon"], 2), "time": last["t"].strftime("%Y-%m-%dT%H:%MZ"),
            "kt": None if last["kt"] is None else round(last["kt"]), "kmh": None if last["kt"] is None else round(last["kt"] * 1.852), "windSrc": last["src"],
            "pres": None if last["pres"] is None else round(last["pres"]), "cat": category(last["kt"]),
            "peakKt": None if peak is None else round(peak), "peakCat": category(peak),
            "speedKt": None if last["spd"] is None else round(last["spd"]), "dir": None if last["dir"] is None else round(last["dir"]),
            "active": age_h <= ACTIVE_HOURS,
            "ageH": round(age_h, 1), "track": trk})
    storms.sort(key=lambda s: (not s["active"], -(s["kt"] or 0)))
    return storms


def fetch(urls):
    last = None
    for u in urls:
        try:
            req = urllib.request.Request(u, headers={"User-Agent": "GakMaps-data/1.0 (+https://gakmap.online)"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read().decode("utf-8", "replace"), u
        except Exception as e:                                          # noqa: BLE001
            last = e
            log(f"alınamadı: {u} ({e!r})")
    raise RuntimeError(f"IBTrACS ACTIVE alınamadı: {last!r}")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--site-root", default="site")
    ap.add_argument("--csv", help="yerel CSV (test)")
    a = ap.parse_args(argv)
    out = Path(a.site_root) / "tc"
    try:
        if a.csv:
            text, src = Path(a.csv).read_text(encoding="utf-8"), a.csv
            storms = parse(text)
        else:
            storms = []
            try:
                text, src = fetch(URLS)
                storms = parse(text)
            except Exception as e:                                      # noqa: BLE001
                log(f"ACTIVE kullanılamadı: {e!r}")
            if not storms:
                log("ACTIVE boş ya da alınamadı; last3years deneniyor")
                text, src = fetch(URLS_FALLBACK)
                storms = parse(text)
    except Exception as e:                                              # noqa: BLE001
        log(f"atlandı: {e!r}")
        return 0
    out.mkdir(parents=True, exist_ok=True)
    doc = {"version": 1, "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "NOAA NCEI IBTrACS (ACTIVE)", "sourceUrl": src,
           "note": "Geçici en iyi iz (provisional); kurumlar sonradan düzeltebilir. Resmi uyarı değildir.", "storms": storms}
    (out / "active.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"{len(storms)} fırtına yazıldı ({sum(1 for s in storms if s['active'])} aktif) -> {out/'active.json'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
