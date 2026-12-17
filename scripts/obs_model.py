#!/usr/bin/env python3
"""GakMaps bagimsiz kisa vade modeli (0-6 saat): gozlem analizi + uydu hareketi ile ilerletme.

Girdi : obs_collect.py ciktisi (klasor): metar.json, metar_hist.json, buoy.json, sat/*.npz
Cikti : <klasor>/model/<bolge>.npz, <klasor>/model/meta.json, <klasor>/model/verify.json,
        <klasor>/model/preview_<bolge>.png

Fizik cekirdegi (iki boyutlu):
  1) Barnes nesnel analizi: istasyon/samandira olcumlerinden 0.25 derece izgarada T(deniz seviyesi),
     basinc, ruzgar.
  2) Uydu IR karelerinden optik akis -> bulut hareket ruzgari (m/s), guven agirlikli yumusatma.
  3) Yari-Lagrange adveksiyonu: bulut parlakligi yerel akisla, yuzey alanlari yumusatilmis yonlendirme
     akisiyla ilerletilir.
  4) Dogrulama: gecmis saatlerde ayni yontem calistirilir, gercek olcumle ve "kalicilik" (degisim yok)
     ile karsilastirilir.
Termodinamik, gunluk dongu ve yagis yok: bunlar eklenmedi.
"""
import datetime as dt
import glob
import json
import os
import re
import sys

import cv2
import numpy as np

D = sys.argv[1] if len(sys.argv) > 1 else "obs_out"
MD = os.path.join(D, "model")
os.makedirs(MD, exist_ok=True)
REGIONS = {"gkw": (34, 71, -25, 45), "gkwme": (12, 56, -18, 95)}
DG = 0.25
KM = 111.32
LAPSE = 0.0065  # K/m
HMAX = 6
UTC = dt.timezone.utc


# ---------------------------------------------------------------- yardimcilar
def sat_tags(region):
    t = set()
    for f in glob.glob(os.path.join(D, "sat", region + "_*.npz")):
        m = re.search(r"_(\d{10})\.npz$", f)
        if m:
            t.add(m.group(1))
    return sorted(t)


def tag_dt(tag):
    return dt.datetime.strptime(tag, "%Y%m%d%H").replace(tzinfo=UTC)


def dt_tag(d):
    return d.strftime("%Y%m%d%H")


def load_sat(region, tag):
    z = np.load(os.path.join(D, "sat", "%s_%s.npz" % (region, tag)))
    return z["d"], z["lat"], z["lon"]


def metres_per_px(lat, lon):
    dlon = float(np.median(np.diff(lon)))
    mx = dlon * KM * 1000.0 * np.cos(np.radians(lat))
    my = np.abs(np.gradient(lat)) * KM * 1000.0
    return mx.astype(np.float32), my.astype(np.float32)


def cloud_flow(a, b, lat, lon):
    """a -> b (1 saat). Donus: yerel akis px/saat (fx, fy), guven agirligi, yonlendirme (u,v m/s)."""
    fl = cv2.calcOpticalFlowFarneback(a, b, None, 0.5, 4, 25, 5, 7, 1.5, 0)
    gb = cv2.GaussianBlur(b, (0, 0), 1.5).astype(np.float32)
    gm = np.hypot(cv2.Sobel(gb, cv2.CV_32F, 1, 0), cv2.Sobel(gb, cv2.CV_32F, 0, 1))
    gm = cv2.GaussianBlur(gm, (0, 0), 3)
    w = gm / (gm + np.median(gm) + 1e-6)
    sig = 25
    ws = cv2.GaussianBlur(w, (0, 0), sig)
    su = cv2.GaussianBlur(fl[..., 0] * w, (0, 0), sig) / (ws + 1e-6)
    sv = cv2.GaussianBlur(fl[..., 1] * w, (0, 0), sig) / (ws + 1e-6)
    ok = ws > 0.02
    su, sv = np.where(ok, su, 0), np.where(ok, sv, 0)
    mx, my = metres_per_px(lat, lon)
    u = su * mx[:, None] / 3600.0
    v = -sv * my[:, None] / 3600.0  # satir artisi = guney
    return fl, w, u.astype(np.float32), v.astype(np.float32)


def warp(img, fl, hours, interp=cv2.INTER_LINEAR):
    """Yerel akisla (px/saat) hours saat ilerlet."""
    h, w = img.shape
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    cur = img.astype(np.float32)
    out = [cur]
    fls = cv2.GaussianBlur(fl[..., 0], (0, 0), 4), cv2.GaussianBlur(fl[..., 1], (0, 0), 4)
    for _ in range(hours):
        cur = cv2.remap(cur, gx - fls[0], gy - fls[1], interp, borderMode=cv2.BORDER_REPLICATE)
        out.append(cur)
    return out  # [t0, t0+1, ...]


