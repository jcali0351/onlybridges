"""How to Build a Bridge: the guide page (how-to-build-a-bridge.html on the site).

  python tools/build_guide.py

Reads data/guide/images.json (every picture, its alt text, caption and licence) and writes data/cms/guide.json: the page as a list of blocks,
text blocks (HTML: no <header>, <nav> or <svg>, the CMS strips them) alternating with native image blocks. Installed by tools/cms-guide.js;
styled by cms/bridges.css ("THE GUIDE").

Text: the title, introduction, the first section's opening paragraph and the conclusion are John's own words from his Word document
(data/guide/john-original.txt). His seven section bodies were one paragraph repeated, so the rest of the text here is written for the
guide to fit his headings; those passages are marked DRAFTED below so he can edit them.
"""
import html, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = {i["slug"]: i for i in json.load(open(os.path.join(ROOT, "data", "guide", "images.json"), encoding="utf-8"))}
E = html.escape
SLUG = "how-to-build-a-bridge"
TITLE = "How to Build a Bridge: A Step-by-Step Engineering Guide"

# ---------------------------------------------------------------- John's words (verbatim)
INTRO = ["Bridge construction is one of the most impressive achievements of civil engineering. A bridge must safely carry people, vehicles, trains, or utilities across obstacles such as rivers, valleys, roads, and railways.",
         "Building a bridge requires careful planning, surveying, design, environmental review, foundation construction, structural assembly, testing, and long-term maintenance. This guide explains the major stages involved in constructing a modern bridge. While actual bridge projects require licensed engineers and large construction teams, understanding the process provides insight into how these huge structures are created."]
SEC1_JOHN = "Engineers evaluate geology, hydrology, traffic demand, environmental impacts, material selection, safety requirements, construction logistics, worker protection, cost estimates, and future maintenance needs. Surveys, soil borings, computer modeling, and design reviews help ensure the structure performs reliably for decades."
CONCLUSION = "Building a bridge is a complex process that combines science, mathematics, engineering, project management, and skilled construction labor. From the first site survey to final testing, every step must be carefully planned and executed. Modern bridges often last fifty to one hundred years or more when designed and maintained correctly. The success of a bridge depends on solid foundations, quality materials, precise construction methods, and ongoing inspections throughout its service life."

