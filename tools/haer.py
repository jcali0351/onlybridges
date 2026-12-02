"""HABS/HAER/HALS bridge surveys at the Library of Congress -> data/haer.json (and data/site/nbi/haer.json for the map).

  python tools/haer.py            (polite: one request every 4 s, resumes from data/.haer-cache)
"""
import json, os, re, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
BASE = "https://www.loc.gov/collections/historic-american-buildings-landscapes-and-engineering-records/?q=bridge&fo=json&c=150&at=results,pagination&sp="
CACHE = os.path.join(ROOT, "data", ".haer-cache")


def get(page):
    path = os.path.join(CACHE, "%04d.json" % page)
    if os.path.exists(path):
        return json.load(open(path, encoding="utf-8"))
    for i in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(BASE + str(page), headers={"User-Agent": UA}), timeout=120) as r:
                d = json.load(r)
            json.dump(d, open(path, "w", encoding="utf-8"))
            time.sleep(4)
            return d
        except Exception as e:
            print("retry", page, e, file=sys.stderr); time.sleep(30 * (i + 1))
    raise SystemExit("LoC failed")


def main():
    os.makedirs(CACHE, exist_ok=True)
    out, page = [], 1
    while True:
        d = get(page)
        for r in d.get("results", []):
            name = (r.get("title") or "").split(",")[0].lower()
            subj = r.get("subject") or []
            # a bridge survey: the subject's own name is a bridge or viaduct, or it is filed under bridges (not "Bridge Street" houses)
            if not re.search(r"\b(bridges?|viaduct|trestle|aqueduct)(\s+(no\.?|number)\s*[\w.-]+|\s+[ivx]+|\s*\([^)]*\))?\s*$|\bbridge no\.", name):
                continue
            shelf = r.get("shelf_id") or ""
            ll = r.get("latlong") or ""
            try: lat, lon = [float(x) for x in str(ll).strip("[]").split(",")[:2]]
            except ValueError: lat = lon = None
            loc = r.get("location") or []
            out.append({"id": r.get("url", "").rstrip("/").rsplit("/", 1)[-1], "shelf": shelf, "survey": shelf.split()[0].strip(",") if shelf else "",
                        "title": r.get("title", ""), "url": r.get("url", ""), "lat": lat, "lon": lon,
                        "state": next((x for x in loc if len(x) > 2 and " county" not in x), ""),
                        "county": next((x for x in loc if x.endswith(" county")), ""),
                        "date": r.get("date", ""), "subjects": r.get("subject", [])})
        pg = d.get("pagination", {})
        print(page, pg.get("total"), len(out), file=sys.stderr)
        if not pg.get("next"): break
        page += 1
    seen, uniq = set(), []
    for e in out:
        if e["id"] in seen: continue
        seen.add(e["id"]); uniq.append(e)
    json.dump(uniq, open(os.path.join(ROOT, "data", "haer.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    pts = [[round(e["lat"], 4), round(e["lon"], 4), re.sub(r",.*", "", e["title"])[:70], e["id"], e["shelf"]] for e in uniq if e["lat"] and e["survey"] in ("HAER", "HABS", "HALS")]
    json.dump(pts, open(os.path.join(ROOT, "data", "site", "nbi", "haer.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(uniq), "records,", len(pts), "mapped", file=sys.stderr)


if __name__ == "__main__":
    main()
