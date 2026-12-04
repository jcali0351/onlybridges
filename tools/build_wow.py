"""Data for the explore pages in cms/wow.js: data/site/wow/*.json.

  python tools/build_wow.py [wall] [panos] [sounds] [game]     (all four when no argument)

  wall.json    every live webcam the site knows (data/site/live/webcams.json) that looks at a bridge, with the bridge
  panos.json   360° panoramas of bridges on Wikimedia Commons (equirectangular, 2:1, with coordinates): for Bridge Street View
  sounds.json  real recordings of bridges on Wikimedia Commons (field recordings: traffic, wind, bells, horns, creaks),
               not music or speech, with coordinates where the file has them
  game.json    "Bridge or not?": famous bridges (fun/bridgle.json) and look-alikes that aren't bridges (dams, locks, piers,
               weirs, breakwaters from Wikidata, each with its Commons photo)
Every picture and recording keeps its Commons file name, so the pages link its author and licence.
"""
import hashlib, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "site", "wow")
UA = {"User-Agent": "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"}
API = "https://commons.wikimedia.org/w/api.php?"


def get(url, data=None, headers=None):
    for i in range(4):
        try:
            req = urllib.request.Request(url, data=data, headers={**UA, **(headers or {})})
            return json.load(urllib.request.urlopen(req, timeout=120))
        except Exception as e:
            print("retry", e, file=sys.stderr); time.sleep(5 * (i + 1))
    raise SystemExit("failed: " + url[:120])


def search(q, limit=500):
    """File titles from a Commons search."""
    out, off = [], 0
    while off < limit:
        d = get(API + urllib.parse.urlencode({"action": "query", "list": "search", "srnamespace": 6, "srlimit": 50, "sroffset": off, "format": "json", "srsearch": q}))
        hits = [s["title"] for s in d["query"]["search"]]
        out += hits
        if len(hits) < 50 or "continue" not in d: break
        off += 50
    return out


def info(titles):
    """imageinfo (size, mime, url, author, licence) and coordinates for up to 50 titles at a time."""
    out = {}
    for i in range(0, len(titles), 50):
        d = get(API + urllib.parse.urlencode({"action": "query", "titles": "|".join(titles[i:i + 50]), "prop": "imageinfo|coordinates", "iiprop": "size|mime|url|extmetadata",
                                              "iiextmetadatafilter": "Artist|LicenseShortName|ImageDescription", "format": "json"}))
        for p in d["query"]["pages"].values():
            if "imageinfo" not in p: continue
            ii, m = p["imageinfo"][0], p["imageinfo"][0].get("extmetadata", {})
            txt = lambda k: re.sub(r"<[^>]+>", "", m.get(k, {}).get("value", "")).strip()
            c = (p.get("coordinates") or [{}])[0]
            out[p["title"]] = {"w": ii.get("width", 0), "h": ii.get("height", 0), "mime": ii.get("mime", ""), "url": ii.get("url", ""), "author": txt("Artist")[:80],
                               "lic": txt("LicenseShortName"), "desc": txt("ImageDescription")[:200], "lat": c.get("lat"), "lon": c.get("lon")}
    return out


def thumb(f, w):
    """A Commons thumbnail's direct address (upload.wikimedia.org sends CORS headers, which the 360° viewer needs)."""
    n = f.replace(" ", "_"); h = hashlib.md5(n.encode("utf-8")).hexdigest()
    return "https://upload.wikimedia.org/wikipedia/commons/thumb/%s/%s/%s/%dpx-%s" % (h[0], h[:2], urllib.parse.quote(n), w, urllib.parse.quote(n))