# ---------------------------------------------------------------- DRAFTED text for sections 2 to 7 (and the second half of section 1)
# each section: (id, number, heading, [parts]); a part is ("p", text) | ("h3", text) | ("img", slug)
SECTIONS = [
 ("planning", 1, "Planning and Site Investigation", [
  ("p", SEC1_JOHN),
  ("img", "surveyors-total-station"),
  ("p", "DRAFTED: Planning starts with a plain question: what does this crossing have to carry, and for how long? Engineers count the traffic and forecast how it will grow, measure the gap, and send surveyors to map the ground, the banks and the water. A total station and a GPS receiver fix every point to within a few millimetres, so the design can be drawn on the real site."),
  ("p", "DRAFTED: Drill rigs then take soil borings, long cores of earth and rock that show what lies under the riverbed, because the ground decides which foundations are possible. Hydrologists work out how high the water rises in a flood and how fast it runs, since moving water can scour soil away from a pier. Environmental review and permits follow, covering fish, wetlands, historic sites and the neighbours. Only when all of this is known does design begin."),
 ]),
 ("design", 2, "Bridge Design", [
  ("p", "DRAFTED: Design turns what the investigation found into a structure. The designer picks a type, sizes every part for the loads it must carry, and checks the result with computer models and design reviews. The loads include the bridge's own weight (the dead load), traffic (the live load), wind, earthquakes, temperature, flowing water, ice and the impact of a vehicle or a ship. Design codes, such as the AASHTO LRFD Bridge Design Specifications in the United States, set the safety margins. There are five main types."),
  ("h3", "Beam bridges"),
  ("p", "DRAFTED: The simplest bridge is a beam or girder laid across a gap and held up at each end. Loads make the beam bend, so the top is squeezed and the bottom stretched. Beam bridges are cheap and quick, and they carry most of the short and medium spans in the world, from highway overpasses to river crossings."),
  ("img", "beam-bridge-diagram"),
  ("h3", "Arch bridges"),
  ("p", "DRAFTED: An arch turns load into compression along its curve and pushes outward at its feet, so it needs firm ground or strong abutments at each end. Stone, brick, concrete and steel all work. Some Roman arches, built with no mortar, still stand after nearly two thousand years."),
  ("img", "arch-bridge-nomenclature"),
  ("img", "pont-du-gard"),
  ("h3", "Truss bridges"),
  ("p", "DRAFTED: A truss is a frame of triangles. Each bar is either pulled or pushed along its length, never bent, which lets a light frame of steel or timber carry heavy loads. Trusses were the workhorse of the railway age and are still used for long steel spans."),
  ("img", "pratt-truss-bridge"),
  ("h3", "Suspension bridges"),
  ("p", "DRAFTED: In a suspension bridge the deck hangs from vertical hangers fixed to two great cables, which are draped over tall towers and anchored firmly at each end. Because the cables carry everything in tension, suspension bridges can cross the longest gaps. The Golden Gate Bridge's main span is 1,280 metres."),
  ("img", "golden-gate-bridge"),
  ("h3", "Cable-stayed bridges"),
  ("p", "DRAFTED: A cable-stayed bridge runs its cables straight from one or more pylons down to the deck. It needs less cable than a suspension bridge and no giant anchorages, and it can be built outward from the pylons in sections. It is the usual choice for spans of a few hundred metres up to about a kilometre."),
  ("img", "deh-cho-bridge"),
  ("p", "DRAFTED: The right type depends on the span, the ground, the headroom needed below, the budget and what the neighbours will accept looking at. Often several types are designed and compared before one is chosen."),
 ]),
 ("foundations", 3, "Foundation Construction", [
  ("p", "DRAFTED: Foundations carry the whole weight of the bridge down to ground that can hold it. On rock or firm soil, builders dig a pit and pour a wide concrete footing. On soft ground they go deeper, with piles: steel or concrete shafts hammered into the ground by a pile driver, or drilled shafts, where a hole is bored, a cage of reinforcing steel is lowered in and concrete is poured around it."),
  ("img", "pile-driving-barge"),
  ("p", "DRAFTED: In a river the work is harder. Crews build a cofferdam, a ring of sheet piling pumped dry so they can work on the bed, or sink a caisson, a huge open-bottomed box, and dig out the ground beneath it until it reaches rock. They work from barges or from temporary trestles built out from the bank. Test piles are loaded before the real ones go in, to prove the ground is as strong as the borings promised."),
  ("img", "doc-foundation-pier-cage"),
 ]),
 ("piers", 4, "Building Piers and Abutments", [
  ("p", "DRAFTED: The substructure is what stands on the foundations. Abutments sit at the two ends: they carry the end of the bridge and hold back the earth of the approach roads. Piers stand in between and carry the bridge where the span is not supported by the banks."),
  ("p", "DRAFTED: Piers and abutments are built from reinforcing steel and concrete poured into formwork, the temporary mould that gives the concrete its shape. Tall piers are often cast in lifts of a few metres, with the formwork climbing the finished concrete, and many abutments and pier caps are precast off site and lifted into place by crane."),
  ("img", "pier-formwork"),
  ("img", "abutment-crane-lift"),
  ("p", "DRAFTED: How the abutment is loaded depends on the bridge type. A beam pushes straight down; an arch also pushes outward, so its abutments must resist sliding as well as settling."),
  ("img", "abutment-forces-diagram"),
  ("p", "DRAFTED: On top of each pier and abutment go the bearings, steel or rubber pads that carry the weight of the girders while letting them turn and slide a little as traffic and temperature move them."),
  ("img", "bearing-pads"),
 ]),
 ("superstructure", 5, "Erecting the Superstructure", [
  ("p", "DRAFTED: The superstructure is everything above the bearings: the girders, trusses, arches or cables that carry the deck. Crews choose the method to suit the site, and the loads on the structure part-built can be different from the loads on the finished bridge, so engineers check every stage."),
  ("p", "DRAFTED: For beam bridges the usual way is to lift each girder into place with one or two cranes, working from the bank or from a barge. The girders on the Dalton Bridge in Massachusetts weighed 53 tons each."),
  ("img", "doc-girder-lift"),
  ("img", "beam-erection-barge-crane"),
  ("p", "DRAFTED: Where a river, a valley or a busy road can't be filled with cranes and falsework, builders use a method that works from the piers. In incremental launching the deck is cast in a yard behind one abutment, then pushed out over the piers, led by a light steel nose, segment after segment."),
  ("img", "incremental-launching-nose"),
  ("p", "DRAFTED: In balanced cantilever construction, segments are added one after another on both sides of a pier, each side balancing the other, until the arms meet the neighbouring arms at mid-span. Cable-stayed bridges are built the same way, with a pair of stay cables fixed to each new segment. Steel arches are lifted in pieces and held by temporary supports or cables until the last piece is closed."),
  ("img", "balanced-cantilever-viaduct"),
  ("img", "whittier-steel-arch"),
 ]),
 ("deck", 6, "Deck Construction and Finishing", [
  ("p", "DRAFTED: The deck is the part people use. On most beam and girder bridges, crews lay a mat of reinforcing steel across the girders, set the formwork, and pour the concrete. A screed rides rails along the deck to level the surface, and the concrete is then covered and kept wet for days, so that it cures slowly and does not crack. Some decks use precast panels, and many steel bridges use a steel plate deck instead."),
  ("img", "doc-deck-pour"),
  ("img", "deck-pour-longfellow"),
  ("p", "DRAFTED: After the concrete comes the finishing. A waterproof membrane and an asphalt or concrete wearing surface protect the deck. Expansion joints are fitted at the ends and over the piers so the bridge can lengthen on a hot day and shorten on a cold one, drains carry rain away, and barriers, railings, lighting, signs and lane markings are added."),
  ("img", "expansion-joint"),
  ("img", "bucana-bridge-deck"),
 ]),
 ("testing", 7, "Testing and Maintenance", [
  ("p", "DRAFTED: Before a new bridge opens, it is inspected from end to end: the welds and bolts, the concrete, the bearings, the joints and the drainage. Many are also load tested. Trucks of known weight are parked in set places on the deck while sensors measure how far it bends and how the steel strains, and the results are checked against what the designers predicted."),
  ("img", "load-test-trucks"),
  ("p", "DRAFTED: A bridge's life then becomes a long routine of inspection and care. In the United States, highway bridges are inspected at least every two years under the National Bridge Inspection Standards. Inspectors climb, use ropes and snooper trucks to get under the deck, and send divers to look at the foundations in the water, where scour can quietly undermine a pier."),
  ("img", "underwater-inspection"),
  ("p", "DRAFTED: Maintenance keeps small problems small: washing off road salt, repainting steel, sealing cracks, clearing drains, and replacing worn joints and bearings. Larger repairs can often be done in short closures, as was done on the New Bedford-Fairhaven drawbridge. Looked after like this, a bridge can serve for a century or more."),
  ("img", "drawbridge-repair"),
 ]),
]

