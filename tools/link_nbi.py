"""Tie the other catalogues to the National Bridge Inventory: condition for every rated bridge, blueprints for the surveyed ones.

  python tools/link_nbi.py     (after nbi.py, haer.py, build_records.py and build_world.py; no network)

Reads data/site/nbi/<ST>.json, data/wd_bridges.json and data/haer.json. Writes:
  data/site/nbi/featured.json    each row gains [9] condition (G/F/P or ""), [10] lowest component rating (0-9, or -1), [11] Commons photo
  data/site/nbi/links.json       {"wd": {Wikidata id: [NBI id "ST-structure", condition, lowest rating]},
                                  "bp": {NBI id or Wikidata id: [blueprint row indexes]},
                                  "ni": {NBI id: [Wikidata id, Commons photo]}}
  data/site/world/countries.json [[ISO, name, bridges]], for pages that need a country's file by its name
  data/site/nbi/blueprints.json  {"rows": [[LoC id, title, survey number, drawing sheets, drawings folder, photos, first photo,
                                  lat, lon, state, NBI id, Wikidata id, county]]}: every HABS/HAER bridge survey with drawings or photographs
"""
import collections, json, math, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_records import STATES, words, dist  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBI = os.path.join(ROOT, "data", "site", "nbi")
BY_NAME = {v.lower(): k for k, v in STATES.items()}


def grade(r):
    """overall condition (NBI G/F/P) and the lowest of the deck, superstructure, substructure and culvert ratings"""
    nums = [int(x) for x in r[21:25] if isinstance(x, str) and x.isdigit()]
    return r[11] or "", min(nums) if nums else -1


def main():
    rows, grid = {}, collections.defaultdict(list)
    for st in STATES:
        p = os.path.join(NBI, st + ".json")
        if not os.path.exists(p): continue
        for r in json.load(open(p, encoding="utf-8"))["rows"]:
            key = st + "-" + r[0]
            rows[key] = r
            if r[1]: grid[(int(r[1] * 20), int(r[2] * 20))].append((key, r))

    def match(lat, lon, names, far=600, close=80):
        best, bs = None, 1e9
        ci, cj = int(lat * 20), int(lon * 20)
        for i in (ci - 1, ci, ci + 1):
            for j in (cj - 1, cj, cj + 1):
                for key, r in grid.get((i, j), []):
                    d = dist(lat, lon, r[1], r[2])
                    if d > far: continue
                    ov = len(names & (words(r[13]) | words(r[14])))
                    s = d - 400 * ov
                    if (ov or d < close) and s < bs: best, bs = key, s
        return best

    wd = json.load(open(os.path.join(ROOT, "data", "wd_bridges.json"), encoding="utf-8"))
    img_at = {(round(b["lat"], 4), round(b["lon"], 4)): b.get("img", "") for b in wd}
    # featured U.S. pages: condition straight from their NBI match, and their photo
    fpath = os.path.join(NBI, "featured.json")
    feat = json.load(open(fpath, encoding="utf-8"))
    for p in feat:
        del p[9:]
        g = grade(rows[p[7]]) if p[7] in rows else ("", -1)
        p += [g[0], g[1], img_at.get((round(p[0], 4), round(p[1], 4)), "")]
    json.dump(feat, open(fpath, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    # the U.S. bridges on Wikidata (in the world search): matched by place and name, the same way as build_records.py
    links = {"wd": {}, "bp": {}, "ni": {}}
    by_haer = {}
    for b in wd:
        names = words(b["label"]) | words(" ".join(b.get("crosses", []))) | words(" ".join(b.get("carries", [])))
        k = match(b["lat"], b["lon"], names)
        if k:
            g = grade(rows[k]); links["wd"][b["q"]] = [k, g[0], g[1]]
            if b.get("img") and k not in links["ni"]: links["ni"][k] = [b["q"], b["img"]]
        if b.get("haer"): by_haer[b["haer"].lower()] = (b["q"], k)

    # HABS/HAER surveys: through Wikidata's HAER id first, then by place and name
    bp = []
    for h in json.load(open(os.path.join(ROOT, "data", "haer.json"), encoding="utf-8")):
        if not (h.get("drawings") or h.get("photos")): continue
        q, k = by_haer.get(h["id"].lower(), ("", None))
        title = h["title"].split(",")[0]
        if not k and h["lat"]:
            k = match(h["lat"], h["lon"], words(title) | words(re.sub(r"^.*?(spanning|over|across)\s+", "", h["title"], flags=re.I).split(",")[0]), far=400, close=50)
        st = BY_NAME.get(h["state"].lower(), k.split("-")[0] if k else "")
        d, ph = h.get("drawings") or {}, h.get("photos") or {}
        folder = re.sub(r"/\d+_150px\.jpg$", "/", d.get("img", "")) if d else ""
        bp.append([h["id"], h["title"], h.get("number") or h["shelf"], d.get("n", 0), folder, ph.get("n", 0),
                   ph.get("img", "") if ph.get("img", "").startswith("http") else "", h["lat"] and round(h["lat"], 4), h["lon"] and round(h["lon"], 4),
                   st, k or "", q, re.sub(r" county$", "", h["county"]).title()])
    bp.sort(key=lambda r: (-r[3], r[1]))
    for i, r in enumerate(bp):
        for key in (r[10], r[11]):
            if key: links["bp"].setdefault(key, []).append(i)
    json.dump({"rows": bp}, open(os.path.join(NBI, "blueprints.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(links, open(os.path.join(NBI, "links.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    # the country list on its own (ISO, name, bridges), so a page can find a country's file without loading points.json
    W = os.path.join(ROOT, "data", "site", "world")
    json.dump(json.load(open(os.path.join(W, "points.json"), encoding="utf-8"))["countries"], open(os.path.join(W, "countries.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(links["wd"]), "of", len(wd), "Wikidata bridges rated;", len(bp), "surveys,", sum(1 for r in bp if r[3]), "with drawings (",
          sum(r[3] for r in bp), "sheets ),", sum(1 for r in bp if r[10]), "tied to an NBI record,", sum(1 for r in bp if r[11]), "to Wikidata", file=sys.stderr)


if __name__ == "__main__":
    main()
