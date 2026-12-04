"""Data for the games and extras (cms/fun.js), written to data/site/fun/ and data/site/downloads/.

  python tools/build_fun.py

  fun/bridgle.json    the daily guessing game: famous bridges with their own page and a Commons photo
                      [[name, page, commons file, country, year, type], ...], best known first, and every famous name for
                      the guess box
  fun/bracket.json    the bracket pool: the 192 best-known of those, by how many Wikipedias write about them
  fun/repair.json     the repair bill: for every state and county, the bridges rated poor, their estimated deck area and
                      a rough replacement cost (see COST_M2)
  fun/films.json      famous film scenes on real bridges, with the bridge's page and location
  downloads/*.csv     the rankings and state tables as CSV, free to reuse (NBI: public domain; Wikidata: CC0)
"""
import csv, glob, io, json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "data", "site")
FUN, DL = os.path.join(SITE, "fun"), os.path.join(SITE, "downloads")
WTYPES = ["Beam or girder", "Truss", "Arch", "Suspension", "Cable-stayed", "Movable", "Covered", "Culvert", "Other"]
STATES = {"AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California", "CO": "Colorado", "CT": "Connecticut",
          "DE": "Delaware", "DC": "District of Columbia", "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois",
          "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland",
          "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri", "MT": "Montana",
          "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York",
          "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania",
          "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah",
          "VT": "Vermont", "VA": "Virginia", "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming",
          "PR": "Puerto Rico", "VI": "U.S. Virgin Islands"}
# The repair bill's assumptions, stated on the page: replacing a bridge costs about $350 per square foot of deck
# (≈ $3,770 per m²), and a deck is about 3.66 m per lane plus 2.4 m of shoulders (8 m when the lanes aren't recorded).
COST_M2 = 3770
def deck_m2(r):
    lanes = r[18] if isinstance(r[18], int) and r[18] > 0 else 0
    width = lanes * 3.66 + 2.4 if lanes else 8.0
    return (r[7] or 0) * width

# Famous scenes filmed on real bridges (facts only: the film, the year and what happens there).
FILMS = [
    ("Golden Gate Bridge", "Vertigo", 1958, "Madeleine leaps into the bay at Fort Point, under the south end of the bridge."),
    ("Golden Gate Bridge", "Superman", 1978, "Superman saves a school bus hanging over the edge of the bridge."),
    ("Golden Gate Bridge", "X-Men: The Last Stand", 2006, "Magneto tears the bridge from its moorings to reach Alcatraz."),
    ("Golden Gate Bridge", "Rise of the Planet of the Apes", 2011, "The apes battle police on the bridge in the fog."),
    ("Brooklyn Bridge", "Kate & Leopold", 2001, "A time traveller falls from the bridge in 1876 and lands in modern New York."),
    ("Brooklyn Bridge", "I Am Legend", 2007, "The bridge is blown up as Manhattan is evacuated."),
    ("Queensboro Bridge", "Manhattan", 1979, "Isaac and Mary watch the dawn from a bench beneath the bridge."),
    ("Tower Bridge", "Spider-Man: Far From Home", 2019, "The final battle with Mysterio is fought on and around the bridge."),
    ("Millennium Bridge", "Harry Potter and the Half-Blood Prince", 2009, "Death Eaters twist the footbridge until it falls into the Thames."),
    ("Pont de Bir-Hakeim", "Inception", 2010, "Ariadne folds Paris in a dream and walks through the bridge's mirrored arches."),
    ("Pont de Bir-Hakeim", "Last Tango in Paris", 1972, "Paul and Jeanne first meet on the bridge's elevated walkway."),
    ("Pont Neuf", "Les Amants du Pont-Neuf", 1991, "Two homeless lovers live on the bridge while it is closed for repairs."),
    ("Charles Bridge", "Mission: Impossible", 1996, "Ethan Hunt meets Kittridge on the bridge at night."),
    ("Glenfinnan Viaduct", "Harry Potter and the Chamber of Secrets", 2002, "Harry and Ron chase the Hogwarts Express over the viaduct in a flying car."),
    ("Roseman Covered Bridge", "The Bridges of Madison County", 1995, "Robert asks Francesca the way to the bridge he has come to photograph."),
    ("Seven Mile Bridge", "True Lies", 1994, "A missile destroys a section of the Overseas Highway's old bridge."),
    ("Wilhelminabrug (Deventer)", "A Bridge Too Far", 1977, "The bridge at Deventer stands in for the bridge at Arnhem."),
]


def fold(s):
    return "".join(c for c in s.lower() if c.isalnum())


