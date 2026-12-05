#!/usr/bin/env python3
"""Ek katman hattını (scripts/build_aux.py) sahte sunucu ve sahte eccodes ile sınar. Gerçek ağ/eccodes gerekmez.
Çalıştır:  python tests/test_aux.py
"""
import datetime as dt
import gzip
import json
import pickle
import sys
import tempfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_grib as bg  # noqa: E402
import build_extra as be  # noqa: E402
import build_aux as ba  # noqa: E402
from test_extra import FakeEccodes, serve  # noqa: E402

be._EC = FakeEccodes()
RUN = dt.datetime(2026, 12, 4, 12, tzinfo=dt.timezone.utc)
rad = np.radians


def close(a, b, tol, msg):
    assert abs(a - b) <= tol, f"{msg}: {a} != {b} (tol {tol})"


# ---------------------------------------------------------------------------
# 1) saf mantık
# ---------------------------------------------------------------------------
def test_codec():
    rng = np.random.default_rng(1)
    a = (20 + 5 * np.sin(np.linspace(0, 6, 721))[None, :] + rng.normal(0, .05, (361, 721))).astype(np.float32)
    a[:40, :50] = np.nan
    a[100, 100] = -500.0                                               # alt sınır -> 0'a kırpılır (NaN değil)
    q = ba.quantize(a, 10, 100)
    assert q.dtype == np.uint16 and q[0, 0] == 65535 and q[100, 100] == 0
    back = ba.unpack_step(ba.pack_step(q), 361, 721)
    assert np.array_equal(back, q)
    ok = np.isfinite(a) & (a > -9)
    assert np.abs((q[ok].astype(np.float64) - 100) / 10 - a[ok]).max() <= 0.051
    small = len(gzip.compress(ba.pack_step(q), 9))
    assert small < q.nbytes * 0.45, f"sıkıştırma zayıf: {small} / {q.nbytes}"
    print(f"OK  kodlama: yuvarlak gidiş-dönüş, NaN, kırpma, boyut {small / 1e3:.0f} KB (ham {q.nbytes / 1e3:.0f} KB)")


def test_feels():
    t = np.array([-10.0, -10.0, 0.0, 20.0, 20.0, 35.0, 35.0, 5.0])
    td = np.array([-14.0, -14.0, -2.0, 5.0, 17.0, 10.0, 26.0, 3.0])
    ws = np.array([0.5, 10.0, 8.0, 0.5, 0.5, 2.0, 2.0, 0.5])
    f = ba.feels_like(t, td, ws)
    d = f - t
    assert d[1] < -8 and d[1] < d[0] - 6, d                                  # rüzgârda belirgin soğur
    assert d[2] < -4, d                                                      # 0 °C, 8 m/s
    assert abs(d[0]) < 4, d                                                  # durgun hava: küçük fark
    assert d[6] > 3 and d[6] > d[5], d                                       # sıcak ve nemli: sıcaklıktan yüksek hisseder
    assert -8 < d[3] < 1 and d[4] > d[3], d                                  # nem hissi artırır
    # süreklilik: sıcaklık taranırken sıçrama yok
    tt = np.linspace(-20, 40, 400)
    ff = ba.feels_like(tt, tt - 6, np.full_like(tt, 3.0))
    assert np.abs(np.diff(ff - tt)).max() < 0.6, np.abs(np.diff(ff - tt)).max()
    print("OK  hissedilen sıcaklık: rüzgâr soğuması, ısı indeksi, süreklilik")


