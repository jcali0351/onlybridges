"""The rankings and the place pages: data/cms/lists.json, read by tools/cms-fan.js (one CMS page each).

  python tools/build_lists.py

From the National Bridge Inventory (data/site/nbi/<ST>.json) and the world catalogue (data/site/world/<ISO>.json):
  rankings.html                    the hub
  longest-bridges-usa.html, oldest-bridges-usa.html, busiest-bridges-usa.html, poor-bridges-by-state.html,
  longest-bridges-world.html, oldest-bridges-world.html
  bridges-in-<state>.html          one per state: condition, counties (each linked to the directory), the longest,
                                   oldest and busiest, and the busiest bridges in poor condition
  bridges-in-<country>.html        one per country with 25 or more catalogued bridges
Static HTML, so search engines read every name and number; the CMS adds every page to sitemap.xml.
"""
import glob, html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBI = os.path.join(ROOT, "data", "site", "nbi")
WORLD = os.path.join(ROOT, "data", "site", "world")
OUT = os.path.join(ROOT, "data", "cms", "lists.json")
STATES = {"AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California", "CO": "Colorado", "CT": "Connecticut",
          "DE": "Delaware", "DC": "District of Columbia", "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois",
          "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland",
          "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri", "MT": "Montana",
          "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
          "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania",
          "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah",
          "VT": "Vermont", "VA": "Virginia", "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
          "PR": "Puerto Rico", "VI": "U.S. Virgin Islands"}
WTYPES = ["Beam or girder", "Truss", "Arch", "Suspension", "Cable-stayed", "Movable", "Covered", "Culvert", "Other"]
COND = {"G": "Good", "F": "Fair", "P": "Poor"}
I = dict(id=0, lat=1, lon=2, year=3, rebuilt=4, mat=5, type=6, len=7, span=8, spans=9, hist=10, cond=11, county=12, carries=13, crosses=14, adt=16)
e = lambda s: html.escape(str(s if s is not None else ""), quote=True)
fmt = lambda n: "{:,}".format(int(round(n)))


def slug(s):
    s = re.sub(r"[^a-z0-9]+", "-", s.lower().replace("'", "").replace("&", "and")).strip("-")
    return s


def tg(t):
    return {9: "Truss", 10: "Truss", 11: "Arch", 12: "Arch", 13: "Suspension", 14: "Cable-stayed", 15: "Movable", 16: "Movable", 17: "Movable", 19: "Culvert"}.get(t, "Beam or girder")


def name(r):
    return (r[I["carries"]] or "Bridge") + (" over " + r[I["crosses"]] if r[I["crosses"]] else "")


# the bridges' and counties' own pages (tools/build_bridge_pages.py): link them when they exist, so search engines find them
SEO = os.path.join(ROOT, "data", "cms", "seo")
PAGES = json.load(open(os.path.join(SEO, "pages.json"), encoding="utf-8")) if os.path.exists(os.path.join(SEO, "pages.json")) else {}
CPAGES = json.load(open(os.path.join(SEO, "county-pages.json"), encoding="utf-8")) if os.path.exists(os.path.join(SEO, "county-pages.json")) else {}
_CN = {}


def county_page(st, cname):
    if st not in _CN:
        d = json.load(open(os.path.join(NBI, st + ".json"), encoding="utf-8"))
        _CN[st] = {v: CPAGES.get(st + "-" + k) for k, v in d["counties"].items()}
    return _CN[st].get(cname)


def rec(st, r):
    k = st + "-" + r[I["id"]]
    return PAGES.get(k) or "bridge.html?id=" + k.replace(" ", "%20")


def grade(c):
    return '<span class="ob-lgrade ob-lgrade-%s">%s</span>' % (c or "N", COND.get(c, "Not rated"))


def table(head, rows):
    return ('<div class="ob-tablewrap"><table class="ob-table ob-rank"><thead><tr>' + "".join('<th scope="col">%s</th>' % h for h in head) + "</tr></thead><tbody>" +
            "".join("<tr>" + "".join(("<td>%s</td>" if i else '<td class="ob-rank-n">%s</td>') % c for i, c in enumerate(r)) + "</tr>" for r in rows) + "</tbody></table></div>")


def nbi_rows(lst, extra):
    """[(st, row, counties)] → table rows with rank, bridge, place, built, type, condition and one extra column"""
    out = []
    for n, (st, r, cs) in enumerate(lst, 1):
        out.append([n, '<a href="%s">%s</a>' % (rec(st, r), e(name(r))), e((cs.get(r[I["county"]], "") + ", " if cs.get(r[I["county"]]) else "") + STATES[st]),
                    r[I["year"]] or "", tg(r[I["type"]]), grade(r[I["cond"]]), extra(r)])
    return out


