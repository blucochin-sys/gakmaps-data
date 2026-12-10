#!/usr/bin/env python3
"""Önceki yayından eksik isteğe bağlı veri klasörlerini geri getirir (bir adım başarısız olunca eski veri kaybolmasın).

Kullanım:
  python scripts/restore_prev.py --site site --check            # eksik varsa 1, yoksa 0 döner, eksikleri yazar
  python scripts/restore_prev.py --site site --zip onceki.zip   # artifact.tar içindeki eksik klasörleri çıkarır
"""
from __future__ import annotations

import argparse
import io
import sys
import tarfile
import zipfile
from pathlib import Path

# klasör -> mutlaka bulunması gereken dosya (yoksa klasör "eksik" sayılır)
NEED = {"aux": "manifest.json", "gfs": "manifest.json", "icon": "manifest.json", "series": "ecmwf/index.json", "tc": "active.json"}


def missing(site: Path):
    return [d for d, f in NEED.items() if not (site / d / f).is_file()]


def restore(site: Path, zpath: Path) -> list[str]:
    miss = missing(site)
    if not miss:
        return []
    got = []
    with zipfile.ZipFile(zpath) as z:
        name = next((n for n in z.namelist() if n.endswith(".tar")), None)
        if not name:
            raise SystemExit("zip içinde .tar yok")
        with z.open(name) as fh, tarfile.open(fileobj=io.BufferedReader(fh), mode="r|") as tf:
            for m in tf:
                p = m.name[2:] if m.name.startswith("./") else m.name
                top = p.split("/", 1)[0]
                if top not in miss or not m.isfile():
                    continue
                dest = site / p
                dest.parent.mkdir(parents=True, exist_ok=True)
                with tf.extractfile(m) as src, open(dest, "wb") as out:
                    while True:
                        b = src.read(1 << 20)
                        if not b:
                            break
                        out.write(b)
    # yalnız manifesti tam gelen klasörler geri getirilmiş sayılır
    for d in miss:
        if (site / d / NEED[d]).is_file():
            got.append(d)
        else:
            import shutil
            shutil.rmtree(site / d, ignore_errors=True)
    return got


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", default="site")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--zip")
    a = ap.parse_args(argv)
    site = Path(a.site)
    if a.check:
        m = missing(site)
        print("[restore] eksik: " + (", ".join(m) if m else "yok"), flush=True)
        return 1 if m else 0
    if not a.zip:
        raise SystemExit("--check ya da --zip ver")
    got = restore(site, Path(a.zip))
    print("[restore] geri getirildi: " + (", ".join(got) if got else "hiçbiri"), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
