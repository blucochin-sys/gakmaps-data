#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
GakMaps veri hattı — ek modeller: NOAA GFS 0.25° ve DWD ICON global 13 km.

Open-Meteo'ya ihtiyaç duymadan, tamamen ücretsiz ve anahtarsız:
  GFS  : NOAA açık verisi (AWS S3 `noaa-gfs-bdp-pds`, yedek NOMADS)   — kamu malı
  ICON : DWD açık verisi (opendata.dwd.de, icosahedral + CLAT/CLON)  — CC BY 4.0
Çıktı, build_grib.py (ECMWF) ile aynı JSON şemasıdır (version 3):
  <out>/manifest.json, <out>/steps/sNNN.json

Kullanım:
  python scripts/build_extra.py --plan --deployed-base https://KULLANICI.github.io/gakmaps-data
        -> hangi modelin yeni çalıştırması var? (GITHUB_OUTPUT: gfs_run, icon_run, extra_new)
  python scripts/build_extra.py --model gfs  --out site/gfs  --site-root site
  python scripts/build_extra.py --model icon --out site/icon --site-root site
"""
from __future__ import annotations

import argparse
import bz2
import concurrent.futures as cf
import datetime as dt
import json
import shutil
import sys
import tempfile
import time
import traceback
import urllib.error
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_grib as bg  # noqa: E402

log, iso, write_json = bg.log, bg.iso, bg.write_json

# ---------------------------------------------------------------------------
# Ayarlar
# ---------------------------------------------------------------------------
GFS_ROOTS = {
    "aws": "https://noaa-gfs-bdp-pds.s3.amazonaws.com",
    "nomads": "https://nomads.ncep.noaa.gov/pub/data/nccf/com/gfs/prod",
}
GFS_MAX_STEP = 360
ICON_ROOT = "https://opendata.dwd.de/weather/nwp/v1/m/icon/p"

MODELS = {
    "gfs": dict(
        id="noaa-gfs-0p25", label="NOAA GFS 0.25°",
        source="NOAA GFS 0.25° ({grid:g}° örneklenmiş)",
        attribution=("NOAA/NCEP Global Forecast System (GFS) verisi — kamu malı (ABD hükümeti çalışması). "
                     "Kaynak: NOAA GFS 0.25°; GakMaps tarafından yeniden ızgaralanmıştır."),
    ),
    "icon": dict(
        id="dwd-icon-global", label="DWD ICON 13 km",
        source="DWD ICON global 13 km ({grid:g}° hücre ortalaması)",
        attribution=("Contains modified DWD ICON open data (CC BY 4.0). "
                     "Quelle: Deutscher Wetterdienst, ICON global 13 km; GakMaps tarafından işlenmiştir."),
    ),
}

# ICON: (alan anahtarı, DWD klasörü, DWD değişken adı)
ICON_VARS = [
    ("t2m", "t_2m", "T_2M"),
    ("u10", "u_10m", "U_10M"),
    ("v10", "v_10m", "V_10M"),
    ("gust", "vmax_10m", "VMAX_10M"),
    ("cape", "cape_ml", "CAPE_ML"),
    ("tot", "tot_prec", "TOT_PREC"),       # başlangıçtan beri birikimli toplam yağış (kg/m² = mm)
    ("sgsp", "snow_gsp", "SNOW_GSP"),      # birikimli büyük ölçekli kar (su eşdeğeri)
    ("scon", "snow_con", "SNOW_CON"),      # birikimli konvektif kar (su eşdeğeri)
]
ICON_REQUIRED = ("t2m", "u10", "v10")
MAX_FAILED_STEPS = 3                        # bundan fazla adım alınamazsa model başarısız sayılır


def icon_max_step(hour):
    """DWD ICON global: 00/12 UTC çalıştırmaları 180 saat, 06/18 UTC çalıştırmaları 120 saat."""
    return 180 if hour % 12 == 0 else 120


# ---------------------------------------------------------------------------
# Ortak yardımcılar
# ---------------------------------------------------------------------------
def candidate_runs6(now, n=6):
    last = now.replace(minute=0, second=0, microsecond=0)
    last -= dt.timedelta(hours=last.hour % 6)
    return [last - dt.timedelta(hours=6 * i) for i in range(n)]


def prefetch(fn, items, workers, window):
    """fn(öğe) işlerini en çok `workers` paralel çalıştırır, sonuçları SIRAYLA verir (öğe, sonuç);
    belleği korumak için en fazla `window` iş aynı anda bekler/çalışır. İstisna fn içinde yakalanmalı."""
    items = list(items)
    futs, nxt = {}, 0
    with cf.ThreadPoolExecutor(max_workers=max(1, workers)) as ex:
        try:
            while nxt < len(items) and len(futs) < window:
                futs[nxt] = ex.submit(fn, items[nxt]); nxt += 1
            for i, item in enumerate(items):
                res = futs.pop(i).result()
                while nxt < len(items) and len(futs) < window:
                    futs[nxt] = ex.submit(fn, items[nxt]); nxt += 1
                yield item, res
        finally:
            for f in futs.values():
                f.cancel()


_EC = None


def eccodes_mod():
    global _EC
    if _EC is None:
        try:
            import eccodes  # type: ignore
        except ImportError:
            raise SystemExit("eccodes yok. Kur:  pip install eccodes numpy")
        _EC = eccodes
    return _EC


def _open_message(ec, buf):
    """Bellekteki bir GRIB iletisinden eccodes tutacağı açar -> (gid, geçici_dosya|None)."""
    fn = getattr(ec, "codes_new_from_message", None)
    if fn is not None:
        try:
            gid = fn(buf)
            if gid is not None:
                return gid, None
        except Exception:
            pass
    tmp = tempfile.NamedTemporaryFile(suffix=".grib2", delete=False)
    try:
        tmp.write(buf)
        tmp.close()
        with open(tmp.name, "rb") as fh:
            gid = ec.codes_grib_new_from_file(fh)
    except Exception:
        Path(tmp.name).unlink(missing_ok=True)
        raise
    if gid is None:
        Path(tmp.name).unlink(missing_ok=True)
        raise ValueError("GRIB iletisi açılamadı")
    return gid, tmp.name


def decode_message(buf):
    """Tek bir GRIB2 iletisini çözer.
    Düzenli enlem-boylam: dict(kind='ll', values 2B [lat artan, lon -180..180 sıralı], lats, lons)
    Yapısız (ICON): dict(kind='unstructured', values 1B)  NaN = veri yok."""
    ec = eccodes_mod()
    gid, tmpname = _open_message(ec, buf)
    try:
        gtype = str(ec.codes_get(gid, "gridType"))
        ec.codes_set(gid, "missingValue", bg.MISSING)
        vals = np.asarray(ec.codes_get_values(gid), dtype=np.float64)
        vals = np.where(vals >= bg.MISSING * 0.5, np.nan, vals)
        if gtype != "regular_ll":
            return dict(kind="unstructured", values=vals.astype(np.float32))
        ni, nj = int(ec.codes_get(gid, "Ni")), int(ec.codes_get(gid, "Nj"))
        la1 = float(ec.codes_get(gid, "latitudeOfFirstGridPointInDegrees"))
        la2 = float(ec.codes_get(gid, "latitudeOfLastGridPointInDegrees"))
        lo1 = float(ec.codes_get(gid, "longitudeOfFirstGridPointInDegrees"))
        lo2 = float(ec.codes_get(gid, "longitudeOfLastGridPointInDegrees"))
        if not int(ec.codes_get(gid, "iScansNegatively")) and lo2 < lo1:
            lo2 += 360.0
        if vals.size != ni * nj:
            raise ValueError(f"boyut uyuşmuyor ({vals.size} != {ni}x{nj})")
        v2 = vals.reshape(nj, ni).astype(np.float32)
        lats = np.linspace(la1, la2, nj)
        lons = np.linspace(lo1, lo2, ni)
        if lats[0] > lats[-1]:
            lats, v2 = lats[::-1], v2[::-1]
        lons = ((lons + 180.0) % 360.0) - 180.0
        order = np.argsort(lons, kind="stable")
        return dict(kind="ll", values=v2[:, order], lats=lats, lons=lons[order])
    finally:
        ec.codes_release(gid)
        if tmpname:
            Path(tmpname).unlink(missing_ok=True)


def check_fields(f, where):
    """Çok bariz bozuk veriyi (yanlış alan/birim) yayınlamadan yakala."""
    def stat(k):
        a = f[k]
        return a[np.isfinite(a)]
    for k in ("t2m", "u10", "v10"):
        if k not in f or stat(k).size < 0.5 * f[k].size:
            raise ValueError(f"{where}: {k} yok ya da çoğunlukla boş")
    t = stat("t2m")
    if not -70 < float(t.mean()) < 45 or float(t.min()) < -110 or float(t.max()) > 70:
        raise ValueError(f"{where}: t2m aralığı olağandışı (ort {t.mean():.1f}, min {t.min():.1f}, maks {t.max():.1f}) — birim/alan eşlemesi yanlış olabilir")
    for k in ("u10", "v10", "gust"):
        if k in f and stat(k).size and float(np.abs(stat(k)).max()) > 160:
            raise ValueError(f"{where}: {k} aşırı büyük ({np.abs(stat(k)).max():.0f})")
    if "gust" in f and stat("gust").size and float(stat("gust").min()) < -1:
        raise ValueError(f"{where}: gust negatif")


def rate_from_cum(cum):
    """Başlangıçtan beri birikimli alan (mm) -> 'önceki adımdan bu adıma' ortalama hız (mm/sa).
    T+0'da birikim yoktur: ilk aralığın hızı kullanılır."""
    steps = sorted(s for s in cum if s > 0)
    out, prev_s, prev = {}, 0, None
    for s in steps:
        base = prev if prev is not None else 0.0
        out[s] = np.clip((cum[s] - base) / float(s - prev_s), 0, None).astype(np.float32)
        prev_s, prev = s, cum[s]
    if steps:
        out[0] = out[steps[0]]
    return out