def page(slug_, title, seo, desc, body):
    return {"slug": slug_, "title": title, "seo_title": seo, "seo_description": desc[:300],
            "html": '<div class="ob-list-page"><p class="ob-kicker"><a href="rankings.html">Rankings</a></p>' + body + "</div>"}


def main():
    pages, allb, states = [], [], {}
    for p in sorted(glob.glob(os.path.join(NBI, "[A-Z][A-Z].json"))):
        st = os.path.basename(p)[:2]
        if st not in STATES: continue
        d = json.load(open(p, encoding="utf-8"))
        states[st] = d
        allb += [(st, r, d["counties"]) for r in d["rows"]]
    total = len(allb)
    m = lambda r: "%s m (%s ft)" % (fmt(r[I["len"]]), fmt(r[I["len"]] * 3.28084))

    # ---- United States
    lng = sorted(allb, key=lambda x: -(x[1][I["len"]] or 0))[:100]
    pages.append(page("longest-bridges-usa", "The 100 longest bridges in the United States", "The 100 longest bridges in the U.S. | Only Bridges",
        "The longest highway bridges in America by total length, from the National Bridge Inventory, with their condition, age and type.",
        "<h1>The 100 longest bridges in the United States</h1><p class=\"ob-lead\">Measured end to end, from the %s highway bridges in the 2025 National Bridge Inventory. "
        "Causeways over Louisiana's swamps fill the top of the list; each name opens the bridge's full record, condition and the bridges around it.</p>" % fmt(total) +
        table(["#", "Bridge", "Where", "Built", "Type", "Condition", "Length"], nbi_rows(lng, m))))
    old = sorted([x for x in allb if (x[1][I["year"]] or 0) >= 1700], key=lambda x: x[1][I["year"]])[:100]
    pages.append(page("oldest-bridges-usa", "The 100 oldest bridges in the United States still carrying traffic", "The oldest bridges in the U.S. still in use | Only Bridges",
        "The oldest highway bridges in America still in service, by the year they were built, from the National Bridge Inventory.",
        "<h1>The 100 oldest bridges in the United States</h1><p class=\"ob-lead\">Stone arches and iron trusses older than the cars that cross them: the earliest year built "
        "in the National Bridge Inventory, for bridges that still carry public roads. Many were rebuilt since; the year shown is the year the state reports as built.</p>" +
        table(["#", "Bridge", "Where", "Built", "Type", "Condition", "Rebuilt"], nbi_rows(old, lambda r: r[I["rebuilt"]] or ""))))
    busy = sorted(allb, key=lambda x: -(x[1][I["adt"]] or 0))[:100]
    adt = lambda r: fmt(r[I["adt"]]) + " a day"
    pages.append(page("busiest-bridges-usa", "The 100 busiest bridges in the United States", "The busiest bridges in the U.S. by daily traffic | Only Bridges",
        "The American bridges that carry the most vehicles a day, from the National Bridge Inventory's average daily traffic counts.",
        "<h1>The 100 busiest bridges in the United States</h1><p class=\"ob-lead\">Average daily traffic, as each state reports it to the Federal Highway Administration. "
        "Interchange ramps and freeway viaducts in Los Angeles, Houston and Chicago carry more cars in a day than many towns see in a year.</p>" +
        table(["#", "Bridge", "Where", "Built", "Type", "Condition", "Traffic"], nbi_rows(busy, adt))))

    # poor condition, state by state
    srow = []
    for st, d in states.items():
        n = len(d["rows"]); poor = sum(1 for r in d["rows"] if r[I["cond"]] == "P"); good = sum(1 for r in d["rows"] if r[I["cond"]] == "G")
        if n: srow.append((poor / n, st, n, poor, good))
    srow.sort(reverse=True)
    poorbusy = sorted([x for x in allb if x[1][I["cond"]] == "P"], key=lambda x: -(x[1][I["adt"]] or 0))[:50]
    pages.append(page("poor-bridges-by-state", "Bridges in poor condition, state by state", "Bridges in poor condition by state | Only Bridges",
        "Which states have the most bridges rated poor: the share in poor, fair and good condition for every state, and the busiest bridges rated poor.",
        "<h1>Bridges in poor condition, state by state</h1><p class=\"ob-lead\">A bridge is rated poor when its deck, superstructure, substructure or culvert scores 4 or less "
        "out of 9. Poor doesn't mean unsafe: an unsafe bridge is closed. It means repairs or replacement are due. Of the %s bridges in the inventory, %s are rated poor.</p>"
        % (fmt(total), fmt(sum(x[3] for x in srow))) +
        table(["#", "State", "Bridges", "Poor", "Share poor", "Good"], [[i + 1, '<a href="bridges-in-%s.html">%s</a>' % (slug(STATES[st]), e(STATES[st])), fmt(n), fmt(p),
              "%.1f%%" % (s * 100), fmt(g)] for i, (s, st, n, p, g) in enumerate(srow)]) +
        "<h2>The busiest bridges rated poor</h2><p>The 50 bridges in poor condition that carry the most traffic.</p>" +
        table(["#", "Bridge", "Where", "Built", "Type", "Condition", "Traffic"], nbi_rows(poorbusy, adt))))

    # ---- the world (Wikidata)
    wpages = json.load(open(os.path.join(WORLD, "pages.json"), encoding="utf-8"))
    countries = json.load(open(os.path.join(WORLD, "countries.json"), encoding="utf-8"))
    wall_ = []
    for iso, cname, n in countries:
        p = os.path.join(WORLD, iso + ".json")
        if os.path.exists(p): wall_ += [(iso, cname, r) for r in json.load(open(p, encoding="utf-8"))["rows"]]
    wlink = lambda iso, r: '<a href="%s">%s</a>%s' % (e(wpages.get(r[0]) or "world-bridge.html?q=%s&c=%s" % (r[0], iso)), e(r[1]), " ★" if r[0] in wpages else "")
    wrow = lambda lst, extra: [[n, wlink(iso, r), e(cn), r[4] or "", WTYPES[r[5]] if r[5] < len(WTYPES) else "", extra(r)] for n, (iso, cn, r) in enumerate(lst, 1)]
    wl = sorted([x for x in wall_ if x[2][6]], key=lambda x: -x[2][6])[:100]
    pages.append(page("longest-bridges-world", "The 100 longest bridges in the world", "The longest bridges in the world | Only Bridges",
        "The world's longest bridges by total length: viaducts, causeways and sea crossings from China to the Gulf of Mexico.",
        "<h1>The 100 longest bridges in the world</h1><p class=\"ob-lead\">From the %s bridges in our world catalogue (Wikidata), by total length. High-speed railway viaducts "
        "in China run for well over a hundred kilometres; ★ marks a bridge with its own illustrated page.</p>" % fmt(len(wall_)) +
        table(["#", "Bridge", "Country", "Opened", "Type", "Length"], wrow(wl, lambda r: "%s km" % ("%.1f" % (r[6] / 1000)) if r[6] >= 1000 else "%s m" % fmt(r[6])))))
    wo = sorted([x for x in wall_ if x[2][4] and x[2][4] > -3000], key=lambda x: x[2][4])[:100]
    yr = lambda y: "%d BC" % -y if y < 0 else str(y)
    pages.append(page("oldest-bridges-world", "The 100 oldest bridges in the world", "The oldest bridges in the world | Only Bridges",
        "The world's oldest bridges still standing, from Bronze Age slabs and Roman arches to medieval stone spans.",
        "<h1>The 100 oldest bridges in the world</h1><p class=\"ob-lead\">By the year they were built, as recorded in Wikidata: Greek and Roman arches, clapper bridges, "
        "and the stone spans of medieval Europe and China, many still walked on every day.</p>" +
        table(["#", "Bridge", "Country", "Built", "Type", "Age"], [[n, wlink(iso, r), e(cn), yr(r[4]), WTYPES[r[5]] if r[5] < len(WTYPES) else "", "%s years" % fmt(2026 - r[4])] for n, (iso, cn, r) in enumerate(wo, 1)])))

    # ---- one page per state
    for st, d in sorted(states.items(), key=lambda x: STATES[x[0]]):
        sn, rows, cs = STATES[st], d["rows"], d["counties"]
        n = len(rows); cnt = {c: sum(1 for r in rows if r[I["cond"]] == c) for c in "GFP"}
        lst = [(st, r, cs) for r in rows]
        yrs = [r[I["year"]] for r in rows if r[I["year"]]]
        bycounty = {}
        for r in rows:
            k = cs.get(r[I["county"]], ""); b = bycounty.setdefault(k, [0, 0, 0]); b[0] += 1; b[1] += r[I["cond"]] == "P"; b[2] += r[I["cond"]] == "G"
        types = {}
        for r in rows: types[tg(r[I["type"]])] = types.get(tg(r[I["type"]]), 0) + 1
        top = lambda key, k=10: sorted(lst, key=key)[:k]
        pct = lambda x: "%.0f%%" % (100 * x / n) if n else "0%"
        body = ("<h1>Bridges in %s</h1><p class=\"ob-lead\">%s has %s highway bridges in the 2025 National Bridge Inventory: %s in good condition (%s), %s fair (%s) and %s poor (%s). "
                "Half were built before %s. Below: every county, the longest, oldest and busiest bridges, and the busiest ones in poor condition.</p>"
                % (e(sn), e(sn), fmt(n), fmt(cnt["G"]), pct(cnt["G"]), fmt(cnt["F"]), pct(cnt["F"]), fmt(cnt["P"]), pct(cnt["P"]), sorted(yrs)[len(yrs) // 2] if yrs else "—") +
                '<p><a class="ob-btn" href="directory.html?st=%s">Every bridge in %s</a> <a class="ob-btn ob-btn-alt" href="map.html">The map</a> <a class="ob-btn ob-btn-alt" href="near.html">Bridges near me</a></p>' % (st, e(sn)) +
                '<ul class="ob-stat-row">' + "".join("<li><b>%s</b><span>%s</span></li>" % (fmt(v), e(k)) for k, v in sorted(types.items(), key=lambda x: -x[1])[:6]) + "</ul>" +
                "<h2>The longest bridges in %s</h2>" % e(sn) + table(["#", "Bridge", "Where", "Built", "Type", "Condition", "Length"], nbi_rows(top(lambda x: -(x[1][I["len"]] or 0)), m)) +
                "<h2>The oldest bridges in %s</h2>" % e(sn) + table(["#", "Bridge", "Where", "Built", "Type", "Condition", "Rebuilt"], nbi_rows(top(lambda x: x[1][I["year"]] if (x[1][I["year"]] or 0) >= 1700 else 9999), lambda r: r[I["rebuilt"]] or "")) +
                "<h2>The busiest bridges in %s</h2>" % e(sn) + table(["#", "Bridge", "Where", "Built", "Type", "Condition", "Traffic"], nbi_rows(top(lambda x: -(x[1][I["adt"]] or 0)), adt)) +
                "<h2>Bridges in poor condition that carry the most traffic</h2>" + table(["#", "Bridge", "Where", "Built", "Type", "Condition", "Traffic"],
                    nbi_rows(sorted([x for x in lst if x[1][I["cond"]] == "P"], key=lambda x: -(x[1][I["adt"]] or 0))[:10], adt)) +
                "<h2>Every county</h2><p>How many bridges each county has and how many are rated poor. Each opens that county's own page: its busiest, oldest, longest and poor bridges.</p>" +
                table(["#", "County", "Bridges", "Poor", "Share poor", "Good"], [[i + 1, ('<a href="%s">%s</a>' % (county_page(st, k), e(k))) if county_page(st, k) else '<a href="directory.html?st=%s&amp;q=%s">%s</a>' % (st, e(re.sub(r"\s+(County|Parish|Borough|Census Area|Municipality)$", "", k).replace(" ", "+")), e(k or "Unknown")),
                    fmt(v[0]), fmt(v[1]), "%.1f%%" % (100 * v[1] / v[0]), fmt(v[2])] for i, (k, v) in enumerate(sorted(bycounty.items(), key=lambda x: -x[1][0]))]))
        pages.append(page("bridges-in-" + slug(sn), "Bridges in " + sn, "Bridges in %s: %s bridges, their condition and the longest | Only Bridges" % (sn, fmt(n)),
            "All %s highway bridges in %s: %s rated poor, the longest, oldest and busiest, and every county's bridges, from the National Bridge Inventory." % (fmt(n), sn, fmt(cnt["P"])), body))

    # ---- one page per country
    by = {}
    for iso, cn, r in wall_: by.setdefault(iso, (cn, []))[1].append(r)
    for iso, (cn, rows) in sorted(by.items(), key=lambda x: x[1][0]):
        if len(rows) < 25 or iso == "US": continue
        famous = sorted([r for r in rows if r[0] in wpages], key=lambda r: -(r[15] or 0))[:24]
        notable = sorted(rows, key=lambda r: -(r[15] or 0))[:60]
        types = {}
        for r in rows: t = WTYPES[r[5]] if r[5] < len(WTYPES) else "Other"; types[t] = types.get(t, 0) + 1
        lrow = lambda lst, extra: [[i + 1, wlink(iso, r), r[4] and yr(r[4]) or "", WTYPES[r[5]] if r[5] < len(WTYPES) else "", extra(r)] for i, r in enumerate(lst)]
        body = ("<h1>Bridges in %s</h1><p class=\"ob-lead\">%s bridges in %s are in our world catalogue, built from Wikidata%s. The best known have their own illustrated pages (★); "
                "every one opens a page with its map, photographs, weather and the bridges around it.</p>" % (e(cn), fmt(len(rows)), e(cn), ", the free knowledge base behind Wikipedia") +
                '<p><a class="ob-btn" href="world-directory.html?c=%s">Search every bridge in %s</a> <a class="ob-btn ob-btn-alt" href="world.html">The world map</a></p>' % (iso, e(cn)) +
                '<ul class="ob-stat-row">' + "".join(["<li><b>%s</b><span>%s</span></li>" % (fmt(v), e(k)) for k, v in sorted(types.items(), key=lambda x: -x[1]) if k != "Other"][:6]) + "</ul>" +
                ("<h2>Famous bridges in %s</h2><ul class=\"ob-chip-list\">%s</ul>" % (e(cn), "".join("<li>%s</li>" % wlink(iso, r) for r in famous)) if famous else "") +
                "<h2>The longest bridges in %s</h2>" % e(cn) + table(["#", "Bridge", "Built", "Type", "Length"], lrow(sorted([r for r in rows if r[6]], key=lambda r: -r[6])[:15], lambda r: "%s m" % fmt(r[6]))) +
                "<h2>The oldest bridges in %s</h2>" % e(cn) + table(["#", "Bridge", "Built", "Type", "Age"], lrow(sorted([r for r in rows if r[4] and r[4] > -3000], key=lambda r: r[4])[:15], lambda r: "%s years" % fmt(2026 - r[4]))) +
                "<h2>The best-known bridges in %s</h2><p>By how many Wikipedia languages write about them.</p>" % e(cn) + table(["#", "Bridge", "Built", "Type", "Wikipedias"], lrow(notable, lambda r: r[15] or "")))
        pages.append(page("bridges-in-" + slug(cn), "Bridges in " + cn, "Bridges in %s: %s bridges, the longest, oldest and most famous | Only Bridges" % (cn, fmt(len(rows))),
            "%s bridges in %s: the famous ones, the longest and the oldest, each with its map, photographs and the bridges around it." % (fmt(len(rows)), cn), body))

    # ---- the hub
    st_links = "".join('<li><a href="bridges-in-%s.html">%s</a></li>' % (slug(STATES[s]), e(STATES[s])) for s in sorted(states, key=lambda s: STATES[s]))
    c_links = "".join('<li><a href="bridges-in-%s.html">%s</a> <small>%s</small></li>' % (slug(cn), e(cn), fmt(len(rows))) for iso, (cn, rows) in sorted(by.items(), key=lambda x: x[1][0]) if len(rows) >= 25 and iso != "US")
    hub = page("rankings", "Bridge rankings", "Bridge rankings: the longest, oldest, busiest and worst | Only Bridges",
        "The longest, oldest and busiest bridges in America and the world, bridges in poor condition state by state, and a page for every state and country.",
        "<h1>Bridge rankings</h1><p class=\"ob-lead\">The record holders, counted from %s American bridges and %s more around the world.</p>" % (fmt(total), fmt(len(wall_))) +
        '<ul class="ob-rank-cards">' + "".join('<li><a href="%s.html"><b>%s</b><span>%s</span></a></li>' % (p["slug"], e(p["title"]), e(p["seo_description"])) for p in pages[:6]) +
        '<li><a href="graffiti.html"><b>The most-tagged and best-rated bridges</b><span>What visitors are writing on the bridges, and the ones they rate highest.</span></a></li></ul>' +
        "<h2>Bridges in every state</h2><ul class=\"ob-chip-list\">" + st_links + "</ul><h2>Bridges in every country</h2><ul class=\"ob-chip-list\">" + c_links + "</ul>")
    hub["html"] = hub["html"].replace('<p class="ob-kicker"><a href="rankings.html">Rankings</a></p>', "")
    pages.insert(0, hub)
    json.dump(pages, open(OUT, "w", encoding="utf-8"), ensure_ascii=False)
    print(len(pages), "pages,", round(os.path.getsize(OUT) / 1e6, 1), "MB")


if __name__ == "__main__":
    main()
