#!/usr/bin/env python3
"""Sahte (sentetik) GRIB mesajlarıyla işleme hattının mantığını sınar.
Gerçek eccodes gerekmez: eccodes API'sini taklit eden küçük bir sınıf kullanılır.
Çalıştır:  python tests/test_pipeline.py
"""
import base64
import datetime as dt
import json
import pickle
import sys
import tempfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import build_grib as bg  # noqa: E402

RUN = dt.datetime(2026, 12, 2, 0, tzinfo=dt.timezone.utc)
LAT = np.linspace(90, -90, 721)           # ECMWF: kuzeyden güneye
LON = np.linspace(0, 359.75, 1440)        # 0..359.75
LA, LO = np.meshgrid(LAT, LON, indexing="ij")
rad = np.radians


def fields_at(short, step):
    if short == "2t":    return 273.15 + 25 * np.cos(rad(LA)) + 3 * np.sin(rad(LO)) + 0.01 * step
    if short == "10u":   return 5 * np.sin(rad(LO)) + 0.01 * step
    if short == "10v":   return 3 * np.cos(rad(LA))
    if short in ("10fg", "10fg3"):
        return 0 * LA if (short == "10fg" and step == 0) else 12 + 4 * np.cos(rad(LA))   # gerçek veride T+0 hamlesi sıfırdır
    if short == "tp":    return step * 0.0001 * (1 + np.cos(rad(2 * LO)))            # m, birikimli
    if short == "sf":    return step * 0.00005 * (LA > 60)                          # m su eşdeğeri
    if short == "mucape": return 1500 * np.maximum(0, np.cos(rad(LA))) ** 2
    if short == "swh":
        v = 2 + np.cos(rad(LA)); v[(LA < 20) & (LA > 10) & (LO < 30)] = bg.MISSING  # kara = eksik
        return v
    if short == "mwp":   return 8 + 0 * LA
    if short == "mwd":   return (LO + 90) % 360
    raise KeyError(short)


class FakeMsg(dict):
    pass


class FakeEccodes:
    """pickle'lı mesaj listesini eccodes gibi sırayla verir."""
    def codes_grib_new_from_file(self, fh):
        try:
            return FakeMsg(pickle.load(fh))
        except EOFError:
            return None
    def codes_get(self, g, key):
        return g[key]
    def codes_set(self, g, key, val):
        g[key] = val
    def codes_get_values(self, g):
        return g["values"].ravel()
    def codes_release(self, g):
        pass


def write_fake(path, items):
    with open(path, "wb") as fh:
        for short, step in items:
            pickle.dump(dict(
                shortName=short, gridType="regular_ll", Ni=1440, Nj=721,
                latitudeOfFirstGridPointInDegrees=90.0, latitudeOfLastGridPointInDegrees=-90.0,
                longitudeOfFirstGridPointInDegrees=0.0, longitudeOfLastGridPointInDegrees=359.75,
                iScansNegatively=0, dataDate=20261202, dataTime=0, endStep=step,
                values=fields_at(short, step)), fh)
        # ilgilenmediğimiz bir alan (atlanmalı)
        pickle.dump(dict(shortName="msl", gridType="regular_ll"), fh)


def decode(payload, key):
    q = np.frombuffer(base64.b64decode(payload["fields"][key]), dtype="<i2").reshape(payload["rows"], payload["cols"])
    return np.where(q == -32768, np.nan, q / payload["scale"][key])


def at(arr, payload, lat, lon):
    r = int(round((lat - payload["minLat"]) / payload["latStep"]))
    c = int(round((lon - payload["minLon"]) / payload["lonStep"]))
    return arr[r, c]


def close(a, b, tol, msg):
    assert abs(a - b) <= tol, f"{msg}: {a} != {b} (tol {tol})"


