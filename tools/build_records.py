"""Pick the featured bridges (one CMS page each) and build their records.

  python tools/build_records.py [limit=2000]

Inputs: data/wd_bridges.json (tools/wd_bridges.py), data/nbi_index.json (tools/nbi.py), data/haer.json (tools/haer.py).
Fetches Commons credits (author, licence; free licences only) and the English Wikipedia intro of each pick, cached in
data/.cache. Writes data/cms/bridges.json (CMS entries), data/site/nbi/featured.json (map + links from NBI records)
and data/cms/counts.json. Nothing about a bridge is written by hand: facts come from the NBI (public domain) and
Wikidata (CC0), text from Wikipedia (CC BY-SA 4.0, credited with the revision), pictures from Commons.
"""
import collections, hashlib, html, json, math, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
CACHE = os.path.join(ROOT, "data", ".cache")
STATES = {"AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California", "CO": "Colorado", "CT": "Connecticut",
          "DE": "Delaware", "DC": "District of Columbia", "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois",
          "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland",
          "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri", "MT": "Montana",
          "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
          "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania",
          "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah",
          "VT": "Vermont", "VA": "Virginia", "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
          "PR": "Puerto Rico", "VI": "U.S. Virgin Islands"}
MATERIAL = {1: "Concrete", 2: "Concrete", 3: "Steel", 4: "Steel", 5: "Prestressed concrete", 6: "Prestressed concrete", 7: "Wood",
            8: "Masonry", 9: "Iron or aluminum", 0: "Other"}
NBI_TYPE = {1: "Slab", 2: "Stringer or multi-beam", 3: "Girder and floorbeam", 4: "Tee beam", 5: "Box beam (multiple)",
            6: "Box beam (single)", 7: "Frame", 8: "Orthotropic", 9: "Deck truss", 10: "Through truss", 11: "Deck arch",
            12: "Through arch", 13: "Suspension", 14: "Stayed girder", 15: "Vertical lift", 16: "Bascule", 17: "Swing",
            18: "Tunnel", 19: "Culvert", 20: "Mixed types", 21: "Segmental box girder", 22: "Channel beam", 0: "Other"}
TYPES = ["Beam or girder", "Truss", "Arch", "Suspension", "Cable-stayed", "Movable", "Covered", "Culvert", "Other"]
ERAS = ["Before 1900", "1900–1929", "1930–1959", "1960–1989", "1990 and later", "Unknown"]
# the Type field's wording: it also names the kind of bridge in each page's search title ("X: Truss bridge in Y County, Z")
TYPE_LABEL = {"Beam or girder": "Beam or girder bridge", "Truss": "Truss bridge", "Arch": "Arch bridge", "Suspension": "Suspension bridge",
              "Cable-stayed": "Cable-stayed bridge", "Movable": "Movable bridge", "Covered": "Covered bridge", "Culvert": "Culvert", "Other": "Other bridge"}
HIST = ["National Historic Landmark", "Listed on the National Register", "Eligible for the National Register", "Possibly eligible", "Not listed"]


def cached(key, fn):
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, hashlib.md5(key.encode()).hexdigest() + ".json")
    if os.path.exists(p): return json.load(open(p, encoding="utf-8"))
    v = fn(); json.dump(v, open(p, "w", encoding="utf-8"), ensure_ascii=False); return v


def get(url):
    for i in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=90) as r:
                return json.load(r)
        except Exception as e:
            print("retry", i, str(e)[:80], file=sys.stderr); time.sleep(10 * (i + 1))
    raise SystemExit("failed " + url)


def era(y):
    if not y: return ERAS[5]
    return ERAS[0] if y < 1900 else ERAS[1] if y < 1930 else ERAS[2] if y < 1960 else ERAS[3] if y < 1990 else ERAS[4]


def tgroup(code):
    return {9: "Truss", 10: "Truss", 11: "Arch", 12: "Arch", 13: "Suspension", 14: "Cable-stayed", 15: "Movable", 16: "Movable", 17: "Movable",
            19: "Culvert", 0: "Other", 18: "Other", 20: "Other"}.get(code, "Beam or girder")


def wd_type(kinds):
    k = " ".join(kinds or []).lower()
    for pat, t in (("covered", "Covered"), ("suspension", "Suspension"), ("cable-stayed", "Cable-stayed"), ("truss", "Truss"),
                   ("arch", "Arch"), ("bascule|swing bridge|lift bridge|movable|drawbridge", "Movable"), ("culvert", "Culvert"),
                   ("girder|beam|box|slab|viaduct|cantilever", "Beam or girder")):
        if re.search(pat, k): return t
    return ""


