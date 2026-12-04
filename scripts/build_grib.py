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
SFC_PARAMS = ["2t", "10u", "10v", "10fg", "10fg3", "10fg6", "tp", "sf", "mucape"]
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
    "swh":  (100, "m",      0.0,   30.0),   # anlamlı dalga yüksekliği
    "mwp":  (100, "s",      0.0,   40.0),   # ortalama dalga periyodu
    "mwd":  (10,  "°",      0.0,  360.0),   # ortalama dalga yönü
}
Q_NAN = -32768
MISSING = 1.0e20
UA = "gakmaps-data/1.0 (+https://gakmap.online)"
ATTRIBUTION = ("Contains modified ECMWF open data (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/). "
               "Kaynak: ECMWF IFS 0.25°.")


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


def build_step_fields(acc, step, rain, snow):
    def g(short):
        return acc.get(short, {}).get(step)
    f = {}
    if g("2t") is not None:
        f["t2m"] = g("2t") - 273.15
    for short, key in (("10u", "u10"), ("10v", "v10"), ("10fg", "gust"), ("mucape", "cape"),
                       ("swh", "swh"), ("mwp", "mwp")):                  # mwd (dalga yönü) uygulamada kullanılmıyor: yer toplam kara (snowacc) açıldı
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
    if "cape" in k and "rain" in k: L += ["storm", "lightning"]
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
    lat25, lon25 = target_axes(0.25)
    for m in messages:
        run = run or m["run"]
        acc.setdefault(m["short"], {})[m["step"]] = regrid(m["values"], m["lats"], m["lons"], lat_t, lon_t)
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

    rain = rate_from_accum(acc.get("tp"), 1000.0)    # m -> mm
    snow = rate_from_accum(acc.get("sf"), 1000.0)    # m su eşdeğeri -> mm = cm kar (10:1)
    steps = sorted(acc["2t"])
    kfar = int(round(far / base))
    entries, total_bytes = [], 0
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
        fields = {key: arr[::k, ::k] for key, arr in base_f.items()}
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


def deployed_run(url):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.load(r).get("run")
    except Exception:
        return None


APP_DIR = Path(__file__).resolve().parent.parent / "app"


def write_site_extras(out, manifest):
    """Pages için .nojekyll; app/ klasörü varsa harita uygulaması (app/index.html) siteye kopyalanır,
    yoksa basit bir karşılama sayfası yazılır."""
    (out / ".nojekyll").write_text("")
    if (APP_DIR / "index.html").is_file():
        shutil.copytree(APP_DIR, out, dirs_exist_ok=True)
        log("Uygulama (app/) siteye kopyalandı.")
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
    return ap.parse_args(argv)


def main(argv=None):
    a = parse(argv)
    out = Path(a.out)
    now = (dt.datetime.fromisoformat(a.now.replace("Z", "+00:00")) if a.now else dt.datetime.now(dt.timezone.utc))
    steps = [s for s in STEPS_ALL if s <= a.max_step]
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
            if a.deployed_url and not a.force and deployed_run(a.deployed_url) == iso(run):
                log("Yayındaki veri zaten bu çalıştırma — yapılacak bir şey yok.")
                gh_output(changed="false", run=iso(run))
                return 0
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
