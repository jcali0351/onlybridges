#!/usr/bin/env python3
"""Search Wikimedia Commons for photos: python commons_search.py "query" [n]. Prints title | license | size | author."""
import sys, json, re, urllib.request, urllib.parse
API = "https://commons.wikimedia.org/w/api.php"
UA = {"User-Agent": "OnlyBridgesGuides/1.0 (https://onlybridges.tenshisystems.com; Tenshi Systems)"}
def get(params):
    url = API + "?" + urllib.parse.urlencode(params)
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40))
def info(titles):
    d = get({"action": "query", "format": "json", "titles": "|".join(titles), "prop": "imageinfo", "iiprop": "url|size|extmetadata|mime", "iiurlwidth": 1400})
    out = {}
    for p in d["query"]["pages"].values():
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata", {})
        out[p["title"]] = dict(title=p["title"], mime=ii.get("mime"), w=ii.get("width"), h=ii.get("height"), thumb=ii.get("thumburl"), page=ii.get("descriptionurl"),
            license=(md.get("LicenseShortName") or {}).get("value", ""), artist=re.sub(r"<[^>]+>", "", (md.get("Artist") or {}).get("value", "")).strip()[:90],
            licurl=(md.get("LicenseUrl") or {}).get("value", ""))
    return out
if __name__ == "__main__":
    q = sys.argv[1]; n = int(sys.argv[2]) if len(sys.argv) > 2 else 8
    d = get({"action": "query", "format": "json", "generator": "search", "gsrsearch": q + " filetype:bitmap", "gsrnamespace": 6, "gsrlimit": n})
    titles = [p["title"] for p in sorted(d.get("query", {}).get("pages", {}).values(), key=lambda p: p["index"])]
    if titles:
        inf = info(titles)
        for t in titles:
            i = inf[t]; print(f'{t[5:]} | {i["license"]} | {i["w"]}x{i["h"]}')
