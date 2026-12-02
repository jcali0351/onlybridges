"""A history of bridges: the timeline page (history.html on the site).

  python tools/build_history.py     (looks each bridge up on Wikidata for its picture, then Commons for the credit; cached)

Writes data/cms/history.html, the page's one HTML block (no <header>, <nav> or <svg>: the CMS strips them) (installed by tools/cms-history.js). The animations and the
span-record chart are driven by cms/bridges.js (.ob-hist) and styled in cms/bridges.css ("A HISTORY OF BRIDGES").
Pictures are Wikimedia Commons files shown at their Commons address, each credited with its author and licence.
Each milestone links to the bridge's page or record on Only Bridges when the catalogue has it.
"""
import html, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"
CACHE = os.path.join(ROOT, "data", ".cache", "history.json")

# ------------------------------------------------------------------ the story
# era: (id, dates, title, intro, events); event: (year shown, title, text, Wikidata search or Q id)
ERAS = [
 ("first", "Before history", "Logs, stones and vines",
  "The first bridges were found, not built: a tree fallen across a stream, a line of stones in a ford. People soon learned to place them on purpose, and to weave bridges from what grew around them.",
  [("Prehistory", "The fallen log", "The simplest beam bridge is a tree trunk laid from bank to bank. It already holds the idea behind most bridges built since: a beam carries its load in bending, squeezed along its top and stretched along its bottom.", None),
   ("Ancient to today", "Clapper bridges", "Flat slabs of stone laid on stone piers, like Tarr Steps on Exmoor in England, are among the oldest bridge forms in Europe. They are hard to date: some may be prehistoric, many are medieval.", "Tarr Steps"),
   ("Centuries old", "Living root bridges", "In Meghalaya, in northeast India, Khasi and Jaintia communities guide the aerial roots of rubber fig trees across streams. Over decades the roots thicken into bridges that grow stronger with age.", "living root bridge"),
   ("Inca Empire to today", "Q'eswachaka, the woven bridge", "The Inca road system crossed Andean gorges on suspension bridges of braided grass. At Q'eswachaka in Peru, four communities still rebuild the bridge by hand every June, a tradition UNESCO recognised in 2013.", "Q21002400")]),
 ("ancient", "1300 BC to AD 600", "Stone arches and Roman engineering",
  "The arch changed everything. Stones cut to a wedge shape press against one another and turn the weight above them into thrust down into the ground, so a bridge can span far more than any single stone. The Romans made it a system, with standard designs, cofferdams for foundations in rivers, and a concrete made with volcanic ash.",
  [("c. 1300 BC", "Arkadiko (Kazarma) Bridge, Greece", "A Mycenaean bridge of rough stones with a corbelled opening, built for chariots on the road between Tiryns and Epidaurus. More than 3,000 years later it is still in place and still carries foot traffic.", "Arkadiko Bridge"),
   ("62 BC", "Pons Fabricius, Rome", "Two broad stone arches across the Tiber to Tiber Island. It is the oldest Roman bridge in Rome still standing in its original form, and still in daily use.", "Q944688"),
   ("1st century AD", "Pont du Gard, France", "Three tiers of arches carry a Roman aqueduct 48 metres above the river Gardon, built without mortar. It brought water to Nîmes and is now a UNESCO World Heritage Site.", "Q189764"),
   ("AD 104–106", "Alcántara Bridge, Spain", "Six granite arches over the Tagus, built for the emperor Trajan by the architect Caius Julius Lacer. It has been damaged in wars and repaired many times, and it still carries a road.", "Q996197"),
   ("AD 105", "Trajan's Bridge, on the Danube", "Apollodorus of Damascus built twenty masonry piers carrying timber arches across the Danube, over a kilometre in all. For about a thousand years it was the longest arch bridge ever built. Today only a few piers remain.", "Q849786"),
   ("AD 595–605", "Anji Bridge, China", "Li Chun built a shallow segmental stone arch spanning about 37 metres at Zhaozhou, with small arches opened in its shoulders to lighten it and let floods through. It is the oldest open-spandrel stone arch bridge in the world.", "Q551446")]),
 ("medieval", "1100 to 1700", "Bridges as places",
  "Medieval bridges were built by towns, guilds and religious orders, and they became places in their own right: lined with shops and houses, guarded by towers, blessed with chapels and statues. Their tall pointed and segmental arches carried the trade of whole cities.",
  [("1177–1185", "Pont Saint-Bénézet, Avignon", "Legend says a shepherd boy, Bénézet, was told by angels to build a bridge across the Rhône. Floods broke it again and again; four of its original twenty-two arches stand today, made famous by the song.", "Pont Saint-Bénézet"),
   ("1176–1209", "Old London Bridge", "Peter of Colechurch's stone bridge carried houses and shops for more than 600 years, with a chapel at its centre. Its narrow arches made the Thames roar through like rapids. It was replaced in 1831.", "Old London Bridge"),
   ("1345", "Ponte Vecchio, Florence", "Three segmental arches, flatter than a semicircle, lined with shops: butchers once, goldsmiths since 1593. It was the only bridge in Florence spared in 1944.", "Q208633"),
   ("1357", "Charles Bridge, Prague", "Begun under Charles IV and built by Peter Parler's workshop over the Vltava, with sixteen arches and towers at both ends. The baroque statues that line it were added from 1683 on.", "Q204871"),
   ("1566", "Stari Most, Mostar", "Mimar Hayruddin's single slender stone arch over the Neretva, about 29 metres across, stood for 427 years. It was destroyed in the war in 1993, rebuilt with the original methods and reopened in 2004.", "Stari Most"),
   ("1591", "Rialto Bridge, Venice", "Antonio da Ponte replaced a series of wooden bridges with one stone arch over the Grand Canal, carrying two rows of shops. Critics said it would fall down. It is still there.", "Rialto Bridge"),
   ("c. 1650", "Khaju Bridge, Isfahan", "Built under Shah Abbas II, it is a bridge and a weir at once: its lower level controls the river, its upper arcades were made for people to sit, talk and watch the water.", "Khaju Bridge"),
   ("1673", "Kintai Bridge, Japan", "Five wooden arches over the Nishiki River, built without nails and fitted by joinery. Rebuilt after a flood in 1950, its timbers are still renewed in turn.", "Kintai Bridge")]),
 ("iron", "1779 to 1900", "Iron, steel and the railway",
  "Iron let engineers think in frames instead of masses of stone. Then the railways arrived, with loads and speeds nobody had built for, and bridge building became a science of calculation, testing and, sometimes, catastrophe.",
  [("1779", "The Iron Bridge, Shropshire", "The first major bridge made of cast iron, by Abraham Darby III to a design by Thomas Farnolls Pritchard. Its parts were joined like timber, with dovetails and wedges, because nobody yet knew how else to join iron.", "The Iron Bridge"),
   ("1826", "Menai Suspension Bridge, Wales", "Thomas Telford hung a 176-metre deck from wrought-iron chains so tall ships could sail beneath. It was the longest span of its day and the start of the modern suspension bridge.", "Menai Suspension Bridge"),
   ("1850", "Britannia Bridge, Wales", "Robert Stephenson ran the railway through giant wrought-iron tubes, rectangular boxes big enough for a train. It made riveted iron box girders a standard tool of engineering.", "Britannia Bridge"),
   ("1864", "Clifton Suspension Bridge, Bristol", "Designed by Isambard Kingdom Brunel, who won the competition at 24, and finished five years after his death. Its deck hangs 75 metres above the Avon Gorge.", "Clifton Suspension Bridge"),
   ("1874", "Eads Bridge, St. Louis", "James Eads crossed the Mississippi with three steel arches, the first major use of steel in a bridge, and sank its piers deep with pressurised caissons. Many caisson workers fell ill with the bends, then barely understood.", "Eads Bridge"),
   ("1879", "The Tay Bridge disaster", "On the stormy night of 28 December, the central girders of the Tay Bridge in Scotland fell with a train on them, and everyone aboard died. The inquiry found that wind loads had been badly underestimated: a lesson every bridge since has had to learn.", "Tay Bridge disaster"),
   ("1883", "Brooklyn Bridge, New York", "John Roebling designed it; after his death his son Washington led the work, and when Washington fell ill, his wife Emily Warren Roebling carried his instructions and mastered the engineering. Its 486-metre main span was the longest in the world, hung from steel wire.", "Brooklyn Bridge"),
   ("1884", "Garabit Viaduct, France", "Gustave Eiffel's company threw a wrought-iron arch 165 metres across the Truyère gorge, tested in practice for the tower he would build in Paris five years later.", "Garabit viaduct"),
   ("1890", "Forth Bridge, Scotland", "After the Tay disaster, John Fowler and Benjamin Baker built for strength beyond doubt: three huge steel cantilevers, 2.5 kilometres of railway bridge. It is a UNESCO World Heritage Site.", "Forth Bridge"),
   ("1894", "Tower Bridge, London", "A bascule bridge whose two leaves rise to let ships into the Pool of London, driven at first by steam pumping water into hydraulic accumulators, in a steel frame dressed in Victorian Gothic stone.", "Tower Bridge")]),
 ("modern", "1900 to 1970", "Concrete, long spans and hard lessons",
  "Reinforced concrete gave bridges new shapes, and steel cables made spans of more than a kilometre possible. The century also brought the failures that turned bridge engineering into the discipline of testing, wind tunnels and regular inspection it is today.",
  [("1917", "Quebec Bridge, Canada", "The bridge collapsed twice while being built, in 1907 and 1916, killing 89 people in all. Finished in 1917, its 549-metre cantilever span is still the longest in the world.", "Quebec Bridge"),
   ("1930", "Salginatobel Bridge, Switzerland", "Robert Maillart's thin reinforced-concrete arch leaps a mountain gorge with almost nothing to spare. It showed that concrete could be light and elegant, not only massive.", "Salginatobel Bridge"),
   ("1932", "Sydney Harbour Bridge", "A steel arch 503 metres across, nicknamed the Coathanger, still one of the widest long-span bridges in the world, carrying railway, road, cycleway and footway.", "Sydney Harbour Bridge"),
   ("1937", "Golden Gate Bridge, San Francisco", "Its 1,280-metre main span was the longest in the world for 27 years. Joseph Strauss led the project; Charles Ellis and Leon Moisseiff did much of the engineering, and Irving Morrow chose the International Orange.", "Golden Gate Bridge"),
   ("1940", "Tacoma Narrows collapse", "On 7 November 1940, four months after it opened, the slender deck of the Tacoma Narrows Bridge twisted in a moderate wind until it tore apart. The film of its fall made aerodynamics a core part of bridge design.", "Tacoma Narrows Bridge (1940)|File:Tacoma-narrows-bridge-collapse.jpg"),
   ("1956", "Strömsund Bridge, Sweden", "Often called the first modern cable-stayed bridge: the deck hangs from straight cables running directly to its towers. The form now dominates medium and long spans.", "Strömsund Bridge"),
   ("1964", "Verrazzano-Narrows Bridge, New York", "With a 1,298-metre main span it took the record from the Golden Gate. Its towers stand 4 centimetres further apart at the top than at the base, to follow the curve of the Earth.", "Verrazzano-Narrows Bridge"),
   ("1967", "The Silver Bridge collapse", "On 15 December 1967 a single cracked eyebar gave way and the Silver Bridge over the Ohio River fell in rush hour, killing 46 people. The United States answered with national bridge inspection standards and the National Bridge Inventory: the inspection ratings on this site.", "Silver Bridge")]),
 ("today", "1970 to today", "Records, sensors and cable-stayed giants",
  "Computers, wind tunnels and new materials have stretched spans past two kilometres and bridges past a hundred kilometres. Today's bridges are watched by sensors for their whole lives, and the oldest ones are being studied and saved.",
  [("1981", "Humber Bridge, England", "A 1,410-metre suspension span, the longest in the world for 17 years, with concrete towers and a streamlined steel box deck, the lesson of Tacoma put to work.", "Humber Bridge"),
   ("1998", "Akashi Kaikyō Bridge, Japan", "A 1,991-metre main span across a strait swept by typhoons and earthquakes. During building, the 1995 Kobe earthquake moved its towers apart, lengthening the span by about a metre.", "Akashi Kaikyō Bridge"),
   ("2000", "Øresund Bridge, Denmark and Sweden", "A cable-stayed bridge that dives into a tunnel through an artificial island, joining Copenhagen and Malmö by road and rail.", "Øresund Bridge"),
   ("2004", "Millau Viaduct, France", "Designed by Michel Virlogeux and Norman Foster, its tallest mast tops out at 343 metres above the valley of the Tarn: the tallest bridge structure in the world.", "Millau Viaduct"),
   ("2007", "I-35W bridge, Minneapolis", "On 1 August 2007 a steel truss bridge carrying an interstate fell into the Mississippi in rush hour, killing 13 people. Undersized gusset plates were found to blame, and states across the country re-examined their bridges.", "I-35W Mississippi River bridge"),
   ("2011", "Danyang–Kunshan Grand Bridge, China", "A viaduct 164.8 kilometres long carrying the Beijing–Shanghai high-speed railway: the longest bridge in the world.", "Danyang–Kunshan Grand Bridge"),
   ("2018", "Hong Kong–Zhuhai–Macau Bridge", "A 55-kilometre chain of bridges, artificial islands and an undersea tunnel across the Pearl River estuary.", "Hong Kong–Zhuhai–Macau Bridge"),
   ("2021", "The 3D-printed bridge, Amsterdam", "MX3D's stainless-steel footbridge over a canal was printed by robots, layer by layer, and fitted with sensors that report how it behaves under the people crossing it.", "File:2021 Stoofbrug, 3D, Asd-overzicht-westkant.jpg"),
   ("2022", "1915 Çanakkale Bridge, Turkey", "Across the Dardanelles, its 2,023-metre main span is the longest of any suspension bridge, linking Europe and Asia.", "1915 Çanakkale Bridge")])]

