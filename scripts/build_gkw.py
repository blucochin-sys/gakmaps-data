#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps veri hattı — GKW ve GKW-ME (GakMaps yerli bölgesel tahmin ürünü), v1.

Ham model kopyası değildir; aynı hattın ürettiği üç küresel modelden YENİ bir alan hesaplanır:
  1) Çok modelli birleşim: ECMWF IFS, DWD ICON ve NOAA GFS aynı geçerlilik saatinde ağırlıklı ortalanır
     (ağırlıklar: ECMWF 0.5, ICON 0.3, GFS 0.2; eksik model varsa kalanlar yeniden normalize edilir).
  2) 0,08° (~9 km) bölgesel ızgaraya çift doğrusal indirgeme.
  3) Sıcaklık için arazi düzeltmesi: gerçek yükseklik (AWS Terrain Tiles, Terrarium, z5) ile ~25 km'lik
     model arazisi arasındaki fark x standart düşüş oranı (-6,5 °C/km).
  4) Rüzgar için arazi düzeltmesi: model arazisine göre belirgin yüksekte kalan sırtlarda hız hafifçe artar,
     vadilerde azalır (±%25 ile sınırlı).

Çıktı: build_grib.py ile aynı v3 şeması (global=False, bölgesel ızgara):
  site/gkw/manifest.json, site/gkw/steps/sNNN.json      (Avrupa ve Avrupa kıyıları)
  site/gkwme/manifest.json, site/gkwme/steps/sNNN.json  (Orta Doğu, Kuzey Afrika, Türk dünyası)

Kullanım:  python scripts/build_gkw.py --site-root site [--max-site-mb 1500]
Her hata yakalanır; başarısızlık haritanın geri kalanını etkilemez.
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import io
import json
import math
import os
import sys
import time
import traceback
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_grib as bg  # noqa: E402
import gkw_ai  # noqa: E402

log, iso, write_json = bg.log, bg.iso, bg.write_json

GRID = 0.08                                   # ~9 km
REGIONS = {
    "gkw": dict(lat=(34.0, 72.0), lon=(-25.0, 45.0), id="gakmaps-gkw", label="GKW 9 km",
                area="Avrupa ve Avrupa kıyıları"),
    "gkwme": dict(lat=(10.0, 56.0), lon=(-18.0, 90.0), id="gakmaps-gkw-me", label="GKW-ME 9 km",
                  area="Orta Doğu, Kuzey Afrika ve Türk dünyası"),
}
WEIGHTS = {"ecmwf": 0.5, "icon": 0.3, "gfs": 0.2}
MODEL_DIRS = {"ecmwf": "", "icon": "icon", "gfs": "gfs"}
FIELDS = ("t2m", "u10", "v10", "gust", "rain", "snow")
MAX_HOURS = 72
LAPSE = -0.0065                               # °C / m
ATTRIB = ("GKW (GakMaps): ECMWF IFS açık verisi (CC BY 4.0), DWD ICON açık verisi (CC BY 4.0) ve NOAA GFS (kamu malı) "
          "birleştirilerek, AWS Terrain Tiles (Mapzen/Tilezen) yükseklik verisiyle 9 km'ye indirgenmiştir. Tahmindir.")


def parse_time(s):
    return dt.datetime.strptime(s, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)


# ---------------------------------------------------------------------------
# Model okuma
# ---------------------------------------------------------------------------
def load_manifest(site, model):
    p = Path(site) / MODEL_DIRS[model] / "manifest.json"
    if not p.exists():
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        log(f"  {model} manifest okunamadı: {e}")
        return None


def decode_field(b64, rows, cols, scale):
    q = np.frombuffer(base64.b64decode(b64), dtype="<i2").astype(np.float32)
    if q.size != rows * cols:
        raise ValueError("alan boyutu uyuşmuyor")
    a = np.where(q == bg.Q_NAN, np.nan, q / float(scale)).astype(np.float32)
    return a.reshape(rows, cols)


def load_step(site, model, entry):
    p = Path(site) / MODEL_DIRS[model] / entry["file"]
    j = json.loads(p.read_text(encoding="utf-8"))
    rows, cols = int(j["rows"]), int(j["cols"])
    out = {}
    for k in FIELDS:
        if k in j.get("fields", {}):
            out[k] = decode_field(j["fields"][k], rows, cols, j["scale"][k])
    return dict(fields=out, minLat=float(j["minLat"]), minLon=float(j["minLon"]),
                latStep=float(j["latStep"]), lonStep=float(j["lonStep"]), rows=rows, cols=cols,
                glob=bool(j.get("global", True)))


