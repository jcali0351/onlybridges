#!/usr/bin/env python3
"""Only Bridges: build the How To guides for the Tenshi CMS.

  python tools/build_guides.py            → img/guides/<slug>/*.svg, data/cms/guides/<page>.json, data/cms/guides/index.json

Text:    data/guides/<slug>.md  (the article; Content Bot's copy where there is one. '> 📷 Photo: …' lines are photo spots,
         '<!-- PARTS LIST … -->' is where the store parts list goes.)  To swap in new copy, replace the .md and rerun.
Images:  tools/guides/specs.py   (one entry per photo spot, in order; photos come from Wikimedia Commons via
         tools/guides/fetch_photos.py, illustrations from tools/guides/svg.py)
Parts:   data/guides/products.json (store, product page, price as checked, date checked)
Install: tools/cms_guides.js (browser console, signed in to the CMS)."""
import json, re, sys, html, pathlib, math
import markdown
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / "guides"))
from specs import GUIDES, JOHN

PRODUCTS = json.loads((ROOT / "data/guides/products.json").read_text())
OUT = ROOT / "data/cms/guides"; OUT.mkdir(parents=True, exist_ok=True)
CHECKED = "December 3, 2026"
SPOT = re.compile(r"^>\s*📷\s*Photo:")
PARTS = re.compile(r"<!--\s*PARTS LIST.*?-->")
e = lambda s: html.escape(str(s), quote=True)

def page_slug(slug): return "how-to-" + slug if not slug.startswith("how-to") else slug

def money(p):
    try: return float(p.replace("$", "").replace(",", ""))
    except Exception: return None

def parts_table(rows, heading, note=None):
    h = [f'<div class="obg-parts"><h3>{e(heading)}</h3><div class="obg-table-wrap"><table class="obg-table"><thead><tr><th>Item</th><th>Store</th><th>Price</th><th>Qty</th><th>Used for</th></tr></thead><tbody>']
    for key, qty, use in rows:
        p = PRODUCTS[key]
        name = f'<a href="{e(p["url"])}" target="_blank" rel="nofollow noopener">{e(p["name"])}</a>' if p.get("url") else e(p["name"])
        price = e(p["price"]) if p.get("price") else '<span class="obg-muted">check in store</span>'
        alt = ' class="obg-alt"' if qty.startswith("or") or qty.startswith("optional") else ""
        h.append(f'<tr{alt}><td data-l="Item">{name}</td><td data-l="Store">{e(p["store"])}</td><td data-l="Price">{price}</td><td data-l="Qty">{e(qty)}</td><td data-l="Used for">{e(use)}</td></tr>')
    h.append("</tbody></table></div>")
    if note: h.append(f'<p class="obg-small">{note}</p>')
    h.append("</div>")
    return "".join(h)

def total(rows):
    t = 0
    for key, qty, use in rows:
        if qty.startswith(("or", "optional")): continue
        p = money(PRODUCTS[key].get("price") or "")
        if p is None: continue
        m = re.match(r"(\d+)", qty); n = int(m.group(1)) if m and not re.search(r"pack|bottle|roll|sheet|pair|box", qty) else 1
        if re.match(r"(\d+) (packs|boxes)", qty): n = int(re.match(r"(\d+)", qty).group(1))
        t += p * n
    return t

def credit_text(m):
    return f'Photo: {m["author"]}, {m["license"]}, via Wikimedia Commons.'

