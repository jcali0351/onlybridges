"""Real, indexable pages for the bridges people search for, and a page for every county: data/cms/seo/*.json, which
tools/cms-seo.js wraps in the live site's own header and footer and uploads as plain HTML files.

  python tools/build_bridge_pages.py

The interactive record (bridge.html?id=…) is drawn by JavaScript, so search engines barely see it. These pages carry the
same facts as text: what the bridge is, a plain answer to "is it safe?" from its latest federal inspection, its condition
over thirty years, and links to the other bridges around it. The record's JavaScript then turns the page into the full
interactive record (map, photos, chart), keeping the county links.

  bridge-<st>-<name>.html            about 15,000 bridges: the busiest, longest, oldest, historic, notable designs, and the
                                     busiest in poor condition (culverts and tunnels left out; the famous bridges keep
                                     their own pages)
  bridges-in-<county>-<state>.html   every county: how many bridges, how many poor, the oldest, longest and busiest
  sitemap-bridges.txt, sitemap-counties.txt and robots.txt (which lists them beside the CMS's sitemap.xml)
"""
import glob, html, json, math, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBI = os.path.join(ROOT, "data", "site", "nbi")
OUT = os.path.join(ROOT, "data", "cms", "seo")
BASE = "https://onlybridges.tenshisystems.com/"
WALL = "https://onlybridges-wall.jcali0351.workers.dev"
STATES = {"AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California", "CO": "Colorado", "CT": "Connecticut",
          "DE": "Delaware", "DC": "District of Columbia", "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois",
          "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland",
          "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri", "MT": "Montana",
          "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
          "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania",
          "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah",
          "VT": "Vermont", "VA": "Virginia", "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
          "PR": "Puerto Rico", "VI": "U.S. Virgin Islands"}
TYPE = {1: "slab", 2: "beam", 3: "girder and floorbeam", 4: "tee beam", 5: "box beam", 6: "box beam", 7: "frame", 8: "orthotropic",
        9: "deck truss", 10: "through truss", 11: "deck arch", 12: "through arch", 13: "suspension", 14: "cable-stayed",
        15: "vertical-lift", 16: "bascule", 17: "swing", 18: "tunnel", 19: "culvert", 20: "mixed-type", 21: "segmental box girder", 22: "channel beam", 0: ""}
MAT = {1: "concrete", 2: "concrete", 3: "steel", 4: "steel", 5: "prestressed concrete", 6: "prestressed concrete", 7: "timber", 8: "masonry", 9: "iron", 0: ""}
RATING = {9: "excellent", 8: "very good", 7: "good", 6: "satisfactory", 5: "fair", 4: "poor", 3: "serious", 2: "critical", 1: "imminent failure", 0: "failed"}
PARTS = [(21, "deck"), (22, "superstructure"), (23, "substructure"), (24, "culvert")]
HIST = {1: "listed on the National Register of Historic Places", 2: "eligible for the National Register of Historic Places", 3: "possibly eligible for the National Register"}
OWNER = {"01": "the state highway agency", "02": "the county", "03": "the town", "04": "the city", "11": "a state park agency", "12": "a local park agency",
         "21": "another state agency", "25": "a local agency", "26": "a private owner", "27": "a railroad", "31": "a state toll authority", "32": "a local toll authority",
         "60": "a federal agency", "61": "a tribal government", "62": "the Bureau of Indian Affairs", "64": "the U.S. Forest Service", "66": "the National Park Service",
         "67": "the Tennessee Valley Authority", "68": "the Bureau of Land Management", "69": "the Bureau of Reclamation", "70": "the Army Corps of Engineers", "71": "the Army Corps of Engineers"}
YEARS = [1996, 1998, 2000, 2002, 2004, 2006, 2008, 2010, 2012, 2014, 2016, 2018, 2020, 2022, 2024, 2025]
NOW = 2026
ROUTES = set("us sr cr ih fm sh rm ia nc sc ny nj pa ca va wv ky tn ga fl al ms la tx ok ks ne mo il oh mi wi mn ma md me nh vt ri ct de co nm az ut wa nv ak hi mt wy nd sd i ush csah cth sth".split())
e =lambda s: html.escape(str(s if s is not None else ""), quote=True)
fmt = lambda n: "{:,}".format(int(round(n)))


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower().replace("'", "").replace("&", " and ")).strip("-")


