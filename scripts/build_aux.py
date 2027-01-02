#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps veri hattı — ek katmanlar (site/aux/).  Anahtarsız, ücretsiz, açık veri.

  ECMWF IFS 0.25° (CC BY 4.0) : deniz seviyesi basıncı (msl), 850 hPa sıcaklık, rüzgâr makası (10 m -> 500 hPa),
                                deniz yüzeyi sıcaklığı (skt, yalnız deniz), hissedilen sıcaklık farkı, yağış türü (ptype)
  NOAA GFS-Wave (kamu malı)    : ölü dalga (swell 1-3): yükseklik, periyot, yön
  NOAA GFS 0.25° (kamu malı)   : toplam ozon (TOZNE), görüş mesafesi (VIS -> sis)
  NOAA GEFS-Aerosols (kamu malı): PM2.5 ve PM10 ("Total aerosol")

Çıktı:  <out>/manifest.json  ve alan başına  <out>/<alan>.bin.gz
  Her alan: adımlar sırayla; her adım uint16 ızgara, satır boyunca fark (delta) alınmış, yüksek bayt düzlemi + düşük bayt düzlemi, hepsi gzip.
  değer = (q - off) / scale ;  q == 65535 -> veri yok.

Kullanım:
  python scripts/build_aux.py --site-root site                  # ana yapıdan sonra (ECMWF çalıştırması site/manifest.json'dan)
  python scripts/build_aux.py --out aux-out --only gfs,gefs     # sınama
