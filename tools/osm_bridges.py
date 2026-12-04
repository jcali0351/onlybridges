"""Named bridges from OpenStreetMap → the Only Bridges catalogue (data/site/osm/).

  python tools/osm_bridges.py            (three planet-wide queries on QLever's OpenStreetMap endpoint, cached in data/osm/.cache)
  python tools/osm_bridges.py --offline  (only the cached results)

OpenStreetMap maps about 7 million bridge segments, mostly unnamed pieces of road. Only Bridges takes the named bridges:
  1. bridge outlines (man_made=bridge) with a name: a whole bridge as one object;
  2. bridge segments with a bridge:name (the bridge's own name, separate from the road's);
  3. bridge segments whose name is itself a bridge name ("… Bridge", "Pont …", "…brücke", "Most …", "…桥" and so on).
Segments of the same bridge (both carriageways, several pieces of one viaduct) are merged when they share a name within 600 m,
and an outline absorbs the segments with its name inside or beside it. Bridges already in the catalogue (same Wikidata id, or
the same name within 300 m of a Wikidata bridge) are left out. Countries come from Natural Earth's boundaries (public domain),
with bridges just offshore given to the nearest country within 25 km.

Writes data/site/osm/<ISO>.json {"iso","country","rows":[[id, name, lat, lon, year, type, length_m, carries, material, wikidata, heritage]]},
data/site/osm/index.json [[ISO, country, count, south, west, north, east]] and data/site/osm/search.json (the names, for the search).
id is "w123" (way), "r45" (relation) or "n67" (node): openstreetmap.org/<way|relation|node>/<number>.
Data © OpenStreetMap contributors, ODbL: the site credits it wherever these bridges appear.
"""
import collections, json, math, os, re, sys, time, unicodedata, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "data", "osm", ".cache")
OUT = os.path.join(ROOT, "data", "site", "osm")
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
EP = "https://qlever.dev/api/osm-planet"
OFFLINE = "--offline" in sys.argv
TYPES = ["Beam or girder", "Truss", "Arch", "Suspension", "Cable-stayed", "Movable", "Covered", "Culvert", "Other"]
STRUCT = {"beam": 0, "girder": 0, "humpback": 2, "arch": 2, "truss": 1, "suspension": 3, "simple-suspension": 3, "cable-stayed": 4,
          "floating": 8, "cantilever": 8, "trestle": 0, "viaduct": 8}
BRIDGE_WORDS = (r"\bbridge\b|footbridge\b|overbridge\b|brücke\b|brug\b|\bpont\b|\bponte\b|\bpuente\b|\bmost\b|bron\b|silta\b|híd\b|köprü|viadu[ck]t|viadotto|viaducto|"
                r"aqueduct|aquädukt|桥|橋|대교|교$|мост|міст")

# a segment named like a street or a line ("Bridge Road", "Route du Pont …", "Osaka Ikoma Line") is the road, not the bridge
ROADISH = re.compile(r"\b(road|rd|street|st|lane|ln|avenue|ave|drive|dr|way|walk|trail|path|route|highway|expressway|motorway|freeway|"
                     r"line|bypass|subdivision|junction|parkway|pkwy|blvd|boulevard|northwest|northeast|southwest|southeast|circular|"
                     r"rue|chemin|bd|allée|calle|carrer|camino|avenida|via|viale|strada|straße|strasse|weg|allee|gasse|ulica|ulitsa|улица)\b"
                     r"|(路|街|道路|大道|通り|线|線|号线|号線)$", re.I)

BRIDGEISH = re.compile(BRIDGE_WORDS, re.I)

PRE = """PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
PREFIX osm2rdf: <https://osm2rdf.cs.uni-freiburg.de/rdf#>
"""
# the optional facts every query asks for (each tag may be missing)
OPT = """
  OPTIONAL { ?o <https://www.openstreetmap.org/wiki/Key:name:en> ?en }
  OPTIONAL { ?o osmkey:wikidata ?wd } OPTIONAL { ?o <https://www.openstreetmap.org/wiki/Key:bridge:structure> ?st }
  OPTIONAL { ?o osmkey:material ?mat } OPTIONAL { ?o osmkey:start_date ?sd } OPTIONAL { ?o osmkey:heritage ?her }
  OPTIONAL { ?o osmkey:highway ?hw } OPTIONAL { ?o osmkey:railway ?rw } OPTIONAL { ?o osmkey:waterway ?ww }
  ?o geo:hasGeometry/geo:asWKT ?wkt . BIND(geof:centroid(?wkt) AS ?c)
"""
VARS = "?o ?name ?en ?wd ?st ?mat ?sd ?her ?hw ?rw ?ww ?b ?len ?c"
QUERIES = {
    "outlines": PRE + "SELECT " + VARS + " WHERE { ?o osmkey:man_made \"bridge\" . ?o osmkey:name ?name . BIND(\"outline\" AS ?b) BIND(0 AS ?len)" + OPT + "}",
    "bridgename": PRE + "SELECT " + VARS + " WHERE { ?o osmkey:bridge ?b . FILTER(?b != \"no\") ?o <https://www.openstreetmap.org/wiki/Key:bridge:name> ?name . OPTIONAL { ?o osm2rdf:length ?len }" + OPT + "}",
    "named": PRE + "SELECT " + VARS + " WHERE { ?o osmkey:bridge ?b . FILTER(?b != \"no\") ?o osmkey:name ?name . FILTER(REGEX(?name, \"" + BRIDGE_WORDS.replace("\\", "\\\\") + "\", \"i\")) OPTIONAL { ?o osm2rdf:length ?len }" + OPT + "}",
}


