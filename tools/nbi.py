"""National Bridge Inventory -> the site's data files.

  python tools/nbi.py <NBI delimited all-states .txt> <census national_county2020.txt>

Writes (all public-domain FHWA data, compacted):
  data/site/nbi/<ST>.json   every bridge in a state, one row each (see COLS), for the directory, the map and the record page
  data/site/nbi/hist.json   every bridge listed on, eligible for or possibly eligible for the National Register (NBI item 37 = 1, 2, 3), for the national map
  data/site/nbi/summary.json  counts by state x era x type x historic status (the national map's bubbles and the stats)
  data/nbi_index.json       lat/lon/name of every bridge, for matching Wikidata bridges (not published)
"""
import csv, json, os, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "site", "nbi")

FIPS = {"01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE", "11": "DC", "12": "FL", "13": "GA",
        "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD", "25": "MA",
        "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY",
        "37": "NC", "38": "ND", "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD", "47": "TN", "48": "TX",
        "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV", "55": "WI", "56": "WY", "72": "PR", "78": "VI"}

# the row layout of data/site/nbi/<ST>.json (kept in step with cms/bridges.js)
COLS = ["id", "lat", "lon", "year", "rebuilt", "material", "type", "length_m", "max_span_m", "spans", "historic", "condition",
        "county", "carries", "crosses", "location", "adt", "owner", "lanes", "inspected", "toll", "deck_c", "super_c", "sub_c", "culvert_c"]


def era(y):
    if not y: return "u"
    return "a" if y < 1900 else "b" if y < 1930 else "c" if y < 1960 else "d" if y < 1990 else "e"


def tgroup(t):
    t = int(t or 0)
    if t in (9, 10): return "truss"
    if t in (11, 12): return "arch"
    if t == 13: return "suspension"
    if t == 14: return "stayed"
    if t in (15, 16, 17): return "movable"
    if t == 19: return "culvert"
    if t in (1, 2, 3, 4, 5, 6, 7, 8, 21, 22): return "beam"
    return "other"


def dms(s, width):
    s = (s or "").strip()
    if not s.isdigit() or int(s) == 0: return None
    s = s.zfill(width)
    d = int(s[:width - 6]); m = int(s[width - 6:width - 4]); sec = int(s[width - 4:]) / 100
    if m >= 60 or sec >= 60: return None
    return d + m / 60 + sec / 3600


def num(s, f=float):
    try: return f(s)
    except (TypeError, ValueError): return None


def clean(s):
    s = (s or "").strip().strip("'").strip()
    return " ".join(s.split())


