#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GKW ve GKW-ME — BAĞIMSIZ ürün (v35).

Bu betik ECMWF, ICON veya GFS'e DOKUNMAZ. Girdisi yalnızca obs_model.py çıktısıdır (obs-data dalı):
  METAR istasyonları + şamandıralar (Barnes analizi) ve NOAA GMGSI uydu bulut hareketiyle ilerletme.
Çıktı: build_grib.py ile aynı v3 şeması (global=False, 0,08° bölgesel ızgara):
  <out>/gkw/manifest.json, <out>/gkw/steps/sNNN.json
  <out>/gkwme/manifest.json, <out>/gkwme/steps/sNNN.json
Adımlar: analiz saatinden T+0 ... T+6 saat (saatlik). Katmanlar: sıcaklık, rüzgâr, yağış, kar, fırtına (dalga YOK).
Yağış: istasyonların bildirdiği yağış ve uydunun soğuk bulut derinliği (obs_model.py); kar/yağmur ayrımı 9 km sıcaklıktan; fırtına,
istasyonların bildirdiği gök gürültüsünden.
Sıcaklık: analiz deniz seviyesine indirgenmiştir; gerçek arazi yüksekliğiyle (AWS Terrain Tiles) -6,5 °C/km geri uygulanır.
Rüzgâr: sırtlarda hafif artış, vadilerde azalış (±%25).
İstasyonsuz bölgeler (kapsama düşük) boş (NaN) bırakılır.

Kullanım: python build_gkw_ind.py --obs-dir <obs-data klasörü> --out <çıktı klasörü> [--scripts <build_gkw.py klasörü>]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sys
import traceback
from pathlib import Path

import cv2
import numpy as np

GRID = 0.08
LAPSE = -0.0065
REGIONS = {
    "gkw": dict(lat=(34.0, 71.0), lon=(-25.0, 45.0), id="gakmaps-gkw", label="GKW 9 km",
                area="Avrupa ve Avrupa kıyıları"),
    "gkwme": dict(lat=(12.0, 56.0), lon=(-18.0, 95.0), id="gakmaps-gkw-me", label="GKW-ME 9 km",
                  area="Orta Doğu, Kuzey Afrika ve Türk dünyası"),
}
ATTRIB = ("GKW (GakMaps): bağımsız kısa vade ürünü. METAR istasyon gözlemleri (NOAA Aviation Weather Center), "
          "NDBC şamandıraları ve NOAA GMGSI uydu bulut hareketiyle GakMaps tarafından hesaplanır; AWS Terrain Tiles "
          "(Mapzen/Tilezen) yükseklik verisiyle 9 km'ye indirgenir. Başka bir hava modelinin çıktısı kullanılmaz. Tahmindir.")


def log(*a):
    print(*a, flush=True)


def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%SZ")


def load_scripts(path):
    sys.path.insert(0, str(Path(path).resolve()))
    import build_grib as bg  # noqa: E402
    import build_gkw as G    # noqa: E402  (yalnız DEM ve örnekleme yardımcıları)
    return bg, G


def region_grid(reg):
    la0, la1 = reg["lat"]; lo0, lo1 = reg["lon"]
    rows = int(round((la1 - la0) / GRID)) + 1
    cols = int(round((lo1 - lo0) / GRID)) + 1
    lats = la0 + np.arange(rows, dtype=np.float64) * GRID
    lons = lo0 + np.arange(cols, dtype=np.float64) * GRID
    lon2, lat2 = np.meshgrid(lons, lats)
    return rows, cols, lat2, lon2


