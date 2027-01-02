#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps yüksek çözünürlüklü ek katmanlar (hd-data dalı). Ana yayından bağımsızdır, Pages paketine girmez.

  ec1 : ECMWF IFS 0,1° (9 km) bulut, bağıl nem, çiy noktası, hissedilen sıcaklık
  ec2 : ECMWF IFS 0,1° (9 km) CAPE, yağış türü, toplam yağış, toplam kar, deniz yüzeyi sıcaklığı
  ec3 : ECMWF IFS 0,25° 850 hPa sıcaklık, rüzgâr makası
  noaa: DWD GWAM/EWAM ve GFS-Wave ölü dalga, GFS görüş ve ozon, GEFS-Aerosols partikül (0,25°)

Çıktı: <out>/<alan>/sNNN.bin.gz ve <out>/man-<grup>.json. Her adım ayrı dosyadır; uygulama yalnız ekrandaki saatin dosyasını indirir.
Biçim: uint8 kod, MED kestirimi, gzip (9 km rüzgâr dosyalarıyla aynı). değer = off + kod*scale ; sq ise değer = (kod*scale)^2 ; 255 = veri yok.
"""
from __future__ import annotations

import argparse
import bz2
import datetime as dt
import re
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_grib as bg    # noqa: E402
import build_extra as be   # noqa: E402
import build_aux as ba     # noqa: E402

log, iso, write_json = bg.log, bg.iso, bg.write_json
NOW = dt.datetime.now(dt.timezone.utc)
SOURCES = ["aws", "google", "ecmwf"]
S9 = list(range(0, 73, 3)) + list(range(78, 145, 6)) + list(range(156, 361, 12))      # 9 km dosyaları büyük: uzak günlerde seyrek
S25 = list(range(0, 145, 3)) + list(range(150, 361, 6))                               # 15 gün
SST = list(range(0, 361, 24))
NAN = 255
F = {
    "tcc": dict(scale=2.0, off=0.0), "rh": dict(scale=1.0, off=0.0), "dew": dict(scale=.5, off=-75.0), "feels": dict(scale=.5, off=-75.0),
    "cape": dict(scale=.4, off=0.0, sq=1), "ptype": dict(scale=1.0, off=0.0), "tp": dict(scale=.12, off=0.0, sq=1), "sf": dict(scale=.08, off=0.0, sq=1),
    "sst": dict(scale=.2, off=-3.0), "t850": dict(scale=.5, off=-75.0), "shear": dict(scale=.4, off=0.0),
    "vis": dict(scale=.64, off=0.0, sq=1), "ozone": dict(scale=2.0, off=100.0), "swth": dict(scale=.06, off=0.0), "sw1h": dict(scale=.06, off=0.0),
    "sw2h": dict(scale=.06, off=0.0), "sw1p": dict(scale=.1, off=0.0), "pm25": dict(scale=.1, off=0.0, sq=1), "pm10": dict(scale=.1, off=0.0, sq=1),
}


def code(a, spec):
    a = np.asarray(a, np.float32)
    ok = np.isfinite(a)
    v = np.where(ok, a, 0.0)
    q = np.sqrt(np.maximum(v, 0.0)) / spec["scale"] if spec.get("sq") else (v - spec["off"]) / spec["scale"]
    return np.where(ok, np.clip(np.rint(q), 0, NAN - 1), NAN).astype(np.uint8)


class Out:
    def __init__(self, root, grup, run):
        self.root, self.grup, self.run, self.man, self.tot = Path(root), grup, run, {}, 0

    def put(self, key, step, a, src, run=None):
        """a: enlem artan, boylam -180'den başlayan, tekrar sütunu olmayan ızgara."""
        rows, cols = a.shape
        g = 180.0 / (rows - 1)
        data = bg.hr_encode(code(a, F[key]))
        p = self.root / key / f"s{step:03d}.bin.gz"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
        self.tot += len(data)
        m = self.man.setdefault(key, dict(F[key], rows=rows, cols=cols, grid=round(g, 4), run=iso(run or self.run), src=src, steps={}))
        m["steps"][str(step)] = f"{key}/s{step:03d}.bin.gz"

    def close(self, need):
        for k in [k for k, m in self.man.items() if len(m["steps"]) < need.get(k, need["*"])]:
            log(f"{k}: {len(self.man[k]['steps'])} adım, yayınlanmaz")
            del self.man[k]
        if not self.man:
            raise SystemExit(f"{self.grup}: alan yok")
        write_json(self.root / f"man-{self.grup}.json", {"generated": iso(NOW), "fields": self.man})
        log(f"{self.grup} tamam: {self.tot / 1e6:.0f} MB, {', '.join(self.man)}")