def words(s):
    return {w for w in re.findall(r"[a-z]{4,}", (s or "").lower()) if w not in ("bridge", "river", "creek", "over", "street", "road", "avenue", "north", "south", "east", "west", "county", "route", "highway")}


def dist(a, b, c, d):
    x = math.radians(d - b) * math.cos(math.radians((a + c) / 2)); y = math.radians(c - a)
    return 6371000 * math.hypot(x, y)


def fmt_len(m):
    return f"{m:,.0f} m ({m * 3.28084:,.0f} ft)" if m >= 10 else f"{m:,.1f} m ({m * 3.28084:,.0f} ft)"


def main(limit=2000):
    wd = json.load(open(os.path.join(ROOT, "data", "wd_bridges.json"), encoding="utf-8"))
    nbi = json.load(open(os.path.join(ROOT, "data", "nbi_index.json"), encoding="utf-8"))
    counties = {}
    for st in STATES:
        p = os.path.join(ROOT, "data", "site", "nbi", st + ".json")
        if os.path.exists(p): counties[st] = json.load(open(p, encoding="utf-8"))["counties"]
    grid = collections.defaultdict(list)
    for r in nbi:  # [st, id, lat, lon, carries, crosses, year, hist, type, len, material]
        grid[(int(r[2] * 20), int(r[3] * 20))].append(r)
    coarse = collections.defaultdict(list)
    for r in nbi[::7]: coarse[(int(r[2]), int(r[3]))].append(r)

    def near(lat, lon, cells, g, k):
        ci, cj = int(lat * k), int(lon * k)
        for i in range(ci - cells, ci + cells + 1):
            for j in range(cj - cells, cj + cells + 1):
                yield from g.get((i, j), [])

    haer = json.load(open(os.path.join(ROOT, "data", "haer.json"), encoding="utf-8")) if os.path.exists(os.path.join(ROOT, "data", "haer.json")) else []
    haer_by = {h["id"].lower(): h for h in haer}

    for b in wd:
        lat, lon = b["lat"], b["lon"]
        names = words(b["label"]) | words(" ".join(b.get("crosses", []))) | words(" ".join(b.get("carries", [])))
        best, bs = None, 1e9
        for r in near(lat, lon, 1, grid, 20):
            d = dist(lat, lon, r[2], r[3])
            if d > 600: continue
            ov = len(names & (words(r[4]) | words(r[5])))
            s = d - 400 * ov
            if (ov or d < 80) and s < bs: best, bs = r, s
        b["nbi"] = best
        st = best[0] if best else None
        if not st:
            cand = min(near(lat, lon, 1, coarse, 1), key=lambda r: dist(lat, lon, r[2], r[3]), default=None)
            if cand and dist(lat, lon, cand[2], cand[3]) < 40000: st, b["_cty"] = cand[0], cand[11]
        b["st"] = st
        if not st: b["skip"] = True
        b["score"] = b.get("links", 0) * 3 + (25 if "img" in b else 0) + (15 if "wiki" in b else 0) + (12 if "nrhp" in b else 0) \
            + (6 if "haer" in b else 0) + (5 if best else 0) + (20 if "National Historic Landmark" in b.get("heritage", []) else 0)
    pool = [b for b in wd if not b.get("skip") and "img" in b]
    pool.sort(key=lambda b: -b["score"])
    picks = pool[:limit]
    print(len(wd), "on Wikidata,", len(pool), "with a picture and a state,", sum(1 for b in picks if b["nbi"]), "of the picks matched to the NBI", file=sys.stderr)

    # Commons: credits for the pictures (50 a request)
    files = sorted({b["img"] for b in picks})
    info = {}
    for i in range(0, len(files), 50):
        chunk = files[i:i + 50]
        url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo",
              "iiprop": "url|extmetadata|size|mime", "iiurlwidth": 1280, "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|UsageTerms|Copyrighted",
              "titles": "|".join("File:" + f for f in chunk)})
        d = cached(url, lambda: get(url))
        norm = {n["to"]: n["from"] for n in d["query"].get("normalized", [])}
        for p in d["query"]["pages"].values():
            if "imageinfo" not in p: continue
            ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
            title = norm.get(p["title"], p["title"])[5:]
            info[title] = {"thumb": ii.get("thumburl"), "page": ii.get("descriptionurl"), "w": ii.get("thumbwidth"), "h": ii.get("thumbheight"),
                           "mime": ii.get("mime"), "artist": re.sub(r"<[^>]+>", "", html.unescape(m.get("Artist", {}).get("value", ""))).strip(),
                           "license": m.get("LicenseShortName", {}).get("value", ""), "license_url": m.get("LicenseUrl", {}).get("value", "")}
    # Wikipedia intros (20 a request) and their revision ids
    arts = sorted({b["wiki"] for b in picks if b.get("wiki")})
    intro = {}
    for i in range(0, len(arts), 20):
        chunk = arts[i:i + 20]
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "prop": "extracts|revisions",
              "exintro": 1, "explaintext": 1, "exlimit": 20, "rvprop": "ids", "redirects": 1, "titles": "|".join(chunk)})
        d = cached(url, lambda: get(url))
        back = {}
        for n in d["query"].get("normalized", []) + d["query"].get("redirects", []):
            back[n["to"]] = back.get(n["from"], n["from"])
        for p in d["query"]["pages"].values():
            t = back.get(p["title"], p["title"])
            if p.get("extract"): intro[t] = {"text": p["extract"], "rev": (p.get("revisions") or [{}])[0].get("revid"), "title": p["title"]}

    FREE = re.compile(r"^(cc[ -]?by|cc0|cc[ -]zero|public domain|pd|gfdl|fal|attribution|no restrictions)", re.I)
    entries, featured, slugs = [], [], set()
    for b in picks:
        im = info.get(b["img"])
        if not im or not im["thumb"] or not FREE.match(im["license"] or "") or (im["mime"] or "") not in ("image/jpeg", "image/png", "image/webp", "image/tiff", "image/gif"):
            continue
        r = b["nbi"]; st = b["st"]
        state = STATES[st]
        county = ""
        for p in b.get("place", []):
            if re.search(r" (County|Parish|Borough|Census Area|Municipality)$", p): county = p; break
        if not county:
            county = counties.get(st, {}).get(r[11] if r else b.get("_cty") or "", "")
        year = b.get("open") or b.get("inc") or (r[6] if r else 0)
        if year and (year < 1600 or year > 2026): year = 0
        typ = wd_type(b.get("kind")) or (tgroup(r[8]) if r else "Other")
        mat = (b.get("material") or [""])[0].capitalize() if b.get("material") else (MATERIAL.get(r[10], "") if r else "")
        her = b.get("heritage", [])
        if "National Historic Landmark" in her: hist = HIST[0]
        elif b.get("nrhp") or any("National Register" in h for h in her) or (r and r[7] == 1): hist = HIST[1]
        elif r and r[7] == 2: hist = HIST[2]
        elif r and r[7] == 3: hist = HIST[3]
        else: hist = HIST[4]
        length = b.get("len") or (r[9] if r else 0)
        crosses = ", ".join(b.get("crosses", [])[:2]) or (r[5] if r else "")
        title = b["label"]
        slug = re.sub(r"[^a-z0-9]+", "-", title.lower().replace("&", " and ").replace("'", "")).strip("-")[:50].strip("-")
        if slug in slugs: slug = (slug[:44] + "-" + st.lower()).strip("-")
        base, n = slug, 2
        while slug in slugs: slug = base + "-" + str(n); n += 1
        slugs.add(slug)
        where = (county + ", " if county else "") + state
        # the one-sentence overview, built from the facts only (it is also the page's search description)
        kind = {"Beam or girder": "beam bridge", "Truss": "truss bridge", "Arch": "arch bridge", "Suspension": "suspension bridge",
                "Cable-stayed": "cable-stayed bridge", "Movable": "movable bridge", "Covered": "covered bridge", "Culvert": "culvert", "Other": "bridge"}[typ]
        s = f"{title} is a{'n' if kind[0] in 'aeiou' else ''} {kind}"
        if year: s += f" from {year}"
        if crosses: s += f" over {crosses}"
        s += f" in {where}."
        if length: s += f" It is {fmt_len(length)} long."
        if hist != HIST[4]: s += " " + {HIST[0]: "A National Historic Landmark.", HIST[1]: "Listed on the National Register of Historic Places.",
                                         HIST[2]: "Eligible for the National Register of Historic Places.", HIST[3]: "Possibly eligible for the National Register."}[hist]
        it = intro.get(b.get("wiki", ""))
        about = ""
        if it:
            paras = [p.strip() for p in it["text"].split("\n") if p.strip()]
            about = "".join("<p>" + html.escape(p) + "</p>" for p in paras[:6])
            wurl = "https://en.wikipedia.org/w/index.php?oldid=" + str(it["rev"]) if it.get("rev") else "https://en.wikipedia.org/wiki/" + urllib.parse.quote(it["title"].replace(" ", "_"))
            about += f'<p><small>From the Wikipedia article <a href="{wurl}">{html.escape(it["title"])}</a>, under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</small></p>'
        rec = ""
        if r:
            rid = st + "-" + r[1]
            rec = (f'<p>This bridge is in the National Bridge Inventory as structure <strong>{html.escape(r[1])}</strong> ({html.escape(state)}): '
                   f'it carries {html.escape(r[4] or "—")} over {html.escape(r[5] or "—")}. '
                   f'<a href="bridge.html?id={urllib.parse.quote(rid)}">Open the full inspection record</a> (condition ratings, traffic, spans, owner).</p>')
        credit = f'<p>Photo: <a href="{html.escape(im["page"])}">{html.escape(b["img"])}</a> by {html.escape(im["artist"] or "unknown")}, ' \
                 f'{("<a href=\"" + html.escape(im["license_url"]) + "\">" + html.escape(im["license"]) + "</a>") if im["license_url"] else html.escape(im["license"])}, via Wikimedia Commons.</p>'
        src = ['<li><a href="https://www.wikidata.org/wiki/%s">Wikidata %s</a> (CC0): name, location, dates, materials, designations</li>' % (b["q"], b["q"])]
        if r: src.append('<li><a href="https://www.fhwa.dot.gov/bridge/nbi.cfm">FHWA National Bridge Inventory</a>, 2025 submission (public domain): structure %s</li>' % html.escape(r[1]))
        if b.get("nrhp"): src.append('<li>National Register of Historic Places reference <a href="https://npgallery.nps.gov/AssetDetail/NRIS/%s">%s</a> (National Park Service)</li>' % (b["nrhp"], b["nrhp"]))
        h = haer_by.get((b.get("haer") or "").lower())
        if b.get("haer"):
            src.append('<li>%s: <a href="https://www.loc.gov/item/%s/">%s</a> (Library of Congress; drawings, photographs and history)</li>'
                       % ("Historic American Engineering Record" if not h or h["survey"] == "HAER" else "HABS/HAER/HALS survey", b["haer"], html.escape(h["shelf"] if h else b["haer"])))
        if it: src.append('<li>Wikipedia: <a href="https://en.wikipedia.org/wiki/%s">%s</a> (CC BY-SA 4.0)</li>' % (urllib.parse.quote(it["title"].replace(" ", "_")), html.escape(it["title"])))
        data = {"summary": s, "state": state, "place": county, "year": str(year) if year else "", "era": era(year), "type": TYPE_LABEL[typ],
                "material": mat, "historic": hist, "length": fmt_len(length) if length else "", "crosses": crosses,
                "lat": str(b["lat"]), "lon": str(b["lon"]), "nbi": (st + "-" + r[1]) if r else "",
                "about": about, "record": rec, "photo_credit": credit, "sources": "<ul>" + "".join(src) + "</ul>"}
        alt = f"{title}, {where}"
        entries.append({"title": title, "slug": slug, "data": data, "photo": {"title": "bridge-" + slug, "url": im["thumb"], "file": b["img"],
                        "alt": alt, "caption": re.sub(r"<[^>]+>", "", credit)[:480]}})
        featured.append([b["lat"], b["lon"], title, "bridges-" + slug + ".html", HIST.index(hist), typ, year or 0, (st + "-" + r[1]) if r else "", st])
    os.makedirs(os.path.join(ROOT, "data", "cms"), exist_ok=True)
    json.dump(entries, open(os.path.join(ROOT, "data", "cms", "bridges.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    json.dump(featured, open(os.path.join(ROOT, "data", "site", "nbi", "featured.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    summ = json.load(open(os.path.join(ROOT, "data", "site", "nbi", "summary.json")))
    hist_n = collections.Counter()
    for st, c in summ["states"].items():
        for k, n in c.items(): hist_n[k.split("|")[2]] += n
    counts = {"featured": len(entries), "nbi": summ["total"], "listed": hist_n["1"], "eligible": hist_n["2"], "possibly": hist_n["3"],
              "haer": len(haer), "states": len(summ["states"]), "with_wiki": sum(1 for e in entries if e["data"]["about"]),
              "by_hist": dict(collections.Counter(e["data"]["historic"] for e in entries)), "by_type": dict(collections.Counter(e["data"]["type"] for e in entries))}
    json.dump(counts, open(os.path.join(ROOT, "data", "cms", "counts.json"), "w"), indent=1)
    print(json.dumps(counts), file=sys.stderr)


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 2000)