def tidy(s):
    """NBI names: '10Th Street' → '10th Street', 'Sr1' stays."""
    s = re.sub(r"\s+", " ", str(s or "")).strip()
    s = re.sub(r"(\d)(St|Nd|Rd|Th)\b", lambda m: m.group(1) + m.group(2).lower(), s)
    # route numbers: 'Us74E' → 'US74E', 'Sr 1' → 'SR 1'
    s = re.sub(r"\b([A-Za-z]{1,4})(\d+[A-Za-z]?)\b", lambda m: (m.group(1) + m.group(2)).upper() if m.group(1).lower() in ROUTES else m.group(0), s)
    return re.sub(r"\b([A-Za-z]{1,4})(?= \d)", lambda m: m.group(1).upper() if m.group(1).lower() in ROUTES else m.group(1), s)


def name(r):
    return tidy(r[13] or "Bridge") + (" over " + tidy(r[14]) if r[14] else "")


def lowest(r):
    vals = [(int(r[i]), p) for i, p in PARTS if re.fullmatch(r"\d", str(r[i]))]
    return min(vals) if vals else None


def meters(m):
    return fmt(m) + " m (" + fmt(m * 3.28084) + " ft)" if m else ""


def history(h, built):
    """A sentence about thirty years of inspections, from the hist string (one digit per inspection year, '.' none)."""
    pts = [(YEARS[i], int(c)) for i, c in enumerate(h or "") if i < len(YEARS) and c.isdigit()]
    if len(pts) < 2:
        return ""
    first, last, lo = pts[0], pts[-1], min(pts, key=lambda p: p[1])
    s = "Its lowest rating was " + str(first[1]) + " (" + RATING[first[1]] + ") in " + str(first[0]) + " and " + str(last[1]) + " (" + RATING[last[1]] + ") in " + str(last[0]) + ". "
    if last[1] > first[1]:
        s += "It has improved, which usually means repairs, rehabilitation or a rebuild."
    elif last[1] < first[1]:
        s += "It has worn down over the years" + (", reaching a low of " + str(lo[1]) + " in " + str(lo[0]) if lo[1] < last[1] else "") + "."
    else:
        s += "It has held steady" + (", dipping to " + str(lo[1]) + " in " + str(lo[0]) if lo[1] < last[1] else "") + "."
    return s


def safe(r, nm):
    """('good'|'fair'|'poor'|'', short answer, explanation): plain words from the latest inspection. Not an engineering judgement."""
    lo, c, insp = lowest(r), r[11], r[19] or ""
    when = (" (" + insp[:4] + ")" if insp else "")
    if not lo:
        return "", "No condition ratings on file.", "The National Bridge Inventory has no deck, superstructure or substructure ratings for this structure."
    v, part = lo
    if c == "G":
        return "good", "Yes, by its latest inspection.", ("Its latest federal inspection" + when + " rated every main part " + str(v) + " (" + RATING[v] + ") or better. " +
                "Good condition means only minor wear; the bridge is inspected again at least every two years.")
    if c == "F":
        return "fair", "Yes. It is rated fair: sound, with some wear.", ("At its latest federal inspection" + when + " the " + part + " scored " + str(v) + " of 9 (" + RATING[v] + "). " +
                "Fair means the main parts are sound but show some deterioration, such as cracking or minor section loss. Fair bridges are common: about half of all U.S. bridges are fair.")
    return "poor", "It is open, but rated poor: it needs major repair or replacement.", ("At its latest federal inspection" + when + " the " + part + " scored " + str(v) + " of 9 (" + RATING[v] + "). " +
            "Poor does not mean unsafe to cross: a bridge that isn't safe is closed or given a lower weight limit, and poor bridges are inspected more often, often every year. " +
            "It does mean the bridge is near the end of its life without major work.")


