#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps bulut/fırtına ürünü (v35): NOAA GMGSI uzun dalga kızılötesi uydu görüntüsünden.

Girdi : <obs>/sat/<bolge>_<YYYYMMDDHH>.npz  (obs_collect.py; d=uint8, lat, lon). Sayım YÜKSEK = soğuk bulut tepesi.
Çıktı : <obs>/cloud/<bolge>.png        Web Mercator'a yeniden örneklenmiş, bikübik yumuşatılmış RGBA bulut/fırtına görüntüsü
        <obs>/cloud/<bolge>_3d.json    Bulut kalınlığı eşik kontürleri (GeoJSON, fill-extrusion için, yükseklik metre)
        <obs>/cloud/meta.json

Yöntem: her piksel için son ~12 saatteki EN SICAK değer (en düşük sayım) "açık gökyüzü yüzeyi" kabul edilir; şimdiki değerle farkı
(K) bulutun yüzeyden ne kadar soğuk, yani ne kadar yüksek olduğunu verir. Yükseklik ~ fark / 6,5 K/km (yaklaşık; sayım-K dönüşümü
yaklaşık 1,6 sayım/K alınmıştır, kalibre edilmemiştir). Gece/gündüz yüzey ısınması ve alçak bulutlar için hata payı vardır.
"""
from __future__ import annotations

import datetime as dt
import glob
import json
import math
import os
import re
import sys

import cv2
import numpy as np

COUNT_PER_K = 1.6
CLEAR_MIN_K = 10.0                      # bundan az fark: açık gökyüzü
LEVELS_K = [12, 18, 24, 30, 36, 43, 50, 58, 66, 75]      # 3B kontür eşikleri
KM_PER_K = 1.0 / 6.5
DESERT_K = 20.0
WIN_H = 12


def tags(obs, region):
    out = []
    for f in glob.glob(os.path.join(obs, "sat", region + "_*.npz")):
        m = re.search(r"_(\d{10})\.npz$", f)
        if m:
            out.append(m.group(1))
    return sorted(out)


def load(obs, region, tag):
    z = np.load(os.path.join(obs, "sat", f"{region}_{tag}.npz"))
    return z["d"], z["lat"].astype(np.float64), z["lon"].astype(np.float64)


def depth_k(obs, region):
    tg = tags(obs, region)[-WIN_H:]
    if len(tg) < 3:
        raise ValueError("yetersiz uydu karesi")
    cur, lat, lon = load(obs, region, tg[-1])
    stack = [cur]
    for t in tg[:-1]:
        d = load(obs, region, t)[0]
        if d.shape == cur.shape:
            stack.append(d)
    st = np.stack(stack).astype(np.float32)
    valid = (st < 250)
    st = np.where(valid, st, np.nan)
    with np.errstate(all="ignore"):
        warm = np.nanmin(st, axis=0)
    now = np.where(cur < 250, cur.astype(np.float32), np.nan)
    dk = (now - warm) / COUNT_PER_K
    dk = np.where(np.isfinite(dk), np.maximum(dk, 0.0), 0.0).astype(np.float32)
    # Sicak col yuzeyleri gunduz-gece 15-25 K sogur; bu "bulut" gibi gorunmesin diye kaba bir tolerans (yaklasik, kutu seklinde)
    la = lat[:, None]; lo = lon[None, :]
    def sb(x, a, b, c, d):
        return smoothstep(x, a, b) * (1 - smoothstep(x, c, d))
    w1 = sb(la, 13, 17, 30, 34) * sb(lo, -18, -14, 56, 62)      # Sahra + Arap Yarimadasi
    w2 = sb(la, 21, 25, 33, 37) * sb(lo, 50, 55, 70, 75)        # Iran/Pakistan/Thar
    wd = np.clip(w1 + w2, 0, 1).astype(np.float32)
    dk = np.maximum(dk - DESERT_K * wd, 0.0).astype(np.float32)
    return dk, lat, lon, tg[-1]


def merc_y(lat):
    return np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))


def to_mercator(a, lat, lon, scale=2.0):
    """a: (ny,nx) lat azalan; Web Mercator'a (eşit aralıklı y) yeniden örnekle. Döner: img, (north, south, west, east)."""
    if lat[0] < lat[-1]:
        a = a[::-1]
        lat = lat[::-1]
    ny, nx = a.shape
    la_n, la_s = float(lat[0]), float(lat[-1])
    y_n, y_s = merc_y(la_n), merc_y(la_s)
    W = int(nx * scale)
    H = int(W * (y_n - y_s) / (math.radians(lon[-1] - lon[0])))
    ys = y_n - (np.arange(H) + 0.5) / H * (y_n - y_s)
    lat_t = np.degrees(2 * np.arctan(np.exp(ys)) - np.pi / 2)
    fy = np.interp(-lat_t, -lat, np.arange(ny)).astype(np.float32)
    fx = ((np.arange(W) + 0.5) / W * (nx - 1)).astype(np.float32)
    mx, my = np.meshgrid(fx, fy)
    img = cv2.remap(a.astype(np.float32), mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return img, (la_n, la_s, float(lon[0]), float(lon[-1]))


def smoothstep(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def colorize(dk):
    """dk (K, mercator, yumuşatılmış) -> BGRA uint8."""
    a = smoothstep(dk, CLEAR_MIN_K, 28.0) * 0.92
    t = np.clip(dk, 0, 80)
    # beyaz-gri (ince) -> mavi (orta) -> sarı -> turuncu -> kırmızı/mor (derin konveksiyon)
    stops = [(0, (238, 242, 248)), (22, (225, 236, 250)), (34, (120, 190, 255)), (46, (70, 150, 255)),
             (56, (60, 225, 255)), (64, (40, 170, 255)), (72, (40, 60, 240)), (80, (200, 40, 200))]
    xs = np.array([s[0] for s in stops], np.float32)
    rgb = np.zeros(dk.shape + (3,), np.float32)
    for c in range(3):
        rgb[..., c] = np.interp(t, xs, np.array([s[1][c] for s in stops], np.float32))
    out = np.zeros(dk.shape + (4,), np.uint8)
    out[..., 0] = rgb[..., 2]; out[..., 1] = rgb[..., 1]; out[..., 2] = rgb[..., 0]
    out[..., 3] = np.clip(a * 255, 0, 255)
    return out


def contours_geojson(dk_small, lat, lon):
    """dk_small: (ny,nx) K, lat azalan. Eşik kontürleri -> GeoJSON Polygon (delikli)."""
    ny, nx = dk_small.shape
    feats = []
    prev_h = 0.0
    for lv in LEVELS_K:
        h1 = lv * KM_PER_K * 1000.0
        m = (dk_small >= lv).astype(np.uint8)
        cs, hier = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
        if hier is None:
            prev_h = h1
            continue
        hier = hier[0]
        rings = {}

        def ll(c):
            c = cv2.approxPolyDP(c, 0.5, True).reshape(-1, 2).astype(np.float64)
            if len(c) < 4:
                return None
            lo = np.interp(c[:, 0], np.arange(nx), lon)
            la = np.interp(c[:, 1], np.arange(ny), lat)
            ring = [[round(float(x), 3), round(float(y), 3)] for x, y in zip(lo, la)]
            ring.append(ring[0])
            return ring

        for i, c in enumerate(cs):
            if hier[i][3] == -1 and cv2.contourArea(c) >= 6:
                r = ll(c)
                if r:
                    rings[i] = [r]
        for i, c in enumerate(cs):
            p = hier[i][3]
            if p != -1 and p in rings and cv2.contourArea(c) >= 4:
                r = ll(c)
                if r:
                    rings[p].append(r)
        for rr in rings.values():
            feats.append({"type": "Feature", "properties": {"lv": lv, "b": round(prev_h), "h": round(h1)},
                          "geometry": {"type": "Polygon", "coordinates": rr}})
        prev_h = h1
    return {"type": "FeatureCollection", "features": feats}


def main(argv):
    obs = argv[1]
    out = os.path.join(obs, "cloud")
    os.makedirs(out, exist_ok=True)
    meta = {"run": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "regions": {},
            "note": "NOAA GMGSI kızılötesi uydudan; yükseklikler yaklaşıktır (kalibre edilmemiş)."}
    for region in ("gkw", "gkwme"):
        try:
            dk, lat, lon, tag = depth_k(obs, region)
            # yumuşatma: kaba 8 bit sayımdan kaynaklanan basamakları gider
            ds = cv2.GaussianBlur(dk, (0, 0), 1.1)
            img, bbox = to_mercator(ds, lat, lon, 2.0)
            img = cv2.GaussianBlur(img, (0, 0), 1.6)
            cv2.imwrite(os.path.join(out, region + ".png"), colorize(img), [cv2.IMWRITE_PNG_COMPRESSION, 6])
            sm = cv2.GaussianBlur(dk, (0, 0), 1.6)
            sm = cv2.resize(sm, (sm.shape[1] // 2, sm.shape[0] // 2), interpolation=cv2.INTER_AREA)
            lat2 = np.interp(np.arange(sm.shape[0]), np.arange(sm.shape[0]), lat[:: 2][: sm.shape[0]]) if len(lat) >= 2 * sm.shape[0] else lat[: sm.shape[0]]
            lon2 = lon[:: 2][: sm.shape[1]]
            gj = contours_geojson(sm, lat2, lon2)
            with open(os.path.join(out, region + "_3d.json"), "w") as f:
                json.dump(gj, f, separators=(",", ":"))
            valid = dt.datetime.strptime(tag, "%Y%m%d%H").replace(tzinfo=dt.timezone.utc)
            meta["regions"][region] = {"valid_utc": valid.strftime("%Y-%m-%dT%H:%MZ"),
                                       "bbox_nswe": [round(x, 4) for x in bbox], "features": len(gj["features"]),
                                       "max_depth_k": round(float(dk.max()), 1)}
            print(region, meta["regions"][region], flush=True)
        except Exception as e:  # noqa: BLE001
            meta["regions"][region] = {"error": repr(e)}
            print(region, "hata", repr(e), flush=True)
    json.dump(meta, open(os.path.join(out, "meta.json"), "w"), indent=1)


if __name__ == "__main__":
    main(sys.argv)