def test_idx_and_picks():
    wave = """\
1:0:d=2026120412:WIND:surface:24 hour fcst:
5:3046570:d=2026120412:HTSGW:surface:24 hour fcst:
9:5279116:d=2026120412:SWELL:1 in sequence:24 hour fcst:
10:5755206:d=2026120412:SWELL:2 in sequence:24 hour fcst:
11:6167660:d=2026120412:SWELL:3 in sequence:24 hour fcst:
13:6945085:d=2026120412:SWPER:1 in sequence:24 hour fcst:
14:7502719:d=2026120412:SWPER:2 in sequence:24 hour fcst:
17:9258136:d=2026120412:SWDIR:1 in sequence:24 hour fcst:
18:10163498:d=2026120412:SWDIR:2 in sequence:24 hour fcst:
19:11039036:d=2026120412:SWDIR:3 in sequence:24 hour fcst:
"""
    p = ba.pick_wave(ba.idx_records(wave))
    assert set(p) == {"sw1h", "sw2h", "sw3h", "sw1p", "sw2p", "sw1d", "sw2d", "sw3d"}, set(p)
    assert p["sw2h"]["off"] == 5755206 and p["sw2h"]["end"] == 6167660
    chem = """\
10:100:d=2026120412:PMTF:surface:24 hour fcst:aerosol=Dust dry:aerosol_size <2.5e-06
11:200:d=2026120412:PMTF:surface:24 hour fcst:aerosol=Sea salt dry:aerosol_size <2.5e-06
12:300:d=2026120412:PMTF:surface:24 hour fcst:aerosol=Total aerosol:aerosol_size <2.5e-06
13:400:d=2026120412:PMTC:surface:24 hour fcst:aerosol=Dust dry:aerosol_size <1e-05
14:500:d=2026120412:PMTC:surface:24 hour fcst:aerosol=Total aerosol:aerosol_size <1e-05
15:600:d=2026120412:AOTK:surface:24 hour fcst:
"""
    q = ba.pick_pm(ba.idx_records(chem))
    assert q["pm25"]["off"] == 300 and q["pm10"]["off"] == 500 and q["pm10"]["end"] == 600, q
    atm = """\
1:0:d=2026120412:PRMSL:mean sea level:24 hour fcst:
2:10:d=2026120412:VIS:surface:24 hour fcst:
3:20:d=2026120412:TOZNE:entire atmosphere (considered as a single layer):24 hour fcst:
4:30:d=2026120412:TMP:2 m above ground:24 hour fcst:
"""
    a = ba.pick_atmos(ba.idx_records(atm))
    assert set(a) == {"vis", "ozone"} and a["ozone"]["end"] == 30
    print("OK  idx: swell 1-3, PMTF/PMTC 'Total aerosol', VIS/TOZNE seçimi")


def test_grid_helpers():
    a = np.full((9, 12), 1000.0, np.float32)
    a[4, 5] = 100.0
    m = ba.filt3(a, np.fmin)
    assert m[3:6, 4:7].max() == 100.0 and m[0, 0] == 1000.0               # 3x3 en düşük değer
    a2 = np.full((4, 6), 5.0, np.float32); a2[2, 0] = 1.0
    assert ba.filt3(a2, np.fmin)[2, 5] == 1.0                              # boylamda sarma
    assert np.isclose(ba.to_ug(np.array([2e-8, np.nan], np.float32))[0], 20.0)
    assert np.isclose(ba.to_ug(np.array([12.0, 30.0], np.float32))[0], 12.0)
    lat = np.linspace(-90, 90, 721); lon = np.linspace(-180, 179.75, 1440)
    codes = np.zeros((721, 1440), np.float32); codes[(lat > 30) & (lat < 40)] = 5
    g = ba.to_grid_nearest(dict(values=codes, lats=lat, lons=lon), 0.5)
    assert g.shape == (361, 721) and set(np.unique(g)) <= {0.0, 5.0}, np.unique(g)
    print("OK  yardımcılar: 3x3 en düşük, boylam sarması, kg/m³ -> µg/m³, en yakın düğüm")


# ---------------------------------------------------------------------------
# 2) uçtan uca (sahte sunucu)
# ---------------------------------------------------------------------------
NJ, NI = 361, 720
LAT = np.linspace(90, -90, NJ)
LON = np.linspace(0, 359.5, NI)
LA, LO = np.meshgrid(LAT, LON, indexing="ij")
LAND = (LA > 20) & (LA < 50) & (LO > 100) & (LO < 140)


def msg(values):
    return pickle.dumps(dict(gridType="regular_ll", Ni=NI, Nj=NJ, latitudeOfFirstGridPointInDegrees=90.0,
                             latitudeOfLastGridPointInDegrees=-90.0, longitudeOfFirstGridPointInDegrees=0.0,
                             longitudeOfLastGridPointInDegrees=359.5, iScansNegatively=0, values=np.asarray(values, np.float32)))


def ec_values(key, s):
    if key == "t2m": return 273.15 + 25 * np.cos(rad(LA)) + 0.02 * s
    if key == "d2m": return 273.15 + 20 * np.cos(rad(LA)) - 3
    if key == "u10": return 4 + 0 * LA
    if key == "v10": return 2 + 0 * LA
    if key == "msl": return 101300 + 1500 * np.sin(rad(LO)) + 5 * s
    if key == "skt": return np.where(LAND, 300.0, 288.0 + 0 * LA)
    if key == "ptype": return np.where(LA > 50, 5.0, np.where(LA > 40, 1.0, 0.0))
    if key == "t850": return 273.15 + 5 + 10 * np.cos(rad(LA))
    if key == "u500": return 20 + 0 * LA
    if key == "v500": return 6 + 0 * LA
    raise KeyError(key)


