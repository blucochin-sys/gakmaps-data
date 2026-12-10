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


def gdacs_test():
    now = dt.datetime(2026, 12, 10, 1, tzinfo=dt.timezone.utc)

    def feat(eid, ep, name, cur, todate, sev, xy):
        return {"type": "Feature", "geometry": {"type": "Point", "coordinates": xy},
                "properties": {"eventid": eid, "episodeid": ep, "eventname": name, "iscurrent": cur, "fromdate": "2026-12-03T06:00:00", "todate": todate,
                               "severitydata": {"severity": sev, "severityunit": "km/h"}, "source": "RSMC"}}

    def pt(n, label, lon, lat):
        ring = [[lon, lat], [lon + 0.0015, lat], [lon, lat + 0.0015], [lon, lat]]
        return {"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]}, "properties": {"Class": f"Point_Polygon_Point_{n}", "polygonlabel": label}}

    lst = {"features": [feat(1001353, 28, "BERTRAND-27", "true", "2026-12-09T06:00:00", 242.776224, [79.83, -7.32]),
                        feat(1001355, 5, "KAANI-26", "true", "2026-12-09T06:00:00", 120.3696, [88.1, 12.4]),
                        feat(1001354, 4, "XAVIER-26", "false", "2026-12-05T00:00:00", 83.3328, [160.0, -12.0]),
                        feat(1000001, 1, "OLD-20", "false", "2026-11-01T00:00:00", 90.0, [10.0, 10.0])]}
    geoms = {"1001353": {"features": [pt(26, "09/12 00:00 UTC", 80.14, -7.06), pt(27, "09/12 06:00 UTC", 79.83, -7.35), pt(28, "09/12 18:00 UTC", 79.19, -7.91),
                                      pt(29, "10/12 06:00 UTC", 78.36, -8.43), {"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [[[1, 1], [2, 2], [1, 1]]]}, "properties": {"Class": "Poly_Green", "polygonlabel": "60 km/h"}}]}}
    s = tc.parse_gdacs(lst, geoms, now)
    names = [x["name"] for x in s]
    assert names == ["Bertrand", "Kaani", "Xavier"], names
    b = s[0]
    assert b["active"] and b["basin"] == "SI" and b["cat"] == 4 and b["kmh"] == 243 and b["lat"] == -7.32 and b["lon"] == 79.83, b
    assert len(b["track"]) == 2 and b["track"][-1][2] == 131 and len(b["forecast"]) == 2 and b["forecast"][0][2] == "2026-12-09T18:00Z", b
    assert s[1]["basin"] == "NI" and s[2]["basin"] == "SP" and not s[2]["active"]
    # birleştirme: IBTrACS'ta eski konumlu Bertrand varsa GDACS daha yeniyse yerini alır, adsız IBTrACS fırtınası korunur
    old = {"id": "SI012026", "name": "Bertrand", "time": "2026-12-06T00:00Z", "ageH": 97.0, "active": False, "kt": 80, "track": [[-5, 85, 80, "2026-12-05T00:00Z"], [-5.2, 84, 85, "2026-12-06T00:00Z"]], "peakKt": 90, "peakCat": 2}
    other = {"id": "WP022026", "name": "Adsız", "time": "2026-12-09T00:00Z", "ageH": 25.0, "active": True, "kt": 30, "track": [], "peakKt": 30, "peakCat": "TD"}
    m = tc.merge_storms([old, other], s)
    ids = {x["name"]: x for x in m}
    assert set(ids) == {"BERTRAND", "KAANI", "XAVIER", "Adsız"} or set(ids) == {"Bertrand", "Kaani", "Xavier", "Adsız"}, set(ids)
    bb = [x for x in m if x["name"] == "Bertrand"][0]
    assert bb["id"] == "GDACS1001353" and len(bb["track"]) == 4 and bb["peakKt"] == 131, bb
    assert tc.basin_of(25, -60) == "NA" and tc.basin_of(15, -120) == "EP" and tc.basin_of(20, 130) == "WP" and tc.basin_of(-20, 60) == "SI"
    print("test_tc (GDACS): tamam")


if __name__ == "__main__":
    main()
    gdacs_test()
