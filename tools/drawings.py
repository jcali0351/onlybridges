"""Blueprints and design drawings for the bridges -> data/site/nbi/drawings.json (the record pages' "Blueprints and drawings" panel).

  python tools/drawings.py            (polite: one Library of Congress request every 3 s, resumes from data/.drawings-cache)
  python tools/drawings.py --offline  (only what is cached; no network)

Public, free-to-use drawings of a bridge come from two places:
  1. The Historic American Engineering Record (HAER, also HABS/HALS) at the Library of Congress: measured drawings
     (sheets of elevations, plans, sections and details, drawn to the standard of construction drawings), public domain.
     Every survey in data/haer.json and every HAER id on Wikidata (P8655, data/wd_bridges.json) is looked up for its
     drawing sheets, photographs and written history (the data pages).
  2. Wikidata drawing properties, which point at Wikimedia Commons files: plan view image (P3311), sectional view (P2713),
     schematic (P5555) and technical drawing (P4896 is a 3D model, so not used). U.S. and world bridges alike.
Each survey is then tied to the NBI records it documents: by the survey's own coordinates and name (the bridge's road or
river words), or, for surveys without coordinates, by state, county and both the road and the river words. Wikidata
bridges with a HAER id are tied to the NBI the same way, from their coordinates.

Output (compact, loaded by cms/bridges.js and cms/world.js):
  {"items": {loc_id: [shelf, title, sheets, sheet_dir, photos, data_pdf, sheet_stems_or_0]},
   "nbi":   {"ST-structure": [loc_id or "~"+loc_id (same site, maybe an earlier bridge), ...]},
   "wd":    {"Q…": {"haer": [loc_id, ...], "files": [[commons file, kind], ...]}}}
Original construction plans held by bridge owners (state DOTs, railroads, cities) are not public and are not listed.
"""
import collections, glob, json, math, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
CACHE = os.path.join(ROOT, "data", ".drawings-cache")
OFFLINE = "--offline" in sys.argv
STATE_NAMES = {"AL": "alabama", "AK": "alaska", "AZ": "arizona", "AR": "arkansas", "CA": "california", "CO": "colorado", "CT": "connecticut",
               "DE": "delaware", "DC": "district of columbia", "FL": "florida", "GA": "georgia", "HI": "hawaii", "ID": "idaho", "IL": "illinois",
               "IN": "indiana", "IA": "iowa", "KS": "kansas", "KY": "kentucky", "LA": "louisiana", "ME": "maine", "MD": "maryland",
               "MA": "massachusetts", "MI": "michigan", "MN": "minnesota", "MS": "mississippi", "MO": "missouri", "MT": "montana",
               "NE": "nebraska", "NV": "nevada", "NH": "new hampshire", "NJ": "new jersey", "NM": "new mexico", "NY": "new york",
               "NC": "north carolina", "ND": "north dakota", "OH": "ohio", "OK": "oklahoma", "OR": "oregon", "PA": "pennsylvania",
               "RI": "rhode island", "SC": "south carolina", "SD": "south dakota", "TN": "tennessee", "TX": "texas", "UT": "utah",
               "VT": "vermont", "VA": "virginia", "WA": "washington", "WV": "west virginia", "WI": "wisconsin", "WY": "wyoming",
               "PR": "puerto rico", "VI": "virgin islands"}
BY_NAME = {v: k for k, v in STATE_NAMES.items()}
# words that say nothing about which bridge it is
STOP = set("""bridge bridges the of and at over on in near to a an no number spanning span viaduct trestle crossing road rd street st avenue ave
highway hwy route rte sr us us- state county co cr hw creek crk ck river riv r branch br fork fk run brook bk mi miles mile n s e w north south east
west of. sh ih i interstate fm rr railroad railway line structure""".split())


def words(s):
    return {w for w in re.findall(r"[a-z0-9]+", (s or "").lower()) if w not in STOP and len(w) > 1 and not w.isdigit()} | \
           {w for w in re.findall(r"\b\d{2,4}\b", s or "")}   # route numbers do identify the road


def dist(a, b, c, d):
    dy = (c - a) * 111200; dx = (d - b) * 111200 * math.cos(math.radians(a))
    return math.hypot(dx, dy)


def fetch(url, key):
    path = os.path.join(CACHE, key + ".json")
    if os.path.exists(path): return json.load(open(path, encoding="utf-8"))
    if OFFLINE: return None
    for i in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=120) as r:
                d = json.load(r)
            json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False)
            time.sleep(3)
            return d
        except urllib.error.HTTPError as e:
            if e.code == 404:
                json.dump({}, open(path, "w")); return {}
            print("retry", key, e, file=sys.stderr); time.sleep(20 * (i + 1))
        except Exception as e:
            print("retry", key, e, file=sys.stderr); time.sleep(20 * (i + 1))
    print("gave up", key, file=sys.stderr)
    return None


