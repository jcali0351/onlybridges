"""The bridge shop's data and its artwork module (cms/store.js, tools/wall-worker/store.js).

  python tools/build_store.py

Writes
  data/site/store/catalog.json      the famous bridges the shop sells designs of: [key, name, form, year, length m, place,
                                    country, page, picture, lat, lon], most famous first (fun/bridgle.json's order, joined with
                                    the world catalogue for the type, length and coordinates)
  data/site/store/products.json     what can be ordered: each product's Printful variants (from Printful's public catalogue,
                                    with their cost to us) and our retail prices in cents
  cms/store-art.js                  the artwork generator for the browser (window.OBART), from tools/store/art.src.js
  tools/wall-worker/store-art.js    the same generator for the Worker (export ART), which serves the print files Printful
                                    prints from: every design is drawn from bridge data, so nobody can put their own picture
                                    or words on a product
The lettering is the Hershey stroke font (public domain; hersheytext's SVG fonts, MIT): lines, no font files needed.
"""
import html, json, os, re, sys, unicodedata, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "site", "store")
FONTDIR = os.path.join(ROOT, "tools", "store", "fonts")
UA = {"User-Agent": "OnlyBridgesBuilder/1.0 (https://onlybridges.tenshisystems.com)"}

# how each form is recognised in the world catalogue's kinds (first match wins) and its fallback by broad type
FORMS = [(r"bascule", "bascule"), (r"vertical-lift|lift bridge", "lift"), (r"swing bridge", "swing"), (r"suspension", "suspension"),
         (r"cable-stayed", "stayed"), (r"cantilever", "cantilever"), (r"through arch|tied-arch|tied arch", "through-arch"),
         (r"stone arch|roman bridge|stone bridge|masonry|ancient roman|aqueduct", "stone-arch"), (r"covered", "covered"),
         (r"deck arch|arch bridge|concrete arch", "deck-arch"), (r"truss", "truss"), (r"viaduct", "viaduct"),
         (r"girder|beam|box girder|prestressed|slab", "girder")]
BROAD = {"Suspension": "suspension", "Cable-stayed": "stayed", "Arch": "deck-arch", "Truss": "truss", "Covered": "covered",
         "Movable": "bascule", "Beam or girder": "girder", "Culvert": "girder", "Other": "girder"}