EC_META = {"t2m": ("2t", "sfc", None), "d2m": ("2d", "sfc", None), "u10": ("10u", "sfc", None), "v10": ("10v", "sfc", None),
           "msl": ("msl", "sfc", None), "skt": ("skt", "sfc", None), "ptype": ("ptype", "sfc", None),
           "t850": ("t", "pl", "850"), "u500": ("u", "pl", "500"), "v500": ("v", "pl", "500")}


def write_ec(root, steps, hide_ptype=False):
    base = Path(root) / "20261204" / "12z" / "ifs" / "0p25"
    for s in steps:
        d = base / "oper"; d.mkdir(parents=True, exist_ok=True)
        blob, lines = b"", []
        for key, (param, lev, level) in EC_META.items():
            if hide_ptype and key == "ptype":
                continue
            m = msg(ec_values(key, s))
            rec = dict(param=param, levtype=lev, _offset=len(blob), _length=len(m), step=str(s))
            if level: rec["levelist"] = level
            lines.append(json.dumps(rec)); blob += m
        (d / f"20261204120000-{s}h-oper-fc.grib2").write_bytes(blob)
        (d / f"20261204120000-{s}h-oper-fc.index").write_text("\n".join(lines) + "\n")
    w = base / "wave"; w.mkdir(parents=True, exist_ok=True)
    m = msg(np.where(LAND, np.nan, 1.5))
    (w / "20261204120000-0h-wave-fc.grib2").write_bytes(m)
    (w / "20261204120000-0h-wave-fc.index").write_text(json.dumps(dict(param="swh", levtype="sfc", _offset=0, _length=len(m))) + "\n")


def write_noaa(path_grib, idx_path, recs):
    """recs: [(var, level, desc, extra, values)] -> .grib2 + NOAA .idx"""
    blob, lines = b"", []
    for i, (var, level, desc, extra, vals) in enumerate(recs, 1):
        m = msg(vals)
        lines.append(f"{i}:{len(blob)}:d=2026120412:{var}:{level}:{desc}:{extra}")
        blob += m
    Path(path_grib).parent.mkdir(parents=True, exist_ok=True)
    Path(path_grib).write_bytes(blob)
    Path(idx_path).write_text("\n".join(lines) + "\n")


def write_gfs(root, steps):
    for s in steps:
        d = f"{s} hour fcst"
        wv = [("WIND", "surface", d, "", 5 + 0 * LA), ("HTSGW", "surface", d, "", 2 + 0 * LA)]
        for n, (h, p, dr) in enumerate([(1.6, 11.0, 250.0), (0.8, 8.0, 120.0), (0.3, 6.0, 40.0)], 1):
            wv.append(("SWELL", f"{n} in sequence", d, "", np.where(LAND, np.nan, h + 0 * LA)))
        for n, (h, p, dr) in enumerate([(1.6, 11.0, 250.0), (0.8, 8.0, 120.0), (0.3, 6.0, 40.0)], 1):
            wv.append(("SWPER", f"{n} in sequence", d, "", np.where(LAND, np.nan, p + 0 * LA)))
        for n, (h, p, dr) in enumerate([(1.6, 11.0, 250.0), (0.8, 8.0, 120.0), (0.3, 6.0, 40.0)], 1):
            wv.append(("SWDIR", f"{n} in sequence", d, "", np.where(LAND, np.nan, dr + 0 * LA)))
        g = Path(root) / "gfs.20261204" / "12" / "wave" / "gridded" / f"gfswave.t12z.global.0p25.f{s:03d}.grib2"
        write_noaa(g, str(g) + ".idx", wv)
        vis = np.full_like(LA, 24000.0); vis[200, 300] = 150.0                   # tek hücrelik yoğun sis
        at = [("PRMSL", "mean sea level", d, "", 101300 + 0 * LA), ("VIS", "surface", d, "", vis),
              ("TOZNE", "entire atmosphere (considered as a single layer)", d, "", 300 + 40 * np.cos(rad(LA))), ("TMP", "2 m above ground", d, "", 280 + 0 * LA)]
        a = Path(root) / "gfs.20261204" / "12" / "atmos" / f"gfs.t12z.pgrb2.0p25.f{s:03d}"
        write_noaa(a, str(a) + ".idx", at)


