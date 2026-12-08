#!/usr/bin/env python3
"""Only Bridges: build the five backyard bridge how-to guides for tools/cms-backyard-guides.js.

Inputs : /workspace/backyard-bridges/0N-*.md   (text is used word for word)
         /workspace/backyard-bridges/images/NN-NN.png + manifest.json   (from Img Bot)
Outputs: img/guides/backyard/GG-NN.webp          (max 1400 px wide)
         data/cms/backyard/index.json            (pages, index cards, nav entries, image list)

Usage (from the repo root):
  python3 tools/build-backyard-guides.py [--src /workspace/backyard-bridges] [--allow-missing]
  git add img/guides/backyard data/cms/backyard tools && git commit -m "Backyard guides: images + pages"
  python3 tools/build-backyard-guides.py --oneliner      # prints the pinned one-liner for the commit just made

Without all 61 images the script stops (unless --allow-missing, which is only for a dry run of the text)."""
import argparse, glob, html, json, os, re, subprocess, sys

SRC_DEFAULT = "/workspace/backyard-bridges"
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(REPO, "img", "guides", "backyard")
OUT = os.path.join(REPO, "data", "cms", "backyard", "index.json")
MARK = re.compile(r"^> 🖼️ Illustration:\s*(.*)$")
LABELS = {  # short dropdown labels
    1: "Flat Plank Ditch Bridge", 2: "Arched Garden Bridge", 3: "Railed Footbridge on Concrete Piers",
    4: "Stone Slab Bridge", 5: "King-Post Truss Footbridge"}
E = lambda s: html.escape(s, quote=False)
EA = lambda s: html.escape(s, quote=True)


def inline(s):
    out, pos = [], 0
    for m in re.finditer(r"\*\*(.+?)\*\*", s):
        out.append(E(s[pos:m.start()])); out.append("<strong>" + E(m.group(1)) + "</strong>"); pos = m.end()
    out.append(E(s[pos:]))
    return "".join(out)


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48].strip("-")


def parse(path):
    """-> title, [ ('h2'|'h3'|'p'|'ul'|'fig', payload) ] in file order"""
    lines = open(path, encoding="utf-8").read().split("\n")
    title, items, para, ul = None, [], [], []
    def flush():
        nonlocal para, ul
        if para: items.append(("p", " ".join(para))); para = []
        if ul: items.append(("ul", ul)); ul = []
    for ln in lines:
        s = ln.rstrip()
        m = MARK.match(s)
        if m: flush(); items.append(("fig", m.group(1).strip())); continue
        if s.startswith("# ") and title is None: flush(); title = s[2:].strip(); continue
        if s.startswith("### "): flush(); items.append(("h3", s[4:].strip())); continue
        if s.startswith("## "): flush(); items.append(("h2", s[3:].strip())); continue
        if s.startswith("- "):
            if para: items.append(("p", " ".join(para))); para = []
            ul.append(s[2:].strip()); continue
        if not s.strip(): flush(); continue
        if s.startswith(">") or s.startswith("#") or s.startswith("|"): raise SystemExit("unexpected markdown line in %s: %r" % (path, s[:80]))
        if ul: items.append(("ul", ul)); ul = []
        para.append(s.strip())
    flush()
    return title, items


