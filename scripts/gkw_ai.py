"""GKW gozlem tabanli ogrenen sistem (v0).

Amac: GKW/GKW-ME tahminini ECMWF/ICON/GFS harmanindan AYIRMAK; kendi gozlem
analizi ve kendi ogrenen duzeltmesi olsun.

Iki parca:
1) Ogrenen duzeltme (ridge regresyon, cevrimici): her calismada gercek
   istasyon gozlemleri (METAR, aviationweather.gov, ucretsiz) ile harman
   tahmin karsilastirilir; sistematik hata (gunluk dongu, yukseklik,
   istasyon temsil hatasi) ozet istatistikle (A=X'X, b=X'y) ogrenilir ve
   TUM adimlara uygulanir. Ham veri saklanmaz, durum kucuk bir JSON'dur.
2) Gozlem analizi (optimal interpolasyon benzeri): o anki istasyon
   artiklari Gauss agirlikli olarak izgaraya yayilir; artis tahmin
   suresiyle sonumlenir (tau).

Durust olcum: her calismada duzeltmesiz ve duzeltmeli tahminin gozleme
gore RMSE'si (ustel ortalama, ogrenmeden ONCE olculur) durumda tutulur.

Bu sistem ogrendikce iyilesir; ilk gunlerde etkisi kucuktur.
"""
from __future__ import annotations

import datetime as dt
import json
import math
import urllib.request
from pathlib import Path

import numpy as np

VARS = ("t2m", "u10", "v10")
NFEAT = {"t2m": 4, "u10": 2, "v10": 2}      # t2m: 1, f, sin, cos ; ruzgar: 1, f
TAU_H = {"t2m": 18.0, "u10": 10.0, "v10": 10.0}
RADIUS_KM = {"t2m": 250.0, "u10": 150.0, "v10": 150.0}
FORGET = 0.995                               # her calismada eski istatistik agirligi
RIDGE = 5.0
MIN_RUNS = 8                                 # en az 8 calisma (~1 gun, gunluk dongu gorulsun)
MIN_N = 300.0                                # bu kadar etkin ornekten once ridge uygulanmaz
OBS_LAMBDA = 0.6                             # OI: gozlem hata orani (yalnizlik azaltici)
MAX_RESID = {"t2m": 12.0, "u10": 15.0, "v10": 15.0}
KT = 0.514444


def feats(var, f, hour_local):
    if var == "t2m":
        a = 2 * math.pi * np.asarray(hour_local, dtype=float) / 24.0
        return np.stack([np.ones_like(f), f, np.sin(a) * np.ones_like(f), np.cos(a) * np.ones_like(f)], axis=-1)
    return np.stack([np.ones_like(f), f], axis=-1)


def local_hour(valid, lon):
    h = valid.hour + valid.minute / 60.0
    return (h + np.asarray(lon) / 15.0) % 24.0


def sample_grid(a, min_lat, min_lon, step, lat, lon, clamp=False):
    """Cift dogrusal ornekleme; lat/lon vektor. Disarisi -> nan."""
    rows, cols = a.shape
    fy = (np.asarray(lat) - min_lat) / step
    fx = (np.asarray(lon) - min_lon) / step
    if clamp:
        fy, fx = np.clip(fy, 0, rows - 1), np.clip(fx, 0, cols - 1)
    ok = (fy >= 0) & (fy <= rows - 1) & (fx >= 0) & (fx <= cols - 1)
    y0 = np.clip(np.floor(fy).astype(int), 0, rows - 2)
    x0 = np.clip(np.floor(fx).astype(int), 0, cols - 2)
    wy, wx = fy - y0, fx - x0
    v = (a[y0, x0] * (1 - wy) * (1 - wx) + a[y0, x0 + 1] * (1 - wy) * wx +
         a[y0 + 1, x0] * wy * (1 - wx) + a[y0 + 1, x0 + 1] * wy * wx)
    return np.where(ok, v, np.nan)