def loc_item(lid):
    """One survey's drawing sheets, photographs and data pages."""
    d = fetch("https://www.loc.gov/item/%s/?fo=json&at=item.medium,item.title,item.shelf_id,resources" % lid, "loc-" + lid)
    if not d: return None
    it = d.get("item") or {}
    sheets, photos, pdf = [], 0, ""
    for res in d.get("resources") or []:
        for group in res.get("files") or []:
            for f in group if isinstance(group, list) else [group]:
                t, u = f.get("type") or "", f.get("url") or ""
                if t == "drawing" and u.endswith("r.jpg"): sheets.append(u)
                elif t in ("bw_photos", "color_photos", "photo") and u.endswith("r.jpg"): photos += 1
                elif t == "data" and u.endswith(".pdf") and not pdf: pdf = u
    sdir, stems = "", 0
    if sheets:
        m = re.match(r"https://tile\.loc\.gov/storage-services/service/pnp/habshaer/(.+)/sheet/(\d+)r\.jpg$", sheets[0])
        if m:
            sdir = m.group(1)
            got = [re.search(r"/sheet/(\d+)r\.jpg$", u).group(1) for u in sheets if re.search(r"/sheet/(\d+)r\.jpg$", u)]
            if got != ["%05d" % (i + 1) for i in range(len(got))]: stems = got   # not 00001..N: keep the real names
    if not sheets:   # the medium line still counts the sheets when the file list is cut short
        m = re.search(r"Measured Drawing\(s\):\s*(\d+)", " ".join(it.get("medium") or []) if isinstance(it.get("medium"), list) else str(it.get("medium") or ""))
        if m: sheets = [None] * int(m.group(1))
    shelf = it.get("shelf_id") or ""
    if isinstance(shelf, list): shelf = shelf[0] if shelf else ""
    title = it.get("title") or ""
    return [shelf, title, len(sheets), sdir, photos, pdf, stems]


def sparql(q, key):
    path = os.path.join(CACHE, "wd-" + key + ".json")
    if os.path.exists(path): return json.load(open(path, encoding="utf-8"))
    if OFFLINE: return []
    for i in range(5):
        try:
            req = urllib.request.Request("https://query.wikidata.org/sparql", data=urllib.parse.urlencode({"query": q, "format": "json"}).encode(),
                                         headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            with urllib.request.urlopen(req, timeout=300) as r:
                d = json.load(r)["results"]["bindings"]
            json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False)
            time.sleep(3)
            return d
        except Exception as e:
            print("retry", key, i, str(e)[:100], file=sys.stderr); time.sleep(30 * (i + 1))
    return []


def load_nbi():
    """Every NBI row with coordinates, gridded, plus every row by state and county for the surveys without coordinates."""
    grid, by_cty = collections.defaultdict(list), collections.defaultdict(list)
    for path in glob.glob(os.path.join(ROOT, "data", "site", "nbi", "*.json")):
        st = os.path.basename(path)[:-5]
        if st not in STATE_NAMES: continue
        d = json.load(open(path, encoding="utf-8"))
        cn = {k: v.lower() for k, v in d["counties"].items()}
        for r in d["rows"]:
            rec = (st + "-" + r[0], r[1], r[2], words(r[13]), words(r[14]))
            if r[1]: grid[(int(r[1] * 50), int(r[2] * 50))].append(rec)
            by_cty[(st, cn.get(r[12], ""))].append(rec)
    return grid, by_cty


def match_point(grid, lat, lon, name_w, river_w):
    """The NBI record at a surveyed bridge: near it and sharing its words, or right on top of it."""
    ci, cj = int(lat * 50), int(lon * 50)
    best, bs = None, 1e9
    for i in (ci - 1, ci, ci + 1):
        for j in (cj - 1, cj, cj + 1):
            for rec in grid.get((i, j), []):
                d = dist(lat, lon, rec[1], rec[2])
                if d > 400: continue
                ov = len((name_w | river_w) & (rec[3] | rec[4]))
                if not ov and d > 60: continue
                s = d - 150 * ov
                if s < bs: best, bs = rec, s
    return best, bool(best and name_w & best[3])   # the survey's own name/road words on the record's road: the same bridge


def split_title(title):
    """'Bridge Street Bridge, Spanning Grand River at Bridge Street, Portland, Ionia County, MI' -> name words, river words."""
    parts = [p.strip() for p in title.split(",")]
    name = parts[0] if parts else ""
    river = ""
    for p in parts[1:]:
        m = re.match(r"(.*?)\b(?:spanning|over|crossing)\s+(.+?)(?:\s+(?:at|on)\s+(.+))?$", p, re.I)
        if m:   # "U.S. Route 41 (M-26) spanning Portage Lake Canal" / "Spanning Grand River at Bridge Street"
            river = m.group(2); name += " " + m.group(1) + " " + (m.group(3) or ""); break
    return words(name), words(river)


