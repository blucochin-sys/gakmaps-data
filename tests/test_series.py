#!/usr/bin/env python3
"""build_series.py testi: sentetik adım dosyalarından döşeme üretir, geri çözer ve değerleri çözümsel işlevle karşılaştırır.
Gerçek ağ/eccodes gerekmez.   Çalıştır:  python tests/test_series.py
"""
import base64
import json
import sys
import tempfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import build_series as bs  # noqa: E402

SCALE = {"t2m": 10, "u10": 10, "v10": 10, "gust": 10, "rain": 100, "snow": 100, "cape": 1}
UNIT = {"t2m": "°C", "u10": "m/s", "v10": "m/s", "gust": "m/s", "rain": "mm/h", "snow": "cm/h", "cape": "J/kg"}
rad = np.radians


def val(key, lat, lon, step):
    """Boylamda sürekli olmayan terim (0.01*lon) sarma hatasını yakalar."""
    lat, lon = np.asarray(lat, float), np.asarray(lon, float)
    if key == "t2m":
        return 20 - 0.2 * np.abs(lat) + 0.01 * lon + 0.1 * step
    if key == "u10":
        return 5 * np.cos(rad(lat)) + 0.002 * lon
    if key == "v10":
        return 3 * np.sin(rad(lon)) - 0.01 * lat
    if key == "gust":
        return 10 + 5 * np.cos(rad(lon)) + 0.01 * (lat + 90)
    if key == "rain":
        return 0.5 + 0.4 * np.sin(rad(lat * 2)) + 0.001 * step
    if key == "snow":
        return 0.2 + 0.1 * np.cos(rad(lon)) + 0.0005 * (lat + 90)
    if key == "cape":
        return 1000 + 500 * np.cos(rad(lat))
    raise KeyError(key)


def quant(key, v):
    return np.rint(np.asarray(v, float) * SCALE[key]).astype(np.int64)


def step_payload(step, grid, keys, run):
    rows, cols = int(round(180 / grid)) + 1, int(round(360 / grid))
    lat = -90 + grid * np.arange(rows)
    lon = -180 + grid * np.arange(cols)
    LA, LO = np.meshgrid(lat, lon, indexing="ij")
    fields = {}
    for k in keys:
        q = quant(k, val(k, LA, LO, step)).astype("<i2")
        fields[k] = base64.b64encode(q.tobytes()).decode("ascii")
    return {"version": 3, "run": run, "validTime": f"2026-12-02T{(6 + step) % 24:02d}:00:00Z", "stepHours": step,
            "minLat": -90, "minLon": -180, "latStep": grid, "lonStep": grid, "rows": rows, "cols": cols,
            "encoding": "int16-le-base64", "scale": {k: SCALE[k] for k in keys}, "fields": fields}


def make_set(root, steps, grids, drop=None, corrupt=None):
    """root altına manifest + steps/ yazar. drop: {adım: [alanlar]} bu adımda alan yok. corrupt: bozuk dosya yazılacak adım."""
    run = "2026-12-02T06:00:00Z"
    entries = []
    for s in steps:
        keys = [k for k in ("t2m", "u10", "v10", "gust", "rain", "snow", "cape") if k not in (drop or {}).get(s, [])]
        p = step_payload(s, grids[s], keys, run)
        rel = f"steps/s{s:03d}.json"
        (root / "steps").mkdir(parents=True, exist_ok=True)
        if s == corrupt:
            (root / rel).write_text("{bozuk json", encoding="utf-8")
        else:
            (root / rel).write_text(json.dumps(p), encoding="utf-8")
        entries.append({"step": s, "valid": p["validTime"], "file": rel, "grid": grids[s]})
    man = {"version": 3, "model": "test-model", "run": run, "generated": "2026-12-02T09:00:00Z",
           "attribution": "test", "fields": {k: {"scale": SCALE[k], "unit": UNIT[k]} for k in SCALE}, "steps": entries}
    (root / "manifest.json").write_text(json.dumps(man), encoding="utf-8")
    return man


def load_tile(site, name, idx, tx, ty):
    raw = np.frombuffer((site / "series" / name / f"{tx}_{ty}.bin").read_bytes(), dtype="<i2")
    F, T = len(idx["fields"]), len(idx["steps"])
    assert raw.size == F * bs.TN * bs.TN * T, (raw.size, F, T)
    return raw.reshape(F, bs.TN, bs.TN, T)


def expect(idx, tx, ty, ti, k):
    lat = -90 + 20 * ty + 2 * np.arange(bs.TN)
    lon = -180 + 20 * tx + 2 * np.arange(bs.TN)
    lon = ((lon + 180) % 360) - 180                       # 180° -> -180° kopyası
    LA, LO = np.meshgrid(lat, lon, indexing="ij")
    return quant(k, val(k, LA, LO, idx["steps"][ti]))