# ---------------------------------------------------------------- helpers
def short_credit(i):
    a = i["author"]
    a = {"Douglas A. Nettleton, John S. Torkelson Department of Transportation, Federal Highway Administration, Office of Engineering, Bridge Division": "Federal Highway Administration (Nettleton and Torkelson)"}.get(a, a)
    if i["kind"] == "generated":
        return "Generated with Microsoft Copilot"
    return f"{a}, {i['license']}" if i["license"] not in ("Public domain",) else f"{a}, public domain"

def credit_html(i):
    a = {"Douglas A. Nettleton, John S. Torkelson Department of Transportation, Federal Highway Administration, Office of Engineering, Bridge Division": "Federal Highway Administration (Douglas A. Nettleton and John S. Torkelson)"}.get(i["author"], i["author"])
    lic = i["license"]
    if i["license_url"]: lic = f'<a href="{E(i["license_url"])}" rel="noopener">{E(lic)}</a>'
    else: lic = E(lic.lower() if lic == "Public domain" else lic)
    src = f' <a href="{E(i["commons"])}" rel="noopener">Wikimedia Commons</a>.' if i["commons"] else ""
    return a, lic, src

def image_block(slug):
    i = IMG[slug]
    cap = i["caption"].rstrip(".") + ". " + ("" if i["kind"] == "generated" else "Photo: " if i["kind"] == "photo" else "Diagram: ") + short_credit(i) + "."
    if i["kind"] == "generated":
        cap = i["caption"].rstrip(".") + ". Illustration " + short_credit(i).replace("Generated", "generated") + "."
    return {"type": "image", "slug": slug, "width": i["width"], "caption": cap[:300]}

def para(t):
    return "<p>" + E(t.removeprefix("DRAFTED: ")) + "</p>"