def wall():
    d = json.load(open(os.path.join(ROOT, "data", "site", "live", "webcams.json"), encoding="utf-8"))
    out = []
    for k, (bname, burl) in d["bridges"].items():
        c = d["cams"][int(k)]
        out.append([c[0], c[1], c[2], c[3], c[4], c[5], c[6], bname, burl])
    json.dump(out, open(os.path.join(OUT, "wall.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("wall:", len(out), "webcams looking at bridges")


def panos():
    titles = set()
    for q in ["bridge panosphere", "bridge photosphere", 'bridge "spherical panorama"', "bridge equirectangular", 'bridge "360°" panorama', "bridge 360 panorama", "viaduct panosphere", "brücke kugelpanorama"]:
        titles.update(search(q, 300))
    meta = info(sorted(titles))
    out = []
    for t, x in meta.items():
        if not x["w"] or abs(x["w"] / max(1, x["h"]) - 2) > .04 or x["w"] < 3000 or "image/jpeg" not in x["mime"]: continue
        if not re.search(r"bridge|brücke|brug|pont|ponte|puente|most|viaduct|viadukt|köprü|bro\b", t, re.I): continue
        out.append({"f": t[5:], "u": thumb(t[5:], 3840) if x["w"] > 3840 else x["url"], "lat": x["lat"], "lon": x["lon"], "author": x["author"], "lic": x["lic"], "title": re.sub(r"\.(jpe?g)$", "", t[5:], flags=re.I)})
    out.sort(key=lambda p: p["title"])
    json.dump(out, open(os.path.join(OUT, "panos.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("panos:", len(out), "of", len(titles), "candidates;", sum(1 for p in out if p["lat"]), "with coordinates")


SOUNDWORDS = r"sound|recording|ambien|traffic|wind|creak|bell|horn|siren|hum|noise|rumble|clank|whistle|ship|train|tram|foghorn|footsteps|field"
NOTSOUND = r"\.mid$|article|falling down|chord|song|speech|interview|anthem|lecture|poem|reading|podcast|hymn|march\b|tay bridge disaster|^en-|^de-|^fr-|^nl-|pronunciation"


def sounds():
    titles = set()
    for q in ["bridge filetype:audio", "bridge sound filetype:audio", "brücke filetype:audio", "bridge recording filetype:audio", "drawbridge filetype:audio", "viaduct filetype:audio", "pont filetype:audio"]:
        titles.update(search(q, 500))
    cand = [t for t in titles if re.search(SOUNDWORDS, t, re.I) and not re.search(NOTSOUND, t[5:], re.I)]
    meta = info(sorted(cand))
    out = [{"f": t[5:], "lat": x["lat"], "lon": x["lon"], "author": x["author"], "lic": x["lic"], "desc": x["desc"], "url": x["url"], "title": re.sub(r"\.(ogg|oga|flac|wav|mp3|opus|webm)$", "", t[5:], flags=re.I)}
           for t, x in meta.items() if x["mime"].startswith("audio") or x["mime"] in ("application/ogg", "video/webm")]
    # only real recordings of bridges (the search also finds birdsong, guitar "bridge pickups" and ferries); placed by hand
    KEEP = {"Bridge Whistle": (37.8199, -122.4783, "Golden Gate Bridge, San Francisco", "The bridge's famous whistle: since its railings were replaced in 2020, strong westerly winds make it sing."),
            "Lockport 9th Street Bridge Sound": (41.5908, -88.0573, "9th Street Bridge, Lockport, Illinois", "Driving over the grated deck at about 47 mph."),
            "Paarden PrinsBernhardbrug Middenduin 130217 09 - SoundCloud - the riel thing": (52.4219, 4.6018, "Prins Bernhardbrug, Middenduin, Netherlands", "Horses crossing the bridge."),
            "Trein brug Middenduin 130217 07 - SoundCloud - the riel thing": (52.4219, 4.6018, "Railway bridge, Middenduin, Netherlands", "Trains crossing a bridge in the national park."),
            "WWS TrainoverresundBridge": (55.5753, 12.8263, "Øresund Bridge, Denmark and Sweden", "A train from Copenhagen airport across the Øresund Bridge to Malmö."),
            "Walking on small wooden bridge (Gravity Sound)": (None, None, "A small wooden footbridge", "Footsteps on the planks.")}
    out = [dict(s, lat=s["lat"] or KEEP[s["title"]][0], lon=s["lon"] or KEEP[s["title"]][1], label=KEEP[s["title"]][2], caption=KEEP[s["title"]][3]) for s in out if s["title"] in KEEP]
    out.sort(key=lambda s: s["title"])
    json.dump(out, open(os.path.join(OUT, "sounds.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("sounds:", len(out), "of", len(titles), "audio files;", sum(1 for s in out if s["lat"]), "with coordinates")
    for s in out[:40]: print("  ", s["title"][:90])


LOOKALIKES = {"Q12323": "Dam", "Q105731": "Canal lock", "Q863454": "Pier", "Q1066997": "Weir", "Q215635": "Breakwater", "Q2088357": "Lock gate", "Q1497364": "Building complex skybridge"}


def game():
    q = """SELECT ?item ?itemLabel ?kind ?img ?countryLabel WHERE {
      VALUES ?kind { wd:Q12323 wd:Q105731 wd:Q863454 wd:Q1066997 wd:Q215635 }
      ?item wdt:P31 ?kind ; wdt:P18 ?img ; wikibase:sitelinks ?links .
      FILTER(?links >= 12)
      OPTIONAL { ?item wdt:P17 ?country }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } ORDER BY DESC(?links) LIMIT 400"""
    d = get("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q, "format": "json"}), headers={"Accept": "application/sparql-results+json"})
    seen, nots = set(), []
    for b in d["results"]["bindings"]:
        name = b["itemLabel"]["value"]
        if name in seen or re.match(r"^Q\d+$", name) or re.search(r"bridge|viaduct|aqueduct", name, re.I): continue
        seen.add(name)
        f = urllib.parse.unquote(b["img"]["value"].rsplit("/", 1)[1])
        nots.append([name, f, (b.get("countryLabel") or {}).get("value", ""), LOOKALIKES.get(b["kind"]["value"].rsplit("/", 1)[1], "Not a bridge")])
    pool = json.load(open(os.path.join(ROOT, "data", "site", "fun", "bridgle.json"), encoding="utf-8"))["pool"]
    bridges = [[p[0], p[2], p[3], p[5] or "Bridge", p[1]] for p in pool[:400] if p[2]]
    json.dump({"bridges": bridges, "nots": nots}, open(os.path.join(OUT, "game.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("game:", len(bridges), "bridges,", len(nots), "look-alikes")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    want = sys.argv[1:] or ["wall", "panos", "sounds", "game"]
    for w in want: globals()[w]()
