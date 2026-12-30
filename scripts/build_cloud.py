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


def gmgsi_frame(t):
    """NOAA GMGSI uzun dalga küresel kare -> (uint8 dizi, enlem, boylam artan) ya da None."""
    import urllib.request
    import xml.etree.ElementTree as ET
    import h5py
    root = "https://noaa-gmgsi-pds.s3.amazonaws.com/"

    def get(u):
        with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "gakmap.online"}), timeout=90) as r:
            return r.read()
    xml = get(root + "?list-type=2&prefix=GMGSI_LW/%04d/%02d/%02d/%02d/" % (t.year, t.month, t.day, t.hour)).decode()
    ks = sorted(e.text for e in ET.fromstring(xml).iter() if e.tag.endswith("Key") and e.text.endswith(".nc"))
    if not ks:
        return None
    p = "/tmp/_gmgsi.nc"
    open(p, "wb").write(get(root + ks[-1]))
    with h5py.File(p, "r") as f:
        nm = max((k for k in f.keys() if isinstance(f[k], h5py.Dataset) and f[k].ndim >= 2 and k not in ("lat", "lon")), key=lambda k: f[k].size)
        a = np.array(f[nm][...]).reshape(f[nm].shape[-2:])
        lat, lon = np.array(f["lat"][...]), np.array(f["lon"][...])
    os.remove(p)
    lat = lat[:, 0] if lat.ndim == 2 else lat
    lon = lon[0] if lon.ndim == 2 else lon
    lon = ((lon.astype(np.float64) + 180) % 360) - 180
    o = np.argsort(lon)
    return np.clip(np.nan_to_num(a[:, o].astype(np.float32), nan=255), 0, 255).astype(np.uint8), lat.astype(np.float64), lon[o]