"""
from __future__ import annotations

import argparse
import datetime as dt
import gzip
import json
import sys
import time
import traceback
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_grib as bg  # noqa: E402
import build_extra as be  # noqa: E402

log, iso, write_json = bg.log, bg.iso, bg.write_json

VERSION = "aux-1"
ENC = "u16-hdelta-planes-gzip"
NAN_Q = 65535

GFS_ROOTS = [("aws", "https://noaa-gfs-bdp-pds.s3.amazonaws.com")]
GEFS_ROOT = "https://noaa-gefs-pds.s3.amazonaws.com"

EC_STEPS = list(range(0, 145, 3)) + list(range(150, 241, 6))       # 65 adım: 0-144 sa her 3 sa, 150-240 sa her 6 sa
EC_UZAK = list(range(252, 361, 12))                                # 10-15. gün: yalnız basınç, 850 hPa (diğerleri hd-data dalından gelir)
EC_PTYPE_MAX = 144
EC_SST_STEPS = list(range(0, 241, 24))                             # deniz sıcaklığı yavaş değişir: günde bir
GFS_STEPS = EC_STEPS
GFS_VIS_MAX = 144
GEFS_STEPS = list(range(0, 121, 3))                                 # 41 adım

HR_BOX = (12.0, 72.0, -25.0, 70.0)                                   # enlem alt/üst, boylam batı/doğu

# alan: (birim, ölçek, ofset, ızgara, kaynak etiketi, beklenen ortalama aralığı, öncelik (büyük = önce kalır))
FIELDS = {
    "msl":    dict(unit="hPa",  scale=10,  off=0,    grid=0.5, src="ecmwf", mean=(990, 1030),  prio=100),
    "t850":   dict(unit="°C",   scale=10,  off=1000, grid=0.5, src="ecmwf", mean=(-12, 18),    prio=95),
    "z850":   dict(unit="dam",  scale=10,  off=0,    grid=0.5, src="ecmwf", mean=(110, 160),   prio=94),
    "shear":  dict(unit="m/s",  scale=10,  off=0,    grid=0.5, src="ecmwf", mean=(3, 40),      prio=90),
    "sst":    dict(unit="°C",   scale=10,  off=100,  grid=0.25, src="ecmwf", mean=(5, 25),      prio=92),
    "fdelta": dict(unit="°C",   scale=10,  off=500,  grid=0.5, src="ecmwf", mean=(-12, 6),     prio=88),
    "ptype":  dict(unit="kod",  scale=1,   off=0,    grid=0.25, src="ecmwf", mean=(0, 2.5),     prio=80),
    "swth":   dict(unit="m",    scale=100, off=0,    grid=0.5, src="gfs",   mean=(0.1, 5),     prio=85),
    "sw1h":   dict(unit="m",    scale=100, off=0,    grid=0.5, src="gfs",   mean=(0.1, 5),     prio=84),
    "sw1p":   dict(unit="s",    scale=10,  off=0,    grid=0.5, src="gfs",   mean=(3, 20),      prio=83),
    "sw1d":   dict(unit="°",    scale=10,  off=0,    grid=0.5, src="gfs",   mean=(30, 330),    prio=82),
    "sw2h":   dict(unit="m",    scale=100, off=0,    grid=0.5, src="gfs",   mean=(0.05, 5),    prio=60),
    "sw2p":   dict(unit="s",    scale=10,  off=0,    grid=0.5, src="gfs",   mean=(3, 20),      prio=58),
    "sw2d":   dict(unit="°",    scale=10,  off=0,    grid=0.5, src="gfs",   mean=(30, 330),    prio=57),
    "ozone":  dict(unit="DU",   scale=10,  off=0,    grid=1.0, src="gfs",   mean=(220, 380),   prio=70),
    "vis":    dict(unit="m",    scale=.1,  off=0,    grid=0.5, src="gfs",   mean=(5000, 30000), prio=75),
    "pm25":   dict(unit="µg/m³", scale=10, off=0,    grid=0.5, src="gefs",  mean=(0.3, 90),    prio=86),
    "pm10":   dict(unit="µg/m³", scale=10, off=0,    grid=0.5, src="gefs",  mean=(0.5, 220),   prio=78),
    # v29: yeni katmanlar (düşük öncelik: bütçe aşılırsa önce bunlar atılır, mevcut katmanlar etkilenmez)
    "dew":    dict(unit="°C",   scale=10,  off=1000, grid=0.5, src="ecmwf", mean=(-25, 20),    prio=56),
    "rh":     dict(unit="%",    scale=10,  off=0,    grid=1.0, src="ecmwf", mean=(40, 95),     prio=55),
    "tcc":    dict(unit="%",    scale=1,   off=0,    grid=1.0, src="ecmwf", mean=(30, 90),     prio=54),
    "cape":   dict(unit="J/kg", scale=1,   off=0,    grid=0.5, src="ecmwf", mean=(5, 1500),    prio=57),
    # v31: model başlangıcından itibaren toplam yağış (mm) ve toplam kar (cm, 10:1); en düşük öncelik
    "tpacc":  dict(unit="mm",   scale=20,  off=0,    grid=0.25, src="ecmwf", mean=(0, 300),     prio=53),
    "sfacc":  dict(unit="cm",   scale=100,  off=0,    grid=0.25, src="ecmwf", mean=(0, 100),     prio=52),
    # v35: 9 km (0.1 derece) toplam yağış / kar; yalnız Avrupa-Akdeniz-Orta Doğu kutusu (küresel 0.1 derece Pages sınırını aşar). İstemci küresel 0.25 üstüne bu kutuyu bindirir.
    "tpaccH": dict(unit="mm",   scale=20,  off=0,    grid=0.1, src="ecmwf", mean=(0, 400),     prio=51, box=HR_BOX),
    "sfaccH": dict(unit="cm",   scale=100,  off=0,    grid=0.1, src="ecmwf", mean=(0, 150),     prio=50, box=HR_BOX),
}
ATTRIB = {
    "ecmwf": "ECMWF IFS 0.25° açık veri (CC BY 4.0)",
    "gfs": "NOAA/NCEP GFS ve GFS-Wave (kamu malı)",
    "gefs": "NOAA/NCEP GEFS-Aerosols (kamu malı)",
}


# ---------------------------------------------------------------------------
# Kodlama
# ---------------------------------------------------------------------------
def quantize(arr, scale, off):
    a = np.asarray(arr, dtype=np.float64)
    ok = np.isfinite(a)
    q = np.clip(np.rint(np.where(ok, a * scale + off, 0.0)), 0, NAN_Q - 1)
    return np.where(ok, q, NAN_Q).astype(np.uint16)


def pack_step(q):
    """uint16 (satır, sütun) -> satır boyunca fark -> [yüksek bayt düzlemi][düşük bayt düzlemi]."""
    d = q.astype(np.int32)
    delta = d.copy()
    delta[:, 1:] = d[:, 1:] - d[:, :-1]
    delta = (delta & 0xFFFF).astype(np.uint16)
    return (delta >> 8).astype(np.uint8).tobytes() + (delta & 255).astype(np.uint8).tobytes()


def unpack_step(buf, rows, cols):
    n = rows * cols
    hi = np.frombuffer(buf, np.uint8, n).astype(np.int32).reshape(rows, cols)
    lo = np.frombuffer(buf, np.uint8, n, n).astype(np.int32).reshape(rows, cols)
    delta = (hi << 8) | lo
    return (np.cumsum(delta, axis=1) & 0xFFFF).astype(np.uint16)


def write_field(out, key, spec, run, grids):
    """grids: {adım: float dizi (rows, cols)} -> manifest girdisi (veya None)."""
    if not grids:
        return None
    steps = sorted(grids)
    rows, cols = grids[steps[0]].shape
    blobs = [pack_step(quantize(grids[s], spec["scale"], spec["off"])) for s in steps]
    data = gzip.compress(b"".join(blobs), 7, mtime=0)
    name = f"{key}.bin.gz"
    Path(out).mkdir(parents=True, exist_ok=True)
    (Path(out) / name).write_bytes(data)
    return {"unit": spec["unit"], "scale": spec["scale"], "off": spec["off"], "grid": spec["grid"], "rows": rows, "cols": cols,
            "minLat": (spec["box"][0] if spec.get("box") else -90.0), "minLon": (spec["box"][2] if spec.get("box") else -180.0), "run": iso(run), "steps": steps, "file": name, "bytes": len(data), "enc": ENC,
            "nan": NAN_Q, "src": ATTRIB[spec["src"]]}


def mean_ok(key, grids):
    """Çok bariz bozuk veriyi (yanlış alan/birim) yayınlamadan yakala: ortalama beklenen aralıkta mı?"""
    lo, hi = FIELDS[key]["mean"]
    vals = [g[np.isfinite(g)] for g in grids.values()]
    vals = [v for v in vals if v.size]
    if not vals:
        return False, "hiç sonlu değer yok"
    m = float(np.mean([float(v.mean()) for v in vals]))
    if not (lo <= m <= hi):
        return False, f"ortalama {m:.4g} beklenen {lo}..{hi} dışında (birim/alan eşlemesi yanlış olabilir)"
    return True, f"ortalama {m:.4g}"


# ---------------------------------------------------------------------------
# Izgara yardımcıları
# ---------------------------------------------------------------------------
def axes(g):
    return bg.target_axes(g)


def to_grid(m, g):
    lat_t, lon_t = axes(g)
    return bg.regrid(m["values"], m["lats"], m["lons"], lat_t, lon_t)


def to_grid_nearest(m, g):
    """Kategorik alan (yağış türü): en yakın düğüm; ara değer üretmez."""
    lat_t, lon_t = axes(g)
    lats, lons = m["lats"], m["lons"]
    dlat = (lats[-1] - lats[0]) / (len(lats) - 1)
    dlon = (lons[-1] - lons[0]) / (len(lons) - 1)
    iy = np.clip(np.rint((lat_t - lats[0]) / dlat).astype(int), 0, len(lats) - 1)
    ix = np.clip(np.rint((lon_t - lons[0]) / dlon).astype(int), 0, len(lons) - 1)
    return m["values"][np.ix_(iy, ix)].astype(np.float32)


def filt3(a, fn):
    """3x3 pencere (boylamda sarmalı) fn ile birleştirilir: np.fmin / np.fmax."""
    out = a.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy == 0 and dx == 0:
                continue
            sh = np.roll(a, dx, axis=1)
            if dy == -1:
                sh = np.vstack([sh[:1], sh[:-1]])
            elif dy == 1:
                sh = np.vstack([sh[1:], sh[-1:]])
            out = fn(out, sh)
    return out


# ---------------------------------------------------------------------------
# Hissedilen sıcaklık farkı
# ---------------------------------------------------------------------------
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def feels_like(t, td, ws):
    """t, td: °C (2 m sıcaklık, çiğ noktası); ws: m/s (10 m rüzgâr) -> hissedilen sıcaklık (°C).
    Soğukta rüzgâr soğuması (NWS), sıcakta ısı indeksi (Rothfusz), arada Steadman'ın görünür sıcaklığı; geçişler yumuşak."""
    t = np.asarray(t, np.float64)
    td = np.minimum(np.asarray(td, np.float64), t)
    ws = np.maximum(np.asarray(ws, np.float64), 0.0)
    e_t = lambda x: 6.1094 * np.exp(17.625 * x / (243.04 + x))                  # doygunluk buhar basıncı (hPa)
    rh = np.clip(100.0 * e_t(td) / e_t(t), 1.0, 100.0)
    e = rh / 100.0 * 6.105 * np.exp(17.27 * t / (237.7 + t))
    steadman = t + 0.33 * e - 0.70 * ws - 4.00
    v = ws * 3.6
    v16 = np.power(np.maximum(v, 4.8), 0.16)
    wc = 13.12 + 0.6215 * t - 11.37 * v16 + 0.3965 * t * v16
    wc = t + (wc - t) * smooth(3.0, 8.0, v)                                      # düşük rüzgârda sıcaklığa yaklaş
    tf = t * 9 / 5 + 32
    hi_f = (-42.379 + 2.04901523 * tf + 10.14333127 * rh - 0.22475541 * tf * rh - 6.83783e-3 * tf * tf
            - 5.481717e-2 * rh * rh + 1.22874e-3 * tf * tf * rh + 8.5282e-4 * tf * rh * rh - 1.99e-6 * tf * tf * rh * rh)
    hi = (hi_f - 32) * 5 / 9
    hi = np.where((rh < 13) & (tf >= 80) & (tf <= 112), hi - ((13 - rh) / 4) * np.sqrt(np.maximum(17 - np.abs(tf - 95), 0) / 17) * 5 / 9, hi)
    hi = np.where((rh > 85) & (tf >= 80) & (tf <= 87), hi + ((rh - 85) / 10) * ((87 - tf) / 5) * 5 / 9, hi)
    hi = np.maximum(hi, steadman)
    out = wc * (1 - smooth(8.0, 14.0, t)) + steadman * smooth(8.0, 14.0, t)
    out = out * (1 - smooth(24.0, 28.0, t)) + hi * smooth(24.0, 28.0, t)
    return t + np.clip(out - t, -45.0, 12.0)                                      # uç koşullarda polinom taşmasın