def fetch_metar(bbox, hours=2, timeout=40):
    """bbox=(lat0,lon0,lat1,lon1). Doner: [{lat,lon,t,temp,u,v}] (u,v m/s)."""
    url = ("https://aviationweather.gov/api/data/metar?format=json&hours=%d&bbox=%.2f,%.2f,%.2f,%.2f"
           % (hours, bbox[0], bbox[1], bbox[2], bbox[3]))
    req = urllib.request.Request(url, headers={"User-Agent": "GakMaps-GKW/1.0 (gakmap.online)"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = json.loads(r.read().decode("utf-8") or "[]")
    return parse_metar(data)


def parse_metar(data):
    out = {}
    for m in data:
        try:
            lat, lon, ts = float(m["lat"]), float(m["lon"]), int(m["obsTime"])
        except (KeyError, TypeError, ValueError):
            continue
        rec = {"lat": lat, "lon": lon, "t": ts, "temp": None, "u": None, "v": None}
        tmp = m.get("temp")
        if isinstance(tmp, (int, float)) and -80 < tmp < 60:
            rec["temp"] = float(tmp)
        wd, ws = m.get("wdir"), m.get("wspd")
        if isinstance(wd, (int, float)) and isinstance(ws, (int, float)) and 0 <= ws < 120:
            sp = ws * KT
            r = math.radians(wd)
            rec["u"], rec["v"] = -sp * math.sin(r), -sp * math.cos(r)
        elif ws == 0:
            rec["u"] = rec["v"] = 0.0
        key = m.get("icaoId") or (lat, lon)
        if key not in out or ts > out[key]["t"]:      # istasyon basina en son gozlem
            out[key] = rec
    return list(out.values())


class AI:
    def __init__(self, state=None):
        s = state or {}
        self.runs = int(s.get("runs", 0))
        self.A = {v: np.array(s["A"][v], float) if s.get("A", {}).get(v) else np.eye(NFEAT[v]) * RIDGE for v in VARS}
        self.b = {v: np.array(s["b"][v], float) if s.get("b", {}).get(v) else np.zeros(NFEAT[v]) for v in VARS}
        self.n = {v: float(s.get("n", {}).get(v, 0.0)) for v in VARS}
        self.mse = {v: dict(s.get("mse", {}).get(v, {"raw": None, "ai": None})) for v in VARS}
        self.inc = {}
        self._inc_cache = {}
        self.last = s.get("last")

    # -- durum
    def to_json(self):
        return {"version": 1, "runs": self.runs, "last": self.last,
                "A": {v: self.A[v].tolist() for v in VARS}, "b": {v: self.b[v].tolist() for v in VARS},
                "n": self.n, "mse": self.mse}

    def weights(self, v):
        return np.linalg.solve(self.A[v], self.b[v])

    def ridge_active(self, v):
        return self.n[v] >= MIN_N and self.runs >= MIN_RUNS

    def correction(self, v, f, valid, lon):
        """Ridge ile ogrenilmis sistematik duzeltme (f ile ayni sekilde)."""
        if not self.ridge_active(v):
            return np.zeros_like(f)
        X = feats(v, f, local_hour(valid, lon))
        w = self.weights(v)
        # ridge hedefi artik (gozlem - tahmin): w ile X carpimi artigi verir
        c = X @ w
        lim = MAX_RESID[v]
        return np.clip(c, -lim, lim)

    # -- ogrenme (gozlem + tahmin ayni anda)
    def assimilate(self, f, grid, lat2, lon2, valid, obs, min_obs=25):
        """f: {var: 2B}, grid=(min_lat,min_lon,step). obs: fetch_metar ciktisi."""
        mlat, mlon, st = grid
        self.inc = {}
        self._inc_cache = {}
        report = {}
        vt = valid.timestamp()
        use = [o for o in obs if abs(o["t"] - vt) <= 5400]
        for v in VARS:
            key = {"t2m": "temp", "u10": "u", "v10": "v"}[v]
            sel = [o for o in use if o[key] is not None]
            if len(sel) < min_obs or v not in f:
                continue
            la = np.array([o["lat"] for o in sel]); lo = np.array([o["lon"] for o in sel])
            ob = np.array([o[key] for o in sel], float)
            fc = sample_grid(f[v], mlat, mlon, st, la, lo)
            good = np.isfinite(fc)
            la, lo, ob, fc = la[good], lo[good], ob[good], fc[good]
            if len(ob) < min_obs:
                continue
            res_raw = ob - fc
            ok = np.abs(res_raw) < MAX_RESID[v] * 2
            la, lo, ob, fc, res_raw = la[ok], lo[ok], ob[ok], fc[ok], res_raw[ok]
            if len(ob) < min_obs:
                continue
            # 1) dogrulama (ogrenmeden once): duzeltmesiz / ridge'li
            corr = self.correction(v, fc, valid, lo)
            r_ai = ob - (fc + corr)
            raw_mse, ai_mse = float(np.mean(res_raw ** 2)), float(np.mean(r_ai ** 2))
            for k, val in (("raw", raw_mse), ("ai", ai_mse)):
                old = self.mse[v].get(k)
                self.mse[v][k] = val if old is None else 0.9 * old + 0.1 * val
            # 2) ridge ogrenme (hedef: gozlem - harman)
            X = feats(v, fc, local_hour(valid, lo))
            self.A[v] = FORGET * self.A[v] + X.T @ X + (1 - FORGET) * np.eye(NFEAT[v]) * RIDGE
            self.b[v] = FORGET * self.b[v] + X.T @ res_raw
            self.n[v] = FORGET * self.n[v] + len(ob)
            # 3) analiz artigi (ridge sonrasi kalan artik)
            self.inc[v] = (la, lo, r_ai.copy())
            report[v] = dict(n=int(len(ob)), rmse_raw=math.sqrt(raw_mse), rmse_ai=math.sqrt(ai_mse))
        self.runs += 1
        self.last = {"valid": valid.strftime("%Y-%m-%dT%H:%M:%SZ"), "report": report}
        return report

    def _increment(self, v, lat2, lon2, stride=4):
        cl, co = lat2[::stride, ::stride], lon2[::stride, ::stride]
        coarse = self._increment_raw(v, cl, co)
        st = (lat2[1, 0] - lat2[0, 0]) * stride
        la = np.clip(lat2, cl[0, 0], cl[-1, 0]); lo = np.clip(lon2, co[0, 0], co[0, -1])
        return sample_grid(coarse, cl[0, 0], co[0, 0], st, la, lo, clamp=True).astype(np.float32)

    def _increment_raw(self, v, lat2, lon2):
        la, lo, r = self.inc[v]
        R = RADIUS_KM[v]
        num = np.zeros(lat2.shape, np.float32)
        den = np.zeros(lat2.shape, np.float32)
        kx = 111.0
        for i in range(len(r)):
            dy = (lat2 - la[i]) * kx
            dx = (lon2 - lo[i]) * kx * math.cos(math.radians(la[i]))
            w = np.exp(-(dx * dx + dy * dy) / (2 * (R / 2) ** 2)).astype(np.float32)
            num += w * r[i]
            den += w
        return num / (den + OBS_LAMBDA)

    def apply(self, f, lat2, lon2, valid, lead_h):
        """f'yi yerinde degistirir: ridge duzeltmesi + sonumlenen analiz artigi."""
        for v in VARS:
            if v not in f:
                continue
            a = f[v].astype(np.float32)
            a = a + self.correction(v, a, valid, lon2).astype(np.float32)
            if v in self.inc and lead_h <= 6 * TAU_H[v]:
                inc = self._inc_cache.get(v)
                if inc is None:
                    inc = self._inc_cache[v] = self._increment(v, lat2, lon2)
                a = a + inc * math.exp(-max(lead_h, 0.0) / TAU_H[v])
            f[v] = a.astype(np.float32)
        return f


def load_state(site, key, deployed_url=None, timeout=25):
    p = Path(site) / key / "ai_state.json"
    if p.exists():
        try:
            return json.loads(p.read_text(encoding="utf-8"))
        except Exception:
            pass
    if deployed_url:
        try:
            req = urllib.request.Request("%s/%s/ai_state.json" % (deployed_url.rstrip("/"), key),
                                         headers={"User-Agent": "GakMaps-GKW/1.0"})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception:
            return None
    return None


def save_state(site, key, ai):
    p = Path(site) / key
    p.mkdir(parents=True, exist_ok=True)
    (p / "ai_state.json").write_text(json.dumps(ai.to_json(), separators=(",", ":")), encoding="utf-8")


def summary(ai):
    """Manifest icin acik ozet: kac ornek, ogrendi mi, hata olcumu."""
    out = {"runs": ai.runs, "learning": {v: round(ai.n[v]) for v in VARS},
           "ridgeActive": {v: ai.ridge_active(v) for v in VARS}, "rmse": {}}
    for v in VARS:
        m = ai.mse[v]
        if m.get("raw") is not None and m.get("ai") is not None:
            out["rmse"][v] = {"harman": round(math.sqrt(m["raw"]), 2), "gkw": round(math.sqrt(m["ai"]), 2)}
    return out