def build(slug, g):
    md_path = ROOT / "data/guides" / f"{slug}.md"
    if not md_path.exists(): return None
    text = md_path.read_text()
    photos = json.loads((ROOT / "data/guides/photos" / f"{slug}.json").read_text()) if (ROOT / "data/guides/photos" / f"{slug}.json").exists() else {}
    imgdir = ROOT / "img/guides" / slug; imgdir.mkdir(parents=True, exist_ok=True)
    images = {}
    def reg(im):
        if im["kind"] == "svg":
            (imgdir / f'{im["key"]}.svg').write_text(im["svg"])
            path, cap = f'img/guides/{slug}/{im["key"]}.svg', im["caption"]
        else:
            m = photos.get(im["key"])
            if not m: raise SystemExit(f"photo missing: {slug}/{im['key']} — run tools/guides/fetch_photos.py {slug}")
            path, cap = f'img/guides/{slug}/{im["key"]}.webp', im["caption"] + " " + credit_text(m)
        images[im["key"]] = {"key": im["key"], "path": path, "alt": im["alt"], "caption": cap, "kind": im["kind"],
                             "title": f'guide-{slug}-{im["key"]}', "credit": photos.get(im["key"])}
        return images[im["key"]]
    lines = text.splitlines()
    title = re.sub(r"^#\s*", "", lines[0]).strip() if lines and lines[0].startswith("# ") else g["title"]
    body_lines = lines[1:] if lines and lines[0].startswith("# ") else lines
    spots = [l for l in body_lines if SPOT.match(l)]
    imgs = list(g["images"])
    if len(imgs) < len(spots): raise SystemExit(f"{slug}: {len(spots)} photo spots but only {len(imgs)} images in specs.py")
    words = len(re.findall(r"[A-Za-z0-9’'-]+", "\n".join(l for l in body_lines if not SPOT.match(l) and not PARTS.search(l))))
    allrows = g["parts"] + g.get("tools", []) + g.get("test", [])
    cost = total(g["parts"])
    parts_html = (parts_table(g["parts"], "Materials (store products)") +
                  (parts_table(g["tools"], "Tools") if g.get("tools") else "") +
                  (parts_table(g["test"], "For the load test") if g.get("test") else "") +
                  f'<p class="obg-small">Prices are as shown on each store\'s product page or listing, checked {CHECKED}; they change often, and links open the store\'s own page. '
                  'Items without a link are common things to pick up anywhere (we could not verify a single product page for them). Rows in italics are alternatives or optional.</p>')
    blocks, chunk, n_img, toc, section = [], [], 0, [], None
    def flush():
        nonlocal chunk
        src = "\n".join(chunk).strip(); chunk = []
        if not src: return
        src = PARTS.sub("@@PARTS@@", src)
        h = markdown.markdown(src, extensions=["tables", "sane_lists"])
        h = h.replace("<p>@@PARTS@@</p>", parts_html).replace("@@PARTS@@", parts_html)
        def hid(m):
            t = re.sub(r"<[^>]+>", "", m.group(2)); i = re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")[:48]
            if m.group(1) == "2": toc.append((i, t))
            return f'<h{m.group(1)} id="{i}">{m.group(2)}</h{m.group(1)}>'
        h = re.sub(r"<h([23])>(.*?)</h\1>", hid, h)
        blocks.append({"type": "html", "html": f'<div class="obg-body">{h}</div>'})
    def image_block(im):
        r = reg(im)
        blocks.append({"type": "image", "key": r["key"], "caption": r["caption"][:480], "width": "wide"})
    for l in body_lines:
        if SPOT.match(l):
            flush(); image_block(imgs[n_img]); n_img += 1; continue
        if l.startswith("## "):
            if section == g.get("extras_after") and g.get("extras"):
                flush()
                blocks.append({"type": "html", "html": '<div class="obg-body"><h3 class="obg-gallery-h">' + e(g.get("gallery_title", "Photo gallery: real bridges and models")) + '</h3></div>'})
                for im in g["extras"]: image_block(im)
            section = l[3:].strip()
        chunk.append(l)
    flush()
    for im in imgs[n_img:] + ([] if g.get("extras_after") else g.get("extras", [])):
        image_block(im)
    n_images = len(images)
    # header + TOC go first
    facts = [("Difficulty", g["difficulty"]), ("Time", g["time"]), ("Parts cost", f"about ${cost:,.0f} at checked prices" if cost else "low"), ("Bridge type", g["type"]),
             ("Pictures", str(n_images)), ("Reading time", f"{math.ceil(words / 230)} min")]
    head = (f'<div class="obg-head"><p class="obg-kicker"><a href="how-to.html">How To</a> · Guide {g["num"]} of 8</p><h1>{e(title)}</h1>'
            f'<p class="obg-lead">{e(g["blurb"])}</p><dl class="obg-facts">' + "".join(f"<div><dt>{e(a)}</dt><dd>{e(b)}</dd></div>" for a, b in facts) + "</dl>"
            '<nav class="obg-toc" aria-label="On this page"><b>On this page</b><ol>' + "".join(f'<li><a href="#{i}">{e(t)}</a></li>' for i, t in toc) + "</ol></nav></div>")
    blocks.insert(0, {"type": "html", "html": head})
    # credits + more guides
    cred = ['<div class="obg-body obg-credits"><h2 id="photo-credits">Photo credits</h2><p>Photographs from Wikimedia Commons, used under their licences. Drawings marked “Illustration” were made for Only Bridges.</p><ul>']
    for k, im in images.items():
        if im["kind"] != "photo": continue
        m = im["credit"]
        lic = f'<a href="{e(m["license_url"])}" rel="license noopener" target="_blank">{e(m["license"])}</a>' if m.get("license_url") else e(m["license"])
        cred.append(f'<li><a href="{e(m["page"])}" target="_blank" rel="noopener">{e(m["file"])}</a> by {e(m["author"])}, {lic}</li>')
    cred.append("</ul></div>")
    blocks.append({"type": "html", "html": "".join(cred) + more_guides(slug)})
    seo = f'{title}: {g["blurb"]}'[:300]
    data = {"slug": page_slug(slug), "title": g["title"], "h1": title, "seo_title": f"{title} | Only Bridges", "seo_description": g["blurb"] + " Parts list with store links, step-by-step photos and illustrations, and a load test.",
            "blocks": blocks, "images": list(images.values()), "words": words, "image_count": n_images, "hero": g.get("card", g["images"][0]["key"])}
    (OUT / f"{page_slug(slug)}.json").write_text(json.dumps(data, indent=1, ensure_ascii=False))
    return data