def run(key):
    path = os.path.join(CACHE, key + ".tsv")
    if os.path.exists(path): return open(path, encoding="utf-8").read()
    if OFFLINE: raise SystemExit("not cached: " + key)
    for i in range(4):
        try:
            data = urllib.parse.urlencode({"query": QUERIES[key]}).encode()
            req = urllib.request.Request(EP, data=data, headers={"User-Agent": UA, "Accept": "text/tab-separated-values"})
            with urllib.request.urlopen(req, timeout=1800) as r: text = r.read().decode("utf-8")
            open(path, "w", encoding="utf-8").write(text)
            return text
        except Exception as e:
            print("retry", key, e, file=sys.stderr); time.sleep(30 * (i + 1))
    raise SystemExit("QLever failed: " + key)


def val(s):
    """a TSV cell from QLever: "literal", "literal"@lang, "1"^^<type>, <iri> or empty"""
    s = s.strip()
    if not s: return ""
    if s.startswith('"'):
        m = re.match(r'^"((?:[^"\\]|\\.)*)"', s)
        return m.group(1).replace('\\"', '"').replace("\\\\", "\\") if m else s
    if s.startswith("<"): return s[1:-1]
    return s


def fold(s): return re.sub(r"[^a-z0-9Ѐ-ӿ぀-鿿가-힯]+", " ", unicodedata.normalize("NFKD", s.lower()).encode("ascii", "ignore").decode() or s.lower()).strip()


def km(a, b, c, d): return math.hypot((d - b) * math.cos(math.radians((a + c) / 2)), c - a) * 111.2