def main():
    rows, counties, hist, featured = {}, {}, {}, {}
    for f in sorted(glob.glob(os.path.join(NBI, "*.json"))):
        st = os.path.basename(f)[:-5]
        if st not in STATES:
            continue
        d = json.load(open(f, encoding="utf-8"))
        counties[st] = d["counties"]
        for r in d["rows"]:
            if r[6] in (18, 19):          # tunnels and culverts
                continue
            rows[st + "-" + r[0]] = (st, r)
        hp = os.path.join(NBI, "hist", st + ".json")
        if os.path.exists(hp):
            hist[st] = json.load(open(hp, encoding="utf-8"))["h"]
    for f in json.load(open(os.path.join(NBI, "featured.json"), encoding="utf-8")):
        featured[f[7]] = f[3]
    allr = list(rows.items())
    pick = set()
    def top(key, n, cond=lambda k, r: True):
        for k, (st, r) in sorted((x for x in allr if cond(*x[1])), key=lambda x: key(x[1][1]), reverse=True)[:n]:
            pick.add(k)
    top(lambda r: r[16] or 0, 5000)                                                   # busiest
    top(lambda r: r[7] or 0, 3500)                                                    # longest
    top(lambda r: -(r[3] or 9999), 2500, lambda st, r: (r[3] or 0) > 1000)            # oldest
    top(lambda r: r[7] or 0, 4000, lambda st, r: r[10] == 1)                          # on the National Register
    top(lambda r: (r[16] or 0), 2500, lambda st, r: r[11] == "P")                     # poor and busy
    top(lambda r: r[7] or 0, 3000, lambda st, r: r[6] in (9, 10, 11, 12, 13, 14, 15, 16, 17))   # trusses, arches, suspension, movable
    pick -= set(featured)
    print(len(pick), "bridge pages")

    # file names: bridge-<st>-<name>[-<county>][-<structure>]
    files, used = {}, set()
    for k in sorted(pick):
        st, r = rows[k]
        cn = counties[st].get(r[12], "")
        base = "bridge-" + st.lower() + "-" + slug(name(r))[:70].strip("-")
        f = base
        if f in used:
            f = (base + "-" + slug(cn.replace(" County", "").replace(" Parish", "")))[:90].strip("-")
        if f in used:
            f = base + "-" + slug(r[0])
        used.add(f)
        files[k] = f + ".html"
    link = lambda k: featured.get(k) or files.get(k) or "bridge.html?id=" + k.replace(" ", "%20")

    # counties: every bridge (culverts too, for the counts), and the page names
    cty = {}
    for f in sorted(glob.glob(os.path.join(NBI, "*.json"))):
        st = os.path.basename(f)[:-5]
        if st not in STATES:
            continue
        for r in json.load(open(f, encoding="utf-8"))["rows"]:
            cty.setdefault((st, r[12]), []).append(r)
    cfile = {}
    for (st, c) in cty:
        cn = counties[st].get(c, "")
        if cn:
            cfile[(st, c)] = "bridges-in-" + slug(cn) + "-" + slug(STATES[st]) + ".html"

    pages = []
    for k in sorted(pick):
        st, r = rows[k]
        nm, cn = name(r), counties[st].get(r[12], "")
        place = (cn + ", " if cn else "") + STATES[st]
        kind, mat = TYPE.get(r[6], ""), MAT.get(r[5], "")
        age = NOW - r[3] if r[3] else 0
        g, short, why = safe(r, nm)
        lead = (nm + " is a " + (mat + " " if mat else "") + (kind + " " if kind else "") + "bridge in " + place +
                (", built in " + str(r[3]) + (" (" + str(age) + " years ago)" if age else "") if r[3] else "") +
                (" and rebuilt in " + str(r[4]) if r[4] else "") + ". " +
                ("It is " + meters(r[7]) + " long" + (" with a longest span of " + meters(r[8]) if r[8] else "") + ". " if r[7] else "") +
                ("About " + fmt(r[16]) + " vehicles cross it every day. " if r[16] else "") +
                ("It is " + HIST[r[10]] + "." if r[10] in HIST else ""))
        facts = [("Structure number", r[0]), ("County", cn), ("State", STATES[st]), ("Location", tidy(r[15])), ("Carries", tidy(r[13])), ("Crosses", tidy(r[14])),
                 ("Year built", r[3] or ""), ("Rebuilt", r[4] or ""), ("Design", kind.capitalize()), ("Material", mat.capitalize()), ("Spans", r[9] or ""),
                 ("Length", meters(r[7])), ("Longest span", meters(r[8])), ("Lanes", r[18] or ""), ("Daily traffic", fmt(r[16]) + " vehicles" if r[16] else ""),
                 ("Owner", (OWNER.get(r[17], "") or "").replace("the ", "", 1).capitalize()), ("Toll", "Toll bridge" if str(r[20]) == "1" else ""),
                 ("Last inspection", r[19] or ""), ("Coordinates", "%.5f, %.5f" % (r[1], r[2]) if r[1] else "")]
        cond = [(p.capitalize(), str(r[i]) + " · " + RATING[int(r[i])]) for i, p in PARTS if re.fullmatch(r"\d", str(r[i]))]
        hs = history(hist.get(st, {}).get(r[0], ""), r[3])
        near = [x for x in cty.get((st, r[12]), []) if (st + "-" + x[0]) in files and x[0] != r[0]]
        near.sort(key=lambda x: (abs(x[1] - r[1]) + abs(x[2] - r[2])) if x[1] else 99)
        more = "".join('<li><a href="' + e(link(st + "-" + x[0])) + '">' + e(name(x)) + "</a><small>" + e(", ".join(filter(None, [str(x[3] or ""), {"G": "good", "F": "fair", "P": "poor"}.get(x[11], "")]))) + "</small></li>" for x in near[:8])
        cf = cfile.get((st, r[12]))
        body = ('<p class="ob-back"><a href="bridges-in-' + slug(STATES[st]) + '.html">← Bridges in ' + e(STATES[st]) + "</a>" + (' · <a href="' + cf + '">' + e(cn) + "</a>" if cf else "") + "</p>" +
                '<p class="ob-kicker">' + e(place) + "</p><h1>" + e(nm) + '</h1><p class="ob-lead">' + e(lead.strip()) + "</p>" +
                ('<section class="ob-safe ob-safe-' + g + '" aria-labelledby="safe"><h2 id="safe">Is ' + e(nm) + " safe?</h2><p><b>" + e(short) + "</b> " + e(why) + "</p>" +
                 '<p class="ob-small">From the Federal Highway Administration\'s National Bridge Inventory (2025). A summary of public inspection data, not an engineering assessment.</p></section>') +
                '<h2 id="condition">Condition</h2>' + ('<dl class="ob-facts">' + "".join("<div><dt>" + e(a) + "</dt><dd>" + e(b) + "</dd></div>" for a, b in cond) + "</dl>" if cond else "") +
                ("<p>" + e(hs) + "</p>" if hs else "") +
                '<h2 id="facts">Facts</h2><dl class="ob-facts">' + "".join("<div><dt>" + e(a) + "</dt><dd>" + e(b) + "</dd></div>" for a, b in facts if b) + "</dl>" +
                ('<section class="ob-more"><h2>More bridges in ' + e(cn or STATES[st]) + '</h2><ul class="ob-more-list">' + more + "</ul>" +
                 ('<p><a href="' + cf + '">Every bridge in ' + e(cn) + " →</a></p>" if cf else "") + "</section>" if more or cf else "") +
                '<p><a class="ob-btn" href="bridge.html?id=' + e(k) + '">Open the interactive record: map, photos and the condition chart</a></p>')
        title = nm + ": " + ((str(r[3]) + " ") if r[3] else "") + (kind + " " if kind else "") + "bridge in " + place + " | Only Bridges"
        desc = ("Is " + nm + " in " + place + " safe? " + short + " " + (("Built " + str(r[3]) + ", ") if r[3] else "") + (meters(r[7]) + " long, " if r[7] else "") +
                (fmt(r[16]) + " vehicles a day. " if r[16] else "") + "Inspection ratings, history and photos.")[:300]
        url = BASE + files[k]
        ld = [{"@context": "https://schema.org", "@type": "Bridge", "name": nm, "description": lead.strip()[:500], "url": url,
               "address": {"@type": "PostalAddress", "addressRegion": STATES[st], "addressCountry": "US", **({"addressLocality": cn} if cn else {})},
               **({"geo": {"@type": "GeoCoordinates", "latitude": r[1], "longitude": r[2]}} if r[1] else {}),
               **({"yearBuilt": r[3]} if r[3] else {})},
              {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1, "name": "Only Bridges", "item": BASE},
                  {"@type": "ListItem", "position": 2, "name": STATES[st], "item": BASE + "bridges-in-" + slug(STATES[st]) + ".html"}] +
                  ([{"@type": "ListItem", "position": 3, "name": cn, "item": BASE + cf}] if cf else []) +
                  [{"@type": "ListItem", "position": 4 if cf else 3, "name": nm, "item": url}]},
              {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": "Is " + nm + " safe?",
                "acceptedAnswer": {"@type": "Answer", "text": short + " " + why}}]}]
        img = WALL + "/card/sat.jpg?lat=%.5f&lon=%.5f&m=%d" % (r[1], r[2], max(250, (r[7] or 200) * 1.6)) if r[1] else WALL + "/card/site.jpg"
        pages.append({"f": files[k], "t": title, "d": desc, "h": '<div class="ob-record" data-id="' + e(k) + '" data-static="1">' + body + "</div>", "i": img, "a": "Satellite view of " + nm, "ld": ld})

    # county pages
    cpages = []
    for (st, c), rs in sorted(cty.items()):
        cn = counties[st].get(c, "")
        if not cn or (st, c) not in cfile:
            continue
        n, poor = len(rs), sum(1 for r in rs if r[11] == "P")
        good = sum(1 for r in rs if r[11] == "G")
        yrs = [r[3] for r in rs if r[3]]
        avg = NOW - sum(yrs) / len(yrs) if yrs else 0
        traf = sum(r[16] or 0 for r in rs)
        place = cn + ", " + STATES[st]
        def lst(title, key, cond=lambda r: True, fmtv=lambda r: "", k=10):
            xs = sorted((r for r in rs if cond(r) and r[6] not in (18,)), key=key, reverse=True)[:k]
            if not xs:
                return ""
            return "<h2>" + e(title) + '</h2><ol class="ob-more-list">' + "".join('<li><a href="' + e(link(st + "-" + r[0])) + '">' + e(name(r)) + "</a><small>" + e(fmtv(r)) + "</small></li>" for r in xs) + "</ol>"
        cond_word = lambda r: {"G": "good", "F": "fair", "P": "poor"}.get(r[11], "not rated")
        body = ('<p class="ob-back"><a href="bridges-in-' + slug(STATES[st]) + '.html">← Bridges in ' + e(STATES[st]) + "</a></p>" +
                '<p class="ob-kicker">' + e(STATES[st]) + "</p><h1>Bridges in " + e(place) + "</h1>" +
                '<p class="ob-lead">' + e(cn) + " has " + fmt(n) + " highway bridges in the National Bridge Inventory" + (", carrying about " + fmt(traf) + " vehicle crossings a day" if traf else "") + ". " +
                fmt(good) + " are in good condition, " + fmt(n - good - poor) + " fair or not rated, and " + fmt(poor) + " poor (" + ("%.1f" % (poor / n * 100) if n else "0") + "%)." +
                (" The average bridge is " + fmt(avg) + " years old." if avg else "") + "</p>" +
                '<section class="ob-safe ob-safe-' + ("poor" if n and poor / n > .1 else "fair" if n and poor / n > .04 else "good") + '"><h2>Are the bridges in ' + e(cn) + " safe?</h2><p>" +
                e(fmt(poor) + " of its " + fmt(n) + " bridges are rated poor at their latest inspection. Poor does not mean unsafe to cross: a bridge that isn't safe is closed or posted with a lower weight limit, and poor bridges are inspected more often. It means they need major repair or replacement. " +
                  "Nationally about 6% of bridges are rated poor.") + '</p><p class="ob-small">From the Federal Highway Administration\'s National Bridge Inventory (2025).</p></section>' +
                lst("The busiest bridges", lambda r: r[16] or 0, lambda r: r[16], lambda r: fmt(r[16]) + " vehicles a day · " + cond_word(r)) +
                lst("Bridges rated poor, busiest first", lambda r: r[16] or 0, lambda r: r[11] == "P", lambda r: (fmt(r[16]) + " vehicles a day" if r[16] else "") + (" · built " + str(r[3]) if r[3] else "")) +
                lst("The longest bridges", lambda r: r[7] or 0, lambda r: r[7], lambda r: meters(r[7])) +
                lst("The oldest bridges", lambda r: -(r[3] or 9999), lambda r: r[3], lambda r: "built " + str(r[3]) + " · " + cond_word(r)) +
                lst("Historic bridges", lambda r: r[7] or 0, lambda r: r[10] == 1, lambda r: ("built " + str(r[3]) if r[3] else "") + " · National Register") +
                '<p><a class="ob-btn" href="near.html?q=' + e((cn + ", " + STATES[st]).replace(" ", "+")) + '">See every bridge in ' + e(cn) + " on the map</a> " +
                '<a class="ob-btn ob-btn-alt" href="directory.html?st=' + st + "&q=" + e(cn.replace(" ", "+")) + '">Search the directory</a></p>')
        url = BASE + cfile[(st, c)]
        ys = [r for r in rs if r[1]]
        lat = sum(r[1] for r in ys) / len(ys) if ys else 0
        lon = sum(r[2] for r in ys) / len(ys) if ys else 0
        cpages.append({"f": cfile[(st, c)], "t": "Bridges in " + place + ": " + fmt(n) + " bridges, " + fmt(poor) + " rated poor | Only Bridges",
                       "d": ("Every highway bridge in " + place + ": " + fmt(n) + " bridges, " + fmt(poor) + " rated poor. Are they safe? The busiest, longest, oldest and historic bridges, with inspection ratings.")[:300],
                       "h": '<div class="ob-county">' + body + "</div>", "i": WALL + "/card/sat.jpg?lat=%.5f&lon=%.5f&m=6000" % (lat, lon) if ys else WALL + "/card/site.jpg", "a": "Satellite view of " + place,
                       "ld": [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                           {"@type": "ListItem", "position": 1, "name": "Only Bridges", "item": BASE},
                           {"@type": "ListItem", "position": 2, "name": STATES[st], "item": BASE + "bridges-in-" + slug(STATES[st]) + ".html"},
                           {"@type": "ListItem", "position": 3, "name": cn, "item": url}]}]})
    print(len(cpages), "county pages")

    os.makedirs(OUT, exist_ok=True)
    for f in glob.glob(os.path.join(OUT, "*.json")):
        os.remove(f)
    allp = pages + cpages
    CH = 600
    for i in range(0, len(allp), CH):
        json.dump(allp[i:i + CH], open(os.path.join(OUT, "p%03d.json" % (i // CH)), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({"chunks": math.ceil(len(allp) / CH), "bridges": len(pages), "counties": len(cpages)}, open(os.path.join(OUT, "index.json"), "w"))
    # the id → page map, so the map, directory and rankings can link the real pages
    json.dump({k: v for k, v in files.items()}, open(os.path.join(OUT, "pages.json"), "w", encoding="utf-8"), separators=(",", ":"))
    json.dump({st + "-" + c: f for (st, c), f in cfile.items()}, open(os.path.join(OUT, "county-pages.json"), "w", encoding="utf-8"), separators=(",", ":"))
    open(os.path.join(OUT, "sitemap-bridges.txt"), "w", encoding="utf-8").write("\n".join(BASE + p["f"] for p in pages) + "\n")
    open(os.path.join(OUT, "sitemap-counties.txt"), "w", encoding="utf-8").write("\n".join(BASE + p["f"] for p in cpages) + "\n")
    open(os.path.join(OUT, "robots.txt"), "w", encoding="utf-8").write("User-agent: *\nAllow: /\nDisallow: /mod.html\nDisallow: /bridge.html?\nDisallow: /world-bridge.html?\nDisallow: /osm-bridge.html?\nSitemap: " + BASE + "sitemap.xml\nSitemap: " + BASE +
                                                                     "sitemap-bridges.txt\nSitemap: " + BASE + "sitemap-counties.txt\n")
    size = sum(os.path.getsize(f) for f in glob.glob(os.path.join(OUT, "p*.json")))
    print("chunks", math.ceil(len(allp) / CH), "size %.1f MB" % (size / 1e6))


if __name__ == "__main__":
    main()