def grid_of(m, rows=None):
    """decode_message sonucu -> tekrar sütunu olmayan tam küre dizisi (boylam -180'den)."""
    if m["kind"] != "ll":
        raise ValueError("düzenli enlem-boylam ızgarası bekleniyordu")
    v = m["values"]
    n = round(360.0 / (m["lons"][1] - m["lons"][0]))
    return v[:, :n].astype(np.float32)


def ec_loop(steps, want, table, res, fn, workers=3):
    run = pick(res, steps[-1])
    log(f"ECMWF {res}: {iso(run)}, {len(steps)} adım")

    def work(s):
        err = None
        for _ in range(2):
            try:
                w = set(want(s))
                msgs = ba.ec_fetch(SOURCES, run, s, w, table=table, res=res)
                return {k: grid_of(be.decode_message(b)) for k, b in msgs.items()}, None
            except Exception as e:      # noqa: BLE001
                err = e
                time.sleep(3)
        return None, err

    t0 = time.time()
    for s, (r, err) in be.prefetch(work, steps, workers, workers + 1):
        if err is not None:
            log(f"  T+{s}: {err}")
            continue
        fn(s, r, run)
        if s % 24 == 0:
            log(f"  T+{s} ({time.time() - t0:.0f} sn)")
    return run


def pick(res, last):
    for run in bg.candidate_runs(NOW, 6):
        if run.hour % 12:
            continue
        for src in SOURCES:
            if bg.http_ok(ba.ec_base(bg.SOURCES[src], run, last, res=res) + ".index"):
                return run
    raise SystemExit(f"ECMWF {res}: tam çalıştırma yok")


OLU = "DWD GWAM/EWAM (CC BY 4.0) ve NOAA GFS-Wave (kamu malı)"
A9, A25 = "ECMWF IFS 9 km (CC BY 4.0)", "ECMWF IFS 0.25° (CC BY 4.0)"


def ec1(out):
    o = Out(out, "ec1", None)
    table = {("tcc", "sfc", ""): "tcc", ("2t", "sfc", ""): "t", ("2d", "sfc", ""): "d", ("10u", "sfc", ""): "u", ("10v", "sfc", ""): "v"}

    def fn(s, r, run):
        o.run = run
        c = r.get("tcc")
        if c is not None:
            o.put("tcc", s, np.clip(c * (100.0 if np.nanmax(c) <= 1.01 else 1.0), 0, 100), A9)
        if {"t", "d"} <= set(r):
            t, d = r["t"] - 273.15, r["d"] - 273.15
            es = lambda x: np.exp(17.625 * x / (243.04 + x))
            o.put("dew", s, d, A9)
            o.put("rh", s, np.clip(100.0 * es(d) / es(t), 0, 100), A9)
            if {"u", "v"} <= set(r):
                w = np.hypot(r["u"], r["v"])
                fl = np.empty_like(t)
                for i in range(0, t.shape[0], 200):                          # bellek: parça parça
                    fl[i:i + 200] = ba.feels_like(t[i:i + 200], d[i:i + 200], w[i:i + 200])
                o.put("feels", s, fl, A9)

    ec_loop(S9, lambda s: table.values(), table, "0p1", fn)
    o.close({"*": 44})


