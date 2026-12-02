"""Bridges of the world on Wikidata (CC0), outside the United States -> data/world/raw.json.

About ten global queries, one fact each (per-country queries cost 10-30 s apiece whatever the country's size, so a
thousand of them took hours); each result is cached in data/world/.cache, so a rerun only asks again for what failed.
Labels missing in English come from wbgetentities in other languages. Countries' names and ISO codes likewise.
  python tools/wd_world.py
"""
import json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
EP = "https://query.wikidata.org/sparql"
OUT = os.path.join(ROOT, "data", "world")
CACHE = os.path.join(OUT, ".cache")
SET = "?b wdt:P31/wdt:P279* wd:Q12280 ; wdt:P625 [] ; wdt:P17 ?c . FILTER(?c != wd:Q30)"
FALLBACK = ["mul", "fr", "de", "es", "it", "pt", "nl", "sv", "pl", "cs", "ru", "ja", "zh", "da", "nb", "fi", "hu", "ro", "uk", "ko", "tr", "el", "ca", "sk", "sl", "hr", "bg", "lt", "lv", "et"]


def sparql(q, key):
    path = os.path.join(CACHE, "g-" + key + ".json")
    if os.path.exists(path): return json.load(open(path, encoding="utf-8"))
    for i in range(6):
        try:
            req = urllib.request.Request(EP, data=urllib.parse.urlencode({"query": q, "format": "json"}).encode(),
                                         headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            with urllib.request.urlopen(req, timeout=300) as r:
                d = json.load(r)["results"]["bindings"]
            json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False)
            print(key, len(d), file=sys.stderr)
            time.sleep(3)
            return d
        except Exception as e:
            print("retry", key, i, str(e)[:100], file=sys.stderr); time.sleep(30 * (i + 1))
    raise SystemExit("query failed: " + key)


def qid(v): return v.rsplit("/", 1)[1]


def entities(ids, props, langs):
    out = {}
    for i in range(0, len(ids), 50):
        url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "format": "json", "props": props,
              "languages": "|".join(langs), "ids": "|".join(ids[i:i + 50])})
        for k in range(5):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=120) as r:
                    out.update(json.load(r).get("entities", {})); break
            except Exception as e:
                print("retry entities", k, str(e)[:80], file=sys.stderr); time.sleep(10 * (k + 1))
        time.sleep(0.5)
    return out


def main():
    os.makedirs(CACHE, exist_ok=True)
    base = sparql("SELECT ?b ?coord ?c ?links WHERE { " + SET + " ?b wdt:P625 ?coord ; wikibase:sitelinks ?links . }", "base")
    out = {}
    for r in base:
        m = re.match(r"^Point\(([-0-9.eE]+) ([-0-9.eE]+)\)$", r["coord"]["value"])
        q = qid(r["b"]["value"])
        if not m or q in out: continue
        out[q] = {"q": q, "lat": round(float(m.group(2)), 5), "lon": round(float(m.group(1)), 5), "cq": qid(r["c"]["value"]), "links": int(r["links"]["value"])}
    print(len(out), "bridges", file=sys.stderr)
    for r in sparql("SELECT ?b ?l WHERE { " + SET + ' ?b rdfs:label ?l . FILTER(LANG(?l) = "en") }', "label"):
        e = out.get(qid(r["b"]["value"]))
        if e: e["label"] = r["l"]["value"]
    for r in sparql("SELECT ?b ?a WHERE { " + SET + " ?a schema:about ?b ; schema:isPartOf <https://en.wikipedia.org/> . }", "wiki"):
        e = out.get(qid(r["b"]["value"]))
        if e: e["wiki"] = urllib.parse.unquote(r["a"]["value"].rsplit("/wiki/", 1)[1]).replace("_", " ")
    for r in sparql("SELECT ?b ?v WHERE { " + SET + " ?b wdt:P18 ?v . }", "img"):
        e = out.get(qid(r["b"]["value"]))
        if e and "img" not in e: e["img"] = urllib.parse.unquote(r["v"]["value"].rsplit("/", 1)[1]).replace("_", " ")
    for key, prop in (("inc", "P571"), ("open", "P1619")):
        for r in sparql("SELECT ?b ?v WHERE { " + SET + " ?b wdt:%s ?v . }" % prop, key):
            e, v = out.get(qid(r["b"]["value"])), r["v"]["value"]
            if e and re.match(r"^\d{4}-", v): e.setdefault(key, int(v[:4]))
    for r in sparql("SELECT ?b ?v WHERE { " + SET + " ?b p:P2043/psn:P2043/wikibase:quantityAmount ?v . }", "len"):
        e = out.get(qid(r["b"]["value"]))
        if e: e.setdefault("len", float(r["v"]["value"]))
    # many-valued facts: ids only (joining the labels made the answer too slow and it came back cut off), then names
    vals = {}
    for key, prop in (("kinds", "P31"), ("her", "P1435"), ("crosses", "P177"), ("place", "P131")):
        for r in sparql("SELECT ?b ?v WHERE { " + SET + " ?b wdt:%s ?v . FILTER(isIRI(?v)) }" % prop, key + "-ids"):
            e = out.get(qid(r["b"]["value"]))
            if e: vals.setdefault((e["q"], key), []).append(qid(r["v"]["value"]))
    p = os.path.join(CACHE, "value-labels.json")
    vl = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
    todo = sorted({v for lst in vals.values() for v in lst if re.match(r"^Q\d+$", v)} - set(vl))
    print(len(todo), "value names to fetch", file=sys.stderr)
    for q, e in entities(todo, "labels", ["en"]).items():
        vl[q] = e.get("labels", {}).get("en", {}).get("value", "")
    json.dump(vl, open(p, "w", encoding="utf-8"), ensure_ascii=False)
    for (q, key), lst in vals.items():
        names = [vl.get(v) for v in lst if vl.get(v)]
        if names: out[q][key] = sorted(set(names), key=names.index)
    # labels in other languages for bridges with no English one
    miss = [q for q, e in out.items() if not e.get("label")]
    print(len(miss), "without an English label", file=sys.stderr)
    p = os.path.join(CACHE, "labels-other.json")
    other = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
    todo = [q for q in miss if q not in other]
    for q, e in entities(todo, "labels", FALLBACK).items():
        labels = e.get("labels", {})
        other[q] = next((labels[l]["value"] for l in FALLBACK if l in labels), "")
    json.dump(other, open(p, "w", encoding="utf-8"), ensure_ascii=False)
    for q in miss: out[q]["label"] = other.get(q, "")
    # countries
    cs = sorted({e["cq"] for e in out.values()})
    ce = entities(cs, "labels|claims", ["en"])
    cn = {}
    for q in cs:
        e = ce.get(q, {})
        iso = [c["mainsnak"].get("datavalue", {}).get("value") for c in e.get("claims", {}).get("P297", [])]
        cn[q] = (e.get("labels", {}).get("en", {}).get("value", q), next((x for x in iso if x), ""))
    res = []
    for e in out.values():
        if not e.get("label") or re.match(r"^Q\d+$", e["label"]): continue
        e["country"], e["iso"] = cn[e["cq"]]
        res.append(e)
    json.dump(res, open(os.path.join(OUT, "raw.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(len(res), "bridges; failed: []", file=sys.stderr)


if __name__ == "__main__":
    main()
