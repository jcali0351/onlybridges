"""Low bridges and weight limits for the truck and RV checker (low-clearance.html, cms/roads.js).

  python tools/build_clearance.py

From the National Bridge Inventory's full 2024 records (data/nbi_hist/.cache/2024, downloaded by tools/nbi_history.py):
  item 54A/54B  the minimum vertical clearance UNDER the bridge, kept when the feature beneath is a highway (54A = H)
  item 53       the minimum vertical clearance OVER the bridge deck (through trusses and arches, covered bridges)
  item 41       open, posted for load, posting recommended, shored, temporary, or closed
Only bridges with something to warn about are kept: a clearance under 5.5 m (18 ft) or a load posting or closure.
Railroad bridges over roads aren't in the inventory (it covers highway bridges), so OpenStreetMap's signed height limits on
U.S. roads are added too (data/osm/us_maxheight.tsv, a QLever query of every road with maxheight; ODbL): state "OSM".
Writes data/site/nbi/clr/<lat>_<lon>.json (1° tiles like nbi/t) and nbi/clr/index.json.
Rows: [state, structure number or OSM id, lat, lon, under_m, over_m, status, name, crosses]
"""
import csv, glob, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "nbi_hist", ".cache", "2024")
OUT = os.path.join(ROOT, "data", "site", "nbi", "clr")
FIPS = {"01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE", "11": "DC", "12": "FL", "13": "GA",
        "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD", "25": "MA",
        "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY",
        "37": "NC", "38": "ND", "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD", "47": "TN", "48": "TX",
        "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV", "55": "WI", "56": "WY", "72": "PR", "78": "VI"}
LIMIT = 5.5
WARN_STATUS = {"B", "D", "E", "K", "P", "R"}
NOTROAD = {"footway", "cycleway", "path", "pedestrian", "steps", "bridleway", "corridor", "elevator"}
FEET = re.compile(r"(\d+(?:\.\d+)?)\s*(?:'|ft|feet)\s*(?:(\d+(?:\.\d+)?)\s*(?:\"|''|in)?)?")
METRES = re.compile(r"(\d+(?:\.\d+)?)\s*(?:m|meters?)?")


def deg(v, lon=False):
    """NBI coordinates: DDMMSSss (lat) / DDDMMSSss (lon)."""
    s = str(v or "").strip()
    if not s.isdigit() or int(s) == 0:
        return None
    s = s.zfill(9 if lon else 8)
    d, m, sec = int(s[:-6]), int(s[-6:-4]), int(s[-4:]) / 100
    x = d + m / 60 + sec / 3600
    return -x if lon else x


def num(v):
    try:
        return float(str(v).strip())
    except ValueError:
        return 0.0


def maxheight(s):
    """OpenStreetMap maxheight → metres: 13'6", 12', 4.1, 4.1 m, 12 ft, 15.5', 8ft 9in. None for default/none/unknown."""
    s = s.strip().strip('"').replace('""', '"').strip()
    m = FEET.fullmatch(s)
    if m:
        return round(float(m.group(1)) * .3048 + float(m.group(2) or 0) * .0254, 2)
    m = METRES.fullmatch(s)
    return float(m.group(1)) if m else None


def tidy(s):
    return " ".join(str(s or "").replace("'", "").split()).title()


def main():
    tiles, n, kinds = {}, 0, {"under": 0, "over": 0, "status": 0}
    for f in sorted(glob.glob(os.path.join(SRC, "*.txt"))):
        with open(f, encoding="latin-1", newline="") as fh:
            for r in csv.DictReader(fh, quotechar="'"):
                st = FIPS.get(str(r.get("STATE_CODE_001", "")).strip().zfill(2))
                if not st:
                    continue
                lat, lon = deg(r.get("LAT_016")), deg(r.get("LONG_017"), True)
                if not lat or not lon or not (17 < lat < 72) or not (-180 < lon < -60):
                    continue
                under = num(r.get("VERT_CLR_UND_054B")) if str(r.get("VERT_CLR_UND_REF_054A", "")).strip() == "H" else 0
                over = num(r.get("VERT_CLR_OVER_MT_053"))
                under = under if 0.5 < under < LIMIT else 0
                over = over if 0.5 < over < LIMIT else 0
                status = str(r.get("OPEN_CLOSED_POSTED_041", "")).strip()
                if not under and not over and status not in WARN_STATUS:
                    continue
                n += 1
                kinds["under"] += bool(under); kinds["over"] += bool(over); kinds["status"] += status in WARN_STATUS
                key = "%d_%d" % (int(lat // 1), int(lon // 1))
                tiles.setdefault(key, []).append([st, str(r.get("STRUCTURE_NUMBER_008", "")).strip(), round(lat, 5), round(lon, 5), round(under, 2), round(over, 2),
                                                  status if status in WARN_STATUS else "", tidy(r.get("FACILITY_CARRIED_007"))[:60], tidy(r.get("FEATURES_DESC_006A"))[:60]])
    # OpenStreetMap: signed height limits on roads (rail bridges, tunnels, gantries), for vehicles on the road
    osm = 0
    with open(os.path.join(ROOT, "data", "osm", "us_maxheight.tsv"), encoding="utf-8") as fh:
        for i, line in enumerate(fh):
            p = line.rstrip("\n").split("\t")
            if i == 0 or len(p) < 7:
                continue
            v, hw = maxheight(p[1]), p[3].strip('"')
            if v is None or hw in NOTROAD or not (1.5 < v < LIMIT):
                continue
            try:
                lat, lon = float(p[5]), float(p[6])
            except ValueError:
                continue
            osm += 1
            key = "%d_%d" % (int(lat // 1), int(lon // 1))
            oid = p[0].strip("<>").replace("https://www.openstreetmap.org/", "")
            tiles.setdefault(key, []).append(["OSM", oid, round(lat, 5), round(lon, 5), v, 0, "", tidy(p[2].strip('"'))[:60] or tidy(p[4].strip('"'))[:60], ""])
    kinds["osm"] = osm
    os.makedirs(OUT, exist_ok=True)
    for f in glob.glob(os.path.join(OUT, "*.json")):
        os.remove(f)
    for k, rows in tiles.items():
        json.dump({"rows": rows}, open(os.path.join(OUT, k + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({k: len(v) for k, v in tiles.items()}, open(os.path.join(OUT, "index.json"), "w"), separators=(",", ":"))
    size = sum(os.path.getsize(p) for p in glob.glob(os.path.join(OUT, "*.json")))
    print(n, "inventory bridges,", osm, "OpenStreetMap height limits", kinds, len(tiles), "tiles", "%.1f MB" % (size / 1e6))


if __name__ == "__main__":
    main()