def main():
    steps = [0, 3, 6, 9, 12, 150, 156]
    tmp = Path(tempfile.mkdtemp())
    gdir = tmp / "g"; gdir.mkdir()
    def names_for(st):
        gust = "10fg3" if st in (12,) else "10fg"           # 93-144. saatlerde ECMWF 10fg3 adını kullanır (burada T+12 ile taklit)
        return [x for x in ("2t", "10u", "10v", gust, "tp", "sf", "mucape") if not (st == 0 and x == "mucape")]
    write_fake(gdir / "sfc.grib2", [(s_, st) for st in steps for s_ in names_for(st)])
    write_fake(gdir / "wave.grib2", [(s_, st) for st in steps for s_ in bg.WAVE_PARAMS])

    fake = FakeEccodes()
    def stream():
        for f in sorted(gdir.glob("*.grib2")):
            yield from bg.read_messages(f, eccodes=fake)

    out = tmp / "site"
    now = dt.datetime(2026, 12, 2, 7, tzinfo=dt.timezone.utc)
    manifest, mb = bg.process(stream(), out, 0.5, 144, 1.0, "test", now)

    # --- şema / dosyalar
    assert [e["step"] for e in manifest["steps"]] == steps
    assert manifest["current"] == 6, manifest["current"]                      # 07:00'a kadar son adım T+6
    cur = json.load(open(out / "world_grib_grid.json"))
    assert cur["stepHours"] == 6 and cur["validTime"] == "2026-12-02T06:00:00Z"
    for k in ("rows", "cols", "latStep", "lonStep", "minLat", "minLon", "encoding", "scale", "fields"):
        assert k in cur, k
    assert (cur["rows"], cur["cols"], cur["latStep"]) == (361, 721, 0.5)
    assert cur["encoding"] == "int16-le-base64" and cur["supports"] == ["temp", "wind"]
    assert set(cur["layers"]) >= {"temp", "wind", "gust", "rain", "snow", "storm", "lightning", "wave"}

    # --- değerler ve yön (kuzey/güney, doğu/batı doğru mu?)
    p = cur
    t2m = decode(p, "t2m"); u = decode(p, "u10"); v = decode(p, "v10")
    for lat, lon in [(40, 30), (-33.5, -70.5), (0, 180), (65, -150), (-89.5, 120)]:
        exp_t = 25 * np.cos(rad(lat)) + 3 * np.sin(rad(lon)) + 0.01 * 6
        close(at(t2m, p, lat, lon), exp_t, 0.06, f"t2m {lat},{lon}")
        close(at(u, p, lat, lon), 5 * np.sin(rad(lon)) + 0.06, 0.06, f"u10 {lat},{lon}")
        close(at(v, p, lat, lon), 3 * np.cos(rad(lat)), 0.06, f"v10 {lat},{lon}")
    # 180° sütunu = -180° sütunu (uygulama sarma için ister)
    assert np.allclose(t2m[:, 0], t2m[:, -1], atol=0.11)

    # --- türetilen alanlar
    rain = decode(p, "rain"); snow = decode(p, "snow"); gust = decode(p, "gust"); cape = decode(p, "cape")
    close(at(rain, p, 10, 30), 0.1 * (1 + np.cos(rad(60))), 0.011, "rain mm/h")         # 0.0001 m/3 sa*... = 0.1 mm/sa
    close(at(rain, p, 10, 0), 0.2, 0.011, "rain lon0")
    close(at(snow, p, 70, 10), 0.05, 0.011, "snow cm/h")
    close(at(snow, p, 30, 10), 0.0, 0.011, "snow yok")
    close(at(gust, p, 0, 0), 16.0, 0.06, "gust"); close(at(cape, p, 0, 0), 1500, 1, "cape")
    # T+0'da yağış/hamle: yağış ilk aralıktan kopyalanır, hamle/CAPE T+0'da yoktur
    p0 = json.load(open(out / "steps/s000.json"))
    close(at(decode(p0, "rain"), p0, 10, 0), 0.2, 0.011, "rain T+0")
    assert "cape" not in p0["fields"]
    assert "gust" in p0["fields"] and "gust" in p0["layers"]                       # T+0 sıfır hamle -> ilk aralıktan kopyalandı
    close(at(decode(p0, "gust"), p0, 0, 0), 16.0, 0.06, "gust T+0 (T+3'ten)")
    p12 = json.load(open(out / "steps/s012.json"))                                 # 10fg3 takma adı -> gust
    close(at(decode(p12, "gust"), p12, 0, 0), 16.0, 0.06, "gust 10fg3")

    # --- dalga: kara eksik (NaN), deniz değerli
    swh = decode(p, "swh")
    assert np.isnan(at(swh, p, 15, 10)) and not np.isnan(at(swh, p, 45, 10))
    close(at(swh, p, 45, 10), 2 + np.cos(rad(45)), 0.011, "swh")
    close(at(decode(p, "mwd"), p, 0, 0), 90, 0.11, "mwd")

    # --- uzak adım: 1.0° ızgara, doğru yerleşim
    pf = json.load(open(out / "steps/s150.json"))
    assert (pf["rows"], pf["cols"], pf["latStep"], pf["lonStep"]) == (181, 361, 1.0, 1.0)
    close(at(decode(pf, "t2m"), pf, 40, 30), 25 * np.cos(rad(40)) + 3 * np.sin(rad(30)) + 1.5, 0.06, "t2m far")
    close(at(decode(pf, "rain"), pf, 10, 0), 0.2, 0.011, "rain far (6 sa aralık)")

    # --- aralık sınırları int16'ya sığıyor mu
    for k, (sc, _u, lo, hi) in bg.FIELDS.items():
        assert abs(hi * sc) < 32767 and abs(lo * sc) < 32767, k

    # --- ilk yazma bozuk kalmasın: boyut makul
    print(f"OK  adımlar={len(steps)}  toplam={mb:.1f} MB  katmanlar={cur['layers']}")
    return str(out)