def write_gefs(root, steps):
    for s in steps:
        d = f"{s} hour fcst"
        recs = [("PMTF", "surface", d, "aerosol=Dust dry:aerosol_size <2.5e-06", 1e-9 + 0 * LA),
                ("PMTF", "surface", d, "aerosol=Total aerosol:aerosol_size <2.5e-06", 1.2e-8 * (1 + np.sin(rad(LO)) * .5)),
                ("PMTC", "surface", d, "aerosol=Total aerosol:aerosol_size <1e-05", 2.5e-8 + 0 * LA),
                ("AOTK", "surface", d, "", 0.1 + 0 * LA)]
        g = Path(root) / "gefs.20261204" / "12" / "chem" / "pgrb2ap25" / f"gefs.chem.t12z.a2d_0p25.f{s:03d}.grib2"
        write_noaa(g, str(g) + ".idx", recs)


def read_field(out, man, key):
    e = man["fields"][key]
    raw = gzip.decompress((Path(out) / e["file"]).read_bytes())
    n = e["rows"] * e["cols"] * 2
    assert len(raw) == n * len(e["steps"]), (len(raw), n, len(e["steps"]))
    arr = {}
    for i, s in enumerate(e["steps"]):
        q = ba.unpack_step(raw[i * n:(i + 1) * n], e["rows"], e["cols"])
        arr[s] = np.where(q == e["nan"], np.nan, (q.astype(np.float64) - e["off"]) / e["scale"])
    return e, arr


def at(a, e, lat, lon):
    return a[int(round((lat - e["minLat"]) / e["grid"])), int(round((lon - e["minLon"]) / e["grid"]))]


