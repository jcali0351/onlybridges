"""Your district's bridges: a page for every U.S. congressional district (119th Congress) and a hub, from the National Bridge
Inventory and the Census Bureau's district boundaries (data/census/cb_2024_us_cd119_500k.zip, cartographic boundaries 1:500k).

  python tools/build_districts.py      (needs shapely and pyshp)

Writes data/cms/seo/d*.json (pages in the same format as tools/build_bridge_pages.py, wrapped and uploaded by
tools/seo_pack.py), data/cms/seo/sitemap-districts.txt, and adds the hub, districts.html. Each page: how many bridges, how
many poor, the average age, daily crossings, a rough cost to replace the poor ones (the repair bill's model), and the
busiest poor, oldest and longest bridges, each linked to its page.
"""
import glob, io, json, math, os, sys, zipfile
import shapefile
from shapely.geometry import shape, Point
from shapely.strtree import STRtree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBI = os.path.join(ROOT, "data", "site", "nbi")
SEO = os.path.join(ROOT, "data", "cms", "seo")
sys.path.insert(0, os.path.join(ROOT, "tools"))
from build_bridge_pages import STATES, name, slug, e, fmt, meters  # noqa: E402

BASE = "https://onlybridges.tenshisystems.com/"
WALL = "https://onlybridges-wall.jcali0351.workers.dev"
COST_M2 = 3770
NOW = 2026
FIPS = {"01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT", "10": "DE", "11": "DC", "12": "FL", "13": "GA",
        "15": "HI", "16": "ID", "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD", "25": "MA",
        "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY",
        "37": "NC", "38": "ND", "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD", "47": "TN", "48": "TX",
        "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV", "55": "WI", "56": "WY", "72": "PR", "78": "VI"}


def deck_m2(r):
    lanes = r[18] if isinstance(r[18], int) and r[18] > 0 else 0
    return (r[7] or 0) * (lanes * 3.66 + 2.4 if lanes else 8.0)


def money(v):
    return "$%.1f billion" % (v / 1e9) if v >= 1e9 else "$%.0f million" % (v / 1e6)


def dname(st, cd):
    if cd in ("00", "98"):
        return STATES[st] + (" (at large)" if cd == "00" else " (delegate)")
    return STATES[st] + "'s " + ordinal(int(cd)) + " District"


def ordinal(n):
    return "%d%s" % (n, "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th"))


