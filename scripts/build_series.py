#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps veri hattı — nokta zaman serileri ("meteogram döşemeleri").

Harita adımı dosyaları (steps/sNNN.json) her seferinde TÜM dünyayı tek bir zaman için taşır. Bir şehrin
15 günlük saatlik/3 saatlik serisini çıkarmak için bu 85 dosyayı (≈400 MB) indirmek gerekirdi. Bu betik,
site derlenirken her model kümesi için (ECMWF kökte, GFS gfs/, ICON icon/) serileri bir kez çıkarıp küçük
döşemelere yazar; uygulama yalnızca tıklanan noktanın döşemesini (yüzlerce kB) okur. Hiçbir dış servis yok.

  - Düğüm aralığı 2° (91 x 181 düğüm; 180° boylamı -180°'nin kopyasıdır), 20° x 20° döşeme (11 x 11 düğüm,
    komşu döşemelerle bir düğüm ortak => çift doğrusal enterpolasyon döşeme kenarında da kesintisiz).
  - Alanlar: t2m, u10, v10, gust, rain, snow (adım dosyalarındakiyle AYNI int16 ölçeği; -32768 = veri yok).
  - Döşeme dosyası: <site>/series/<küme>/<tx>_<ty>.bin  (int16 little-endian, dizilim: alan, satır, sütun, zaman)
        tx = 0..17  -> boylam  -180 + 20*tx  ..  +20      ty = 0..8 -> enlem  -90 + 20*ty  ..  +20
  - Dizin dosyası: <site>/series/<küme>/index.json  (adımlar, geçerlilik zamanları, alanlar + ölçekler, çalıştırma)

Kullanım:
  python scripts/build_series.py --site-root site [--sets ecmwf,gfs,icon] [--max-site-mb 900]
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import json
import shutil
import sys
from pathlib import Path

import numpy as np

NODE = 2                       # derece
CELLS = 10                     # bir döşemedeki hücre sayısı (10 x 2° = 20°)
TN = CELLS + 1                 # döşemedeki düğüm sayısı (kenarlar ortak)
NX, NY = 360 // (NODE * CELLS), 180 // (NODE * CELLS)      # 18 x 9 döşeme
LAT = np.arange(-90, 90 + 1, NODE)                          # 91 düğüm
LON = np.arange(-180, 180 + 1, NODE)                        # 181 düğüm (son = -180 kopyası)
KEYS = ("t2m", "u10", "v10", "gust", "rain", "snow")        # seriye yazılan alanlar (sıra önemli)
Q_NAN = -32768
SETS = {"ecmwf": "", "gfs": "gfs", "icon": "icon"}         # küme -> site içindeki klasör


def log(*a):
    print("[series]", *a, flush=True)


def dir_mb(path: Path) -> float:
    return sum(p.stat().st_size for p in Path(path).rglob("*") if p.is_file()) / 1e6


def decode(b64: str, rows: int, cols: int) -> np.ndarray:
    a = np.frombuffer(base64.b64decode(b64), dtype="<i2")
    if a.size != rows * cols:
        raise ValueError(f"alan boyutu {a.size} != {rows}x{cols}")
    return a.reshape(rows, cols)


def sample_nodes(payload: dict) -> dict:
    """Adım dosyasındaki alanları 2° düğümlere örnekler (ızgara 0.25/0.5/1° olabilir: düğümler ızgara noktasıdır)."""
    rows, cols = int(payload["rows"]), int(payload["cols"])
    lat0, lon0 = float(payload["minLat"]), float(payload["minLon"])
    dlat, dlon = float(payload["latStep"]), float(payload["lonStep"])
    ri = np.clip(np.rint((LAT - lat0) / dlat), 0, rows - 1).astype(int)
    ci = np.rint((LON - lon0) / dlon).astype(int) % cols        # boylam sarar (180° -> -180°)
    out = {}
    for k in KEYS:
        s = payload.get("fields", {}).get(k)
        if s:
            out[k] = decode(s, rows, cols)[np.ix_(ri, ci)]
    return out