def sample(src, lat2, lon2):
    """Kaynak ızgaradan hedef noktalara çift doğrusal örnekleme (boylamda sarma). -> {alan: dizi}"""
    y = (lat2 - src["minLat"]) / src["latStep"]
    lon = lon2.copy()
    if src["glob"]:
        lon = (lon - src["minLon"]) % 360.0
        x = lon / src["lonStep"]
    else:
        x = (lon - src["minLon"]) / src["lonStep"]
    rows, cols = src["rows"], src["cols"]
    y = np.clip(y, 0, rows - 1.0001)
    x = np.clip(x, 0, cols - 1.0001)
    y0 = np.floor(y).astype(np.int64); x0 = np.floor(x).astype(np.int64)
    fy = (y - y0).astype(np.float32); fx = (x - x0).astype(np.float32)
    y1 = np.minimum(y0 + 1, rows - 1); x1 = np.minimum(x0 + 1, cols - 1)
    out = {}
    for k, a in src["fields"].items():
        v00, v01, v10, v11 = a[y0, x0], a[y0, x1], a[y1, x0], a[y1, x1]
        top = v00 * (1 - fx) + v01 * fx
        bot = v10 * (1 - fx) + v11 * fx
        out[k] = (top * (1 - fy) + bot * fy).astype(np.float32)
    return out


# ---------------------------------------------------------------------------
# Arazi (AWS Terrain Tiles, Terrarium)
# ---------------------------------------------------------------------------
DEM_Z = 5
DEM_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"


def tile_xy(lat, lon, z):
    n = 2 ** z
    x = (lon + 180.0) / 360.0 * n
    lr = np.radians(lat)
    y = (1.0 - np.log(np.tan(lr) + 1.0 / np.cos(lr)) / math.pi) / 2.0 * n
    return x, y


def load_dem(lat_rng, lon_rng):
    """Bölgenin Terrarium mozaiği -> (mozaik metre dizisi, x0, y0). Başarısızsa None."""
    try:
        from PIL import Image
    except Exception:
        log("  Pillow yok: arazi düzeltmesi atlanacak")
        return None
    z = DEM_Z
    xa, ya = tile_xy(np.array([lat_rng[1], lat_rng[0]]), np.array([lon_rng[0], lon_rng[1]]), z)
    tx0, tx1 = int(math.floor(xa[0])), int(math.floor(xa[1]))
    ty0, ty1 = int(math.floor(ya[0])), int(math.floor(ya[1]))
    W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
    mos = np.zeros((H, W), dtype=np.float32)
    ok = 0
    for tx in range(tx0, tx1 + 1):
        for ty in range(ty0, ty1 + 1):
            try:
                raw = bg.http_get(DEM_URL.format(z=z, x=tx % (2 ** z), y=ty), tries=3, timeout=40)
                im = np.asarray(Image.open(io.BytesIO(raw)).convert("RGB"), dtype=np.float32)
                h = im[..., 0] * 256.0 + im[..., 1] + im[..., 2] / 256.0 - 32768.0
                mos[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = h
                ok += 1
            except Exception as e:
                log(f"  DEM döşemesi {z}/{tx}/{ty}: {e}")
                bad = (tx - tx0) * (ty1 - ty0 + 1) + (ty - ty0) + 1 - ok
                if ok == 0 and bad >= 5:
                    log("  DEM sunucusuna ulaşılamıyor: arazi düzeltmesi atlanacak")
                    return None
    n = (tx1 - tx0 + 1) * (ty1 - ty0 + 1)
    log(f"  DEM: {ok}/{n} döşeme")
    if ok < 0.8 * n:
        return None
    return np.maximum(mos, 0.0), tx0, ty0


def dem_on_grid(dem, lat2, lon2):
    mos, tx0, ty0 = dem
    x, y = tile_xy(lat2, lon2, DEM_Z)
    px = np.clip(((x - tx0) * 256).astype(np.int64), 0, mos.shape[1] - 1)
    py = np.clip(((y - ty0) * 256).astype(np.int64), 0, mos.shape[0] - 1)
    return mos[py, px]


def box_smooth(a, r):
    """Kenarları koruyan kutu ortalaması (yarıçap r hücre), integral görüntü ile."""
    p = np.pad(a, r, mode="edge").astype(np.float64)
    c = p.cumsum(0).cumsum(1)
    c = np.pad(c, ((1, 0), (1, 0)))
    k = 2 * r + 1
    s = c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]
    return (s / (k * k)).astype(np.float32)


