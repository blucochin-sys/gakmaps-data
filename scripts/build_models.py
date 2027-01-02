#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps ek veri hattı (model-data dalı). Ana yayından (Pages) bağımsız ve paralel çalışır.

  hr   : ECMWF IFS 0,1° (9 km) yağış, kar ve 2 m sıcaklık, bölge kutuları  -> hr/manifest.json, hr/<bölge>/sNNN.bin.gz
  cur  : ECMWF yüzey deniz akıntısı (sve, svn) ve kar kalınlığı (sd, rsn), 0,25° küresel -> cur/manifest.json, cur/sNNN.bin.gz, cur/dNNN.bin.gz
  gem  : ECCC GEM (GDPS 15 km) küresel                                     -> gem/manifest.json, gem/steps, gem/t025, gem/r025
  fmi  : FMI HARMONIE-AROME (MEPS) Kuzey Avrupa                            -> fmi/manifest.json, fmi/steps

Kullanım:  python scripts/build_models.py --only hr --out out
"""
from __future__ import annotations

import argparse
import datetime as dt
import gzip
import json
import re
import sys
import time
import traceback
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_grib as bg    # noqa: E402
import build_extra as be   # noqa: E402
import build_aux as ba     # noqa: E402

log, iso, write_json = bg.log, bg.iso, bg.write_json
NOW = dt.datetime.now(dt.timezone.utc)
SOURCES = ["aws", "google", "ecmwf"]
STEPS = list(range(0, 145, 3)) + list(range(150, 241, 6))

# bölge: (enlem alt, üst, boylam batı, doğu)
REGIONS = {"eu": (12.0, 72.0, -25.0, 70.0), "na": (12.0, 62.0, -135.0, -55.0), "as": (0.0, 55.0, 70.0, 150.0)}


def pack(a, scale):
    """float -> int16 kod -> satır farkı -> [yüksek bayt][düşük bayt] (hiq_pack ile aynı biçim)."""
    q = np.where(np.isfinite(a), np.clip(np.rint(np.nan_to_num(a) * scale), -32767, 32767), -32768).astype(np.int32)
    d = q.copy()
    d[:, 1:] = q[:, 1:] - q[:, :-1]
    d = (d & 0xFFFF).astype(np.uint16)
    return (d >> 8).astype(np.uint8).tobytes() + (d & 255).astype(np.uint8).tobytes()


def put(path, blob):
    path.parent.mkdir(parents=True, exist_ok=True)
    data = gzip.compress(blob, 7, mtime=0)
    path.write_bytes(data)
    return len(data)


def pick_ec(last, res):
    for run in bg.candidate_runs(NOW, 6):
        if run.hour % 12:
            continue
        for src in SOURCES:
            if bg.http_ok(ba.ec_base(bg.SOURCES[src], run, last, res=res) + ".index"):
                return run
    raise SystemExit(f"ECMWF {res}: tam çalıştırma yok")


# ------------------------------------------------------------------ 9 km
def build_hr(out):
    run = pick_ec(240, "0p1")
    log(f"ECMWF 0,1°: {iso(run)}")
    table = {("tp", "sfc", ""): "tp", ("sf", "sfc", ""): "sf", ("2t", "sfc", ""): "t"}

    def work(s):
        for k in range(2):
            try:
                msgs = ba.ec_fetch(SOURCES, run, s, {"tp", "sf", "t"}, table=table, res="0p1")
                res = {}
                for key, b in msgs.items():
                    m = be.decode_message(b)
                    v = m["values"]
                    for rg, (la0, la1, lo0, lo1) in REGIONS.items():
                        iy = np.where((m["lats"] >= la0 - .01) & (m["lats"] <= la1 + .01))[0]
                        ix = np.where((m["lons"] >= lo0 - .01) & (m["lons"] <= lo1 + .01))[0]
                        res[(rg, key)] = v[iy[0]:iy[-1] + 1, ix[0]:ix[-1] + 1].astype(np.float32)
                return res, None
            except Exception as e:
                err = e
                time.sleep(3)
        return None, err

    prev, prev_s, t0, total = {}, None, time.time(), 0
    man = {"version": 1, "run": iso(run), "generated": iso(NOW), "grid": .1, "fields": ["rain", "snow", "temp"], "scale": [100, 100, 10],
           "attribution": bg.ATTRIBUTION, "regions": {}}
    first = {}
    for s, (r, err) in be.prefetch(work, STEPS, 4, 6):
        if err is not None:
            log(f"  T+{s}: {err}")
            continue
        for rg, box in REGIONS.items():
            t = r.get((rg, "t"))
            if t is None:
                continue
            tp, sf = r.get((rg, "tp")), r.get((rg, "sf"))
            tp = np.zeros_like(t) if tp is None else np.nan_to_num(tp) * 1000.0
            sf = np.zeros_like(t) if sf is None else np.nan_to_num(sf) * 1000.0
            if s == 0:
                first[rg] = t
                prev[rg] = (tp * 0, sf * 0)
                continue
            p = prev.get(rg)
            dh = float(s - (prev_s or 0))
            if p is None:
                p = (tp * 0, sf * 0)
            rain, snow = np.clip(tp - p[0], 0, None) / dh, np.clip(sf - p[1], 0, None) / dh
            prev[rg] = (tp, sf)
            ent = man["regions"].setdefault(rg, {"minLat": box[0], "minLon": box[2], "rows": t.shape[0], "cols": t.shape[1], "steps": {}})
            jobs = [(s, t)] + ([(0, first[rg])] if rg in first and "0" not in ent["steps"] else [])
            for ss, tt in jobs:                                             # T+0: birikim yok, ilk aralığın hızı kullanılır
                rel = f"{rg}/s{ss:03d}.bin.gz"
                total += put(out / "hr" / rel, pack(rain, 100) + pack(snow, 100) + pack(tt - 273.15, 10))
                ent["steps"][str(ss)] = rel
        prev_s = s
        if s % 24 == 0:
            log(f"  T+{s} ({time.time() - t0:.0f} sn, {total / 1e6:.0f} MB)")
    if not man["regions"] or min(len(x["steps"]) for x in man["regions"].values()) < 40:
        raise SystemExit("9 km: yeterli adım yok")
    write_json(out / "hr" / "manifest.json", man)
    log(f"9 km tamam: {total / 1e6:.0f} MB, {time.time() - t0:.0f} sn")


# ------------------------------------------------------------------ akıntı ve kar kalınlığı
def ic_akinti(run, steps, lat, lon):
    """Küresel modelin çözmediği kapalı denizlerin (Hazar, Azak) yüzey akıntısı; hata olursa boş kalır, diğer denizler etkilenmez."""
    try:
        import ic_deniz as icd
        table = {("10u", "sfc", ""): "u", ("10v", "sfc", ""): "v"}

        def work(s):
            try:
                m = {k: be.decode_message(b) for k, b in ba.ec_fetch(SOURCES, run, s, {"u", "v"}, table=table).items()}
                la, lo, r = m["u"]["lats"], m["u"]["lons"], {}
                for ad, d in icd.DENIZ.items():
                    a0, a1, b0, b1 = d["kutu"]
                    iy, ix = np.where((la >= a0 - .6) & (la <= a1 + .6))[0], np.where((lo >= b0 - .6) & (lo <= b1 + .6))[0]
                    r[ad] = (la[iy], lo[ix], m["u"]["values"][np.ix_(iy, ix)].astype(np.float64), m["v"]["values"][np.ix_(iy, ix)].astype(np.float64))
                return r, None
            except Exception as e:      # noqa: BLE001
                return None, e

        R = {}
        for s, (r, err) in be.prefetch(work, list(range(0, 145, 3)) + list(range(150, 361, 6)), 6, 8):
            if err is None:
                R[s] = r
        if len(R) < 60:
            raise RuntimeError(f"rüzgâr adımı eksik: {len(R)}")
        return icd.hesapla(bg.http_get, R, steps, lat, lon, log)
    except Exception as e:      # noqa: BLE001
        log(f"  iç deniz akıntısı yapılamadı: {e}")
        traceback.print_exc()
        return {}


def build_cur(out):
    run = pick_ec(360, "0p25")
    log(f"ECMWF akıntı / kar kalınlığı: {iso(run)}")
    table = {("sve", "sfc", ""): "u", ("svn", "sfc", ""): "v", ("sd", "sfc", ""): "sd", ("rsn", "sfc", ""): "rsn"}
    steps = list(range(0, 361, 12))
    lat, lon = bg.target_axes(.25)
    ic = ic_akinti(run, steps, lat, lon)

    def work(s):
        try:
            msgs = ba.ec_fetch(SOURCES, run, s, {"u", "v", "sd", "rsn"}, table=table)
            r = {}
            for k, b in msgs.items():
                m = be.decode_message(b)
                r[k] = m if k in "uv" else bg.regrid(m["values"], m["lats"], m["lons"], lat, lon)
            return r, None
        except Exception as e:
            return None, e

    man = {"version": 1, "run": iso(run), "generated": iso(NOW), "grid": .25, "rows": len(lat), "cols": len(lon), "minLat": -90, "minLon": -180,
           "attribution": bg.ATTRIBUTION, "cur": {}, "snow": {}, "curScale": 100, "snowScale": 10}
    tot = 0
    for s, (r, err) in be.prefetch(work, steps, 4, 6):
        if err is not None:
            log(f"  T+{s}: {err}")
            continue
        if "u" in r and "v" in r:
            uv = []
            for k in "uv":
                m = r[k]
                v = np.where(np.abs(m["values"]) < 20, m["values"], np.nan)
                uv.append(bg.regrid(v, m["lats"], m["lons"], lat, lon))
            fin = np.isfinite(uv[0]) & (np.hypot(uv[0], uv[1]) > 0)
            uv = [np.where(fin, a, np.nan) for a in uv]                     # kara = tam sıfır ya da boş
            if s in ic:                                                     # Hazar ve Azak: kendi modelimiz
                uv = [np.where(np.isfinite(b), b, a) for a, b in zip(uv, ic[s])]
            tot += put(out / "cur" / f"s{s:03d}.bin.gz", pack(uv[0], 100) + pack(uv[1], 100))
            man["cur"][str(s)] = f"s{s:03d}.bin.gz"
            if s == 0:
                sp = np.hypot(*uv)
                log(f"  akıntı: deniz {np.isfinite(sp).mean():.2f}, ort {np.nanmean(sp):.3f} m/s, maks {np.nanmax(sp):.2f} m/s")
        if "sd" in r:
            rho = np.clip(np.nan_to_num(r.get("rsn", np.full_like(r["sd"], 250.0)), nan=250.0), 50, 600)
            cm = np.nan_to_num(r["sd"]) * 1000.0 / rho * 100.0
            cm = np.where(np.nan_to_num(r["sd"]) >= 9.9, np.nan, cm)        # kalıcı buzul (Grönland, Antarktika) 10 m sabittir: kar kalınlığı değil
            tot += put(out / "cur" / f"d{s:03d}.bin.gz", pack(np.clip(cm, 0, 3000), 10))
            man["snow"][str(s)] = f"d{s:03d}.bin.gz"
    if len(man["cur"]) < 20:
        raise SystemExit("akıntı: yeterli adım yok")
    write_json(out / "cur" / "manifest.json", man)
    log(f"akıntı tamam: {tot / 1e6:.0f} MB")


# ------------------------------------------------------------------ GEM
GEM = "https://dd.weather.gc.ca/today/model_gdps/15km"
GEM_VARS = {"t2m": "AirTemp_AGL-2m", "u10": "WindU_AGL-10m", "v10": "WindV_AGL-10m", "gust": "WindGust_AGL-10m", "tp": "Precip-Accum_Sfc", "sn": "Snow-Accum_Sfc", "cape": "CAPE_Sfc"}


def gem_url(root, run, s, var):
    return f"{root}/{run:%H}/{s:03d}/{run:%Y%m%d}T{run:%H}Z_MSC_GDPS_{var}_LatLon0.15_PT{s:03d}H.grib2"


def build_gem(out):
    found = None
    for back in range(5):
        r = NOW.replace(minute=0, second=0, microsecond=0)
        r = r - dt.timedelta(hours=r.hour % 12 + 12 * back)
        for root in (GEM, f"https://dd.weather.gc.ca/{r:%Y%m%d}/WXO-DD/model_gdps/15km"):
            if bg.http_ok(gem_url(root, r, 240, GEM_VARS["t2m"]), method="GET"):
                found = (root, r)
                break
        if found:
            break
    if not found:
        raise SystemExit("GEM: tam çalıştırma yok")
    root, run = found
    steps = list(range(0, 121, 3)) + list(range(126, 241, 6))
    log(f"GEM GDPS: {iso(run)}, {len(steps)} adım")
    la5, lo5 = bg.target_axes(.5)
    la2, lo2 = bg.target_axes(.25)

    def work(s):
        r = {}
        for k, var in GEM_VARS.items():
            try:
                m = be.decode_message(bg.http_get(gem_url(root, run, s, var), tries=3))
                if m["kind"] != "ll":
                    raise ValueError("ızgara")
                r[k] = bg.regrid(m["values"], m["lats"], m["lons"], la5, lo5)
                if k in ("t2m", "tp"):
                    r[k + "f"] = bg.regrid(m["values"], m["lats"], m["lons"], la2, lo2)
            except Exception as e:
                if s and k in ("t2m", "u10", "v10"):
                    return None, e
        return (r, None) if {"t2m", "u10", "v10"} <= set(r) else (None, "eksik alan")

    raw, t0 = {}, time.time()
    for s, (r, err) in be.prefetch(work, steps, 6, 9):
        if err is not None:
            log(f"  T+{s}: {err}")
            continue
        raw[s] = r
    if len(raw) < len(steps) - 4:
        raise SystemExit(f"GEM: {len(raw)}/{len(steps)} adım")
    for f in ("tp", "tpf", "sn"):
        for r in raw.values():
            if f in r:
                r[f] = np.clip(np.nan_to_num(r[f]), 0, None)
    lastk = max(s for s in raw if "tp" in raw[s])
    a, b = raw[lastk]["tp"], raw[lastk].get("sn")
    ks = 1.0
    if b is not None:
        cold = raw[lastk]["t2m"] < 263
        q = float(b[cold].mean()) / max(float(a[cold].mean()), 1e-6)
        ks = 1000.0 if q < .02 else 1.0                                     # birim m su eşdeğeri ise mm'ye çevir
        log(f"  GEM kar/yağış oranı (soğuk bölge): {q:.4g} -> çarpan {ks:g}")
    rain = be.rate_from_cum({s: r["tp"] for s, r in raw.items() if "tp" in r})
    rainf = be.rate_from_cum({s: r["tpf"] for s, r in raw.items() if "tpf" in r})
    snow = be.rate_from_cum({s: r["sn"] * ks for s, r in raw.items() if "sn" in r})
    fields, cum, ps = {}, None, 0
    d = out / "gem"
    d.mkdir(parents=True, exist_ok=True)
    t25, r25 = {}, {}
    for s in sorted(raw):
        r = raw[s]
        f = {"t2m": r["t2m"] - 273.15, "u10": r["u10"], "v10": r["v10"]}
        if "gust" in r:
            f["gust"] = np.clip(r["gust"], 0, None)
        if "cape" in r:
            f["cape"] = np.clip(r["cape"], 0, None)
        if s in rain:
            f["rain"] = rain[s]
            if s in snow:
                f["snow"] = np.minimum(snow[s], rain[s] * 1.0001)
                cum = np.zeros_like(f["snow"]) if s == 0 else bg.accum_step(cum, f["snow"], ps, s)
                ps = s
                f["snowacc"] = cum
        be.check_fields(f, f"GEM T+{s}")
        k = 1 if s <= 120 else 2
        fields[s] = {n: np.ascontiguousarray(x[::k, ::k]) for n, x in f.items()}
        if "t2mf" in r:
            x = bg.write_t025_step(d, s, r["t2mf"] - 273.15, la2, lo2)
            if x:
                t25[str(s)] = x
        if s in rainf:
            x = bg.write_r025_step(d, s, rainf[s], la2, lo2)
            if x:
                r25[str(s)] = x
    cfg = dict(id="eccc-gem-gdps", label="ECCC GEM 15 km", source="ECCC GEM GDPS 15 km ({grid:g}° örneklenmiş)",
               attribution="Data Source: Environment and Climate Change Canada (GDPS). GakMaps tarafından yeniden ızgaralanmıştır.")
    man, mb = be.write_set(d, cfg, run, fields, NOW, "ECCC GEM", .5, 1.0, 120)
    fine = lambda st, k: {"version": 1, "grid": .25, "rows": len(la2), "cols": len(lo2), "minLat": -90.0, "minLon": -180.0,
                          "encoding": "i16-rowdelta-planes-gzip", "run": iso(run), "scale": bg.FIELDS[k][0], "steps": st}
    man["t025"], man["r025"] = fine(t25, "t2m"), fine(r25, "rain")
    write_json(d / "manifest.json", man)
    log(f"GEM tamam: {time.time() - t0:.0f} sn")


# ------------------------------------------------------------------ FMI
FMI_BOX = (50.0, 72.0, -5.0, 40.0)
FMI_G = .08


def build_fmi(out):
    la0, la1, lo0, lo1 = FMI_BOX
    rows, cols = int(round((la1 - la0) / FMI_G)) + 1, int(round((lo1 - lo0) / FMI_G)) + 1
    st = NOW.replace(minute=0, second=0, microsecond=0)
    st -= dt.timedelta(hours=st.hour % 3)
    f = lambda x: x.strftime("%Y-%m-%dT%H:%M:%SZ")
    lat_t, lon_t = la0 + np.arange(rows) * FMI_G, lo0 + np.arange(cols) * FMI_G
    base = "https://opendata.fmi.fi/download?producer=harmonie_scandinavia_surface&format=grib2&projection=EPSG:4326&gridsize=%d,%d&bbox=%g,%g,%g,%g" % (cols, rows, lo0, la0, lo1, la1)
    P = {"Temperature": "t2m", "WindUMS": "u10", "WindVMS": "v10", "WindGust": "gust", "PrecipitationAmount": "rain", "CAPE": "cape"}
    ec = be.eccodes_mod()
    data, run = {}, None
    for par, key in P.items():
        try:
            buf = bg.http_get(f"{base}&param={par}&starttime={f(st)}&endtime={f(st + dt.timedelta(hours=66))}&timestep=180", tries=4, timeout=180)
        except Exception as e:
            log(f"  FMI {par}: {e}")
            continue
        tmp = out / "_fmi.grb"
        tmp.parent.mkdir(parents=True, exist_ok=True)
        tmp.write_bytes(buf)
        n = 0
        with open(tmp, "rb") as fh:
            while True:
                h = ec.codes_grib_new_from_file(fh)
                if h is None:
                    break
                g = lambda k: ec.codes_get(h, k)
                vd = dt.datetime.strptime(f"{int(g('validityDate'))}{int(g('validityTime')):04d}", "%Y%m%d%H%M").replace(tzinfo=dt.timezone.utc)
                rd = dt.datetime.strptime(f"{int(g('dataDate'))}{int(g('dataTime')):04d}", "%Y%m%d%H%M").replace(tzinfo=dt.timezone.utc)
                run = rd if run is None or rd > run else run
                ni, nj = int(g("Ni")), int(g("Nj"))
                v = ec.codes_get_values(h).reshape(nj, ni).astype(np.float32)
                v[v >= 9998] = np.nan
                a, b = float(g("latitudeOfFirstGridPointInDegrees")), float(g("latitudeOfLastGridPointInDegrees"))
                if a > b:
                    v = v[::-1]
                    a, b = b, a
                iy = np.clip(np.rint((lat_t - a) / (b - a) * (nj - 1)).astype(int), 0, nj - 1)
                l0 = (float(g("longitudeOfFirstGridPointInDegrees")) + 180) % 360 - 180
                l1 = (float(g("longitudeOfLastGridPointInDegrees")) + 180) % 360 - 180
                ix = np.clip(np.rint((lon_t - l0) / (l1 - l0) * (ni - 1)).astype(int), 0, ni - 1)
                v = v[np.ix_(iy, ix)]
                ec.codes_release(h)
                data.setdefault(vd, {})[key] = v
                n += 1
        tmp.unlink()
        log(f"  FMI {par}: {n} adım, {len(buf) / 1e6:.1f} MB")
    if run is None or sum("t2m" in x and "u10" in x and "v10" in x for x in data.values()) < 8:
        raise SystemExit("FMI: yeterli adım yok")
    # PrecipitationAmount bu üründe çalıştırma başından beri birikimlidir: ardışık adım farkından saatlik hız
    acc = [vd for vd in sorted(data) if "rain" in data[vd]]
    m = [float(np.nanmean(data[x]["rain"])) for x in acc]
    cumul = len(m) > 4 and sum(b >= a - 1e-3 for a, b in zip(m, m[1:])) >= .9 * (len(m) - 1)
    log(f"  FMI yağış birikimli: {cumul}, ortalamalar {[round(x, 2) for x in m[:6]]}")
    if cumul:
        raw = {x: data[x]["rain"] for x in acc}
        for i, x in enumerate(acc):
            if i:
                data[x]["rain"] = np.clip(raw[x] - raw[acc[i - 1]], 0, None) / ((x - acc[i - 1]).total_seconds() / 3600)
        data[acc[0]]["rain"] = data[acc[1]]["rain"].copy()
    d = out / "fmi"
    entries, used = [], set()
    cum, pv = None, None
    for vd in sorted(data):
        r = data[vd]
        if not {"t2m", "u10", "v10"} <= set(r):
            continue
        r["t2m"] = r["t2m"] - 273.15
        if "rain" in r:
            r["rain"] = np.clip(r["rain"], 0, None)
            fr = np.clip((1.8 - r["t2m"]) / 2.0, 0, 1)                       # kaynak kar ayrımı vermez: 2 m sıcaklığından
            r["snow"] = (r["rain"] * fr).astype(np.float32)
            dh = 0 if pv is None else (vd - pv).total_seconds() / 3600
            cum = np.nan_to_num(r["snow"]) * dh + (0 if cum is None else cum)
            r["snowacc"] = np.where(np.isfinite(r["rain"]), cum, np.nan).astype(np.float32)
            pv = vd
        for k in ("gust", "cape"):
            if k in r:
                r[k] = np.clip(r[k], 0, None)
        s = int(round((vd - run).total_seconds() / 3600))
        layers = bg.layers_for(r)
        used |= set(r)
        rel = f"steps/s{s:03d}.json"
        write_json(d / rel, {
            "version": 3, "source": "FMI HARMONIE-AROME (MEPS) 2,5 km, 8 km örneklenmiş", "attribution": "FMI open data (CC BY 4.0)", "origin": "FMI", "run": iso(run),
            "validTime": iso(vd), "stepHours": s, "global": False, "minLat": la0, "minLon": lo0, "latStep": FMI_G, "lonStep": FMI_G, "rows": rows, "cols": cols,
            "encoding": "int16-le-base64", "scale": {k: bg.FIELDS[k][0] for k in r}, "units": {k: bg.FIELDS[k][1] for k in r},
            "supports": [x for x in layers if x in ("temp", "wind")], "layers": layers, "fields": {k: bg.encode(a, k) for k, a in r.items()}})
        entries.append({"step": s, "valid": iso(vd), "file": rel, "grid": FMI_G, "bytes": (d / rel).stat().st_size, "layers": layers})
    past = [e for e in entries if e["valid"] <= iso(NOW)]
    write_json(d / "manifest.json", {
        "version": 3, "model": "fmi-harmonie", "label": "FMI HARMONIE", "run": iso(run), "generated": iso(NOW), "origin": "FMI", "attribution": "FMI open data (CC BY 4.0)",
        "current": (past[-1] if past else entries[0])["step"], "region": {"lat": [la0, la1], "lon": [lo0, lo1]}, "grids": {"near": FMI_G, "far": FMI_G, "nearUntilHours": 66},
        "fields": {k: {"scale": bg.FIELDS[k][0], "unit": bg.FIELDS[k][1]} for k in sorted(used)}, "steps": entries})
    log(f"FMI tamam: {len(entries)} adım")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", required=True, choices=["hr", "cur", "gem", "fmi"])
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    {"hr": build_hr, "cur": build_cur, "gem": build_gem, "fmi": build_fmi}[a.only](out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