def build_region(key, obs, out_root, bg, G, now):
    reg = REGIONS[key]
    meta = json.loads((obs / "model" / "meta.json").read_text(encoding="utf-8"))
    rm = meta.get("regions", {}).get(key) or {}
    if "base_utc" not in rm:
        raise ValueError(f"{key}: model çıktısı yok ({rm.get('error')})")
    base = dt.datetime.strptime(rm["base_utc"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=dt.timezone.utc)
    z = np.load(obs / "model" / f"{key}.npz")
    glat, glon = z["lat"].astype(np.float64), z["lon"].astype(np.float64)
    if "temp_sl" not in z or "u10" not in z or "v10" not in z:
        raise ValueError(f"{key}: analiz alanları eksik")
    T, U, V = (z[k].astype(np.float32) for k in ("temp_sl", "u10", "v10"))
    nfr = min(T.shape[0], U.shape[0], V.shape[0])
    rows, cols, lat2, lon2 = region_grid(reg)
    log(f"{key}: {rows}x{cols} ızgara, {nfr} kare, taban {rm['base_utc']}")
    dem = G.load_dem(reg["lat"], reg["lon"])
    if dem is None:
        raise ValueError("DEM yok: sıcaklık arazi düzeltmesi yapılamadı, ürün yayınlanmadı")
    z_fine = G.dem_on_grid(dem, lat2, lon2)
    dz = (z_fine - G.box_smooth(z_fine, 2)).astype(np.float32)
    fac = np.clip(1.0 + dz / 2000.0, 0.75, 1.25).astype(np.float32)

    out = out_root / key
    (out / "steps").mkdir(parents=True, exist_ok=True)
    src = dict(minLat=float(glat[0]), minLon=float(glon[0]), latStep=float(glat[1] - glat[0]),
               lonStep=float(glon[1] - glon[0]), rows=len(glat), cols=len(glon), glob=False)
    entries, total, used, yag, kum = [], 0, set(), None, None
    if "rain" in z and "ts" in z:
        sla, slo = z["sat_lat"].astype(np.float64), z["sat_lon"].astype(np.float64)
        yy = np.interp(lat2[:, 0], sla[::-1], np.arange(len(sla))[::-1]) if sla[0] > sla[-1] else np.interp(lat2[:, 0], sla, np.arange(len(sla)))
        xx = np.interp(lon2[0], slo, np.arange(len(slo)))
        mx, my = np.meshgrid(xx.astype(np.float32), yy.astype(np.float32))
        yag = (z["rain"], z["ts"], mx, my)
    for k in range(nfr):
        valid = base + dt.timedelta(hours=k)
        s = dict(src, fields={"t2m": T[k], "u10": U[k], "v10": V[k]})
        f = G.sample(s, lat2, lon2)
        f["t2m"] = (f["t2m"] + LAPSE * z_fine).astype(np.float32)
        f["u10"] = (f["u10"] * fac).astype(np.float32)
        f["v10"] = (f["v10"] * fac).astype(np.float32)
        if yag is not None and k < yag[0].shape[0]:
            r = cv2.remap(yag[0][k].astype(np.float32) / 100.0, yag[2], yag[3], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            r = np.where(np.isfinite(f["t2m"]), np.where(r < .03, 0, r), np.nan).astype(np.float32)
            kar = 1.0 - np.clip((f["t2m"] - .3) / 2.2, 0, 1)
            f["rain"] = r
            f["snow"] = (r * np.nan_to_num(kar)).astype(np.float32)
            kum = np.zeros_like(r) if kum is None else kum + np.nan_to_num(f["snow"])
            f["snowacc"] = np.where(np.isfinite(r), kum, np.nan).astype(np.float32)
            f["ts"] = np.where(np.isfinite(r), cv2.remap(yag[1][k].astype(np.float32) / 250.0, yag[2], yag[3], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE), np.nan).astype(np.float32)
        ok = {n: float(np.isfinite(a).mean()) for n, a in f.items()}
        if max(ok.values()) < 0.05:
            log(f"  {key} T+{k}: kapsama çok düşük, atlandı")
            continue
        used |= set(f)
        layers = bg.layers_for(f)
        payload = {
            "version": 3, "source": "GKW 9 km (bağımsız: METAR + şamandıra + uydu bulut hareketi, arazi düzeltmeli)",
            "attribution": ATTRIB, "origin": "gakmaps-gkw", "run": iso(base), "validTime": iso(valid),
            "stepHours": k, "global": False,
            "minLat": reg["lat"][0], "minLon": reg["lon"][0], "latStep": GRID, "lonStep": GRID,
            "rows": rows, "cols": cols, "encoding": "int16-le-base64",
            "scale": {n: bg.FIELDS[n][0] for n in f}, "units": {n: bg.FIELDS[n][1] for n in f},
            "supports": [x for x in layers if x in ("temp", "wind", "rain", "snow", "storm", "lightning")], "layers": layers,
            "models": [],
            "fields": {n: bg.encode(a, n) for n, a in f.items()},
        }
        rel = f"steps/s{k:03d}.json"
        bg.write_json(out / rel, payload)
        size = (out / rel).stat().st_size
        total += size
        entries.append({"step": k, "valid": iso(valid), "file": rel, "grid": GRID, "bytes": size, "layers": layers,
                        "models": [], "coverage": round(min(ok.values()), 3)})
    if len(entries) < 3:
        raise ValueError(f"yalnızca {len(entries)} adım üretildi")
    past = [x for x in entries if dt.datetime.strptime(x["valid"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc) <= now]
    cur = past[-1] if past else entries[0]
    ver = {}
    try:
        v = json.loads((obs / "model" / "verify.json").read_text(encoding="utf-8")).get(key, {})
        ver = {"cloud": v.get("cloud"), "surface": v.get("surface"), "rain": v.get("yagis")}
    except Exception:
        pass
    manifest = {
        "version": 3, "model": reg["id"], "label": reg["label"], "run": iso(base), "generated": iso(now),
        "origin": "gakmaps-gkw", "attribution": ATTRIB, "current": cur["step"], "area": reg["area"],
        "region": {"lat": reg["lat"], "lon": reg["lon"]},
        "method": "bağımsız: METAR+şamandıra Barnes analizi, uydu bulut hareketiyle ilerletme (0-6 sa), 0.08° arazi düzeltmesi",
        "independent": True, "horizonHours": entries[-1]["step"],
        "grids": {"near": GRID, "far": GRID, "nearUntilHours": entries[-1]["step"]},
        "fields": {n: {"scale": bg.FIELDS[n][0], "unit": bg.FIELDS[n][1]} for n in sorted(used)},
        "verification": ver, "steps": entries,
    }
    bg.write_json(out / "manifest.json", manifest)
    log(f"{key}: {len(entries)} adım, {total / 1e6:.1f} MB")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--obs-dir", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--scripts", default=str(Path(__file__).resolve().parent))
    a = ap.parse_args(argv)
    bg, G = load_scripts(a.scripts)
    now = dt.datetime.now(dt.timezone.utc)
    obs, out = Path(a.obs_dir), Path(a.out)
    bad = 0
    for key in REGIONS:
        try:
            build_region(key, obs, out, bg, G, now)
        except Exception:
            bad += 1
            log(f"GKW-bağımsız {key} hatası:\n" + traceback.format_exc())
    return 0


if __name__ == "__main__":
    sys.exit(main())