def test_download():
    """Yerel sahte 'S3' sunucusuyla indirici: .index süzme, Range, yeniden deneme, isteğe bağlı dalga."""
    import http.server
    import random
    import threading

    root = Path(tempfile.mkdtemp()) / "srv"
    run = RUN
    d, h = run.strftime("%Y%m%d"), run.strftime("%H")
    rnd = random.Random(7)
    expected = {}                                            # (stream, step) -> beklenen dosya içeriği

    def make(stream, step, wanted, others):
        base = root / d / f"{h}z" / "ifs" / "0p25" / stream
        base.mkdir(parents=True, exist_ok=True)
        blob, lines, want = b"", [], b""
        entries = [(p, "sfc", True) for p in wanted] + [(p, "sfc", False) for p in others] + [("t", "pl", False)]
        rnd.shuffle(entries)
        for param, lev, keep in entries:
            chunk = bytes(rnd.getrandbits(8) for _ in range(rnd.randint(80, 300)))
            lines.append(json.dumps({"param": param, "levtype": lev, "stream": stream, "step": str(step),
                                     "_offset": len(blob), "_length": len(chunk)}))
            blob += chunk
            if keep:
                want += chunk
        name = f"{d}{h}0000-{step}h-{stream}-fc"
        (base / f"{name}.grib2").write_bytes(blob)
        (base / f"{name}.index").write_text("\n".join(lines) + "\n")
        expected[(stream, step)] = want

    steps = [0, 3, 6]
    for s in steps:
        make("oper", s, [p for p in bg.SFC_PARAMS if not (s == 0 and p in ("10fg", "tp", "sf"))], ["msl", "2d"])
    make("wave", 0, bg.WAVE_PARAMS, ["pp1d"])
    make("wave", 6, bg.WAVE_PARAMS, ["pp1d"])               # wave T+3 yok -> atlanmalı

    hits = {"flaky": 0}

    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _p(self):
            p = root / self.path.lstrip("/")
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
            if "oper" in self.path and "-3h-" in self.path and self.path.endswith(".index") and hits["flaky"] < 1:
                hits["flaky"] += 1                           # ilk istek 503: yeniden denenmeli
                self.send_response(503); self.end_headers(); return
            data = p.read_bytes()
            rng = self.headers.get("Range")
            if rng:
                a, b = rng.replace("bytes=", "").split("-")
                data = data[int(a): int(b) + 1]
                self.send_response(206)
            else:
                self.send_response(200)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    bg.SOURCES["test"] = f"http://127.0.0.1:{srv.server_address[1]}"
    bg.SOURCES["nope"] = "http://127.0.0.1:9"                # kapalı port: bağlantı reddedilir
    try:
        now = run + dt.timedelta(hours=10)
        r, avail = bg.pick_run(now, ["nope", "test"], 6)
        assert r == run and avail == ["test"], (r, avail)
        r2, avail2 = bg.pick_run(now, ["test"], 9)           # 9. saat yok -> bir önceki run'a düşer, o da yok
        assert r2 is None and avail2 == []

        work = Path(tempfile.mkdtemp())
        files = bg.download_run(run, "test", work, steps, workers=4)
        names = sorted(f.name for f in files)
        assert names == ["oper_000.grib2", "oper_003.grib2", "oper_006.grib2", "wave_000.grib2", "wave_006.grib2"], names
        for f in files:
            stream, step = f.stem.split("_")
            assert f.read_bytes() == expected[(stream, int(step))], f"{f.name}: içerik farklı"
        assert hits["flaky"] == 1                            # yeniden deneme gerçekten çalıştı
        # oper zorunlu: bir adım yoksa hata vermeli
        try:
            bg.download_run(run, "test", work, [0, 3, 6, 9], workers=2)
            raise AssertionError("eksik oper adımı hata vermedi")
        except RuntimeError as e:
            assert "oper T+9" in str(e), e
    finally:
        srv.shutdown()
    print("OK  indirici: süzme, Range, yeniden deneme, isteğe bağlı dalga")


def test_site_extras():
    """app/ klasörü varsa uygulama siteye kopyalanır; yoksa karşılama sayfası yazılır."""
    man = {"run": "r", "generated": "g", "steps": []}
    out1 = Path(tempfile.mkdtemp())
    bg.APP_DIR = Path(tempfile.mkdtemp()) / "yok"
    bg.write_site_extras(out1, man)
    assert "GakMaps veri sunucusu" in (out1 / "index.html").read_text(encoding="utf-8")
    app = Path(tempfile.mkdtemp())
    (app / "index.html").write_text("<title>APP</title>", encoding="utf-8")
    (app / "CNAME").write_text("gakmap.online", encoding="utf-8")
    bg.APP_DIR = app
    out2 = Path(tempfile.mkdtemp())
    bg.write_site_extras(out2, man)
    assert (out2 / "index.html").read_text(encoding="utf-8") == "<title>APP</title>"
    assert (out2 / "CNAME").read_text(encoding="utf-8") == "gakmap.online" and (out2 / ".nojekyll").exists()
    print("OK  site: app/ kopyalama ve yedek karşılama sayfası")


if __name__ == "__main__":
    print("çıktı:", main())
    test_download()
    test_site_extras()
