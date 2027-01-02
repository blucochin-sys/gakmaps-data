#!/usr/bin/env python3
"""GakMaps gozlem toplayici: METAR, NDBC samandira, GMGSI uydu (GKW / GKW-ME kirpmalari).

Kullanim: obs_collect.py <cikti_klasoru>
Cikti:
  metar.json, buoy.json, meta.json, sat_attrs.json
  sat/<bolge>_<YYYYMMDDHH>.npz   (uint8 kirpma, son 12 saat tutulur)
"""
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET

import numpy as np

OUT = sys.argv[1] if len(sys.argv) > 1 else "obs_out"
os.makedirs(os.path.join(OUT, "sat"), exist_ok=True)
REGIONS = {"gkw": (34, 71, -25, 45), "gkwme": (12, 56, -18, 95)}  # la0, la1, lo0, lo1
UNION = (12, 71, -25, 95)
KEEP_HOURS = 12
HDR = {"User-Agent": "gakmaps-obs/1.0 (github.com/blucochin-sys/gakmaps-data)"}
KT = 0.514444


def get(url, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=HDR)
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(2 + 3 * i)
    raise RuntimeError("indirilemedi %s: %s" % (url, last))


def num(v):
    try:
        if v is None:
            return None
        f = float(v)
        return None if np.isnan(f) else f
    except (TypeError, ValueError):
        return None


def collect_metar():
    la0, la1, lo0, lo1 = UNION
    # API cagri basina ~400 kayit verir: bolgeyi karolara bol
    lats = [la0, 35, 50, la1]
    lons = [lo0, 35, lo1]
    rows, seen = [], set()
    for i in range(3):
        for j in range(2):
            url = "https://aviationweather.gov/api/data/metar?bbox=%s,%s,%s,%s&format=json&hours=2" % (
                lats[i], lons[j], lats[i + 1], lons[j + 1])
            try:
                part = json.loads(get(url).decode("utf-8"))
            except Exception as e:  # noqa: BLE001
                print("metar kare hata", url, e)
                continue
            print("metar kare", i, j, len(part))
            for r in part:
                key = (r.get("icaoId"), r.get("obsTime"))
                if key in seen:
                    continue
                seen.add(key)
                rows.append(r)
    latest = {}
    hist = []
    for r in rows:
        k = r.get("icaoId")
        if not k:
            continue
        t = r.get("obsTime") or 0
        raw = r.get("rawOb") or ""
        _ws, _wd = num(r.get("wspd")), r.get("wdir")
        if "MPS" in raw and _ws is not None:
            _ws *= 1.94384
        hist.append([k, t, num(r.get("lat")), num(r.get("lon")), num(r.get("elev")), num(r.get("temp")),
                     None if isinstance(_wd, str) else num(_wd),
                     None if _ws is None else round(_ws * KT, 2), num(r.get("altim")), r.get("wxString") or ""])
        if k not in latest or t > latest[k]["t"]:
            ws = num(r.get("wspd"))
            gs = num(r.get("wgst"))
            # API knot verir; MPS raporlarinda sayi m/s kalabilir -> knot'a cevir
            if "MPS" in raw:
                ws = None if ws is None else ws * 1.94384
                gs = None if gs is None else gs * 1.94384
            wd = r.get("wdir")
            wd = num(wd) if not isinstance(wd, str) else None  # VRB -> None
            alt = num(r.get("altim"))
            latest[k] = {
                "id": k, "t": t, "lat": num(r.get("lat")), "lon": num(r.get("lon")),
                "elev": num(r.get("elev")), "temp": num(r.get("temp")), "dewp": num(r.get("dewp")),
                "wdir": wd, "ws_ms": None if ws is None else round(ws * KT, 2),
                "gust_ms": None if gs is None else round(gs * KT, 2),
                "slp_hpa": alt, "vis": r.get("visib"), "wx": r.get("wxString"),
                "cover": r.get("cover"),
            }
    out = [v for v in latest.values() if v["lat"] is not None and v["lon"] is not None]
    json.dump(out, open(os.path.join(OUT, "metar.json"), "w"), separators=(",", ":"))
    # gecmis raporlar: [id, t, lat, lon, elev, temp, wdir, ws_ms, slp, hava]  (hava: METAR havadurumu kodu, bos = yagis yok)
    hp = os.path.join(OUT, "metar_hist.json")
    prev = []
    if os.path.exists(hp):
        try:
            prev = json.load(open(hp))
        except Exception:  # noqa: BLE001
            prev = []
    lim = time.time() - 14 * 3600
    merged = {}
    for r in prev + hist:
        if r[1] and r[1] >= lim:
            merged[(r[0], r[1])] = r
    hist = list(merged.values())
    json.dump(hist, open(hp, "w"), separators=(",", ":"))
    return len(out)


