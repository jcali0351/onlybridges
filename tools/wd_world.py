"""Bridges of the world on Wikidata (CC0), outside the United States -> data/world/raw.json.

One SPARQL query per country (cached in data/world/.cache, so a rerun only asks again for what failed):
label, coordinates, English Wikipedia title, image, opening/inception year, length, kinds, heritage designations,
what it crosses, where it is, the country's ISO code.
  python tools/wd_world.py
"""
import json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
EP = "https://query.wikidata.org/sparql"
OUT = os.path.join(ROOT, "data", "world")
CACHE = os.path.join(OUT, ".cache")
LANGS = "en,mul,fr,de,es,it,pt,nl,sv,pl,cs,ru,ja,zh"


def sparql(q, key):
    path = os.path.join(CACHE, key + ".json")
    if os.path.exists(path): return json.load(open(path, encoding="utf-8"))
    for i in range(5):
        try:
            req = urllib.request.Request(EP, data=urllib.parse.urlencode({"query": q, "format": "json"}).encode(),
                                         headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            with urllib.request.urlopen(req, timeout=300) as r:
                d = json.load(r)["results"]["bindings"]
            json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False)
            time.sleep(2)
            return d
        except Exception as e:
            print("retry", key, i, str(e)[:100], file=sys.stderr); time.sleep(20 * (i + 1))
    return None


COUNTRIES = """SELECT ?c (COUNT(DISTINCT ?b) AS ?n) WHERE {
  ?b wdt:P31/wdt:P279* wd:Q12280 ; wdt:P625 [] ; wdt:P17 ?c . FILTER(?c != wd:Q30)
} GROUP BY ?c"""


def names(qids):
    """English label and ISO 3166-1 alpha-2 code (P297) of each country, through wbgetentities (50 a request)."""
    out = {}
    for i in range(0, len(qids), 50):
        url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "props": "labels|claims",
              "languages": "en", "ids": "|".join(qids[i:i + 50])})
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=120) as r:
            for q, e in json.load(r)["entities"].items():
                iso = [c["mainsnak"].get("datavalue", {}).get("value") for c in e.get("claims", {}).get("P297", [])]
                out[q] = (e.get("labels", {}).get("en", {}).get("value", q), next((x for x in iso if x), ""))
        time.sleep(1)
    return out

PER = """SELECT ?b ?bLabel ?coord ?links ?article ?img ?inc ?open ?len
  (GROUP_CONCAT(DISTINCT ?kL; separator="|") AS ?kinds) (GROUP_CONCAT(DISTINCT ?hL; separator="|") AS ?her)
  (GROUP_CONCAT(DISTINCT ?xL; separator="|") AS ?crosses) (GROUP_CONCAT(DISTINCT ?pL; separator="|") AS ?place) WHERE {
  ?b wdt:P31/wdt:P279* wd:Q12280 ; wdt:P625 ?coord ; wdt:P17 wd:%s ; wikibase:sitelinks ?links .
  OPTIONAL { ?article schema:about ?b ; schema:isPartOf <https://en.wikipedia.org/> . }
  OPTIONAL { ?b wdt:P18 ?img . }
  OPTIONAL { ?b wdt:P571 ?inc . }
  OPTIONAL { ?b wdt:P1619 ?open . }
  OPTIONAL { ?b p:P2043/psn:P2043/wikibase:quantityAmount ?len . }
  OPTIONAL { ?b wdt:P31 ?k . ?k rdfs:label ?kL . FILTER(LANG(?kL) = "en") }
  OPTIONAL { ?b wdt:P1435 ?h . ?h rdfs:label ?hL . FILTER(LANG(?hL) = "en") }
  OPTIONAL { ?b wdt:P177 ?x . ?x rdfs:label ?xL . FILTER(LANG(?xL) = "en") }
  OPTIONAL { ?b wdt:P131 ?p . ?p rdfs:label ?pL . FILTER(LANG(?pL) = "en") }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "%s". ?b rdfs:label ?bLabel . }
} GROUP BY ?b ?bLabel ?coord ?links ?article ?img ?inc ?open ?len"""


def main():
    os.makedirs(CACHE, exist_ok=True)
    cs = sparql(COUNTRIES, "countries")
    cs = sorted(cs, key=lambda c: -int(c["n"]["value"]))
    nm = names([c["c"]["value"].rsplit("/", 1)[1] for c in cs])
    out, failed = {}, []
    for c in cs:
        qid = c["c"]["value"].rsplit("/", 1)[1]
        (name, iso), n = nm.get(qid, (qid, "")), int(c["n"]["value"])
        rows = sparql(PER % (qid, LANGS), "c-" + qid)
        if rows is None: failed.append(name); continue
        for r in rows:
            q = r["b"]["value"].rsplit("/", 1)[1]
            m = re.match(r"^Point\(([-0-9.eE]+) ([-0-9.eE]+)\)$", r["coord"]["value"])
            if not m: continue
            label = r.get("bLabel", {}).get("value", "")
            if re.match(r"^Q\d+$", label): continue                  # no label in any of the languages
            e = out.get(q)
            if e is None:
                e = out[q] = {"q": q, "label": label, "lat": round(float(m.group(2)), 5), "lon": round(float(m.group(1)), 5),
                              "country": name, "cq": qid, "iso": iso, "links": int(r["links"]["value"])}
            if "article" in r: e["wiki"] = urllib.parse.unquote(r["article"]["value"].rsplit("/wiki/", 1)[1]).replace("_", " ")
            if "img" in r: e.setdefault("img", urllib.parse.unquote(r["img"]["value"].rsplit("/", 1)[1]).replace("_", " "))
            for k in ("inc", "open"):
                v = r.get(k, {}).get("value", "")
                if re.match(r"^\d{4}-", v): e.setdefault(k, int(v[:4]))
            if "len" in r: e.setdefault("len", float(r["len"]["value"]))
            for k in ("kinds", "her", "crosses", "place"):
                v = [x for x in r.get(k, {}).get("value", "").split("|") if x]
                if v: e[k] = sorted(set(e.get(k, []) + v))
        print(name, n, len(rows), file=sys.stderr)
    json.dump(list(out.values()), open(os.path.join(OUT, "raw.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(len(out), "bridges; failed:", failed, file=sys.stderr)


if __name__ == "__main__":
    main()
