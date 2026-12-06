"""The photo-trace jobs for the shop: one Wikimedia Commons photo per catalogue item, with its licence and photographer
from Commons itself (imageinfo extmetadata). Writes data/site/store/trace_jobs.json for tools/store/photo_trace.py.

  python tools/store/trace_jobs.py          (onlytrains: the catalogue's famous trains and U.S. locomotives)
The same script is in onlybridges (it reads the Commons file name from the catalogue there)."""
import json, os, re, sys, time, urllib.parse, urllib.request, html

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UA = {"User-Agent": "ShopTraceBuilder/1.0 (Tenshi Systems open data sites)"}


def files():
    """{catalogue key: Commons file name}"""
    cat = json.load(open(os.path.join(ROOT, "data", "site", "store", "catalog.json"), encoding="utf-8"))
    keys = {c[0] for c in cat}
    out = {}
    if os.path.exists(os.path.join(ROOT, "data", "world", "famous.json")):   # trains
        for x in json.load(open(os.path.join(ROOT, "data", "world", "famous.json"), encoding="utf-8"))["trains"]:
            im = x.get("img") or {}
            if x["qid"] in keys and im.get("p"): out[x["qid"]] = urllib.parse.unquote(im["p"].split("/")[-1])
        for x in json.load(open(os.path.join(ROOT, "data", "wd", "stock.json"), encoding="utf-8")):
            if x["qid"] in keys and x.get("image") and x["qid"] not in out: out[x["qid"]] = x["image"]
    else:   # bridges: the catalogue row carries the file name
        for c in cat:
            if len(c) > 8 and c[8]: out[c[0]] = c[8]
    return out


def strip(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s or ""))).strip()


def meta(names):
    cf = os.path.join(ROOT, "data", "site", "store", "trace_meta_cache.json")
    res = json.load(open(cf, encoding="utf-8")) if os.path.exists(cf) else {}
    names = [n for n in names if n not in res]
    for i in range(0, len(names), 40):
        batch = names[i:i + 40]
        q = urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "extmetadata|url", "iiurlwidth": 1600,
                                    "iiextmetadatafilter": "LicenseShortName|Artist|UsageTerms", "titles": "|".join("File:" + n.replace("_", " ") for n in batch)})
        for t in range(8):
            try: j = json.load(urllib.request.urlopen(urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + q, headers=UA), timeout=60)); break
            except Exception as e:
                if t == 7: raise
                ra = getattr(e, "headers", None) and e.headers.get("Retry-After")
                time.sleep(int(ra) if ra and str(ra).isdigit() else 30 * (t + 1))
        norm = {n["to"]: n["from"] for n in j.get("query", {}).get("normalized", [])}
        for p in j.get("query", {}).get("pages", {}).values():
            ii = (p.get("imageinfo") or [{}])[0]; em = ii.get("extmetadata") or {}
            title = norm.get(p.get("title"), p.get("title") or "")
            res[title.replace("File:", "").replace("_", " ")] = {"url": ii.get("thumburl") or ii.get("url"), "src": ii.get("descriptionurl"),
                "lic": strip((em.get("LicenseShortName") or {}).get("value")), "by": strip((em.get("Artist") or {}).get("value"))[:80]}
        json.dump(res, open(cf, "w", encoding="utf-8"), ensure_ascii=False)
        time.sleep(3)
        print(min(i + 40, len(names)), "/", len(names), flush=True)
    return res


if __name__ == "__main__":
    f = files()
    m = meta(sorted(set(n.replace("_", " ") for n in f.values())))
    jobs = []
    for k, n in f.items():
        x = m.get(n.replace("_", " "))
        if x and x.get("url"): jobs.append({"key": k, "url": x["url"], "by": x["by"] or "Wikimedia Commons contributor", "lic": x["lic"], "src": x["src"]})
    json.dump(jobs, open(os.path.join(ROOT, "data", "site", "store", "trace_jobs.json"), "w", encoding="utf-8"), ensure_ascii=False)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from photo_trace import eligible
    print("jobs:", len(jobs), "eligible:", sum(1 for j in jobs if eligible(j["lic"])))