# ---------------------------------------------------------------------------
# Yazıcı (build_grib.process ile aynı v3 şeması)
# ---------------------------------------------------------------------------
def write_set(out, cfg, run, steps_fields, now, origin, base, far, near_until):
    """steps_fields: {adım: {alan: 2B dizi}} — diziler o adımın kendi ızgarasında (near: base, far: far) olmalı."""
    out = Path(out)
    entries, total = [], 0
    for s in sorted(steps_fields):
        fields = {k: v for k, v in steps_fields[s].items() if np.isfinite(v).any()}
        if not fields:
            continue
        grid = base if s <= near_until else far
        rows, cols = int(round(180 / grid)) + 1, int(round(360 / grid)) + 1
        for k, arr in fields.items():
            if arr.shape != (rows, cols):
                raise ValueError(f"T+{s} {k}: boyut {arr.shape} != {(rows, cols)}")
        layers = bg.layers_for(fields)
        payload = {
            "version": 3,
            "source": cfg["source"].format(grid=grid),
            "attribution": cfg["attribution"],
            "origin": origin,
            "run": iso(run),
            "validTime": iso(run + dt.timedelta(hours=s)),
            "stepHours": s,
            "global": True,
            "minLat": -90, "minLon": -180, "latStep": grid, "lonStep": grid,
            "rows": rows, "cols": cols,
            "encoding": "int16-le-base64",
            "scale": {key: bg.FIELDS[key][0] for key in fields},
            "units": {key: bg.FIELDS[key][1] for key in fields},
            "supports": [x for x in layers if x in ("temp", "wind")],
            "layers": layers,
            "fields": {key: bg.encode(arr, key) for key, arr in fields.items()},
        }
        rel = f"steps/s{s:03d}.json"
        write_json(out / rel, payload)
        size = (out / rel).stat().st_size
        total += size
        entries.append({"step": s, "valid": payload["validTime"], "file": rel, "grid": grid, "bytes": size,
                        "layers": layers})
    if not entries:
        raise ValueError("hiç adım yazılamadı")
    past = [e for e in entries if dt.datetime.strptime(e["valid"], "%Y-%m-%dT%H:%M:%SZ").replace(
        tzinfo=dt.timezone.utc) <= now]
    cur = past[-1] if past else entries[0]
    used = sorted({k for s in steps_fields.values() for k in s})
    manifest = {
        "version": 3, "model": cfg["id"], "label": cfg["label"], "run": iso(run), "generated": iso(now),
        "origin": origin, "attribution": cfg["attribution"], "current": cur["step"],
        "grids": {"near": base, "far": far, "nearUntilHours": near_until},
        "fields": {key: {"scale": bg.FIELDS[key][0], "unit": bg.FIELDS[key][1]} for key in used},
        "steps": entries,
    }
    write_json(out / "manifest.json", manifest)
    mb = total / 1e6
    log(f"Yazıldı: {len(entries)} adım, toplam {mb:.0f} MB (sıkıştırmasız), güncel adım T+{cur['step']}")
    return manifest, mb


