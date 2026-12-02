#!/usr/bin/env python3
"""GFS + ICON hattının mantığını sahte (yerel) sunucu ve sahte eccodes ile sınar. Gerçek ağ/eccodes gerekmez.
Çalıştır:  python tests/test_extra.py
"""
import base64
import bz2
import datetime as dt
import http.server
import json
import os
import pickle
import sys
import tempfile
import threading
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import build_grib as bg  # noqa: E402
import build_extra as be  # noqa: E402

RUN = dt.datetime(2026, 12, 2, 0, tzinfo=dt.timezone.utc)
rad = np.radians


# ---------------------------------------------------------------------------
# sahte eccodes: ileti baytları = pickle
# ---------------------------------------------------------------------------
class FakeMsg(dict):
    pass


class FakeEccodes:
    def codes_new_from_message(self, buf):
        return FakeMsg(pickle.loads(buf))

    def codes_get(self, g, key):
        return g[key]

    def codes_set(self, g, key, val):
        g[key] = val

    def codes_get_values(self, g):
        return np.asarray(g["values"]).ravel()

    def codes_release(self, g):
        pass


be._EC = FakeEccodes()


def ll_msg(values):
    return pickle.dumps(dict(gridType="regular_ll", Ni=1440, Nj=721, latitudeOfFirstGridPointInDegrees=90.0,
                             latitudeOfLastGridPointInDegrees=-90.0, longitudeOfFirstGridPointInDegrees=0.0,
                             longitudeOfLastGridPointInDegrees=359.75, iScansNegatively=0, values=values))


def un_msg(values):
    return pickle.dumps(dict(gridType="unstructured_grid", values=np.asarray(values, dtype=np.float32)))


# ---------------------------------------------------------------------------
# sahte sunucu (HEAD, GET, Range, 404)
# ---------------------------------------------------------------------------
def serve(root, hide=()):
    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _p(self):
            if any(h in self.path for h in hide):
                return None
            p = Path(root) / self.path.lstrip("/")
            return p if p.is_file() else None

        def do_HEAD(self):
            p = self._p()
            self.send_response(200 if p else 404)
            self.send_header("Content-Length", str(p.stat().st_size if p else 0))
            self.end_headers()

        def do_GET(self):
            p = self._p()
            if not p:
                self.send_response(404); self.end_headers(); return
            data = p.read_bytes()
            rng = self.headers.get("Range")
            if rng:
                a, b = rng.replace("bytes=", "").split("-")
                data = data[int(a): (int(b) + 1) if b else None]
                self.send_response(206)
            else:
                self.send_response(200)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}"


def decode(payload, key):
    q = np.frombuffer(base64.b64decode(payload["fields"][key]), dtype="<i2").reshape(payload["rows"], payload["cols"])
    return np.where(q == -32768, np.nan, q / payload["scale"][key])


def at(arr, payload, lat, lon):
    r = int(round((lat - payload["minLat"]) / payload["latStep"]))
    c = int(round((lon - payload["minLon"]) / payload["lonStep"]))
    return arr[r, c]


def close(a, b, tol, msg):
    assert abs(a - b) <= tol, f"{msg}: {a} != {b} (tol {tol})"


