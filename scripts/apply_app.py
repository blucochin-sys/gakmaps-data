#!/usr/bin/env python3
"""Hızlı yayın: yayındaki site klasörünün üzerine yalnızca app/ içeriğini uygular (veri yeniden üretilmez).

build_grib.write_site_extras ile aynı kuralı izler: app/ siteye kopyalanır, 'klasor__alt__dosya.ext' adlı düz dosyalar iç içe klasörlere taşınır.
Kullanım:  python scripts/apply_app.py --site site [--app app]
"""
from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path


def apply(site: Path, app: Path) -> int:
    if not (app / "index.html").is_file():
        raise SystemExit("app/index.html yok")
    if not (site / "manifest.json").is_file():
        raise SystemExit("site/manifest.json yok: taban site geçerli görünmüyor")
    flat = [p.name for p in app.iterdir() if p.is_file() and "__" in p.name]
    shutil.copytree(app, site, dirs_exist_ok=True)
    n = 0
    for name in sorted(flat):
        p = site / name
        if not p.is_file():
            continue
        dest = site.joinpath(*[".well-known" if x == "well-known" else x for x in name.split("__")])   # nokta ile başlayan klasör
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(p), str(dest))
        n += 1
    (site / ".nojekyll").write_text("")
    print(f"[app] uygulama siteye uygulandı; iç içe yerleştirilen: {n}", flush=True)
    return n


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", default="site")
    ap.add_argument("--app", default=str(Path(__file__).resolve().parent.parent / "app"))
    a = ap.parse_args(argv)
    apply(Path(a.site), Path(a.app))
    return 0


if __name__ == "__main__":
    sys.exit(main())