def ec2(out):
    o = Out(out, "ec2", None)
    table = {("mucape", "sfc", ""): "cape", ("ptype", "sfc", ""): "ptype", ("tp", "sfc", ""): "tp", ("sf", "sfc", ""): "sf", ("skt", "sfc", ""): "skt", ("lsm", "sfc", ""): "lsm"}
    st = {"tp": None, "s": 0, "sea": None}

    def want(s):
        w = {"cape"}
        if s:
            w |= {"tp", "sf"}
            w.add("ptype")
        if s in SST:
            w.add("skt")
        if s == 0:
            w |= {"lsm"}
        return w

    def fn(s, r, run):
        o.run = run
        if "lsm" in r:
            st["sea"] = r["lsm"] < .5
        if "cape" in r:
            o.put("cape", s, np.clip(r["cape"], 0, 10000), A9)
            if s == 0:
                z = np.zeros_like(r["cape"])
                o.put("tp", 0, z, A9)
                o.put("sf", 0, z, A9)
                st["tp"] = z
        if "tp" in r:
            tp = np.clip(np.nan_to_num(r["tp"]) * 1000.0, 0, 3000)
            o.put("tp", s, tp, A9)
            if "ptype" in r and st["tp"] is not None:                        # tür kodu yağışsız yerde de dolu gelir: aralık yağışı ~0 olan hücre boş
                wet = (tp - st["tp"]) / max(1, s - st["s"]) > .04
                p = np.where(wet, np.rint(np.nan_to_num(r["ptype"])), 0)
                o.put("ptype", s, p, A9)
                if s == 3:
                    o.put("ptype", 0, p, A9)
            st["tp"], st["s"] = tp, s
        if "sf" in r:
            o.put("sf", s, np.clip(np.nan_to_num(r["sf"]) * 1000.0, 0, 400), A9)
        if "skt" in r and st["sea"] is not None:
            v = r["skt"] - 273.15
            o.put("sst", s, np.where(st["sea"] & (v > -2.4) & (v < 42), v, np.nan), A9)

    ec_loop(S9, want, table, "0p1", fn)
    o.close({"*": 44, "ptype": 40, "sst": 12})


def ec3(out):
    o = Out(out, "ec3", None)
    table = {("t", "pl", "850"): "t850", ("u", "pl", "500"): "u5", ("v", "pl", "500"): "v5", ("10u", "sfc", ""): "u", ("10v", "sfc", ""): "v"}

    def fn(s, r, run):
        o.run = run
        if "t850" in r:
            o.put("t850", s, r["t850"] - 273.15, A25)
        if {"u5", "v5", "u", "v"} <= set(r):
            o.put("shear", s, np.hypot(r["u5"] - r["u"], r["v5"] - r["v"]), A25)

    ec_loop(S25, lambda s: table.values(), table, "0p25", fn, 5)
    o.close({"*": 68})


# ------------------------------------------------------------------ DWD dalga modeli
# GFS-Wave ölü dalgayı ayrı sistemlere böler; sistem bulamadığı denizi boş bırakır, Karadeniz ve Hazar'ı hiç içermez.
# GWAM (küre, 0,25°, 174 saat) toplam ölü dalgayı her deniz hücresinde verir; kapalı denizlerdeki eksikleri EWAM (Avrupa, 78 saat) tamamlar.
DWD = "https://opendata.dwd.de/weather/maritime/wave_models"


def dwd_url(mod, run, var, h):
    return f"{DWD}/{mod}/grib/{run:%H}/{var}/{mod.upper()}_{var.upper()}_{run:%Y%m%d%H}_{h:03d}.grib2.bz2"


_LST = {}