# retail prices (cents) and the Printful variants; shirts: Bella + Canvas 3001 in these colours
SHIRT_COLORS = ["Black", "Navy", "Heather Midnight Navy", "Dark Grey Heather", "Forest", "Maroon", "Steel Blue", "Athletic Heather", "Natural", "White"]
SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"]
SHIRT_PRICE = {"XS": 2900, "S": 2900, "M": 2900, "L": 2900, "XL": 2900, "2XL": 3100, "3XL": 3300, "4XL": 3500}
HOODIE_COLORS = ["Black", "Heather Navy", "Forest", "Maroon", "Athletic Heather", "White"]
HOODIE_PRICE = {"S": 4900, "M": 4900, "L": 4900, "XL": 4900, "2XL": 5100}
# the 2027 calendar: the customer's bridge on the cover, then twelve months drawn from real photographs, , one a month
CALENDAR = ["Q44440", "Q204871", "Q83125", "Q99236", "Q54495", "Q208633", "Q28224593", "Q275", "Q184213", "Q4919293", "Q188528", "Q297871"]
PRODUCTS = [
    {"id": "tee", "name": "T-shirt", "pf": 71, "kind": "shirt", "blurb": "Bella + Canvas 3001: soft, lightweight 100% ring-spun cotton (heathers are blended), unisex fit, printed to order.", "file": "default"},
    {"id": "mug", "name": "Coffee mug", "pf": 19, "kind": "mug", "blurb": "White glossy ceramic, printed all the way around. Dishwasher and microwave safe.", "file": "default",
     "variants": [[1320, "11 oz", 1900], [4830, "15 oz", 2200]]},
    {"id": "mug-black", "name": "Black coffee mug", "pf": 300, "kind": "mug", "dark": True, "blurb": "Black glossy ceramic, printed all the way around. Dishwasher and microwave safe.", "file": "default",
     "variants": [[9323, "11 oz", 2200], [9324, "15 oz", 2500]]},
    {"id": "magnet", "name": "Fridge magnet", "pf": 656, "kind": "magnet", "blurb": "Die-cut vinyl magnet, cut to the shape of the design. Strong enough for a fridge, a car door or a filing cabinet.", "file": "default",
     "variants": [[16366, "3″ × 3″", 900], [16367, "4″ × 4″", 1100], [16465, "6″ × 6″", 1600]]},
    {"id": "poster", "name": "Poster", "pf": 1, "kind": "poster", "blurb": "Museum-quality enhanced matte paper, 189 g/m², printed with archival inks. Ships rolled in a tube.", "file": "default",
     "variants": [[1349, "12″ × 16″", 2900], [1, "18″ × 24″", 3900], [48500, "24″ × 32″", 5500]]},
    {"id": "framed", "name": "Framed poster", "pf": 2, "kind": "poster", "framed": True, "blurb": "The enhanced matte poster in a hardwood frame with shatterproof acrylic glass, ready to hang.", "file": "default",
     "variants": [[1350, "12″ × 16″ · Black frame", 6900], [10751, "12″ × 16″ · White frame", 6900], [15025, "12″ × 16″ · Red oak frame", 6900],
                  [3, "18″ × 24″ · Black frame", 9900], [10749, "18″ × 24″ · White frame", 9900], [15031, "18″ × 24″ · Red oak frame", 9900]]},
    {"id": "hoodie", "name": "Hoodie", "pf": 294, "kind": "hoodie", "art": "shirt", "blurb": "Bella + Canvas 3719: a soft, warm fleece pullover hoodie (cotton and polyester) with a front pouch pocket, unisex fit, printed to order.", "file": "default"},
    {"id": "ornament", "name": "Ornament", "pf": 881, "kind": "ornament", "art": "magnet", "styles": ["badge", "line"], "blurb": "A glossy ceramic circle ornament, printed on the front, with a gold ribbon for the tree. About 3 inches across.", "file": "default",
     "variants": [[22782, "Ceramic circle", 1600]]},
    {"id": "sticker", "name": "Sticker", "pf": 358, "kind": "sticker", "art": "magnet", "blurb": "A durable vinyl kiss-cut sticker, waterproof and scratch-resistant: laptops, water bottles, car windows.", "file": "default",
     "variants": [[10163, "3″ × 3″", 600], [10164, "4″ × 4″", 700], [10165, "5.5″ × 5.5″", 800]]},
    {"id": "canvas", "name": "Canvas print", "pf": 3, "kind": "canvas", "art": "poster", "blurb": "Gallery-wrapped canvas on a solid wood frame, about 1.25″ deep, ready to hang. Fade-resistant inks.", "file": "default",
     "variants": [[5, "12″ × 16″", 4900], [7, "18″ × 24″", 6900], [19316, "24″ × 32″", 9900]]},
    {"id": "puzzle", "name": "Jigsaw puzzle", "pf": 534, "kind": "puzzle", "art": "wide", "blurb": "A glossy cardboard jigsaw puzzle that comes in a white box: a rainy-day bridge project for the whole family.", "file": "default",
     "variants": [[13431, "252 pieces", 3200], [13432, "520 pieces", 4200]]},
    {"id": "calendar", "name": "2027 calendar", "pf": 1656, "kind": "calendar", "art": "wide", "calendar": CALENDAR, "blurb": "Bridges of the World 2027: your bridge on the cover, then twelve more, one a month, each drawn from a real photograph. 10.8″ × 8.4″, semi-gloss, wire-bound to hang.", "file": "cover",
     "variants": [[52390, "10.8″ × 8.4″ wall calendar", 2500]]},
]


def get(url):
    return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120))


def ascii_name(s):
    s = s.replace("Ø", "O").replace("ø", "o").replace("Æ", "AE").replace("æ", "ae").replace("ß", "ss").replace("Ł", "L").replace("ł", "l").replace("Đ", "D").replace("đ", "d").replace("ı", "i")
    s = unicodedata.normalize("NFKD", s)
    return re.sub(r"\s+", " ", "".join(c for c in s if ord(c) < 128 and not unicodedata.combining(c))).strip()


