"""How often boats pass the drawbridges, from NOAA's public ship-tracking archive (AIS, marinecadastre.gov, public domain).

  python tools/build_ais.py DIR_OF_AIS_ZIPS      (e.g. AIS_2024_07_10.zip … from https://coast.noaa.gov/htdata/CMSP/AISDataHandler/)

For each drawbridge in data/site/live/lifts.json, counts the vessels that pass within 150 m while moving (over 0.5 knots),
one passage per vessel per bridge per hour, on each sample day. Writes data/cms/ais_lifts.json, read by tools/build_lifts.py:
{bridge id: {"days": n, "per_day": average passages, "hours": [24 local-hour shares], "kinds": {kind: share}, "big": share
of passages by vessels taller or larger (cargo, tanker, tug and tow, passenger)}}.
Not live: a sample of days across the seasons. Many small boats don't carry AIS, so real openings can be more frequent.
"""
import csv, glob, io, json, math, os, sys, zipfile
from collections import defaultdict
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = 150  # metres


def kind(t):
    t = int(t) if str(t).isdigit() else 0
    return ("Tug and tow" if t in (31, 32, 52) or 21 <= t <= 25 else "Cargo" if 70 <= t <= 79 else "Tanker" if 80 <= t <= 89 else "Passenger" if 60 <= t <= 69
            else "Sailboat" if t == 36 else "Pleasure craft" if t == 37 else "Fishing" if t == 30 else "Other")


def main(src):
    lifts = json.load(open(os.path.join(ROOT, "data", "site", "live", "lifts.json"), encoding="utf-8"))
    cell = defaultdict(list)
    for b in lifts:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                cell[(math.floor(b["lat"] * 100) + dy, math.floor(b["lon"] * 100) + dx)].append(b)
    tz = {b["id"]: ZoneInfo(b["tz"]) for b in lifts}
    seen = set()                  # (bridge, day, mmsi, utc hour)
    hours = defaultdict(lambda: [0] * 24); kinds = defaultdict(lambda: defaultdict(int)); days = set()
    for z in sorted(glob.glob(os.path.join(src, "AIS_*.zip"))):
        day = os.path.basename(z)[4:14]; days.add(day); n = 0
        with zipfile.ZipFile(z) as zf:
            name = [x for x in zf.namelist() if x.endswith(".csv")][0]
            with zf.open(name) as fh:
                rd = csv.reader(io.TextIOWrapper(fh, encoding="utf-8", errors="replace"))
                head = next(rd); ix = {h: i for i, h in enumerate(head)}
                iM, iT, iLa, iLo, iS, iV = ix["MMSI"], ix["BaseDateTime"], ix["LAT"], ix["LON"], ix["SOG"], ix["VesselType"]
                for row in rd:
                    n += 1
                    try:
                        lat, lon = float(row[iLa]), float(row[iLo])
                    except (ValueError, IndexError):
                        continue
                    bs = cell.get((math.floor(lat * 100), math.floor(lon * 100)))
                    if not bs:
                        continue
                    try:
                        if float(row[iS] or 0) < .5: continue
                    except ValueError:
                        continue
                    for b in bs:
                        dy = (lat - b["lat"]) * 110540; dx = (lon - b["lon"]) * 111320 * math.cos(math.radians(lat))
                        if dx * dx + dy * dy > R * R: continue
                        t = datetime.strptime(row[iT][:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc)
                        key = (b["id"], day, row[iM], t.hour)
                        if key in seen: continue
                        seen.add(key)
                        hours[b["id"]][t.astimezone(tz[b["id"]]).hour] += 1
                        kinds[b["id"]][kind(row[iV])] += 1
        print(day, n, "rows,", len(seen), "passages so far", flush=True)
    out = {}
    for b in lifts:
        h = hours.get(b["id"])
        if not h: continue
        tot = sum(h)
        ks = kinds[b["id"]]
        out[b["id"]] = {"days": len(days), "per_day": round(tot / len(days), 1), "hours": [round(x / tot, 3) for x in h],
                        "kinds": {k: round(v / tot, 2) for k, v in sorted(ks.items(), key=lambda x: -x[1])[:4]},
                        "big": round(sum(v for k, v in ks.items() if k in ("Tug and tow", "Cargo", "Tanker", "Passenger")) / tot, 2)}
    json.dump(out, open(os.path.join(ROOT, "data", "cms", "ais_lifts.json"), "w", encoding="utf-8"), separators=(",", ":"))
    print(len(out), "bridges with passages over", len(days), "days")


if __name__ == "__main__":
    main(sys.argv[1])