# ---------------------------------------------------------------------------
# ECMWF
# ---------------------------------------------------------------------------
EC_WANT = {
    ("2t", "sfc", ""): "t2m", ("2d", "sfc", ""): "d2m", ("10u", "sfc", ""): "u10", ("10v", "sfc", ""): "v10",
    ("msl", "sfc", ""): "msl", ("skt", "sfc", ""): "skt", ("ptype", "sfc", ""): "ptype",
    ("tcc", "sfc", ""): "tcc", ("mucape", "sfc", ""): "cape", ("tp", "sfc", ""): "tp", ("sf", "sfc", ""): "sf",
    ("t", "pl", "850"): "t850", ("gh", "pl", "850"): "z850", ("u", "pl", "500"): "u500", ("v", "pl", "500"): "v500",
}


def ec_keys_for(step):
    if step > EC_STEPS[-1]:
        return {"msl", "z850", "t850"}
    k = {"t2m", "d2m", "u10", "v10", "msl", "t850", "z850", "u500", "v500", "tcc", "cape", "tp", "sf"}
    if step <= EC_PTYPE_MAX:
        k.add("ptype")
    if step in EC_SST_STEPS:
        k.add("skt")
    return k


def ec_base(root, run, step, stream="oper", res="0p25"):
    d, h = run.strftime("%Y%m%d"), run.strftime("%H")
    return f"{root}/{d}/{h}z/ifs/{res}/{stream}/{d}{h}0000-{step}h-{stream}-fc" + ("-sfc" if res == "0p1" else "")   # 0.1 derece dosyaları -sfc ekiyle adlandırılır


def ec_index(base):
    out = []
    for line in bg.http_get(base + ".index").decode("utf-8", "replace").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            out.append(json.loads(line))
        except ValueError:
            continue
    return out


def ec_fetch(sources, run, step, wanted, stream="oper", table=None, res="0p25"):
    """-> {anahtar: GRIB iletisi baytları}. Kaynaklar sırayla denenir; eksik isteğe bağlı alanlar atlanır."""
    table = table or EC_WANT
    last = None
    for src in sources:
        base = ec_base(bg.SOURCES[src], run, step, stream, res)
        try:
            recs = {}
            for m in ec_index(base):
                key = table.get((m.get("param"), m.get("levtype", "sfc"), str(m.get("levelist", ""))))
                if key and key in wanted and key not in recs:
                    recs[key] = (int(m["_offset"]), int(m["_length"]))
            if not recs:
                raise FileNotFoundError(f"T+{step}: istenen alan indekste yok")
            out = {}
            for key, (off, ln) in recs.items():
                data = bg.http_get(base + ".grib2", {"Range": f"bytes={off}-{off + ln - 1}"})
                if len(data) != ln:
                    raise IOError(f"T+{step} {key}: {ln} bayt beklenirken {len(data)} geldi")
                out[key] = data
            return out
        except Exception as e:
            last = e
            log(f"  [ecmwf/{src}] T+{step}: {e}")
    raise last


THUMB_EXTRA = {}


def run_none_guard(a):
    return np.asarray(a, dtype=np.float32)


def ec_step_fields(msgs, step):
    """Ham ileti baytları -> {alan: dizi}. Her alan kendi ızgarasında."""
    dec = {k: be.decode_message(b) for k, b in msgs.items()}
    for k, m in dec.items():
        if m["kind"] != "ll":
            raise ValueError(f"{k}: düzenli enlem-boylam ızgarası bekleniyordu")
    out = {}
    if "msl" in dec:
        m = dec["msl"]; m["values"] = m["values"] / 100.0
        out["msl"] = to_grid(m, 0.5)
    if "t850" in dec:
        m = dec["t850"]; m["values"] = m["values"] - 273.15
        out["t850"] = to_grid(m, FIELDS["t850"]["grid"])
    if "z850" in dec:                                              # 850 hPa jeopotansiyel yükseklik (dam); ECMWF "gh" gpm verir
        m = dec["z850"]; v = np.asarray(m["values"], dtype=np.float64)
        fin = v[np.isfinite(v)]
        if fin.size and float(fin.mean()) > 5000:                  # m²/s² (z) gelmişse metreye çevir
            v = v / 9.80665
        m["values"] = v / 10.0
        out["z850"] = to_grid(m, FIELDS["z850"]["grid"])
    if {"u500", "v500", "u10", "v10"} <= set(dec):
        g = {k: to_grid(dec[k], FIELDS["shear"]["grid"]) for k in ("u500", "v500", "u10", "v10")}
        out["shear"] = np.hypot(g["u500"] - g["u10"], g["v500"] - g["v10"]).astype(np.float32)
    if {"t2m", "d2m", "u10", "v10"} <= set(dec):
        g = {k: to_grid(dec[k], FIELDS["fdelta"]["grid"]) for k in ("t2m", "d2m", "u10", "v10")}
        t, td, ws = g["t2m"] - 273.15, g["d2m"] - 273.15, np.hypot(g["u10"], g["v10"])
        out["fdelta"] = (feels_like(t, td, ws) - t).astype(np.float32)
        try:                                                       # v29: çiy noktası ve bağıl nem (Magnus)
            out["dew"] = td.astype(np.float32)
            es = lambda x: np.exp(17.625 * x / (243.04 + x))
            out["rh"] = np.clip(100.0 * es(td) / es(t), 0, 100).astype(np.float32)
        except Exception as e:
            log(f"  T+{step} nem: {e}")
        if step == 0:
            THUMB_EXTRA["_feels"] = (run_none_guard(t) + out["fdelta"]).astype(np.float32)
    if "cape" in dec:                                              # v29: konvektif enerji (en kararsız CAPE, J/kg)
        try:
            m = dec["cape"]; m["values"] = np.clip(np.asarray(m["values"], dtype=np.float64), 0, 20000)
            out["cape"] = to_grid(m, FIELDS["cape"]["grid"])
        except Exception as e:
            log(f"  T+{step} cape: {e}")
    for _k, _o in (("tp", "tpacc"), ("sf", "sfacc")):              # v31: ECMWF tp/sf, T+0'dan beri birikimli (m su eşdeğeri): mm yağış; kar için 1 mm su eşdeğeri = 1 cm kar (10:1)
        if _k in dec:
            try:
                m = dec[_k]; m["values"] = np.clip(np.asarray(m["values"], dtype=np.float64) * 1000.0, 0, 3000 if _k == "tp" else 600)
                out[_o] = to_grid(m, FIELDS[_o]["grid"])
            except Exception as e:
                log(f"  T+{step} {_k}: {e}")
    if "tcc" in dec:                                               # v29: toplam bulut örtüsü (%)
        try:
            m = dec["tcc"]; v = np.asarray(m["values"], dtype=np.float64)
            fin = v[np.isfinite(v)]
            if fin.size and float(fin.max()) <= 1.01:
                v = v * 100.0
            m["values"] = np.clip(v, 0, 100)
            out["tcc"] = to_grid(m, FIELDS["tcc"]["grid"])
        except Exception as e:
            log(f"  T+{step} tcc: {e}")
    if "ptype" in dec:
        out["ptype"] = to_grid_nearest(dec["ptype"], FIELDS["ptype"]["grid"])
    if "skt" in dec:
        out["_skt"] = dec["skt"]                                   # deniz maskesi sonra uygulanır (SST)
    return out