# the longest spans, for the record chart: (year, bridge, metres, kind)
RECORDS = [(1826, "Menai Suspension Bridge", 176, "suspension"), (1883, "Brooklyn Bridge", 486, "suspension"), (1890, "Forth Bridge", 521, "cantilever"),
           (1917, "Quebec Bridge", 549, "cantilever"), (1931, "George Washington Bridge", 1067, "suspension"), (1937, "Golden Gate Bridge", 1280, "suspension"),
           (1964, "Verrazzano-Narrows Bridge", 1298, "suspension"), (1981, "Humber Bridge", 1410, "suspension"), (1998, "Akashi Kaikyō Bridge", 1991, "suspension"),
           (2022, "1915 Çanakkale Bridge", 2023, "suspension")]

# how bridges stand up: (kind, name, text) with an animated diagram each. The drawings below are inserted by cms/bridges.js
# (ART there; the CMS strips <svg> from page HTML): change them in both places.
TYPES = [("beam", "Beam", "The deck itself carries the load, squeezed along its top and stretched along its bottom. Simple and cheap for short spans; most highway bridges are beams."),
         ("arch", "Arch", "Every part of the arch is pressed together, and it pushes outward into the ground at both ends. Stone, which is strong when squeezed, is perfect for it."),
         ("truss", "Truss", "A frame of triangles, each member either pulled or pushed. Light, rigid and easy to build from short pieces: the railway's favourite."),
         ("cantilever", "Cantilever", "Arms reach out from each tower and balance each other, sometimes holding a short span between their tips. It can be built out over water without support from below."),
         ("suspension", "Suspension", "The deck hangs from cables draped over tall towers and anchored into the ground. Nothing reaches further: every span record since 1826 is a suspension bridge."),
         ("stayed", "Cable-stayed", "Straight cables run from the towers directly to the deck. Stiffer and quicker to build than a suspension bridge, it now carries most new long spans.")]