# ---------------------------------------------------------------------------
# Üretim
# ---------------------------------------------------------------------------
def region_grid(reg):
    la0, la1 = reg["lat"]; lo0, lo1 = reg["lon"]
    rows = int(round((la1 - la0) / GRID)) + 1
    cols = int(round((lo1 - lo0) / GRID)) + 1
    lats = la0 + np.arange(rows, dtype=np.float64) * GRID
    lons = lo0 + np.arange(cols, dtype=np.float64) * GRID
    lon2, lat2 = np.meshgrid(lons, lats)
    return rows, cols, lat2, lon2


def build_region(key, site, mans, now, budget_mb):
    reg = REGIONS[key]
    rows, cols, lat2, lon2 = region_grid(reg)
    log(f"{key}: {rows}x{cols} ızgara ({GRID}°)")
    dz = None
    dem = load_dem(reg["lat"], reg["lon"])
    if dem is not None:
        z_fine = dem_on_grid(dem, lat2, lon2)
        z_model = box_smooth(z_fine, 2)          # ~0,25° model arazisi yaklaşığı (5x5 hücre)
        dz = (z_fine - z_model).astype(np.float32)
        log(f"  arazi farkı: en düşük {np.nanmin(dz):.0f} m, en yüksek {np.nanmax(dz):.0f} m")

    ec = mans["ecmwf"]
    run = parse_time(ec["run"])
    by_valid = {m: {e["valid"]: e for e in man["steps"]} for m, man in mans.items() if man}
    targets = [e for e in ec["steps"] if e["step"] <= MAX_HOURS and (e["step"] <= 24 or e["step"] % 6 == 0)]
    if not targets:
        raise ValueError("uygun ECMWF adımı yok")

    out = Path(site) / key
    (out / "steps").mkdir(parents=True, exist_ok=True)
    ai = gkw_ai.AI(gkw_ai.load_state(site, key, os.environ.get("DEPLOYED_URL") or "https://gakmap.online"))
    ref_e = min(targets, key=lambda x: abs((parse_time(x["valid"]) - now).total_seconds()))
    ref_valid = parse_time(ref_e["valid"])
    ai_used = False
    entries, total = [], 0
    used = set()
    for e in targets:
        acc = {k: np.zeros((rows, cols), np.float32) for k in FIELDS}
        wsum = {k: np.zeros((rows, cols), np.float32) for k in FIELDS}
        models = []
        for m, w in WEIGHTS.items():
            ent = by_valid.get(m, {}).get(e["valid"])
            if not ent:
                continue
            try:
                vals = sample(load_step(site, m, ent), lat2, lon2)
            except Exception as ex:
                log(f"  {key} {e['valid']} {m}: {ex}")
                continue
            models.append(m)
            for k, a in vals.items():
                ok = np.isfinite(a)
                acc[k][ok] += w * a[ok]
                wsum[k][ok] += w
        if "ecmwf" not in models:
            continue
        f = {}
        for k in FIELDS:
            if wsum[k].max() <= 0:
                continue
            with np.errstate(invalid="ignore", divide="ignore"):
                f[k] = np.where(wsum[k] > 0, acc[k] / wsum[k], np.nan).astype(np.float32)
        if dz is not None:
            if "t2m" in f:
                f["t2m"] = (f["t2m"] + LAPSE * dz).astype(np.float32)
            fac = np.clip(1.0 + dz / 2000.0, 0.75, 1.25).astype(np.float32)
            for k in ("u10", "v10", "gust"):
                if k in f:
                    f[k] = (f[k] * fac).astype(np.float32)
        if parse_time(e["valid"]) >= ref_valid:                 # GKW gözlem öğrenme + analiz (yalnız şimdi ve sonrası)
            try:
                if e is ref_e:
                    bb = (reg["lat"][0], reg["lon"][0], reg["lat"][1], reg["lon"][1])
                    obs = gkw_ai.fetch_metar(bb)
                    rep = ai.assimilate(f, (reg["lat"][0], reg["lon"][0], GRID), lat2, lon2, ref_valid, obs)
                    log(f"  {key} AI: {len(obs)} gözlem, " + ", ".join(
                        f"{v} RMSE {r['rmse_raw']:.2f}->{r['rmse_ai']:.2f}" for v, r in rep.items()))
                lead = (parse_time(e["valid"]) - ref_valid).total_seconds() / 3600.0
                ai.apply(f, lat2, lon2, parse_time(e["valid"]), lead)
                ai_used = ai_used or bool(ai.inc) or any(ai.ridge_active(v) for v in gkw_ai.VARS)
            except Exception as ex:
                log(f"  {key} AI atlandı: {ex}")
        if "rain" in f and "t2m" in f and "snow" in f:          # birleşimden sonra kar/yağmur tutarlılığı
            f["snow"] = np.where(f["t2m"] > 2.5, 0.0, f["snow"]).astype(np.float32)
        if not {"t2m", "u10", "v10"} <= set(f):
            continue
        used |= set(f)
        layers = bg.layers_for(f)
        payload = {
            "version": 3, "source": f"GKW 9 km ({'+'.join(models)} birleşimi, arazi düzeltmeli" + (", gözlemle öğrenen düzeltme)" if ai_used else ")"),
            "attribution": ATTRIB, "origin": "gakmaps-gkw", "run": iso(run), "validTime": e["valid"],
            "stepHours": e["step"], "global": False,
            "minLat": reg["lat"][0], "minLon": reg["lon"][0], "latStep": GRID, "lonStep": GRID,
            "rows": rows, "cols": cols, "encoding": "int16-le-base64",
            "scale": {k: bg.FIELDS[k][0] for k in f}, "units": {k: bg.FIELDS[k][1] for k in f},
            "supports": [x for x in layers if x in ("temp", "wind")], "layers": layers,
            "models": models,
            "fields": {k: bg.encode(a, k) for k, a in f.items()},
        }
        rel = f"steps/s{e['step']:03d}.json"
        write_json(out / rel, payload)
        size = (out / rel).stat().st_size
        total += size
        entries.append({"step": e["step"], "valid": e["valid"], "file": rel, "grid": GRID, "bytes": size, "layers": layers,
                        "models": models})
        if total / 1e6 > budget_mb:
            log(f"  {key}: bütçe {budget_mb:.0f} MB doldu, T+{e['step']} sonrası yazılmadı")
            break
    if len(entries) < 4:
        raise ValueError(f"yalnızca {len(entries)} adım üretildi")
    past = [x for x in entries if parse_time(x["valid"]) <= now]
    cur = past[-1] if past else entries[0]
    manifest = {
        "version": 3, "model": reg["id"], "label": reg["label"], "run": iso(run), "generated": iso(now),
        "origin": "gakmaps-gkw", "attribution": ATTRIB, "current": cur["step"], "area": reg["area"],
        "region": {"lat": reg["lat"], "lon": reg["lon"]}, "method": "ecmwf+icon+gfs ağırlıklı birleşim, 0.08° arazi düzeltmesi",
        "grids": {"near": GRID, "far": GRID, "nearUntilHours": MAX_HOURS},
        "fields": {k: {"scale": bg.FIELDS[k][0], "unit": bg.FIELDS[k][1]} for k in sorted(used)},
        "steps": entries,
    }
    manifest["ai"] = gkw_ai.summary(ai)
    if ai_used:
        manifest["method"] += " + METAR gözlemleriyle öğrenen düzeltme ve gözlem analizi"
        try:
            gkw_ai.save_state(site, key, ai)
        except Exception as ex:
            log(f"  {key} AI durumu yazılamadı: {ex}")
    write_json(out / "manifest.json", manifest)
    log(f"{key}: {len(entries)} adım, {total / 1e6:.0f} MB")
    return total / 1e6