# ---------------------------------------------------------------------------
# NOAA GFS
# ---------------------------------------------------------------------------
def gfs_url(root, run, step):
    d, h = run.strftime("%Y%m%d"), run.strftime("%H")
    return f"{root}/gfs.{d}/{h}/atmos/gfs.t{h}z.pgrb2.0p25.f{step:03d}"


def parse_idx(text):
    """NOAA .idx -> [dict(num, off, var, level, desc, end)]. `end` = sonraki kaydın başlangıcı (sonuncuda None)."""
    recs = []
    for line in text.splitlines():
        p = line.strip().split(":")
        if len(p) < 6:
            continue
        try:
            off = int(p[1])
        except ValueError:
            continue
        recs.append(dict(num=p[0], off=off, var=p[3], level=p[4], desc=p[5]))
    for a, b in zip(recs, recs[1:]):
        a["end"] = b["off"]
    if recs:
        recs[-1]["end"] = None
    return recs


def gfs_pick(recs):
    """İstenen alanların idx kayıtlarını seçer -> {anahtar: kayıt}.
    APCP: 0'dan beri birikimli kayıt ('0-9 hour acc fcst', '0-15 day acc fcst'; kovalı '6-9 ...' değil).
    CSNOW: varsa ortalama kaydı ('ave'), yoksa anlık kayıt."""
    pick, ave = {}, None
    for r in recs:
        v, lv, d = r["var"], r["level"], r["desc"]
        if v == "TMP" and lv == "2 m above ground":
            pick.setdefault("t2m", r)
        elif v == "UGRD" and lv == "10 m above ground":
            pick.setdefault("u10", r)
        elif v == "VGRD" and lv == "10 m above ground":
            pick.setdefault("v10", r)
        elif v == "GUST" and lv == "surface":
            pick.setdefault("gust", r)
        elif v == "CAPE" and lv == "surface":
            pick.setdefault("cape", r)
        elif v == "APCP" and lv == "surface" and d.startswith("0-"):
            pick.setdefault("apcp", r)
        elif v == "CSNOW" and lv == "surface":
            if " ave " in d + " ":
                ave = ave or r
            else:
                pick.setdefault("csnow", r)
    if ave is not None:
        pick["csnow"] = ave
    return pick


