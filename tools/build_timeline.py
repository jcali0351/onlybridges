"""The U.S. bridge network being built, decade by decade: data/site/live/timeline.json for timeline.html (cms/explore.js).

  python tools/build_timeline.py

Every bridge in the National Bridge Inventory with a year built, counted in a grid of about 10 km cells: for each cell,
how many bridges were built in each decade from the 1800s to the 2020s. The page adds the decades up as you scrub, so a
cell's dot grows as its bridges arrive. Also the national totals per decade, and the oldest bridge still standing per
decade (with its page, when it has one).
"""
import glob, json, math, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBI = os.path.join(ROOT, "data", "site", "nbi")
sys.path.insert(0, os.path.join(ROOT, "tools"))
from build_bridge_pages import STATES, name  # noqa: E402

D0, D1 = 1800, 2020           # decades 1800s … 2020s (anything older counts as the 1800s)
ND = (D1 - D0) // 10 + 1
CELL = 0.1


def main():
    pages = json.load(open(os.path.join(ROOT, "data", "cms", "seo", "pages.json"), encoding="utf-8"))
    feat = {f[7]: f[3] for f in json.load(open(os.path.join(NBI, "featured.json"), encoding="utf-8"))}
    cells, totals, firsts = {}, [0] * ND, [None] * ND
    for f in sorted(glob.glob(os.path.join(NBI, "*.json"))):
        st = os.path.basename(f)[:-5]
        if st not in STATES:
            continue
        for r in json.load(open(f, encoding="utf-8"))["rows"]:
            y, lat, lon = r[3], r[1], r[2]
            if not y or y < 1600 or y > 2026 or not lat or not lon:
                continue
            d = max(0, min(ND - 1, (y - D0) // 10))
            k = (round(lat / CELL), round(lon / CELL))
            c = cells.get(k)
            if c is None:
                c = cells[k] = [0] * ND
            c[d] += 1
            totals[d] += 1
            if r[6] != 19 and (firsts[d] is None or y < firsts[d][0]):
                key = st + "-" + r[0]
                firsts[d] = (y, name(r), STATES[st], feat.get(key) or pages.get(key) or "bridge.html?id=" + key.replace(" ", "%20"))
    # compact: [lat, lon, first decade index, counts from that decade on…]
    out = []
    for (a, b), c in cells.items():
        i = next(i for i, v in enumerate(c) if v)
        j = max(i for i, v in enumerate(c) if v)
        out.append([round(a * CELL, 2), round(b * CELL, 2), i] + c[i:j + 1])
    out.sort(key=lambda x: x[2])
    data = {"d0": D0, "nd": ND, "cell": CELL, "totals": totals, "firsts": [list(x) if x else None for x in firsts], "cells": out}
    p = os.path.join(ROOT, "data", "site", "live", "timeline.json")
    json.dump(data, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(out), "cells,", sum(totals), "bridges,", "%.0f KB" % (os.path.getsize(p) / 1024))


if __name__ == "__main__":
    main()
