"""The inspection condition of every featured bridge -> data/site/nbi/condition.json (small, for the featured pages' condition card).

  python tools/conditions.py        (no network: reads data/site/nbi/featured.json and data/site/nbi/<ST>.json)

NBI record pages read the condition straight from nbi/<ST>.json; featured pages would have to load a whole state file
(up to 9 MB) for one row, so their bridges' condition is copied here:
  {"asof": newest inspection month in the inventory, "c": {"ST-structure": [overall G/F/P, deck, superstructure,
   substructure, culvert, last inspection "YYYY-MM", year built, year reconstructed, average daily traffic, owner code]}}
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBI = os.path.join(ROOT, "data", "site", "nbi")


def main():
    feat = json.load(open(os.path.join(NBI, "featured.json"), encoding="utf-8"))
    want = {}
    for p in feat:
        if p[7]: want.setdefault(p[7].split("-")[0], set()).add(p[7])
    out, asof = {}, ""
    for st in sorted(set(want) | {f[:-5] for f in os.listdir(NBI) if len(f) == 7 and f[:2].isupper()}):
        d = json.load(open(os.path.join(NBI, st + ".json"), encoding="utf-8"))
        for r in d["rows"]:
            if r[19] and asof < r[19] <= "2025-12": asof = r[19]   # 2025 submission; a few rows carry mistyped future dates
            k = st + "-" + r[0]
            if k in want.get(st, ()):
                out[k] = [r[11], r[21], r[22], r[23], r[24], r[19], r[3], r[4], r[16], r[17]]
    json.dump({"asof": asof, "c": out}, open(os.path.join(NBI, "condition.json"), "w", encoding="utf-8"), separators=(",", ":"))
    print(len(out), "of", sum(len(v) for v in want.values()), "featured bridges with an NBI record; newest inspection", asof)


if __name__ == "__main__":
    main()