def gfs_fetch_step(roots, run, step):
    """-> {anahtar: GRIB iletisi baytları}. Kaynaklar sırayla denenir."""
    last = None
    for name, root in roots:
        base = gfs_url(root, run, step)
        try:
            pick = gfs_pick(parse_idx(bg.http_get(base + ".idx").decode("utf-8", "replace")))
            miss = [k for k in ("t2m", "u10", "v10") if k not in pick]
            if miss:
                raise FileNotFoundError(f"f{step:03d} idx içinde yok: {miss}")
            out = {}
            for key, r in pick.items():
                rng = f"bytes={r['off']}-{r['end'] - 1}" if r["end"] is not None else f"bytes={r['off']}-"
                data = bg.http_get(base, {"Range": rng})
                if r["end"] is not None and len(data) != r["end"] - r["off"]:
                    raise IOError(f"f{step:03d} {key}: {r['end'] - r['off']} bayt beklenirken {len(data)} geldi")
                out[key] = data
            return out
        except Exception as e:
            last = e
            log(f"  [gfs/{name}] f{step:03d}: {e}")
    raise last


def pick_run_gfs(now, roots, last_step):
    for run in candidate_runs6(now):
        ok = [name for name, root in roots if bg.http_ok(gfs_url(root, run, last_step) + ".idx")]
        if ok:
            return run, ok
    return None, []


def gfs_arrays(msgs, lat_t, lon_t):
    out = {}
    for key, buf in msgs.items():
        m = decode_message(buf)
        if m["kind"] != "ll":
            raise ValueError(f"{key}: düzenli enlem-boylam ızgarası bekleniyordu")
        out[key] = bg.regrid(m["values"], m["lats"], m["lons"], lat_t, lon_t)
    return out


def assemble_gfs(raw):
    """raw: {adım: {anahtar: temel ızgarada dizi}} -> {adım: {alan: dizi}}"""
    rain = rate_from_cum({s: r["apcp"] for s, r in raw.items() if "apcp" in r})
    fields = {}
    snow_cum, snow_prev, t_prev = None, 0, None                 # başlangıçtan beri toplam kar (cm) ve önceki adımın 2 m sıcaklığı
    for s, r in sorted(raw.items()):
        f = {"t2m": r["t2m"] - 273.15, "u10": r["u10"], "v10": r["v10"]}
        if "gust" in r:
            f["gust"] = r["gust"]
        if "cape" in r:
            f["cape"] = np.clip(r["cape"], 0, None)
        if s in rain:
            f["rain"] = rain[s]
            if "csnow" in r:                                    # kar oranı (0..1) x yağış hızı; 1 mm su = 1 cm kar (10:1)
                f["snow"] = (rain[s] * np.clip(np.nan_to_num(r["csnow"]), 0, 1)).astype(np.float32)
        if "snow" in f:
            if s == 0:
                snow_cum, snow_prev = np.zeros(f["snow"].shape, np.float32), 0
            else:
                snow_cum = bg.accum_step(snow_cum, f["snow"], snow_prev, s, t_prev, f["t2m"]); snow_prev = s
        t_prev = f["t2m"]
        if snow_cum is not None:
            f["snowacc"] = snow_cum
        fields[s] = f
    return fields