# ---------------------------------------------------------------- Barnes analizi
def barnes(slat, slon, val, glat, glon, L=250.0, gamma=0.3):
    slat, slon, val = map(lambda x: np.asarray(x, np.float64), (slat, slon, val))
    gy, gx = np.meshgrid(glat, glon, indexing="ij")
    P = gy.size
    gyf, gxf = gy.ravel(), gx.ravel()

    def d2(la1, lo1, la2, lo2):
        x = (lo1[:, None] - lo2[None, :]) * np.cos(np.radians((la1[:, None] + la2[None, :]) / 2)) * KM
        y = (la1[:, None] - la2[None, :]) * KM
        return x * x + y * y

    # istasyonlarda birinci gecis
    ds = d2(slat, slon, slat, slon)
    w1s = np.exp(-ds / (2 * L * L))
    f1s = (w1s @ val) / w1s.sum(1)
    L2 = L * np.sqrt(gamma)
    F = np.empty(P)
    cov = np.empty(P)
    for i in range(0, P, 4000):
        sl = slice(i, i + 4000)
        dd = d2(gyf[sl], gxf[sl], slat, slon)
        w1 = np.exp(-dd / (2 * L * L))
        sw = w1.sum(1) + 1e-12
        f1 = (w1 @ val) / sw
        w2 = np.exp(-dd / (2 * L2 * L2))
        corr = (w2 @ (val - f1s)) / (w2.sum(1) + 1e-12)
        F[sl] = f1 + corr
        cov[sl] = sw
    F = F.reshape(gy.shape)
    cov = cov.reshape(gy.shape)
    F[cov < 0.3] = np.nan
    return F.astype(np.float32)


def collect_stations(rows, t0, tol_s=1800):
    """rows: [id,t,lat,lon,elev,temp,wdir,ws,slp] -> t0 (epoch) civarindaki en yakin rapor / istasyon."""
    best = {}
    for r in rows:
        k, t = r[0], r[1]
        if t is None or r[2] is None or r[3] is None:
            continue
        dd = abs(t - t0)
        if dd <= tol_s and (k not in best or dd < best[k][0]):
            best[k] = (dd, r)
    return [v[1] for v in best.values()]


def qc(rows):
    out = {"temp": [], "slp": [], "u": [], "v": []}
    for r in rows:
        k, t, la, lo, el, T, wd, ws, slp = r
        if T is not None and -60 < T < 55:
            out["temp"].append((la, lo, T + LAPSE * (el or 0.0)))
        if slp is not None and 940 < slp < 1070:
            out["slp"].append((la, lo, slp))
        if ws is not None and 0 <= ws < 60 and (wd is not None or ws == 0):
            th = np.radians(wd or 0.0)
            out["u"].append((la, lo, -ws * np.sin(th)))
            out["v"].append((la, lo, -ws * np.cos(th)))
    return out


def analyse(rows, glat, glon):
    q = qc(rows)
    res = {}
    for k, lst in q.items():
        if len(lst) < 8:
            res[k] = None
            continue
        a = np.array(lst)
        res[k] = barnes(a[:, 0], a[:, 1], a[:, 2], glat, glon)
    return res, q


# ---------------------------------------------------------------- yuzey ilerletme
def to_grid(field, lat, lon, glat, glon):
    xi = np.interp(glon, lon, np.arange(len(lon))).astype(np.float32)
    yi = np.interp(glat, lat[::-1], np.arange(len(lat))[::-1]).astype(np.float32)
    mx, my = np.meshgrid(xi, yi)
    return cv2.remap(field.astype(np.float32), mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)


def advect_surface(F, su, sv, glat, hours):
    """F: (ny,nx) NaN'li alan, su/sv: m/s yonlendirme. Dondurur [t0..t0+hours]."""
    ny, nx = F.shape
    ix, iy = np.meshgrid(np.arange(nx, dtype=np.float32), np.arange(ny, dtype=np.float32))
    cosl = np.cos(np.radians(glat))[:, None]
    dlon = su * 3600.0 / (KM * 1000.0 * cosl) / DG
    dlat = sv * 3600.0 / (KM * 1000.0) / DG
    m = np.isfinite(F)
    fill = float(np.nanmean(F)) if m.any() else 0.0
    cur = np.where(m, F, fill).astype(np.float32)
    cm = m.astype(np.float32)
    out = [np.where(m, cur, np.nan)]
    for _ in range(hours):
        cur = cv2.remap(cur, ix - dlon.astype(np.float32), iy - dlat.astype(np.float32), cv2.INTER_LINEAR,
                        borderMode=cv2.BORDER_REPLICATE)
        cm = cv2.remap(cm, ix - dlon.astype(np.float32), iy - dlat.astype(np.float32), cv2.INTER_LINEAR,
                       borderMode=cv2.BORDER_REPLICATE)
        out.append(np.where(cm > 0.9, cur, np.nan))
    return out