def dwd_get(mod, run, var, h):
    try:
        b = bg.http_get(dwd_url(mod, run, var, h))
    except Exception:      # noqa: BLE001   ad biçimi değiştiyse klasör listesinden bulunur
        d = f"{DWD}/{mod}/grib/{run:%H}/{var}/"
        if d not in _LST:
            _LST[d] = re.findall(r'href="([^"?/]+)"', bg.http_get(d).decode("utf-8", "replace"))
        ad = [x for x in _LST[d] if f"{run:%Y%m%d%H}" in x and re.search(rf"_0*{h}\.grib", x)]
        if not ad:
            raise
        b = bg.http_get(d + ad[0])
    return bz2.decompress(b) if b[:3] == b"BZh" else b


def kure(m):
    """Bölgesel ya da eksik enlemli ızgara -> 721x1440 (0,25°) hücre ortalaması; veri olmayan hücre NaN."""
    v = np.where(np.abs(m["values"]) < 1e3, m["values"], np.nan)
    iy = np.rint((m["lats"] + 90) * 4).astype(int)
    ix = np.rint((m["lons"] + 180) * 4).astype(int) % 1440
    k = (iy[:, None] * 1440 + ix[None, :]).ravel()
    x = v.ravel()
    ok = np.isfinite(x)
    n = np.bincount(k[ok], minlength=721 * 1440)
    t = np.bincount(k[ok], weights=x[ok], minlength=721 * 1440)
    with np.errstate(all="ignore"):
        return np.where(n > 0, t / n, np.nan).reshape(721, 1440).astype(np.float32)


def dwd_run(mod, last):
    for run in bg.candidate_runs(NOW, 6):
        if run.hour % 12:
            continue
        try:
            dwd_get(mod, run, "mpts", last)
            log(f"DWD {mod}: {iso(run)}")
            return run
        except Exception as e:      # noqa: BLE001
            log(f"DWD {mod} {iso(run)}: {e}")
    return None


def dwd_olu(runs, valid):
    """(ölü dalga yüksekliği, periyodu) ya da None. valid: geçerlilik saati."""
    G = None
    for mod, last in (("gwam", 174), ("ewam", 78)):
        run = runs.get(mod)
        h = None if run is None else int((valid - run).total_seconds() // 3600)
        if h is None or h < 0 or h > last or (mod == "gwam" and h % 3):
            if mod == "gwam":
                return None
            continue
        try:
            r = [kure(be.decode_message(dwd_get(mod, run, v, h))) for v in ("shts", "mpts")]
        except Exception as e:      # noqa: BLE001
            log(f"  {mod} +{h}: {e}")
            if mod == "gwam":
                return None
            continue
        G = r if G is None else [np.where(np.isfinite(a), a, b) for a, b in zip(G, r)]
    return G[0], np.where(np.isfinite(G[0]) & ~np.isfinite(G[1]), 0, G[1])


# ------------------------------------------------------------------ partikül madde, 5. günden sonrası
# GEFS-Aerosols 120 saatte biter; NASA GEOS-FP yüzey PM2.5 / PM10 tahmini 10 güne kadar sürer. 10. günden sonra tahmin ortalamasına yumuşakça yaklaşır.
GDS = "https://opendap.nccs.nasa.gov/dods/GEOS-5/fp/0.25_deg/fcast/inst1_2d_hwl_Nx/inst1_2d_hwl_Nx."


def geos_al(run, h, var):
    """GrADS Data Server ikili altkümesi -> 721x1440, µg/m³. Dosya çalıştırmadan 2 saat önce başlar, saatliktir."""
    b = bg.http_get(f"{GDS}{run:%Y%m%d_%H}.dods?{var}%5B{h + 2}%5D%5B0:720%5D%5B0:1151%5D")
    i = b.find(b"Data:\n")
    if i < 0:
        raise ValueError(b[:160].decode("utf-8", "replace"))
    n = int.from_bytes(b[i + 6:i + 10], "big")
    if n != 721 * 1152:
        raise ValueError(f"GEOS boyut {n}")
    a = np.frombuffer(b, ">f4", n, i + 14).reshape(721, 1152).astype(np.float32)
    a = np.where((a >= 0) & (a < 1), a, np.nan)
    x = np.arange(1440) * .25 / .3125
    j = x.astype(int)
    w = (x - j).astype(np.float32)
    return (a[:, j % 1152] * (1 - w) + a[:, (j + 1) % 1152] * w) * 1e9


def kutu(a, r):
    """NaN'sız kutu ortalaması (boylamda sarar)"""
    for ax in (0, 1):
        p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in (0, 1)], mode="edge" if ax == 0 else "wrap").astype(np.float64)
        c = np.cumsum(p, axis=ax)
        a = ((c[2 * r + 1:] - c[:-2 * r - 1]) if ax == 0 else (c[:, 2 * r + 1:] - c[:, :-2 * r - 1])) / (2 * r + 1)
    return a


