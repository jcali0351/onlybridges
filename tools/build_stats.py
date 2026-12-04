"""Bridge statistics: statistics.html, every number about America's bridges from the National Bridge Inventory, with charts.

  python tools/build_stats.py   →  data/cms/statistics.json (one CMS page, made by tools/cms-fan.js)

Static HTML and inline SVG, so search engines read every figure. Each chart has a hover title on every mark and a
"Show the numbers" table under it. Colours follow the reference data-viz palette (categorical blue first; condition in the
fixed status colours, always labelled). Costs use the same rough replacement model as the repair bill (tools/build_fun.py):
deck area × $3,770 per m² (about $350 per ft²); they are estimates, and the page says so.
"""
import glob, html, json, math, os, re, sys
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NBI = os.path.join(ROOT, "data", "site", "nbi")
sys.path.insert(0, os.path.join(ROOT, "tools"))
from build_bridge_pages import STATES  # noqa: E402

NOW = 2026
COST_M2 = 3770
BLUE, ORANGE, AQUA = "#2a78d6", "#eb6834", "#1baf7a"
GOOD, FAIR, POOR = "#0ca30c", "#fab219", "#d03b3b"
INK, INK2, MUTED, GRID, BASE = "#0b0b0b", "#52514e", "#898781", "#e1e0d9", "#c3c2b7"
e = lambda s: html.escape(str(s if s is not None else ""), quote=True)


def fmt(n, d=0):
    return ("{:,.%df}" % d).format(n)


def money(v):
    return "$%.1f billion" % (v / 1e9) if v >= 1e9 else "$%.0f million" % (v / 1e6)


MATG = {1: "Concrete", 2: "Concrete", 3: "Steel", 4: "Steel", 5: "Prestressed concrete", 6: "Prestressed concrete", 7: "Timber", 8: "Masonry", 9: "Iron or aluminum", 0: "Other"}
def design(t):
    return ("Truss" if t in (9, 10) else "Arch" if t in (11, 12) else "Suspension" if t == 13 else "Cable-stayed" if t == 14 else "Movable" if t in (15, 16, 17)
            else "Culvert" if t == 19 else "Slab" if t == 1 else "Box beam" if t in (5, 6, 21) else "Frame" if t == 7 else "Beam or girder" if t in (2, 3, 4, 8, 22) else "Other")
OWNER = {"01": "State", "02": "County", "03": "Town or township", "04": "City", "11": "State parks", "12": "Local parks", "21": "Other state agency", "25": "Other local agency",
         "26": "Private", "27": "Railroad", "31": "Toll authority", "32": "Toll authority"}
def owner(o):
    return OWNER.get(o) or ("Federal" if str(o)[:1] in ("6", "7") else "Other")
def lowest(r):
    v = [int(r[i]) for i in (21, 22, 23, 24) if re.fullmatch(r"\d", str(r[i]))]
    return min(v) if v else None
def deck_m2(r):
    lanes = r[18] if isinstance(r[18], int) and r[18] > 0 else 0
    return (r[7] or 0) * (lanes * 3.66 + 2.4 if lanes else 8.0)


# ------------------------------------------------------------------ charts (inline SVG)
def table(head, rows):
    return ('<details class="ob-st-tbl"><summary>Show the numbers</summary><div class="ob-tablewrap"><table class="ob-rank"><thead><tr>' + "".join("<th>" + e(h) + "</th>" for h in head) +
            "</tr></thead><tbody>" + "".join("<tr>" + "".join("<td>" + e(c) + "</td>" for c in r) + "</tr>" for r in rows) + "</tbody></table></div></details>")