def sample(F, glat, glon, la, lo):
    fy = (la - glat[0]) / DG
    fx = (lo - glon[0]) / DG
    ok = (fy >= 0) & (fy <= len(glat) - 1) & (fx >= 0) & (fx <= len(glon) - 1)
    y0 = np.clip(np.floor(fy).astype(int), 0, len(glat) - 2)
    x0 = np.clip(np.floor(fx).astype(int), 0, len(glon) - 2)
    wy, wx = fy - y0, fx - x0
    v = (F[y0, x0] * (1 - wy) * (1 - wx) + F[y0, x0 + 1] * (1 - wy) * wx +
         F[y0 + 1, x0] * wy * (1 - wx) + F[y0 + 1, x0 + 1] * wy * wx)
    return np.where(ok, v, np.nan)


# ---------------------------------------------------------------- dogrulama
def verify(region, hist, tags, glat, glon):
    """T0 = son uydu saati - 4 saat. Uydu ve gozlem T0+1..T0+4 ile karsilastirilir."""
    out = {"region": region}
    if len(tags) < 6:
        out["skipped"] = "yetersiz uydu saati (%d)" % len(tags)
        return out
    tl = [tag_dt(t) for t in tags]
    # ardisik saat dizisi kur
    last = tl[-1]
    H = 4
    t0 = last - dt.timedelta(hours=H)
    need = [t0 - dt.timedelta(hours=1)] + [t0 + dt.timedelta(hours=h) for h in range(0, H + 1)]
    if any(dt_tag(x) not in tags for x in need):
        out["skipped"] = "ardisik uydu kareleri eksik"
        return out
    frames = {dt_tag(x): load_sat(region, dt_tag(x)) for x in need}
    a, lat, lon = frames[dt_tag(need[0])]
    b = frames[dt_tag(need[1])][0]
    fl, w, u, v = cloud_flow(a, b, lat, lon)
    seq = warp(b, fl, H)
    cl = {}
    for h in range(1, H + 1):
        truth = frames[dt_tag(t0 + dt.timedelta(hours=h))][0].astype(np.float32)
        cl[str(h)] = {"mae_persist": round(float(np.abs(b.astype(np.float32) - truth).mean()), 2),
                      "mae_advect": round(float(np.abs(seq[h] - truth).mean()), 2)}
    out["cloud"] = cl
    # yuzey
    t0e = t0.timestamp()
    an, _ = analyse(collect_stations(hist, t0e), glat, glon)
    su = to_grid(u, lat, lon, glat, glon)
    sv = to_grid(v, lat, lon, glat, glon)
    names = {"temp": 5, "slp": 8, "u": None, "v": None}
    sf = {}
    for k, F in an.items():
        if F is not None:
            sf[k] = advect_surface(F, su, sv, glat, H)
    res = {}
    for h in range(1, H + 1):
        tgt = collect_stations(hist, t0e + 3600 * h, 1500)
        q = qc(tgt)
        rh = {}
        for k, lst in q.items():
            if k not in sf or len(lst) < 8:
                continue
            x = np.array(lst)
            obs = x[:, 2]
            p = sample(sf[k][0], glat, glon, x[:, 0], x[:, 1])
            m = sample(sf[k][h], glat, glon, x[:, 0], x[:, 1])
            ok = np.isfinite(p) & np.isfinite(m)
            if ok.sum() < 8:
                continue
            rh[k] = {"n": int(ok.sum()),
                     "rmse_persist": round(float(np.sqrt(np.mean((p[ok] - obs[ok]) ** 2))), 3),
                     "rmse_advect": round(float(np.sqrt(np.mean((m[ok] - obs[ok]) ** 2))), 3)}
        res[str(h)] = rh
    out["surface"] = res
    out["t0"] = t0.strftime("%Y-%m-%dT%HZ")
    return out


