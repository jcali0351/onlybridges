"""Live webcams of bridges → data/site/live/webcams.json (the Webcams page and the "Live" panel on bridge pages).

  python tools/webcams.py      (no keys needed; run again now and then: cameras come and go)

Sources, all free and keyless, read by the visitor's browser straight from the camera's own server:
  - Caltrans CCTV (12 districts, cwwp2.dot.ca.gov): still images that refresh every few minutes
  - New York City DOT traffic cameras (webcams.nyctmc.org)
  - Wikidata: bridges with a "webcam page URL" (P4238), linked rather than embedded (they live on many different sites)
  - OpenStreetMap: bridges tagged with contact:webcam or webcam (linked)
A traffic camera is tied to a bridge when its name mentions the bridge (word stems, so spellings may differ) and it is within 3 km of it, or when
it stands within 120 m of the bridge. Bridges: the U.S. Wikidata bridges and featured pages, OpenStreetMap's named bridges and
the NBI records (by distance only, since NBI names are road names).

Output: {"cams": [[id, source, name, lat, lon, image url or "", page url or ""]],
         "by": {"ST-structure" | "Q…" | "osm:w123": [cam index, …]},
         "bridges": {cam index: [label, link on Only Bridges]}}
"""
import collections, json, math, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
OUT = os.path.join(ROOT, "data", "site", "live")
STATES_BY_FIPS = {}


def get(url, data=None, accept="application/json"):
    for i in range(4):
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, "Accept": accept})
            with urllib.request.urlopen(req, timeout=180) as r: return r.read().decode("utf-8")
        except Exception as e:
            print("retry", url[:80], e, file=sys.stderr); time.sleep(10 * (i + 1))
    return None


def km(a, b, c, d): return math.hypot((d - b) * math.cos(math.radians((a + c) / 2)), c - a) * 111.2


ALIASES = [(r"\bSFOBB\b", "San Francisco Oakland Bay Bridge"), (r"\bBay Bridge\b", "San Francisco Oakland Bay Bridge"), (r"\bBklyn\b", "Brooklyn"),
           (r"\bBrdg\b|\bBrg\b|\bBr\b", "Bridge"), (r"\bGWB\b", "George Washington Bridge"), (r"\bRFK\b", "Robert F. Kennedy Bridge"),
           # New York City DOT's own codes: the side of the span ("Manhattan Mid Span") is not the bridge's name
           (r"^WBB\b.*", "Williamsburg Bridge"), (r"^MBB\b.*", "Manhattan Bridge"), (r"^QBB\b.*", "Queensboro Bridge"), (r"^BB\s*-.*", "Brooklyn Bridge")]


def words(s): return {w[:6] for w in re.findall(r"[a-z]{4,}", (s or "").lower()) if w not in {"bridge", "street", "avenue", "road", "north", "south", "east", "west", "exit", "entrance", "toll", "plaza", "expressway", "parkway", "drive", "highway", "route"}}