def hbar(rows, unit="", color=BLUE, label_w=190, fmtv=None, note=None):
    """rows: [(label, value)] largest first. Horizontal bars, value labels at the end."""
    fmtv = fmtv or (lambda v: fmt(v))
    W, bh, gap = 760, 22, 8
    mx = max(v for _, v in rows) or 1
    H = len(rows) * (bh + gap) + 6
    plot = W - label_w - 90
    out = []
    for i, (lab, v) in enumerate(rows):
        y = 3 + i * (bh + gap)
        w = max(2, plot * v / mx)
        out.append('<g><title>' + e(lab) + ": " + e(fmtv(v)) + (" " + unit if unit else "") + '</title><text x="' + str(label_w - 10) + '" y="' + str(y + bh * .7) + '" text-anchor="end" class="ob-st-l">' + e(lab) + "</text>" +
                   '<rect x="' + str(label_w) + '" y="' + str(y) + '" width="' + "%.1f" % w + '" height="' + str(bh) + '" rx="4" fill="' + (color(lab) if callable(color) else color) + '"/>' +
                   '<text x="' + "%.1f" % (label_w + w + 6) + '" y="' + str(y + bh * .7) + '" class="ob-st-v">' + e(fmtv(v)) + "</text></g>")
    return '<svg class="ob-st-svg" viewBox="0 0 ' + str(W) + " " + str(H) + '" role="img" aria-label="Bar chart">' + "".join(out) + "</svg>"


def vbar(rows, color=BLUE, fmtv=None, every=1, H=260):
    """rows: [(label, value)] in order (e.g. decades). Vertical bars with a light grid."""
    fmtv = fmtv or (lambda v: fmt(v))
    W, L, B, T = 760, 56, 30, 12
    n = len(rows); mx = max(v for _, v in rows) or 1
    step = 10 ** math.floor(math.log10(mx)); top = math.ceil(mx / step) * step
    if top / step > 6: step *= 2; top = math.ceil(mx / step) * step
    pw, ph = W - L - 8, H - B - T
    bw = pw / n
    out = []
    for k in range(0, int(top / step) + 1):
        y = T + ph - ph * (k * step) / top
        out.append('<line x1="' + str(L) + '" x2="' + str(W - 8) + '" y1="%.1f" y2="%.1f" stroke="%s" stroke-width="1"/>' % (y, y, GRID if k else BASE) +
                   '<text x="' + str(L - 6) + '" y="%.1f" text-anchor="end" class="ob-st-a">%s</text>' % (y + 4, e(fmtv(k * step))))
    for i, (lab, v) in enumerate(rows):
        h = ph * v / top; x = L + i * bw + 1
        out.append('<g><title>' + e(lab) + ": " + e(fmtv(v)) + '</title><rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="3" fill="%s"/>' % (x, T + ph - h, max(1, bw - 2), max(.5, h), color) + "</g>")
        if i % every == 0:
            out.append('<text x="%.1f" y="%d" text-anchor="middle" class="ob-st-a">%s</text>' % (x + bw / 2, H - 10, e(lab)))
    return '<svg class="ob-st-svg" viewBox="0 0 ' + str(W) + " " + str(H) + '" role="img" aria-label="Column chart">' + "".join(out) + "</svg>"


def line(points, ylab, color=POOR, fmtv=None, ymin=0, ymax=None, H=260):
    fmtv = fmtv or (lambda v: fmt(v))
    W, L, B, T, R = 760, 56, 30, 14, 24
    xs = [p[0] for p in points]; x0, x1 = min(xs), max(xs)
    ymax = ymax or max(p[1] for p in points) * 1.15
    pw, ph = W - L - R, H - B - T
    X = lambda x: L + pw * (x - x0) / (x1 - x0 or 1); Y = lambda y: T + ph - ph * (y - ymin) / (ymax - ymin)
    out = []
    for k in range(5):
        v = ymin + (ymax - ymin) * k / 4; y = Y(v)
        out.append('<line x1="%d" x2="%d" y1="%.1f" y2="%.1f" stroke="%s"/>' % (L, W - R, y, y, GRID if k else BASE) + '<text x="%d" y="%.1f" text-anchor="end" class="ob-st-a">%s</text>' % (L - 6, y + 4, e(fmtv(v))))
    for x in xs:
        if len(xs) <= 16 or x % 10 == 0:
            out.append('<text x="%.1f" y="%d" text-anchor="middle" class="ob-st-a">%s</text>' % (X(x), H - 10, x))
    d = " ".join(("M" if i == 0 else "L") + "%.1f %.1f" % (X(x), Y(y)) for i, (x, y) in enumerate(points))
    out.append('<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2.5" stroke-linejoin="round"/>')
    for x, y in points:
        out.append('<g><title>%s: %s</title><circle cx="%.1f" cy="%.1f" r="9" fill="transparent"/><circle cx="%.1f" cy="%.1f" r="4.5" fill="%s" stroke="#fcfcfb" stroke-width="2"/></g>' % (x, e(fmtv(y) + " " + ylab), X(x), Y(y), X(x), Y(y), color))
    return '<svg class="ob-st-svg" viewBox="0 0 ' + str(W) + " " + str(H) + '" role="img" aria-label="Line chart">' + "".join(out) + "</svg>"