def dunya(out):
    """Tüm dünya, uydunun kendi çözünürlüğü (~8 km): 4096 piksel Web Mercator, 8 bit bulut derinliği (değer = K x 3).
    Uygulama bu tek dosyadan küre üstünde kabartmalı bulut yüzeyi çizer. Geçmiş kareler dala yazılmaz, her seferinde NOAA'dan alınır."""
    now = dt.datetime.now(dt.timezone.utc)
    fr, tag, lat, lon = [], None, None, None
    for back in range(1, 15):
        t = now - dt.timedelta(hours=back)
        if fr and (back - fr[0][0]) % 2:
            continue
        try:
            g = gmgsi_frame(t)
        except Exception as e:  # noqa: BLE001
            print("dunya", t.strftime("%H"), repr(e), flush=True)
            continue
        if g is None:
            continue
        a, la, lo = g
        if not fr:
            tag, lat, lon = t.strftime("%Y%m%d%H"), la, lo
        if fr and a.shape != fr[0][1].shape:
            continue
        fr.append((back, a))
        if len(fr) >= 7:
            break
    if len(fr) < 3:
        raise ValueError("yetersiz kare")
    warm = np.full(fr[0][1].shape, 255, np.uint8)
    for _, a in fr:
        warm = np.minimum(warm, np.where(a < 250, a, 255).astype(np.uint8))
    cur = fr[0][1]
    ok = (cur < 250) & (warm < 250)
    dk = np.where(ok, np.maximum(cur.astype(np.float32) - warm.astype(np.float32), 0) / COUNT_PER_K, 0).astype(np.float32)
    # Uzun süre yerinde duran bulutta "en sıcak" kare de bulutludur: enlem kuşağının açık gökyüzü sayımıyla (düşük yüzdelik) tabanı sınırla
    sea = np.array([np.percentile(r[r < 250], 12) if (r < 250).sum() > 50 else np.nan for r in warm], np.float32)
    sea = np.where(np.isfinite(sea), sea, np.nanmedian(sea))
    sea = cv2.GaussianBlur(sea[:, None], (1, 0), 0, sigmaY=40)[:, 0] if len(sea) > 200 else sea
    pers = np.where(ok, (cur.astype(np.float32) - (sea[:, None] + 22 * COUNT_PER_K)) / COUNT_PER_K, 0)
    cap = np.clip((58 - np.abs(lat[:, None])) / 10, 0, 1).astype(np.float32)        # kutba yakın soğuk zemin buluta benzer: orada uygulanmaz
    dk = np.maximum(dk, np.maximum(pers, 0) * cap)
    la2, lo2 = lat[:, None], lon[None, :]

    def sb(x, a, b, c, d):
        return smoothstep(x, a, b) * (1 - smoothstep(x, c, d))
    des = np.clip(sb(la2, 13, 17, 30, 34) * sb(lo2, -18, -14, 56, 62) + sb(la2, 21, 25, 33, 37) * sb(lo2, 50, 55, 70, 75)
                  + sb(la2, -32, -29, -20, -17) * sb(lo2, 114, 118, 140, 145) + sb(la2, -30, -27, -18, -15) * sb(lo2, 13, 16, 24, 28)
                  + sb(la2, 23, 27, 36, 40) * sb(lo2, -118, -115, -104, -101) + sb(la2, 36, 39, 46, 50) * sb(lo2, 75, 80, 108, 113), 0, 1)
    dk = np.maximum(dk - DESERT_K * des.astype(np.float32), 0)
    # uydunun görmediği alanın kenarı parlak bir şerit bırakır; kenardan içeri ve kutba doğru yumuşakça söner
    dist = cv2.distanceTransform(ok.astype(np.uint8), cv2.DIST_L2, 5)
    dk *= np.clip((dist - 4) / 70, 0, 1) if (~ok).sum() > 5000 else 1
    dk *= np.clip((72.0 - np.abs(lat[:, None])) / 9, 0, 1).astype(np.float32)
    dk = cv2.GaussianBlur(dk, (0, 0), .8)
    H0 = np.radians(72.0)
    W = 4096
    yn = math.log(math.tan(math.pi / 4 + H0 / 2))
    H = int(round(W * yn / math.pi))
    ys = yn - (np.arange(H) + .5) / H * 2 * yn
    lt = np.degrees(2 * np.arctan(np.exp(ys)) - np.pi / 2)
    if lat[0] < lat[-1]:
        lat, dk = lat[::-1], dk[::-1]
    fy = np.interp(-lt, -lat, np.arange(len(lat))).astype(np.float32)
    lx = -180 + (np.arange(W) + .5) / W * 360
    fx = np.interp(lx, lon, np.arange(len(lon))).astype(np.float32)
    mx, my = np.meshgrid(fx, fy)
    img = cv2.remap(dk, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    img = np.clip(img * 3, 0, 255).astype(np.uint8)
    cv2.imwrite(os.path.join(out, "dunya.jpg"), img, [cv2.IMWRITE_JPEG_QUALITY, 92])
    small = cv2.resize(img, (2048, H // 2), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(out, "dunya-k.jpg"), small, [cv2.IMWRITE_JPEG_QUALITY, 90])
    valid = dt.datetime.strptime(tag, "%Y%m%d%H").replace(tzinfo=dt.timezone.utc)
    return {"valid_utc": valid.strftime("%Y-%m-%dT%H:%MZ"), "lat": 72.0, "w": W, "h": H, "k": 3, "frames": len(fr), "cover": round(float((img > 30).mean()), 3)}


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
    try:
        meta["dunya"] = dunya(out)
        print("dunya", meta["dunya"], flush=True)
    except Exception as e:  # noqa: BLE001
        print("dunya hata", repr(e), flush=True)
        try:
            meta["dunya"] = json.load(open(os.path.join(out, "meta.json")))["dunya"]      # önceki görüntü kalır
        except Exception:  # noqa: BLE001
            pass
    json.dump(meta, open(os.path.join(out, "meta.json"), "w"), indent=1)


if __name__ == "__main__":
    main(sys.argv)
