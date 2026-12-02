"""Bridges of the world -> the world catalogue and the World bridges collection.

  python tools/build_world.py [limit=2000]

Input: data/world/raw.json (tools/wd_world.py). Writes
  data/site/world/points.json   every bridge as a map point (+ the country list), for the world map
  data/site/world/<ISO>.json    every bridge in a country, for the directory and the record page (world-bridge.html?q=Q…&c=ISO)
  data/cms/world.json           the CMS entries of the best-known bridges (one page each), with Commons credits and
                                the English Wikipedia intro (CC BY-SA, revision-linked)
  data/cms/world_counts.json
Facts are Wikidata's (CC0); nothing is written by hand.
"""
import collections, hashlib, html, json, os, re, sys, urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_records import cached, get, era, wd_type, fmt_len  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "site", "world")
TYPES = ["Beam or girder", "Truss", "Arch", "Suspension", "Cable-stayed", "Movable", "Covered", "Culvert", "Other"]
TYPE_LABEL = {"Beam or girder": "Beam or girder bridge", "Truss": "Truss bridge", "Arch": "Arch bridge", "Suspension": "Suspension bridge",
              "Cable-stayed": "Cable-stayed bridge", "Movable": "Movable bridge", "Covered": "Covered bridge", "Culvert": "Culvert", "Other": "Other bridge"}
HER = ["World Heritage Site", "Protected heritage", "Not listed"]


def heritage(her):
    if not her: return 2
    if any("World Heritage Site" in h and "Tentative" not in h for h in her): return 0
    return 1


def thumbdir(f):
    h = hashlib.md5(f.replace(" ", "_").encode()).hexdigest()
    return h[0] + "/" + h[:2]