def main():
    os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    feats = {}
    for key in ["outlines", "bridgename", "named"]:
        text = run(key); lines = text.split("\n")
        head = [h.lstrip("?") for h in lines[0].split("\t")]
        n = 0
        for line in lines[1:]:
            if not line.strip(): continue
            r = dict(zip(head, [val(x) for x in line.split("\t")]))
            m = re.match(r"https://www\.openstreetmap\.org/(node|way|relation)/(\d+)", r.get("o", ""))
            p = re.match(r"POINT\(([-\d.eE]+) ([-\d.eE]+)\)", r.get("c", ""))
            if not m or not p: continue
            oid = m.group(1)[0] + m.group(2)
            f = feats.get(oid)
            if key == "named" and not f and ROADISH.search(r["name"]): continue
            if not f and not re.search(r"[^\W\d_]", r["name"] or ""): continue   # a bare number ("28", "151#", "10+945") is a reference, not a name
            if not f:
                f = feats[oid] = {"id": oid, "name": r["name"], "en": "", "lat": float(p.group(2)), "lon": float(p.group(1)), "outline": key == "outlines",
                                  "wd": "", "st": "", "mat": "", "sd": "", "her": "", "hw": "", "rw": "", "ww": "", "b": "", "len": 0.0}
                n += 1
            if key == "bridgename": f["name"] = r["name"]   # the bridge's own name beats the road's
            # name:en on a bridge segment usually belongs to the road: keep it only when it names a bridge
            if r.get("en") and not f["en"] and BRIDGEISH.search(r["en"]) and not ROADISH.search(r["en"]): f["en"] = r["en"]
            for k in ("wd", "st", "mat", "sd", "her", "hw", "rw", "ww"):
                if r.get(k) and not f[k]: f[k] = r[k]
            if r.get("b") and r["b"] != "outline": f["b"] = r["b"]
            try: f["len"] = max(f["len"], float(r.get("len") or 0))
            except ValueError: pass
        print(key, n, "new features", file=sys.stderr)

    # merge the pieces of each bridge: same folded name, within 600 m of another piece (union-find over a coarse grid)
    items = list(feats.values())
    parent = list(range(len(items)))
    def find(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    byname = collections.defaultdict(list)
    for i, f in enumerate(items): byname[fold(f["en"] or f["name"]) or f["name"]].append(i)
    for nm, idx in byname.items():
        if len(idx) < 2: continue
        grid = collections.defaultdict(list)
        for i in idx: grid[(int(items[i]["lat"] * 100), int(items[i]["lon"] * 100))].append(i)
        for (gi, gj), cell in grid.items():
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    for j in grid.get((gi + di, gj + dj), []):
                        for i in cell:
                            if i < j and km(items[i]["lat"], items[i]["lon"], items[j]["lat"], items[j]["lon"]) < 0.6: parent[find(i)] = find(j)
    groups = collections.defaultdict(list)
    for i in range(len(items)): groups[find(i)].append(items[i])
    bridges = []
    for g in groups.values():
        lead = next((x for x in g if x["outline"]), None) or max(g, key=lambda x: x["len"])
        b = dict(lead)
        for x in g:
            for k in ("en", "wd", "st", "mat", "sd", "her", "hw", "rw", "ww", "b"):
                if not b[k] and x[k]: b[k] = x[k]
        if not lead["outline"]:   # several pieces: their middle, and the length of the longest carriageway
            b["lat"] = sum(x["lat"] for x in g) / len(g); b["lon"] = sum(x["lon"] for x in g) / len(g)
        bridges.append(b)
    print(len(items), "features →", len(bridges), "bridges", file=sys.stderr)

    # leave out the bridges the catalogue already has (Wikidata, the U.S. Wikidata bridges and the world)
    cat = json.load(open(os.path.join(ROOT, "data", "world", "raw.json"), encoding="utf-8")) + json.load(open(os.path.join(ROOT, "data", "wd_bridges.json"), encoding="utf-8"))
    have_q = {b["q"] for b in cat}
    near = collections.defaultdict(list)
    for b in cat: near[(int(b["lat"] * 100), int(b["lon"] * 100))].append(fold(b["label"]))
    def known(b):
        if b["wd"] in have_q: return True
        nm = fold(b["en"] or b["name"]); gi, gj = int(b["lat"] * 100), int(b["lon"] * 100)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                if nm in near.get((gi + di, gj + dj), []): return True
        return False
    fresh = [b for b in bridges if not known(b)]
    print(len(bridges) - len(fresh), "already in the catalogue;", len(fresh), "new", file=sys.stderr)

    # countries from Natural Earth (point in polygon; offshore → nearest country within 25 km)
    from shapely.geometry import shape, Point
    from shapely.strtree import STRtree
    ne = json.load(open(os.path.join(CACHE, "ne_10m_admin_0_countries.geojson"), encoding="utf-8"))
    polys, meta = [], []
    for ft in ne["features"]:
        pr = ft["properties"]; iso = pr.get("ISO_A2_EH") or pr.get("ISO_A2")
        if not iso or iso == "-99": continue
        polys.append(shape(ft["geometry"])); meta.append((iso, pr.get("NAME_EN") or pr.get("NAME")))
    tree = STRtree(polys)
    # the catalogue's own country names, so the two share one list
    cnames = {}
    for b in cat:
        if b.get("iso"): cnames[b["iso"]] = b.get("country") or cnames.get(b["iso"])
    by = collections.defaultdict(list)
    for b in fresh:
        pt = Point(b["lon"], b["lat"]); iso = None
        for k in tree.query(pt, predicate="intersects"): iso = meta[k][0]; break
        if not iso:
            k = tree.nearest(pt)
            if k is not None and polys[k].distance(pt) < 0.25: iso = meta[k][0]
        if iso: by[iso].append(b)
    # rows
    def year(s):
        m = re.search(r"\b(1[0-9]{3}|20[0-2][0-9])\b", s or ""); return int(m.group(1)) if m else 0
    def typ(b):
        if b["b"] == "movable": return 5
        if b["b"] == "covered": return 6
        if b["b"] == "aqueduct": return 8
        return STRUCT.get(b["st"], 8 if b["st"] else 8 if b["b"] in ("viaduct",) else 8)
    def carries(b):
        if b["rw"]: return "rail"
        if b["ww"] or b["b"] == "aqueduct": return "water"
        if b["hw"] in ("footway", "path", "pedestrian", "steps", "cycleway", "bridleway"): return "foot"
        if b["hw"]: return "road"
        return ""
    index, search = [], []
    for iso, lst in sorted(by.items(), key=lambda x: -len(x[1])):
        lst.sort(key=lambda b: (b["en"] or b["name"]).lower())
        rows = [[b["id"], b["en"] or b["name"], round(b["lat"], 5), round(b["lon"], 5), year(b["sd"]), typ(b), round(b["len"]) if b["len"] >= 5 else 0,
                 carries(b), b["mat"].replace("_", " ")[:24], b["wd"] if re.fullmatch(r"Q\d+", b["wd"] or "") else "", 1 if b["her"] else 0] for b in lst]
        country = cnames.get(iso) or next(m[1] for m in meta if m[0] == iso)
        json.dump({"iso": iso, "country": country, "rows": rows}, open(os.path.join(OUT, iso + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        lat = [r[2] for r in rows]; lon = [r[3] for r in rows]
        index.append([iso, country, len(rows), min(lat), min(lon), max(lat), max(lon)])
        ci = len(index) - 1
        search += [[r[1], ci, r[0]] for r in rows]
    json.dump(index, open(os.path.join(OUT, "index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({"countries": [[c[0], c[1]] for c in index], "rows": search}, open(os.path.join(OUT, "search.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(sum(c[2] for c in index), "OSM bridges in", len(index), "countries;", sum(len(v) for v in by.values()), "placed;", len(fresh) - sum(len(v) for v in by.values()), "outside any country", file=sys.stderr)
    print("top:", [(c[0], c[2]) for c in index[:12]], file=sys.stderr)


if __name__ == "__main__":
    main()