def stack(rows, label_w=190):
    """rows: [(label, good, fair, poor)] counts → 100% bars in the status colours, % labels inside wide segments."""
    W, bh, gap = 760, 24, 9
    H = len(rows) * (bh + gap) + 6
    plot = W - label_w - 10
    out = []
    for i, (lab, g, f, p) in enumerate(rows):
        y = 3 + i * (bh + gap); n = (g + f + p) or 1; x = label_w
        out.append('<text x="' + str(label_w - 10) + '" y="' + str(y + bh * .7) + '" text-anchor="end" class="ob-st-l">' + e(lab) + "</text>")
        for v, col, name, ink in ((g, GOOD, "good", "#fff"), (f, FAIR, "fair", INK), (p, POOR, "poor", "#fff")):
            w = plot * v / n
            if w <= 0: continue
            out.append('<g><title>%s: %s%% %s (%s bridges)</title><rect x="%.1f" y="%d" width="%.1f" height="%d" fill="%s"/>' % (e(lab), "%.0f" % (100 * v / n), name, fmt(v), x, y, max(0, w - 2), bh, col) +
                       ('<text x="%.1f" y="%.1f" text-anchor="middle" class="ob-st-in" fill="%s">%.0f%%</text>' % (x + w / 2 - 1, y + bh * .7, ink, 100 * v / n) if w > 34 else "") + "</g>")
            x += w
    return ('<p class="ob-st-key"><span style="--c:' + GOOD + '">✔ Good (7–9)</span><span style="--c:' + FAIR + '">● Fair (5–6)</span><span style="--c:' + POOR + '">▲ Poor (0–4)</span></p>' +
            '<svg class="ob-st-svg" viewBox="0 0 ' + str(W) + " " + str(H) + '" role="img" aria-label="Condition shares">' + "".join(out) + "</svg>")


def tiles(items):
    return '<ul class="ob-st-tiles">' + "".join('<li><b>' + e(v) + "</b><span>" + e(l) + "</span>" + ('<small>' + e(s) + "</small>" if s else "") + "</li>" for v, l, s in items) + "</ul>"