SVG = {
 "beam": '<svg viewBox="0 0 220 110" aria-hidden="true"><path class="g" d="M10 92h200"/><rect class="p" x="30" y="58" width="12" height="34"/><rect class="p" x="178" y="58" width="12" height="34"/><rect class="d" x="20" y="46" width="180" height="12"/><path class="c" d="M40 42h140"/><path class="t" d="M40 62h140"/><path class="l" d="M110 6v32"/><path class="lh" d="M104 30l6 8 6-8"/></svg>',
 "arch": '<svg viewBox="0 0 220 110" aria-hidden="true"><path class="g" d="M10 92h200"/><path class="d" d="M20 40h180" stroke-width="8"/><path class="s" d="M30 92 Q110 -4 190 92"/><path class="c" d="M30 92 Q110 0 190 92"/><path class="l" d="M110 4v26"/><path class="lh" d="M104 22l6 8 6-8"/><path class="f" d="M30 92l-16 6M190 92l16 6"/></svg>',
 "truss": '<svg viewBox="0 0 220 110" aria-hidden="true"><path class="g" d="M10 92h200"/><path class="d" d="M20 70h180" stroke-width="6"/><path class="s" d="M20 70L50 30L80 70L110 30L140 70L170 30L200 70M50 30h120"/><path class="c" d="M50 30h120"/><path class="t" d="M20 70h180"/><path class="l" d="M110 2v22"/><path class="lh" d="M104 16l6 8 6-8"/></svg>',
 "cantilever": '<svg viewBox="0 0 220 110" aria-hidden="true"><path class="g" d="M10 92h200"/><path class="s" d="M60 92V30M160 92V30M20 60L60 30L100 60M120 60L160 30L200 60M20 60h80M120 60h80M100 60h20"/><path class="t" d="M20 60L60 30L100 60M120 60L160 30L200 60"/><path class="d" d="M10 62h200" stroke-width="5"/><path class="l" d="M110 18v30"/><path class="lh" d="M104 40l6 8 6-8"/></svg>',
 "suspension": '<svg viewBox="0 0 220 110" aria-hidden="true"><path class="g" d="M10 92h200"/><path class="s" d="M55 92V14M165 92V14"/><path class="t" d="M8 70 Q30 60 55 14 Q110 82 165 14 Q190 60 212 70"/><path class="h" d="M75 38v30M95 52v16M110 56v12M125 52v16M145 38v30"/><path class="d" d="M8 70h204" stroke-width="5"/><path class="l" d="M110 80v-0"/></svg>',
 "stayed": '<svg viewBox="0 0 220 110" aria-hidden="true"><path class="g" d="M10 92h200"/><path class="s" d="M110 92V8"/><path class="t" d="M110 12L20 68M110 20L45 68M110 28L70 68M110 12L200 68M110 20L175 68M110 28L150 68"/><path class="d" d="M10 70h200" stroke-width="5"/></svg>'}