def dir_mb(path):
    return sum(p.stat().st_size for p in Path(path).rglob("*") if p.is_file()) / 1e6


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--site-root", default="site")
    ap.add_argument("--max-site-mb", type=float, default=1500.0)
    ap.add_argument("--max-gkw-mb", type=float, default=420.0)
    a = ap.parse_args(argv)
    now = dt.datetime.now(dt.timezone.utc)
    mans = {m: load_manifest(a.site_root, m) for m in WEIGHTS}
    if not mans["ecmwf"]:
        log("GKW: ECMWF manifest yok, atlandı")
        return 0
    log("GKW modelleri: " + ", ".join(m for m, v in mans.items() if v))
    free = max(a.max_site_mb, 1650.0) - dir_mb(a.site_root)   # v35: GKW daha fazla adım yazsın (Pages paketi 900 MB sınırı iş akışında ayrıca denetlenir)
    budget = min(a.max_gkw_mb, free - 40)
    if budget < 60:
        log(f"GKW: site bütçesi yetersiz ({free:.0f} MB boş), atlandı")
        return 0
    shares = {"gkw": 0.42, "gkwme": 0.58}
    for key in REGIONS:
        t0 = time.time()
        try:
            build_region(key, a.site_root, mans, now, budget * shares[key])
        except Exception:
            log(f"GKW {key} hatası:\n" + traceback.format_exc())
        log(f"  {key} süre {time.time() - t0:.0f} sn")
    return 0


if __name__ == "__main__":
    sys.exit(main())