def main():
    z = zipfile.ZipFile(os.path.join(ROOT, "data", "census", "cb_2024_us_cd119_500k.zip"))
    base = [n[:-4] for n in z.namelist() if n.endswith(".shp")][0]
    sf = shapefile.Reader(shp=io.BytesIO(z.read(base + ".shp")), shx=io.BytesIO(z.read(base + ".shx")), dbf=io.BytesIO(z.read(base + ".dbf")))
    fields = [f[0] for f in sf.fields[1:]]
    polys, keys = [], []
    for sr in sf.iterShapeRecords():
        rec = dict(zip(fields, sr.record))
        st = FIPS.get(rec["STATEFP"])
        cd = rec.get("CD119FP") or rec.get("CDFP")
        if not st or cd == "ZZ":
            continue
        polys.append(shape(sr.shape.__geo_interface__)); keys.append((st, cd))
    tree = STRtree(polys)
    pages = json.load(open(os.path.join(SEO, "pages.json"), encoding="utf-8"))
    feat = {f[7]: f[3] for f in json.load(open(os.path.join(NBI, "featured.json"), encoding="utf-8"))}
    link = lambda k: feat.get(k) or pages.get(k) or "bridge.html?id=" + k.replace(" ", "%20")
    D = {}
    for f in sorted(glob.glob(os.path.join(NBI, "*.json"))):
        st = os.path.basename(f)[:-5]
        if st not in STATES:
            continue
        for r in json.load(open(f, encoding="utf-8"))["rows"]:
            if not r[1]:
                continue
            p = Point(r[2], r[1])
            hit = None
            for i in tree.query(p):
                if keys[i][0] == st and polys[i].covers(p):
                    hit = keys[i]; break
            if not hit:
                continue
            D.setdefault(hit, []).append((st, r))
    print(len(D), "districts with bridges")

    out, hub = [], {}
    for (st, cd), rows in sorted(D.items()):
        rs = [r for _, r in rows]
        n = len(rs); poor = [r for r in rs if r[11] == "P"]; good = sum(1 for r in rs if r[11] == "G")
        ages = [NOW - r[3] for r in rs if r[3]]; avg = sum(ages) / len(ages) if ages else 0
        traffic = sum(r[16] or 0 for r in rs); cost = sum(deck_m2(r) for r in poor) * COST_M2
        nm = dname(st, cd); file = "bridges-in-district-%s-%s.html" % (st.lower(), "at-large" if cd == "00" else str(int(cd)))
        hub.setdefault(st, []).append((cd, nm, file, n, len(poor)))
        def lst(title, items, sub):
            return ("<h2>" + e(title) + '</h2><ol class="ob-more-list">' + "".join('<li><a href="' + e(link(st + "-" + r[0])) + '">' + e(name(r)) + "</a><small>" + e(sub(r)) + "</small></li>" for r in items) + "</ol>") if items else ""
        cond = lambda r: {"G": "good", "F": "fair", "P": "poor"}.get(r[11], "not rated")
        body = ('<div class="ob-county"><p class="ob-back"><a href="districts.html">← Every district</a> · <a href="bridges-in-' + slug(STATES[st]) + '.html">Bridges in ' + e(STATES[st]) + "</a></p>" +
                '<p class="ob-kicker">U.S. House of Representatives · 119th Congress</p><h1>Bridges in ' + e(nm) + "</h1>" +
                '<p class="ob-lead">' + e(nm) + " has " + fmt(n) + " highway bridges carrying about " + fmt(traffic) + " vehicle crossings a day. " + fmt(good) + " are in good condition and " +
                fmt(len(poor)) + " (" + ("%.1f" % (100 * len(poor) / n)) + "%) are rated poor. The average bridge is " + fmt(avg) + " years old.</p>" +
                '<ul class="ob-stat-row"><li><b>' + fmt(n) + "</b>bridges</li><li><b>" + fmt(len(poor)) + "</b>rated poor</li><li><b>" + fmt(avg) + " yrs</b>average age</li><li><b>" + money(cost) + "</b>to replace the poor ones (estimate)</li></ul>" +
                lst("Poor bridges carrying the most traffic", sorted(poor, key=lambda r: -(r[16] or 0))[:12], lambda r: (fmt(r[16]) + " vehicles a day" if r[16] else "") + (" · built " + str(r[3]) if r[3] else "")) +
                lst("The busiest bridges", sorted(rs, key=lambda r: -(r[16] or 0))[:10], lambda r: fmt(r[16]) + " vehicles a day · " + cond(r)) +
                lst("The oldest bridges", sorted([r for r in rs if r[3]], key=lambda r: r[3])[:8], lambda r: "built " + str(r[3]) + " · " + cond(r)) +
                lst("The longest bridges", sorted(rs, key=lambda r: -(r[7] or 0))[:8], lambda r: meters(r[7]) + " · " + cond(r)) +
                '<p class="ob-small">Who represents this district? <a href="https://www.house.gov/representatives/find-your-representative" rel="noopener">Find your representative</a> at house.gov. '
                "Bridges are placed in districts by their coordinates in the National Bridge Inventory (2025) and the Census Bureau's 119th Congress boundaries. Poor means a bridge needs major repair, not that it is unsafe: unsafe bridges are closed. "
                "Replacement costs are a rough estimate (deck area × about $350 per square foot).</p></div>")
        ys = [(r[1], r[2]) for r in rs if r[1]]
        lat = sum(y[0] for y in ys) / len(ys); lon = sum(y[1] for y in ys) / len(ys)
        out.append({"f": file, "t": "Bridges in " + nm + ": " + fmt(n) + " bridges, " + fmt(len(poor)) + " rated poor | Only Bridges",
                    "d": ("How are the bridges in " + nm + "? " + fmt(n) + " bridges, " + fmt(len(poor)) + " rated poor, average age " + fmt(avg) + " years, about " + money(cost) + " to replace the poor ones.")[:300],
                    "h": body, "i": WALL + "/card/sat.jpg?lat=%.5f&lon=%.5f&m=6000" % (lat, lon), "a": "Satellite view of " + nm,
                    "ld": [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                        {"@type": "ListItem", "position": 1, "name": "Only Bridges", "item": BASE},
                        {"@type": "ListItem", "position": 2, "name": "Districts", "item": BASE + "districts.html"},
                        {"@type": "ListItem", "position": 3, "name": nm, "item": BASE + file}]}]})
    # the hub
    total = sum(len(v) for v in hub.values())
    hbody = ('<div class="ob-county"><p class="ob-kicker">U.S. House of Representatives · 119th Congress</p><h1>Bridges in every congressional district</h1>' +
             '<p class="ob-lead">How are the bridges where you vote? Every one of the ' + fmt(total) + " congressional districts with its bridges, how many are rated poor, and what it would roughly cost to replace them. "
             'Don\'t know your district? <a href="https://www.house.gov/representatives/find-your-representative" rel="noopener">Look it up by ZIP code at house.gov</a>.</p>' +
             "".join("<h2>" + e(STATES[st]) + '</h2><ul class="ob-more-list">' + "".join('<li><a href="' + f + '">' + e(nm) + "</a><small>" + fmt(n) + " bridges · " + fmt(p) + " poor (" + ("%.1f" % (100 * p / n)) + "%)</small></li>"
                                                                                          for cd, nm, f, n, p in sorted(v)) + "</ul>" for st, v in sorted(hub.items(), key=lambda x: STATES[x[0]])) + "</div>")
    out.append({"f": "districts.html", "t": "Bridges in every congressional district | Only Bridges", "d": "How are the bridges in your congressional district? Every district's bridges, how many are rated poor and the cost to replace them.",
                "h": hbody, "i": WALL + "/card/site.jpg", "a": "Only Bridges", "ld": []})
    for f in glob.glob(os.path.join(SEO, "d[0-9]*.json")):
        os.remove(f)
    for i in range(0, len(out), 200):
        json.dump(out[i:i + 200], open(os.path.join(SEO, "d%03d.json" % (i // 200)), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(SEO, "sitemap-districts.txt"), "w", encoding="utf-8").write("\n".join(BASE + p["f"] for p in out) + "\n")
    rb = open(os.path.join(SEO, "robots.txt"), encoding="utf-8").read()
    if "sitemap-districts.txt" not in rb:
        open(os.path.join(SEO, "robots.txt"), "w", encoding="utf-8").write(rb.rstrip("\n") + "\nSitemap: " + BASE + "sitemap-districts.txt\n")
    print(len(out), "pages (districts and the hub)")


if __name__ == "__main__":
    main()