def read_steps(root: Path, manifest: dict):
    """(zaman dizini, {alan: int16 [T, 91, 181]}, adım listesi) döndürür; bozuk/eksik adım -> veri yok."""
    entries = manifest["steps"]
    T = len(entries)
    data = {k: np.full((T, len(LAT), len(LON)), Q_NAN, dtype="<i2") for k in KEYS}
    scale, seen = {}, {k: 0 for k in KEYS}
    for ti, e in enumerate(entries):
        try:
            payload = json.loads((root / e["file"]).read_text(encoding="utf-8"))
            nodes = sample_nodes(payload)
        except Exception as exc:                              # tek adım bozuksa o zaman 'veri yok' kalır
            log(f"  uyarı: {e.get('file')} okunamadı ({exc}); bu adım boş bırakıldı")
            continue
        for k, arr in nodes.items():
            data[k][ti] = arr
            seen[k] += 1
            scale.setdefault(k, int(payload["scale"][k]))
            if int(payload["scale"][k]) != scale[k]:
                raise SystemExit(f"{k} ölçeği adımlar arasında değişti")
    keys = [k for k in KEYS if seen[k] >= max(2, T // 2) and k in scale]
    return keys, data, scale, entries


def add_cloud(root: Path, manifest: dict, entries: list, keys: list, data: dict, scale: dict) -> None:
    """v19: build_grib.py'nin yazdığı series_cloud.json (2° düğümlerde toplam bulut örtüsü, %) varsa 'cloud' alanı olarak ekler (ölçek 10)."""
    f = root / "series_cloud.json"
    if not f.is_file():
        return
    j = json.loads(f.read_text(encoding="utf-8"))
    if str(j.get("run")) != str(manifest.get("run")) or int(j.get("rows", 0)) != len(LAT) or int(j.get("cols", 0)) != len(LON):
        log("bulut dosyası bu çalıştırmayla eşleşmiyor; cloud alanı eklenmedi")
        return
    by = dict(zip(j["steps"], j["b64"]))
    arr = np.full((len(entries), len(LAT), len(LON)), Q_NAN, dtype="<i2")
    seen = 0
    for ti, e in enumerate(entries):
        b = by.get(int(e["step"]))
        if not b:
            continue
        v = np.frombuffer(base64.b64decode(b), dtype=np.uint8)
        if v.size != len(LAT) * len(LON):
            continue
        arr[ti] = (v.reshape(len(LAT), len(LON)).astype(np.int16) * 10)
        seen += 1
    if seen >= max(2, len(entries) // 2):
        data["cloud"], scale["cloud"] = arr, 10
        keys.append("cloud")
        log(f"cloud alanı eklendi ({seen} adım)")


def build_set(name: str, root: Path, out: Path, units: dict | None = None) -> dict | None:
    mpath = root / "manifest.json"
    if not mpath.is_file():
        log(f"{name}: manifest yok, atlandı")
        return None
    manifest = json.loads(mpath.read_text(encoding="utf-8"))
    keys, data, scale, entries = read_steps(root, manifest)
    for need in ("t2m", "u10", "v10"):
        if need not in keys:
            log(f"{name}: '{need}' alanı yeterli adımda yok, atlandı")
            return None
    if name == "ecmwf":
        try:
            add_cloud(root, manifest, entries, keys, data, scale)
        except Exception as exc:
            log(f"cloud alanı atlandı ({exc!r})")
    T = len(entries)
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    tiles = 0
    for ty in range(NY):
        for tx in range(NX):
            r0, c0 = ty * CELLS, tx * CELLS
            blk = np.stack([data[k][:, r0:r0 + TN, c0:c0 + TN] for k in keys])        # (F, T, 11, 11)
            blk = np.ascontiguousarray(blk.transpose(0, 2, 3, 1))                       # (F, 11, 11, T)
            (out / f"{tx}_{ty}.bin").write_bytes(blk.astype("<i2").tobytes())
            tiles += 1
    mf = manifest.get("fields", {})
    index = {
        "version": 1, "set": name, "model": manifest.get("model"), "run": manifest.get("run"),
        "generated": manifest.get("generated"), "attribution": manifest.get("attribution"),
        "node": NODE, "minLat": -90, "minLon": -180, "cells": CELLS, "nodes": TN, "nx": NX, "ny": NY,
        "steps": [int(e["step"]) for e in entries], "valid": [e["valid"] for e in entries],
        "fields": [{"key": k, "scale": scale[k], "unit": (mf.get(k) or {}).get("unit", "")} for k in keys],
        "layout": "field,row,col,time", "dtype": "int16-le", "nan": Q_NAN,
        "bytesPerTile": len(keys) * TN * TN * T * 2,
    }
    (out / "index.json").write_text(json.dumps(index, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    log(f"{name}: {T} adım, {len(keys)} alan ({','.join(keys)}), {tiles} döşeme, {dir_mb(out):.1f} MB")
    return index


def estimate_mb(root: Path) -> float:
    try:
        n = len(json.loads((root / "manifest.json").read_text(encoding="utf-8"))["steps"])
    except Exception:
        return 0.0
    return NX * NY * len(KEYS) * TN * TN * n * 2 / 1e6


def parse(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--site-root", required=True, help="derlenmiş site klasörü (manifest.json + steps/ + gfs/ + icon/)")
    ap.add_argument("--sets", default="ecmwf,gfs,icon")
    ap.add_argument("--max-site-mb", type=float, default=900.0, help="site bu boyutu aşacaksa küme atlanır")
    return ap.parse_args(argv)


def main(argv=None) -> int:
    a = parse(argv)
    site = Path(a.site_root)
    done = []
    for name in [s.strip() for s in a.sets.split(",") if s.strip()]:
        if name not in SETS:
            log(f"bilinmeyen küme: {name}")
            continue
        root = site / SETS[name] if SETS[name] else site
        est, cur = estimate_mb(root), dir_mb(site)
        if cur + est > a.max_site_mb:
            log(f"{name}: site {cur:.0f} MB + seri ≈{est:.0f} MB > {a.max_site_mb:.0f} MB sınırı; atlandı")
            continue
        try:
            idx = build_set(name, root, site / "series" / name)
        except Exception as exc:                              # bir küme çökerse diğerleri etkilenmesin
            log(f"{name}: HATA {exc!r}")
            idx = None
        if idx:
            done.append(name)
    log("tamamlandı:", ", ".join(done) or "hiçbiri")
    return 0 if done else 1


if __name__ == "__main__":
    sys.exit(main())
