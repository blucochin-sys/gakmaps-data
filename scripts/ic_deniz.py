# -*- coding: utf-8 -*-
"""
Kapalı denizlerin yüzey akıntısı (Hazar, Azak): küresel okyanus modelleri bu denizleri çözmüyor.

Rüzgârla sürülen iki boyutlu sığ su modeli (Coriolis, su seviyesi eğimi, dip sürtünmesi) + yüzeydeki Ekman kayması.
Derinlik: Terrain Tiles (ETOPO1, kamu malı). Rüzgâr: ECMWF IFS 0,25°. Yoğunluk kaynaklı sürekli akıntılar hesaba katılmaz.
"""
import io
import subprocess
import sys
import time

import numpy as np

KARO = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/6/%d/%d.png"
# ad: enlem alt/üst, boylam batı/doğu, ızgara (derece), su seviyesi (m), içinden başlanacak nokta
DENIZ = {
    "hazar": dict(kutu=(36.4, 47.4, 46.4, 55.0), g=.1, sev=-28.5, ic=(41.8, 50.5), disla=[(40.6, 42.4, 52.75, 55.0)]),        # Garabogazköl hariç
    "azak": dict(kutu=(45.2, 47.4, 34.7, 39.5), g=.05, sev=0.0, ic=(46.0, 36.8), disla=[(44.0, 45.42, 34.0, 40.0)]),
}


