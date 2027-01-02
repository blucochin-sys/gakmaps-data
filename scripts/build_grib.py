#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps veri hattı — ECMWF IFS açık verisi (GRIB2) -> GakMaps JSON ızgaraları.

Tamamen ücretsiz çalışır:
  veri      : ECMWF açık veri (CC-BY-4.0), kayıt/anahtar yok
  işleme    : GitHub Actions (herkese açık depoda sınırsız dakika)
  yayın     : GitHub Pages (veya Cloudflare Pages)

Çıktı (--out klasörü):
  manifest.json          çalıştırma (run) bilgisi + adım listesi
  world_grib_grid.json   "şu an"a en yakın adım (gakmaps_v7.html bu dosyayı zaten okuyor)
  steps/s000.json ...    her tahmin adımı için bir dosya (aynı şema)

Kullanım:
  python scripts/build_grib.py --out site                 # ECMWF'den en son çalıştırmayı indirip işler
  python scripts/build_grib.py --out site --local ./grib  # kendi .grib2 dosyalarını işler (indirme yok)
  python scripts/build_grib.py --out site --max-step 24   # hızlı deneme
"""
from __future__ import annotations

import argparse
import base64
import concurrent.futures as cf
import datetime as dt
import gzip
import json
import os
import shutil
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np

# ---------------------------------------------------------------------------
# Ayarlar
# ---------------------------------------------------------------------------
# 00/12 UTC oper çalıştırması: 0-144 sa her 3 sa, 150-360 sa her 6 sa (ECMWF belgesi)
STEPS_ALL = list(range(0, 145, 3)) + list(range(150, 361, 6))
# 10fg: 0-90 ve 150+ saat; 93-144. saatlerde ECMWF aynı alanı 10fg3 (son 3 saatin en büyük hamlesi) adıyla yayınlar
SFC_PARAMS = ["2t", "10u", "10v", "10fg", "10fg3", "10fg6", "tp", "sf", "mucape", "tcc"]    # v19: tcc (toplam bulut) yalnızca nokta serisi için (series_cloud.json); adım dosyalarına girmez
WAVE_PARAMS = ["swh", "mwp", "mwd"]
WANTED = set(SFC_PARAMS + WAVE_PARAMS)
SHORT_ALIASES = {                           # eccodes sürümüne göre kısa ad farkı; hamle alanlarının hepsi "10fg" olur
    "fg10": "10fg", "10fg3": "10fg", "fg310": "10fg", "10fg6": "10fg", "fg610": "10fg",
}

SOURCES = {                                  # ecmwf-opendata 'source' adlarıyla aynı
    "aws": "https://ecmwf-forecasts.s3.eu-central-1.amazonaws.com",
    "ecmwf": "https://data.ecmwf.int/forecasts",
    "google": "https://storage.googleapis.com/ecmwf-open-data",
}

# v11t: 9 km (0.1°) rüzgar hızı. ECMWF 0.1° açık veri (2026-10-20'den beri) -> tek alan: hız, 8 bit.
HR_GRID = 0.1
HR_ROWS, HR_COLS = 1801, 3600            # enlem -90..90, boylam -180..179.9
GUST_SCALE = 1.25                        # v16: hamle dosyası km/sa / kod (kod 0..254 -> en çok 317 km/sa; gerçek veri kırpılmaz)
HR_SCALE = 1.0                           # km/sa / kod  (kod 0..254; 255 = veri yok)
HR_NAN = 255
FAR_GRID = 0.25                          # v14: uzak adımlar (>nearUntil) için rüzgar hızı ince katmanı (0.25° ~ 28 km; modelin kendi çözünürlüğü)
FAR_ROWS, FAR_COLS = 721, 1440           # enlem -90..90, boylam -180..179.75

# anahtar: (ölçek, birim, alt, üst)  ->  int16 = round(değer * ölçek);  -32768 = veri yok
FIELDS = {
    "t2m":  (10,  "°C",   -90.0,   70.0),
    "u10":  (10,  "m/s", -150.0,  150.0),
    "v10":  (10,  "m/s", -150.0,  150.0),
    "gust": (10,  "m/s",    0.0,  150.0),
    "rain": (100, "mm/h",   0.0,  300.0),   # önceki ara adımın ortalama yağış hızı
    "snow": (100, "cm/h",   0.0,  300.0),   # 10:1 oranıyla kar yüksekliği (1 mm su eşdeğeri = 1 cm kar)
    "snowacc": (10, "cm",   0.0, 3000.0),   # başlangıçtan beri TOPLAM kar (10:1); uygulama "şimdi -> seçilen zaman" farkını alır
    "cape": (1,   "J/kg",   0.0, 30000.0),  # en kararsız CAPE (mucape)
    "ts":   (100, "0-1",    0.0,     1.0),   # gözlenen gök gürültüsü etkisi (yalnız GKW)
    "swh":  (100, "m",      0.0,   30.0),   # anlamlı dalga yüksekliği
    "mwp":  (100, "s",      0.0,   40.0),   # ortalama dalga periyodu
    "mwd":  (10,  "°",      0.0,  360.0),   # ortalama dalga yönü
}
Q_NAN = -32768
MISSING = 1.0e20
UA = "gakmaps-data/1.0 (+https://gakmap.online)"
ATTRIBUTION = ("Contains modified ECMWF open data (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). "
               "Kaynak: ECMWF IFS 0.25° (rüzgar hızı 0.1°, ~9 km).")


def log(*a):
    print(*a, flush=True)


# ---------------------------------------------------------------------------
# GRIB okuma (eccodes)
# ---------------------------------------------------------------------------
def read_messages(path, eccodes=None):
    """GRIB2 dosyasındaki ilgilendiğimiz alanları (WANTED) tek tek üretir.
    Her öğe: short, step (saat), values (lat artan, lon -180..180 sıralı, NaN=yok), lats, lons, run."""
    if eccodes is None:
        try:
            import eccodes  # type: ignore
        except ImportError:
            raise SystemExit("eccodes yok. Kur:  pip install eccodes numpy   "
                             "(ardından  python -m eccodes selfcheck  ile dene)")
    skipped = set()
    with open(path, "rb") as fh:
        while True:
            gid = eccodes.codes_grib_new_from_file(fh)
            if gid is None:
                break
            try:
                short = str(eccodes.codes_get(gid, "shortName"))
                short = SHORT_ALIASES.get(short, short)
                if short not in WANTED:
                    skipped.add(short)
                    continue
                if str(eccodes.codes_get(gid, "gridType")) != "regular_ll":
                    log(f"  atlandı: {short} düzenli enlem-boylam ızgarası değil")
                    continue
                ni, nj = int(eccodes.codes_get(gid, "Ni")), int(eccodes.codes_get(gid, "Nj"))
                la1 = float(eccodes.codes_get(gid, "latitudeOfFirstGridPointInDegrees"))
                la2 = float(eccodes.codes_get(gid, "latitudeOfLastGridPointInDegrees"))
                lo1 = float(eccodes.codes_get(gid, "longitudeOfFirstGridPointInDegrees"))
                lo2 = float(eccodes.codes_get(gid, "longitudeOfLastGridPointInDegrees"))
                if not int(eccodes.codes_get(gid, "iScansNegatively")) and lo2 < lo1:
                    lo2 += 360.0
                eccodes.codes_set(gid, "missingValue", MISSING)
                vals = np.asarray(eccodes.codes_get_values(gid), dtype=np.float64)
                vals = np.where(vals >= MISSING * 0.5, np.nan, vals)
                if vals.size != ni * nj:
                    log(f"  atlandı: {short} boyut uyuşmuyor ({vals.size} != {ni}x{nj})")
                    continue
                v2 = vals.reshape(nj, ni).astype(np.float32)
                lats = np.linspace(la1, la2, nj)
                lons = np.linspace(lo1, lo2, ni)
                if lats[0] > lats[-1]:                       # kuzey->güney ise çevir
                    lats, v2 = lats[::-1], v2[::-1]
                lons = ((lons + 180.0) % 360.0) - 180.0      # -180..180 ve sıralı
                order = np.argsort(lons, kind="stable")
                lons, v2 = lons[order], v2[:, order]
                d, t = int(eccodes.codes_get(gid, "dataDate")), int(eccodes.codes_get(gid, "dataTime"))
                run = dt.datetime(d // 10000, d // 100 % 100, d % 100, t // 100, t % 100, tzinfo=dt.timezone.utc)
                step = int(eccodes.codes_get(gid, "endStep"))
                yield dict(short=short, step=step, values=v2, lats=lats, lons=lons, run=run)
            finally:
                eccodes.codes_release(gid)
    if skipped:
        log(f"  kullanılmayan alanlar ({Path(path).name}): {', '.join(sorted(skipped))}")


# ---------------------------------------------------------------------------
# Izgaraya oturtma
# ---------------------------------------------------------------------------
def target_axes(g):
    lat = np.round(np.arange(-90.0, 90.0 + g / 2, g), 6)      # güney -> kuzey
    lon = np.round(np.arange(-180.0, 180.0 + g / 2, g), 6)    # batı -> doğu (180 dahil, uygulama sarma için ister)
    return lat, lon


def _weights(src, dst, periodic):
    n = len(src)
    if periodic:
        ext = np.concatenate([src, [src[0] + 360.0]])
        d = ((dst - src[0]) % 360.0) + src[0]
        i0 = np.clip(np.searchsorted(ext, d, side="right") - 1, 0, n - 1)
        i1 = (i0 + 1) % n
        w = (d - ext[i0]) / (ext[i0 + 1] - ext[i0])
    else:
        d = np.clip(dst, src[0], src[-1])
        i0 = np.clip(np.searchsorted(src, d, side="right") - 1, 0, n - 2)
        i1 = i0 + 1
        w = (d - src[i0]) / (src[i1] - src[i0])
    w = np.where(np.abs(w) < 1e-6, 0.0, np.where(np.abs(w - 1) < 1e-6, 1.0, w))
    return i0, i1, w


def _lerp(a0, a1, w):
    out = a0 * (1 - w) + a1 * w
    out = np.where(w == 0, a0, out)      # düğüm noktasında komşu NaN'ı bulaştırma
    return np.where(w == 1, a1, out)


def regrid(values, lats, lons, lat_t, lon_t):
    ix0, ix1, wx = _weights(lons, lon_t, periodic=True)
    iy0, iy1, wy = _weights(lats, lat_t, periodic=False)
    a = _lerp(values[:, ix0], values[:, ix1], wx[None, :].astype(np.float32))
    b = _lerp(a[iy0, :], a[iy1, :], wy[:, None].astype(np.float32))
    return b.astype(np.float32)


# ---------------------------------------------------------------------------
# Türetilmiş alanlar
# ---------------------------------------------------------------------------
def snow_warm_factor(t_prev, t_cur):
    """Sıcaklıkla kar azaltma YOK (v11p): kar, modelin kendi kar yağışı (sf / csnow / snow_gsp+snow_con) olarak, 1 mm su = 1 cm kar (10:1) ile toplanır.
    Eski sürümdeki 2,5 C üstü sıfırlama kuralı kaldırıldı; işlev yalnızca eski çağrılarla uyum için 1 döndürür."""
    return 1.0


def accum_step(cum, rate, prev_s, s, t_prev=None, t_cur=None):
    """Birikimli alanı (cm) bir adım ilerletir: cum += hız (cm/sa) x aralık (sa). NaN = 0 sayılır. Sıcaklık parametreleri kullanılmaz."""
    inc = (np.nan_to_num(np.asarray(rate, dtype=np.float32), nan=0.0) * float(s - prev_s)).astype(np.float32)
    return inc if cum is None else (cum + inc).astype(np.float32)


def rate_from_accum(accum, to_mm):
    """Birikimli alandan (adım 0'dan beri) 'önceki ara adımın ortalaması' hızını (birim/saat) üretir."""
    if not accum:
        return {}
    steps = sorted(accum)
    series = dict(accum)
    if steps[0] != 0:                                    # birikim 0. saatte sıfırdır
        series[0] = np.zeros_like(accum[steps[0]])
        steps = [0] + steps
    out = {}
    for prev, cur in zip(steps, steps[1:]):
        out[cur] = np.clip((series[cur] - series[prev]) * to_mm / (cur - prev), 0, None)
    if len(steps) > 1:
        out[0] = out[steps[1]]                           # T+0'da birikim yok: ilk aralığı kullan
    return out


_FAR_K = np.array([1, 4, 6, 4, 1], np.float32) / 16.0


def smooth_far(a):
    """Uzak adımlar (>nearUntil) seyrek ızgaraya (k kat) indirilmeden önce alçak geçiren süzgeçten geçer.
    Eskiden her k. nokta doğrudan alınıyordu (örtüşme gürültüsü: model alanının ızgara ölçeğindeki gürültüsü haritada benekli görünüyordu).
    5 noktalı binom süzgeç, boylamda dairesel (-180 ve 180 aynı sütun), enlemde kenar tekrarlı; NaN'lar (kara üstü dalga vb.) korunur ve komşuları bulaştırmaz."""
    a = np.asarray(a, np.float32)
    ok = np.isfinite(a)
    v0 = np.where(ok, a, 0.0).astype(np.float32)
    w0 = ok.astype(np.float32)

    def conv(x):
        ring = x[:, :-1]
        n = ring.shape[1]
        p = np.concatenate([ring[:, -2:], ring, ring[:, :2]], axis=1)
        y = sum(_FAR_K[i] * p[:, i:i + n] for i in range(5))
        y = np.concatenate([y, y[:, :1]], axis=1)
        q = np.concatenate([y[:1], y[:1], y, y[-1:], y[-1:]], axis=0)
        return sum(_FAR_K[i] * q[i:i + y.shape[0]] for i in range(5))

    num, den = conv(v0), conv(w0)
    return np.where(ok, num / np.maximum(den, 1e-6), np.nan).astype(np.float32)


def build_step_fields(acc, step, rain, snow):
    def g(short):
        return acc.get(short, {}).get(step)
    f = {}
    if g("2t") is not None:
        f["t2m"] = g("2t") - 273.15
    for short, key in (("10u", "u10"), ("10v", "v10"), ("10fg", "gust"), ("mucape", "cape"),
                       ("swh", "swh"), ("mwp", "mwp"), ("mwd", "mwd")):   # v16: dalga yönü dalga çizgilerini yönlendirir
        if g(short) is not None:
            f[key] = g(short)
    if step in rain:
        f["rain"] = rain[step]
    if step in snow:
        f["snow"] = snow[step]
    return {k: v for k, v in f.items() if np.isfinite(v).any()}      # tamamen boş alanı yazma


def layers_for(keys):
    k, L = set(keys), []
    if "t2m" in k: L.append("temp")
    if {"u10", "v10"} <= k: L.append("wind")
    if "gust" in k: L.append("gust")
    if "rain" in k: L.append("rain")
    if "snow" in k: L.append("snow")
    if ("cape" in k or "ts" in k) and "rain" in k: L += ["storm", "lightning"]
    if "swh" in k: L.append("wave")
    return L


def encode(arr, key):
    scale, _unit, lo, hi = FIELDS[key]
    a = np.clip(arr.astype(np.float64), lo, hi)
    q = np.where(np.isfinite(a), np.rint(a * scale), Q_NAN).astype("<i2")
    return base64.b64encode(q.tobytes()).decode("ascii")


# ---------------------------------------------------------------------------
# Üretim
# ---------------------------------------------------------------------------
SNOW025_SCALE = 10          # 0,1 cm
SNOW025_MAXCM = 3200.0


HIQ_FIELDS = ("t2m", "rain", "snow", "cape", "snowacc")      # v19: uzak adımlarda da yakın adımlarla aynı çözünürlükte (0,5°) tutulan alanlar
R025_MAX_MB = 45.0                                             # v35: 0,25° yağış hızı (r025/) toplam bütçesi
T025_MAX_MB = 60.0                                             # v21: 0,25° sıcaklık dilimleri (t025/) toplam bütçesi
HIQ_MAX_MB = 26.0                                              # Pages sınırı için üst bütçe; aşılırsa son alanlar sırayla bırakılır


def hiq_pack(arr, key):
    """float (satır, sütun) -> int16 kod (encode ile aynı ölçek) -> uint16 satır farkı -> [yüksek bayt düzlemi][düşük bayt düzlemi]."""
    scale, _unit, lo, hi = FIELDS[key]
    a = np.clip(np.asarray(arr, np.float64), lo, hi)
    q = np.where(np.isfinite(a), np.rint(a * scale), Q_NAN).astype(np.int32)
    d = q.copy()
    d[:, 1:] = q[:, 1:] - q[:, :-1]
    d = (d & 0xFFFF).astype(np.uint16)
    return (d >> 8).astype(np.uint8).tobytes() + (d & 255).astype(np.uint8).tobytes()


def hiq_unpack(buf, rows, cols):
    """hiq_pack'in tersi (test için): -> int16 kod dizisi."""
    n = rows * cols
    hi = np.frombuffer(buf, np.uint8, n).astype(np.int32).reshape(rows, cols)
    lo = np.frombuffer(buf, np.uint8, n, n).astype(np.int32).reshape(rows, cols)
    return (((np.cumsum((hi << 8) | lo, axis=1) & 0xFFFF) ^ 0x8000) - 0x8000).astype(np.int16)


def write_hiq(out, hiq_grids, base, run):
    """hiq_grids: {adım: {alan: 0,5° dizi}} -> hiq/sNNN.bin.gz (adım başına tek dosya, alanlar sırayla). Manifest girdisi veya None."""
    if not hiq_grids:
        return None
    steps = sorted(hiq_grids)
    keys = [k for k in HIQ_FIELDS if all(k in hiq_grids[s] for s in steps)]
    if "t2m" not in keys:
        return None
    sample = hiq_grids[steps[0]]["t2m"]
    rows, cols = sample.shape
    d = Path(out) / "hiq"
    while keys:
        d.mkdir(parents=True, exist_ok=True)
        total, files = 0, {}
        for s in steps:
            blob = b"".join(hiq_pack(hiq_grids[s][k], k) for k in keys)
            rel = f"hiq/s{s:03d}.bin.gz"
            data = gzip.compress(blob, 9, mtime=0)
            (Path(out) / rel).write_bytes(data)
            total += len(data)
            files[str(s)] = rel
        log(f"hiq (0,5° uzak adım): {len(steps)} adım, alanlar {','.join(keys)}, {total / 1e6:.1f} MB")
        if total / 1e6 <= HIQ_MAX_MB or len(keys) <= 1:
            return {"version": 1, "grid": base, "rows": rows, "cols": cols, "minLat": -90.0, "minLon": -180.0,
                    "encoding": "i16-rowdelta-planes-gzip", "run": iso(run), "fields": keys,
                    "scale": {k: FIELDS[k][0] for k in keys}, "steps": files}
        log(f"hiq bütçeyi aştı ({total / 1e6:.1f} > {HIQ_MAX_MB} MB): '{keys[-1]}' bırakıldı")
        keys = keys[:-1]
    return None


def write_t025_step(out, step, t_c, lat25, lon25):
    """v21: 2 m sıcaklık 0,25° (°C) -> t025/sNNN.bin.gz (hiq ile aynı kodlama: int16 x0.1, satır farkı, bayt düzlemleri, gzip). Dosya yolunu ya da None döner."""
    try:
        a = np.asarray(t_c, np.float32)
        if a.shape != (len(lat25), len(lon25)) or not np.isfinite(a).any():
            return None
        d = Path(out) / "t025"
        d.mkdir(parents=True, exist_ok=True)
        rel = f"t025/s{step:03d}.bin.gz"
        (Path(out) / rel).write_bytes(gzip.compress(hiq_pack(a, "t2m"), 9, mtime=0))
        return rel
    except Exception as exc:                                            # noqa: BLE001
        log(f"  uyarı: t025 s{step:03d} yazılamadı ({exc!r})")
        return None


def write_r025_step(out, step, rate_mm, lat25, lon25):
    """v35: yağış hızı 0,25° (mm/sa) -> r025/sNNN.bin.gz (hiq/t025 ile aynı kodlama: int16 x0.01, satır farkı, bayt düzlemleri, gzip). Yol ya da None."""
    try:
        a = np.asarray(rate_mm, np.float32)
        if a.shape != (len(lat25), len(lon25)) or not np.isfinite(a).any():
            return None
        d = Path(out) / "r025"
        d.mkdir(parents=True, exist_ok=True)
        rel = f"r025/s{step:03d}.bin.gz"
        (Path(out) / rel).write_bytes(gzip.compress(hiq_pack(a, "rain"), 9, mtime=0))
        return rel
    except Exception as exc:                                            # noqa: BLE001
        log(f"  uyarı: r025 s{step:03d} yazılamadı ({exc!r})")
        return None


def write_snow025(out, sf_cm, grid=0.25):
    """ECMWF 0,25° 'başlangıçtan beri toplam kar' (cm, 10:1) dilimleri: snow025/sNNN.bin.gz.
    Her dosya: uint16 (0,1 cm) değerlerin önce yüksek baytları, sonra düşük baytları (bayt düzlemleri) -> gzip çok iyi sıkıştırır.
    Uygulama seçilen günün başlangıç ve bitiş dilimini çıkarıp o günün toplam yeni karını 0,25° çözünürlükle bulur."""
    import gzip
    if not sf_cm:
        return None
    lat_t, lon_t = target_axes(grid)
    rows, cols = len(lat_t), len(lon_t)
    series = dict(sf_cm)
    if 0 not in series:
        series[0] = np.zeros((rows, cols), np.float32)
    d = Path(out) / "snow025"
    d.mkdir(parents=True, exist_ok=True)
    files = {}
    for st in sorted(series):
        q = np.rint(np.clip(np.nan_to_num(series[st], nan=0.0), 0.0, SNOW025_MAXCM) * SNOW025_SCALE).astype("<u2")
        raw = (q >> 8).astype(np.uint8).tobytes() + (q & 255).astype(np.uint8).tobytes()
        name = f"snow025/s{st:03d}.bin.gz"
        (Path(out) / name).write_bytes(gzip.compress(raw, 9, mtime=0))
        files[str(st)] = name
    return {"grid": grid, "rows": rows, "cols": cols, "minLat": -90, "minLon": -180, "scale": SNOW025_SCALE, "unit": "cm",
            "encoding": "uint16-planes-gzip", "steps": files}


def write_json(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, separators=(",", ":"), ensure_ascii=False)


def iso(t):
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def process(messages, out, base, near_until, far, source_label, now):
    """messages: read_messages çıktısı (birden çok dosyadan olabilir). Çıktıyı 'out' altına yazar."""
    if far < base or abs(far / base - round(far / base)) > 1e-9:
        raise SystemExit("--far-grid, --grid'in tam katı olmalı (örn. 0.5 ve 1.0)")
    lat_t, lon_t = target_axes(base)
    acc, run, sf025 = {}, None, {}
    tp025 = {}                                                          # v35: 0,25° yağış birikimi
    t025_files = {}                                                     # v21: 0,25° sıcaklık dilimleri
    lat25, lon25 = target_axes(0.25)
    lat2, lon2 = target_axes(2.0)                                       # v19: bulut örtüsü 2° düğümlerde (nokta serisi düğümleriyle aynı)
    cloud2 = {}
    gust_files = {}
    far_uv, far_files = {}, {}                                          # v14: uzak adımlarda 10u/10v'den 0.25° hız dosyası (hrf/)
    far_dir = Path(out) / "hrf"
    for m in messages:
        run = run or m["run"]
        if m["short"] in ("10u", "10v") and m["step"] > near_until:
            x = regrid(m["values"], m["lats"], m["lons"], lat25, lon25)[:, :FAR_COLS]
            slot = far_uv.setdefault(m["step"], {})
            slot[m["short"]] = x
            if len(slot) == 2:
                rel = f"hrf/s{m['step']:03d}.bin.gz"
                far_dir.mkdir(parents=True, exist_ok=True)
                (Path(out) / rel).write_bytes(hr_encode(hr_codes(slot["10u"], slot["10v"])))
                far_files[str(m["step"])] = rel
                del far_uv[m["step"]]
        if m["short"] == "10fg" and m["step"] > near_until:                # v16: uzak adımlarda GERÇEK 0.25° hamle (oran/tahmin yok)
            g = regrid(m["values"], m["lats"], m["lons"], lat25, lon25)[:, :FAR_COLS]
            rel = f"hrg/s{m['step']:03d}.bin.gz"
            (Path(out) / "hrg").mkdir(parents=True, exist_ok=True)
            (Path(out) / rel).write_bytes(hr_encode(hr_codes_speed(g * 3.6, GUST_SCALE)))
            gust_files[str(m["step"])] = rel
        if m["short"] == "tcc":                                            # v19: toplam bulut örtüsü (%) -> yalnızca 2° düğümler; harita adım dosyalarına yazılmaz
            try:
                v = np.asarray(m["values"], np.float32)
                if np.isfinite(v).any() and float(np.nanmax(v)) <= 1.5:   # ECMWF tcc 0-1 aralığında gelir
                    v = v * 100.0
                cloud2[m["step"]] = np.clip(np.nan_to_num(regrid(v, m["lats"], m["lons"], lat2, lon2), nan=0.0), 0.0, 100.0)
            except Exception as exc:
                log(f"  uyarı: tcc işlenemedi ({exc!r})")
            continue
        if m["short"] == "mwd":                                            # v16: dalga yönü daire üzerinde; bileşenlerden örnekle (359°/1° ortalaması 180° olmasın)
            rad = np.deg2rad(m["values"].astype(np.float32))
            cc = regrid(np.cos(rad), m["lats"], m["lons"], lat_t, lon_t)
            ss = regrid(np.sin(rad), m["lats"], m["lons"], lat_t, lon_t)
            acc.setdefault("mwd", {})[m["step"]] = (np.rad2deg(np.arctan2(ss, cc)) % 360.0).astype(np.float32)
            continue
        acc.setdefault(m["short"], {})[m["step"]] = regrid(m["values"], m["lats"], m["lons"], lat_t, lon_t)
        if m["short"] == "2t":                                        # v21: sıcaklık katmanı için 0,25° ince veri (modelin kendi çözünürlüğü)
            rel25 = write_t025_step(out, m["step"], regrid(m["values"], m["lats"], m["lons"], lat25, lon25) - 273.15, lat25, lon25)
            if rel25:
                t025_files[str(m["step"])] = rel25
        if m["short"] == "tp":                                        # v35: yağış 0,25° birikim (mm); hız aşağıda fark alınarak üretilir
            try:
                tp025[m["step"]] = (np.nan_to_num(regrid(m["values"], m["lats"], m["lons"], lat25, lon25), nan=0.0) * 1000.0).astype(np.float32)
            except Exception as exc:                                    # noqa: BLE001
                log(f"  uyarı: tp025 s{m['step']:03d} atlandı ({exc!r})")
        if m["short"] == "sf":                                        # v11p: kar 0,25° çözünürlükte ayrıca tutulur (m su eşdeğeri -> cm kar, 10:1)
            sf025[m["step"]] = (np.nan_to_num(regrid(m["values"], m["lats"], m["lons"], lat25, lon25), nan=0.0) * 1000.0).astype(np.float32)
    if run is None or "2t" not in acc:
        raise SystemExit("GRIB içinde 2t (2 m sıcaklık) bulunamadı; dosya/indirme boş olabilir.")
    for need in ("10u", "10v"):
        if need not in acc:
            raise SystemExit(f"GRIB içinde {need} yok.")
    gust0 = acc.get("10fg")
    if gust0 and 0 in gust0 and not (np.isfinite(gust0[0]).any() and np.nanmax(gust0[0]) > 0):
        later = [t for t in gust0 if t > 0]
        if later:
            gust0[0] = gust0[min(later)]                 # T+0'da "önceki adımdan beri maks. hamle" tanımsız: ilk aralığı kullan
        else:
            del gust0[0]
    log(f"Alanlar: { {k: len(v) for k, v in acc.items()} }")

    if cloud2:                                                          # v19: build_series.py bu dosyayı okuyup serilere 'cloud' alanı ekler (yoksa seri bulutsuz kalır)
        try:
            csteps = sorted(cloud2)
            write_json(Path(out) / "series_cloud.json", {
                "version": 1, "run": iso(run), "node": 2, "rows": int(lat2.size), "cols": int(lon2.size), "steps": csteps,
                "b64": [base64.b64encode(np.rint(cloud2[t]).astype(np.uint8).tobytes()).decode("ascii") for t in csteps]})
            log(f"bulut örtüsü: {len(csteps)} adım -> series_cloud.json")
        except Exception as exc:
            log(f"uyarı: series_cloud.json yazılamadı ({exc!r})")
    rain = rate_from_accum(acc.get("tp"), 1000.0)    # m -> mm
    snow = rate_from_accum(acc.get("sf"), 1000.0)    # m su eşdeğeri -> mm = cm kar (10:1)
    r025_files = {}
    try:                                                                # v35: 0,25° yağış hızı dosyaları (hata olursa yalnızca atlanır)
        if tp025:
            for _s, _r in rate_from_accum(tp025, 1.0).items():
                _rel = write_r025_step(out, _s, _r, lat25, lon25)
                if _rel:
                    r025_files[str(_s)] = _rel
    except Exception as exc:                                            # noqa: BLE001
        log(f"uyarı: r025 üretilemedi ({exc!r})")
        r025_files = {}
    tp025.clear()
    steps = sorted(acc["2t"])
    kfar = int(round(far / base))
    entries, total_bytes = [], 0
    hiq_grids = {}                                                     # v19: uzak adımlar için 0,5° alanlar (seyreltilmeden)
    snow_cum, snow_prev, t_prev = None, 0, None              # başlangıçtan beri toplam kar (cm) ve önceki adımın 2 m sıcaklığı
    for s in steps:
        k = 1 if s <= near_until else kfar
        grid = base * k
        base_f = build_step_fields(acc, s, rain, snow)
        if "snow" in base_f:
            if s == 0:
                snow_cum, snow_prev = np.zeros(base_f["snow"].shape, np.float32), 0
            else:
                snow_cum = accum_step(snow_cum, base_f["snow"], snow_prev, s, t_prev, base_f.get("t2m")); snow_prev = s
        t_prev = base_f.get("t2m", t_prev)
        if snow_cum is not None:
            base_f["snowacc"] = snow_cum
        if k > 1 and abs(base - 0.5) < 1e-9:
            hiq_grids[s] = {key: base_f[key] for key in HIQ_FIELDS if key in base_f}
        fields = {key: (smooth_far(arr) if (k > 1 and key != "mwd") else arr)[::k, ::k] for key, arr in base_f.items()}   # v14: uzak adımlarda önce süz, sonra seyrelt
        rows, cols = len(lat_t[::k]), len(lon_t[::k])
        layers = layers_for(fields)
        payload = {
            "version": 3,
            "source": f"ECMWF IFS open data 0.25° ({grid:g}° örneklenmiş)",
            "attribution": ATTRIBUTION,
            "origin": source_label,
            "run": iso(run),
            "validTime": iso(run + dt.timedelta(hours=s)),
            "stepHours": s,
            "global": True,
            "minLat": -90, "minLon": -180, "latStep": grid, "lonStep": grid,
            "rows": rows, "cols": cols,
            "encoding": "int16-le-base64",
            "scale": {key: FIELDS[key][0] for key in fields},
            "units": {key: FIELDS[key][1] for key in fields},
            # 'supports' v7 uygulamasının bildiği katmanlar; 'layers' bu dosyadaki tüm katmanlar
            "supports": [x for x in layers if x in ("temp", "wind")],
            "layers": layers,
            "fields": {key: encode(arr, key) for key, arr in fields.items()},
        }
        rel = f"steps/s{s:03d}.json"
        write_json(out / rel, payload)
        size = (out / rel).stat().st_size
        total_bytes += size
        entries.append({"step": s, "valid": payload["validTime"], "file": rel, "grid": grid, "bytes": size,
                        "layers": layers})

    # "şu an"a en yakın (geçmişteki son) adım -> uygulamanın zaten okuduğu dosya
    past = [e for e in entries if dt.datetime.strptime(e["valid"], "%Y-%m-%dT%H:%M:%SZ").replace(
        tzinfo=dt.timezone.utc) <= now]
    cur = past[-1] if past else entries[0]
    (out / "world_grib_grid.json").write_bytes((out / cur["file"]).read_bytes())
    snow025 = write_snow025(out, sf025)
    manifest = {
        "version": 3, "model": "ecmwf-ifs-0p25", "run": iso(run), "generated": iso(now),
        "origin": source_label, "attribution": ATTRIBUTION, "current": cur["step"],
        "grids": {"near": base, "far": far, "nearUntilHours": near_until},
        "fields": {key: {"scale": FIELDS[key][0], "unit": FIELDS[key][1]} for key in FIELDS},
        "steps": entries,
    }
    if snow025:
        manifest["snow025"] = snow025
    if r025_files:
        try:
            tot = sum((Path(out) / r).stat().st_size for r in r025_files.values()) / 1e6
            log(f"r025 (0,25° yağış): {len(r025_files)} adım, {tot:.1f} MB")
            if tot <= R025_MAX_MB:
                manifest["r025"] = {"version": 1, "grid": 0.25, "rows": int(len(lat25)), "cols": int(len(lon25)), "minLat": -90.0, "minLon": -180.0,
                                    "encoding": "i16-rowdelta-planes-gzip", "run": iso(run), "scale": FIELDS["rain"][0], "steps": r025_files}
            else:
                log(f"r025 bütçeyi aştı ({tot:.1f} > {R025_MAX_MB:.0f} MB); yayınlanmıyor")
                shutil.rmtree(Path(out) / "r025", ignore_errors=True)
        except Exception as exc:                                        # noqa: BLE001
            log(f"uyarı: r025 manifest atlandı ({exc!r})")
    if t025_files:
        tot = sum((Path(out) / r).stat().st_size for r in t025_files.values()) / 1e6
        log(f"t025 (0,25° sıcaklık): {len(t025_files)} adım, {tot:.1f} MB")
        if tot <= T025_MAX_MB:
            manifest["t025"] = {"version": 1, "grid": 0.25, "rows": int(len(lat25)), "cols": int(len(lon25)), "minLat": -90.0, "minLon": -180.0,
                                "encoding": "i16-rowdelta-planes-gzip", "run": iso(run), "scale": FIELDS["t2m"][0], "steps": t025_files}
        else:
            log(f"t025 bütçeyi aştı ({tot:.1f} > {T025_MAX_MB:.0f} MB); yayınlanmıyor")
            shutil.rmtree(Path(out) / "t025", ignore_errors=True)
    hiq = write_hiq(out, hiq_grids, base, run)
    if hiq:
        manifest["hiq"] = hiq
    if far_files:
        manifest["hrFar"] = {"version": 1, "field": "wind", "grid": FAR_GRID, "rows": FAR_ROWS, "cols": FAR_COLS,
                             "minLat": -90.0, "minLon": -180.0, "scale": HR_SCALE, "unit": "km/h",
                             "encoding": "u8-med-gzip", "run": iso(run), "steps": far_files}
        if gust_files:
            manifest["hrFar"]["gust"] = {"scale": GUST_SCALE, "unit": "km/h", "steps": gust_files}
            log(f"0.25° gerçek hamle: {len(gust_files)} adım")
        log(f"0.25° uzak rüzgar: {len(far_files)} adım, toplam {sum((Path(out) / r).stat().st_size for r in far_files.values()) / 1e6:.0f} MB")
    write_json(out / "manifest.json", manifest)
    mb = total_bytes / 1e6
    log(f"Yazıldı: {len(entries)} adım, toplam {mb:.0f} MB (sıkıştırmasız), güncel adım T+{cur['step']}")
    return manifest, mb


# ---------------------------------------------------------------------------
# İndirme
# ---------------------------------------------------------------------------
def http_ok(url, method="HEAD", timeout=25):
    req = urllib.request.Request(url, method=method, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return 200 <= r.status < 300
    except Exception:
        return False


def index_url(root, run, step, stream="oper"):
    d, h = run.strftime("%Y%m%d"), run.strftime("%H")
    return f"{root}/{d}/{h}z/ifs/0p25/{stream}/{d}{h}0000-{step}h-{stream}-fc.index"


def candidate_runs(now, n=4):
    last = now.replace(minute=0, second=0, microsecond=0)
    last -= dt.timedelta(hours=last.hour % 12)           # son 00 veya 12 UTC
    return [last - dt.timedelta(hours=12 * i) for i in range(n)]


def pick_run(now, sources, last_step):
    """En yeni, son adımı (= tam çalıştırma) yayında olan run ve onu sunan kaynakların listesi."""
    for run in candidate_runs(now):
        ok = [src for src in sources if http_ok(index_url(SOURCES[src], run, last_step))]
        if ok:
            return run, ok
    return None, []


def http_get(url, headers=None, tries=5, timeout=90):
    """Sınırlı sayıda yeniden denemeli GET (sonsuz bekleme yok). 403/404 = veri yok, tekrar deneme."""
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404):
                raise
            last = e
        except Exception as e:                      # zaman aşımı, bağlantı kopması ...
            last = e
        time.sleep(min(30, 2 ** i))
    raise last


def fetch_step(root, run, stream, step, params, dest):
    """Tek adım dosyasından yalnızca istenen alanları indirir (.index + HTTP Range), dest'e yazar."""
    d, h = run.strftime("%Y%m%d"), run.strftime("%H")
    base = f"{root}/{d}/{h}z/ifs/0p25/{stream}/{d}{h}0000-{step}h-{stream}-fc"
    parts = []
    for line in http_get(base + ".index").decode("utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            m = json.loads(line)
        except ValueError:
            continue
        if m.get("param") in params and m.get("levtype", "sfc") == "sfc":
            parts.append((int(m["_offset"]), int(m["_length"])))
    if not parts:
        raise FileNotFoundError(f"{stream} T+{step}: istenen alanlar indekste yok")
    with open(dest, "wb") as fh:
        for off, ln in sorted(set(parts)):
            data = http_get(base + ".grib2", {"Range": f"bytes={off}-{off + ln - 1}"})
            if len(data) != ln:
                raise IOError(f"{stream} T+{step}: {ln} bayt beklenirken {len(data)} geldi")
            fh.write(data)
    return dest


def download_run(run, source, workdir, steps, workers=8):
    """Bir kaynaktan bütün adımları paralel indirir. oper zorunlu, wave isteğe bağlı."""
    root, t0 = SOURCES[source], time.time()
    jobs = [("oper", s, SFC_PARAMS) for s in steps] + [("wave", s, WAVE_PARAMS) for s in steps]
    log(f"İndiriliyor [{source}]: {len(steps)} adım x (oper + wave), {workers} paralel bağlantı ...")

    def work(job):
        stream, s, params = job
        dest = Path(workdir) / f"{stream}_{s:03d}.grib2"
        try:
            return fetch_step(root, run, stream, s, params, dest)
        except Exception as e:
            if stream == "wave":
                return None
            raise RuntimeError(f"{stream} T+{s}: {e}") from e

    files, no_wave = [], 0
    with cf.ThreadPoolExecutor(max_workers=workers) as ex:
        futs = [ex.submit(work, j) for j in jobs]
        try:
            for i, fut in enumerate(cf.as_completed(futs), 1):
                p = fut.result()
                if p is None:
                    no_wave += 1
                else:
                    files.append(p)
                if i % 25 == 0 or i == len(futs):
                    log(f"  {i}/{len(futs)} tamam ({time.time() - t0:.0f} sn)")
        except BaseException:
            for f in futs:
                f.cancel()
            raise
    if no_wave:
        log(f"  dalga: {no_wave}/{len(steps)} adım alınamadı (o adımlarda dalga katmanı olmayacak)")
    return sorted(files)



# ---------------------------------------------------------------------------
# v11t: 9 km rüzgar hızı (hr/sNNN.bin.gz)
# ---------------------------------------------------------------------------
def hr_base(root, run, step):
    d, h = run.strftime("%Y%m%d"), run.strftime("%H")
    return f"{root}/{d}/{h}z/ifs/0p1/oper/{d}{h}0000-{step}h-oper-fc-sfc"


def hr_available(sources, run, step, tries=3):
    """0.1° dosyası (ECMWF bunu 0.25°'ten ~2 saat sonra yayınlar) hangi kaynaklarda hazır?"""
    ok = []
    for src in sources:
        for i in range(tries):
            if http_ok(hr_base(SOURCES[src], run, step) + ".index"):
                ok.append(src)
                break
            time.sleep(2 ** i)
    return ok


def fetch_hr_step(root, run, step, dest):
    """-sfc dosyasından yalnızca 10u ve 10v (.index + HTTP Range) indirir."""
    base = hr_base(root, run, step)
    want, parts = ("10u", "10v"), {}
    for line in http_get(base + ".index", tries=7).decode("utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            m = json.loads(line)
        except ValueError:
            continue
        if m.get("param") in want and m.get("levtype", "sfc") == "sfc":
            parts[m["param"]] = (int(m["_offset"]), int(m["_length"]))
    if len(parts) != 2:
        raise FileNotFoundError(f"0.1° T+{step}: 10u/10v indekste yok ({sorted(parts)})")
    with open(dest, "wb") as fh:
        for _, (off, ln) in sorted(parts.items(), key=lambda kv: kv[1][0]):
            data = http_get(base + ".grib2", {"Range": f"bytes={off}-{off + ln - 1}"}, tries=7)
            if len(data) != ln:
                raise IOError(f"0.1° T+{step}: {ln} bayt beklenirken {len(data)} geldi")
            fh.write(data)
    return dest


def hr_codes(u, v):
    """u, v (m/s, lat artan, lon -180..179.9) -> uint8 hız kodu (km/sa / HR_SCALE), 255 = yok."""
    spd = np.hypot(u.astype(np.float32), v.astype(np.float32)) * 3.6
    code = np.clip(np.rint(spd / HR_SCALE), 0, HR_NAN - 1)
    code = np.where(np.isfinite(spd), code, HR_NAN)
    return code.astype(np.uint8)


def hr_codes_speed(spd_kmh, scale):
    """Hazır hız alanı (km/sa) -> uint8 kod (km/sa / scale), 255 = yok."""
    spd = spd_kmh.astype(np.float32)
    code = np.clip(np.rint(spd / scale), 0, HR_NAN - 1)
    code = np.where(np.isfinite(spd), code, HR_NAN)
    return code.astype(np.uint8)


def hr_predict(a):
    """LOCO-I / MED kestirimi (sol, üst, sol-üst komşudan); uygulamadaki çözücü ile birebir aynı olmalı."""
    a = a.astype(np.int16)
    left = np.zeros_like(a)
    left[:, 1:] = a[:, :-1]
    up = np.zeros_like(a)
    up[1:, :] = a[:-1, :]
    ul = np.zeros_like(a)
    ul[1:, 1:] = a[:-1, :-1]
    mx, mn = np.maximum(left, up), np.minimum(left, up)
    return np.where(ul >= mx, mn, np.where(ul <= mn, mx, left + up - ul))


def hr_encode(code):
    res = ((code.astype(np.int16) - hr_predict(code)) & 255).astype(np.uint8)
    return gzip.compress(res.tobytes(), 6, mtime=0)


def hr_codes_from_grib(path, eccodes=None):
    u = v = None
    for m in read_messages(path, eccodes):
        if m["short"] == "10u":
            u = m
        elif m["short"] == "10v":
            v = m
    if u is None or v is None:
        raise RuntimeError("0.1° dosyada 10u/10v okunamadı")
    arrs = []
    for m in (u, v):
        x = m["values"]
        if x.shape != (HR_ROWS, HR_COLS):                    # beklenmeyen ızgara: 0.1° eksenine oturt
            lat_t, lon_t = target_axes(HR_GRID)
            x = regrid(x, m["lats"], m["lons"], lat_t, lon_t)[:, :HR_COLS]
        arrs.append(x)
    return hr_codes(arrs[0], arrs[1])


def build_hr(run, sources, out, steps, max_mb=100.0, workers=4, eccodes=None):
    """Dönüş: (manifest['hr'] sözlüğü | None, durum)  durum: ok | unavailable | failed"""
    avail = hr_available(sources, run, steps[-1])
    if not avail:
        log("0.1° (9 km) veri bu çalıştırma için henüz yayında değil; rüzgar 0.5° kalacak.")
        return None, "unavailable"
    log(f"9 km rüzgar: {len(steps)} adım, kaynaklar: {', '.join(avail)}, {workers} paralel bağlantı, bütçe {max_mb:.0f} MB")
    t0 = time.time()
    tmpdir = tempfile.TemporaryDirectory(prefix="gakhr_")

    def work(s):
        last = None
        for src in avail:
            dest = Path(tmpdir.name) / f"hr_{s:03d}.grib2"
            try:
                fetch_hr_step(SOURCES[src], run, s, dest)
                return s, hr_encode(hr_codes_from_grib(dest, eccodes))
            except Exception as e:
                last = e
            finally:
                dest.unlink(missing_ok=True)
        raise RuntimeError(f"T+{s}: {last}")

    got, failed = {}, []
    try:
        with cf.ThreadPoolExecutor(max_workers=workers) as ex:
            futs = [ex.submit(work, s) for s in steps]
            for i, fut in enumerate(cf.as_completed(futs), 1):
                try:
                    s, blob = fut.result()
                    got[s] = blob
                except Exception as e:
                    failed.append(str(e))
                if i % 10 == 0 or i == len(futs):
                    log(f"  9 km: {i}/{len(futs)} ({time.time() - t0:.0f} sn, {sum(map(len, got.values())) / 1e6:.0f} MB)")
    finally:
        tmpdir.cleanup()
    if failed:
        log(f"  9 km: {len(failed)} adım alınamadı: {failed[:2]}")
    if len(got) < max(1, len(steps) // 2):
        return None, "failed"
    entries, total = {}, 0
    for s in sorted(got):                                    # bütçe: yakın adımlar öncelikli
        if total + len(got[s]) > max_mb * 1e6:
            log(f"  9 km: bütçe doldu, T+{s} ve sonrası kaydedilmedi")
            break
        rel = f"hr/s{s:03d}.bin.gz"
        (out / rel).parent.mkdir(parents=True, exist_ok=True)
        (out / rel).write_bytes(got[s])
        entries[str(s)] = rel
        total += len(got[s])
    log(f"  9 km: {len(entries)} adım yazıldı, toplam {total / 1e6:.0f} MB, adım başına ort. {total / max(1, len(entries)) / 1e6:.2f} MB")
    return {"version": 1, "field": "wind", "grid": HR_GRID, "rows": HR_ROWS, "cols": HR_COLS,
            "minLat": -90.0, "minLon": -180.0, "scale": HR_SCALE, "unit": "km/h",
            "encoding": "u8-med-gzip", "run": iso(run), "bytes": total, "steps": entries}, "ok"


def deployed_manifest(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.load(r)
    except Exception:
        return None


def deployed_run(url):
    m = deployed_manifest(url)
    return m.get("run") if isinstance(m, dict) else None


APP_DIR = Path(__file__).resolve().parent.parent / "app"


def nest_flat_app_files(out):
    """app/ içine düz yüklenen 'klasor__alt__dosya.ext' adlı dosyaları iç içe klasörlere taşır.
    Örn. app/hava-olaylari__dolu__index.html -> site/hava-olaylari/dolu/index.html
    (GitHub web arayüzü klasör yapısı yüklemeyi desteklemediği için statik sayfalar düz adla tutulur.)"""
    n = 0
    for p in sorted(out.glob("*__*")):
        if not p.is_file():
            continue
        dest = out.joinpath(*p.name.split("__"))
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(p), str(dest))
        n += 1
    if n:
        log(f"Statik sayfa/varlık dosyası iç içe klasörlere yerleştirildi: {n}")


def write_site_extras(out, manifest):
    """Pages için .nojekyll; app/ klasörü varsa harita uygulaması (app/index.html) siteye kopyalanır,
    yoksa basit bir karşılama sayfası yazılır."""
    (out / ".nojekyll").write_text("")
    if (APP_DIR / "index.html").is_file():
        shutil.copytree(APP_DIR, out, dirs_exist_ok=True)
        log("Uygulama (app/) siteye kopyalandı.")
        nest_flat_app_files(out)
        return
    page = (
        '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        "<title>GakMaps veri</title>"
        '<body style="font:16px system-ui;max-width:42rem;margin:3rem auto;padding:0 1rem;background:#0b1220;color:#dbe4f3">'
        "<h1>GakMaps veri sunucusu</h1><p>ECMWF IFS açık verisinden üretilen küresel ızgaralar.</p>"
        f"<ul><li>Çalıştırma: {manifest['run']}</li><li>Üretim: {manifest['generated']}</li>"
        f"<li>Adım sayısı: {len(manifest['steps'])}</li></ul>"
        '<p><a style="color:#7cc4ff" href="manifest.json">manifest.json</a></p>'
        f'<p style="opacity:.7;font-size:14px">{ATTRIBUTION}</p>'
    )
    (out / "index.html").write_text(page, encoding="utf-8")


def gh_output(**kv):
    p = os.environ.get("GITHUB_OUTPUT")
    if p:
        with open(p, "a", encoding="utf-8") as fh:
            for k, v in kv.items():
                fh.write(f"{k}={v}\n")


def parse(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="site", help="çıktı klasörü")
    ap.add_argument("--local", help="indirme yerine bu klasördeki *.grib2 dosyalarını işle")
    ap.add_argument("--sources", default="aws,ecmwf,google", help="indirme kaynakları, öncelik sırasıyla")
    ap.add_argument("--grid", type=float, default=0.5, help="yakın adımlar için ızgara aralığı (derece)")
    ap.add_argument("--far-grid", type=float, default=1.0, help="uzak adımlar (--near-until sonrası) için aralık")
    ap.add_argument("--near-until", type=int, default=144, help="bu saate kadar --grid kullan")
    ap.add_argument("--max-step", type=int, default=360, help="en uzak tahmin saati")
    ap.add_argument("--max-site-mb", type=float, default=700, help="çıktı bu boyutu aşarsa hata ver (Pages sınırı 1 GB)")
    ap.add_argument("--deployed-url", help="yayındaki manifest.json adresi; aynı run ise yeniden üretme")
    ap.add_argument("--force", action="store_true", help="aynı run olsa da yeniden üret")
    ap.add_argument("--now", help="deneme için ISO zaman (varsayılan: şimdi)")
    ap.add_argument("--no-hr", action="store_true", help="9 km (0.1°) rüzgar ürününü üretme")
    ap.add_argument("--hr-until", type=int, default=144, help="9 km rüzgar için en uzak adım (saat)")
    ap.add_argument("--hr-max-mb", type=float, default=100.0, help="9 km rüzgar dosyalarının toplam bütçesi (MB)")
    ap.add_argument("--hr-workers", type=int, default=4, help="0.1° indirmesinde paralel bağlantı (AWS yavaşlatma uyarısı verebilir)")
    return ap.parse_args(argv)


def main(argv=None):
    a = parse(argv)
    out = Path(a.out)
    now = (dt.datetime.fromisoformat(a.now.replace("Z", "+00:00")) if a.now else dt.datetime.now(dt.timezone.utc))
    steps = [s for s in STEPS_ALL if s <= a.max_step]
    hr_steps = [s for s in steps if s <= a.hr_until]
    hr_wanted = bool(hr_steps) and not a.no_hr and not a.local
    sources = []
    run = None
    tmp = None
    try:
        if a.local:
            files = sorted(Path(a.local).glob("*.grib*"))
            if not files:
                raise SystemExit(f"{a.local} içinde .grib/.grib2 dosyası yok")
            label = "yerel dosya"
        else:
            sources = [s.strip() for s in a.sources.split(",") if s.strip()]
            run, avail = pick_run(now, sources, steps[-1])
            if not run:
                log("Hiçbir kaynakta tam bir ECMWF çalıştırması bulunamadı (kaynaklar kapalı olabilir).")
                gh_output(changed="false")
                return 1
            log(f"Seçilen çalıştırma: {iso(run)} (kaynaklar: {', '.join(avail)})")
            if a.deployed_url and not a.force:
                dm = deployed_manifest(a.deployed_url)
                if isinstance(dm, dict) and dm.get("run") == iso(run):
                    redo = False
                    if hr_wanted and not dm.get("hr") and dm.get("hrFailed") != iso(run):
                        redo = bool(hr_available(sources, run, hr_steps[-1]))
                    if not redo:
                        log("Yayındaki veri zaten bu çalıştırma — yapılacak bir şey yok.")
                        gh_output(changed="false", run=iso(run))
                        return 0
                    log("Yayındaki veri bu çalıştırma ama 9 km rüzgar yok; 0.1° artık yayında — yeniden üretiliyor.")
            tmp = tempfile.TemporaryDirectory(prefix="gakgrib_")
            files, src = None, None
            for src in avail:
                try:
                    files = download_run(run, src, tmp.name, steps)
                    break
                except Exception as e:
                    log(f"[{src}] indirme başarısız: {e}")
            if not files:
                raise SystemExit("Hiçbir kaynaktan indirilemedi.")
            label = f"ECMWF open data ({src})"

        def stream():
            for f in files:
                log(f"Okunuyor: {Path(f).name}")
                yield from read_messages(f)

        manifest, mb = process(stream(), out, a.grid, a.near_until, a.far_grid, label, now)
        if hr_wanted and run is not None:
            try:
                hr, status = build_hr(run, sources, out, hr_steps, a.hr_max_mb, a.hr_workers)
            except Exception as e:                       # 9 km isteğe bağlı: hata olursa 0.5° ile yayınlanır
                log(f"9 km rüzgar üretilemedi: {e}")
                hr, status = None, "failed"
            if hr:
                manifest["hr"] = hr
            elif status == "failed":
                manifest["hrFailed"] = iso(run)
            write_json(out / "manifest.json", manifest)
        if mb > a.max_site_mb:
            raise SystemExit(f"Çıktı {mb:.0f} MB > {a.max_site_mb:.0f} MB. --grid 1.0 veya --max-step ile küçült.")
        write_site_extras(out, manifest)
        gh_output(changed="true", run=manifest["run"])
        return 0
    finally:
        if tmp:
            tmp.cleanup()


if __name__ == "__main__":
    sys.exit(main())