# ---------------------------------------------------------------- isletme
def operational(region, bbox, rows, tags, glat, glon):
    if len(tags) < 2:
        return None, "yetersiz uydu"
    # son ardisik cift
    pair = None
    for i in range(len(tags) - 1, 0, -1):
        if tag_dt(tags[i]) - tag_dt(tags[i - 1]) == dt.timedelta(hours=1):
            pair = (tags[i - 1], tags[i])
            break
    if not pair:
        return None, "ardisik uydu cifti yok"
    a, lat, lon = load_sat(region, pair[0])
    b = load_sat(region, pair[1])[0]
    fl, w, u, v = cloud_flow(a, b, lat, lon)
    seq = warp(b, fl, HMAX + 1)  # son uydu saati + 0..7
    cloud = np.clip(np.stack(seq), 0, 255).astype(np.uint8)
    # son rapor zamani
    ts = sorted(r[1] for r in rows if r[1])
    tnow = ts[-1]
    base = int(round(tnow / 3600.0)) * 3600
    an, q = analyse(collect_stations(rows, base, 2700), glat, glon)
    su = to_grid(u, lat, lon, glat, glon)
    sv = to_grid(v, lat, lon, glat, glon)
    surf = {}
    for k, F in an.items():
        if F is not None:
            surf[k] = np.stack(advect_surface(F, su, sv, glat, HMAX))
    return {"cloud": cloud, "lat": lat, "lon": lon, "surf": surf, "su": su, "sv": sv, "base": base,
            "sat_last": pair[1], "flow_px_med": float(np.median(np.hypot(fl[..., 0], fl[..., 1]))),
            "n_obs": {k: len(v_) for k, v_ in q.items()}}, None


def preview(region, res, path):
    c0 = res["cloud"][0]
    c6 = res["cloud"][-1]
    rowsn, colsn = c0.shape
    sc = 700.0 / colsn
    def sm(x):
        return cv2.resize(x, (int(colsn * sc), int(rowsn * sc)), interpolation=cv2.INTER_AREA)
    t = res["surf"].get("temp")
    if t is not None:
        tt = np.nan_to_num(t[0], nan=np.nanmean(t[0]))
        tt = ((tt - np.nanmin(t[0])) / (np.ptp(t[0][np.isfinite(t[0])]) + 1e-6) * 255).astype(np.uint8)
        tt = cv2.resize(cv2.flip(tt, 0), (int(colsn * sc), int(rowsn * sc)))
        tp = cv2.applyColorMap(tt, cv2.COLORMAP_TURBO)
    else:
        tp = np.zeros((int(rowsn * sc), int(colsn * sc), 3), np.uint8)
    img = np.hstack([cv2.cvtColor(sm(c0), cv2.COLOR_GRAY2BGR), cv2.cvtColor(sm(c6), cv2.COLOR_GRAY2BGR), tp])
    cv2.imwrite(path, img)


def main():
    hist = json.load(open(os.path.join(D, "metar_hist.json")))
    meta = {"run": dt.datetime.now(UTC).strftime("%Y-%m-%dT%H:%MZ"), "regions": {}}
    ver = {}
    for region, (la0, la1, lo0, lo1) in REGIONS.items():
        glat = np.arange(la0, la1 + 1e-6, DG, dtype=np.float32)
        glon = np.arange(lo0, lo1 + 1e-6, DG, dtype=np.float32)
        tags = sat_tags(region)
        try:
            ver[region] = verify(region, hist, tags, glat, glon)
        except Exception as e:  # noqa: BLE001
            ver[region] = {"error": repr(e)}
        res, err = operational(region, (la0, la1, lo0, lo1), hist, tags, glat, glon)
        if res is None:
            meta["regions"][region] = {"error": err}
            continue
        arrs = {"lat": glat, "lon": glon, "sat_lat": res["lat"], "sat_lon": res["lon"], "cloud": res["cloud"],
                "steer_u": res["su"].astype(np.float16), "steer_v": res["sv"].astype(np.float16)}
        for k, v in res["surf"].items():
            arrs[{"temp": "temp_sl", "slp": "slp", "u": "u10", "v": "v10"}[k]] = v.astype(np.float16)
        np.savez_compressed(os.path.join(MD, region + ".npz"), **arrs)
        preview(region, res, os.path.join(MD, "preview_%s.png" % region))
        meta["regions"][region] = {
            "base_utc": dt.datetime.fromtimestamp(res["base"], UTC).strftime("%Y-%m-%dT%H:%MZ"),
            "cloud_t0_utc": tag_dt(res["sat_last"]).strftime("%Y-%m-%dT%H:%MZ"),
            "cloud_frames": int(res["cloud"].shape[0]), "surface_frames": HMAX + 1, "grid_deg": DG,
            "flow_px_per_h_median": round(res["flow_px_med"], 2), "n_obs": res["n_obs"]}
    meta["note"] = ("Yalniz kisa vade (0-6 sa). Sicaklik deniz seviyesine indirgenmis (arazi yuksekligi yok). "
                    "Termodinamik, gunluk dongu ve yagis yok.")
    json.dump(meta, open(os.path.join(MD, "meta.json"), "w"), indent=1)
    json.dump(ver, open(os.path.join(MD, "verify.json"), "w"), indent=1)
    print(json.dumps(meta, indent=1))
    print(json.dumps(ver, indent=1))


if __name__ == "__main__":
    main()
