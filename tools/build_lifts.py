"""The busiest drawbridges for "Is it up?" (is-it-up.html): data/site/live/lifts.json.

  python tools/build_lifts.py

Every movable bridge in the National Bridge Inventory (design 15 vertical lift, 16 bascule, 17 swing), busiest first, top 150:
[id, name, place, lat, lon, kind, year, daily traffic, page]."""
import glob, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from build_bridge_pages import STATES, name  # noqa: E402

KIND = {15: "Lift bridge", 16: "Bascule (drawbridge)", 17: "Swing bridge"}
pages = json.load(open(os.path.join(ROOT, "data", "cms", "seo", "pages.json"), encoding="utf-8"))
feat = {f[7]: f[3] for f in json.load(open(os.path.join(ROOT, "data", "site", "nbi", "featured.json"), encoding="utf-8"))}
rows = []
for f in glob.glob(os.path.join(ROOT, "data", "site", "nbi", "*.json")):
    st = os.path.basename(f)[:-5]
    if st not in STATES: continue
    d = json.load(open(f, encoding="utf-8"))
    for r in d["rows"]:
        if r[6] in KIND and r[1]:
            k = st + "-" + r[0]
            rows.append([k, name(r), (d["counties"].get(r[12], "") + ", " if d["counties"].get(r[12]) else "") + STATES[st], r[1], r[2], KIND[r[6]], r[3] or 0, r[16] or 0,
                         feat.get(k) or pages.get(k) or "bridge.html?id=" + k.replace(" ", "%20")])
rows.sort(key=lambda x: -x[7])
print(len(rows), "movable bridges; top:", [x[1] + " (" + x[2] + ")" for x in rows[:3]])
json.dump(rows[:150], open(os.path.join(ROOT, "data", "site", "live", "lifts.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