def ec_sea_mask(sources, run):
    """Dalga modelinin swh alanı karada ve buzla kaplı denizde boş: 0,25° deniz maskesi (True = deniz)."""
    table = {("swh", "sfc", ""): "swh"}
    msgs = ec_fetch(sources, run, 0, {"swh"}, stream="wave", table=table)
    m = be.decode_message(msgs["swh"])
    if m["kind"] != "ll":
        raise ValueError("swh: düzenli ızgara bekleniyordu")
    return m, np.isfinite(m["values"])


# v29: büyük göllerin yüzey sıcaklığı (ECMWF göl modeli, skt). (enlem0, enlem1, boylam0, boylam1)
LAKES = [
    (38.25, 39.05, 42.25, 43.70), (38.40, 39.20, 33.10, 33.70), (37.50, 37.95, 31.35, 31.75), (37.75, 38.30, 30.75, 30.98),
    (40.38, 40.50, 29.30, 29.65), (40.68, 40.75, 30.15, 30.35), (40.15, 40.25, 27.90, 28.10), (40.10, 40.25, 28.30, 28.60),
    (36.50, 47.20, 46.50, 55.00), (44.00, 46.50, 58.00, 61.50), (45.00, 47.00, 73.30, 79.30), (42.10, 42.95, 76.10, 78.30),
    (37.10, 38.30, 45.00, 46.00), (40.10, 40.65, 44.90, 45.60), (41.30, 49.10, -92.30, -76.00), (-3.10, 0.60, 31.50, 34.90),
    (-8.80, -3.30, 29.00, 31.20), (-14.50, -9.40, 33.80, 35.40), (51.40, 55.90, 103.60, 110.00), (59.90, 61.80, 29.80, 33.00),
    (60.80, 62.90, 34.20, 36.60), (46.20, 46.55, 6.10, 6.95), (47.50, 47.80, 9.00, 9.80), (45.55, 45.90, 10.50, 10.90),
    (46.70, 47.10, 17.20, 18.20), (40.90, 41.20, 20.60, 20.80), (-16.60, -15.20, -70.10, -68.60), (50.30, 53.90, -99.30, -96.20),
]


def lake_mask(lats, lons):
    la = np.asarray(lats, dtype=np.float64)[:, None]
    lo = ((np.asarray(lons, dtype=np.float64) + 180.0) % 360.0 - 180.0)[None, :]
    m = np.zeros((la.shape[0], lo.shape[1]), dtype=bool)
    for a, b, c, d in LAKES:
        m |= (la >= a) & (la <= b) & (lo >= c) & (lo <= d)
    return m


def sst_from_skt(skt, swh_msg, sea):
    """skt (K) deniz dışında NaN; ızgaralar aynıysa doğrudan, değilse en yakın düğümle maskele -> 0,5° °C."""
    v = skt["values"].astype(np.float32) - 273.15
    if v.shape == sea.shape and np.allclose(skt["lats"], swh_msg["lats"]) and np.allclose(skt["lons"], swh_msg["lons"]):
        v = np.where(sea, v, np.nan)
    else:
        lat_t, lon_t = skt["lats"], skt["lons"]
        iy = np.clip(np.rint((lat_t - swh_msg["lats"][0]) / ((swh_msg["lats"][-1] - swh_msg["lats"][0]) / (len(swh_msg["lats"]) - 1))).astype(int), 0, sea.shape[0] - 1)
        ix = np.clip(np.rint((lon_t - swh_msg["lons"][0]) / ((swh_msg["lons"][-1] - swh_msg["lons"][0]) / (len(swh_msg["lons"]) - 1))).astype(int), 0, sea.shape[1] - 1)
        v = np.where(sea[np.ix_(iy, ix)], v, np.nan)
    try:                                                           # v29: göller (dalga modelinde yok) skt'den eklenir
        raw = skt["values"].astype(np.float32) - 273.15
        lk = lake_mask(skt["lats"], skt["lons"])
        if lk.shape == raw.shape:
            v = np.where(np.isfinite(v), v, np.where(lk & np.isfinite(raw) & (raw > -3) & (raw < 40), raw, np.nan)).astype(np.float32)
    except Exception as e:
        log(f"  göl sıcaklığı: {e}")
    m = dict(skt, values=v)
    return to_grid(m, FIELDS["sst"]["grid"])


def build_ecmwf(run, sources, workers, now):
    steps = EC_STEPS + [s for s in EC_UZAK if s > EC_STEPS[-1] and EC_STEPS[-1] >= 240]
    log(f"ECMWF aux: {iso(run)}, {len(steps)} adım, kaynaklar {','.join(sources)}")
    swh = None
    try:
        swh = ec_sea_mask(sources, run)
    except Exception as e:
        log(f"  deniz maskesi alınamadı, sst atlanacak: {e}")

    def work(s):
        try:
            msgs = ec_fetch(sources, run, s, ec_keys_for(s))
            return ec_step_fields(msgs, s), None
        except Exception as e:
            return None, e

    res = {k: {} for k in ("msl", "t850", "z850", "shear", "fdelta", "ptype", "sst", "dew", "rh", "tcc", "cape", "tpacc", "sfacc")}
    failed, t0 = [], time.time()
    for i, (s, (f, err)) in enumerate(be.prefetch(work, steps, workers, workers * 2), 1):
        if err is not None:
            failed.append(s)
            log(f"  T+{s} alınamadı: {err}")
            continue
        if s == 0:                                                     # v31: birikim T+0'da sıfırdır (ECMWF tp/sf 0. adımda yok)
            for _k in ("tpacc", "sfacc"):
                if _k not in f and "cape" in f:
                    f[_k] = np.zeros_like(f["cape"])
        for k in ("msl", "t850", "z850", "shear", "fdelta", "ptype", "dew", "rh", "tcc", "cape", "tpacc", "sfacc"):
            if k in f:
                res[k][s] = f[k]
        if "_skt" in f and swh is not None:
            try:
                res["sst"][s] = sst_from_skt(f["_skt"], swh[0], swh[1])
            except Exception as e:
                log(f"  T+{s} sst: {e}")
        if i % 10 == 0 or i == len(steps):
            log(f"  {i}/{len(steps)} adım ({time.time() - t0:.0f} sn)")
    if len(failed) > len(steps) // 3:
        log(f"ECMWF aux: {len(failed)} adım alınamadı, alanlar atlandı")
        return {}
    return res