# ------------------------------------------------------------------ the numbers
def main():
    rows, counties = [], {}
    for f in sorted(glob.glob(os.path.join(NBI, "*.json"))):
        st = os.path.basename(f)[:-5]
        if st not in STATES:
            continue
        d = json.load(open(f, encoding="utf-8"))
        for r in d["rows"]:
            rows.append((st, r))
    hist = {}
    for f in glob.glob(os.path.join(NBI, "hist", "*.json")):
        st = os.path.basename(f)[:-5]
        hist[st] = json.load(open(f, encoding="utf-8"))
    N = len(rows)
    cond = Counter(r[11] for _, r in rows)
    rated = cond["G"] + cond["F"] + cond["P"]
    ages = [NOW - r[3] for _, r in rows if r[3] and 1600 < r[3] <= NOW]
    avg_age = sum(ages) / len(ages)
    adt = sum(r[16] or 0 for _, r in rows)
    adt_poor = sum(r[16] or 0 for _, r in rows if r[11] == "P")
    m2 = sum(deck_m2(r) for _, r in rows)
    m2_poor = sum(deck_m2(r) for _, r in rows if r[11] == "P")
    hist_n = sum(1 for _, r in rows if r[10] == 1)
    culverts = sum(1 for _, r in rows if r[6] == 19)
    rebuilt = sum(1 for _, r in rows if r[4])
    length_total = sum(r[7] or 0 for _, r in rows)

    def cond_by(key, order=None, top=None, minn=200):
        g = defaultdict(lambda: [0, 0, 0])
        for st, r in rows:
            k = key(st, r)
            if k is None or r[11] not in "GFP" or not r[11]: continue
            g[k]["GFP".index(r[11])] += 1
        items = [(k, *v) for k, v in g.items() if sum(v) >= minn]
        if order: items.sort(key=lambda x: order.index(x[0]) if x[0] in order else 99)
        else: items.sort(key=lambda x: -(x[3] / sum(x[1:])))
        return items[:top] if top else items

    # age and decades
    dec = Counter(min(2020, (r[3] // 10) * 10) for _, r in rows if r[3] and r[3] >= 1880)
    pre = sum(1 for _, r in rows if r[3] and 1600 < r[3] < 1880)
    decades = [("<1880", pre)] + [(str(k) + "s", dec[k]) for k in range(1880, 2030, 10)]
    by_age = defaultdict(lambda: [0, 0, 0])
    curve = defaultdict(list)
    for _, r in rows:
        if r[3] and 1600 < r[3] <= NOW and r[11] in ("G", "F", "P"):
            a = min(120, (NOW - r[3]) // 10 * 10)
            by_age[a]["GFP".index(r[11])] += 1
            lo = lowest(r)
            if lo is not None and r[6] != 19 and not r[4]:
                curve[min(100, NOW - r[3])].append(lo)
    age_rows = [("%d–%d years" % (a, a + 9) if a < 120 else "120+ years", *by_age[a]) for a in sorted(by_age)]
    curve_pts = [(a, sum(v) / len(v)) for a, v in sorted(curve.items()) if len(v) >= 300 and a % 2 == 0]
    # thirty years of inspections: share of bridges with a lowest rating of 4 or less in each inventory
    years = None
    share = defaultdict(lambda: [0, 0])
    for st, hd in hist.items():
        years = hd["years"]
        for s in hd["h"].values():
            for i, c in enumerate(s):
                if c.isdigit():
                    share[i][1] += 1
                    if int(c) <= 4: share[i][0] += 1
    poor_trend = [(years[i], 100 * share[i][0] / share[i][1]) for i in sorted(share) if share[i][1]]

    mats = Counter(MATG.get(r[5], "Other") for _, r in rows)
    designs = Counter(design(r[6]) for _, r in rows)
    owners = Counter(owner(r[17]) for _, r in rows)
    lens = Counter()
    for _, r in rows:
        L = r[7] or 0
        lens["Under 10 m" if L < 10 else "10–20 m" if L < 20 else "20–50 m" if L < 50 else "50–100 m" if L < 100 else "100–500 m" if L < 500 else "500 m–1 km" if L < 1000 else "Over 1 km"] += 1
    len_order = ["Under 10 m", "10–20 m", "20–50 m", "50–100 m", "100–500 m", "500 m–1 km", "Over 1 km"]
    traf = Counter()
    for _, r in rows:
        a = r[16] or 0
        traf["Under 100" if a < 100 else "100–1,000" if a < 1000 else "1,000–10,000" if a < 10000 else "10,000–50,000" if a < 50000 else "50,000–100,000" if a < 100000 else "Over 100,000"] += 1
    traf_order = ["Under 100", "100–1,000", "1,000–10,000", "10,000–50,000", "50,000–100,000", "Over 100,000"]
    insp = Counter(int(str(r[19])[:4]) for _, r in rows if r[19] and str(r[19])[:4].isdigit())
    insp_rows = [(str(y), insp[y]) for y in range(2016, 2026) if insp[y]]
    lanes = Counter(min(r[18], 8) if isinstance(r[18], int) and r[18] > 0 else 0 for _, r in rows)

    # states
    st_n, st_poor, st_age, st_cost = Counter(), Counter(), defaultdict(list), Counter()
    for st, r in rows:
        st_n[st] += 1
        if r[11] == "P": st_poor[st] += 1; st_cost[st] += deck_m2(r) * COST_M2
        if r[3] and 1600 < r[3] <= NOW: st_age[st].append(NOW - r[3])
    st_rows = [(STATES[s], st_n[s]) for s, _ in st_n.most_common(15)]
    st_poor_pct = sorted(((STATES[s], 100 * st_poor[s] / st_n[s]) for s in st_n if st_n[s] >= 1000), key=lambda x: -x[1])
    st_oldest = sorted(((STATES[s], sum(v) / len(v)) for s, v in st_age.items() if len(v) >= 1000), key=lambda x: -x[1])
    st_cost_rows = [(STATES[s], v) for s, v in st_cost.most_common(15)]
    cost_by_mat = Counter()
    for _, r in rows:
        if r[11] == "P": cost_by_mat[MATG.get(r[5], "Other")] += deck_m2(r) * COST_M2
    n_poor_nc = sum(1 for _, r in rows if r[11] == "P" and r[6] != 19)
    avg_cost = (m2_poor * COST_M2) / max(1, cond["P"])
    toll = sum(1 for _, r in rows if str(r[20]) == "1")
    span_top = sorted(((r[8] or 0, r) for _, r in rows if r[8]), key=lambda x: -x[0])[:1][0]

    # ------------------------------------------------------------------ the page
    pct = lambda a, b: "%.1f%%" % (100 * a / b)
    sec = []
    sec.append(tiles([
        (fmt(N), "U.S. highway bridges", "every public-road bridge over 20 ft"),
        (fmt(avg_age, 0) + " years", "average age", "half were built before %d" % (lambda ys: ys[len(ys) // 2])(sorted(r[3] for _, r in rows if r[3] and 1600 < r[3] <= NOW))),
        (pct(cond["P"], rated), "rated poor", fmt(cond["P"]) + " bridges"),
        (pct(cond["G"], rated), "rated good", fmt(cond["G"]) + " bridges"),
        (fmt(adt / 1e9, 2) + " billion", "vehicle crossings a day", "about " + fmt(adt_poor / 1e6, 0) + " million on poor bridges"),
        (fmt(length_total / 1000) + " km", "of bridges laid end to end", "about " + fmt(length_total / 1609.34) + " miles"),
        (money(m2_poor * COST_M2), "to replace every poor bridge", "a rough estimate"),
        (fmt(hist_n), "on the National Register", "of Historic Places")]))
    sec.append('<h2 id="condition">Condition</h2><p>Every bridge is inspected at least every two years (poor ones often every year). Inspectors rate the deck, the superstructure that carries it and the substructure (piers and abutments) from 9 (excellent) to 0 (failed); a bridge is <b>good</b> when its lowest rating is 7 or more, <b>fair</b> at 5 or 6 and <b>poor</b> at 4 or less. Poor does not mean unsafe to cross: unsafe bridges are closed or weight-limited.</p>')
    sec.append(stack([("All rated bridges", cond["G"], cond["F"], cond["P"])]))
    lo_y, lo_v = min(poor_trend, key=lambda p: p[1])
    sec.append('<h3>Poor bridges: down from %.0f%% to %.0f%%, then creeping back up</h3><p>The share of today’s bridges whose lowest rating was 4 or less, in every other federal inventory since 1996. It fell from %.1f%% in 1996 to a low of %.1f%% in %d, '
               'and has risen since, to %.1f%% in 2025. (Bridges torn down before 2025 aren’t counted, so the early years if anything look better than they were.)</p>' % (poor_trend[0][1], lo_v, poor_trend[0][1], lo_v, lo_y, poor_trend[-1][1]) +
               line(poor_trend, "rated poor", POOR, lambda v: "%.0f%%" % v, 0) + table(["Inventory", "Share rated poor"], [(y, "%.1f%%" % v) for y, v in poor_trend]))
    rows_mat = cond_by(lambda st, r: MATG.get(r[5], "Other"))
    sec.append("<h3>Condition by material</h3>" + stack([r for r in rows_mat]) + table(["Material", "Good", "Fair", "Poor"], [(a, fmt(b), fmt(c), fmt(d)) for a, b, c, d in rows_mat]))
    rows_des = cond_by(lambda st, r: design(r[6]))
    sec.append("<h3>Condition by design</h3>" + stack(rows_des) + table(["Design", "Good", "Fair", "Poor"], [(a, fmt(b), fmt(c), fmt(d)) for a, b, c, d in rows_des]))
    rows_own = cond_by(lambda st, r: owner(r[17]))
    sec.append("<h3>Condition by owner</h3><p>Who owns a bridge matters: states keep the big highway bridges; counties and towns own most of the small rural ones.</p>" + stack(rows_own) +
               table(["Owner", "Good", "Fair", "Poor"], [(a, fmt(b), fmt(c), fmt(d)) for a, b, c, d in rows_own]))

    sec.append('<h2 id="age">Age</h2><p>Most of America\'s bridges were built in two waves: the 1930s, when New Deal programs built roads across the country, and the 1960s and 1970s, when the Interstate system went in.</p>' +
               "<h3>Bridges still standing, by decade built</h3>" + vbar(decades, BLUE, every=2) + table(["Decade", "Bridges"], [(a, fmt(b)) for a, b in decades]))
    sec.append("<h3>Condition by age</h3><p>Older bridges are much more likely to be poor, unless they have been rebuilt.</p>" + stack(age_rows) +
               table(["Age", "Good", "Fair", "Poor"], [(a, fmt(b), fmt(c), fmt(d)) for a, b, c, d in age_rows]))
    sec.append('<h3>How a bridge wears out</h3><p>The average lowest rating of bridges by age (never rebuilt, culverts left out): a new bridge rates 8 or so and loses about a point every 15 to 20 years until the deck or piers need major work.</p>' +
               line(curve_pts, "average lowest rating", BLUE, lambda v: "%.1f" % v, 3, 9) + table(["Age (years)", "Average lowest rating"], [(a, "%.2f" % v) for a, v in curve_pts]))
    sec.append(hbar(st_oldest[:12], fmtv=lambda v: "%.0f years" % v, color=ORANGE).join(["<h3>States with the oldest bridges (average age)</h3>", ""]))

    sec.append('<h2 id="materials">Materials and design</h2>' + "<h3>What bridges are made of</h3>" + hbar(mats.most_common(), fmtv=lambda v: fmt(v)) +
               table(["Material", "Bridges", "Share"], [(a, fmt(b), pct(b, N)) for a, b in mats.most_common()]))
    sec.append("<h3>Designs</h3><p>Almost all are simple beams, slabs and culverts; the famous types are rare.</p>" + hbar(designs.most_common()) +
               table(["Design", "Bridges", "Share"], [(a, fmt(b), pct(b, N)) for a, b in designs.most_common()]) +
               '<p>See how each type carries its load in <a href="engineering.html">the engineer\'s view</a>.</p>')

    sec.append('<h2 id="size">Size and traffic</h2><h3>How long bridges are</h3>' + hbar([(k, lens[k]) for k in len_order]) +
               table(["Length", "Bridges"], [(k, fmt(lens[k])) for k in len_order]) +
               "<p>The longest single span in the inventory is " + e(fmt(span_top[0])) + " m (" + e(fmt(span_top[0] * 3.28084)) + " ft). " + fmt(culverts) + " structures (" + pct(culverts, N) +
               ") are culverts: pipes or boxes under the road that count as bridges once they are over 20 feet wide.</p>")
    sec.append("<h3>Daily traffic</h3><p>Vehicles crossing each day. Most bridges are quiet; a few thousand carry most of the traffic.</p>" + hbar([(k, traf[k]) for k in traf_order]) +
               table(["Vehicles a day", "Bridges"], [(k, fmt(traf[k])) for k in traf_order]))
    lane_rows = [("No lanes recorded" if k == 0 else "8 or more lanes" if k == 8 else "%d lane%s" % (k, "" if k == 1 else "s"), lanes[k]) for k in sorted(lanes)]
    sec.append("<h3>Lanes on the bridge</h3>" + hbar(lane_rows) + table(["Lanes", "Bridges"], [(a, fmt(b)) for a, b in lane_rows]) +
               "<p>" + fmt(toll) + " bridges charge a toll.</p>")

    sec.append('<h2 id="maintenance">Inspections and maintenance</h2><p>' + fmt(rebuilt) + " bridges (" + pct(rebuilt, N) + ") have been rebuilt or rehabilitated at least once. " +
               "Most bridges are inspected every 24 months; the latest inspection on file for each bridge:</p>" + vbar(insp_rows, AQUA) + table(["Year of latest inspection", "Bridges"], [(a, fmt(b)) for a, b in insp_rows]))
    sec.append("<h3>Who owns them</h3>" + hbar(owners.most_common()) + table(["Owner", "Bridges", "Share"], [(a, fmt(b), pct(b, N)) for a, b in owners.most_common()]))

    sec.append('<h2 id="costs">Costs</h2><p>What would it take to replace every bridge rated poor? A rough estimate: each poor bridge\'s deck area (its length times about 3.66 m per lane plus 2.4 m of shoulders) times '
               '$3,770 per square meter (about $350 per square foot), a typical recent cost for replacing a highway bridge. Real projects vary hugely: a small rural span can cost under a million dollars and a major river crossing several billion. '
               "See the full breakdown in <a href=\"repair-bill.html\">the repair bill</a>.</p>" +
               tiles([(money(m2_poor * COST_M2), "to replace every poor bridge", fmt(cond["P"]) + " bridges"), ("$" + fmt(avg_cost / 1e6, 1) + " million", "average per poor bridge", "estimate"),
                      (fmt(m2_poor / 1e6, 1) + " million m²", "of poor bridge deck", "about " + fmt(m2_poor * 10.7639 / 1e6, 0) + " million ft²"), (money(m2 * COST_M2), "to replace every bridge", "the whole network, at today's prices")]))
    sec.append("<h3>The replacement bill by state</h3>" + hbar(st_cost_rows, fmtv=money, color=ORANGE) + table(["State", "Estimated cost"], [(a, money(b)) for a, b in st_cost_rows]))
    sec.append("<h3>The replacement bill by material</h3>" + hbar(cost_by_mat.most_common(), fmtv=money, color=ORANGE) + table(["Material", "Estimated cost"], [(a, money(b)) for a, b in cost_by_mat.most_common()]))

    sec.append('<h2 id="states">States</h2><h3>The most bridges</h3>' + hbar(st_rows) + table(["State", "Bridges"], [(a, fmt(b)) for a, b in st_rows]) +
               "<h3>The highest share rated poor</h3>" + hbar(st_poor_pct[:15], fmtv=lambda v: "%.1f%%" % v, color=POOR) +
               table(["State", "Share poor"], [(a, "%.1f%%" % b) for a, b in st_poor_pct]) +
               '<p>Every state has its own page with its counties: start from <a href="rankings.html">the rankings</a>.</p>')
    sec.append('<p class="ob-small">Source: the Federal Highway Administration\'s National Bridge Inventory, 2025 submission, and its inventories every other year since 1996 (public domain). '
               "Condition counts cover bridges with ratings on file. Costs are estimates from a simple model, not engineering estimates. Hover a bar or a point for its exact value, or open \"Show the numbers\" under any chart.</p>")

    body = ('<div class="ob-list-page ob-stats"><p class="ob-kicker"><a href="rankings.html">Rankings</a></p><h1>Bridge statistics</h1>' +
            '<p class="ob-lead">Everything the numbers say about America\'s ' + fmt(N) + " highway bridges: how old they are, what they are made of, how they are holding up, who looks after them and what it would cost to replace the ones in trouble.</p>" +
            '<nav class="ob-st-nav" aria-label="On this page"><a href="#condition">Condition</a><a href="#age">Age</a><a href="#materials">Materials and design</a><a href="#size">Size and traffic</a>' +
            '<a href="#maintenance">Inspections</a><a href="#costs">Costs</a><a href="#states">States</a></nav>' + "".join(sec) + "</div>")
    out = {"slug": "statistics", "title": "Bridge statistics", "seo_title": "U.S. bridge statistics: age, condition, materials, costs and maintenance | Only Bridges",
           "seo_description": ("Every number about America's %s highway bridges: average age %.0f years, %s rated poor, materials, designs, traffic, inspections and the cost to replace poor bridges, with charts." %
                               (fmt(N), avg_age, pct(cond["P"], rated)))[:300], "html": body}
    json.dump(out, open(os.path.join(ROOT, "data", "cms", "statistics.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print("bridges", N, "poor", pct(cond["P"], rated), "avg age %.1f" % avg_age, "cost", money(m2_poor * COST_M2), "page %.0f KB" % (len(body) / 1024))
    print("poor trend", [(y, round(v, 1)) for y, v in poor_trend])


if __name__ == "__main__":
    main()