def pm_uzat(o, rg, pm):
    son = 120
    gr = None
    for k in range(3):                                                                         # yalnız 00 UTC çalıştırması 10 güne uzanır
        r = NOW.replace(hour=0, minute=0, second=0, microsecond=0) - dt.timedelta(days=k)
        try:
            geos_al(r, 24, "pm25")
            gr = r
            break
        except Exception as e:      # noqa: BLE001
            log(f"  GEOS-FP {iso(r)}: {e}")
    kay = None if gr is None else int((rg - gr).total_seconds() // 3600)                        # GEFS saatine eklenir
    log(f"GEOS-FP: {iso(gr) if gr else 'yok'}")
    for var, key in (("pm25", "pm25"), ("pm", "pm10")):
        G, uc = pm[key], son
        if len(G) < 15:
            continue
        if gr is not None:
            top = 240 - kay
            ort = [s for s in (102, 108, 114, 120) if s in G]
            try:
                ge = np.mean([np.nan_to_num(geos_al(gr, s + kay, var)) for s in ort], axis=0)
                gf = np.mean([np.nan_to_num(G[s]) for s in ort], axis=0)
                oran = np.clip((kutu(gf, 8) + 1) / (kutu(ge, 8) + 1), .2, 5)                    # iki modelin düzey farkı geçişte sıçrama yapmasın
                for s in range(126, top + 1, 6):
                    try:
                        v = np.nan_to_num(geos_al(gr, s + kay, var)) * oran ** np.exp(-(s - 120) / 60.0)
                    except Exception as e:      # noqa: BLE001
                        log(f"  GEOS {var} +{s}: {e}")
                        continue
                    G[s] = v.astype(np.float32)
                    uc = s
                    o.put(key, s, v, ba.ATTRIB["gefs"], rg)
            except Exception as e:      # noqa: BLE001
                log(f"  GEOS {var}: {e}")
        M = np.mean([np.nan_to_num(v) for v in G.values()], axis=0)
        for s in range(uc + 6, 361, 6):
            onc = max((t for t in G if t <= uc and (s - t) % 24 == 0), default=None)
            if onc is None:
                continue
            o.put(key, s, M + (np.nan_to_num(G[onc]) - M) * np.exp(-(s - uc) / 36.0), ba.ATTRIB["gefs"], rg)
        if key in o.man:
            o.man[key]["pk"] = [[son, "NOAA GEFS"]] + ([[uc, "NASA GEOS-FP"]] if uc > son else []) + [[360, "GakMaps uzun vade"]]
        log(f"  {key}: GEOS {uc} saate kadar, toplam {len(o.man[key]['steps'])} adım, ort {float(M.mean()):.1f}")


def pick_deniz(recs):
    """ölü dalga sistemleri + toplam dalga (yalnız deniz hücresini tanımak için)"""
    out = ba.pick_wave(recs)
    for r in recs:
        if r["var"] == "HTSGW" and r["level"] == "surface":
            out.setdefault("hts", r)
    return out


def noaa(out):
    o = Out(out, "noaa", None)
    root = ba.GFS_ROOTS[0][1]
    run = ba.pick_run6(NOW, lambda r: bg.http_ok(ba.gfs_wave_url(root, r, S25[-1]) + ".idx") and bg.http_ok(ba.gfs_atmos_url(root, r, S25[-1]) + ".idx"))
    if run:
        log(f"GFS: {iso(run)}")
        dr = {m: dwd_run(m, n) for m, n in (("gwam", 174), ("ewam", 78))}
        gws = -1

        def work(s):
            p = {}
            g = dwd_olu(dr, run + dt.timedelta(hours=s))
            if g:
                p["gw"] = g
            for url, pk in ((ba.gfs_wave_url(root, run, s), pick_deniz), (ba.gfs_atmos_url(root, run, s), ba.pick_atmos)):
                try:
                    p.update({k: grid_of(be.decode_message(b)) for k, b in ba.noaa_fetch(url, pk, s).items()})
                except Exception as e:      # noqa: BLE001
                    log(f"  f{s:03d}: {e}")
            return p

        for s, p in be.prefetch(work, S25, 5, 8):
            hs = [p[f"sw{n}h"] for n in (1, 2, 3) if f"sw{n}h" in p]
            if "gw" in p:
                o.put("swth", s, p["gw"][0], OLU, run)
                o.put("sw1p", s, p["gw"][1], OLU, run)
                gws = s
                if s in (0, 24):
                    kd = p["gw"][0][(41 + 90) * 4:(47 + 90) * 4, (28 + 180) * 4:(41 + 180) * 4]
                    log(f"  ölü dalga +{s}: dolu %{np.isfinite(p['gw'][0]).mean() * 100:.0f}, ort {np.nanmean(p['gw'][0]):.2f} m, Karadeniz dolu {int(np.isfinite(kd).sum())} hücre")
            elif hs:
                ok = np.any([np.isfinite(h) for h in hs + ([p["hts"]] if "hts" in p else [])], axis=0)      # sistem yok ama deniz: ölü dalga 0
                o.put("swth", s, np.where(ok, np.sqrt(np.sum([np.where(np.isfinite(h), h, 0.0) ** 2 for h in hs], axis=0)), np.nan), OLU, run)
                if "sw1p" in p:
                    o.put("sw1p", s, np.where(ok & ~np.isfinite(p["sw1p"]), 0, p["sw1p"]), OLU, run)
            for k in ("sw1h", "sw2h", "ozone", "vis"):
                if k in p:
                    o.put(k, s, p[k], ba.ATTRIB["gfs"], run)
    for k in ("swth", "sw1p"):
        if k in o.man:
            o.man[k]["gw"] = gws             # bu adıma kadar DWD GWAM, sonrası NOAA GFS-Wave
    rg = ba.pick_run6(NOW, lambda r: bg.http_ok(ba.gefs_url(r, ba.GEFS_STEPS[-1]) + ".idx"))
    if rg:
        def work2(s):
            try:
                return {k: grid_of(be.decode_message(b)) for k, b in ba.noaa_fetch(ba.gefs_url(rg, s), ba.pick_pm, s).items()}
            except Exception as e:      # noqa: BLE001
                log(f"  gefs f{s:03d}: {e}")
                return {}

        pm = {"pm25": {}, "pm10": {}}
        for s, p in be.prefetch(work2, ba.GEFS_STEPS, 5, 8):
            for k, v in p.items():
                v = np.clip(ba.to_ug(v), 0, None)
                o.put(k, s, v, ba.ATTRIB["gefs"], rg)
                if s % 6 == 0:
                    pm[k][s] = v.astype(np.float32)
        try:
            pm_uzat(o, rg, pm)
        except Exception as e:      # noqa: BLE001
            log(f"  toz uzun vade: {e}")
    o.close({"*": 68, "pm25": 30, "pm10": 30})


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--grup", required=True, choices=["ec1", "ec2", "ec3", "noaa"])
    ap.add_argument("--out", default="out")
    a = ap.parse_args()
    dict(ec1=ec1, ec2=ec2, ec3=ec3, noaa=noaa)[a.grup](a.out)