def build_ecmwf_h(run, sources, workers):
    """v35: ECMWF 0.1 derece (9 km) tp/sf, yalnız HR_BOX kutusu. Her adım için kutuya kırpılmış birikimli alan (mm / cm)."""
    la0, la1, lo0, lo1 = HR_BOX
    lat_t = np.round(np.arange(la0, la1 + .05, .1), 6)
    lon_t = np.round(np.arange(lo0, lo1 + .05, .1), 6)
    log(f"ECMWF 0.1 derece tp/sf: {iso(run)}, {len(EC_STEPS)} adım, kutu {HR_BOX}")

    def work(s):
        if s == 0:
            z = np.zeros((len(lat_t), len(lon_t)), np.float32)
            return {"tpaccH": z, "sfaccH": z.copy()}, None
        try:
            msgs = ec_fetch(sources, run, s, {"tp", "sf"}, res="0p1")
            out = {}
            for k, o in (("tp", "tpaccH"), ("sf", "sfaccH")):
                if k not in msgs:
                    continue
                m = be.decode_message(msgs[k])
                if m["kind"] != "ll":
                    raise ValueError(f"{k}: düzenli enlem-boylam ızgarası bekleniyordu")
                v = np.clip(np.asarray(m["values"], dtype=np.float64) * 1000.0, 0, 3000 if k == "tp" else 600)
                out[o] = bg.regrid(v, m["lats"], m["lons"], lat_t, lon_t)
            if not out:
                raise ValueError("tp/sf yok")
            return out, None
        except Exception as e:
            return None, e

    res = {"tpaccH": {}, "sfaccH": {}}
    failed, t0 = [], time.time()
    for i, (s, (f, err)) in enumerate(be.prefetch(work, EC_STEPS, workers, workers * 2), 1):
        if err is not None:
            failed.append(s)
            log(f"  0.1 derece T+{s} alınamadı: {err}")
            continue
        for k, a in f.items():
            res[k][s] = a
        if i % 10 == 0 or i == len(EC_STEPS):
            log(f"  0.1 derece {i}/{len(EC_STEPS)} adım ({time.time() - t0:.0f} sn)")
    if len(failed) > 6 or 240 in failed:                          # birkaç eksik adım istemcide zaman ara değeriyle kapanır; fazlası yayınlanmaz
        log(f"ECMWF 0.1 derece: {len(failed)} adım eksik, alan atlandı")
        return {}
    return res


# ---------------------------------------------------------------------------
# NOAA (GFS, GFS-Wave, GEFS-Aerosols)
# ---------------------------------------------------------------------------
def idx_records(text):
    """NOAA .idx -> [dict(off, end, var, level, desc, extra)]; 'end' = sonraki kaydın başı (sonuncuda None)."""
    recs = []
    for line in text.splitlines():
        p = line.strip().split(":")
        if len(p) < 6:
            continue
        try:
            off = int(p[1])
        except ValueError:
            continue
        recs.append(dict(off=off, var=p[3], level=p[4], desc=p[5], extra=":".join(p[6:])))
    for a, b in zip(recs, recs[1:]):
        a["end"] = b["off"]
    if recs:
        recs[-1]["end"] = None
    return recs


def noaa_fetch(base, pick, step):
    """base: GRIB2 adresi (.idx yanında); pick(recs) -> {anahtar: kayıt}. -> {anahtar: bayt}"""
    recs = idx_records(bg.http_get(base + ".idx").decode("utf-8", "replace"))
    chosen = pick(recs)
    if not chosen:
        raise FileNotFoundError(f"f{step:03d}: istenen kayıt idx içinde yok")
    out = {}
    for key, r in chosen.items():
        rng = f"bytes={r['off']}-{r['end'] - 1}" if r["end"] is not None else f"bytes={r['off']}-"
        data = bg.http_get(base, {"Range": rng})
        if r["end"] is not None and len(data) != r["end"] - r["off"]:
            raise IOError(f"f{step:03d} {key}: {r['end'] - r['off']} bayt beklenirken {len(data)} geldi")
        out[key] = data
    return out


def gfs_wave_url(root, run, step):
    d, h = run.strftime("%Y%m%d"), run.strftime("%H")
    return f"{root}/gfs.{d}/{h}/wave/gridded/gfswave.t{h}z.global.0p25.f{step:03d}.grib2"


def pick_wave(recs):
    out = {}
    for r in recs:
        for var, nm in (("SWELL", "h"), ("SWPER", "p"), ("SWDIR", "d")):
            if r["var"] == var and r["level"].endswith("in sequence"):
                n = r["level"].split()[0]
                if n in ("1", "2", "3"):
                    out.setdefault(f"sw{n}{nm}", r)
    return out


def gfs_atmos_url(root, run, step):
    return be.gfs_url(root, run, step)


def pick_atmos(recs):
    out = {}
    for r in recs:
        if r["var"] == "VIS" and r["level"] == "surface":
            out.setdefault("vis", r)
        elif r["var"] == "TOZNE":
            out.setdefault("ozone", r)
    return out


def gefs_url(run, step):
    d, h = run.strftime("%Y%m%d"), run.strftime("%H")
    return f"{GEFS_ROOT}/gefs.{d}/{h}/chem/pgrb2ap25/gefs.chem.t{h}z.a2d_0p25.f{step:03d}.grib2"


def pick_pm(recs):
    out = {}
    for r in recs:
        if r["var"] in ("PMTF", "PMTC") and "Total aerosol" in r["extra"] + r["desc"]:
            out.setdefault("pm25" if r["var"] == "PMTF" else "pm10", r)
    return out


def pick_run6(now, probe, n=8):
    last = now.replace(minute=0, second=0, microsecond=0)
    last -= dt.timedelta(hours=last.hour % 6)
    for i in range(n):
        run = last - dt.timedelta(hours=6 * i)
        if probe(run):
            return run
    return None


def to_ug(vals):
    """kg/m³ -> µg/m³ (dosya birimi kg/m³; zaten µg/m³ gelirse dokunma)."""
    f = vals[np.isfinite(vals)]
    if f.size and float(f.mean()) < 1e-3:
        return vals * 1e9
    return vals