def test_end_to_end():
    tmp = tempfile.TemporaryDirectory()
    root = Path(tmp.name) / "srv"
    ba.EC_STEPS, ba.EC_SST_STEPS, ba.GFS_STEPS, ba.GEFS_STEPS = [0, 3, 6, 24], [0, 24], [0, 3, 6, 24], [0, 3, 6]
    ba.GFS_VIS_MAX = 144
    write_ec(root, ba.EC_STEPS)
    write_gfs(root, ba.GFS_STEPS)
    write_gefs(root, ba.GEFS_STEPS)
    srv, url = serve(root)
    bg.SOURCES["aws"] = url
    ba.GFS_ROOTS = [("aws", url)]
    ba.GEFS_ROOT = url
    out = Path(tmp.name) / "aux"
    site = Path(tmp.name) / "site"; site.mkdir()
    (site / "manifest.json").write_text(json.dumps({"run": "2026-12-04T12:00:00Z"}))
    now = RUN + dt.timedelta(hours=9)
    rc = ba.main(["--site-root", str(site), "--out", str(out), "--sources", "aws", "--workers", "3", "--now", now.isoformat(), "--max-aux-mb", "50"])
    assert rc == 0
    man = json.loads((out / "manifest.json").read_text())
    want = {"msl", "t850", "shear", "sst", "fdelta", "ptype", "swth", "sw1h", "sw1p", "sw1d", "sw2h", "sw2p", "sw2d", "ozone", "vis", "pm25", "pm10"}
    assert want <= set(man["fields"]), want - set(man["fields"])

    e, a = read_field(out, man, "msl")
    assert e["grid"] == 0.5 and e["rows"] == 361 and e["cols"] == 721 and e["steps"] == [0, 3, 6, 24] and e["run"] == "2026-12-04T12:00:00Z"
    close(at(a[0], e, 0, 90), 1013 + 15, 0.11, "msl 90E")                       # 1013 + 15*sin(90°)
    close(at(a[24], e, 0, 90) - at(a[0], e, 0, 90), 0.05 * 24, 0.11, "msl adım farkı")
    close(at(a[0], e, 10, -180), 1013.0, 0.11, "msl -180 sütunu = 180")         # sarma sütunu
    e, a = read_field(out, man, "t850")
    close(at(a[0], e, 0, 10), 15.0, 0.11, "t850 ekvator")
    e, a = read_field(out, man, "shear")
    close(at(a[0], e, 30, 0), float(np.hypot(20 - 4, 6 - 2)), 0.11, "makas = |V500 - V10|")
    e, a = read_field(out, man, "sst")
    assert e["steps"] == [0, 24]
    close(at(a[0], e, 0, 0), 15.0, 0.11, "sst deniz")
    assert np.isnan(at(a[0], e, 35, 120)), "karada sst olmamalı"
    e, a = read_field(out, man, "fdelta")
    assert -40 < at(a[0], e, 0, 0) < 15 and np.isfinite(a[0]).all()
    e, a = read_field(out, man, "ptype")
    assert at(a[0], e, 60, 0) == 5.0 and at(a[0], e, 45, 0) == 1.0 and at(a[0], e, 10, 0) == 0.0
    e, a = read_field(out, man, "swth")
    close(at(a[0], e, 0, 0), float(np.sqrt(1.6 ** 2 + .8 ** 2 + .3 ** 2)), 0.011, "toplam ölü dalga")
    assert np.isnan(at(a[0], e, 35, 120)), "karada dalga olmamalı"
    e, a = read_field(out, man, "sw1d")
    close(at(a[3], e, -20, 30), 250.0, 0.11, "sw1 yönü")
    e, a = read_field(out, man, "ozone")
    assert e["grid"] == 1.0
    close(at(a[0], e, 0, 0), 340.0, 0.11, "ozon")
    e, a = read_field(out, man, "vis")
    close(at(a[0], e, 0, 0), 24000.0, 10.1, "görüş")
    assert float(np.nanmin(a[0])) <= 150.1, "yoğun sis hücresi 3x3 en düşükle korunmalı"
    e, a = read_field(out, man, "pm25")
    assert e["steps"] == [0, 3, 6]
    close(at(a[0], e, 0, 90), 12.0 * 1.5, 0.11, "pm2.5 µg/m³")
    e, a = read_field(out, man, "pm10")
    close(at(a[0], e, 0, 0), 25.0, 0.11, "pm10 µg/m³")
    print(f"OK  uçtan uca: {len(man['fields'])} alan, toplam {sum(f['bytes'] for f in man['fields'].values()) / 1e6:.2f} MB")

    # ---- kısmi başarısızlık: ptype ve GEFS yok -> geri kalan yine yazılır
    out2 = Path(tmp.name) / "aux2"
    write_ec(root, ba.EC_STEPS, hide_ptype=True)
    for p in (root / "gefs.20261204").rglob("*"):
        if p.is_file():
            p.unlink()
    rc = ba.main(["--out", str(out2), "--sources", "aws", "--workers", "3", "--now", now.isoformat()])
    assert rc == 0
    m2 = json.loads((out2 / "manifest.json").read_text())
    assert "ptype" not in m2["fields"] and "pm25" not in m2["fields"] and "msl" in m2["fields"] and "swth" in m2["fields"], set(m2["fields"])
    print("OK  kısmi başarısızlık: eksik kaynak diğer alanları engellemez")

    # ---- yanlış birimli veri atılır (PM2.5 ortalaması imkânsız büyük)
    write_gefs(root, ba.GEFS_STEPS)
    for p in (root / "gefs.20261204").rglob("*.grib2"):
        key = p.with_name(p.name + ".idx")
        txt = key.read_text().replace("PMTF", "PMTX")                       # PMTF kayıtları artık bulunmaz
        key.write_text(txt)
    out3 = Path(tmp.name) / "aux3"
    rc = ba.main(["--out", str(out3), "--sources", "aws", "--only", "gefs", "--now", now.isoformat()])
    m3 = json.loads((out3 / "manifest.json").read_text()) if (out3 / "manifest.json").exists() else {"fields": {}}
    assert "pm25" not in m3["fields"] and "pm10" in m3["fields"]
    # ortalama kontrolü
    ok, _ = ba.mean_ok("pm25", {0: np.full((3, 3), 5000.0, np.float32)})
    assert not ok
    ok, _ = ba.mean_ok("msl", {0: np.full((3, 3), 1012.0, np.float32)})
    assert ok
    print("OK  değer aralığı denetimi: bozuk alan yayınlanmaz")

    # ---- bütçe: küçük bütçede düşük öncelikli alanlar atılır
    out4 = Path(tmp.name) / "aux4"
    write_ec(root, ba.EC_STEPS)
    ba.main(["--out", str(out4), "--sources", "aws", "--only", "ecmwf", "--max-aux-mb", "0.02", "--now", now.isoformat()])
    m4 = json.loads((out4 / "manifest.json").read_text()) if (out4 / "manifest.json").exists() else {"fields": {}}
    left = sum(f["bytes"] for f in m4["fields"].values())
    assert left <= 0.02e6 or len(m4["fields"]) <= 1, (left, list(m4["fields"]))
    print("OK  bütçe: düşük öncelikliler atıldı")
    srv.shutdown()
    tmp.cleanup()


if __name__ == "__main__":
    test_codec()
    test_feels()
    test_idx_and_picks()
    test_grid_helpers()
    test_end_to_end()
    print("\nTÜM aux TESTLERİ GEÇTİ")