def main():
    os.makedirs(OUT, exist_ok=True)
    cams = []
    # Caltrans, district by district
    for d in range(1, 13):
        t = get("https://cwwp2.dot.ca.gov/data/d%d/cctv/cctvStatusD%02d.json" % (d, d))
        if not t: continue
        for x in json.loads(t).get("data", []):
            c = x.get("cctv", {}); loc = c.get("location", {}); img = ((c.get("imageData") or {}).get("static") or {}).get("currentImageURL", "")
            if c.get("inService") == "false" or not img: continue
            try: lat, lon = float(loc["latitude"]), float(loc["longitude"])
            except (KeyError, ValueError): continue
            cams.append(["ct" + str(d) + "-" + c.get("index", ""), "Caltrans", (loc.get("locationName") or "").split("--")[-1].strip() + ((", " + loc["nearbyPlace"]) if loc.get("nearbyPlace") else ""), lat, lon, img, ""])
        time.sleep(1)
    print("caltrans", len(cams), file=sys.stderr)
    # New York City DOT
    t = get("https://webcams.nyctmc.org/api/cameras")
    n0 = len(cams)
    for c in json.loads(t or "[]"):
        if str(c.get("isOnline")).lower() != "true" or not c.get("imageUrl"): continue
        cams.append(["ny-" + c["id"], "NYC DOT", c.get("name", "") + (", " + c["area"] if c.get("area") else ""), c["latitude"], c["longitude"], c["imageUrl"], ""])
    print("nyc", len(cams) - n0, file=sys.stderr)
    # Wikidata: bridges with a webcam page
    q = 'SELECT ?b ?cam ?coord WHERE { ?b wdt:P4238 ?cam ; wdt:P31/wdt:P279* wd:Q12280 . OPTIONAL { ?b wdt:P625 ?coord } }'
    t = get("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q, "format": "json"}))
    wd_cams = {}
    for x in json.loads(t or '{"results":{"bindings":[]}}')["results"]["bindings"]:
        m = re.search(r"Point\(([-\d.]+) ([-\d.]+)\)", x.get("coord", {}).get("value", ""))
        qid = x["b"]["value"].rsplit("/", 1)[-1]
        url = x["cam"]["value"]
        img = url if re.search(r"\.(jpe?g|png)(\?|$)", url, re.I) else ""
        wd_cams[qid] = len(cams)
        cams.append(["wd-" + qid, "Wikidata", "", float(m.group(2)) if m else 0, float(m.group(1)) if m else 0, "", url])
    print("wikidata", len(wd_cams), file=sys.stderr)
    # OpenStreetMap: bridges with a webcam tag
    sp = """PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
SELECT ?o ?cam WHERE { { ?o osmkey:man_made "bridge" } UNION { ?o osmkey:bridge ?b . FILTER(?b != "no") }
  { ?o <https://www.openstreetmap.org/wiki/Key:contact:webcam> ?cam } UNION { ?o osmkey:webcam ?cam } }"""
    t = get("https://qlever.dev/api/osm-planet", data=urllib.parse.urlencode({"query": sp}).encode(), accept="text/tab-separated-values")
    osm_cams = {}
    for line in (t or "").split("\n")[1:]:
        p = line.split("\t")
        if len(p) < 2: continue
        m = re.match(r"<https://www\.openstreetmap\.org/(node|way|relation)/(\d+)>", p[0]); url = p[1].strip().strip('"')
        if not m or not url.startswith("http"): continue
        oid = m.group(1)[0] + m.group(2)
        if oid in osm_cams: continue
        osm_cams[oid] = len(cams); cams.append(["osm-" + oid, "OpenStreetMap", "", 0, 0, "", url])
    print("osm-tagged", len(osm_cams), file=sys.stderr)

    # the bridges: named ones (Wikidata U.S. + featured pages, OpenStreetMap) and the NBI records
    named = []   # (key, label, lat, lon, link)
    pages = json.load(open(os.path.join(ROOT, "data", "site", "world", "pages.json"), encoding="utf-8"))
    for b in json.load(open(os.path.join(ROOT, "data", "wd_bridges.json"), encoding="utf-8")):
        named.append((b["q"], b["label"], b["lat"], b["lon"], pages.get(b["q"]) or "world-bridge.html?q=%s&c=US" % b["q"]))
    osm_dir = os.path.join(ROOT, "data", "site", "osm")
    osm_rows = {}
    for f in os.listdir(osm_dir):
        if not re.fullmatch(r"[A-Z]{2}\.json", f): continue
        d = json.load(open(os.path.join(osm_dir, f), encoding="utf-8"))
        for r in d["rows"]:
            osm_rows[r[0]] = (d["iso"], r)
            if d["iso"] == "US": named.append(("osm:" + r[0], r[1], r[2], r[3], "osm-bridge.html?id=%s&c=US" % r[0]))
    nbi = []
    for st in ("CA", "NY"):
        d = json.load(open(os.path.join(ROOT, "data", "site", "nbi", st + ".json"), encoding="utf-8"))
        for r in d["rows"]:
            if r[1]: nbi.append((st + "-" + r[0], (r[13] or "Bridge") + (" over " + r[14] if r[14] else ""), r[1], r[2], "bridge.html?id=" + urllib.parse.quote(st + "-" + r[0])))
    grid = collections.defaultdict(list)
    for b in named + nbi: grid[(int(b[2] * 50), int(b[3] * 50))].append(b)

    by, label = collections.defaultdict(list), {}
    for i, c in enumerate(cams):
        if c[1] not in ("Caltrans", "NYC DOT"): continue
        # the camera's own words: without the town or borough after the last comma, and with the operators' shorthand spelled out
        nm = c[2].rsplit(",", 1)[0]
        for short, full in ALIASES: nm = re.sub(short, full, nm, flags=re.I)
        cw = words(nm); bridgey = re.search(r"bridge|toll|crossing|span|viaduct|causeway", nm, re.I)
        hits = []
        gi, gj = int(c[3] * 50), int(c[4] * 50)
        for di in range(-8, 9):
            for dj in range(-8, 9):
                for b in grid.get((gi + di, gj + dj), []):
                    d = km(c[3], c[4], b[2], b[3])
                    # a named match may be far from a long bridge's middle point (the San Mateo Bridge is 11 km long)
                    if (bridgey and (words(b[1]) & cw) and d < 6.0) or d < 0.12: hits.append((0 if (words(b[1]) & cw) else 1, d, b))
        hits.sort(key=lambda h: (h[0], h[1]))
        seen = set()
        for _, d, b in hits[:4]:
            if b[0] in seen: continue
            seen.add(b[0]); by[b[0]].append(i)
            if i not in label: label[i] = [b[1], b[4]]
    for qid, i in wd_cams.items(): by[qid].append(i); label.setdefault(i, ["", pages.get(qid) or ""])
    for oid, i in osm_cams.items():
        by["osm:" + oid].append(i)
        if oid in osm_rows:
            iso, r = osm_rows[oid]; cams[i][2], cams[i][3], cams[i][4] = r[1], r[2], r[3]; label[i] = [r[1], "osm-bridge.html?id=%s&c=%s" % (oid, iso)]
    used = sorted({i for v in by.values() for i in v})
    remap = {old: new for new, old in enumerate(used)}
    out = {"cams": [cams[i] for i in used], "by": {k: sorted({remap[i] for i in v}) for k, v in by.items()},
           "bridges": {str(remap[i]): label[i] for i in used if i in label}}
    json.dump(out, open(os.path.join(OUT, "webcams.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    src = collections.Counter(c[1] for c in out["cams"])
    print(len(out["cams"]), "webcams on", len(out["by"]), "bridges:", dict(src), file=sys.stderr)


if __name__ == "__main__":
    main()