def build_gfs(now, workers):
    root_name, root = GFS_ROOTS[0]

    def probe(run):
        return (bg.http_ok(gfs_wave_url(root, run, GFS_STEPS[-1]) + ".idx") and
                bg.http_ok(gfs_atmos_url(root, run, GFS_STEPS[-1]) + ".idx"))

    run = pick_run6(now, probe)
    if not run:
        log("GFS aux: tam bir çalıştırma bulunamadı")
        return {}, None
    log(f"GFS aux: {iso(run)}, {len(GFS_STEPS)} adım")

    def work(s):
        part = {}
        try:
            wv = noaa_fetch(gfs_wave_url(root, run, s), pick_wave, s)
            for k, b in wv.items():
                m = be.decode_message(b)
                if m["kind"] != "ll":
                    raise ValueError(f"{k}: düzenli ızgara bekleniyordu")
                part[k] = m
        except Exception as e:
            log(f"  [gfs-wave] f{s:03d}: {e}")
        try:
            at = noaa_fetch(gfs_atmos_url(root, run, s), pick_atmos, s)
            for k, b in at.items():
                if k == "vis" and s > GFS_VIS_MAX:
                    continue
                m = be.decode_message(b)
                if m["kind"] == "ll":
                    part[k] = m
        except Exception as e:
            log(f"  [gfs] f{s:03d}: {e}")
        return part

    res = {k: {} for k in ("swth", "sw1h", "sw1p", "sw1d", "sw2h", "sw2p", "sw2d", "ozone", "vis")}
    t0 = time.time()
    for i, (s, part) in enumerate(be.prefetch(work, GFS_STEPS, workers, workers * 2), 1):
        g = {}
        for k, m in part.items():
            if k == "vis":
                m = dict(m, values=filt3(np.where(np.isfinite(m["values"]), m["values"], np.nan), np.fmin))   # kutu içi en düşük görüş: sis kaybolmasın
                g[k] = to_grid(m, 0.5)
            elif k == "ozone":
                g[k] = to_grid(m, 1.0)
            else:
                g[k] = to_grid(m, 0.5)
        hs = [g[f"sw{n}h"] for n in (1, 2, 3) if f"sw{n}h" in g]
        if hs:
            tot = np.sqrt(np.nansum([np.where(np.isfinite(h), h, 0.0) ** 2 for h in hs], axis=0))
            any_ok = np.any([np.isfinite(h) for h in hs], axis=0)
            res["swth"][s] = np.where(any_ok, tot, np.nan).astype(np.float32)
        for k in ("sw1h", "sw1p", "sw1d", "sw2h", "sw2p", "sw2d", "ozone", "vis"):
            if k in g:
                res[k][s] = g[k]
        if i % 10 == 0 or i == len(GFS_STEPS):
            log(f"  {i}/{len(GFS_STEPS)} adım ({time.time() - t0:.0f} sn)")
    return res, run


def build_gefs(now, workers):
    def probe(run):
        return bg.http_ok(gefs_url(run, GEFS_STEPS[-1]) + ".idx")

    run = pick_run6(now, probe)
    if not run:
        log("GEFS aux: tam bir çalıştırma bulunamadı")
        return {}, None
    log(f"GEFS-Aerosols aux: {iso(run)}, {len(GEFS_STEPS)} adım")

    def work(s):
        try:
            got = noaa_fetch(gefs_url(run, s), pick_pm, s)
            return {k: be.decode_message(b) for k, b in got.items()}, None
        except Exception as e:
            return None, e

    res = {"pm25": {}, "pm10": {}}
    failed, t0 = [], time.time()
    for i, (s, (part, err)) in enumerate(be.prefetch(work, GEFS_STEPS, workers, workers * 2), 1):
        if err is not None:
            failed.append(s)
            log(f"  f{s:03d} alınamadı: {err}")
            continue
        for k, m in part.items():
            if m["kind"] != "ll":
                continue
            v = to_ug(m["values"].astype(np.float32))
            res[k][s] = np.clip(to_grid(dict(m, values=v), 0.5), 0, None)
        if i % 10 == 0 or i == len(GEFS_STEPS):
            log(f"  {i}/{len(GEFS_STEPS)} adım ({time.time() - t0:.0f} sn)")
    if len(failed) > len(GEFS_STEPS) // 3:
        log("GEFS aux: çok sayıda adım alınamadı, alanlar atlandı")
        return {}, None
    return res, run


# ---------------------------------------------------------------------------
# Birleştirme ve yazma
# ---------------------------------------------------------------------------
def finish(out, produced, now, max_mb):
    max_mb = max(max_mb, 330.0)   # v35: düşük öncelikli alanlar (rh, tcc, tpacc, sfacc) bütçe yüzünden sessizce atılıyordu
    """produced: {alan: (run, {adım: dizi})} -> manifest. Kontrolden geçmeyen alan yazılmaz; bütçe aşılırsa düşük öncelikliler atılır."""
    entries = {}
    import concurrent.futures as cf

    def one(item):                                                 # v35: alanlar 4 çekirdekte aynı anda sıkıştırılır (yazma 11 dk -> ~3 dk)
        key, (run, grids) = item
        spec = FIELDS[key]
        need = max(2, int(0.6 * len(EC_STEPS if spec["src"] != "gefs" else GEFS_STEPS) * (0.5 if key in ("ptype", "vis") else 1)))
        if len(grids) < min(need, 6):
            log(f"  {key}: yeterli adım yok ({len(grids)}), atlandı")
            return key, None
        ok, why = mean_ok(key, grids)
        log(f"  {key}: {len(grids)} adım, {why}" + ("" if ok else "  -> ATLANDI"))
        if not ok:
            return key, None
        return key, write_field(out, key, spec, run, grids)

    with cf.ThreadPoolExecutor(4) as ex:
        for key, ent in ex.map(one, list(produced.items())):
            if ent:
                entries[key] = ent
    total = sum(e["bytes"] for e in entries.values())
    for key in sorted(entries, key=lambda k: FIELDS[k]["prio"]):
        if total <= max_mb * 1e6:
            break
        total -= entries[key]["bytes"]
        (Path(out) / entries[key]["file"]).unlink(missing_ok=True)
        log(f"  bütçe ({max_mb:.0f} MB) aşıldı: {key} atıldı")
        del entries[key]
    log(f"aux toplam {total / 1e6:.1f} MB, {len(entries)} alan: {', '.join(f'{k} {e['bytes'] / 1e6:.1f}MB' for k, e in entries.items())}")
    return entries


# ---------------------------------------------------------------------------
# Katman önizlemeleri (gerçek verinin küçük görüntüsü; menüdeki kartlar için)
# ---------------------------------------------------------------------------
import struct  # noqa: E402
import zlib  # noqa: E402