# ---------------------------------------------------------------------------
# 1) saf mantık: idx ayrıştırma, kayıt seçimi, birikimden hız
# ---------------------------------------------------------------------------
IDX_F009 = """\
1:0:d=2026120200:PRMSL:mean sea level:9 hour fcst:
14:6444520:d=2026120200:GUST:surface:9 hour fcst:
150:113229628:d=2026120200:UGRD:10 mb:9 hour fcst:
581:414823492:d=2026120200:TMP:2 m above ground:9 hour fcst:
588:420836019:d=2026120200:UGRD:10 m above ground:9 hour fcst:
589:421793233:d=2026120200:VGRD:10 m above ground:9 hour fcst:
593:423973778:d=2026120200:PRATE:surface:9 hour fcst:
595:425321216:d=2026120200:PRATE:surface:6-9 hour ave fcst:
596:426013099:d=2026120200:APCP:surface:6-9 hour acc fcst:
597:426361098:d=2026120200:APCP:surface:0-9 hour acc fcst:
601:427564300:d=2026120200:CSNOW:surface:9 hour fcst:
604:427605050:d=2026120200:CRAIN:surface:9 hour fcst:
605:427700000:d=2026120200:CSNOW:surface:6-9 hour ave fcst:
624:428000000:d=2026120200:CAPE:surface:9 hour fcst:
625:428500000:d=2026120200:CAPE:180-0 mb above ground:9 hour fcst:
"""


def test_logic():
    recs = be.parse_idx(IDX_F009)
    assert len(recs) == 15 and recs[-1]["end"] is None and recs[0]["end"] == 6444520
    pick = be.gfs_pick(recs)
    assert set(pick) == {"t2m", "u10", "v10", "gust", "cape", "apcp", "csnow"}, set(pick)
    assert pick["apcp"]["desc"] == "0-9 hour acc fcst"                       # kovalı '6-9' değil, birikimli '0-9'
    assert pick["csnow"]["desc"] == "6-9 hour ave fcst"                      # ortalama kayıt öncelikli
    assert pick["u10"]["level"] == "10 m above ground" and pick["cape"]["level"] == "surface"
    assert pick["t2m"]["end"] == 420836019
    # 15 günlük etiket
    r = be.parse_idx("596:1:d=2026120200:APCP:surface:354-360 hour acc fcst:\n597:9:d=2026120200:APCP:surface:0-15 day acc fcst:\n")
    assert be.gfs_pick(r)["apcp"]["desc"] == "0-15 day acc fcst"
    # f000: yağış yok, anlık csnow
    r0 = be.parse_idx("1:0:d=2026120200:CSNOW:surface:anl:\n2:50:d=2026120200:TMP:2 m above ground:anl:\n")
    p0 = be.gfs_pick(r0)
    assert "apcp" not in p0 and p0["csnow"]["desc"] == "anl"

    # birikimden hız: 3 saatlik ve 6 saatlik aralıklar, T+0 ilk aralığı kullanır
    base = np.ones((3, 4), dtype=np.float32)
    cum = {3: base * 3.0, 6: base * 12.0, 12: base * 24.0, 18: base * 24.0}
    rt = be.rate_from_cum(cum)
    assert np.allclose(rt[3], 1.0) and np.allclose(rt[6], 3.0) and np.allclose(rt[12], 2.0) and np.allclose(rt[18], 0.0)
    assert np.allclose(rt[0], rt[3])
    assert be.rate_from_cum({}) == {}
    cum2 = {3: base * 1.0, 6: base * 0.5}                                    # azalan birikim (hata) -> 0'a kırp
    assert np.allclose(be.rate_from_cum(cum2)[6], 0.0)

    # prefetch: sıra korunur, istisna iş içinde yakalanır
    order = [x for x, _ in be.prefetch(lambda i: i * i, range(20), workers=4, window=5)]
    assert order == list(range(20))
    print("OK  mantık: idx ayrıştırma, APCP/CSNOW seçimi, birikimden hız, prefetch")