HERO_SVG = ('<svg class="obh-hero-art" viewBox="0 0 800 220" aria-hidden="true">'
            '<path class="obh-w" d="M0 196 Q100 186 200 196 T400 196 T600 196 T800 196"/>'
            '<path class="obh-line a1" d="M20 170 Q90 90 160 170"/><path class="obh-line a1" d="M160 170 Q230 90 300 170"/>'
            '<path class="obh-line a2" d="M300 168V40M520 168V40"/>'
            '<path class="obh-line a3" d="M300 46 Q410 160 520 46"/><path class="obh-line a3" d="M240 120 Q270 90 300 46M520 46 Q560 90 600 120"/>'
            '<path class="obh-line a4" d="M330 70v52M360 92v30M390 108v14M430 108v14M460 92v30M490 70v52"/>'
            '<path class="obh-line a5" d="M20 170h260M240 122h360"/>'
            '<path class="obh-line a6" d="M680 168V58M680 64L610 122M680 76L635 122M680 64L760 122M680 76L725 122M600 122h180"/></svg>')


def get(url):
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60) as r:
                return json.load(r)
        except Exception as e:
            print("retry", e, file=sys.stderr); time.sleep(5 * (i + 1))
    raise SystemExit("failed " + url)


def esc(s): return html.escape(str(s), quote=True)