TH_W, TH_H = 264, 168
TH_BASE = np.array([20, 30, 50], dtype=np.float32)
# Uygulamadaki renk rampalarının (değer, r, g, b) kopyası; yalnızca önizleme içindir.
TH_RAMPS = {
    "msl": [(940, 80, 20, 120), (975, 140, 60, 190), (995, 170, 150, 225), (1008, 215, 215, 235), (1013, 236, 236, 236), (1020, 200, 230, 200), (1030, 120, 200, 150), (1045, 40, 140, 110), (1060, 10, 80, 70)],
    "t850": [(-40, 120, 70, 190), (-30, 95, 75, 215), (-20, 70, 110, 235), (-10, 60, 160, 245), (0, 80, 205, 235), (6, 60, 205, 170), (12, 110, 205, 100), (17, 190, 215, 70), (21, 245, 205, 50), (25, 255, 150, 35), (29, 250, 105, 30), (33, 238, 70, 40), (38, 210, 40, 55)],
    "shear": [(0, 40, 60, 150), (15, 40, 170, 190), (30, 100, 200, 90), (50, 250, 210, 50), (75, 240, 110, 50), (100, 225, 50, 80), (140, 150, 40, 170)],
    "sst": [(-2, 70, 40, 150), (0, 60, 70, 200), (6, 40, 130, 230), (12, 40, 190, 220), (18, 70, 210, 150), (22, 170, 225, 70), (26, 250, 210, 50), (29, 245, 130, 40), (33, 225, 50, 60)],
    "swth": [(0, 40, 70, 170), (.5, 38, 145, 255), (1, 32, 210, 185), (2, 210, 230, 60), (3.5, 255, 145, 28), (6, 238, 47, 38), (9, 166, 48, 200)],
    "ozone": [(200, 110, 40, 160), (250, 60, 80, 210), (300, 50, 170, 200), (330, 80, 200, 120), (360, 230, 220, 70), (400, 245, 140, 50), (450, 220, 60, 70), (500, 160, 40, 120)],
    "pm25": [(0, 70, 200, 100), (12, 160, 220, 80), (35, 240, 220, 70), (55, 245, 150, 50), (150, 225, 60, 60), (250, 130, 40, 150)],
    "vis": [(0, 238, 242, 250), (500, 225, 230, 240), (1000, 205, 212, 224), (2000, 175, 184, 200), (4000, 140, 150, 170), (10000, 110, 120, 145)],
    "aqi": [(0, 60, 200, 90), (50, 120, 215, 70), (75, 250, 225, 60), (100, 250, 200, 60), (125, 248, 150, 50), (150, 245, 120, 50), (175, 230, 60, 60), (200, 215, 50, 70), (250, 150, 60, 150), (300, 120, 30, 80)],
}
TH_RAMPS.update({                                                   # v29: yeni katman önizlemeleri
    "rh": [(0, 150, 100, 50), (30, 210, 170, 90), (50, 228, 214, 140), (65, 150, 205, 150), (80, 70, 160, 205), (92, 50, 100, 200), (100, 70, 50, 170)],
    "tcc": [(0, 30, 40, 60), (20, 90, 100, 118), (50, 160, 166, 178), (80, 214, 218, 226), (100, 246, 247, 250)],
    "cape": [(0, 40, 60, 150), (100, 40, 150, 200), (300, 60, 200, 120), (800, 240, 220, 60), (1500, 245, 140, 40), (2500, 225, 50, 60), (4000, 170, 40, 160)],
    "sw1p": [(0, 40, 60, 150), (6, 40, 150, 200), (10, 90, 200, 120), (14, 240, 210, 60), (18, 230, 100, 60), (25, 160, 40, 150)],
    "tpacc": [(0, 20, 30, 50), (1, 90, 170, 255), (5, 40, 120, 240), (10, 30, 180, 170), (25, 90, 215, 100), (50, 230, 225, 60), (100, 250, 150, 40), (200, 235, 70, 50), (400, 200, 40, 130)],
    "sfacc": [(0, 20, 30, 50), (1, 120, 160, 255), (5, 48, 168, 238), (10, 46, 204, 172), (20, 128, 216, 76), (35, 242, 226, 60), (50, 250, 160, 42), (100, 208, 52, 190)],
})
TH_PT_COL = {1: (56, 152, 255), 3: (255, 90, 200), 5: (235, 246, 255), 6: (176, 152, 255), 7: (110, 226, 206), 8: (255, 170, 64), 11: (140, 200, 255), 12: (255, 150, 222)}
# (anahtar -> (kaynak alan, lon0, lon1, lat0, lat1)) ; her kart 264x168 piksel
TH_JOBS = {
    "pressure": ("msl", -30, 30, 28, 66),
    "t850": ("t850", 0, 48, 28, 58),
    "shear": ("shear", -100, -40, 8, 46),
    "sst": ("sst", -30, 18, 30, 60),
    "swell": ("swth", -40, 8, 34, 64),
    "swell1": ("sw1h", -40, 8, 34, 64),
    "swell2": ("sw2h", -40, 8, 34, 64),
    "ozone": ("ozone", 0, 48, 28, 58),
    "pm": ("pm25", 60, 108, 8, 38),
    "aqi": ("pm25", 60, 108, 8, 38),
    "feels": ("_feels", 0, 48, 28, 58),
    "fog": ("vis", -12, 36, 38, 68),
    "ptype": ("ptype", -12, 36, 38, 68),
    "rh": ("rh", 0, 48, 28, 58),
    "cloud": ("tcc", -30, 30, 28, 66),
    "dew": ("dew", 0, 48, 28, 58),
    "swellp": ("sw1p", -40, 8, 34, 64),
    "cape": ("cape", -20, 60, -10, 40),
    "tprec": ("tpacc", -12, 36, 38, 68),
    "tsnow": ("sfacc", -12, 36, 38, 68),
}


def _bilinear(a, lat0, lat1, lon0, lon1, g, w, h):
    """a: (satır, sütun) küresel ızgara (güneyden kuzeye, -180'den). Bölgeyi w x h pikselde örnekler; kuzey üstte."""
    lat = np.linspace(lat1, lat0, h)
    lon = np.linspace(lon0, lon1, w)
    y = np.clip((lat + 90.0) / g, 0, a.shape[0] - 1.001)
    x = ((lon + 180.0) / g) % (a.shape[1] - 1)
    y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int)
    fy, fx = (y - y0)[:, None], (x - x0)[None, :]
    v00, v01 = a[np.ix_(y0, x0)], a[np.ix_(y0, x0 + 1)]
    v10, v11 = a[np.ix_(y0 + 1, x0)], a[np.ix_(y0 + 1, x0 + 1)]
    return (v00 * (1 - fx) * (1 - fy) + v01 * fx * (1 - fy) + v10 * (1 - fx) * fy + v11 * fx * fy).astype(np.float32)


def _ramp_rgb(v, ramp):
    xs = [r[0] for r in ramp]
    return np.stack([np.interp(v, xs, [r[k] for r in ramp]) for k in (1, 2, 3)], axis=-1).astype(np.float32)


def png_bytes(rgb):
    rgb = np.ascontiguousarray(np.clip(rgb, 0, 255).astype(np.uint8))
    h, w, _ = rgb.shape
    raw = b"".join(b"\x00" + rgb[y].tobytes() for y in range(h))

    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def aqi_from_pm25(v):
    bp = [(0, 0), (9, 50), (35.4, 100), (55.4, 150), (125.4, 200), (225.4, 300), (500, 500)]
    return np.interp(v, [b[0] for b in bp], [b[1] for b in bp])