def main(nbi_path, county_path):
    counties = {}
    with open(county_path, encoding="utf-8", errors="replace") as fh:
        for r in csv.DictReader(fh, delimiter="|"):
            counties[r["STATEFP"] + r["COUNTYFP"]] = r["COUNTYNAME"]
    rows = collections.defaultdict(list)
    summary = collections.defaultdict(collections.Counter)
    county_names = collections.defaultdict(dict)
    with open(nbi_path, encoding="latin-1", newline="") as fh:
        rd = csv.reader(fh, quotechar="'")
        head = next(rd)
        ix = {h: i for i, h in enumerate(head)}
        g = lambda r, k: r[ix[k]] if ix[k] < len(r) else ""
        for r in rd:
            fips = g(r, "STATE_CODE_001").zfill(2)
            st = FIPS.get(fips)
            if not st or g(r, "RECORD_TYPE_005A") != "1": continue
            lat, lon = dms(g(r, "LAT_016"), 8), dms(g(r, "LONG_017"), 9)
            if lat is None or lon is None: lat = lon = None
            else:
                lon = -lon
                if st in ("GU",): lon = -lon
                # a few records carry coordinates far outside their state's box; keep them but drop the point
                if not (17 <= lat <= 72 and -180 <= lon <= -64): lat = lon = None
            year = num(g(r, "YEAR_BUILT_027"), int) or 0
            if year < 1600 or year > 2026: year = 0
            reb = num(g(r, "YEAR_RECONSTRUCTED_106"), int) or 0
            if reb < 1700 or reb > 2026: reb = 0
            cc = g(r, "COUNTY_CODE_003").zfill(3)
            if cc not in county_names[st]: county_names[st][cc] = counties.get(fips + cc, "")
            insp = g(r, "DATE_OF_INSPECT_090").strip()
            insp = insp.zfill(4) if insp.isdigit() and int(insp) else ""
            insp = ("20" + insp[2:] if len(insp) == 4 and insp[2:] < "50" else "19" + insp[2:] if len(insp) == 4 else "") + ("-" + insp[:2] if len(insp) == 4 else "")
            length = num(g(r, "STRUCTURE_LEN_MT_049"))
            row = [g(r, "STRUCTURE_NUMBER_008").strip(),
                   round(lat, 4) if lat else 0, round(lon, 4) if lon else 0, year, reb,
                   int(g(r, "STRUCTURE_KIND_043A") or 0), int(g(r, "STRUCTURE_TYPE_043B") or 0),
                   round(length, 1) if length else 0, round(num(g(r, "MAX_SPAN_LEN_MT_048")) or 0, 1),
                   (num(g(r, "MAIN_UNIT_SPANS_045"), int) or 0) + (num(g(r, "APPR_SPANS_046"), int) or 0),
                   int(g(r, "HISTORY_037") or 0) if g(r, "HISTORY_037").strip().isdigit() else 0,
                   g(r, "BRIDGE_CONDITION").strip(), cc,
                   clean(g(r, "FACILITY_CARRIED_007")).title(), clean(g(r, "FEATURES_DESC_006A")).title(), clean(g(r, "LOCATION_009")),
                   num(g(r, "ADT_029"), int) or 0, g(r, "OWNER_022").strip(), num(g(r, "TRAFFIC_LANES_ON_028A"), int) or 0, insp,
                   g(r, "TOLL_020").strip(), g(r, "DECK_COND_058").strip(), g(r, "SUPERSTRUCTURE_COND_059").strip(),
                   g(r, "SUBSTRUCTURE_COND_060").strip(), g(r, "CULVERT_COND_062").strip()]
            rows[st].append(row)
            h = row[10]
            summary[st][era(year) + "|" + tgroup(row[6]) + "|" + str(h)] += 1
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for st, lst in rows.items():
        # shorten ids: drop leading zeros when no two bridges in the state would collide
        short = [x[0].lstrip("0") or "0" for x in lst]
        if len(set(short)) == len(short):
            for x, s in zip(lst, short): x[0] = s
        else: print(st, "keeps full ids")
        lst.sort(key=lambda x: (x[12], x[13], x[0]))
        with open(os.path.join(OUT, st + ".json"), "w", encoding="utf-8") as fh:
            json.dump({"state": st, "cols": COLS, "counties": county_names[st], "rows": lst}, fh, separators=(",", ":"), ensure_ascii=False)
        total += len(lst)
    # the national lists use the shortened ids
    hist, index = [], []
    for st, lst in rows.items():
        for row in lst:
            if row[1]:
                index.append([st, row[0], row[1], row[2], row[13], row[14], row[3], row[10], row[6], row[7], row[5], row[12]])
                if row[10] in (1, 2, 3):
                    hist.append([st, row[0], row[1], row[2], row[3], tgroup(row[6]), row[10]] + ([(row[13] + " over " + row[14])[:70]] if row[10] < 3 else []))
    with open(os.path.join(OUT, "hist.json"), "w", encoding="utf-8") as fh:
        json.dump(hist, fh, separators=(",", ":"), ensure_ascii=False)
    geo = {}
    for st, lst in rows.items():
        pts = sorted((x[1], x[2]) for x in lst if x[1])
        if not pts: continue
        la = sorted(p[0] for p in pts); lo = sorted(p[1] for p in pts); n = len(pts)
        # median point, and a box from the 1st to the 99th percentile (a few records sit far outside their state)
        geo[st] = [la[n // 2], lo[n // 2], la[n // 100], lo[n // 100], la[-1 - n // 100], lo[-1 - n // 100]]
    with open(os.path.join(OUT, "summary.json"), "w", encoding="utf-8") as fh:
        json.dump({"source": "FHWA National Bridge Inventory, 2025 submission", "total": total, "geo": geo,
                   "states": {k: dict(v) for k, v in summary.items()}}, fh, separators=(",", ":"))
    with open(os.path.join(ROOT, "data", "nbi_index.json"), "w", encoding="utf-8") as fh:
        json.dump(index, fh, separators=(",", ":"), ensure_ascii=False)
    print(total, "bridges,", len(hist), "historic,", len(rows), "states")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
