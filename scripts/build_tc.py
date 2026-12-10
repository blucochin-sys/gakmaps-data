#!/usr/bin/env python3
"""Kasırga Takipçisi verisi (v20): NOAA NCEI IBTrACS "ACTIVE" listesinden aktif tropikal siklonları site/tc/active.json olarak yazar.

IBTrACS ACTIVE: son 7 günde etkin olan fırtınalar (NHC, JTWC, JMA, IMD, Météo-France, BoM, Fiji vb. kurumların geçici en iyi izi).
Tarayıcı CORS sorunu yaşamasın diye veri burada, sunucu tarafında alınır ve kendi sitemizden sunulur.
Başarısız olursa çıkış kodu 0 döner (isteğe bağlı adım); varsa eski tc/active.json korunur.

v21: IBTrACS birkaç günde bir güncellendiği için güncel fırtınaları geç gösterebilir. Bu yüzden ikinci bir kaynak eklendi:
GDACS (BM/AB ortak uyarı sistemi; RSMC/JTWC/NHC verilerini yayımlar). GDACS'ta "iscurrent" olan fırtınalar IBTrACS'ta yoksa ya da
IBTrACS'tan daha yeniyse listeye eklenir/yerine geçer. GDACS rüzgârı yalnızca son konum için verir (km/sa, ortalama süresi kuruma göre değişir).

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
GDACS_LIST = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC&alertlevel=Green;Orange;Red&fromdate={d0}&todate={d1}"
GDACS_GEOM = "https://www.gdacs.org/gdacsapi/api/polygons/getgeometry?eventtype=TC&eventid={eid}&episodeid={ep}"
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


def basin_of(lat, lon):
    """Konumdan yaklaşık IBTrACS havzası kodu."""
    lon = ((lon + 180) % 360) - 180
    if lat >= 0:
        if 40 <= lon < 100:
            return "NI"
        if lon >= 100 or lon < -140:
            return "WP"
        if lon < -80:
            return "EP"
        return "NA"
    if 20 <= lon < 135:
        return "SI"
    if lon >= 135 or lon < -70:
        return "SP"
    return "SA"


def _first_xy(coords):
    """GeoJSON koordinat ağacındaki ilk [boylam, enlem] çifti."""
    while isinstance(coords, list) and coords and isinstance(coords[0], list):
        coords = coords[0]
    if isinstance(coords, list) and len(coords) >= 2:
        return float(coords[0]), float(coords[1])
    return None


def _label_time(label, ref):
    """'09/12 06:00 UTC' -> datetime (yıl ref'ten; yıl dönümünde düzeltilir)."""
    import re
    m = re.match(r"\s*(\d{1,2})/(\d{1,2})\s+(\d{1,2}):(\d{2})", str(label))
    if not m:
        return None
    d, mo, h, mi = (int(x) for x in m.groups())
    try:
        t = datetime(ref.year, mo, d, h, mi, tzinfo=timezone.utc)
    except ValueError:
        return None
    if t - ref > timedelta(days=200):
        t = t.replace(year=ref.year - 1)
    elif ref - t > timedelta(days=200):
        t = t.replace(year=ref.year + 1)
    return t


def gdacs_track(geom, ref):
    """getgeometry çıktısından [(t, lat, lon)] konum listesi (zamana göre sıralı, yinelenen zamanlar atılır)."""
    pts = {}
    for f in (geom or {}).get("features", []):
        pr = f.get("properties") or {}
        if not str(pr.get("Class", "")).startswith("Point_Polygon_Point"):
            continue
        t = _label_time(pr.get("polygonlabel", ""), ref)
        xy = _first_xy((f.get("geometry") or {}).get("coordinates"))
        if t is None or xy is None:
            continue
        pts[t] = (xy[1], xy[0])
    return [(t, la, lo) for t, (la, lo) in sorted(pts.items())]


def parse_gdacs(listing, geoms, now=None):
    """listing: geteventlist JSON; geoms: {eventid: getgeometry JSON}. IBTrACS ile aynı biçimde fırtına listesi döner."""
    now = now or datetime.now(timezone.utc)
    out = []
    for f in (listing or {}).get("features", []):
        pr = f.get("properties") or {}
        xy = _first_xy((f.get("geometry") or {}).get("coordinates"))
        if xy is None:
            continue
        try:
            last_t = datetime.strptime(str(pr.get("todate", ""))[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc)
        except ValueError:
            continue
        age_h = (now - last_t).total_seconds() / 3600
        cur = str(pr.get("iscurrent", "")).lower() == "true"
        if age_h > MAX_AGE_H and not cur:
            continue
        name = str(pr.get("eventname", "")).split("-")[0].strip().title() or "Adsız"
        sev = (pr.get("severitydata") or {}).get("severity")
        kt = None
        try:
            kt = float(sev) / 1.852 if sev is not None and float(sev) > 0 else None
        except (TypeError, ValueError):
            kt = None
        lat, lon = xy[1], xy[0]
        eid = pr.get("eventid")
        trk_all = gdacs_track(geoms.get(str(eid)) or geoms.get(eid), last_t)
        past = [p for p in trk_all if p[0] <= last_t + timedelta(hours=1)]
        fut = [p for p in trk_all if p[0] > last_t + timedelta(hours=1)]
        if not past or abs(past[-1][1] - lat) > 3 or abs(past[-1][2] - lon) > 3:
            past = past + [(last_t, lat, lon)]
        trk = [[round(la, 2), round(lo, 2), None, t.strftime("%Y-%m-%dT%H:%MZ")] for t, la, lo in past]
        if kt is not None:
            trk[-1][2] = round(kt)
        fc = [[round(la, 2), round(lo, 2), t.strftime("%Y-%m-%dT%H:%MZ")] for t, la, lo in fut]
        b = basin_of(lat, lon)
        st = {
            "id": f"GDACS{eid}", "name": name, "basin": b, "basinName": BASINS.get(b, b), "season": str(last_t.year),
            "nature": "TS", "agency": str(pr.get("source", "") or "GDACS"),
            "lat": round(lat, 2), "lon": round(lon, 2), "time": last_t.strftime("%Y-%m-%dT%H:%MZ"),
            "kt": None if kt is None else round(kt), "kmh": None if kt is None else round(kt * 1.852), "windSrc": "GDACS/RSMC (ortalama süresi kuruma göre değişir)",
            "pres": None, "cat": category(kt), "peakKt": None if kt is None else round(kt), "peakCat": category(kt),
            "speedKt": None, "dir": None, "active": cur and age_h <= ACTIVE_HOURS + 24, "ageH": round(age_h, 1), "track": trk, "forecast": fc, "src": "gdacs"}
        out.append(st)
    return out


def merge_storms(ib, gd):
    """Aynı adlı fırtınada daha yeni konumu olanı seçer; yalnız bir kaynakta olanları ekler."""
    res = {}
    for s in ib:
        key = s["name"].upper() if s["name"] != "Adsız" else s["id"]
        res[key] = s
    for g in gd:
        key = g["name"].upper()
        o = res.get(key)
        if o is None or g["ageH"] + 6 < o["ageH"] or (o["time"] < g["time"] and g["ageH"] < o["ageH"]):
            if o is not None and o.get("track"):
                # IBTrACS izi daha ayrıntılıysa onu koru, yalnızca son konum/şiddeti GDACS'tan al
                g = dict(g)
                g["track"] = [q for q in o["track"] if q[3] < g["track"][0][3]] + g["track"] if g["track"] else o["track"]
                g["peakKt"] = max(x for x in (g.get("peakKt"), o.get("peakKt")) if x is not None) if (g.get("peakKt") or o.get("peakKt")) else None
                g["peakCat"] = category(g["peakKt"])
            res[key] = g
    out = list(res.values())
    out.sort(key=lambda s: (not s["active"], -(s["kt"] or 0)))
    return out


def fetch_json(url, timeout=45):
    req = urllib.request.Request(url, headers={"User-Agent": "GakMaps-data/1.0 (+https://gakmap.online)", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def gdacs_storms(now=None):
    now = now or datetime.now(timezone.utc)
    lst = fetch_json(GDACS_LIST.format(d0=(now - timedelta(days=10)).strftime("%Y-%m-%d"), d1=(now + timedelta(days=1)).strftime("%Y-%m-%d")))
    geoms = {}
    for f in lst.get("features", []):
        pr = f.get("properties") or {}
        eid, ep = pr.get("eventid"), pr.get("episodeid")
        if eid is None:
            continue
        try:
            geoms[str(eid)] = fetch_json(GDACS_GEOM.format(eid=eid, ep=ep), timeout=90)
        except Exception as e:                                          # noqa: BLE001
            log(f"GDACS iz alınamadı {eid}: {e!r}")
    return parse_gdacs(lst, geoms, now)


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
    ap.add_argument("--no-gdacs", action="store_true", help="GDACS kaynağını kullanma")
    a = ap.parse_args(argv)
    out = Path(a.site_root) / "tc"
    storms, src = [], ""
    try:
        if a.csv:
            text, src = Path(a.csv).read_text(encoding="utf-8"), a.csv
            storms = parse(text)
        else:
            try:
                text, src = fetch(URLS)
                storms = parse(text)
            except Exception as e:                                      # noqa: BLE001
                log(f"ACTIVE kullanılamadı: {e!r}")
            if not storms:
                log("ACTIVE boş ya da alınamadı; last3years deneniyor")
                try:
                    text, src = fetch(URLS_FALLBACK)
                    storms = parse(text)
                except Exception as e:                                  # noqa: BLE001
                    log(f"last3years kullanılamadı: {e!r}")
    except Exception as e:                                              # noqa: BLE001
        log(f"IBTrACS atlandı: {e!r}")
    log(f"IBTrACS: {len(storms)} fırtına")
    gd = []
    if not a.csv and not a.no_gdacs:
        try:
            gd = gdacs_storms()
            log(f"GDACS: {len(gd)} fırtına ({sum(1 for g in gd if g['active'])} aktif)")
        except Exception as e:                                          # noqa: BLE001
            log(f"GDACS alınamadı: {e!r}")
    if gd:
        storms = merge_storms(storms, gd)
        src = (src + " + " if src else "") + "GDACS"
    if not storms and not src:
        log("hiçbir kaynak alınamadı; eski dosya korunuyor")
        return 0
    out.mkdir(parents=True, exist_ok=True)
    doc = {"version": 1, "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "NOAA NCEI IBTrACS + GDACS", "sourceUrl": src,
           "note": "Geçici en iyi iz (provisional); kurumlar sonradan düzeltebilir. Resmi uyarı değildir.", "storms": storms}
    (out / "active.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"{len(storms)} fırtına yazıldı ({sum(1 for s in storms if s['active'])} aktif) -> {out/'active.json'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