def build_gfs(tmp_out, now, a):
    roots = [(s, GFS_ROOTS[s]) for s in (x.strip() for x in a.sources.split(",")) if s in GFS_ROOTS]
    if not roots:
        raise SystemExit("--sources içinde geçerli GFS kaynağı yok (aws, nomads)")
    steps = [s for s in bg.STEPS_ALL if s <= min(a.max_step, GFS_MAX_STEP)]
    run, avail = pick_run_gfs(now, roots, steps[-1])
    if not run:
        raise SystemExit("GFS: tam bir çalıştırma bulunamadı (kaynaklar kapalı olabilir)")
    roots = [r for r in roots if r[0] in avail]
    log(f"GFS çalıştırması: {iso(run)} (kaynaklar: {', '.join(avail)}), {len(steps)} adım")
    lat_t, lon_t = bg.target_axes(a.grid)

    def work(s):
        try:
            return gfs_fetch_step(roots, run, s), None
        except Exception as e:
            return None, e

    raw, failed, t0 = {}, [], time.time()
    for i, (s, (msgs, err)) in enumerate(prefetch(work, steps, a.workers, a.workers * 2), 1):
        if err is not None:
            failed.append(s)
            log(f"  T+{s} alınamadı: {err}")
            if len(failed) > MAX_FAILED_STEPS:
                raise SystemExit(f"GFS: {len(failed)} adım alınamadı, vazgeçildi")
            continue
        try:
            raw[s] = gfs_arrays(msgs, lat_t, lon_t)
        except Exception as e:
            failed.append(s)
            log(f"  T+{s} çözülemedi: {e!r}")
            if len(failed) > MAX_FAILED_STEPS:
                raise SystemExit(f"GFS: {len(failed)} adım alınamadı, vazgeçildi")
            continue
        if i % 10 == 0 or i == len(steps):
            log(f"  {i}/{len(steps)} adım tamam ({time.time() - t0:.0f} sn)")
    if not raw:
        raise SystemExit("GFS: hiç adım okunamadı")
    fields = assemble_gfs(raw)
    kfar = int(round(a.far_grid / a.grid))
    out = {}
    for s, f in fields.items():
        check_fields(f, f"GFS T+{s}")
        k = 1 if s <= a.near_until else kfar
        out[s] = {key: np.ascontiguousarray(arr[::k, ::k]) for key, arr in f.items()}
    log(f"GFS alanları: { {k: sum(k in f for f in out.values()) for k in ('t2m', 'u10', 'v10', 'gust', 'rain', 'snow', 'cape')} }")
    return write_set(tmp_out, MODELS["gfs"], run, out, now, f"NOAA GFS ({', '.join(avail)})",
                     a.grid, a.far_grid, a.near_until)


# ---------------------------------------------------------------------------
# DWD ICON
# ---------------------------------------------------------------------------
def icon_url(run, step, folder, name):
    # DWD yeni yapı (v1): /weather/nwp/v1/m/icon/p/<DEĞİŞKEN>/r/<UTC çalıştırma>/s/PTnnnH00M.grib2 (sıkıştırmasız)
    stamp = run.strftime("%Y-%m-%dT%H:00")
    return f"{ICON_ROOT}/{name}/r/{stamp}/s/PT{step:03d}H00M.grib2"


def icon_grid_url(run, name):
    stamp = run.strftime("%Y-%m-%dT%H:00")
    return f"{ICON_ROOT}/{name}/r/{stamp}/s/PT000H00M.grib2"


def icon_get(url):
    """bz2 dosyasını indirip açar; yoksa (403/404) None."""
    try:
        data = bg.http_get(url)
    except urllib.error.HTTPError as e:
        if e.code in (403, 404):
            return None
        raise
    return bz2.decompress(data) if data[:3] == b"BZh" else data   # yeni DWD yapısında dosyalar sıkıştırmasız


def icon_fetch_step(run, step):
    out = {}
    for key, folder, name in ICON_VARS:
        buf = icon_get(icon_url(run, step, folder, name))
        if buf is None and key in ICON_REQUIRED:
            raise FileNotFoundError(f"T+{step} {name} yok")
        out[key] = buf
    return out


def pick_run_icon(now):
    for run in candidate_runs6(now):
        last = icon_max_step(run.hour)
        if all(bg.http_ok(icon_url(run, last, f, n)) for f, n in (("t_2m", "T_2M"), ("cape_ml", "CAPE_ML"))):
            return run
    return None