def main(limit=2000):
    raw = json.load(open(os.path.join(ROOT, "data", "world", "raw.json"), encoding="utf-8"))
    # the U.S. bridges on Wikidata (tools/wd_bridges.py) join the catalogue, so one search covers every bridge;
    # their pages are the featured U.S. pages (the Bridges collection), never a second World page
    us = json.load(open(os.path.join(ROOT, "data", "wd_bridges.json"), encoding="utf-8"))
    for b in us:
        raw.append({"q": b["q"], "label": b["label"], "lat": b["lat"], "lon": b["lon"], "cq": "Q30", "iso": "US", "country": "United States",
                    "links": b.get("links", 0), "wiki": b.get("wiki"), "img": b.get("img"), "inc": b.get("inc"), "open": b.get("open"), "len": b.get("len"),
                    "kinds": b.get("kind", []), "her": b.get("heritage", []), "crosses": b.get("crosses", []), "place": b.get("place", []), "us": True})
    for b in raw:
        for k in [k for k, v in b.items() if v is None]: del b[k]
    us_pages = {}
    for e in json.load(open(os.path.join(ROOT, "data", "cms", "bridges.json"), encoding="utf-8")):
        m = re.search(r"wikidata\.org/wiki/(Q\d+)", e["data"]["sources"])
        if m: us_pages[m.group(1)] = "bridges-" + e["slug"] + ".html"
    for b in raw:
        if b.get("us") and b["q"] in us_pages: b["page"] = us_pages[b["q"]]
    for b in raw:
        b["year"] = b.get("open") or b.get("inc") or 0
        if b["year"] and not (100 <= b["year"] <= 2030): b["year"] = 0
        if b["year"] and b["year"] < 0: b["year"] = 0
        # a plain "viaduct" says nothing about the structure (many are stone arches), so it doesn't make a beam bridge
        b["t"] = wd_type([k for k in b.get("kinds", []) if not re.fullmatch(r"(high-speed )?(railway |road )?viaduct", k)]) or "Other"
        b["h"] = heritage(b.get("her"))
        b["key"] = b.get("iso") or b["cq"]
    by = collections.defaultdict(list)
    for b in raw: by[b["key"]].append(b)
    os.makedirs(OUT, exist_ok=True)
    countries, points = [], []
    for key in sorted(by, key=lambda k: -len(by[k])):
        lst = sorted(by[key], key=lambda b: b["label"].lower())
        ci = len(countries)
        countries.append([key, lst[0]["country"], len(lst)])
        rows = []
        for i, b in enumerate(lst):
            # [q, label, lat, lon, year, type, length m, heritage, designations, crosses, place, image, thumbdir, wiki, kinds, sitelinks]
            rows.append([b["q"], b["label"], b["lat"], b["lon"], b["year"], TYPES.index(b["t"]), round(b["len"], 1) if b.get("len") else 0, b["h"],
                         "|".join(b.get("her", [])), "|".join(b.get("crosses", [])[:3]), "|".join(b.get("place", [])[:2]),
                         b.get("img", ""), thumbdir(b["img"]) if b.get("img") else "", b.get("wiki", ""), "|".join(b.get("kinds", [])[:4]), b.get("links", 0)])
            points.append(([round(b["lat"], 4), round(b["lon"], 4), ci, TYPES.index(b["t"]), b["h"], b["year"], i], b))
        json.dump({"iso": key, "country": lst[0]["country"], "rows": rows}, open(os.path.join(OUT, key + ".json"), "w", encoding="utf-8"),
                  ensure_ascii=False, separators=(",", ":"))

    # the pages: best known first (Wikipedia article and a picture required)
    def score(b):
        return b.get("links", 0) * 3 + (20 if b["h"] == 0 else 8 if b["h"] == 1 else 0) + (5 if b.get("len") else 0)
    pool = sorted([b for b in raw if b.get("img") and b.get("wiki") and not b.get("us")], key=lambda b: -score(b))
    picks = pool[:int(limit * 1.08)]
    files = sorted({b["img"] for b in picks})
    info = {}
    for i in range(0, len(files), 50):
        url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo",
              "iiprop": "url|extmetadata|mime", "iiurlwidth": 960, "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl",
              "titles": "|".join("File:" + f for f in files[i:i + 50])})
        d = cached(url, lambda: get(url))
        norm = {n["to"]: n["from"] for n in d["query"].get("normalized", [])}
        for p in d["query"]["pages"].values():
            if "imageinfo" not in p: continue
            ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
            info[norm.get(p["title"], p["title"])[5:]] = {"thumb": ii.get("thumburl"), "page": ii.get("descriptionurl"), "mime": ii.get("mime"),
                "artist": re.sub(r"<[^>]+>", "", html.unescape(m.get("Artist", {}).get("value", ""))).strip(),
                "license": m.get("LicenseShortName", {}).get("value", ""), "license_url": m.get("LicenseUrl", {}).get("value", "")}
    arts = sorted({b["wiki"] for b in picks})
    intro = {}
    for i in range(0, len(arts), 20):
        url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "prop": "extracts|revisions",
              "exintro": 1, "explaintext": 1, "exlimit": 20, "rvprop": "ids", "redirects": 1, "titles": "|".join(arts[i:i + 20])})
        d = cached(url, lambda: get(url))
        back = {}
        for n in d["query"].get("normalized", []) + d["query"].get("redirects", []): back[n["to"]] = back.get(n["from"], n["from"])
        for p in d["query"]["pages"].values():
            if p.get("extract"): intro[back.get(p["title"], p["title"])] = {"text": p["extract"], "rev": (p.get("revisions") or [{}])[0].get("revid"), "title": p["title"]}
    FREE = re.compile(r"^(cc[ -]?by|cc0|cc[ -]zero|public domain|pd|gfdl|fal|attribution|no restrictions)", re.I)
    entries, slugs = [], set()
    for b in picks:
        if len(entries) >= limit: break
        im, it = info.get(b["img"]), intro.get(b["wiki"])
        if not im or not im["thumb"] or not it or not FREE.match(im["license"] or "") or (im["mime"] or "") not in ("image/jpeg", "image/png", "image/webp", "image/tiff", "image/gif"):
            continue
        title = b["label"]
        slug = re.sub(r"[^a-z0-9]+", "-", title.lower().replace("&", " and ").replace("'", "")).strip("-")[:50].strip("-") or b["q"].lower()
        base, n = slug, 2
        while slug in slugs: slug = base + "-" + str(n); n += 1
        slugs.add(slug)
        place = ", ".join(b.get("place", [])[:1])
        where = (place + ", " if place and place != b["country"] else "") + b["country"]
        kind = TYPE_LABEL[b["t"]].lower() if b["t"] != "Other" else "bridge"
        s = f"{title} is a{'n' if kind[0] in 'aeiou' else ''} {kind}"
        if b["year"]: s += f" from {b['year']}"
        if b.get("crosses"): s += " over " + ", ".join(b["crosses"][:2])
        s += f" in {where}."
        if b.get("len"): s += f" It is {fmt_len(b['len'])} long."
        if b["h"] == 0: s += " Part of a UNESCO World Heritage Site."
        elif b["h"] == 1: s += " A protected heritage structure (" + "; ".join(b["her"][:2]) + ")."
        paras = [p.strip() for p in it["text"].split("\n") if p.strip()]
        wurl = "https://en.wikipedia.org/w/index.php?oldid=" + str(it["rev"]) if it.get("rev") else "https://en.wikipedia.org/wiki/" + urllib.parse.quote(it["title"].replace(" ", "_"))
        about = "".join("<p>" + html.escape(p) + "</p>" for p in paras[:6]) + \
            f'<p><small>From the Wikipedia article <a href="{wurl}">{html.escape(it["title"])}</a>, under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</small></p>'
        lic = ('<a href="' + html.escape(im["license_url"]) + '">' + html.escape(im["license"]) + "</a>") if im["license_url"] else html.escape(im["license"])
        credit = f'<p>Photo: <a href="{html.escape(im["page"])}">{html.escape(b["img"])}</a> by {html.escape(im["artist"] or "unknown")}, {lic}, via Wikimedia Commons.</p>'
        src = '<ul><li><a href="https://www.wikidata.org/wiki/%s">Wikidata %s</a> (CC0): name, location, dates, type, designations</li>' % (b["q"], b["q"]) + \
              '<li>Wikipedia: <a href="https://en.wikipedia.org/wiki/%s">%s</a> (CC BY-SA 4.0)</li>' % (urllib.parse.quote(it["title"].replace(" ", "_")), html.escape(it["title"])) + \
              '<li><a href="world-bridge.html?q=%s&amp;c=%s">Record in the world catalogue</a>, with the bridges near it</li></ul>' % (b["q"], b["key"])
        data = {"summary": s, "country": b["country"], "place": place, "year": str(b["year"]) if b["year"] else "", "era": era(b["year"]),
                "type": TYPE_LABEL[b["t"]], "heritage": HER[b["h"]], "designations": "; ".join(b.get("her", [])[:4]),
                "length": fmt_len(b["len"]) if b.get("len") else "", "crosses": ", ".join(b.get("crosses", [])[:2]),
                "lat": str(b["lat"]), "lon": str(b["lon"]), "about": about, "photo_credit": credit, "sources": src}
        b["page"] = "world-bridges-" + slug + ".html"
        entries.append({"title": title, "slug": slug, "data": data, "photo": {"title": "world-" + slug, "url": im["thumb"], "file": b["img"],
                        "alt": f"{title}, {where}", "caption": re.sub(r"<[^>]+>", "", credit)[:480]}})
    # the map points, each flagged when the bridge has its own page
    json.dump({"countries": countries, "types": TYPES, "points": [p + [1 if b.get("page") else 0] for p, b in points]},
              open(os.path.join(OUT, "points.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    # which catalogue records have a page
    pages = {b["q"]: b["page"] for b in raw if b.get("page")}
    json.dump(pages, open(os.path.join(OUT, "pages.json"), "w", encoding="utf-8"), separators=(",", ":"))
    # the search index: every bridge, by name, place and what it crosses, without opening the country files
    # row: [Wikidata id, name, place, crosses, country index, year, type, heritage, sitelinks, page or ""] (best known first)
    cidx = {c[0]: i for i, c in enumerate(countries)}
    search = [[b["q"], b["label"], (b.get("place") or [""])[0], (b.get("crosses") or [""])[0], cidx[b["key"]], b["year"],
               TYPES.index(b["t"]), b["h"], b.get("links", 0), b.get("page", "")] for b in sorted(raw, key=lambda b: -b.get("links", 0))]
    json.dump({"countries": countries, "rows": search}, open(os.path.join(OUT, "search.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(entries, open(os.path.join(ROOT, "data", "cms", "world.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    counts = {"world": len(raw), "abroad": sum(1 for b in raw if not b.get("us")), "us_wikidata": sum(1 for b in raw if b.get("us")), "countries": len(countries), "pages": len(entries), "whs": sum(1 for b in raw if b["h"] == 0),
              "heritage": sum(1 for b in raw if b["h"] < 2), "with_photo": sum(1 for b in raw if b.get("img")),
              "top": countries[:12], "by_type": dict(collections.Counter(e["data"]["type"] for e in entries))}
    json.dump(counts, open(os.path.join(ROOT, "data", "cms", "world_counts.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps(counts, ensure_ascii=False)[:600], file=sys.stderr)


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 2000)