def fonts():
    """{sans, serif}: each {glyph: [advance, "x y x y;x y …"]} in font units (cap height 662, baseline 0, y up)."""
    out = {}
    for key, f in [("sans", "HersheySans1.svg"), ("serif", "HersheySerifMed.svg")]:
        s = open(os.path.join(FONTDIR, f), encoding="utf-8").read()
        g = {}
        for m in re.finditer(r"<glyph\s+([^>]*?)/>", s, re.S):
            a = dict(re.findall(r'([\w-]+)="([^"]*)"', m.group(1)))
            if "unicode" not in a: continue
            ch = html.unescape(a["unicode"])
            if len(ch) != 1: continue
            strokes = []
            for part in re.split(r"\s*M\s*", a.get("d", "")):
                nums = re.findall(r"-?[\d.]+", part)
                if len(nums) >= 4: strokes.append(" ".join(str(round(float(n))) for n in nums))
            g[ch] = [round(float(a.get("horiz-adv-x", 500))), ";".join(strokes)]
        out[key] = g
    return out


def catalog():
    pool = json.load(open(os.path.join(ROOT, "data", "site", "fun", "bridgle.json"), encoding="utf-8"))["pool"]
    world = {}
    wdir = os.path.join(ROOT, "data", "site", "world")
    for f in os.listdir(wdir):
        if not re.match(r"^[A-Z]{2}\.json$", f): continue
        d = json.load(open(os.path.join(wdir, f), encoding="utf-8"))
        if not isinstance(d, dict) or "rows" not in d: continue
        for r in d["rows"]:
            if len(r) > 14 and r[1] not in world: world[r[1]] = (r, d["iso"], d.get("country", ""))
    out, seen = [], set()
    for p in pool:
        name, page, img, country, year, broad = p[0], p[1], p[2], p[3], p[4], p[5]
        w = world.get(name)
        if not w: continue
        r, iso, _ = w
        if r[0] in seen: continue
        kinds = (r[14] or "").lower()
        form = next((f for rx, f in FORMS if re.search(rx, kinds)), BROAD.get(broad, "girder"))
        nm = ascii_name(name)
        if not nm or len(nm) > 48: continue
        seen.add(r[0])
        out.append([r[0], nm, form, int(year or r[4] or 0), round(float(r[6] or 0)), ascii_name(r[10] or ""), ascii_name(country or ""), page, img, r[2], r[3]])
        if len(out) >= 1500: break
    return out


def products():
    out = []
    for p in PRODUCTS:
        d = get("https://api.printful.com/products/%d" % p["pf"])["result"]
        cost = {v["id"]: float(v["price"]) for v in d["variants"]}
        q = {k: p[k] for k in p if k != "variants"}
        if p["id"] in ("tee", "hoodie"):
            names, prices = (SHIRT_COLORS, SHIRT_PRICE) if p["id"] == "tee" else (HOODIE_COLORS, HOODIE_PRICE)
            colors = []
            for c in names:
                vs = [v for v in d["variants"] if v["color"] == c and v["size"] in prices and v.get("in_stock", True)]
                if not vs: continue
                vs.sort(key=lambda v: SHIRT_SIZES.index(v["size"]))
                colors.append({"name": c, "hex": vs[0]["color_code"], "sizes": [[v["id"], v["size"], prices[v["size"]], float(v["price"])] for v in vs]})
            q["colors"] = colors
        else:
            q["variants"] = [[vid, label, price, cost.get(vid, 0)] for vid, label, price in p["variants"]]
            missing = [vid for vid, _, _ in p["variants"] if vid not in cost]
            if missing: print("missing Printful variants for", p["id"], missing, file=sys.stderr)
        out.append(q)
    for q in out:   # never sell below cost: at least $5 over Printful's price before shipping ($3 for items costing under $3)
        rows = [s for c in q.get("colors", []) for s in c["sizes"]] + q.get("variants", [])
        for r in rows:
            if r[2] < r[3] * 100 + (300 if r[3] < 3 else 500): raise SystemExit("price too low: %s %s" % (q["id"], r))
    return out