def fill_holes(grid):
    """Kutupta/boş kutularda kalan NaN'ları komşu ortalamasıyla doldurur (boylamda sarmalı)."""
    g = grid.copy()
    for r in (0, -1):                                          # kutup satırı: tek değer
        row = g[r]
        if np.isnan(row).any() and np.isfinite(row).any():
            g[r] = np.nanmean(row)
    for _ in range(6):
        bad = np.isnan(g)
        if not bad.any():
            break
        acc, cnt = np.zeros_like(g), np.zeros_like(g)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                sh = np.roll(np.roll(g, dy, axis=0), dx, axis=1)
                if dy == 1:
                    sh[0] = np.nan
                elif dy == -1:
                    sh[-1] = np.nan
                ok = np.isfinite(sh)
                acc += np.where(ok, sh, 0.0)
                cnt += ok
        fill = np.where(cnt > 0, acc / np.maximum(cnt, 1), np.nan)
        g = np.where(bad, fill, g)
    for r in np.where(np.isnan(g).any(axis=1))[0]:               # kutuplara yakın uzun boş diziler: satır ortalaması
        row = g[r]
        if np.isfinite(row).any():
            row[np.isnan(row)] = np.nanmean(row)
        else:
            g[r] = np.nanmean(g[max(r - 1, 0)]) if np.isfinite(g[max(r - 1, 0)]).any() else 0.0
    return g


class Binner:
    """Düzensiz (icosahedral) hücre merkezlerini g° düzenli ızgaraya kutu ortalamasıyla oturtur.
    Her hedef düğüm, çevresindeki g°×g° kutuya düşen ICON hücrelerinin ortalamasını alır."""

    def __init__(self, clat, clon, g):
        self.g = g
        lat_t, lon_t = bg.target_axes(g)
        self.nlat, self.nlon = len(lat_t), len(lon_t) - 1          # 180° sütunu = -180° sütunu
        ilat = np.clip(np.rint((clat + 90.0) / g).astype(np.int64), 0, self.nlat - 1)
        ilon = np.rint(((clon + 180.0) % 360.0) / g).astype(np.int64) % self.nlon
        self.flat = ilat * self.nlon + ilon
        self.n = self.nlat * self.nlon
        self.cells = len(clat)

    def __call__(self, values):
        v = np.asarray(values, dtype=np.float64)
        if v.size != self.cells:
            raise ValueError(f"hücre sayısı uyuşmuyor ({v.size} != {self.cells})")
        ok = np.isfinite(v)
        if ok.all():
            s = np.bincount(self.flat, weights=v, minlength=self.n)
            c = np.bincount(self.flat, minlength=self.n)
        else:
            s = np.bincount(self.flat[ok], weights=v[ok], minlength=self.n)
            c = np.bincount(self.flat[ok], minlength=self.n)
        with np.errstate(invalid="ignore", divide="ignore"):
            m = np.where(c > 0, s / np.maximum(c, 1), np.nan).reshape(self.nlat, self.nlon)
        m = fill_holes(m)
        return np.concatenate([m, m[:, :1]], axis=1).astype(np.float32)


def icon_cell_coords(run):
    """CLAT/CLON -> (enlem, boylam) derece. DWD dosyalarında birim derece ya da radyan olabilir: otomatik tanınır."""
    out = {}
    for name in ("CLAT", "CLON"):
        buf = icon_get(icon_grid_url(run, name))
        if buf is None:
            raise FileNotFoundError(f"ICON {name} dosyası yok")
        m = decode_message(buf)
        if m["kind"] != "unstructured":
            raise ValueError(f"ICON {name}: yapısız ızgara bekleniyordu")
        out[name] = m["values"].astype(np.float64)
    clat, clon = out["CLAT"], out["CLON"]
    if clat.size != clon.size:
        raise ValueError("CLAT/CLON boyutları farklı")
    if np.nanmax(np.abs(clat)) <= 1.6:                           # radyan
        clat, clon = np.degrees(clat), np.degrees(clon)
        log("  ICON hücre koordinatları radyan -> derece çevrildi")
    if np.nanmax(np.abs(clat)) > 90.5 or np.nanmax(np.abs(clon)) > 360.5:
        raise ValueError("ICON hücre koordinatları geçersiz")
    return clat, clon