def main():
    cache = json.load(open(CACHE, encoding="utf-8")) if os.path.exists(CACHE) else {}

    def cached(key, fn):
        if key not in cache:
            cache[key] = fn(); time.sleep(0.4)
            json.dump(cache, open(CACHE, "w", encoding="utf-8"), ensure_ascii=False)
        return cache[key]

    # the catalogue, to link each milestone to its page or record
    pages = json.load(open(os.path.join(ROOT, "data", "site", "world", "pages.json"), encoding="utf-8"))
    iso = {}
    for b in json.load(open(os.path.join(ROOT, "data", "world", "raw.json"), encoding="utf-8")): iso[b["q"]] = b.get("iso") or ""
    for b in json.load(open(os.path.join(ROOT, "data", "wd_bridges.json"), encoding="utf-8")): iso[b["q"]] = "US"

    def resolve(ask):
        if re.fullmatch(r"Q\d+", ask): return ask
        d = cached("s:" + ask, lambda: get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbsearchentities", "search": ask, "language": "en", "limit": 1, "format": "json"})))
        return d["search"][0]["id"] if d.get("search") else None

    def picture(q):
        d = cached("e:" + q, lambda: get("https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode({"action": "wbgetentities", "ids": q, "props": "claims|labels|descriptions", "languages": "en", "format": "json"})))
        ent = d["entities"][q]
        img = ((ent.get("claims", {}).get("P18") or [{}])[0].get("mainsnak", {}).get("datavalue", {}) or {}).get("value")
        label = ent.get("labels", {}).get("en", {}).get("value", ""); desc = ent.get("descriptions", {}).get("en", {}).get("value", "")
        return (credit(img) if img else None), label, desc

    def credit(img):
        m = cached("c:" + img, lambda: get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "format": "json", "prop": "imageinfo",
             "iiprop": "url|extmetadata|size", "iiurlwidth": 800, "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl", "titles": "File:" + img})))
        p = list(m["query"]["pages"].values())[0]; ii = (p.get("imageinfo") or [{}])[0]; em = ii.get("extmetadata", {})
        who = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(em.get("Artist", {}).get("value", "")))).strip()[:90]
        return {"file": img, "thumb": ii.get("thumburl"), "page": ii.get("descriptionurl"), "w": ii.get("thumbwidth"), "h": ii.get("thumbheight"),
                "artist": who, "license": em.get("LicenseShortName", {}).get("value", ""), "license_url": em.get("LicenseUrl", {}).get("value", "")}

    out, report = [], []
    out.append('<div class="ob-hist">')
    out.append('<div class="obh-hero">' + '<span class="obh-art obh-art-hero" aria-hidden="true"></span>' + '<p class="obh-kicker">From fallen logs to two-kilometre spans</p><h1>A history of bridges</h1>'
               '<p class="obh-lead">Every bridge answers the same question: how to carry a load across a gap without falling down. For about 3,500 years of recorded building, the answers have come in stone, timber, iron, steel, concrete and cable. This is how we got from the first stepping stones to the bridges of today.</p>'
               '<div class="obh-nav" role="navigation" aria-label="Eras">' + "".join('<a href="#era-' + e[0] + '"><b>' + esc(e[2]) + "</b><span>" + esc(e[1]) + "</span></a>" for e in ERAS) +
               '<a href="#how"><b>How bridges stand up</b><span>Six ways to cross a gap</span></a><a href="#records"><b>The longest spans</b><span>Two centuries of records</span></a></div></div>')
    for eid, dates, title, intro, events in ERAS:
        out.append('<section class="obh-era" id="era-' + eid + '"><div class="obh-era-head"><span class="obh-dates">' + esc(dates) + "</span><h2>" + esc(title) + "</h2><p>" + esc(intro) + '</p></div><ol class="obh-tl">')
        for year, etitle, text, ask in events:
            fig, link, pic, q = "", "", None, None
            # ask: a Wikidata search or Q id, "File:<Commons file>" for a picture only, or "search|File:…" for both
            parts = (ask or "").split("|")
            find = next((x for x in parts if x and not x.startswith("File:")), "")
            own = next((x[5:] for x in parts if x.startswith("File:")), "")
            if find:
                q = resolve(find)
                if q:
                    pic, label, desc = picture(q)
                    report.append((etitle, find, q, label, desc, pic and pic["file"]))
                    if q in pages: link = '<a class="obh-go" href="' + esc(pages[q]) + '">Visit its page on Only Bridges →</a>'
                    elif q in iso and iso[q]: link = '<a class="obh-go" href="world-bridge.html?q=' + q + "&amp;c=" + esc(iso[q]) + '">See its record on Only Bridges →</a>'
                else:
                    report.append((etitle, find, None, "", "", None))
            if own:
                pic = credit(own); report.append((etitle, "file", "", "", "", own))
            if pic and pic.get("thumb"):
                lic = ('<a href="' + esc(pic["license_url"]) + '">' + esc(pic["license"]) + "</a>") if pic["license_url"] else esc(pic["license"] or "see the file")
                who = (': ' + esc(pic['artist'])) if pic['artist'] else ''
                img = '<img src="%s" alt="%s" loading="lazy" width="%s" height="%s">' % (esc(pic['thumb']), esc(etitle), pic['w'] or 800, pic['h'] or 533)
                cap = '<figcaption><a href="%s">Photo</a>%s, %s, via Wikimedia Commons</figcaption>' % (esc(pic['page']), who, lic)
                fig = '<figure class="obh-pic">' + img + cap + '</figure>'
            out.append('<li class="obh-ev"><span class="obh-year">' + esc(year) + '</span><div class="obh-card">' + fig + "<h3>" + esc(etitle) + "</h3><p>" + esc(text) + "</p>" + link + "</div></li>")
        out.append("</ol></section>")
    # how bridges stand up
    out.append('<section class="obh-how" id="how"><div class="obh-era-head"><span class="obh-dates">Six ways to cross a gap</span><h2>How bridges stand up</h2>'
               '<p>Every bridge turns weight into two forces: compression, which squeezes, and tension, which pulls. Each type is a different way of sharing them out. In the diagrams, <b class="k-c">compression</b> and <b class="k-t">tension</b> flow as the load moves.</p></div><div class="obh-types">')
    for k, name, text in TYPES:
        out.append('<div class="obh-type obh-' + k + '">' + '<span class="obh-art obh-art-' + k + '" aria-hidden="true"></span>' + "<h3>" + esc(name) + "</h3><p>" + esc(text) + "</p></div>")
    out.append("</div></section>")
    # the longest spans
    top = max(r[2] for r in RECORDS)
    out.append('<section class="obh-records" id="records"><div class="obh-era-head"><span class="obh-dates">1826 to 2022</span><h2>The longest spans</h2>'
               "<p>Each bridge below held the record for the longest span in the world when it opened. In two centuries the longest span has grown more than elevenfold.</p></div><ol class=\"obh-bars\">")
    for year, name, m, kind in RECORDS:
        out.append('<li><span class="obh-bar-y">' + str(year) + '</span><span class="obh-bar-n">' + esc(name) + ' <small>' + kind + '</small></span><span class="obh-bar-t"><i style="width:' + "%.1f" % (m / top * 100) + '%"></i></span><span class="obh-bar-m">' + "{:,}".format(m) + " m</span></li>")
    out.append("</ol></section>")
    out.append('<section class="obh-end"><h2>Find them all</h2><p>Every bridge in this history, and ' + "71,336" + ' more in 185 countries, is on Only Bridges.</p>'
               '<p class="obh-ctas"><a class="obh-btn" href="world-map.html">The world map</a><a class="obh-btn" href="world-directory.html">Search every bridge</a><a class="obh-btn" href="blueprints.html">Bridge blueprints</a></p>'
               '<p class="ob-small">Photographs from Wikimedia Commons, each credited under it. Facts from the bridges\' own records and published histories.</p></section>')
    out.append("</div>")
    os.makedirs(os.path.join(ROOT, "data", "cms"), exist_ok=True)
    open(os.path.join(ROOT, "data", "cms", "history.html"), "w", encoding="utf-8").write("\n".join(out))
    for r in report: print(" | ".join(str(x) for x in r))
    print(sum(1 for r in report if r[5]), "pictures of", len(report), file=sys.stderr)


if __name__ == "__main__":
    main()
