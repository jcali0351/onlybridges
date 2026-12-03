"""A feature for each of the site's main pages → data/cms/essays/<page slug>.html (installed by tools/cms-essays.js).

  python tools/build_page_essays.py   (no network: photos and credits from the pages' own records, figures from the data)

Each feature opens with a full-width photograph under its title, runs about 1,200 words, and is broken up with credited
photographs (wide, paired and in mosaics of three), pull quotes taken from its own text and a band of figures from the data.
Styles: "THE PAGE FEATURES" and "THE HOMEPAGE FEATURE" in cms/bridges.css (.ob-essay); reveal on scroll in cms/bridges.js.
The homepage's own feature is tools/build_essay.py.
"""
import collections, glob, html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "cms", "essays")


def esc(s): return html.escape(str(s), quote=True)
def fmt(x): return "{:,}".format(x)


# ------------------------------------------------------------------ the data behind the figures
def figures():
    F = {}
    W = json.load(open(os.path.join(ROOT, "data", "cms", "world_counts.json"), encoding="utf-8"))
    U = json.load(open(os.path.join(ROOT, "data", "cms", "counts.json"), encoding="utf-8"))
    osm = json.load(open(os.path.join(ROOT, "data", "site", "osm", "index.json"), encoding="utf-8"))
    wc = {c[0] for c in json.load(open(os.path.join(ROOT, "data", "site", "world", "countries.json"), encoding="utf-8"))} | {c[0] for c in osm}
    F.update(world=W["world"], osm=sum(c[2] for c in osm), countries=len(wc), whs=W["whs"], heritage=W["heritage"], pages=W["pages"], us_featured=U["featured"])
    F["total"] = F["world"] + F["osm"]
    MAT = {1: "Concrete", 2: "Concrete", 3: "Steel", 4: "Steel", 5: "Prestressed concrete", 6: "Prestressed concrete", 7: "Wood", 8: "Masonry", 9: "Iron or aluminum", 0: "Other"}
    def tg(t): return "Truss" if t in (9, 10) else "Arch" if t in (11, 12) else "Suspension" if t == 13 else "Cable-stayed" if t == 14 else "Movable" if 15 <= t <= 17 else "Culvert" if t == 19 else "Other" if t in (0, 18, 20) else "Beam or girder"
    st, mat, typ, cond, hist, adt, years, low = collections.Counter(), collections.Counter(), collections.Counter(), collections.Counter(), collections.Counter(), [], [], collections.Counter()
    n = 0
    for f in glob.glob(os.path.join(ROOT, "data", "site", "nbi", "[A-Z][A-Z].json")):
        s = os.path.basename(f)[:2]
        for r in json.load(open(f, encoding="utf-8"))["rows"]:
            n += 1; st[s] += 1; mat[MAT.get(r[5], "Other")] += 1; typ[tg(r[6])] += 1; cond[r[11]] += 1; hist[r[10]] += 1
            if r[16]: adt.append(r[16])
            if r[3]: years.append(r[3])
    adt.sort(); years.sort()
    F.update(nbi=n, states=st, mat=mat, typ=typ, cond=cond, hist=hist, adt_median=adt[len(adt) // 2], adt_100k=sum(1 for a in adt if a > 100000),
             year_median=years[len(years) // 2], pre1950=sum(1 for y in years if y < 1950), pre1900=sum(1 for y in years if y < 1900))
    bp = json.load(open(os.path.join(ROOT, "data", "site", "nbi", "blueprints.json"), encoding="utf-8"))["rows"]
    F.update(bp_surveys=sum(1 for b in bp if b[3]), bp_sheets=sum(b[3] for b in bp), bp_rows=bp)
    cams = json.load(open(os.path.join(ROOT, "data", "site", "live", "webcams.json"), encoding="utf-8"))
    F.update(cams=len(cams["cams"]), cam_bridges=len(cams["by"]), cam_src=collections.Counter(c[1] for c in cams["cams"]))
    own = collections.Counter()
    for f in glob.glob(os.path.join(ROOT, "data", "site", "nbi", "[A-Z][A-Z].json")):
        for r in json.load(open(f, encoding="utf-8"))["rows"]: own[r[17]] += 1
    F["owners"] = own
    d = json.load(open(os.path.join(ROOT, "data", "site", "nbi", "DC.json"), encoding="utf-8"))
    F["example"] = next(x for x in d["rows"] if x[0] == "3300016P0000000")   # Memorial Avenue over the Potomac (Arlington Memorial Bridge)
    return F


# ------------------------------------------------------------------ the pieces of a feature
class Essay:
    def __init__(self, pics):
        self.pics, self.used, self.out = pics, set(), []

    def _src(self, f, w): return "https://commons.wikimedia.org/wiki/Special:FilePath/" + f.replace(" ", "_") + "?width=" + str(w)

    def _credit(self, name):
        page, f, credit = self.pics[name]
        return 'Photo: ' + esc(credit) + ', <a href="https://commons.wikimedia.org/wiki/File:' + esc(f.replace(" ", "_")) + '">Wikimedia Commons</a>'

    def hero(self, name, kicker, title, lead):
        page, f, credit = self.pics[name]; self.used.add(name)
        self.out.append('<div class="obe-hero"><img src="' + esc(self._src(f, 1800)) + '" alt="' + esc(name) + '"><div class="obe-hero-text"><p class="obe-kicker">' + esc(kicker) + '</p>'
                        '<h2 class="obe-title">' + esc(title) + '</h2></div><p class="obe-hero-credit"><a href="' + esc(page) + '">' + esc(name) + "</a> · " + self._credit(name) + "</p></div>")
        self.out.append('<p class="obe-lead">' + lead + "</p>")

    def fig(self, name, caption, kind="wide"):
        page, f, credit = self.pics[name]; self.used.add(name)
        return ('<figure class="obe-fig obe-' + kind + '"><a href="' + esc(page) + '"><img src="' + esc(self._src(f, 1400 if kind in ("wide", "band") else 800)) + '" alt="' + esc(name) + '" loading="lazy"></a>'
                '<figcaption><b><a href="' + esc(page) + '">' + esc(name) + "</a></b> " + esc(caption) + " <span>" + self._credit(name) + "</span></figcaption></figure>")

    def wide(self, name, caption): self.out.append(self.fig(name, caption, "wide"))
    def band(self, name, caption): self.out.append(self.fig(name, caption, "band"))
    def pair(self, a, b): self.out.append('<div class="obe-pair">' + self.fig(a[0], a[1], "half") + self.fig(b[0], b[1], "half") + "</div>")
    def mosaic(self, a, b, c):
        self.out.append('<div class="obe-mosaic">' + self.fig(a[0], a[1], "tall") + self.fig(b[0], b[1], "half") + self.fig(c[0], c[1], "half") + "</div>")
    def h(self, t): self.out.append("<h3>" + esc(t) + "</h3>")
    def p(self, t): self.out.append("<p>" + t + "</p>")
    def quote(self, t): self.out.append('<blockquote class="obe-quote"><p>' + esc(t) + "</p></blockquote>")
    def stats(self, *items): self.out.append('<div class="obe-stats">' + "".join("<div><b>" + esc(b) + "</b><span>" + s + "</span></div>" for b, s in items) + "</div>")
    # the "ways in" always close a feature, whatever is added after the main text
    def ways(self, *items): self._ways = '<ul class="obe-ways">' + "".join('<li><a href="' + esc(h) + '"><b>' + esc(b) + "</b><span>" + esc(s) + "</span></a></li>" for h, b, s in items) + "</ul>"
    def raw(self, t): self.out.append(t)

    def html(self): return '<div class="ob-essay ob-essay-page">' + "\n".join(self.out + [getattr(self, "_ways", "")]) + "</div>"


def pct(a, b): return "%.1f" % (100 * a / b) + "%"


# ------------------------------------------------------------------ the features
def world_map(E, F):
    E.hero("Rialto Bridge", "Reading the map", "Where the world's bridges are",
           "Zoom out and the bridges of the world trace the shape of human settlement: along every river, around every harbour, across every mountain road. Zoom in and each dot becomes a story. Here is how to read what you are seeing.")
    E.p("A map of bridges is really a map of obstacles that people decided to cross. Every dot is a place where a road, a railway, a canal or a footpath met water, a valley or another road, and somebody chose to build over it rather than go around. That is why bridges cluster where people cluster. A great city on a great river can have dozens of crossings within a few kilometres: Paris counts 37 over the Seine within its limits, Venice around 400 over its canals, and Hamburg is often said to have more bridges than both of them together.")
    E.p("Between the cities, bridges follow the lines of movement. Trace any river on the map and you will see a string of beads where the old roads forded it, then where later roads and railways crossed it higher, wider and straighter. Mountain railways leave dense chains of viaducts. Coastal motorways leave long causeways. The map is a record of where people have needed to go.")
    E.quote("A map of bridges is a map of obstacles that people decided to cross.")
    E.mosaic(("Pont Neuf", "in Paris: despite its name, the oldest standing bridge across the Seine, finished in 1607."),
             ("Si-o-se Pol", "in Isfahan, Iran: thirty-three arches over the Zayanderud, built in the early 1600s."),
             ("Széchenyi Chain Bridge", "in Budapest, the first permanent bridge across the Danube there, opened in 1849."))
    E.h("Why some countries look crowded")
    E.p("Some countries glow with dots and others look almost empty. That tells you as much about records as about bridges. The catalogue on this map comes from two open sources. The first is Wikidata, where libraries, heritage registers and volunteers have entered " + fmt(F["world"]) + " bridges with their locations. Countries whose heritage lists were added in bulk, such as the United Kingdom and the Czech Republic, show up densely. The second is OpenStreetMap, whose volunteers have mapped " + fmt(F["osm"]) + " more named bridges, many of them in Japan, China and South Korea, where mappers have been especially thorough.")
    E.p("So a sparse country is rarely a country without bridges. It is usually a country whose bridges have not yet been written down in open data. Every one of them can be added: a bridge entered on Wikidata or named on OpenStreetMap joins this map the next time the catalogue is rebuilt.")
    E.stats((fmt(F["total"]), "bridges on the map, from Wikidata and OpenStreetMap"), (fmt(F["countries"]), "countries and territories"),
            (fmt(F["whs"]), "bridges inside UNESCO World Heritage Sites, in dark red"))
    E.h("What the colours mean")
    E.p("Dark red dots stand inside a UNESCO World Heritage Site, from the Pont du Gard to the bridges of Prague and Florence. Rust dots are protected by a national or local heritage listing: " + fmt(F["heritage"]) + " of them in all. Gold dots, slightly larger, are the famous bridges that have their own page here, with a photograph, their story and a gallery. Grey dots are everything else in the catalogue. Zoom in further and teal dots appear: the bridges mapped by OpenStreetMap, loaded country by country as you move.")
    E.p("Click any dot for its name, its date and type where they are known, and a link to its record. Every record shows the bridge on a small map, lists the bridges nearest to it with their distance and direction, and finds the nearest bridges of the same kind, so you can wander from one to the next.")
    E.wide("Sydney Harbour Bridge", "opened in 1932: a steel arch 503 metres across, one of the dots that defines a coastline.")
    E.h("A tour in five regions")
    E.p("Europe is the densest part of the map, and its oldest. Roman bridges still stand in Spain, France and Italy. Medieval stone arches cross nearly every river from Portugal to Poland. Its capitals have bridges as famous as their cathedrals, and its mountain railways cross gorges on viaducts that still carry trains every hour.")
    E.p("East Asia holds the giants of the last thirty years. Japan crossed the Akashi Strait with a span of nearly two kilometres. China built the longest bridges on Earth to carry its high-speed railways, and the 55-kilometre Hong Kong–Zhuhai–Macau crossing, which links three cities across the Pearl River estuary with bridges, artificial islands and an undersea tunnel.")
    E.pair(("Hong Kong–Zhuhai–Macau Bridge", "opened in 2018: bridges, islands and a tunnel across the Pearl River estuary."),
           ("Kazungula Bridge", "joins Zambia and Botswana across the Zambezi, opened in 2021."))
    E.p("The Middle East keeps some of the most beautiful old bridges anywhere, such as the arcaded bridges of Isfahan, built to be sat on as much as crossed. Africa's bridges are the least recorded in open data and some of the most important: the Kazungula Bridge, opened in 2021, replaced a ferry on one of the continent's busiest trade routes. The Americas run from the stone arches of colonial Mexico to the great suspension spans of San Francisco and New York.")
    E.p('For the United States there is a second, deeper map: the <a href="map.html">U.S. bridge map</a> shows all ' + fmt(F["nbi"]) + " highway bridges from the federal inventory, each with its latest inspection.")
    E.quote("A sparse country is rarely a country without bridges. It is a country whose bridges have not been written down yet.")
    E.h("Using the map")
    E.p("Filter by country to fly straight to it. Filter by era to see only the bridges built before 1900, or only the newest. Filter by type to see the arches of a country, or its suspension bridges. Choose heritage to see only the protected ones. Use the scroll wheel after clicking the map, or the plus and minus buttons, to zoom. The map loads quickly because it draws the catalogue as points; the OpenStreetMap bridges arrive once you are close enough to read them.")
    E.ways(("world-directory.html", "Search every bridge", "by name, river, city or country"), ("world.html", "Famous bridges", "2,000 with their own pages"),
           ("history.html", "A history of bridges", "3,500 years in a timeline"), ("webcams.html", "Bridge webcams", "watch them live"))


def search_page(E, F):
    E.hero("Galata Bridge", "Finding any bridge on Earth", "Every bridge has a name somewhere",
           "Bridges are named in hundreds of languages, after rivers, saints, kings, towns and battles, and sometimes just by number. Here is how to find any one of the " + fmt(F["total"]) + " in this catalogue, even when you are not sure how it is spelled.")
    E.p("Type a few letters into the search box and it looks through every bridge at once: the " + fmt(F["world"]) + " in the catalogue, by name, by the place they stand in and by the river or road they cross, then the " + fmt(F["osm"]) + " named bridges mapped by OpenStreetMap. Accents and punctuation do not matter. Searching for pont saint benezet finds the Pont Saint-Bénézet in Avignon, and searching for koprulu finds the Köprülü bridges of Turkey.")
    E.p("Results that start with your words come first, then the best-known bridges. Each result shows where the bridge is and what it crosses, a photograph where one exists, and its inspection rating if it is a U.S. highway bridge. Choose a country to narrow the list, or leave it open to search the world.")
    E.h("A word for bridge in every language")
    E.p("It helps to know what bridges are called. In French and Welsh a bridge is a pont, in Italian and Portuguese a ponte, in Spanish a puente. German says Brücke, Dutch brug and the Scandinavian languages bro. Across the Slavic languages it is most, which is why Mostar is named after its bridge-keepers and why Prague and Belgrade are full of mosts. Hungarian says híd, Finnish silta, Turkish köprü and Arabic jisr. In Japanese, 橋 is read hashi or bashi in ordinary names and kyō in modern ones; Chinese uses 桥, qiao; Korean names big bridges 대교, daegyo.")
    E.mosaic(("Mehmed Paša Sokolović Bridge", "in Višegrad, Bosnia and Herzegovina: built in 1577 by the architect Mimar Sinan."),
             ("Erasmusbrug", "in Rotterdam: Dutch names often fuse the bridge into one word, brug."),
             ("Pont Neuf", "in Paris: the New Bridge, which is now the oldest one there."))
    E.p("Many bridge names are simply descriptions that outlived their meaning. Pont Neuf, the New Bridge, is the oldest bridge across the Seine in Paris. Ponte Vecchio and Stari Most both mean Old Bridge, and dozens of towns have one. So if a search returns many bridges with the same name, add the town or the river: ponte vecchio florence, old bridge mostar, or simply stari most herzegovina.")
    E.quote("Many bridge names are descriptions that outlived their meaning: the New Bridge in Paris is the oldest one there.")
    E.h("When names travel")
    E.p("Names move, and sometimes bridges move with them. London Bridge has been rebuilt several times on the Thames. In 1968 the City of London sold the version it was replacing, and its stone facing was shipped to Lake Havasu City in Arizona, where it was rebuilt over a canal and opened in 1971. Search for london bridge and you will find both. Search for tower bridge and you will find the one in London and the one in Sacramento.")
    E.pair(("London Bridge", "rebuilt in Lake Havasu City, Arizona, and opened in 1971: the stones of an older London Bridge."),
           ("Tower Bridge", "in London, the bascule bridge most people picture when they hear the other one's name."))
    E.p("Bridges also take new names when they are rededicated, and keep their old ones in daily use. The catalogue keeps the name its source uses, usually the official one, and searches the place and river too, so either way of asking usually finds it.")
    E.stats((fmt(F["world"]), "bridges in the catalogue, from Wikidata, with places and rivers"), (fmt(F["osm"]), "more named bridges from OpenStreetMap"),
            (fmt(F["countries"]), "countries and territories to choose from"))
    E.h("Search tips")
    E.p("Search by river when you do not know a name: thames, danube or mississippi lists the bridges that cross it. Search by town to see every crossing there. Search by type words that appear in names, such as viaduct, aqueduct or footbridge. Choose a country and leave the search empty to browse it, sorted by fame, by name, by age or by length. Filters for era, type and heritage narrow any list.")
    E.p('For United States highway bridges there is a second, more detailed tool. The federal inventory names bridges by the road they carry and the feature they cross, not by their famous names, so it lives in its own <a href="directory.html">U.S. directory</a>, where you can choose a state and search every one of its bridges by road, river, county or structure number.')
    E.wide("Széchenyi Chain Bridge", "in Budapest: search chain bridge and you will find it, its namesakes, and the bridges it inspired.")
    E.h("Where the names come from")
    E.p("Every name in the catalogue comes from an open source and links back to it. Bridges from Wikidata carry a Q number and open on a record page with their facts, a photo gallery and the bridges around them. Bridges from OpenStreetMap carry the way or relation number they were mapped as, with a link to improve them there. If a name is wrong or missing, fix it at the source and it will be corrected here when the catalogue is rebuilt. That is how open data gets better: one bridge at a time.")
    E.quote("If a name is wrong, fix it at the source. That is how open data gets better: one bridge at a time.")
    E.ways(("world-map.html", "The world map", "browse by place instead"), ("world.html", "Famous bridges", "the best-known 2,000"),
           ("directory.html", "U.S. directory", "every American highway bridge"), ("about.html", "About the data", "where it all comes from"))


def famous_world(E, F):
    E.hero("Tower Bridge", "What makes a bridge famous", "The bridges the world remembers",
           "There are hundreds of thousands of bridges in this catalogue. A few thousand are famous. Some are the longest or tallest of their kind, some the most beautiful, some the oldest, and some are famous because of what happened on them.")
    E.p("These are the " + fmt(F["pages"]) + " best-known bridges outside the United States, each with its own page: a photograph, the opening of its Wikipedia article, its facts, a map, a gallery and the bridges around it. They were chosen by a simple measure of fame, how many language editions of Wikipedia have an article about them, which favours bridges that people in many countries have heard of. What follows is a short guide to why bridges become famous.")
    E.h("Records")
    E.p("The simplest kind of fame is a number. Bridges compete on span, length and height, and every record holder becomes a landmark. The Akashi Kaikyō Bridge in Japan held the record for the longest span for twenty-four years. The 1915 Çanakkale Bridge in Turkey holds it now, at 2,023 metres. The Millau Viaduct in France is the tallest bridge structure on Earth, and the Danyang–Kunshan Grand Bridge in China the longest bridge of all.")
    E.wide("Millau Viaduct", "rises above the valley of the Tarn: its tallest mast is 343 metres high.")
    E.h("Beauty and place")
    E.p("Other bridges are famous because they belong to a city's face. Tower Bridge is London's emblem. The Charles Bridge is a promenade through Prague's history, lined with baroque statues. Paris has the gilded Pont Alexandre III and the Pont des Arts. Venice has the Rialto and the Bridge of Sighs. These bridges are loved less as engineering than as places, and many have been painted and photographed more than any building near them.")
    E.mosaic(("Pont Alexandre III", "in Paris, opened for the World's Fair of 1900, all gilded statues and lamps."),
             ("Bridge of Sighs", "in Venice, linking the Doge's Palace to the prisons, finished in 1600."),
             ("Pulteney Bridge", "in Bath, one of the few bridges in the world still lined with shops on both sides."))
    E.quote("Some bridges are loved less as engineering than as places.")
    E.h("Firsts")
    E.p("Engineers remember the bridges that did something for the first time. The Iron Bridge in Shropshire, the first major bridge of cast iron. The Menai Suspension Bridge, the first great suspension span. The Vizcaya Bridge near Bilbao, opened in 1893, the first transporter bridge: a gondola hung from a high girder carries cars and people across the river so tall ships can pass. It is still working, and it is a World Heritage Site.")
    E.pair(("Vizcaya Bridge", "near Bilbao, 1893: a gondola carries traffic across the river beneath a high steel girder."),
           ("Pontcysyllte Aqueduct", "in Wales: Thomas Telford's iron trough carries a canal 38 metres above the River Dee."))
    E.p("Thomas Telford's Pontcysyllte Aqueduct in Wales, finished in 1805, carries a canal in an iron trough 38 metres above a river: boats float through the sky. The Landwasser Viaduct in Switzerland sends the trains of the Rhaetian Railway straight into a tunnel in a cliff face. Both are World Heritage Sites now, and both still work every day.")
    E.h("History")
    E.p("Some bridges are famous for what happened on them. The Glienicke Bridge between Berlin and Potsdam, on the border during the Cold War, was where East and West exchanged captured agents, which is why it is remembered as the Bridge of Spies. The Stari Most in Mostar, destroyed in 1993 during the war in Bosnia, was rebuilt stone by stone with the original methods and reopened in 2004, a symbol of a town putting itself back together. The Bosphorus Bridge in Istanbul, opened in 1973, was the first bridge to join Europe and Asia across the strait.")
    E.wide("Glienicke Bridge", "between Berlin and Potsdam: the border crossing where captured agents were exchanged during the Cold War.")
    E.quote("A bridge can be a symbol of a town putting itself back together.")
    E.stats((fmt(F["pages"]), "famous bridges abroad with their own page"), (fmt(F["whs"]), "bridges inside UNESCO World Heritage Sites"),
            (fmt(F["us_featured"]), "more famous bridges in the United States"))
    E.h("Finding your way through them")
    E.p("Filter the list below by country, era, type or heritage status, or search it by name. Every page links to the bridge's record, which shows the weather and the river at the bridge right now, a gallery of photographs, its blueprints where any are on file, and the nearest bridges and the ones most like it. For the famous bridges of the United States, see <a href=\"bridges.html\">famous American bridges</a>.")
    E.ways(("world-map.html", "The world map", "see them all in place"), ("history.html", "A history of bridges", "how we got here"),
           ("world-directory.html", "Search every bridge", "beyond the famous ones"), ("webcams.html", "Bridge webcams", "watch some of them live"))


def us_map(E, F):
    st = F["states"]; top = st.most_common(6)
    names = {"TX": "Texas", "IL": "Illinois", "OH": "Ohio", "CA": "California", "KS": "Kansas", "MO": "Missouri", "DC": "the District of Columbia"}
    E.hero("Mackinac Bridge", "America's bridges, state by state", "Every highway bridge in the United States",
           "This map shows every bridge on America's public roads: " + fmt(F["nbi"]) + " of them, from interstate spans to farm-road culverts, each one inspected and rated. Here is what is on it, and how to read it.")
    E.p("The federal government keeps a record of every bridge on a public road in the United States that is longer than 20 feet, about 6 metres. It is called the National Bridge Inventory, and the states update it every year from their inspections. It counts the famous bridges and the forgotten ones alike: the interstate interchange, the county-road culvert over a creek, the city overpass. Together they hold up the road network of the whole country.")
    E.p("From far away, the map shows each state as a bubble sized by its bridges. Zoom in, or click a state, and every bridge appears as a dot. Click a dot for its record: what it carries and crosses, when it was built, its design and material, its length and traffic, and its latest inspection.")
    E.stats((fmt(F["nbi"]), "highway bridges in the inventory"), (fmt(top[0][1]), "in Texas, more than any other state"),
            (str(F["year_median"]), "the year the typical bridge was built"))
    E.h("Where the bridges are")
    E.p("Texas has the most by far, " + fmt(top[0][1]) + ", more than twice as many as any other state: it has more road than anywhere else, crossing thousands of creeks and draws, and some of the country's busiest interchanges. Then come " + ", ".join(names[s] + " (" + fmt(c) + ")" for s, c in top[1:5]) + ". The plains states have far more bridges than their populations suggest, because their grids of section-line roads cross every stream. At the other end, Delaware has " + fmt(st["DE"]) + ", Rhode Island " + fmt(st["RI"]) + " and the District of Columbia " + fmt(st["DC"]) + ".")
    E.wide("Lake Pontchartrain Causeway", "in Louisiana: two parallel bridges nearly 39 kilometres long across open water.")
    E.h("How old they are")
    E.p("Half of America's highway bridges were built before " + str(F["year_median"]) + ". The great wave came with the Interstate Highway System, from the late 1950s into the 1970s, when tens of thousands of overpasses and river crossings were built in a few decades. Those bridges are now fifty or sixty years old, which is why so many are being repaired or replaced. " + fmt(F["pre1950"]) + " bridges still in use were built before 1950, and " + fmt(F["pre1900"]) + " before 1900. The oldest of all, the Frankford Avenue Bridge in Philadelphia, a stone arch over Pennypack Creek, dates from 1697.")
    E.quote("Half of America's highway bridges were built before " + str(F["year_median"]) + ", and the great wave came with the Interstates.")
    E.h("What they are made of")
    mat, n = F["mat"], F["nbi"]
    E.p("Concrete is the backbone: " + pct(mat["Concrete"], n) + " of the bridges are reinforced concrete and another " + pct(mat["Prestressed concrete"], n) + " prestressed concrete, which is squeezed by tensioned steel tendons so it can span farther. Steel makes up " + pct(mat["Steel"], n) + ", wood " + pct(mat["Wood"], n) + " and stone masonry just " + pct(mat["Masonry"], n) + ". Most are simple beam or girder bridges and culverts, the workhorses of any road system; trusses, arches, suspension and cable-stayed bridges are the rare, memorable few.")
    E.mosaic(("Seven Mile Bridge", "in the Florida Keys: concrete spans hopping between islands."),
             ("New River Gorge Bridge", "in West Virginia: a steel arch high above the gorge, finished in 1977."),
             ("Royal Gorge Bridge", "in Colorado: a suspension bridge strung across a canyon nearly 300 metres deep."))
    E.h("What the colours mean")
    E.p("On the map, rust dots are bridges listed on the National Register of Historic Places, orange ones are eligible for it, and amber ones possibly eligible, as reported by each state. Gold dots are the famous bridges with their own pages here. Purple dots, when you turn them on, are the bridges documented by the Historic American Engineering Record, whose measured drawings you can browse in the <a href=\"blueprints.html\">blueprints</a>. Every other bridge is blue.")
    E.p("Filter by era, by type and by historic status to see a state differently: the iron trusses of Pennsylvania, the covered bridges of Indiana, the stone arches of New England, or every bridge built before 1900 in one view.")
    E.h("The traffic they carry")
    E.p("The typical American bridge carries " + fmt(F["adt_median"]) + " vehicles a day: a country road, a quiet crossing. A few carry staggering loads. " + fmt(F["adt_100k"]) + " carry more than 100,000 vehicles a day, mostly urban interstate bridges and the great river crossings of New York, Los Angeles, Chicago and Houston. Each record shows the average daily traffic the state last counted, and the directory can sort a state's bridges busiest first.")
    E.pair(("Sunshine Skyway Bridge", "across Tampa Bay, a cable-stayed span opened in 1987."),
           ("George Washington Bridge", "between Manhattan and New Jersey, one of the busiest bridges in the world."))
    E.quote("The typical American bridge carries " + fmt(F["adt_median"]) + " vehicles a day. A few carry more than a hundred thousand.")
    E.p('Every bridge on this map has its latest inspection, too: see the <a href="directory.html">U.S. directory</a> to sort any state by condition, and read how the ratings work on any bridge\'s record.')
    E.ways(("directory.html", "U.S. directory", "every bridge in a state"), ("bridges.html", "Famous American bridges", "2,000 with their own pages"),
           ("historic.html", "Historic bridges", "listed, eligible and documented"), ("world-map.html", "The world map", "and everywhere else"))


def us_directory(E, F):
    c, n, typ = F["cond"], F["nbi"], F["typ"]
    E.hero("Smithfield Street Bridge", "How to read a bridge record", "Behind every bridge, a record",
           "Every bridge in this directory has a record kept by its state and reported to the Federal Highway Administration every year. Here is what each part of it means, from the structure number to the inspection ratings.")
    E.p("Choose a state above and the directory loads every one of its bridges, searchable by road, river, county or structure number, and filterable by era, type, material, condition and historic status. Open any bridge and you get its full record. The records can look cryptic at first: abbreviated road names, numbered ratings, codes for materials and owners. They are, however, the most complete public description of a country's bridges anywhere in the world.")
    E.h("Names and numbers")
    E.p("Federal records do not use famous names. Each bridge is identified by a structure number, unique within its state, and described by the road it carries and the feature it crosses, as the inspectors write them: Sr 3009 over Shermans Creek, I 95 over Pennypack Crk. Abbreviations are common: Crk for creek, Rd for road, Sr for state route, Br for branch. The directory names each bridge that way, and where a bridge is also famous, links to its own page.")
    E.p("The year built is the year the bridge first opened. If the record shows a year reconstructed, the bridge was substantially rebuilt then, often with a new deck or widened lanes, and the rest of the record describes the bridge as it is now.")
    E.mosaic(("Bollman Truss Railroad Bridge", "in Savage, Maryland: an iron truss of 1869, the last of its design."),
             ("Roseman Covered Bridge", "in Madison County, Iowa: a timber bridge under its own roof."),
             ("Carrollton Viaduct", "in Baltimore, a stone railway arch built in 1829 and still carrying trains."))
    E.h("Design and material")
    E.p("Each record says what the bridge is made of and how it carries its load. Most are beam or girder bridges, " + pct(typ["Beam or girder"], n) + " of the total: slabs, steel stringers or concrete girders laid across piers. Culverts make up " + pct(typ["Culvert"], n) + ", boxes or pipes that let water pass under a road. Trusses (" + pct(typ["Truss"], n) + ") and arches (" + pct(typ["Arch"], n) + ") are much rarer, and suspension and cable-stayed bridges rarest of all, a few hundred across the whole country.")
    E.h("The inspection")
    E.p("Most American highway bridges are inspected at least every two years; some in good condition every four, and some that need watching every year. The inspector rates the main parts of the bridge on a scale from 9, excellent, to 0, failed: the deck you drive on, the superstructure that carries it, and the substructure of piers and abutments that holds everything up. A culvert gets one rating of its own.")
    E.stats((pct(c["G"], n), "of bridges in good condition: every main part rated 7 or better"), (pct(c["F"], n), "in fair condition: the weakest part rated 5 or 6"),
            (pct(c["P"], n), "in poor condition: a main part rated 4 or lower"))
    E.p("The overall condition shown first on every result comes from those ratings, as the Federal Highway Administration defines it: good if the lowest of them is 7 or more, fair if it is 5 or 6, poor if it is 4 or less. The badge shows that lowest rating too, so a Fair 6 and a Fair 5 are easy to tell apart.")
    E.quote("A poor rating does not mean a bridge is unsafe. It means it needs major repair or replacement.")
    E.p("A poor rating does not mean a bridge is unsafe. Bridges that are unsafe are closed, or posted for lighter loads. A poor rating means one of the main parts has advanced deterioration and the bridge needs major repair or replacement. Ratings of 2 or less are critical, and those bridges are closed or watched closely. The record also shows the date of the latest inspection; an old date usually means a longer inspection cycle, not neglect.")
    E.wide("11 foot 8 Bridge", "in Durham, North Carolina: a railway trestle famous for the box trucks that misjudged its height, raised in 2019.")
    E.h("Traffic, lanes and owners")
    E.p("The record lists how many vehicles cross on an average day, from the state's latest count, and how many lanes the bridge carries. It names the owner: most bridges belong to state highway agencies, counties or cities, and some to railroads, toll authorities, the National Park Service or the Corps of Engineers. Toll bridges are marked. Coordinates place the bridge on the map beside its neighbours.")
    E.h("Getting the most from the directory")
    E.p("Sort any state by worst condition to see where the repairs are waiting, or by oldest first to find the survivors of the nineteenth century. Filter by type to see only trusses or only arches, by material to find the last timber bridges, by historic status to find the ones on the National Register. Turn on only bridges with blueprints to find the ones the Historic American Engineering Record has drawn. Every record shows the bridges nearest to it and the nearest ones of the same type, the weather and the river right now, and webcams where any watch the bridge.")
    E.pair(("Rainbow Bridge", "a graceful concrete arch: filter by type to find a state's arches."),
           ("Brown Covered Bridge", "in Vermont: filter by material for the last timber bridges."))
    E.ways(("map.html", "U.S. map", "see a state's bridges in place"), ("historic.html", "Historic bridges", "the listed and the eligible"),
           ("blueprints.html", "Blueprints", "measured drawings"), ("bridges.html", "Famous American bridges", "the best-known 2,000"))


def famous_us(E, F):
    E.hero("Golden Gate Bridge", "America's famous bridges", "Covered bridges to cable giants",
           "America built some of the most important bridges in history and some of the most loved. These are the " + fmt(F["us_featured"]) + " best-known, each with its own page. Here is a short guide to what makes them special.")
    E.p("The bridges below were chosen by how widely they are known and documented, which brings together icons like the Golden Gate and Brooklyn bridges with hundreds of covered bridges, iron trusses and stone arches that their towns are proud of. Each page has a photograph, the opening of its Wikipedia article, its facts and, where it carries a public road, its latest federal inspection. Filter by state, era, type or historic status, or search by name.")
    E.h("Covered bridges")
    E.p("The covered bridge is America's most beloved bridge. The roof is not decoration: it keeps the rain off the timber trusses inside, so a covered bridge can last for well over a century where an open wooden bridge would rot in a few decades. Thousands were built in the nineteenth century, and several hundred survive, many in Pennsylvania, Ohio, Indiana, Vermont and Oregon. Madison County, Iowa, made its bridges famous around the world. The Cornish–Windsor Covered Bridge between New Hampshire and Vermont is often called the longest covered bridge in the United States.")
    E.mosaic(("Roseman Covered Bridge", "in Madison County, Iowa, built in 1883."),
             ("Cornish–Windsor Covered Bridge", "across the Connecticut River between New Hampshire and Vermont."),
             ("Cataract Falls Covered Bridge", "in Indiana, beside the falls it is named for."))
    E.quote("The roof of a covered bridge is not decoration. It keeps the rain off the timber, so the bridge can last a century.")
    E.h("Iron and wire")
    E.p("The nineteenth century turned America into the world's laboratory of bridges. Iron trusses spread with the railways. Wendel Bollman's patented truss of 1869 survives at Savage, Maryland, the last of its design. Pittsburgh's Smithfield Street Bridge of 1883 has rare lens-shaped trusses. James Eads crossed the Mississippi at St. Louis in 1874 with the first great steel arches.")
    E.p("John Roebling made wire into a material for bridges. His Delaware Aqueduct of 1848, which carried a canal across the river, is the oldest wire suspension bridge still standing in the United States. His Cincinnati bridge of 1866, now named for him, was the longest suspension bridge in the world when it opened, and the rehearsal for the Brooklyn Bridge, which his son Washington and Washington's wife Emily Warren Roebling finished in 1883.")
    E.pair(("John A. Roebling Suspension Bridge", "over the Ohio at Cincinnati, opened in 1866."),
           ("Brooklyn Bridge", "finished in 1883 after fourteen years of work."))
    E.h("The great spans")
    E.p("In the twentieth century American engineers took suspension bridges past a kilometre. The George Washington Bridge of 1931 nearly doubled the record. The Golden Gate of 1937 became the most photographed bridge on Earth, its color chosen to stand out in fog. Michigan's Mackinac Bridge, opened in 1957, joined the state's two peninsulas across a strait where ferries had struggled with winter ice. The Verrazzano-Narrows Bridge of 1964 took the world record, at 1,298 metres.")
    E.wide("Mackinac Bridge", "joins Michigan's two peninsulas: opened in 1957 across the Straits of Mackinac.")
    E.h("Concrete and canyons")
    E.p("Some of America's most beautiful bridges are concrete. California's Bixby Creek Bridge of 1932 leaps a canyon on the Big Sur coast in a single arch. On the Oregon coast, the engineer Conde McCullough designed a string of graceful arch bridges in the 1920s and 1930s that are still admired. The steel New River Gorge Bridge in West Virginia, finished in 1977, was the longest single-span arch in the world when it opened, and the Mike O'Callaghan–Pat Tillman Memorial Bridge of 2010 crosses the Colorado River beside the Hoover Dam in a concrete and steel arch high above the canyon.")
    E.pair(("Bixby Creek Bridge", "on the Big Sur coast of California, a single concrete arch built in 1932."),
           ("New River Gorge Bridge", "in West Virginia, a steel arch finished in 1977."))
    E.h("Bridges in history")
    E.p("Some American bridges are famous for what happened on them. On 7 March 1965, civil rights marchers crossing the Edmund Pettus Bridge in Selma, Alabama, on their way to Montgomery were attacked by state troopers. The day became known as Bloody Sunday, and the march that followed helped bring about the Voting Rights Act. The bridge is a National Historic Landmark.")
    E.wide("Edmund Pettus Bridge", "in Selma, Alabama: the bridge of Bloody Sunday, 7 March 1965.")
    E.quote("Some bridges are famous for what happened on them.")
    E.stats((fmt(F["us_featured"]), "famous American bridges with their own page"), (fmt(F["hist"][1]), "highway bridges listed on the National Register"),
            (fmt(F["nbi"]), "highway bridges in all, in the U.S. directory"))
    E.ways(("map.html", "U.S. map", "every highway bridge"), ("historic.html", "Historic bridges", "listed and eligible"),
           ("world.html", "Famous bridges of the world", "2,000 more abroad"), ("blueprints.html", "Blueprints", "measured drawings"))


def historic(E, F):
    h = F["hist"]
    E.hero("Starrucca Viaduct", "Historic bridges", "Bridges worth keeping",
           "Every state reports whether each of its bridges is historic. " + fmt(h[1] + h[2] + h[3]) + " are listed on the National Register of Historic Places, eligible for it, or possibly eligible. Many more have already gone. Here is what makes a bridge historic, and why so many are disappearing.")
    E.p("The National Register of Historic Places is the official list of buildings, structures and sites in the United States considered worthy of preservation. For bridges, each state's inventory records whether a bridge is listed on it (" + fmt(h[1]) + " are), has been found eligible (" + fmt(h[2]) + "), or might be (" + fmt(h[3]) + "). The map above shows them in rust, orange and amber.")
    E.h("What makes a bridge historic")
    E.p("A bridge can be historic for its engineering: an early or rare design, an unusual material, the work of an important builder. It can be historic for its role: the first crossing of a river, a bridge on a famous road such as the National Road or Route 66, a bridge at the center of an event. And it can be historic simply because it is one of the last of its kind, the survivor of a type that once crossed every county in the country.")
    E.mosaic(("Casselman Bridge", "in Maryland: a stone arch of 1813 on the National Road, once the longest of its kind in the country."),
             ("Wheeling Suspension Bridge", "over the Ohio River in West Virginia, first opened in 1849."),
             ("Thomas Viaduct", "near Baltimore: a curving stone railway viaduct of 1835, still in service."))
    E.quote("Some bridges are historic simply because they are the last of their kind.")
    E.h("Why they disappear")
    E.p("Old bridges were built for lighter, narrower and slower traffic. A nineteenth-century truss may be one lane wide, rated for a fraction of today's truck weights, and expensive to strengthen. When the inspection ratings fall, the cheapest answer is usually a new bridge, and the old one is demolished. Metal truss bridges, which once crossed thousands of rivers, have been disappearing especially fast.")
    E.p("Federal law slows that down. Before federal money can be used to replace a historic bridge, the agencies involved must consider its historic value and look for alternatives, such as rehabilitating it, keeping it beside the new bridge for walkers and cyclists, or offering it to anyone who will move and maintain it. Many trusses have found second lives that way, in parks and on trails, sometimes far from where they were built.")
    E.wide("Old Blenheim Bridge", "in New York: one of the longest single-span covered bridges in the world, lost to the floods of Tropical Storm Irene in 2011.")
    E.h("Drawn before they go")
    E.p("When a historic bridge cannot be saved, it is often documented first. The Historic American Engineering Record, founded in 1969 by the National Park Service with the American Society of Civil Engineers and the Library of Congress, produces measured drawings, large-format photographs and written histories of structures like these. Its archive at the Library of Congress is public domain. This site gathers " + fmt(F["bp_sheets"]) + " sheets of its bridge drawings, for " + fmt(F["bp_surveys"]) + " bridges, many of which no longer stand.")
    E.stats((fmt(h[1]), "highway bridges listed on the National Register"), (fmt(h[2]), "eligible for it"), (fmt(F["bp_surveys"]), "bridges with measured drawings on file"))
    E.h("Finding them")
    E.p('Use the map\'s historic status filter to see the listed and eligible bridges of any state, or the <a href="directory.html">U.S. directory</a> to list them, oldest first. Every record shows the bridge\'s condition, so you can see which historic bridges are in trouble. The <a href="blueprints.html">blueprints</a> page lists every surveyed bridge with drawings, and the famous historic bridges have their own pages with photographs and their stories.')
    E.pair(("Bollman Truss Railroad Bridge", "in Savage, Maryland: the last of its design, a National Historic Landmark."),
           ("Kinzua Bridge", "in Pennsylvania: a railway viaduct partly toppled by a tornado in 2003, its remains now a state park."))
    E.quote("When a historic bridge cannot be saved, it is drawn first.")
    E.ways(("blueprints.html", "Blueprints", "the measured drawings"), ("map.html", "U.S. map", "filter by historic status"),
           ("history.html", "A history of bridges", "the wider story"), ("bridges.html", "Famous American bridges", "with photographs"))


def blueprints(E, F):
    bp = F["bp_rows"]
    sheet = lambda b, k: b[4] + ("0000" + str(k))[-5:] + "v.jpg"
    E.hero("Eads Bridge", "How to read a measured drawing", "The blueprints of American bridges",
           "These are the measured drawings of " + fmt(F["bp_surveys"]) + " American bridges, " + fmt(F["bp_sheets"]) + " sheets in all, made by the Historic American Engineering Record and kept at the Library of Congress. They are some of the most beautiful technical drawings ever made, and they are free for anyone to use.")
    E.p("A measured drawing is not a design for something to be built. It is the opposite: a careful record of something that already exists, made by measuring the real structure. Teams of architects, engineers and students climb over the bridge with tapes and instruments, photograph it, study its original plans where any survive, and draw it to scale, sheet by sheet, to the standard of construction drawings.")
    E.h("Where they come from")
    E.p("The Historic American Buildings Survey began in 1933, during the Depression, to employ out-of-work architects in recording the country's historic buildings. In 1969 the National Park Service, the American Society of Civil Engineers and the Library of Congress started its sister program, the Historic American Engineering Record, to do the same for bridges, mills, dams, canals and machines. Its drawings are made to last five hundred years, on archival materials, and the Library of Congress publishes them online in the public domain.")
    big = bp[0]
    E.raw('<figure class="obe-fig obe-wide obe-sheet"><a href="https://www.loc.gov/item/' + esc(big[0]) + '/"><img src="' + esc(sheet(big, 1)) + '" alt="' + esc(big[1].split(",")[0]) + ', sheet 1" loading="lazy"></a>'
          '<figcaption><b>' + esc(big[1].split(",")[0]) + "</b> " + esc(big[2]) + ", sheet 1 of " + str(big[3]) + ". <span>Historic American Engineering Record, Library of Congress (public domain)</span></figcaption></figure>")
    E.quote("A measured drawing is not a design for something to be built. It is a record of something that already exists.")
    E.h("Reading a set of sheets")
    E.p("A survey usually opens with a title sheet: the bridge's name, its location on a map, a short history and often a perspective view. Then come the elevations, side views drawn as if you stood level with the bridge and looked straight at it, and the plans, views from directly above. Sections cut through the structure to show what is inside, such as the deck, the floor beams and the shape of the girders. Detail sheets enlarge the joints, bearings, rivets, castings and connections at a much larger scale.")
    E.p("Every sheet carries a scale bar, so you can measure anything on it, a north arrow on plans, and a title block in the corner with the survey number, the sheet number and the names of the people who drew it. The survey number, such as HAER DC-7, is how the Library of Congress catalogues the whole set.")
    E.h("Telling trusses apart")
    E.p("The drawings make it easy to recognise the classic truss designs that once crossed every American river. In a Pratt truss, the diagonals slope down toward the middle of the span, and they are pulled in tension while the verticals are squeezed. In a Howe truss it is the other way round, diagonals sloping out toward the ends, a design suited to timber. A Warren truss has no verticals at all, just a row of triangles alternating up and down. A Parker truss is a Pratt with a curved top chord. Once you can see them in a drawing, you will see them from every road.")
    if len(bp) > 3:
        a, b = bp[1], bp[3]
        E.raw('<div class="obe-pair">' + "".join('<figure class="obe-fig obe-half obe-sheet"><a href="https://www.loc.gov/item/' + esc(x[0]) + '/"><img src="' + esc(sheet(x, 2)) + '" alt="' + esc(x[1].split(",")[0]) + ', sheet 2" loading="lazy"></a>'
              '<figcaption><b>' + esc(x[1].split(",")[0]) + "</b> " + esc(x[2]) + ", sheet 2 of " + str(x[3]) + ". <span>HAER, Library of Congress (public domain)</span></figcaption></figure>" for x in (a, b)) + "</div>")
    E.stats((fmt(F["bp_surveys"]), "bridges with measured drawings on file"), (fmt(F["bp_sheets"]), "drawing sheets, every one public domain"), ("1969", "the year the Engineering Record began"))
    E.h("Using them")
    E.p("Tap any bridge below to page through its sheets at full size. Each card links to the complete survey at the Library of Congress, where every sheet can be downloaded as a very large TIFF, along with the survey's photographs and written history. Where the bridge still stands, its card also links to its record here, with its latest inspection. Search by bridge name, river, county or survey number, or choose a state.")
    E.p("Because the drawings are in the public domain, you can print them, frame them, use them in teaching or build models from them. Many of these bridges have since been replaced: for them, the drawings are the record.")
    E.pair(("Kinzua Bridge", "in Pennsylvania, documented before and after the tornado of 2003."),
           ("Bollman Truss Railroad Bridge", "in Maryland, the last of its design, drawn in detail."))
    E.quote("Many of these bridges have since been replaced. For them, the drawings are the record.")
    E.ways(("historic.html", "Historic bridges", "the listed and eligible"), ("directory.html", "U.S. directory", "filter for bridges with blueprints"),
           ("history.html", "A history of bridges", "how each type stands up"), ("map.html", "U.S. map", "turn on HAER surveys"))


def webcams(E, F):
    src = F["cam_src"]
    E.hero("Queensboro Bridge", "Watching bridges live", "Bridge webcams",
           "Right now, " + fmt(F["cams"]) + " cameras are watching " + fmt(F["cam_bridges"]) + " bridges. Their pictures come straight from the cameras' own servers, refreshed every minute. Here is what they show, where they come from, and what to look for.")
    E.p("Most of these cameras belong to the agencies that run the roads. Traffic engineers watch them to spot crashes, stalled cars and weather, and they publish the pictures so that drivers can check their route before they leave. They are not built for beauty, but they show bridges as nobody else does: at rush hour, at midnight, in fog, in snow, every minute of every day.")
    E.h("Where they come from")
    E.p("California's Department of Transportation, Caltrans, publishes " + fmt(src["Caltrans"]) + " of the cameras here, including a dozen on the Bay Bridge between San Francisco and Oakland and a chain along the San Mateo Bridge, which runs for about eleven kilometres across the bay. New York City's Department of Transportation publishes " + fmt(src["NYC DOT"]) + ", among them dozens on the East River bridges: the Brooklyn Bridge alone has more than thirty, on its roadways, towers and walkway. Other bridges around the world, from Norway to Croatia, run webcams of their own, which open on their own pages.")
    E.mosaic(("Queensboro Bridge", "between Manhattan and Queens: about twenty cameras watch its roadways."),
             ("Williamsburg Bridge", "across the East River, watched from both shores and midspan."),
             ("San Mateo–Hayward Bridge", "across San Francisco Bay, with cameras along its whole length."))
    E.quote("Traffic cameras are not built for beauty, but they show bridges as nobody else does: every minute of every day.")
    E.h("What to look for")
    E.p("Watch the East River bridges at the start and end of the working day, when the traffic turns solid and then melts away. Watch the San Francisco Bay crossings on a summer morning, when the fog pours in from the Pacific and swallows the roadways. Watch any of them in a storm. On bridge pages, the camera pictures sit beside the weather at the bridge, its wind and gusts, and the level of the river below, so you can see what the numbers mean.")
    E.p("Lift and bascule bridges are the most fun to catch. When a ship needs to pass, traffic stops, gates come down and the span rises. Several bridges with their own webcams are movable, and the bridge pages link to them.")
    E.pair(("Aerial Lift Bridge", "in Duluth, Minnesota: its span rises for the ships of Lake Superior."),
           ("Manhattan Bridge", "carries subway trains and traffic across the East River."))
    E.h("How the pictures work")
    E.p("Each picture is loaded by your browser directly from the camera operator's server and refreshed every minute while the page is open; the refreshing pauses when the tab is hidden. Only Bridges does not store or copy the pictures. Traffic cameras are low-resolution by design and look at the roadway, so they do not identify people or plates. If a camera goes offline, its picture simply stops updating until the operator brings it back.")
    E.stats((fmt(F["cams"]), "webcams watching bridges"), (fmt(F["cam_bridges"]), "bridges with at least one camera"), ("60 s", "between refreshes of every picture"))
    E.h("The missing ones")
    E.p("Some of the most famous bridges have no camera here. The Golden Gate Bridge, for one, is run by its own district, which does not publish an open feed, and most states other than California and New York ask developers to register for a key before using their cameras. If you run a bridge with a public webcam, add its page to the bridge's entry on Wikidata (the property is webcam page URL) or tag it on OpenStreetMap, and it will appear here the next time the list is rebuilt.")
    E.quote("If you run a bridge with a public webcam, add it to Wikidata or OpenStreetMap, and it will appear here.")
    E.ways(("world-map.html", "The world map", "find a bridge near you"), ("bridges.html", "Famous American bridges", "with their pages"),
           ("directory.html", "U.S. directory", "every highway bridge"), ("history.html", "A history of bridges", "how they stand up"))


# ------------------------------------------------------------------ further sections, added after each feature's main text
def more_world_map(E, F):
    E.h("Patterns in time")
    E.p("Use the era filter and the map changes character. Choose before 1900 and Europe lights up, with a scattering along the old trade routes of the Middle East and the colonial roads of the Americas. Choose 1990 and later and the weight shifts east: the coasts of China, the island chains of Japan and Korea, the new motorways of Turkey and the Gulf. The map is not just where bridges are, but when each part of the world decided to cross its rivers.")
    E.p("Choose a type and other patterns appear. Suspension bridges gather where wide water meets wealth: estuaries, straits and harbour cities. Covered bridges cluster in a handful of places, above all in the northeastern United States, Switzerland and Germany. Aqueducts follow the old Roman provinces and the canal age of Britain and France. Each filter is a different history of the same planet.")


def more_search(E, F):
    E.h("Bridges with more than one name")
    E.p("Bridges are renamed more often than you might think. The Bosphorus Bridge in Istanbul was renamed the 15 July Martyrs Bridge in 2016. New York's Triborough Bridge became the Robert F. Kennedy Bridge in 2008, though many New Yorkers still call it by its old name. The Tappan Zee Bridge across the Hudson was replaced in 2018 by a new bridge named for Governor Mario M. Cuomo. Bridges also keep separate names in each language: Brussels has French and Dutch names for many of its bridges, and Montreal's and Helsinki's appear in two languages too.")
    E.p("The search looks at the name each source uses, the place the bridge stands in and what it crosses, so you can usually find a bridge by whichever name you know. If one name finds nothing, try the river, or the town.")


def more_world(E, F):
    E.h("Bridges made for walking")
    E.p("Some of the newest famous bridges are for people on foot. The Gateshead Millennium Bridge, opened in 2001 across the Tyne, tilts its whole arch like a slowly blinking eye to let boats pass beneath. The Helix Bridge in Singapore, opened in 2010, wraps its walkway in a steel double helix. In China, the glass-floored bridge at Zhangjiajie, opened in 2016, hangs walkers high above a canyon on a transparent deck.")
    E.pair(("Gateshead Millennium Bridge", "over the Tyne: its arch tilts to let ships through."), ("The Helix Bridge", "in Singapore, a walkway wrapped in a steel double helix."))
    E.h("Water over water")
    E.p("Canal bridges are a special kind of wonder: water carried over water. The Magdeburg Water Bridge in Germany, opened in 2003, carries the Mittelland Canal over the Elbe so barges can cross the river without locks or tide. At 918 metres it is the longest navigable aqueduct in the world. Seen from the river below, a ship crossing it seems to sail across the sky.")


def more_us_map(E, F):
    o, n = F["owners"], F["nbi"]
    E.h("Who owns America's bridges")
    E.p("Most people assume bridges belong to the state, and many do: " + pct(o["01"], n) + " are owned by state highway agencies. But " + pct(o["02"], n) + " belong to counties, and cities and towns own another " + pct(o["03"] + o["04"], n) + ". That matters, because counties and small towns maintain huge numbers of bridges on small budgets, which is why rural bridges are so often the oldest and the ones waiting longest for repair. Toll authorities, the U.S. Forest Service, the National Park Service and railroads own the rest.")
    E.p("Each record on the map names its owner, so you can see who is responsible for the bridge you cross every day, and whom to ask about it.")


def more_us_directory(E, F):
    r = F["example"]
    E.h("One record, line by line")
    E.p("Take a real example: structure " + esc(r[0]) + " in the District of Columbia. It carries " + esc(r[13]) + " over the George Washington Memorial Parkway and the Potomac River, " + esc(r[15].lower()) + ". It was built in " + str(r[3]) + " and reconstructed in " + str(r[4]) + ". Its main design is steel stringers or multi-beams, " + fmt(int(r[7])) + " metres long in " + str(r[9]) + " spans, the longest " + str(r[8]) + " metres. It carries " + str(r[18]) + " lanes and about " + fmt(r[16]) + " vehicles a day, and it belongs to the National Park Service.")
    E.p("Its last inspection was in " + esc(r[19]) + ", when the deck, superstructure and substructure were each rated " + esc(r[21]) + ", good, so its overall condition is Good, 7 of 9. Most people know it by another name: it is the Arlington Memorial Bridge, which has its own page here, with photographs and its measured drawings. That is how the directory works: every bridge in the country has a record like this one, and the famous ones are linked to their stories.")


def more_famous_us(E, F):
    E.h("Railroad giants")
    E.p("The railroads built some of America's most spectacular bridges. The Starrucca Viaduct in Pennsylvania, a stone viaduct of 1848, still carries trains across a valley on seventeen arches. The Tunkhannock Viaduct of 1915, also in Pennsylvania, was one of the largest concrete structures in the world when it was built. In Iowa, the Kate Shelley High Bridge is named for a fifteen-year-old who crawled across a railroad bridge in a storm in 1881 to warn of a washed-out crossing and save a passenger train.")
    E.pair(("Starrucca Viaduct", "in Pennsylvania: seventeen stone arches, carrying trains since 1848."), ("Tunkhannock Viaduct", "in Pennsylvania, a concrete giant of 1915."))


def more_historic(E, F):
    E.h("Survivors")
    E.p("Some remarkable survivors are still at work. The Frankford Avenue Bridge in Philadelphia, a stone arch over Pennypack Creek built in 1697, is the oldest bridge in the inventory and still carries traffic. Dunlap's Creek Bridge in Brownsville, Pennsylvania, opened in 1839, was the first cast-iron arch bridge in the United States, and it is still in use too. On the old National Road in Ohio, stone S bridges curve across streams in the shape of their letter, built so each arch could cross the water square-on.")
    E.h("How you can help")
    E.p("If a historic bridge near you is in danger, the people who decide its future are usually the state transportation department and the county or town that owns it, and they must consult the public before replacing it with federal money. Local historical societies and preservation groups often lead the campaigns that save bridges. And anyone can help keep the record: photograph a bridge and upload the picture to Wikimedia Commons under a free licence, and it can appear on its page here.")


def more_blueprints(E, F):
    big = [b for b in F["bp_rows"] if b[3]][:6]
    E.h("More than drawings")
    E.p("A full survey has three parts. The drawings, which you can browse here. The large-format photographs, shot on view cameras with negatives up to eight by ten inches, which record textures and details no drawing can. And the written history, which tells who built the bridge, when, why and how it changed. All three are at the Library of Congress, linked from every card below.")
    E.p("The largest sets of drawings on file here include " + ", ".join(b[1].split(",")[0] + " (" + str(b[3]) + " sheets)" for b in big[:5]) + ". Some surveys record a single bridge; others cover a whole road or park, such as the roads and bridges of Yosemite.")
    E.h("Drawing conventions")
    E.p("A few conventions make the sheets easier to read. Dashed lines show edges hidden behind something else. Arrows on a plan mark where a section is cut and which way you are looking. Materials are shown by hatching: diagonal lines for cut steel, dots and triangles for concrete, wavy grain for timber. Dimensions are given in feet and inches, as the bridges were built.")


def more_webcams(E, F):
    E.h("The weather and the river")
    E.p("Every bridge page also has a live panel beside the cameras: the temperature and weather at the bridge right now, the wind speed and direction, and the gusts. Strong gusts are flagged, because some long and high bridges restrict high-sided vehicles in high winds. For bridges in the United States, the panel finds the nearest river gauge of the U.S. Geological Survey and shows the water level and flow. Elsewhere it shows the modelled flow of the nearest large river and whether it is running high or low for the week.")
    E.p("Put the three together and a bridge comes alive: you can watch the traffic on the Brooklyn Bridge, see the wind that is blowing across it, and check the tide-driven river beneath.")


EXTRA = {"world-map": more_world_map, "world-directory": more_search, "world": more_world, "map": more_us_map, "directory": more_us_directory,
         "bridges": more_famous_us, "historic": more_historic, "blueprints": more_blueprints, "webcams": more_webcams}


def more2_search(E, F):
    E.h("Is a bridge missing?")
    E.p("If you cannot find a bridge you know, it may not be in open data yet. Anyone can add it. On Wikidata, a bridge needs a name, the fact that it is a bridge, and its coordinates; on OpenStreetMap, it needs to be mapped and named. Either way it will join this catalogue, with its own record, the next time it is rebuilt. Add a photograph on Wikimedia Commons and it can appear here too.")


def more2_world(E, F):
    E.h("Bridges that join nations")
    E.p("Some bridges are famous because of what they connect. The Øresund Bridge of 2000 joins Denmark and Sweden, and with its tunnel turned Copenhagen and Malmö into one commuting region. The Confederation Bridge, opened in 1997, crosses nearly thirteen kilometres of sea to join Prince Edward Island to mainland Canada, and is one of the longest bridges over ice-covered water in the world. The First Thai–Lao Friendship Bridge of 1994 was the first bridge across the lower Mekong. Bridges like these carry trade and families, and often a good deal of politics.")
    E.pair(("Øresund Bridge", "between Denmark and Sweden, opened in 2000."), ("Confederation Bridge", "joins Prince Edward Island to mainland Canada."))


def more2_us_map(E, F):
    t, n = F["typ"], F["nbi"]
    E.h("The bridges you never see")
    E.p("Drive across the country and you will cross far more bridges than you notice. " + fmt(t["Culvert"]) + " of the bridges on this map, " + pct(t["Culvert"], n) + ", are culverts: concrete boxes or big pipes that carry a stream under the road, long enough to count as bridges under federal rules. From the road they look like nothing at all, but they are inspected and rated like any other bridge, and when one fails the road above it goes with it. Zoom into any rural county and most of the dots you see are culverts and short beam bridges over creeks.")
    E.p("That is the real scale of the system. The famous spans number in the hundreds. The ordinary ones number in the hundreds of thousands, and they are the ones that get children to school and harvests to market.")


def more2_us_directory(E, F):
    E.h("Search tips")
    E.p("Search for the road or the river as the inspectors write it, and try short forms: crk finds creeks, br finds branches. Search for a county name to list every bridge in it. If you know a structure number, type it to go straight to the record. And if you are looking for a famous bridge by its famous name, the U.S. bridges on Wikidata, linked to their records, are in the search on every page.")


def more2_famous_us(E, F):
    E.h("Cities of bridges")
    E.p("Some American cities are defined by their bridges. Pittsburgh, at the meeting of three rivers, is often called the City of Bridges and is said to have more than four hundred within its limits, including the three painted-yellow Sisters named for Roberto Clemente, Andy Warhol and Rachel Carson. Portland, Oregon, calls itself Bridgetown for its crossings of the Willamette. New York's East River bridges, the Brooklyn, Manhattan, Williamsburg and Queensboro, are each a landmark in their own right, and each has its own page here.")
    E.pair(("Andy Warhol Bridge", "in Pittsburgh, one of the city's Three Sisters."), ("Williamsburg Bridge", "across the East River in New York, opened in 1903."))


def more2_historic(E, F):
    E.h("The types most at risk")
    E.p("Three kinds of historic bridge are vanishing fastest. Metal trusses, the iron and steel frames that once crossed rivers in every county, are often too narrow and too weak for modern trucks. Timber covered bridges are threatened by fire, by floods and by vehicles too tall or too heavy for them. And small stone arches, many of them two centuries old, are lost when roads are widened. Each record on this site shows the type and material of the bridge, so you can find the survivors of each kind in your state.")
    E.p("In the federal inventory, historic status is reported by each state: listed on the National Register, eligible for it, or possibly eligible, where the bridge has not yet been fully evaluated. The status can change as states complete their historic bridge surveys, so a bridge marked possibly eligible today may be listed tomorrow, or found not to qualify.")


def more2_blueprints(E, F):
    E.h("From ink to laser")
    E.p("The early sheets in the archive were drawn by hand, in ink, by draftsmen working from field notes and measured sketches. Later surveys were drawn on computers, and in recent decades some have used laser scanners that record millions of points on a structure in a few hours. The standard has stayed the same throughout: every line on a sheet must be measured, not guessed, and every sheet must be clear enough to rebuild the structure from.")
    E.p("That is why these drawings matter. When a historic bridge is damaged by a flood or a crash, the measured drawings can guide its repair. When one is demolished, they are the most complete record that it ever existed.")


def more2_webcams(E, F):
    E.h("Bridges that move")
    E.p("Movable bridges make the best webcam viewing. Duluth's Aerial Lift Bridge in Minnesota raises its whole road deck for the lake freighters that come and go through the canal, and crowds gather to watch. Michigan Technological University runs a webcam on the Portage Lake Lift Bridge between Houghton and Hancock, one of the bridges here whose webcam comes from Wikidata. Bascule and swing bridges in harbour cities open dozens of times a day in the boating season.")
    E.h("Seasons and nights")
    E.p("Leave a camera page open across a day and you will see the bridge change: the morning rush, the quiet middle of the day, the evening rush, the lights coming on. Across a year you will see summer fog on San Francisco Bay, winter snow on the East River bridges, and spring floods under the river crossings. The cameras are a record of the ordinary life of bridges that no photograph can give.")
    E.p("Want more cameras? The most useful thing anyone can do is ask the agencies that run them to publish open feeds that need no key. Every new feed becomes another bridge you can watch here.")


EXTRA2 = {"world-directory": more2_search, "world": more2_world, "map": more2_us_map, "directory": more2_us_directory, "bridges": more2_famous_us,
          "historic": more2_historic, "blueprints": more2_blueprints, "webcams": more2_webcams}


def more3_historic(E, F):
    E.h("Visiting historic bridges")
    E.p("Many historic bridges are best seen on foot. Bridges that have been bypassed by new crossings often stay open to walkers and cyclists, and some sit in small parks with signs telling their story. Before you go, check the record here: it shows where the bridge is, whether it still carries traffic, its condition and the bridges nearest to it, so you can plan a day around a river and see several. Respect private land and closed bridges, and never climb on structures that are fenced off.")
    E.p("And when you are there, take a good photograph. Old bridges change and disappear, and a careful picture with a date is a record for the future.")


def more3_blueprints(E, F):
    E.h("Using the drawings")
    E.p("Teachers use the sheets to show how structures carry loads. Model makers build exact scale replicas from them. Engineers restoring an old bridge compare them against what they find on site. Artists frame them. Because the Historic American Engineering Record is a federal program, its drawings are in the public domain in the United States: you may print, share and reuse them freely, ideally crediting the Library of Congress and the survey number so others can find the originals.")


def more3_webcams(E, F):
    E.h("A camera on every bridge page")
    E.p("You do not have to come to this page to find a camera. Every bridge page, from the famous ones to the inventory records of ordinary highway bridges, checks whether a camera watches it and shows up to twelve live pictures beside its weather and river. Search for a bridge, open its page and scroll to Live at the bridge. On the U.S. bridge map, the busy urban crossings of New York and California are the most likely to have one.")
    E.p("The list of cameras is rebuilt from its sources from time to time, so new cameras appear and retired ones disappear. If a picture is frozen or blank, the operator has usually taken the camera offline for maintenance; it will come back on its own.")


EXTRA3 = {"historic": more3_historic, "blueprints": more3_blueprints, "webcams": more3_webcams}


PAGES = [("world-map", world_map), ("world-directory", search_page), ("world", famous_world), ("map", us_map), ("directory", us_directory),
         ("bridges", famous_us), ("historic", historic), ("blueprints", blueprints), ("webcams", webcams)]


def main():
    os.makedirs(OUT, exist_ok=True)
    pics = {}
    for path, prefix in (("world.json", "world-bridges-"), ("bridges.json", "bridges-")):
        for e in json.load(open(os.path.join(ROOT, "data", "cms", path), encoding="utf-8")):
            p = e.get("photo")
            if p and e["title"] not in pics:
                m = re.match(r"Photo: .*? by (.+?), via Wikimedia Commons\.?$", p.get("caption", ""))
                pics[e["title"]] = (prefix + e["slug"] + ".html", p["file"], (m.group(1) if m else "Wikimedia Commons")[:140])
    F = figures()
    for slug, fn in PAGES:
        E = Essay(pics)
        fn(E, F)
        if slug in EXTRA: EXTRA[slug](E, F)
        if slug in EXTRA2: EXTRA2[slug](E, F)
        if slug in EXTRA3: EXTRA3[slug](E, F)
        text = E.html()
        open(os.path.join(OUT, slug + ".html"), "w", encoding="utf-8").write(text)
        print(slug, len(re.sub(r"<[^>]+>", " ", text).split()), "words,", len(E.used), "photos")


if __name__ == "__main__":
    main()