def build_icon(tmp_out, now, a):
    run = pick_run_icon(now)
    if not run:
        raise SystemExit("ICON: tam bir çalıştırma bulunamadı (kaynak kapalı olabilir)")
    last = min(a.max_step, icon_max_step(run.hour))
    steps = [s for s in bg.STEPS_ALL if s <= last]
    log(f"ICON çalıştırması: {iso(run)}, {len(steps)} adım (en uzak T+{steps[-1]})")
    clat, clon = icon_cell_coords(run)
    log(f"  ICON hücre sayısı: {clat.size}")
    binners = {a.grid: Binner(clat, clon, a.grid)}
    if a.far_grid != a.grid:
        binners[a.far_grid] = Binner(clat, clon, a.far_grid)

    def work(s):
        try:
            return icon_fetch_step(run, s), None
        except Exception as e:
            return None, e

    fields, failed, t0 = {}, [], time.time()
    prev_s, prev_tot, prev_snow = 0, None, None
    eff_cum, eff_prev_sn, eff_prev_t = None, None, None             # sıcaklığa göre ağırlıklı toplam kar (ham çözünürlükte)
    for i, (s, (bufs, err)) in enumerate(prefetch(work, steps, a.workers, a.workers + 2), 1):
        if err is not None:
            failed.append(s)
            log(f"  T+{s} alınamadı: {err}")
            if len(failed) > MAX_FAILED_STEPS:
                raise SystemExit(f"ICON: {len(failed)} adım alınamadı, vazgeçildi")
            continue
        try:
            raw = {}
            for key, buf in bufs.items():
                if buf is None:
                    continue
                try:
                    m = decode_message(buf)
                    if m["kind"] != "unstructured" or m["values"].size != clat.size:
                        raise ValueError("beklenen ICON ızgarası değil")
                    raw[key] = m["values"]
                except Exception as e:
                    if key in ICON_REQUIRED:
                        raise
                    log(f"  T+{s} {key} atlandı: {e}")
            b = binners[a.grid if s <= a.near_until else a.far_grid]
            f = {"t2m": b(raw["t2m"]) - 273.15, "u10": b(raw["u10"]), "v10": b(raw["v10"])}
            if "gust" in raw:
                f["gust"] = b(raw["gust"])
            if "cape" in raw:
                f["cape"] = b(np.clip(raw["cape"], 0, None))
            tot = raw.get("tot")
            snow = None
            if "sgsp" in raw or "scon" in raw:
                snow = (np.nan_to_num(raw.get("sgsp", 0.0)) + np.nan_to_num(raw.get("scon", 0.0))).astype(np.float32)
            if s == 0:
                prev_s = 0
                prev_tot = tot if tot is not None else np.zeros_like(raw["t2m"])
                prev_snow = snow if snow is not None else np.zeros_like(raw["t2m"])
            else:
                if prev_tot is None:                              # T+0 dosyası alınamadıysa birikim 0'dan başlar
                    prev_tot = np.zeros_like(raw["t2m"])
                    prev_snow = np.zeros_like(raw["t2m"])
                if tot is not None:
                    f["rain"] = b(np.clip((tot - prev_tot) / float(s - prev_s), 0, None))
                    if snow is not None:
                        f["snow"] = b(np.clip((snow - prev_snow) / float(s - prev_s), 0, None))
                    prev_s, prev_tot = s, tot
                    prev_snow = snow if snow is not None else prev_snow
            if snow is not None:                                  # ICON birikimli kar (mm su = cm kar): artışlar ılık havada azaltılır (bkz. bg.snow_warm_factor)
                sn = np.nan_to_num(snow).astype(np.float32)
                t_raw = raw["t2m"] - 273.15
                inc = np.clip(sn - (eff_prev_sn if eff_prev_sn is not None else 0.0), 0, None) * bg.snow_warm_factor(eff_prev_t, t_raw)
                eff_cum = inc.astype(np.float32) if eff_cum is None else (eff_cum + inc).astype(np.float32)
                eff_prev_sn, eff_prev_t = sn, t_raw
                f["snowacc"] = b(np.clip(eff_cum, 0, None))
            check_fields(f, f"ICON T+{s}")
            fields[s] = f
        except Exception as e:
            failed.append(s)
            log(f"  T+{s} işlenemedi: {e!r}")
            if len(failed) > MAX_FAILED_STEPS:
                raise SystemExit(f"ICON: {len(failed)} adım alınamadı, vazgeçildi")
            continue
        if i % 5 == 0 or i == len(steps):
            log(f"  {i}/{len(steps)} adım tamam ({time.time() - t0:.0f} sn)")
    if not fields:
        raise SystemExit("ICON: hiç adım okunamadı")
    # T+0'da birikim ve VMAX yok: ilk aralığın değerini kullan (aynı ızgarada olmaları şartıyla)
    if 0 in fields:
        later = sorted(s for s in fields if s > 0)
        for key in ("rain", "snow", "gust"):
            if key not in fields[0]:
                src = next((s for s in later if key in fields[s] and fields[s][key].shape == fields[0]["t2m"].shape), None)
                if src is not None:
                    fields[0][key] = fields[src][key]
    log(f"ICON alanları: { {k: sum(k in f for f in fields.values()) for k in ('t2m', 'u10', 'v10', 'gust', 'rain', 'snow', 'cape')} }")
    return write_set(tmp_out, MODELS["icon"], run, fields, now, "DWD open data", a.grid, a.far_grid, a.near_until)


# ---------------------------------------------------------------------------
# Plan, boyut koruması, ana akış
# ---------------------------------------------------------------------------
def dir_mb(path):
    return sum(p.stat().st_size for p in Path(path).rglob("*") if p.is_file()) / 1e6


