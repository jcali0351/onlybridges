"""The homepage feature, "The bridges we cross" → data/cms/home_essay.html (one html block; tools/cms-world-first.js puts it on the
homepage between the world map and the famous bridges).

  python tools/build_essay.py     (no network: photos and credits come from the pages' own records, data/cms/*.json;
                                   the U.S. figures from the NBI state files; the totals from the catalogue counts)

The pull quotes are lines from the essay itself, never words put in anyone's mouth. Styles: "THE HOMEPAGE FEATURE" in
cms/bridges.css; the reveal on scroll is in cms/bridges.js (.ob-essay).
"""
import collections, glob, html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def esc(s): return html.escape(str(s), quote=True)


def main():
    # the figures
    cond, years, n = collections.Counter(), [], 0
    for f in glob.glob(os.path.join(ROOT, "data", "site", "nbi", "[A-Z][A-Z].json")):
        for r in json.load(open(f, encoding="utf-8"))["rows"]:
            n += 1; cond[r[11]] += 1
            if r[3]: years.append(r[3])
    years.sort()
    W = json.load(open(os.path.join(ROOT, "data", "cms", "world_counts.json"), encoding="utf-8"))
    osm = sum(c[2] for c in json.load(open(os.path.join(ROOT, "data", "site", "osm", "index.json"), encoding="utf-8")))
    wc = {c[0] for c in json.load(open(os.path.join(ROOT, "data", "site", "world", "countries.json"), encoding="utf-8"))}
    wc |= {c[0] for c in json.load(open(os.path.join(ROOT, "data", "site", "osm", "index.json"), encoding="utf-8"))}
    total, countries = W["world"] + osm, len(wc)
    poor, fair = cond["P"], cond["F"]
    median = years[len(years) // 2]
    fmt = lambda x: "{:,}".format(x)

    # the photographs: each one is already on its bridge's page, with its credit
    pics = {}
    for path, prefix in (("world.json", "world-bridges-"), ("bridges.json", "bridges-")):
        for e in json.load(open(os.path.join(ROOT, "data", "cms", path), encoding="utf-8")):
            p = e.get("photo")
            if p and e["title"] not in pics:
                m = re.match(r"Photo: .*? by (.+?), via Wikimedia Commons\.?$", p.get("caption", ""))
                pics[e["title"]] = (prefix + e["slug"] + ".html", p["file"], m.group(1) if m else "Wikimedia Commons")

    def fig(name, caption, kind="wide"):
        page, f, credit = pics[name]
        src = "https://commons.wikimedia.org/wiki/Special:FilePath/" + f.replace(" ", "_") + "?width=" + ("1400" if kind == "wide" else "800")
        return ('<figure class="obe-fig obe-' + kind + '"><a href="' + esc(page) + '"><img src="' + esc(src) + '" alt="' + esc(name) + '" loading="lazy"></a>'
                '<figcaption><b><a href="' + esc(page) + '">' + esc(name) + "</a></b> " + esc(caption) + ' <span>Photo: ' + esc(credit) +
                ', <a href="https://commons.wikimedia.org/wiki/File:' + esc(f.replace(" ", "_")) + '">Wikimedia Commons</a></span></figcaption></figure>')

    def quote(text): return '<blockquote class="obe-quote"><p>' + esc(text) + "</p></blockquote>"

    P = lambda t: "<p>" + t + "</p>"
    out = ['<div class="ob-essay">',
        '<p class="obe-kicker">A feature</p><h2 class="obe-title">The bridges we cross</h2>',
        '<p class="obe-lead">Every journey you have ever made crossed a bridge. Most of them you never noticed. This is a site about all of them: the famous and the forgotten, the ancient and the brand new, the ones on postcards and the ones under the road on the way to work.</p>',
        P("A bridge is the most honest structure people build. A tower can lean on its foundations and a wall can lean on the ground, but a bridge has to hold itself up in thin air, over water or a valley or a railway line, while carrying everything that crosses it. It does that every hour of every day, in heat and frost, under traffic, wind and floodwater, for decades. When it works, nobody thinks about it. That is the whole point."),
        quote("A bridge is an argument with gravity that has to be won every single day."),
        "<h3>A very old idea</h3>",
        P('The first bridges were found, not built: a tree fallen across a stream, a line of flat stones through a ford. The oldest built bridges still standing are far older than most cities. The Arkadiko Bridge in Greece has carried feet across a gully for more than three thousand years. In Rome, the <a href="world-bridges-pons-fabricius.html">Pons Fabricius</a> has taken people to Tiber Island since 62 BC, and people still walk across it every day.'),
        fig("Pont du Gard", "carries a Roman aqueduct 48 metres above the Gardon. Its stones were laid without mortar in the first century AD."),
        P('The Romans turned the arch into a system. Wedge-shaped stones press against each other and push their load sideways into the ground, so the bridge gets stronger the more it carries. Their engineers built cofferdams to lay foundations in rivers and mixed a concrete with volcanic ash that still holds together. Many Roman bridges outlived the empire by more than a thousand years, and some still carry traffic. Look for them on the <a href="world-map.html">world map</a> across Italy, France, Spain and the old frontier provinces.'),
        "<h3>Built by towns, then by engines</h3>",
        P("In the Middle Ages a bridge was a town project and a place in its own right. Old London Bridge carried houses, shops and a chapel for six hundred years. Florence still trades gold on one."),
        '<div class="obe-pair">' + fig("Ponte Vecchio", "has carried shops over the Arno since 1345: butchers first, goldsmiths since 1593.", "half") +
        fig("Charles Bridge", "in Prague, begun in 1357, with the statues that turned a crossing into a gallery.", "half") + "</div>",
        P('Then came iron. In 1779 the people of Coalbrookdale in England raised <a href="world-bridges-the-iron-bridge.html">the Iron Bridge</a>, the first major bridge made of cast iron, its parts joined like woodwork because nobody yet knew any other way to join iron. A century later the railways demanded bridges for loads and speeds no one had built for before. Engineers answered with trusses, tubes and cantilevers, and with the steel wire of the <a href="bridges-brooklyn-bridge.html">Brooklyn Bridge</a>, finished in 1883, whose 486-metre span was the longest in the world.'),
        fig("Brooklyn Bridge", "opened in 1883. Emily Warren Roebling carried the work through after the engineer who led it fell ill."),
        "<h3>The long reach</h3>",
        P('Suspension bridges have held the record for the longest span since 1826, when Thomas Telford hung the Menai Bridge in Wales from chains, 176 metres across. The Golden Gate reached 1,280 metres in 1937. Japan&#39;s <a href="world-bridges-akashi-kaiky-bridge.html">Akashi Kaikyō Bridge</a> crossed 1,991 metres of typhoon-swept strait in 1998, and in 2022 the 1915 Çanakkale Bridge in Turkey passed two kilometres, joining Europe to Asia.'),
        quote("In two centuries, the longest span on Earth has grown more than elevenfold."),
        fig("Millau Viaduct", "in southern France: its tallest mast rises 343 metres above the valley of the Tarn, higher than the Eiffel Tower."),
        P('Bridges have grown in every other direction too. The Millau Viaduct is the tallest bridge structure ever built. China&#39;s Danyang–Kunshan Grand Bridge carries a high-speed railway for 164.8 kilometres, the longest bridge of all. Cable-stayed bridges, whose decks hang from straight cables running directly to their towers, now carry most new long crossings. <a href="history.html">Our history of bridges</a> follows the whole story, from fallen logs to the record holders, with diagrams of how each kind of bridge stands up.'),
        "<h3>The ones nobody names</h3>",
        P("For every famous bridge there are thousands that never make a postcard: the overpass on your commute, the culvert under a country lane, the railway viaduct you have driven beneath a hundred times. They are the ones that matter most to daily life, and the ones we know least about."),
        '<div class="obe-stats"><div><b>' + fmt(n) + '</b><span>highway bridges in the United States, every one with its own record here</span></div>'
        '<div><b>' + str(median) + '</b><span>the year the typical one was built: half are older</span></div>'
        '<div><b>' + fmt(poor) + '</b><span>rated poor at their latest inspection (' + "%.1f" % (100 * poor / n) + '%), and ' + fmt(fair) + ' fair</span></div></div>',
        P('The United States is the one country that publishes an inspection of every public road bridge. Each one is checked, usually every two years, and its deck, superstructure and substructure are rated from 9, excellent, to 0, failed. Only Bridges shows that rating first, on every result and every bridge page. A poor rating does not mean a bridge is unsafe: bridges that are unsafe are closed or limited to lighter loads. It means one of its main parts needs major repair or replacement. Sort any state in the <a href="directory.html">U.S. directory</a> by worst condition and you will see where the work is waiting.'),
        quote("Most bridges have no names. They have numbers, and someone checks them."),
        "<h3>What failure teaches</h3>",
        P("Bridge engineering advanced fastest after its worst days. When the Tay Bridge fell in a winter storm in 1879, engineers learned to respect wind. When the Tacoma Narrows Bridge twisted itself apart in 1940, they learned that a slender deck can dance itself to death, and began testing models in wind tunnels. When the Silver Bridge fell into the Ohio River in 1967, killing 46 people, the United States began inspecting every highway bridge it owns. Those inspections are the condition ratings on this site."),
        fig("1915 Çanakkale Bridge", "across the Dardanelles: at 2,023 metres, the longest main span of any bridge in the world since 2022."),
        "<h3>Every bridge, one place</h3>",
        P("Only Bridges brings it all together, from open data and free photographs, credited and linked to where they came from. " + fmt(total) + " bridges in " + fmt(countries) + " countries and territories, from Wikidata and from OpenStreetMap&#39;s volunteers. Every highway bridge in the United States with its latest inspection. Measured drawings from the Library of Congress. Webcams on bridges from Brooklyn to the Bay. And on every bridge page, the weather and the river right now, the bridges nearest to it, and the ones built like it."),
        '<ul class="obe-ways"><li><a href="world-directory.html"><b>Search every bridge</b><span>by name, river, city or country</span></a></li>'
        '<li><a href="world-map.html"><b>The world map</b><span>zoom in anywhere</span></a></li>'
        '<li><a href="world.html"><b>Famous bridges</b><span>2,000 abroad and 2,000 in the U.S.</span></a></li>'
        '<li><a href="blueprints.html"><b>Blueprints</b><span>' + "1,565" + ' sheets of measured drawings</span></a></li>'
        '<li><a href="webcams.html"><b>Webcams</b><span>live, refreshed every minute</span></a></li>'
        '<li><a href="history.html"><b>A history of bridges</b><span>3,500 years in a timeline</span></a></li></ul>',
        fig("Cataract Falls Covered Bridge", "in Indiana, one of hundreds of covered bridges in the United States: find yours in the directory.", "band"),
        P("Next time you cross one, look down, look up, and look it up. Every bridge has a story, and most of them are waiting to be told."),
        "</div>"]
    text = "\n".join(out)
    open(os.path.join(ROOT, "data", "cms", "home_essay.html"), "w", encoding="utf-8").write(text)
    words = len(re.sub(r"<[^>]+>", " ", text).split())
    print(words, "words;", total, "bridges,", countries, "countries;", poor, "poor of", n)


if __name__ == "__main__":
    main()