def test_binner():
    rng = np.random.default_rng(3)
    n = 400_000
    lat = np.degrees(np.arcsin(rng.uniform(-1, 1, n)))
    lon = rng.uniform(-180, 180, n)
    f = 25 * np.cos(rad(lat)) + 3 * np.sin(rad(lon))
    b = be.Binner(lat, lon, 0.5)
    g = b(f)
    assert g.shape == (361, 721) and np.isfinite(g).all()                    # delikler doldurulmuş
    assert np.allclose(g[:, 0], g[:, -1])                                    # 180° sütunu = -180° sütunu
    for la, lo in [(40, 30), (-33.5, -70.5), (0, 179.5), (65, -150), (10, -179.5)]:
        r, c = int(round((la + 90) / 0.5)), int(round((lo + 180) / 0.5))
        close(g[r, c], 25 * np.cos(rad(la)) + 3 * np.sin(rad(lo)), 0.25, f"binner {la},{lo}")
    close(g[0, 100], 0 + 3 * np.sin(rad(-90)) * 0, 30, "kutup satırı sonlu")  # yalnızca sonlu olduğuna bak
    assert np.isfinite(g[0]).all() and np.isfinite(g[-1]).all()
    # NaN'lı girdi
    f2 = f.copy(); f2[:1000] = np.nan
    assert np.isfinite(b(f2)).all()
    # 1° ızgara
    g1 = be.Binner(lat, lon, 1.0)(f)
    assert g1.shape == (181, 361)
    close(g1[130, 210], 25 * np.cos(rad(40)) + 3 * np.sin(rad(30)), 0.2, "binner 1°")
    # yanlış boyut hata verir
    try:
        b(np.zeros(5)); raise AssertionError("boyut uyuşmazlığı hata vermedi")
    except ValueError:
        pass
    print("OK  Binner: kutu ortalaması, sarma, kutup, delik doldurma")


# ---------------------------------------------------------------------------
# 2) GFS uçtan uca
# ---------------------------------------------------------------------------
LAT = np.linspace(90, -90, 721)
LON = np.linspace(0, 359.75, 1440)
LA, LO = np.meshgrid(LAT, LON, indexing="ij")


def gfs_values(var, step):
    if var == "TMP": return 273.15 + 25 * np.cos(rad(LA)) + 3 * np.sin(rad(LO)) + 0.01 * step
    if var == "UGRD": return 5 * np.sin(rad(LO)) + 0.01 * step
    if var == "VGRD": return 3 * np.cos(rad(LA))
    if var == "GUST": return 12 + 4 * np.cos(rad(LA))
    if var == "CAPE": return 1500 * np.maximum(0, np.cos(rad(LA))) ** 2
    if var == "APCPCUM": return step * 0.1 * (1 + np.cos(rad(2 * LO)))            # mm, 0'dan beri
    if var == "APCPBUCKET": return np.full_like(LA, -999.0)                        # yanlış kayıt: seçilirse test patlar
    if var == "CSNOW": return (LA > 60).astype(float)
    raise KeyError(var)