def done_guides():
    return [(s, g) for s, g in sorted(GUIDES.items(), key=lambda x: x[1]["num"]) if (ROOT / "data/guides" / f"{s}.md").exists()]

def more_guides(current):
    items = [f'<li><a href="{JOHN["slug"]}.html">{e(JOHN["title"])}</a> <span>John\'s guide</span></li>']
    for s, g in done_guides():
        if s == current: continue
        items.append(f'<li><a href="{page_slug(s)}.html">{e(g["title"])}</a> <span>{e(g["difficulty"])}</span></li>')
    return f'<div class="obg-more"><h2>More how-to guides</h2><ul>{"".join(items)}</ul><p><a class="obg-btn" href="how-to.html">All How To guides</a></p></div>'

def index(built):
    cards = [f'<a class="obg-card obg-card-john" href="{JOHN["slug"]}.html"><span class="obg-card-art" aria-hidden="true"></span><span class="obg-card-body"><span class="obg-tag">{e(JOHN["tag"])}</span><b>{e(JOHN["title"])}</b><span>{e(JOHN["blurb"])}</span></span></a>']
    for s, d in built:
        g = GUIDES[s]
        cards.append(f'<a class="obg-card" href="{d["slug"]}.html"><img src="{{{{media:{s}/{d["hero"]}}}}}" alt="" loading="lazy"><span class="obg-card-body"><span class="obg-tag">Guide {g["num"]} · {e(g["difficulty"])} · {e(g["type"])}</span>'
                     f'<b>{e(g["title"])}</b><span>{e(g["blurb"])}</span><span class="obg-meta">{d["image_count"]} pictures · {math.ceil(d["words"] / 230)} min read</span></span></a>')
    for s, g in sorted(GUIDES.items(), key=lambda x: x[1]["num"]):
        if s not in dict(built): cards.append(f'<div class="obg-card obg-soon"><span class="obg-card-body"><span class="obg-tag">Guide {g["num"]} · coming soon</span><b>{e(g["title"])}</b><span>{e(g["blurb"])}</span></span></div>')
    h = ('<div class="obg-index"><div class="obg-head obg-head-index"><p class="obg-kicker">How To</p><h1>Build a bridge at home</h1>'
         '<p class="obg-lead">Eight model and backyard bridges you can build yourself, from a craft-stick truss on the kitchen table to a timber footbridge across a garden ditch. '
         'Each guide explains how that kind of bridge works and the real bridges it is modelled on, then gives a store parts list, numbered steps with pictures, safety notes and a load test.</p></div>'
         f'<div class="obg-cards">{"".join(cards)}</div>'
         '<p class="obg-small">Store prices in the parts lists were checked on ' + CHECKED + ' and change often. Photographs are from Wikimedia Commons, credited on each guide.</p></div>')
    data = {"slug": "how-to", "title": "How To", "seo_title": "How to build a bridge at home: 8 step-by-step guides | Only Bridges",
            "seo_description": "Step-by-step guides to building model and backyard bridges: craft-stick and balsa trusses, spaghetti, cardboard, string suspension, LEGO arch, Leonardo's stick bridge and a garden footbridge.",
            "blocks": [{"type": "html", "html": h}]}
    (OUT / "how-to.json").write_text(json.dumps(data, indent=1, ensure_ascii=False))
    menu = [{"label": JOHN["title"], "link": JOHN["slug"]}] + [{"label": GUIDES[s]["title"], "link": d["slug"]} for s, d in built]
    (OUT / "index.json").write_text(json.dumps({"pages": ["how-to"] + [d["slug"] for s, d in built], "menu": menu,
        "john": JOHN["slug"], "stubs": {GUIDES[s] and s: d["slug"] for s, d in built}}, indent=1))
    return data

if __name__ == "__main__":
    built = []
    for s, g in sorted(GUIDES.items(), key=lambda x: x[1]["num"]):
        d = build(s, g)
        if d: built.append((s, d)); print(f'{d["slug"]}: {d["words"]} words, {d["image_count"]} pictures, {len(d["blocks"])} blocks')
    index(built)