def main():
    os.makedirs(FUN, exist_ok=True); os.makedirs(DL, exist_ok=True)
    pages = json.load(open(os.path.join(SITE, "world", "pages.json"), encoding="utf-8"))
    countries = json.load(open(os.path.join(SITE, "world", "countries.json"), encoding="utf-8"))
    famous, allw, byname = [], [], {}
    for iso, cn, _ in countries:
        p = os.path.join(SITE, "world", iso + ".json")
        if not os.path.exists(p): continue
        for r in json.load(open(p, encoding="utf-8"))["rows"]:
            allw.append((iso, cn, r))
            if r[0] in pages:
                byname.setdefault(fold(r[1]), (r, pages[r[0]], cn))
                if r[11]: famous.append((r[15] or 0, r[1], pages[r[0]], r[11], cn, r[4] or 0, WTYPES[r[5]] if r[5] < len(WTYPES) else ""))
    famous.sort(key=lambda x: -x[0])
    pool = [list(x[1:]) for x in famous]
    json.dump({"pool": pool, "names": sorted({x[0] for x in pool}, key=str.lower)}, open(os.path.join(FUN, "bridgle.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(pool[:192], open(os.path.join(FUN, "bracket.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("bridgle", len(pool))

    # films: find each bridge's page and location
    films = []
    for bridge, film, year, scene in FILMS:
        m = byname.get(fold(bridge)) or next((v for k, v in byname.items() if k.startswith(fold(bridge.split(" (")[0]))), None)
        films.append({"bridge": bridge, "film": film, "year": year, "scene": scene, "page": m[1] if m else "", "lat": m[0][2] if m else None, "lon": m[0][3] if m else None,
                      "country": m[2] if m else "", "img": m[0][11] if m else ""})
    json.dump(films, open(os.path.join(FUN, "films.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("films", len(films), "matched", sum(1 for f in films if f["page"]))

    # the repair bill, and the U.S. CSVs
    rep, all_nbi = {"cost_m2": COST_M2, "states": {}}, []
    for p in sorted(glob.glob(os.path.join(SITE, "nbi", "[A-Z][A-Z].json"))):
        st = os.path.basename(p)[:2]
        if st not in STATES: continue
        d = json.load(open(p, encoding="utf-8"))
        S = {"name": STATES[st], "n": len(d["rows"]), "poor": 0, "m2": 0.0, "counties": {}}
        for r in d["rows"]:
            all_nbi.append((st, d["counties"], r))
            if r[11] != "P": continue
            a = deck_m2(r); S["poor"] += 1; S["m2"] += a
            c = S["counties"].setdefault(r[12], [d["counties"].get(r[12], r[12]), 0, 0.0, 0])
            c[1] += 1; c[2] += a
        for r in d["rows"]:
            c = S["counties"].get(r[12])
            if c: c[3] += 1
        for c in S["counties"].values(): c[2] = round(c[2])
        S["m2"] = round(S["m2"])
        rep["states"][st] = S
    json.dump(rep, open(os.path.join(FUN, "repair.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("repair: $%.1f billion" % (sum(s["m2"] for s in rep["states"].values()) * COST_M2 / 1e9))

    def write(name, head, rows):
        with open(os.path.join(DL, name), "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f); w.writerow(head); w.writerows(rows)
    nm = lambda r: (r[13] or "Bridge") + (" over " + r[14] if r[14] else "")
    row = lambda st, cs, r: [st + "-" + r[0], nm(r), cs.get(r[12], ""), STATES[st], r[3] or "", r[7] or "", r[16] or "", {"G": "Good", "F": "Fair", "P": "Poor"}.get(r[11], ""), r[1] or "", r[2] or "",
                             "https://onlybridges.tenshisystems.com/bridge.html?id=" + st + "-" + r[0]]
    H = ["nbi_id", "name", "county", "state", "year_built", "length_m", "daily_traffic", "condition", "lat", "lon", "page"]
    write("longest-bridges-usa.csv", H, [row(*x) for x in sorted(all_nbi, key=lambda x: -(x[2][7] or 0))[:1000]])
    write("oldest-bridges-usa.csv", H, [row(*x) for x in sorted([x for x in all_nbi if (x[2][3] or 0) >= 1700], key=lambda x: x[2][3])[:1000]])
    write("busiest-bridges-usa.csv", H, [row(*x) for x in sorted(all_nbi, key=lambda x: -(x[2][16] or 0))[:1000]])
    write("poor-bridges-usa.csv", H, [row(*x) for x in sorted([x for x in all_nbi if x[2][11] == "P"], key=lambda x: -(x[2][16] or 0))])
    write("states-usa.csv", ["state", "bridges", "good", "fair", "poor", "share_poor", "poor_deck_m2", "repair_estimate_usd"],
          [[s["name"], s["n"], sum(1 for x in all_nbi if x[0] == st and x[2][11] == "G"), sum(1 for x in all_nbi if x[0] == st and x[2][11] == "F"), s["poor"],
            round(s["poor"] / s["n"], 4) if s["n"] else 0, s["m2"], s["m2"] * COST_M2] for st, s in sorted(rep["states"].items(), key=lambda x: x[1]["name"])])
    write("counties-usa.csv", ["state", "county", "bridges", "poor", "poor_deck_m2", "repair_estimate_usd"],
          [[s["name"], c[0], c[3], c[1], c[2], c[2] * COST_M2] for st, s in sorted(rep["states"].items(), key=lambda x: x[1]["name"]) for c in sorted(s["counties"].values(), key=lambda c: c[0])])
    WH = ["wikidata", "name", "country", "year", "type", "length_m", "lat", "lon", "page"]
    wrow = lambda iso, cn, r: [r[0], r[1], cn, r[4] or "", WTYPES[r[5]] if r[5] < len(WTYPES) else "", r[6] or "", r[2], r[3],
                               "https://onlybridges.tenshisystems.com/" + (pages.get(r[0]) or "world-bridge.html?q=%s&c=%s" % (r[0], iso))]
    write("longest-bridges-world.csv", WH, [wrow(*x) for x in sorted([x for x in allw if x[2][6]], key=lambda x: -x[2][6])[:1000]])
    write("oldest-bridges-world.csv", WH, [wrow(*x) for x in sorted([x for x in allw if x[2][4] and x[2][4] > -3000], key=lambda x: x[2][4])[:1000]])
    write("famous-bridges-world.csv", WH, [wrow(*x) for x in allw if x[2][0] in pages])
    for f in sorted(os.listdir(DL)): print(f, round(os.path.getsize(os.path.join(DL, f)) / 1024), "KB")


if __name__ == "__main__":
    main()