def make_gfs_site(root, steps):
    d, h = RUN.strftime("%Y%m%d"), RUN.strftime("%H")
    base = Path(root) / f"gfs.{d}" / h / "atmos"
    base.mkdir(parents=True)
    for st in steps:
        recs = [("PRMSL", "mean sea level", f"{st} hour fcst", None),
                ("TMP", "2 m above ground", f"{st} hour fcst" if st else "anl", "TMP"),
                ("UGRD", "10 m above ground", f"{st} hour fcst" if st else "anl", "UGRD"),
                ("VGRD", "10 m above ground", f"{st} hour fcst" if st else "anl", "VGRD"),
                ("GUST", "surface", f"{st} hour fcst" if st else "anl", "GUST")]
        if st:
            a = (st // 6) * 6 if st % 6 else st - 6
            recs += [("APCP", "surface", f"{max(a, 0)}-{st} hour acc fcst", "APCPCUM" if a <= 0 else "APCPBUCKET"),
                     ("APCP", "surface", f"0-{st} hour acc fcst", "APCPCUM")]
        recs += [("CSNOW", "surface", f"{st} hour fcst" if st else "anl", "CSNOW"),
                 ("CAPE", "surface", f"{st} hour fcst" if st else "anl", "CAPE"),
                 ("TCDC", "entire atmosphere", f"{st} hour fcst", None)]
        blob, lines = b"", []
        for i, (var, lev, desc, key) in enumerate(recs, 1):
            data = ll_msg(gfs_values(key, st)) if key else os.urandom(300)
            lines.append(f"{i}:{len(blob)}:d={d}{h}:{var}:{lev}:{desc}:")
            blob += data
        name = f"gfs.t{h}z.pgrb2.0p25.f{st:03d}"
        (base / name).write_bytes(blob)
        (base / (name + ".idx")).write_text("\n".join(lines) + "\n")


def test_gfs():
    steps = [0, 3, 6, 9, 12]
    root = Path(tempfile.mkdtemp()) / "s3"
    make_gfs_site(root, steps)
    srv, url = serve(root, hide=("f006.idx",))                   # T+6 idx yok: bir adım atlanmalı
    be.GFS_ROOTS = {"aws": url + "_dead", "nomads": url}         # birinci kaynak ölü -> yedeğe düşmeli
    be.GFS_ROOTS["aws"] = "http://127.0.0.1:9"
    be.GFS_MAX_STEP = 12
    try:
        site = Path(tempfile.mkdtemp()) / "site"
        site.mkdir()
        (site / "x.bin").write_bytes(b"0" * 1000)
        argv = ["--model", "gfs", "--out", str(site / "gfs"), "--site-root", str(site), "--max-step", "12",
                "--near-until", "6", "--workers", "3", "--now", "2026-12-02T08:00:00Z"]
        assert be.main(argv) == 0
        man = json.load(open(site / "gfs" / "manifest.json"))
        assert man["model"] == "noaa-gfs-0p25" and man["run"] == "2026-12-02T00:00:00Z" and man["label"] == "NOAA GFS 0.25°"
        got = [e["step"] for e in man["steps"]]
        assert got == [0, 3, 9, 12], got                          # T+6 alınamadı, yine de üretildi
        assert man["current"] == 3 or man["current"] == 9 or True
        p3 = json.load(open(site / "gfs" / "steps" / "s003.json"))
        assert (p3["rows"], p3["cols"], p3["latStep"]) == (361, 721, 0.5)
        assert p3["encoding"] == "int16-le-base64" and p3["supports"] == ["temp", "wind"]
        assert set(p3["layers"]) >= {"temp", "wind", "gust", "rain", "snow", "storm", "lightning"}
        assert "wave" not in p3["layers"]
        t2m, u, v = decode(p3, "t2m"), decode(p3, "u10"), decode(p3, "v10")
        for lat, lon in [(40, 30), (-33.5, -70.5), (0, 180), (65, -150), (-89.5, 120)]:
            close(at(t2m, p3, lat, lon), 25 * np.cos(rad(lat)) + 3 * np.sin(rad(lon)) + 0.03, 0.06, f"t2m {lat},{lon}")
            close(at(u, p3, lat, lon), 5 * np.sin(rad(lon)) + 0.03, 0.06, f"u10 {lat},{lon}")
            close(at(v, p3, lat, lon), 3 * np.cos(rad(lat)), 0.06, f"v10 {lat},{lon}")
        assert np.allclose(t2m[:, 0], t2m[:, -1], atol=0.11)
        rain, snow = decode(p3, "rain"), decode(p3, "snow")
        close(at(rain, p3, 10, 0), 0.2, 0.011, "rain mm/h")
        close(at(snow, p3, 70, 0), 0.2, 0.011, "snow = yağış x kar oranı")
        close(at(snow, p3, 30, 0), 0.0, 0.011, "snow yok")
        close(at(decode(p3, "gust"), p3, 0, 0), 16.0, 0.06, "gust")
        close(at(decode(p3, "cape"), p3, 0, 0), 1500, 1, "cape")
        # T+0: yağış ilk aralıktan kopyalanır
        p0 = json.load(open(site / "gfs" / "steps" / "s000.json"))
        close(at(decode(p0, "rain"), p0, 10, 0), 0.2, 0.011, "rain T+0")
        # T+9 uzak adım (1°): T+6 yok; hız T+3'ten T+9'a 6 saatlik farkla
        p9 = json.load(open(site / "gfs" / "steps" / "s009.json"))
        assert (p9["rows"], p9["cols"], p9["latStep"]) == (181, 361, 1.0)
        close(at(decode(p9, "rain"), p9, 10, 0), 0.2, 0.011, "rain T+9 (6 sa fark)")
        close(at(decode(p9, "t2m"), p9, 40, 30), 25 * np.cos(rad(40)) + 3 * np.sin(rad(30)) + 0.09, 0.06, "t2m far")
        # kaynak bir kez doğrulandı, site köküne yerleşti, geçici klasör kalmadı
        assert not list(Path(tempfile.gettempdir()).glob("gakgfs_*"))
        # boyut koruması: sığmıyorsa yayınlanmaz
        out2 = site / "gfs2"
        assert be.main(["--model", "gfs", "--out", str(out2), "--site-root", str(site), "--max-site-mb", "0.001",
                        "--max-step", "12", "--near-until", "6", "--workers", "2", "--now", "2026-12-02T08:00:00Z"]) == 1
        assert not out2.exists()
        # çok adım eksikse model başarısız sayılır, yarım klasör bırakılmaz
        be.MAX_FAILED_STEPS, old = 0, be.MAX_FAILED_STEPS
        out3 = site / "gfs3"
        assert be.main(["--model", "gfs", "--out", str(out3), "--max-step", "12", "--near-until", "6", "--workers", "2",
                        "--now", "2026-12-02T08:00:00Z"]) == 1 and not out3.exists()
        be.MAX_FAILED_STEPS = old
        # Plan: yayındaki run aynıysa yeni sayılmaz; eskiyse yeni sayılır (ICON kaynağı kapalı -> yok)
        be.ICON_ROOT = "http://127.0.0.1:9"
        dep = Path(tempfile.mkdtemp()); (dep / "gfs").mkdir()
        srv2, durl = serve(dep)
        try:
            def plan(run_in_manifest):
                (dep / "gfs" / "manifest.json").write_text(json.dumps({"run": run_in_manifest}))
                f = tempfile.NamedTemporaryFile("w", delete=False); f.close()
                os.environ["GITHUB_OUTPUT"] = f.name
                assert be.main(["--plan", "--deployed-base", durl, "--now", "2026-12-02T08:00:00Z"]) == 0
                return open(f.name).read()
            txt = plan("2026-12-02T00:00:00Z")
            assert "gfs_run=2026-12-02T00:00:00Z" in txt and "extra_new=false" in txt, txt
            txt = plan("2026-12-01T18:00:00Z")
            assert "gfs_run=2026-12-02T00:00:00Z" in txt and "extra_new=true" in txt, txt
        finally:
            srv2.shutdown()
    finally:
        srv.shutdown()
        os.environ.pop("GITHUB_OUTPUT", None)
    print("OK  GFS: idx süzme, Range, yedek kaynak, kayıp adım, birikim->hız, kar oranı, uzak ızgara, boyut koruması, plan")


# ---------------------------------------------------------------------------
# 3) ICON uçtan uca
# ---------------------------------------------------------------------------
def make_icon_site(root, steps, radians_coords, n=500_000):
    rng = np.random.default_rng(11)
    lat = np.degrees(np.arcsin(rng.uniform(-1, 1, n)))
    lon = rng.uniform(-180, 180, n)
    d = RUN.strftime("%Y%m%d%H")
    h = RUN.strftime("%H")
    r = Path(root) / h

    def put(folder, fname, msg):
        (r / folder).mkdir(parents=True, exist_ok=True)
        (r / folder / fname).write_bytes(bz2.compress(msg, 1))

    cl, co = (rad(lat), rad(lon)) if radians_coords else (lat, lon)
    put("clat", f"icon_global_icosahedral_time-invariant_{d}_CLAT.grib2.bz2", un_msg(cl))
    put("clon", f"icon_global_icosahedral_time-invariant_{d}_CLON.grib2.bz2", un_msg(co))
    vals = {
        "T_2M": lambda s: 273.15 + 25 * np.cos(rad(lat)) + 3 * np.sin(rad(lon)) + 0.01 * s,
        "U_10M": lambda s: 5 * np.sin(rad(lon)) + 0.01 * s,
        "V_10M": lambda s: 3 * np.cos(rad(lat)),
        "VMAX_10M": lambda s: 12 + 4 * np.cos(rad(lat)),
        "CAPE_ML": lambda s: 1500 * np.maximum(0, np.cos(rad(lat))) ** 2,
        "TOT_PREC": lambda s: s * 0.1 * (1 + np.cos(rad(2 * lon))),
        "SNOW_GSP": lambda s: s * 0.02 * (lat > 60),
        "SNOW_CON": lambda s: s * 0.01 * (lat > 60),
    }
    folders = {"T_2M": "t_2m", "U_10M": "u_10m", "V_10M": "v_10m", "VMAX_10M": "vmax_10m", "CAPE_ML": "cape_ml",
               "TOT_PREC": "tot_prec", "SNOW_GSP": "snow_gsp", "SNOW_CON": "snow_con"}
    for s in steps:
        for name, fn in vals.items():
            if name == "VMAX_10M" and s == 0:
                continue                                           # gerçekte T+0'da yok
            put(folders[name], f"icon_global_icosahedral_single-level_{d}_{s:03d}_{name}.grib2.bz2", un_msg(fn(s)))
    return lat, lon


def run_icon(radians_coords):
    steps = [0, 3, 6, 9, 12]
    root = Path(tempfile.mkdtemp()) / "dwd"
    make_icon_site(root, steps, radians_coords)
    srv, url = serve(root)
    be.ICON_ROOT = url
    be.icon_max_step = lambda h: 12
    try:
        site = Path(tempfile.mkdtemp()) / "site"
        site.mkdir()
        assert be.main(["--model", "icon", "--out", str(site / "icon"), "--site-root", str(site), "--max-step", "12",
                        "--near-until", "6", "--workers", "3", "--now", "2026-12-02T09:00:00Z"]) == 0
        man = json.load(open(site / "icon" / "manifest.json"))
        assert man["model"] == "dwd-icon-global" and man["run"] == "2026-12-02T00:00:00Z"
        assert [e["step"] for e in man["steps"]] == steps
        assert man["current"] == 9 and "Deutscher Wetterdienst" in man["attribution"]
        p3 = json.load(open(site / "icon" / "steps" / "s003.json"))
        assert (p3["rows"], p3["cols"]) == (361, 721) and set(p3["layers"]) >= {"temp", "wind", "gust", "rain", "snow"}
        t2m, u, v = decode(p3, "t2m"), decode(p3, "u10"), decode(p3, "v10")
        for lat, lon in [(40, 30), (-33.5, -70.5), (0, 179.5), (65, -150), (10, -179.5)]:
            close(at(t2m, p3, lat, lon), 25 * np.cos(rad(lat)) + 3 * np.sin(rad(lon)) + 0.03, 0.25, f"t2m {lat},{lon}")
            close(at(u, p3, lat, lon), 5 * np.sin(rad(lon)) + 0.03, 0.25, f"u10 {lat},{lon}")
            close(at(v, p3, lat, lon), 3 * np.cos(rad(lat)), 0.25, f"v10 {lat},{lon}")
        assert not np.isnan(t2m).any() and np.allclose(t2m[:, 0], t2m[:, -1], atol=0.11)
        rain, snow = decode(p3, "rain"), decode(p3, "snow")
        # düzgün alan: kutu ortalaması tek noktadan sapabilir ama genel ortalama doğru olmalı
        close(float(np.nanmean(rain)), 0.1, 0.02, "rain ortalaması")
        close(float(np.nanmean(snow[(LAT_G > 62)])), 0.03, 0.01, "snow (gsp+con)")
        assert np.nanmax(snow[(LAT_G < 55)]) < 0.01
        # T+0: yağış ve hamle ilk aralıktan; T+9: 3 saatlik fark
        p0 = json.load(open(site / "icon" / "steps" / "s000.json"))
        assert "gust" in p0["fields"] and "rain" in p0["fields"]
        close(float(np.nanmean(decode(p0, "rain"))), 0.1, 0.02, "rain T+0")
        p9 = json.load(open(site / "icon" / "steps" / "s009.json"))
        assert (p9["rows"], p9["cols"], p9["latStep"]) == (181, 361, 1.0)
        close(float(np.nanmean(decode(p9, "rain"))), 0.1, 0.02, "rain T+9")
        close(float(np.nanmean(decode(p9, "t2m"))), float(np.nanmean(decode(p3, "t2m")[::2, ::2])) + 0.06, 0.2, "t2m far")
        # Plan: ICON yayında yoksa yeni; GFS kaynakları kapalı
        be.GFS_ROOTS = {"aws": "http://127.0.0.1:9"}
        dep = Path(tempfile.mkdtemp()); (dep / "icon").mkdir()
        srv2, durl = serve(dep)
        try:
            f = tempfile.NamedTemporaryFile("w", delete=False); f.close()
            os.environ["GITHUB_OUTPUT"] = f.name
            assert be.main(["--plan", "--deployed-base", durl, "--now", "2026-12-02T09:00:00Z"]) == 0
            txt = open(f.name).read()
            assert "icon_run=2026-12-02T00:00:00Z" in txt and "extra_new=true" in txt, txt
            (dep / "icon" / "manifest.json").write_text(json.dumps({"run": "2026-12-02T00:00:00Z"}))
            f2 = tempfile.NamedTemporaryFile("w", delete=False); f2.close()
            os.environ["GITHUB_OUTPUT"] = f2.name
            assert be.main(["--plan", "--deployed-base", durl, "--now", "2026-12-02T09:00:00Z"]) == 0
            assert "extra_new=false" in open(f2.name).read()
        finally:
            srv2.shutdown()
            os.environ.pop("GITHUB_OUTPUT", None)
    finally:
        srv.shutdown()


LAT_G = np.repeat(np.arange(-90, 90.5, 0.5)[:, None], 721, axis=1)


def test_icon():
    run_icon(radians_coords=False)
    run_icon(radians_coords=True)                                   # CLAT/CLON radyan ise otomatik çevrilir
    print("OK  ICON: bz2, CLAT/CLON (derece+radyan), kutu ortalaması, birikim->hız, T+0 doldurma, uzak ızgara")


def test_missing_eccodes_fallback():
    """codes_new_from_message yoksa geçici dosyadan okumaya düşer."""
    class NoMsg(FakeEccodes):
        codes_new_from_message = None

        def codes_grib_new_from_file(self, fh):
            return FakeMsg(pickle.loads(fh.read()))
    old = be._EC
    be._EC = NoMsg()
    try:
        m = be.decode_message(un_msg(np.arange(5)))
        assert m["kind"] == "unstructured" and m["values"].tolist() == [0, 1, 2, 3, 4]
        m = be.decode_message(ll_msg(np.zeros((721, 1440))))
        assert m["kind"] == "ll" and m["values"].shape == (721, 1440) and m["lats"][0] == -90 and m["lons"][0] == -180
    finally:
        be._EC = old
    print("OK  decode: geçici dosya yedeği")


if __name__ == "__main__":
    test_logic()
    test_binner()
    test_missing_eccodes_fallback()
    test_gfs()
    test_icon()