def main():
    with tempfile.TemporaryDirectory() as td:
        site = Path(td) / "site"
        steps = [0, 3, 6, 9, 12]
        grids = {0: 0.5, 3: 0.5, 6: 1.0, 9: 1.0, 12: 1.0}            # yakın + uzak ızgara karışık
        # snow 3. adımda yok (yarıdan az eksik => alan kalır); cape hiç yok sayılır (KEYS dışında)
        make_set(site, steps, grids, drop={3: ["snow"]})
        make_set(site / "gfs", [0, 3, 6], {0: 0.5, 3: 0.5, 6: 1.0})
        rc = bs.main(["--site-root", str(site), "--sets", "ecmwf,gfs,icon"])
        assert rc == 0
        assert not (site / "series" / "icon").exists(), "ICON manifesti yok: atlanmalı"

        # --- dizin dosyası
        idx = json.loads((site / "series" / "ecmwf" / "index.json").read_text(encoding="utf-8"))
        assert idx["steps"] == steps and len(idx["valid"]) == 5
        assert [f["key"] for f in idx["fields"]] == list(bs.KEYS), idx["fields"]
        assert {f["key"]: f["scale"] for f in idx["fields"]}["rain"] == 100
        assert idx["run"] == "2026-12-02T06:00:00Z" and idx["nx"] == 18 and idx["ny"] == 9 and idx["nodes"] == 11
        tiles = sorted((site / "series" / "ecmwf").glob("*.bin"))
        assert len(tiles) == 18 * 9
        assert all(t.stat().st_size == idx["bytesPerTile"] for t in tiles)

        # --- değerler: sıradan döşeme, her alan, her zaman (0.5° ve 1° adımlar karışık)
        for tx, ty in ((5, 3), (0, 0), (17, 4), (8, 8), (12, 0)):
            tile = load_tile(site, "ecmwf", idx, tx, ty)
            for fi, f in enumerate(idx["fields"]):
                for ti in range(len(steps)):
                    exp = expect(idx, tx, ty, ti, f["key"])
                    got = tile[fi, :, :, ti].astype(np.int64)
                    if f["key"] == "snow" and steps[ti] == 3:
                        assert (got == bs.Q_NAN).all(), "eksik alan 'veri yok' olmalı"
                    else:
                        assert (got == exp).all(), (tx, ty, f["key"], ti, np.abs(got - exp).max())

        # --- 180° boylamı = -180° kopyası (tx=17, son sütun) ve kutup (ty=8, son satır)
        t17 = load_tile(site, "ecmwf", idx, 17, 4)
        t2 = bs.KEYS.index("t2m")
        assert t17[t2, 3, 10, 0] == quant("t2m", val("t2m", -90 + 80 + 6, -180, 0)), "antimeridyen sarması"
        t8 = load_tile(site, "ecmwf", idx, 8, 8)
        assert t8[t2, 10, 3, 0] == quant("t2m", val("t2m", 90, -180 + 160 + 6, 0)), "kuzey kutbu satırı"

        # --- komşu döşemeler kenar düğümünü paylaşır (kesintisiz enterpolasyon için)
        a, b = load_tile(site, "ecmwf", idx, 5, 3), load_tile(site, "ecmwf", idx, 6, 3)
        assert (a[:, :, 10, :] == b[:, :, 0, :]).all(), "doğu-batı kenarı"
        a, b = load_tile(site, "ecmwf", idx, 5, 3), load_tile(site, "ecmwf", idx, 5, 4)
        assert (a[:, 10, :, :] == b[:, 0, :, :]).all(), "güney-kuzey kenarı"
        a, b = load_tile(site, "ecmwf", idx, 17, 3), load_tile(site, "ecmwf", idx, 0, 3)
        assert (a[:, :, 10, :] == b[:, :, 0, :]).all(), "dünyayı saran kenar"

        # --- GFS kümesi ayrı klasörde
        gi = json.loads((site / "series" / "gfs" / "index.json").read_text(encoding="utf-8"))
        assert gi["steps"] == [0, 3, 6] and gi["set"] == "gfs"
        g = load_tile(site, "gfs", gi, 3, 3)
        assert (g[0, :, :, 2].astype(np.int64) == expect(gi, 3, 3, 2, "t2m")).all()

    # --- bozuk adım dosyası: uyarı verir, o zaman 'veri yok' kalır, diğerleri doğru
    with tempfile.TemporaryDirectory() as td:
        site = Path(td) / "site"
        make_set(site, [0, 3, 6, 9], {0: 0.5, 3: 0.5, 6: 1.0, 9: 1.0}, corrupt=3)
        assert bs.main(["--site-root", str(site), "--sets", "ecmwf"]) == 0
        idx = json.loads((site / "series" / "ecmwf" / "index.json").read_text(encoding="utf-8"))
        tile = load_tile(site, "ecmwf", idx, 4, 4)
        assert (tile[:, :, :, 1] == bs.Q_NAN).all()
        assert (tile[0, :, :, 2].astype(np.int64) == expect(idx, 4, 4, 2, "t2m")).all()

    # --- yarıdan çoğu eksik alan atılır; zorunlu alan (t2m/u10/v10) yoksa küme atlanır
    with tempfile.TemporaryDirectory() as td:
        site = Path(td) / "site"
        steps = [0, 3, 6, 9, 12]
        make_set(site, steps, {s: 1.0 for s in steps}, drop={3: ["gust"], 6: ["gust"], 9: ["gust"], 12: ["gust"]})
        assert bs.main(["--site-root", str(site), "--sets", "ecmwf"]) == 0
        idx = json.loads((site / "series" / "ecmwf" / "index.json").read_text(encoding="utf-8"))
        assert "gust" not in [f["key"] for f in idx["fields"]], "çoğu adımda olmayan alan yazılmamalı"
    with tempfile.TemporaryDirectory() as td:
        site = Path(td) / "site"
        steps = [0, 3, 6, 9]
        make_set(site, steps, {s: 1.0 for s in steps}, drop={s: ["u10"] for s in steps})
        assert bs.main(["--site-root", str(site), "--sets", "ecmwf"]) == 1
        assert not (site / "series").exists()

    # --- boyut sınırı: sığmayan küme yazılmaz
    with tempfile.TemporaryDirectory() as td:
        site = Path(td) / "site"
        make_set(site, [0, 3], {0: 1.0, 3: 1.0})
        assert bs.main(["--site-root", str(site), "--max-site-mb", "1"]) == 1
        assert not (site / "series").exists()

    print("test_series: TAMAM")


if __name__ == "__main__":
    main()