def plain(items, title):
    """the words of the guide, markers excluded (used for the word-for-word check)"""
    t = [title]
    for k, v in items:
        if k == "ul": t += v
        elif k != "fig": t.append(v)
    return re.sub(r"\*\*|\s+", " ", " ".join(t)).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=SRC_DEFAULT)
    ap.add_argument("--allow-missing", action="store_true")
    ap.add_argument("--oneliner", action="store_true")
    a = ap.parse_args()
    if a.oneliner:
        sha = subprocess.check_output(["git", "-C", REPO, "rev-parse", "HEAD"], text=True).strip()
        dirty = subprocess.check_output(["git", "-C", REPO, "status", "--porcelain", "img/guides/backyard", "data/cms/backyard", "tools"], text=True).strip()
        if dirty: sys.exit("uncommitted changes in img/guides/backyard, data/cms/backyard or tools; commit first:\n" + dirty)
        print('git push origin only-bridges-backyard-guides   # the commit must be on GitHub first\n')
        base = 'https://raw.githubusercontent.com/jcali0351/onlybridges/%s/' % sha
        tail = ' eval(await (await fetch(BG.raw+"tools/cms-backyard-guides.js")).text());'
        print('check only (no writes):')
        print('window.BG={raw:"%s",check:true};%s' % (base, tail))
        print('\nsave only (CMS, not published):')
        print('window.BG={raw:"%s"};%s' % (base, tail))
        print('\nsave + deploy:')
        print('window.BG={raw:"%s",deploy:true};%s' % (base, tail))
        return
    files = sorted(glob.glob(os.path.join(a.src, "0[1-5]-*.md")))
    if len(files) != 5: sys.exit("expected 5 guide files in %s, found %d" % (a.src, len(files)))
    manifest = {}
    mp = os.path.join(a.src, "images", "manifest.json")
    if os.path.exists(mp):
        m = json.load(open(mp))
        ents = m if isinstance(m, list) else (m.get("images") or m.get("items") or [dict(file=k, **v) if isinstance(v, dict) else dict(file=k, caption=v) for k, v in m.items()])
        for e in ents:
            f = os.path.basename(str(e.get("file") or e.get("filename") or e.get("name") or ""))
            if f: manifest[os.path.splitext(f)[0]] = e
    from PIL import Image
    os.makedirs(IMG_DIR, exist_ok=True)
    pages, missing, warn, nimg = [], [], [], 0
    for gi, path in enumerate(files, 1):
        title, items = parse(path)
        base = os.path.basename(path)[3:-3]
        slug = "how-to-" + base
        body, imgs, n, intro = [], [], 0, None
        for k, v in items:
            if k == "p" and intro is None: intro = v
            if k == "fig":
                n += 1; key = "%02d-%02d" % (gi, n); nimg += 1
                cap = v
                me = manifest.get(key)
                if me and (me.get("caption") or "").strip():
                    if me["caption"].strip() != v: warn.append("%s caption differs from the md marker; using the manifest caption" % key)
                    cap = me["caption"].strip()
                png = os.path.join(a.src, "images", key + ".png")
                if not os.path.exists(png): missing.append(key + ".png"); w = h = 0
                else:
                    im = Image.open(png).convert("RGB")
                    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
                    im.save(os.path.join(IMG_DIR, key + ".webp"), "WEBP", quality=82, method=6)
                    w, h = im.size
                imgs.append({"key": key, "path": "img/guides/backyard/%s.webp" % key, "alt": cap, "width": w, "height": h})
                body.append(("fig", '<figure class="obby-fig"><img src="{{RAW}}img/guides/backyard/%s.webp" alt="%s" width="%d" height="%d" loading="lazy" decoding="async"><figcaption>%s</figcaption></figure>' % (key, EA(cap), w, h, E(cap))))
            elif k == "h2": body.append(("h2", '<h2 id="%s">%s</h2>' % (slugify(v), E(v))))
            elif k == "h3": body.append(("h3", "<h3>%s</h3>" % E(v)))
            elif k == "p": body.append(("p", "<p>%s</p>" % inline(v)))
            elif k == "ul": body.append(("ul", "<ul>\n" + "\n".join("<li>%s</li>" % inline(x) for x in v) + "\n</ul>"))
        # blocks: head block (kicker + h1), then one Custom HTML block per h2 section (like the existing guides)
        head = '<div class="obgs-head"><p class="obgs-kicker"><a href="how-to.html">How To</a> · Backyard bridge guide %d of 5</p><h1>%s</h1></div>' % (gi, E(title))
        sections, cur = [], []
        for k, h in body:
            if k == "h2" and any(x[0] != "fig" for x in cur): sections.append(cur); cur = []
            cur.append((k, h))
        if cur: sections.append(cur)
        blocks_html = []
        first = sections[0] if sections else []
        blocks_html.append(head + '<div class="obgs-body">' + "\n".join(h for _, h in first) + "</div>")
        for sec in sections[1:]:
            blocks_html.append('<div class="obgs-body">' + "\n".join(h for _, h in sec) + "</div>")
        sentence = re.split(r"(?<=[.!?])\s+", intro)[0]
        pages.append({"n": gi, "slug": slug, "title": title, "label": LABELS[gi], "src": os.path.basename(path),
                      "seo_description": sentence[:300], "card_text": sentence, "hero": imgs[0]["path"] if imgs else "",
                      "hero_alt": imgs[0]["alt"] if imgs else "", "hero_w": imgs[0]["width"] if imgs else 0, "hero_h": imgs[0]["height"] if imgs else 0,
                      "blocks_html": blocks_html, "images": imgs, "words": plain(items, title)})
    # the word-for-word check: the visible text of the generated blocks (kicker and figures aside) must equal the md words
    for p in pages:
        t = " ".join(re.sub(r"<figure.*?</figure>|<p class=\"obgs-kicker\">.*?</p>", " ", b, flags=re.S) for b in p["blocks_html"])
        t = html.unescape(re.sub(r"<[^>]+>", "", t))
        if re.sub(r"\s+", "", t) != re.sub(r"\s+", "", p["words"]): sys.exit("TEXT MISMATCH in %s (generated text differs from the md)" % p["slug"])
        del p["words"]
    out = {"version": 1, "total_images": nimg, "pages": pages}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    if missing and not a.allow_missing:
        sys.exit("STOP: %d of %d images are missing (e.g. %s). Nothing written." % (len(missing), nimg, ", ".join(missing[:4])))
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for w in warn: print("warning:", w)
    print("wrote %s: %d pages, %d images%s" % (OUT, len(pages), nimg, " (%d MISSING, dry run)" % len(missing) if missing else ""))
    print("next: git add img/guides/backyard data/cms/backyard tools && git commit && git push, then: python3 tools/build-backyard-guides.py --oneliner")


main()