# ---------------------------------------------------------------- the page
blocks = []
used = []
def html_block(s): blocks.append({"type": "html", "html": s})

html_block('<div class="ob-essay ob-essay-page obg"><p class="obe-kicker">A step-by-step guide</p>'
           f'<h1 class="obe-title">How to Build a Bridge</h1>'
           f'<p class="obe-lead">{E(INTRO[0])}</p><p>{E(INTRO[1])}</p></div>')
blocks.append(image_block("hero-finished-bridge") | {"width": "full"}); used.append("hero-finished-bridge")

toc = "".join(f'<li><a href="#{sid}"><b>{n}</b> {E(h)}</a></li>' for sid, n, h, _ in SECTIONS) + '<li><a href="#conclusion"><b>&#10003;</b> Conclusion</a></li>'
html_block(f'<div class="ob-essay obg"><div class="obg-toc" role="navigation" aria-label="In this guide"><p class="obg-toc-h">The seven stages</p><ol>{toc}</ol></div></div>')

for sid, n, h, parts in SECTIONS:
    buf = [f'<div class="ob-essay obg obg-sec" id="{sid}"><p class="obg-num">Stage {n}</p><h2 class="obg-h">{E(h)}</h2>']
    for kind, val in parts:
        if kind == "p": buf.append(para(val))
        elif kind == "h3": buf.append(f"<h3>{E(val)}</h3>")
        elif kind == "img":
            # close the open text block, place the picture, then continue the text in a block with no heading
            if buf:
                html_block("".join(buf) + "</div>"); buf = []
            blocks.append(image_block(val)); used.append(val)
            buf = ['<div class="ob-essay obg obg-cont">']
    if buf and buf != ['<div class="ob-essay obg obg-cont">']:
        html_block("".join(buf) + "</div>")

# conclusion + next steps + credits
html_block(f'<div class="ob-essay obg obg-sec" id="conclusion"><p class="obg-num">In short</p><h2 class="obg-h">Conclusion</h2><p>{E(CONCLUSION)}</p>'
           '<blockquote class="obe-quote"><p>The success of a bridge depends on solid foundations, quality materials, precise construction methods, and ongoing inspections.</p></blockquote>'
           '<h3>Keep going</h3><ul class="obe-ways">'
           '<li><a href="history.html"><b>A history of bridges</b><span>From fallen logs to two-kilometre spans</span></a></li>'
           '<li><a href="blueprints.html"><b>Bridge blueprints</b><span>Measured drawings of American bridges</span></a></li>'
           '<li><a href="world.html"><b>Famous bridges of the world</b><span>Each type in this guide, in the real world</span></a></li>'
           '<li><a href="world-map.html"><b>The world map</b><span>Find a bridge near you</span></a></li></ul></div>')

rows = []
for slug in used:
    i = IMG[slug]; a, lic, src = credit_html(i)
    rows.append(f'<li><b>{E(i["caption"].rstrip("."))}.</b> <span>{E(a)}, {lic}.{src}</span></li>')
html_block('<div class="ob-essay obg obg-credits" id="credits"><h3>Picture credits</h3>'
           f'<p>{len(used)} pictures. Photographs and diagrams are from Wikimedia Commons under the licence named on each; where a licence needs credit, the author is named here and under the picture. '
           'Four illustrations (the sunset bridge, the pier steel, the girder lift and the deck pour) come from the author&#8217;s own document and were generated with Microsoft Copilot; they are impressions, not photographs of a real bridge.</p>'
           f'<ol class="obg-credit-list">{"".join(rows)}</ol></div>')

page = {
  "slug": SLUG, "title": "How to Build a Bridge",
  "seo_title": "How to build a bridge: a step-by-step engineering guide | Only Bridges",
  "seo_description": "How a bridge is built, in seven stages: site investigation, design, foundations, piers and abutments, the superstructure, the deck, and testing and maintenance, with photographs and diagrams.",
  "images": [{"slug": s, "file": IMG[s]["file"], "title": "guide-" + s, "alt": IMG[s]["alt"], "caption": short_credit(IMG[s]) and (IMG[s]["caption"] + " (" + short_credit(IMG[s]) + ")")[:480]} for s in used],
  "blocks": blocks,
}
out = os.path.join(ROOT, "data", "cms", "guide.json")
json.dump(page, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(out, len(blocks), "blocks,", len(used), "pictures,", sum(len(b.get("html", "")) for b in blocks), "chars of HTML")