def collect_buoy():
    la0, la1, lo0, lo1 = UNION
    txt = get("https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt").decode("utf-8", "replace")
    out = []
    for ln in txt.splitlines():
        if not ln.strip() or ln.startswith("#"):
            continue
        p = ln.split()
        if len(p) < 21:
            continue
        lat, lon = num(p[1]), num(p[2])
        if lat is None or lon is None or not (la0 <= lat <= la1 and lo0 <= lon <= lo1):
            continue
        g = lambda i: None if p[i] == "MM" else num(p[i])  # noqa: E731
        try:
            t = int(dt.datetime(int(p[3]), int(p[4]), int(p[5]), int(p[6]), int(p[7]), tzinfo=dt.timezone.utc).timestamp())
        except ValueError:
            continue
        out.append({"id": p[0], "t": t, "lat": lat, "lon": lon, "wdir": g(8), "ws_ms": g(9), "gust_ms": g(10),
                    "wave_m": g(11), "slp_hpa": g(15), "air": g(17), "sst": g(18), "dewp": g(19)})
    json.dump(out, open(os.path.join(OUT, "buoy.json"), "w"), separators=(",", ":"))
    return len(out)


def gmgsi_key(t):
    pre = "GMGSI_LW/%04d/%02d/%02d/%02d/" % (t.year, t.month, t.day, t.hour)
    xml = get("https://noaa-gmgsi-pds.s3.amazonaws.com/?list-type=2&prefix=" + pre).decode("utf-8")
    ns = {"s": "http://s3.amazonaws.com/doc/2006-03-01/"}
    keys = [e.text for e in ET.fromstring(xml).findall(".//s:Key", ns) if e.text.endswith(".nc")]
    return sorted(keys)[-1] if keys else None


def read_nc(path):
    import h5py
    with h5py.File(path, "r") as f:
        cand = [(k, f[k]) for k in f.keys() if isinstance(f[k], h5py.Dataset) and f[k].ndim >= 2]
        dname, ds = max(cand, key=lambda kv: (kv[1].ndim == 3, kv[1].size) if kv[0] not in ("lat", "lon") else (False, 0))
        arr = np.array(ds[...]).reshape(ds.shape[-2], ds.shape[-1])
        attrs = {}
        for k, v in ds.attrs.items():
            try:
                attrs[k] = v.tolist() if hasattr(v, "tolist") else str(v)
            except Exception:  # noqa: BLE001
                attrs[k] = str(v)
        lat = np.array(f["lat"][...]) if "lat" in f else None
        lon = np.array(f["lon"][...]) if "lon" in f else None
        glob = {k: (v.tolist() if hasattr(v, "tolist") else str(v)) for k, v in f.attrs.items()}
    return dname, arr, lat, lon, attrs, glob


def collect_sat(now):
    done, meta = [], {}
    for back in range(1, 8):  # 1..7 saat geri; en yeni mevcut olanlari al
        t = now - dt.timedelta(hours=back)
        tag = t.strftime("%Y%m%d%H")
        if all(os.path.exists(os.path.join(OUT, "sat", "%s_%s.npz" % (r, tag))) for r in REGIONS):
            done.append(tag)
            continue
        key = gmgsi_key(t)
        if not key:
            continue
        tmp = os.path.join(OUT, "_g.nc")
        open(tmp, "wb").write(get("https://noaa-gmgsi-pds.s3.amazonaws.com/" + key))
        dname, arr, lat, lon, attrs, glob = read_nc(tmp)
        os.remove(tmp)
        if not os.path.exists(os.path.join(OUT, "sat_attrs.json")):
            json.dump({"dataset": dname, "attrs": attrs, "global": glob, "key": key},
                      open(os.path.join(OUT, "sat_attrs.json"), "w"), indent=1, default=str)
        lat1, lon1 = lat[:, 0], ((lon[0, :] + 180) % 360) - 180
        for name, (la0, la1, lo0, lo1) in REGIONS.items():
            r = np.where((lat1 >= la0) & (lat1 <= la1))[0]
            c = np.where((lon1 >= lo0) & (lon1 <= lo1))[0]
            c = c[np.argsort(lon1[c])]
            sub = arr[r[0]:r[-1] + 1][:, c]
            np.savez_compressed(os.path.join(OUT, "sat", "%s_%s.npz" % (name, tag)), d=sub.astype(np.uint8),
                                lat=lat1[r[0]:r[-1] + 1].astype(np.float32), lon=lon1[c].astype(np.float32))
            meta[name] = list(sub.shape)
        done.append(tag)
    # eski dosyalari sil
    lim = (now - dt.timedelta(hours=KEEP_HOURS)).strftime("%Y%m%d%H")
    for fn in os.listdir(os.path.join(OUT, "sat")):
        m = re.search(r"_(\d{10})\.npz$", fn)
        if m and m.group(1) < lim:
            os.remove(os.path.join(OUT, "sat", fn))
    return sorted(done), meta


def main():
    now = dt.datetime.now(dt.timezone.utc)
    info = {"run_utc": now.strftime("%Y-%m-%dT%H:%MZ"), "errors": []}
    for name, fn in (("metar", collect_metar), ("buoy", collect_buoy)):
        try:
            info[name] = fn()
            print(name, "ok", info[name])
        except Exception as e:  # noqa: BLE001
            info["errors"].append("%s: %s" % (name, e))
            print(name, "HATA", e)
    try:
        info["sat_hours"], info["sat_shapes"] = collect_sat(now)
        print("sat ok", info["sat_hours"], info["sat_shapes"])
    except Exception as e:  # noqa: BLE001
        info["errors"].append("sat: %s" % e)
        print("sat HATA", e)
    json.dump(info, open(os.path.join(OUT, "meta.json"), "w"), indent=1)
    return 0 if not info["errors"] else 1


if __name__ == "__main__":
    sys.exit(main())
