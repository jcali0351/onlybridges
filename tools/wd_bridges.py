"""U.S. bridges on Wikidata (CC0) -> data/wd_bridges.json.

Every item that is a bridge (or a kind of bridge) in the United States with coordinates: label, en-Wikipedia title,
NRHP reference number, HAER id, image, inception/opening, length, material, crosses, carries, state/county, sitelinks.
  python tools/wd_bridges.py
"""
import json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
EP = "https://query.wikidata.org/sparql"


def sparql(q):
    for i in range(6):
        try:
            req = urllib.request.Request(EP, data=urllib.parse.urlencode({"query": q, "format": "json"}).encode(),
                                         headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.load(r)["results"]["bindings"]
        except Exception as e:
            print("retry", i, e, file=sys.stderr); time.sleep(20 * (i + 1))
    raise SystemExit("SPARQL failed")


BASE = """
SELECT ?b ?bLabel ?coord ?article ?nrhp ?haer ?img ?inc ?open ?len ?links WHERE {
  ?b wdt:P31/wdt:P279* wd:Q12280 ; wdt:P17 wd:Q30 ; wdt:P625 ?coord ; wikibase:sitelinks ?links .
  OPTIONAL { ?article schema:about ?b ; schema:isPartOf <https://en.wikipedia.org/> . }
  OPTIONAL { ?b wdt:P649 ?nrhp . }
  OPTIONAL { ?b wdt:P8655 ?haer . }
  OPTIONAL { ?b wdt:P18 ?img . }
  OPTIONAL { ?b wdt:P571 ?inc . }
  OPTIONAL { ?b wdt:P1619 ?open . }
  OPTIONAL { ?b p:P2043/psn:P2043/wikibase:quantityAmount ?len . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}"""

MULTI = {
    "material": "?b wdt:P186 ?v .",
    "kind": "?b wdt:P31 ?v .",
    "crosses": "?b wdt:P177 ?v .",
    "carries": "?b wdt:P2505 ?v .",
    "place": "?b wdt:P131 ?v .",
    "designer": "?b wdt:P84 ?v .",
    "heritage": "?b wdt:P1435 ?v .",
}


def main():
    rows = sparql(BASE)
    out = {}
    for r in rows:
        q = r["b"]["value"].rsplit("/", 1)[1]
        if not re.match(r"^Point\(", r["coord"]["value"]): continue
        e = out.setdefault(q, {"q": q, "label": r["bLabel"]["value"], "links": int(r["links"]["value"])})
        m = re.match(r"^Point\(([-0-9.eE]+) ([-0-9.eE]+)\)$", r["coord"]["value"])
        if not m: continue
        lon, lat = m.groups()
        e.setdefault("lat", round(float(lat), 5)); e.setdefault("lon", round(float(lon), 5))
        if "article" in r: e["wiki"] = urllib.parse.unquote(r["article"]["value"].rsplit("/wiki/", 1)[1]).replace("_", " ")
        for k in ("nrhp", "haer"):
            if k in r: e[k] = r[k]["value"]
        if "img" in r: e.setdefault("img", urllib.parse.unquote(r["img"]["value"].rsplit("/", 1)[1]).replace("_", " "))
        for k in ("inc", "open"):
            if k in r and r[k]["value"][:1] in "12": e.setdefault(k, int(r[k]["value"][:4]))
        if "len" in r: e.setdefault("len", float(r["len"]["value"]))
    print(len(out), "bridges", file=sys.stderr)
    for k, pat in MULTI.items():
        q = "SELECT ?b ?v ?vLabel WHERE { ?b wdt:P31/wdt:P279* wd:Q12280 ; wdt:P17 wd:Q30 ; wdt:P625 [] . " + pat + \
            ' SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }'
        for r in sparql(q):
            b = r["b"]["value"].rsplit("/", 1)[1]
            if b in out and "vLabel" in r:
                lst = out[b].setdefault(k, [])
                v = r["vLabel"]["value"]
                if v not in lst: lst.append(v)
        time.sleep(3)
    with open(os.path.join(ROOT, "data", "wd_bridges.json"), "w", encoding="utf-8") as fh:
        json.dump(list(out.values()), fh, ensure_ascii=False, indent=0)
    print("done", file=sys.stderr)


if __name__ == "__main__":
    main()
