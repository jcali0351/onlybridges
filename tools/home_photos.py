"""The homepage's random bridge photos → data/site/home/photos.json (shown by cms/bridges.js on top of the homepage cards).

  python tools/home_photos.py      (no network: it reads the pages' own photo records, data/cms/world.json and bridges.json)

{"world": [[name, page, Commons file, credit]], "us": [...]}: the 400 best-known bridges with a page in each list, each with
the photo already on its page; credit is "author, licence" from that page's photo record.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def rows(path, prefix, n=400):
    out = []
    for e in json.load(open(os.path.join(ROOT, "data", "cms", path), encoding="utf-8")):
        p = e.get("photo")
        if not p or not p.get("file"): continue
        m = re.match(r"Photo: .*? by (.+?), via Wikimedia Commons\.?$", p.get("caption", ""))
        credit = m.group(1) if m else "Wikimedia Commons"
        out.append([e["title"], prefix + e["slug"] + ".html", p["file"], credit[:120]])
        if len(out) >= n: break
    return out


def main():
    os.makedirs(os.path.join(ROOT, "data", "site", "home"), exist_ok=True)
    d = {"world": rows("world.json", "world-bridges-"), "us": rows("bridges.json", "bridges-")}
    json.dump(d, open(os.path.join(ROOT, "data", "site", "home", "photos.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(d["world"]), "world,", len(d["us"]), "U.S.; e.g.", d["world"][0], d["us"][0])


if __name__ == "__main__":
    main()
