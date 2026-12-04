"""What changed between the last two federal bridge inventories (2024 and 2025): which bridges got worse, which improved,
and which fell to poor, from the thirty-year history (data/site/nbi/hist) and today's ratings.

  python tools/build_changes.py

  data/site/live/changes.json    the numbers and the top of each list (the homepage card reads it)
  data/cms/changes.json          the inspection-changes.html page (static HTML, tools/cms-fan.js makes it a CMS page)
"""
import glob, html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBI = os.path.join(ROOT, "data", "site", "nbi")
SEO = os.path.join(ROOT, "data", "cms", "seo")
STATES = json.loads(open(os.path.join(ROOT, "tools", "states.json"), encoding="utf-8").read()) if os.path.exists(os.path.join(ROOT, "tools", "states.json")) else None
e = lambda s: html.escape(str(s if s is not None else ""), quote=True)
fmt = lambda n: "{:,}".format(int(round(n)))
RATING = {9: "excellent", 8: "very good", 7: "good", 6: "satisfactory", 5: "fair", 4: "poor", 3: "serious", 2: "critical", 1: "imminent failure", 0: "failed"}


def main():
    import sys
    sys.path.insert(0, os.path.join(ROOT, "tools"))
    from build_bridge_pages import STATES, name
    pages = json.load(open(os.path.join(SEO, "pages.json"), encoding="utf-8")) if os.path.exists(os.path.join(SEO, "pages.json")) else {}
    feat = {f[7]: f[3] for f in json.load(open(os.path.join(NBI, "featured.json"), encoding="utf-8"))}
    worse, better, newpoor, outpoor, total = [], [], [], [], 0
    for f in sorted(glob.glob(os.path.join(NBI, "*.json"))):
        st = os.path.basename(f)[:-5]
        if st not in STATES:
            continue
        d = json.load(open(f, encoding="utf-8"))
        hp = os.path.join(NBI, "hist", st + ".json")
        if not os.path.exists(hp):
            continue
        h = json.load(open(hp, encoding="utf-8"))["h"]
        for r in d["rows"]:
            s = h.get(r[0], "")
            if len(s) < 16 or not s[14].isdigit() or not s[15].isdigit():
                continue
            total += 1
            a, b = int(s[14]), int(s[15])
            if a == b:
                continue
            k = st + "-" + r[0]
            x = {"k": k, "n": name(r), "p": (d["counties"].get(r[12], "") + ", " if d["counties"].get(r[12]) else "") + STATES[st], "a": a, "b": b, "adt": r[16] or 0,
                 "y": r[3] or 0, "u": feat.get(k) or pages.get(k) or "bridge.html?id=" + k.replace(" ", "%20")}
            (worse if b < a else better).append(x)
            if a >= 5 and b <= 4:
                newpoor.append(x)
            if a <= 4 and b >= 5:
                outpoor.append(x)
    key = lambda x: (-(abs(x["a"] - x["b"])), -x["adt"])
    worse.sort(key=key); better.sort(key=key); newpoor.sort(key=lambda x: -x["adt"]); outpoor.sort(key=lambda x: -x["adt"])
    summary = {"from": 2024, "to": 2025, "compared": total, "worse": len(worse), "better": len(better), "newpoor": len(newpoor), "outpoor": len(outpoor),
               "top_newpoor": newpoor[:8], "top_worse": worse[:8], "top_better": better[:8]}
    os.makedirs(os.path.join(ROOT, "data", "site", "live"), exist_ok=True)
    json.dump(summary, open(os.path.join(ROOT, "data", "site", "live", "changes.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    def table(title, intro, rows, n=100):
        if not rows:
            return ""
        return ("<h2>" + e(title) + "</h2><p>" + e(intro) + '</p><div class="ob-tablewrap"><table class="ob-rank"><thead><tr><th>#</th><th>Bridge</th><th>Where</th><th>Built</th><th>Lowest rating</th><th>Traffic</th></tr></thead><tbody>' +
                "".join('<tr><td class="ob-rank-n">' + str(i + 1) + '</td><td><a href="' + e(x["u"]) + '">' + e(x["n"]) + "</a></td><td>" + e(x["p"]) + "</td><td>" + e(x["y"] or "") + "</td><td>" +
                        e(str(x["a"]) + " → " + str(x["b"]) + " (" + RATING[x["b"]] + ")") + "</td><td>" + (fmt(x["adt"]) + " a day" if x["adt"] else "") + "</td></tr>" for i, x in enumerate(rows[:n])) +
                "</tbody></table></div>")
    body = ('<div class="ob-list-page ob-changes-page"><p class="ob-kicker"><a href="rankings.html">Rankings</a></p><h1>Bridge inspection changes</h1>' +
            '<p class="ob-lead">Between the 2024 and 2025 federal bridge inventories, ' + fmt(len(worse)) + " U.S. bridges got a lower rating and " + fmt(len(better)) + " a higher one, out of " +
            fmt(total) + " with both years on file. " + fmt(len(newpoor)) + " fell to poor; " + fmt(len(outpoor)) + " climbed out of it, usually after repairs or a rebuild.</p>" +
            '<ul class="ob-stat-row"><li><b>' + fmt(len(worse)) + "</b>got worse</li><li><b>" + fmt(len(better)) + "</b>improved</li><li><b>" + fmt(len(newpoor)) + "</b>newly poor</li><li><b>" + fmt(len(outpoor)) + "</b>out of poor</li></ul>" +
            table("Newly rated poor, busiest first", "Bridges whose lowest rating fell from fair or better to poor (4 or less) in the latest inventory.", newpoor) +
            table("The biggest drops", "The largest falls in a bridge's lowest rating, then the busiest.", worse) +
            table("Back from poor", "Bridges that climbed out of poor condition, usually after repairs, rehabilitation or replacement.", outpoor) +
            table("The biggest improvements", "The largest rises in a bridge's lowest rating.", better, 50) +
            '<p class="ob-small">From the Federal Highway Administration\'s National Bridge Inventory, 2024 and 2025 submissions. The "lowest rating" is the lowest of the deck, superstructure, substructure and culvert ratings (9 excellent to 0 failed). States inspect most bridges every two years, so a change can reflect an inspection from either year. A summary of public data, not an engineering assessment.</p></div>')
    json.dump({"slug": "inspection-changes", "title": "Bridge inspection changes", "seo_title": "Bridge inspection changes: which U.S. bridges got worse in 2025 | Only Bridges",
               "seo_description": ("Between the 2024 and 2025 federal inventories, " + fmt(len(worse)) + " U.S. bridges got a lower rating and " + fmt(len(newpoor)) + " fell to poor. See which ones, and which improved.")[:300],
               "html": body}, open(os.path.join(ROOT, "data", "cms", "changes.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("compared", total, "worse", len(worse), "better", len(better), "newly poor", len(newpoor), "out of poor", len(outpoor))


if __name__ == "__main__":
    main()