def thumb_image(key, grids, field):
    """grids: {adım: dizi}; ilk adımın (en güncel) bölge görüntüsü -> RGB (h, w, 3) float."""
    _, lon0, lon1, lat0, lat1 = TH_JOBS[key]
    g = FIELDS["fdelta" if field == "_feels" else field]["grid"]
    s0 = sorted(grids)[-1] if field in ("tpacc", "sfacc") else sorted(grids)[0]   # v35: birikim T+0'da sıfırdır -> önizleme son adımdan
    src = grids[s0]
    fin = np.isfinite(src)
    fill = float(src[fin].mean()) if fin.any() else 0.0
    a = _bilinear(np.where(fin, src, fill), lat0, lat1, lon0, lon1, g, TH_W, TH_H)
    nanm = _bilinear((~fin).astype(np.float32), lat0, lat1, lon0, lon1, g, TH_W, TH_H) > .35
    if key == "ptype":
        rgb = np.tile(TH_BASE, (TH_H, TH_W, 1))
        code = np.rint(_bilinear(np.where(fin, src, 0.0), lat0, lat1, lon0, lon1, g, TH_W, TH_H)).astype(int)
        for k, c in TH_PT_COL.items():
            rgb[code == k] = c
        return rgb
    if key == "fog":
        base = np.stack([_ramp_rgb(np.clip(a, 0, 10000), TH_RAMPS["vis"])])[0]
        al = np.clip(np.power(np.clip(1 - a / 10000.0, 0, 1), 1.6) * .92, 0, .9)[..., None]
        rgb = TH_BASE * (1 - al) + base * al
    elif key == "pressure":
        rgb = _ramp_rgb(a, TH_RAMPS["msl"]) * .85 + TH_BASE * .15
        fr = np.mod(a, 4.0)
        line = np.clip(1 - np.abs(fr - 2.0) / .22, 0, 1)[..., None]
        rgb = rgb * (1 - line * .7) + 255 * line * .7
    elif key == "aqi":
        rgb = _ramp_rgb(aqi_from_pm25(np.clip(a, 0, None)), TH_RAMPS["aqi"]) * .85 + TH_BASE * .15
    else:
        rname = {"pm": "pm25", "swell1": "swth", "swell2": "swth", "t850": "t850", "feels": "t850", "dew": "t850"}.get(key, field if field in TH_RAMPS else "swth")
        rgb = _ramp_rgb(a, TH_RAMPS[rname]) * .88 + TH_BASE * .12
    rgb[nanm] = TH_BASE * 1.25
    return rgb


def write_thumbs(out, produced):
    d = Path(out) / "thumbs"
    d.mkdir(parents=True, exist_ok=True)
    n = 0
    src = dict(produced)
    for k, a in THUMB_EXTRA.items():
        src[k] = (None, {0: a})
    for key, (field, *_rest) in TH_JOBS.items():
        if field not in src:
            continue
        try:
            rgb = thumb_image(key, src[field][1], field)
            (d / f"{key}.png").write_bytes(png_bytes(rgb))
            n += 1
        except Exception as e:
            log(f"  önizleme {key}: {e}")
    log(f"aux önizleme: {n} görüntü")
    return n



def parse(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--site-root", help="ana yapının çıktı klasörü (site/); verilirse çıktı <site-root>/aux, ECMWF run'ı manifest.json'dan")
    ap.add_argument("--out", help="çıktı klasörü (varsayılan: <site-root>/aux)")
    ap.add_argument("--only", default="ecmwf,gfs,gefs", help="üretilecek kaynak grupları")
    ap.add_argument("--sources", default="aws,ecmwf,google", help="ECMWF indirme kaynakları")
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--max-aux-mb", type=float, default=175.0, help="aux toplam boyut bütçesi")
    ap.add_argument("--max-site-mb", type=float, default=940.0, help="site bu boyutu aşıyorsa aux yazılmaz")
    ap.add_argument("--now", help="deneme için ISO zaman")
    return ap.parse_args(argv)


def dir_mb(p):
    return sum(f.stat().st_size for f in Path(p).rglob("*") if f.is_file()) / 1e6


def main(argv=None):
    a = parse(argv)
    now = (dt.datetime.fromisoformat(a.now.replace("Z", "+00:00")) if a.now else dt.datetime.now(dt.timezone.utc))
    if not a.out and not a.site_root:
        raise SystemExit("--out ya da --site-root ver")
    out = Path(a.out) if a.out else Path(a.site_root) / "aux"
    only = {x.strip() for x in a.only.split(",") if x.strip()}
    sources = [s.strip() for s in a.sources.split(",") if s.strip()]
    produced = {}

    if "ecmwf" in only:
        try:
            run = None
            mp = Path(a.site_root) / "manifest.json" if a.site_root else None
            if mp and mp.is_file():
                try:
                    run = dt.datetime.fromisoformat(json.loads(mp.read_text(encoding="utf-8"))["run"].replace("Z", "+00:00"))
                except Exception:
                    run = None
            if run is None:
                run, _ = bg.pick_run(now, sources, EC_STEPS[-1])
            if run is None:
                log("ECMWF aux: çalıştırma bulunamadı")
            else:
                res = build_ecmwf(run, sources, a.workers, now)
                for k, grids in res.items():
                    if grids:
                        produced[k] = (run, grids)
                try:
                    resh = build_ecmwf_h(run, sources, min(a.workers, 3))
                    for k, grids in resh.items():
                        if grids:
                            produced[k] = (run, grids)
                except Exception:
                    log("ECMWF 0.1 derece hatası:\n" + traceback.format_exc())
        except Exception:
            log("ECMWF aux hatası:\n" + traceback.format_exc())

    if "gfs" in only:
        try:
            res, run = build_gfs(now, a.workers)
            for k, grids in res.items():
                if grids:
                    produced[k] = (run, grids)
        except Exception:
            log("GFS aux hatası:\n" + traceback.format_exc())

    if "gefs" in only:
        try:
            res, run = build_gefs(now, a.workers)
            for k, grids in res.items():
                if grids:
                    produced[k] = (run, grids)
        except Exception:
            log("GEFS aux hatası:\n" + traceback.format_exc())

    if not produced:
        log("aux: hiçbir alan üretilemedi")
        return 1
    if a.site_root and dir_mb(a.site_root) > a.max_site_mb - 5:
        log(f"aux: site zaten {dir_mb(a.site_root):.0f} MB; aux yazılmadı")
        return 1
    out.mkdir(parents=True, exist_ok=True)
    entries = finish(out, produced, now, a.max_aux_mb)
    if not entries:
        return 1
    if a.site_root and dir_mb(a.site_root) > a.max_site_mb:
        for e in entries.values():
            (out / e["file"]).unlink(missing_ok=True)
        log(f"aux: site {dir_mb(a.site_root):.0f} MB > {a.max_site_mb:.0f} MB olurdu; aux geri alındı")
        return 1
    try:
        write_thumbs(out, {k: v for k, v in produced.items() if k in entries})
    except Exception:
        log("önizleme hatası:\n" + traceback.format_exc())
    write_json(out / "manifest.json", {"version": 1, "generated": iso(now), "fields": entries})
    log(f"aux yazıldı: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