def modules(font):
    src = open(os.path.join(ROOT, "tools", "store", "art.src.js"), encoding="utf-8").read()
    fj = json.dumps(font, separators=(",", ":"))
    head = "/* Only Bridges shop artwork, built by tools/build_store.py from tools/store/art.src.js: edit that file, not this one. */\n"
    open(os.path.join(ROOT, "cms", "store-art.js"), "w", encoding="utf-8").write(head + "(function () {\n" + src + "\nwindow.OBART = makeArt(" + fj + ");\n})();\n")
    open(os.path.join(ROOT, "tools", "wall-worker", "store-art.js"), "w", encoding="utf-8").write(head + src + "\nexport const ART = makeArt(" + fj + ");\n")


# ---- photo line art (tools/store/photo_trace.py): the shop sells only designs traced from a real photograph
def traced(key):
    return key == "logo" or os.path.exists(os.path.join(ROOT, "data", "site", "store", "trace", re.sub(r"[^A-Za-z0-9_-]", "_", key) + ".json.gz"))


FIX = {   # row index: 2 form, 3 year, 5 place, 6 country
    "Q1930127": {2: "deck-arch", 5: "Gateshead / Newcastle upon Tyne"},                                  # Gateshead Millennium: a tilting arch, not a girder
    "Q6041512": {2: "stone-arch", 3: 0},                           # Misis: Roman stone arches; the year in the data is doubtful
    "Q3397261": {5: "Summer Palace, Beijing", 6: "China"},
    "Q83125": {5: "London"},                                       # Tower Bridge: drawn from our own 3D model
}


def only_traced(cat):
    out = [c for c in cat if traced(c[0])]
    cf = os.path.join(ROOT, "data", "site", "store", "curated.json")   # the designs checked one by one at full size
    if os.path.exists(cf):
        cur = json.load(open(cf, encoding="utf-8"))
        out = [c for c in out if c[0] == "logo" or c[0] in cur]
    for c in out:                                       # facts checked by hand for the curated designs: form, year, place, country
        for i, v in FIX.get(c[0], {}).items(): c[i] = v
    print("photo line art:", len(out), "of", len(cat))
    return out


def pick_calendar(cat, wanted):
    """the calendar's twelve months: the wanted designs that have photo line art, then famous ones of other kinds"""
    keys = {c[0] for c in cat}; forms = {c[0]: c[2] for c in cat}
    cal = [k for k in wanted if k in keys]; used = {forms[k] for k in cal}
    for c in cat:
        if len(cal) >= 12: break
        if c[0] != "logo" and c[0] not in cal and c[2] not in used: cal.append(c[0]); used.add(c[2])
    for c in cat:
        if len(cal) >= 12: break
        if c[0] != "logo" and c[0] not in cal: cal.append(c[0])
    return cal[:12]


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    font = fonts()
    print("font glyphs:", {k: len(v) for k, v in font.items()})
    cat = catalog()
    cat = only_traced(cat)
    CALENDAR[:] = pick_calendar(cat, CALENDAR)
    json.dump(cat, open(os.path.join(OUT, "catalog.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    from collections import Counter
    print("catalog:", len(cat), Counter(c[2] for c in cat).most_common())
    if "--no-printful" not in sys.argv:
        pr = [p for p in products() if p["id"] != "calendar" or len(CALENDAR) >= 12]   # twelve months or no calendar
        json.dump(pr, open(os.path.join(OUT, "products.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("products:", [(p["id"], len(p.get("variants") or p.get("colors"))) for p in pr])
    modules(font)
    # the Worker keeps the catalogue (to trust a famous bridge's details) and the products (to trust prices)
    open(os.path.join(ROOT, "tools", "wall-worker", "store-data.js"), "w", encoding="utf-8").write(
        "/* Built by tools/build_store.py. */\nexport const CATALOG = " + json.dumps([c[:7] + c[9:11] for c in cat], ensure_ascii=False, separators=(",", ":")) +
        ";\nexport const PRODUCTS = " + open(os.path.join(OUT, "products.json"), encoding="utf-8").read() + ";\n")
    print("modules written")