def latest_run(model, now, a):
    if model == "gfs":
        roots = [(s, GFS_ROOTS[s]) for s in (x.strip() for x in a.sources.split(",")) if s in GFS_ROOTS]
        run, _ = pick_run_gfs(now, roots, GFS_MAX_STEP)
        return run
    return pick_run_icon(now)


def do_plan(a, now):
    res = {}
    for model in ("gfs", "icon"):
        run, dep = None, None
        try:
            run = latest_run(model, now, a)
        except Exception as e:
            log(f"[{model}] çalıştırma aranırken hata: {e}")
        if a.deployed_base:
            dep = bg.deployed_run(f"{a.deployed_base.rstrip('/')}/{model}/manifest.json")
        new = bool(run) and (a.force or dep != iso(run))
        log(f"[{model}] en yeni: {iso(run) if run else 'yok'} | yayında: {dep or 'yok'} | yeni: {new}")
        res[model] = (run, new)
    bg.gh_output(gfs_run=iso(res["gfs"][0]) if res["gfs"][0] else "",
                 icon_run=iso(res["icon"][0]) if res["icon"][0] else "",
                 extra_new=str(any(v[1] for v in res.values())).lower())
    return 0


def parse(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--plan", action="store_true", help="yalnızca hangi modelin yeni çalıştırması var, onu yaz")
    ap.add_argument("--deployed-base", help="yayındaki sitenin kökü (…/gakmaps-data); gfs/manifest.json, icon/manifest.json okunur")
    ap.add_argument("--force", action="store_true", help="--plan: aynı run olsa da yeni say")
    ap.add_argument("--model", choices=sorted(MODELS), help="üretilecek model")
    ap.add_argument("--out", help="çıktı klasörü (örn. site/gfs)")
    ap.add_argument("--site-root", help="boyut koruması için sitenin kökü (örn. site)")
    ap.add_argument("--max-site-mb", type=float, default=850, help="site bu boyutu aşarsa bu modeli yayınlama")
    ap.add_argument("--sources", default="aws,nomads", help="GFS kaynakları, öncelik sırasıyla")
    ap.add_argument("--grid", type=float, default=0.5, help="yakın adımlar için ızgara aralığı (derece)")
    ap.add_argument("--far-grid", type=float, default=1.0, help="uzak adımlar için aralık")
    ap.add_argument("--near-until", type=int, default=72, help="bu saate kadar --grid kullan")
    ap.add_argument("--max-step", type=int, default=360, help="en uzak tahmin saati (deneme için)")
    ap.add_argument("--workers", type=int, default=6, help="paralel indirme sayısı")
    ap.add_argument("--now", help="deneme için ISO zaman (varsayılan: şimdi)")
    return ap.parse_args(argv)


def main(argv=None):
    a = parse(argv)
    now = (dt.datetime.fromisoformat(a.now.replace("Z", "+00:00")) if a.now else dt.datetime.now(dt.timezone.utc))
    if a.plan:
        return do_plan(a, now)
    if not a.model or not a.out:
        raise SystemExit("--model ve --out gerekli (ya da --plan)")
    if far_bad(a):
        raise SystemExit("--far-grid, --grid'in tam katı olmalı (örn. 0.5 ve 1.0)")
    out = Path(a.out)
    work = Path(tempfile.mkdtemp(prefix=f"gak{a.model}_"))
    try:
        t0 = time.time()
        manifest, mb = (build_gfs if a.model == "gfs" else build_icon)(work / "set", now, a)
        if a.site_root:
            cur = dir_mb(a.site_root) - (dir_mb(out) if out.exists() else 0)
            if cur + mb > a.max_site_mb:
                raise SystemExit(f"{a.model}: site {cur + mb:.0f} MB olacak > {a.max_site_mb:.0f} MB — yayınlanmadı "
                                 f"(--near-until/--grid ile küçült)")
        if out.exists():
            shutil.rmtree(out)
        out.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(work / "set"), str(out))
        log(f"[{a.model}] tamam: {out} ({time.time() - t0:.0f} sn)")
        bg.gh_output(**{f"{a.model}_run": manifest["run"]})
        return 0
    except SystemExit as e:
        log(f"[{a.model}] başarısız: {e}")
        return 1
    except Exception as e:
        log(f"[{a.model}] başarısız: {e!r}")
        traceback.print_exc()
        return 1
    finally:
        shutil.rmtree(work, ignore_errors=True)


def far_bad(a):
    r = a.far_grid / a.grid
    return a.far_grid < a.grid or abs(r - round(r)) > 1e-9


if __name__ == "__main__":
    sys.exit(main())
