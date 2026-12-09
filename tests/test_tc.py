#!/usr/bin/env python3
"""build_tc.py testi: sentetik IBTrACS ACTIVE CSV'sini ayrıştırır. Çalıştır: python tests/test_tc.py"""
import csv
import datetime as dt
import io
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import build_tc as tc  # noqa: E402

cols = "SID,SEASON,NUMBER,BASIN,SUBBASIN,NAME,ISO_TIME,NATURE,LAT,LON,WMO_AGENCY,USA_AGENCY,USA_WIND,USA_PRES,WMO_WIND,WMO_PRES,STORM_SPEED,STORM_DIR".split(",")
now = dt.datetime(2026, 12, 10, 12, tzinfo=dt.timezone.utc)


def row(sid, name, hrs, wind, basin="NA", nature="TS"):
    d = dict.fromkeys(cols, "")
    d.update(SID=sid, SEASON="2026", NUMBER="1", BASIN=basin, NAME=name, NATURE=nature, LAT="15.5", LON="-60.2", USA_WIND=str(wind), USA_PRES="970",
             ISO_TIME=(now - dt.timedelta(hours=hrs)).strftime("%Y-%m-%d %H:%M:%S"))
    return [d[c] for c in cols]


def main():
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(cols)
    w.writerow([""] * len(cols))
    for h, k in ((12, 60), (6, 90), (0, 115)):
        w.writerow(row("A1", "AMY", h, k))
    w.writerow(row("B2", "NOT_NAMED", 100, 30))
    w.writerow(row("C3", "ZED", 3, 50, nature="NR"))
    s = tc.parse(buf.getvalue(), now)
    assert [x["id"] for x in s] == ["A1", "B2"], s
    a = s[0]
    assert a["name"] == "Amy" and a["kt"] == 115 and a["kmh"] == 213 and a["cat"] == 4 and a["active"] and a["peakCat"] == 4 and len(a["track"]) == 3
    assert s[1]["name"] == "Adsız" and not s[1]["active"] and s[1]["cat"] == "TD"
    assert tc.category(33) == "TD" and tc.category(34) == "TS" and tc.category(64) == 1 and tc.category(137) == 5 and tc.category(None) is None
    print("test_tc: tamam")


if __name__ == "__main__":
    main()