def _karo(getir, kutu):
    try:
        from PIL import Image
    except ImportError:
        subprocess.run([sys.executable, "-m", "pip", "install", "-q", "pillow"], check=True, timeout=200)
        from PIL import Image
    la0, la1, lo0, lo1 = kutu
    X = lambda lo: (lo + 180) / 360 * 64 * 256
    Y = lambda la: (1 - np.log(np.tan(np.pi / 4 + np.radians(la) / 2)) / np.pi) / 2 * 64 * 256
    x0, x1, y0, y1 = int(X(lo0)) // 256, int(X(lo1)) // 256, int(Y(la1)) // 256, int(Y(la0)) // 256
    M = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            a = np.asarray(Image.open(io.BytesIO(getir(KARO % (x, y)))).convert("RGB"), np.float32)
            M[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    return M, lambda lo: X(lo) - x0 * 256, lambda la: Y(la) - y0 * 256


def derinlik(getir, d):
    """-> (enlem, boylam, derinlik m; kara 0). Yalnız başlangıç noktasına bağlı su."""
    la0, la1, lo0, lo1 = d["kutu"]
    lat, lon = np.arange(la0, la1 + 1e-6, d["g"]), np.arange(lo0, lo1 + 1e-6, d["g"])
    M, X, Y = _karo(getir, d["kutu"])
    H = np.zeros((len(lat), len(lon)), np.float32)
    for i, a in enumerate(lat):
        for j, b in enumerate(lon):
            p = M[max(0, int(Y(a + d["g"] / 2))):int(Y(a - d["g"] / 2)) + 1, max(0, int(X(b - d["g"] / 2))):int(X(b + d["g"] / 2)) + 1]
            s = d["sev"] - p
            if (s > .5).mean() >= .5:
                H[i, j] = max(2.0, float(s[s > .5].mean()))
    for a0, a1, b0, b1 in d["disla"]:
        H[np.ix_((lat >= a0) & (lat <= a1), (lon >= b0) & (lon <= b1))] = 0
    W = np.zeros_like(H, bool)
    yig = [(int(round((d["ic"][0] - la0) / d["g"])), int(round((d["ic"][1] - lo0) / d["g"])))]
    while yig:
        i, j = yig.pop()
        if 0 <= i < H.shape[0] and 0 <= j < H.shape[1] and H[i, j] > 0 and not W[i, j]:
            W[i, j] = True
            yig += [(i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)]
    return lat, lon, np.where(W, H, 0)


def kos(lat, lon, H, ruz, adimlar, isin=60):
    """ruz(saat) -> (u10, v10) bu ızgarada, m/s. -> {adım: (us, vs)} yüzey akıntısı m/s, kara NaN."""
    g, R = 9.81, 6.371e6
    su = H > 0
    dy = R * np.radians(lat[1] - lat[0])
    dx = dy * np.cos(np.radians(lat))[:, None]
    f = 2 * 7.292e-5 * np.sin(np.radians(lat))[:, None]
    hb = np.minimum(H, 400.0)                                                   # derin çukurda dalga hızı adımı küçültmesin; yüzey akıntısını etkilemez
    dt = 3600.0 / np.ceil(3600.0 / (.55 * dx.min() / (np.sqrt(g * hb.max()) * 1.4143)))
    # C ızgarası: u doğu yüzünde (i, j+1/2), v kuzey yüzünde (i+1/2, j)
    mu = np.zeros_like(su); mu[:, :-1] = su[:, :-1] & su[:, 1:]
    mv = np.zeros_like(su); mv[:-1] = su[:-1] & su[1:]
    hu = np.ones_like(H); hu[:, :-1] = np.maximum(1, .5 * (hb[:, :-1] + hb[:, 1:]))
    hv = np.ones_like(H); hv[:-1] = np.maximum(1, .5 * (hb[:-1] + hb[1:]))
    u = np.zeros(H.shape); v = np.zeros(H.shape); e = np.zeros(H.shape)
    dxv = R * np.radians(lat[1] - lat[0]) * np.cos(np.radians(lat + .5 * (lat[1] - lat[0])))[:, None]
    don = np.radians(45.0) * np.tanh(H / 25.0)                                   # Ekman sapması: sığda rüzgâr yönünde, derinde 45° sağa
    cikti, n = {}, int(round(3600 / dt))
    for s in range(-isin, max(adimlar) + 1):
        U, V = ruz(max(0, s))
        w = np.hypot(U, V)
        cd = (0.8 + 0.065 * w) * 1e-3
        tx, ty = 1.25 / 1025 * cd * w * U, 1.25 / 1025 * cd * w * V
        if s in adimlar:
            uc, vc = u.copy(), v.copy()
            uc[:, 1:] = .5 * (u[:, 1:] + u[:, :-1]); vc[1:] = .5 * (v[1:] + v[:-1])
            k = .0127 * np.tanh(H / 8.0) / np.sqrt(np.sin(np.radians(lat)))[:, None]      # Ekman yüzey kayması / rüzgâr hızı
            cikti[s] = (np.where(su, uc + k * (U * np.cos(don) + V * np.sin(don)), np.nan), np.where(su, vc + k * (V * np.cos(don) - U * np.sin(don)), np.nan))
        for _ in range(n):
            fx = hu * u; fy = hv * v * dxv
            de = fx.copy(); de[:, 1:] -= fx[:, :-1]; de = de / dx
            dn = fy.copy(); dn[1:] -= fy[:-1]; de += dn / (dy * dx) * 1.0
            e = (e - dt * de) * su
            vb = v.copy(); vb[:, :-1] += v[:, 1:]; vb[1:] += v[:-1]; vb[1:, :-1] += v[:-1, 1:]; vb *= .25
            ru = 1 + dt * 2.5e-3 * (np.hypot(u, vb) + .05) / hu
            gx = np.zeros_like(e); gx[:, :-1] = e[:, 1:] - e[:, :-1]
            u = (u + dt * (f * vb - g * gx / dx + tx / hu)) / ru * mu
            ub = u.copy(); ub[:, 1:] += u[:, :-1]; ub[:-1] += u[1:]; ub[:-1, 1:] += u[1:, :-1]; ub *= .25
            rv = 1 + dt * 2.5e-3 * (np.hypot(v, ub) + .05) / hv
            gy = np.zeros_like(e); gy[:-1] = e[1:] - e[:-1]
            v = (v + dt * (-f * ub - g * gy / dy + ty / hv)) / rv * mv
    return cikti


def hesapla(getir, ruzgar, adimlar, lat_t, lon_t, log=print):
    """ruzgar: {saat: {ad: (enlem, boylam, u, v)}}; -> {adım: (us, vs)} hedef küresel ızgarada (yalnız bu denizler dolu)"""
    out = {s: (np.full((len(lat_t), len(lon_t)), np.nan, np.float32), np.full((len(lat_t), len(lon_t)), np.nan, np.float32)) for s in adimlar}
    for ad, d in DENIZ.items():
        t0 = time.time()
        lat, lon, H = derinlik(getir, d)
        S = sorted(ruzgar)
        ara = {}
        for s in S:
            la, lo, a, b = ruzgar[s][ad]
            iy, ix = np.interp(lat, la, np.arange(len(la))), np.interp(lon, lo, np.arange(len(lo)))
            i0, j0 = np.minimum(iy.astype(int), len(la) - 2), np.minimum(ix.astype(int), len(lo) - 2)
            p, q = (iy - i0)[:, None], (ix - j0)[None, :]
            al = lambda F: (F[np.ix_(i0, j0)] * (1 - p) + F[np.ix_(i0 + 1, j0)] * p) * (1 - q) + (F[np.ix_(i0, j0 + 1)] * (1 - p) + F[np.ix_(i0 + 1, j0 + 1)] * p) * q
            ara[s] = (al(a), al(b))

        def ruz(h):
            k = int(np.searchsorted(S, h, side="right")) - 1
            if k >= len(S) - 1:
                return ara[S[-1]]
            w = (h - S[k]) / (S[k + 1] - S[k])
            return tuple(x * (1 - w) + y * w for x, y in zip(ara[S[k]], ara[S[k + 1]]))

        C = kos(lat, lon, H, ruz, set(adimlar))
        iy = np.where((lat_t >= lat[0]) & (lat_t <= lat[-1]))[0]
        ix = np.where((lon_t >= lon[0]) & (lon_t <= lon[-1]))[0]
        r = (lat_t[1] - lat_t[0]) / 2 + 1e-6
        for s, (us, vs) in C.items():
            for i in iy:
                a = np.abs(lat - lat_t[i]) <= r
                for j in ix:
                    b = np.abs(lon - lon_t[j]) <= r
                    p = us[np.ix_(a, b)]
                    if np.isfinite(p).any():
                        out[s][0][i, j], out[s][1][i, j] = np.nanmean(p), np.nanmean(vs[np.ix_(a, b)])
        sp = np.hypot(*C[min(C)])
        log(f"  {ad}: {int((H > 0).sum())} hücre, ort derinlik {H[H > 0].mean():.0f} m, akıntı ort {np.nanmean(sp):.2f}, maks {max(np.nanmax(np.hypot(*c)) for c in C.values()):.2f} m/s, {time.time() - t0:.0f} sn")
    return out