def main():
    os.makedirs(CACHE, exist_ok=True)
    haer = json.load(open(os.path.join(ROOT, "data", "haer.json"), encoding="utf-8"))
    wd = json.load(open(os.path.join(ROOT, "data", "wd_bridges.json"), encoding="utf-8"))
    ids = list(dict.fromkeys([h["id"].lower() for h in haer] + [b["haer"].lower() for b in wd if b.get("haer")]))

    # 1. the surveys' drawings at the Library of Congress
    items, miss = {}, 0
    for n, lid in enumerate(ids, 1):
        it = loc_item(lid)
        if it is None: miss += 1; continue
        items[lid] = it
        if n % 100 == 0: print("LoC", n, "/", len(ids), sum(1 for x in items.values() if x[2]), "with drawings", file=sys.stderr)
    print(len(items), "surveys read,", miss, "not read,", sum(1 for x in items.values() if x[2]), "with drawings,",
          sum(x[2] for x in items.values()), "sheets", file=sys.stderr)

    # 2. drawings on Wikidata / Commons, every bridge in the world
    wdd = collections.defaultdict(lambda: {"haer": [], "files": []})
    for prop, kind in (("P3311", "plan"), ("P2713", "section"), ("P5555", "schematic")):
        for r in sparql("SELECT ?b ?v WHERE { ?b wdt:%s ?v ; wdt:P31/wdt:P279* wd:Q12280 . }" % prop, prop):
            q = r["b"]["value"].rsplit("/", 1)[1]
            f = urllib.parse.unquote(r["v"]["value"].rsplit("/", 1)[1]).replace("_", " ")
            if [f, kind] not in wdd[q]["files"]: wdd[q]["files"].append([f, kind])
    for b in wd:
        if b.get("haer") and b["haer"].lower() in items: wdd[b["q"]]["haer"].append(b["haer"].lower())
    # HAER ids on Wikidata outside the U.S. list (P8655 is U.S.-only, so this is a safety net)
    for r in sparql("SELECT ?b ?v WHERE { ?b wdt:P8655 ?v ; wdt:P31/wdt:P279* wd:Q12280 . }", "P8655"):
        q, v = r["b"]["value"].rsplit("/", 1)[1], r["v"]["value"].lower()
        if v in items and v not in wdd[q]["haer"]: wdd[q]["haer"].append(v)

    # 3. the NBI records they document
    grid, by_cty = load_nbi()
    nbi = collections.defaultdict(list)
    how = collections.Counter()

    def add(key, lid, same):
        """'~' marks a survey of the bridge on the same site under another road name: often an earlier bridge since replaced."""
        if lid in nbi[key] or "~" + lid in nbi[key]:
            if same and "~" + lid in nbi[key]: nbi[key][nbi[key].index("~" + lid)] = lid
            return
        nbi[key].append(lid if same else "~" + lid)
    for h in haer:
        lid = h["id"].lower()
        if lid not in items: continue
        nw, rw = split_title(h["title"])
        rec = None
        if h.get("lat") and h.get("lon"):
            rec, same = match_point(grid, h["lat"], h["lon"], nw, rw); how["point" if rec else "point-miss"] += 1
        else:
            st = BY_NAME.get((h.get("state") or "").lower())
            cty = (h.get("county") or "").lower()
            if st and cty and nw and rw:
                cands = [r for r in by_cty.get((st, cty), []) if (nw & r[3]) and (rw & r[4])]
                if len(cands) == 1: rec, same = cands[0], True   # one record only, or it is a guess
            how["title" if rec else "title-miss"] += 1
        if rec: add(rec[0], lid, same)
    for b in wd:
        lid = (b.get("haer") or "").lower()
        if lid in items and b.get("lat"):
            rec, same = match_point(grid, b["lat"], b["lon"], words(b["label"]) | words(" ".join(b.get("carries", []))), words(" ".join(b.get("crosses", []))))
            if rec: add(rec[0], lid, same); how["wikidata"] += 1
    print("NBI matches:", dict(how), len(nbi), "records", file=sys.stderr)

    print("same bridge:", sum(1 for v in nbi.values() for x in v if x[0] != "~"), "same site:", sum(1 for v in nbi.values() for x in v if x[0] == "~"), file=sys.stderr)
    used = {x.lstrip("~") for v in nbi.values() for x in v} | {x for v in wdd.values() for x in v["haer"]}
    out = {"items": {k: v for k, v in items.items() if k in used or v[2]},
           "nbi": dict(nbi), "wd": {q: {k: v for k, v in e.items() if v} for q, e in wdd.items() if e["haer"] or e["files"]}}
    path = os.path.join(ROOT, "data", "site", "nbi", "drawings.json")
    json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("wrote", path, os.path.getsize(path) // 1024, "KB:", len(out["items"]), "surveys,", len(out["nbi"]), "NBI records,",
          len(out["wd"]), "Wikidata bridges", file=sys.stderr)


if __name__ == "__main__":
    main()
