#!/usr/bin/env python3
"""Only Bridges: build the bridge engineering careers guide (one page, About submenu) for tools/cms-careers.js.

Inputs : /workspace/bridge-careers/bridge-engineering-careers.md          (text is used word for word)
         /workspace/bridge-careers/images/NN.png + manifest.json           (13 illustrations from Img Bot)
         /workspace/bridge-careers/images/reader-captions.json             (visible figcaptions, keyed 01.png-13.png)
Outputs: img/guides/careers/NN.webp          (max 1600 px wide)
         data/cms/careers/index.json          (page blocks, images, nav entry)

Usage (from the repo root):
  python3 tools/build-careers.py [--src /workspace/bridge-careers]
  git add img/guides/careers data/cms/careers tools && git commit -m "Careers guide: ..." && git push origin only-bridges-careers
  python3 tools/build-careers.py --oneliner      # prints the pinned check / save-only / deploy one-liners

Refuses (nothing written) unless all 13 images are present and the manifest captions equal the md markers.
Checks on the generated HTML: word for word against the md (figures aside; the page adds no kicker), exactly 13 figures each
with a visible figcaption equal to its reader caption and a non-empty alt (Img Bot's manifest caption, or the reader caption when
the manifest caption is longer than ALT_MAX = 160 characters), the salary table as a real <table>, every Sources URL as a working <a>, only the
CMS Custom HTML (ADVANCED) tags and attributes, no style attributes, no url(), no raw marker lines, balanced blocks."""
import argparse, html, json, os, re, subprocess, sys
from html.parser import HTMLParser

SRC_DEFAULT = "/workspace/bridge-careers"
MD_NAME = "bridge-engineering-careers.md"
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(REPO, "img", "guides", "careers")
OUT = os.path.join(REPO, "data", "cms", "careers", "index.json")
N_IMAGES = 13
MAX_W = 1600
SLUG = "bridge-engineering-careers"          # an About-submenu page, not a How To guide, so no "how-to-" prefix
NAV = {"label": "Bridge engineering careers", "link": SLUG}
ALT_MAX = 160
MARK = re.compile(r"^> 🖼️ Illustration:\s*(.*)$")
E = lambda s: html.escape(s, quote=False)
EA = lambda s: html.escape(s, quote=True)

# the CMS sanitizer's Custom HTML (ADVANCED) allowlist (platform/cms/render.py _Cleaner)
TAGS_OK = {"p", "br", "b", "strong", "i", "em", "u", "a", "ul", "ol", "li", "h2", "h3", "h4", "blockquote", "hr", "small", "span",
           "div", "section", "article", "figure", "figcaption", "img", "table", "thead", "tbody", "tr", "td", "th",
           "h1", "h5", "h6", "iframe", "button", "code", "pre", "sup", "sub", "dl", "dt", "dd", "picture", "source", "video"}
ATTRS_OK = {"href", "title", "alt", "src", "srcset", "width", "height", "class", "id", "target", "rel", "colspan", "rowspan",
            "loading", "allowfullscreen", "controls", "type", "aria-label", "role"}


def fail(msg): sys.exit("STOP: " + msg)


def inline(s):
    """**bold** and bare https:// URLs -> HTML; everything else escaped. The URL text itself stays visible."""
    out, pos = [], 0
    rx = re.compile(r"\*\*(.+?)\*\*|(https?://[^\s<>\"]+)")
    for m in rx.finditer(s):
        out.append(E(s[pos:m.start()]))
        if m.group(1) is not None:
            out.append("<strong>" + inline(m.group(1)) + "</strong>")
        else:
            url = m.group(2); tail = ""
            while url and url[-1] in ".,;:)":
                tail = url[-1] + tail; url = url[:-1]
            out.append('<a href="%s" rel="noopener">%s</a>%s' % (EA(url), E(url), E(tail)))
        pos = m.end()
    out.append(E(s[pos:]))
    return "".join(out)


def slugify(s): return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48].strip("-")


def parse(path):
    """-> title, [ ('h2'|'h3'|'p'|'ul'|'ol'|'table'|'fig', payload) ] in file order.
    A blank line between two items of the same list does not split the list (Markdown loose list)."""
    lines = open(path, encoding="utf-8").read().split("\n")
    title, items = None, []
    is_ul = lambda s: s.startswith("- ")
    is_ol = lambda s: re.match(r"^\d+\. ", s) is not None
    i = 0
    def collect(pred, strip_rx):
        nonlocal i
        got = []
        while i < len(lines):
            s = lines[i].rstrip()
            if pred(s): got.append(re.sub(strip_rx, "", s).strip()); i += 1; continue
            if not s.strip():
                j = i
                while j < len(lines) and not lines[j].strip(): j += 1
                if j < len(lines) and pred(lines[j].rstrip()): i = j; continue
            break
        return got
    while i < len(lines):
        s = lines[i].rstrip()
        if not s.strip(): i += 1; continue
        m = MARK.match(s)
        if m: items.append(("fig", m.group(1).strip())); i += 1; continue
        if s.startswith("> "): fail("unexpected quote line in %s: %r" % (path, s[:80]))
        if s.startswith("# ") and title is None: title = s[2:].strip(); i += 1; continue
        if s.startswith("### "): items.append(("h3", s[4:].strip())); i += 1; continue
        if s.startswith("## "): items.append(("h2", s[3:].strip())); i += 1; continue
        if is_ul(s): items.append(("ul", collect(is_ul, r"^- "))); continue
        if is_ol(s): items.append(("ol", collect(is_ol, r"^\d+\. "))); continue
        if s.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].rstrip().startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{3,}:?", c) for c in cells): rows.append(cells)
                i += 1
            items.append(("table", rows)); continue
        para = []
        while i < len(lines):
            t = lines[i].rstrip()
            if not t.strip() or MARK.match(t) or t.startswith("#") or t.startswith(">") or t.startswith("|") or is_ul(t) or is_ol(t): break
            para.append(t.strip()); i += 1
        items.append(("p", " ".join(para)))
    return title, items


def md_plain(title, items):
    """the md's words, markers excluded, markdown syntax removed (for the word-for-word check)"""
    t = [title]
    for k, v in items:
        if k == "fig": continue
        if k in ("ul", "ol"): t += v
        elif k == "table":
            for r in v: t += r
        else: t.append(v)
    return norm_text(" ".join(t))


def norm_text(s):
    s = s.replace("**", "")
    return re.sub(r"\s+", " ", s).strip()


class TagAudit(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.bad, self.stack, self.figs, self.tables, self.links, self.markers = [], [], 0, 0, [], 0
        self.fig_alt, self.fig_cap, self._in_cap = [], [], False
    def handle_starttag(self, tag, attrs):
        if tag not in TAGS_OK: self.bad.append("tag <%s>" % tag)
        for k, v in attrs:
            if k not in ATTRS_OK: self.bad.append("attribute %s on <%s>" % (k, tag))
            if k == "style": self.bad.append("style attribute on <%s>" % tag)
        if tag not in ("img", "br", "hr", "source"): self.stack.append(tag)
        if tag == "figure": self.figs += 1
        if tag == "table": self.tables += 1
        if tag == "figcaption": self._in_cap = True; self.fig_cap.append("")
        if tag == "img": self.fig_alt.append(dict(attrs).get("alt", ""))
        if tag == "a": self.links.append(dict(attrs).get("href", ""))
    def handle_endtag(self, tag):
        if tag == "figcaption": self._in_cap = False
        if tag in ("img", "br", "hr", "source"): return
        if not self.stack or self.stack[-1] != tag: self.bad.append("unbalanced </%s> (open: %s)" % (tag, self.stack[-1:] ))
        else: self.stack.pop()
    def handle_data(self, d):
        if self._in_cap: self.fig_cap[-1] += d
        if "Illustration:" in d or "🖼" in d: self.markers += 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=SRC_DEFAULT)
    ap.add_argument("--oneliner", action="store_true")
    a = ap.parse_args()
    if a.oneliner:
        paths = ["tools/cms-careers.js", "tools/build-careers.py", "img/guides/careers", "data/cms/careers"]
        dirty = subprocess.check_output(["git", "-C", REPO, "status", "--porcelain", "--"] + paths, text=True).strip()
        if dirty: sys.exit("uncommitted work in %s; commit first:\n%s" % (", ".join(paths), dirty))
        ix = os.path.join(REPO, "data", "cms", "careers", "index.json")
        if not os.path.exists(ix) or not json.load(open(ix)).get("complete"): sys.exit("data/cms/careers/index.json is missing or incomplete")
        sha = subprocess.check_output(["git", "-C", REPO, "rev-parse", "HEAD"], text=True).strip()
        if not subprocess.check_output(["git", "-C", REPO, "branch", "-r", "--contains", sha], text=True).strip():
            sys.exit("this commit is not pushed yet: git push origin only-bridges-careers (raw.githubusercontent only serves pushed commits)")
        raw = "https://raw.githubusercontent.com/jcali0351/onlybridges/%s/" % sha
        run = lambda extra: 'window.CR={raw:"%s"%s}; eval(await (await fetch(CR.raw+"tools/cms-careers.js")).text());' % (raw, extra)
        print("# 1. check only (no writes):\n" + run(",check:true"))
        print("\n# 2. save in the CMS, do not publish:\n" + run(""))
        print("\n# 3. save and publish:\n" + run(",deploy:true"))
        return

    md = os.path.join(a.src, MD_NAME)
    if not os.path.exists(md): fail("missing " + md)
    title, items = parse(md)
    if not title: fail("no # title in " + md)
    figs = [v for k, v in items if k == "fig"]
    if len(figs) != N_IMAGES: fail("expected %d illustration markers in the md, found %d" % (N_IMAGES, len(figs)))

    # manifest: file NN.png <-> marker N <-> exact caption
    mp = os.path.join(a.src, "images", "manifest.json")
    if not os.path.exists(mp): fail("missing " + mp)
    man = json.load(open(mp, encoding="utf-8"))
    ents = man if isinstance(man, list) else (man.get("images") or man.get("items") or [])
    by_marker = {}
    for e in ents:
        f = os.path.basename(str(e.get("file") or ""))
        mk = e.get("marker")
        if mk is None:
            mm = re.match(r"(\d+)", f); mk = int(mm.group(1)) if mm else None
        if mk is not None: by_marker[int(mk)] = e
    missing, mismatch = [], []
    for n in range(1, N_IMAGES + 1):
        png = os.path.join(a.src, "images", "%02d.png" % n)
        if not os.path.exists(png) or os.path.getsize(png) < 1000: missing.append("%02d.png" % n)
        e = by_marker.get(n)
        if not e: mismatch.append("manifest has no entry for marker %d" % n); continue
        if os.path.basename(str(e.get("file"))) != "%02d.png" % n: mismatch.append("manifest marker %d points at %s" % (n, e.get("file")))
        if (e.get("caption") or "").strip() != figs[n - 1]: mismatch.append("marker %d: manifest caption differs from the md marker" % n)
    if missing: fail("%d of %d images are missing (%s). Nothing written." % (len(missing), N_IMAGES, ", ".join(missing)))
    if mismatch: fail("; ".join(mismatch) + ". Nothing written.")
    rp = os.path.join(a.src, "images", "reader-captions.json")
    if not os.path.exists(rp): fail("missing " + rp + ". Nothing written.")
    rc = json.load(open(rp, encoding="utf-8"))
    if isinstance(rc, list): rc = {os.path.basename(str(e.get("file"))): e.get("caption") for e in rc}
    readers, rbad = [], []
    for n in range(1, N_IMAGES + 1):
        c = (rc.get("%02d.png" % n) or "").strip()
        if not c or "TBD" in c.upper(): rbad.append("%02d.png" % n)
        readers.append(c)
    if rbad: fail("reader-captions.json has no usable caption for " + ", ".join(rbad) + ". Nothing written.")
    alts = []
    for n in range(1, N_IMAGES + 1):
        mc = figs[n - 1]
        alts.append(mc if len(mc) <= ALT_MAX else readers[n - 1])

    from PIL import Image
    os.makedirs(IMG_DIR, exist_ok=True)
    images = []
    for n in range(1, N_IMAGES + 1):
        key = "%02d" % n
        im = Image.open(os.path.join(a.src, "images", key + ".png")).convert("RGB")
        if im.width > MAX_W: im = im.resize((MAX_W, round(im.height * MAX_W / im.width)), Image.LANCZOS)
        im.save(os.path.join(IMG_DIR, key + ".webp"), "WEBP", quality=82, method=6)
        images.append({"key": key, "path": "img/guides/careers/%s.webp" % key, "alt": alts[n - 1], "caption": readers[n - 1],
                       "alt_source": "manifest" if alts[n - 1] == figs[n - 1] else "reader", "width": im.size[0], "height": im.size[1]})

    # ---- HTML ----
    body, fno = [], 0
    for k, v in items:
        if k == "fig":
            fno += 1; img = images[fno - 1]
            body.append(("fig", '<figure class="obcr-fig"><img src="{{RAW}}%s" alt="%s" width="%d" height="%d" loading="lazy"><figcaption>%s</figcaption></figure>'
                         % (img["path"], EA(img["alt"]), img["width"], img["height"], E(img["caption"]))))
        elif k == "h2": body.append(("h2", '<h2 id="%s">%s</h2>' % (slugify(v), E(v))))
        elif k == "h3": body.append(("h3", "<h3>%s</h3>" % E(v)))
        elif k == "p": body.append(("p", "<p>%s</p>" % inline(v)))
        elif k in ("ul", "ol"): body.append((k, "<%s>\n%s\n</%s>" % (k, "\n".join("<li>%s</li>" % inline(x) for x in v), k)))
        elif k == "table":
            head, rows = v[0], v[1:]
            h = '<div class="obcr-table-wrap"><table class="obcr-table"><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>' % (
                "".join("<th>%s</th>" % inline(c) for c in head),
                "".join("<tr>%s</tr>" % "".join(("<th>%s</th>" if j == 0 else "<td>%s</td>") % inline(c) for j, c in enumerate(r)) for r in rows))
            body.append(("table", h))

    # blocks: head block (h1 + everything before the first h2), then one Custom HTML block per h2 section. No kicker (not in the source).
    head = '<div class="obgs-head"><h1>%s</h1></div>' % E(title)
    sections, cur = [], []
    for k, h in body:
        if k == "h2" and cur: sections.append(cur); cur = []
        cur.append(h)
    if cur: sections.append(cur)
    blocks = [head + '<div class="obgs-body obcr">' + "\n".join(sections[0]) + "</div>"]
    for sec in sections[1:]:
        blocks.append('<div class="obgs-body obcr">' + "\n".join(sec) + "</div>")

    # ---- checks ----
    allhtml = "\n".join(blocks)
    au = TagAudit(); au.feed(allhtml); au.close()
    if au.stack: au.bad.append("unclosed " + ",".join(au.stack))
    if au.bad: fail("HTML not allowed: " + "; ".join(sorted(set(au.bad))))
    if re.search(r"url\s*\(|\sstyle\s*=", allhtml): fail("style attribute or url() in the HTML")
    if au.markers: fail("a raw illustration marker is left in the HTML")
    if au.figs != N_IMAGES: fail("%d figures in the HTML, expected %d" % (au.figs, N_IMAGES))
    if [c.strip() for c in au.fig_cap] != readers: fail("a figure's visible figcaption is not its reader caption")
    if au.fig_alt != alts: fail("a figure's alt text is not the expected alt")
    if any(not (x or "").strip() for x in au.fig_alt): fail("a figure has an empty alt text")
    if any(len(x) > ALT_MAX for x in au.fig_alt): fail("a figure's alt text is longer than %d characters" % ALT_MAX)
    if "obgs-kicker" in allhtml: fail("a kicker is present, but the source has none")
    if allhtml.count("<img ") != N_IMAGES: fail("img count is not %d" % N_IMAGES)
    tables = [v for k, v in items if k == "table"]
    if len(tables) != 1 or au.tables != 1: fail("expected exactly one salary table (md %d, html %d)" % (len(tables), au.tables))
    src_i = next((i for i, (k, v) in enumerate(items) if k == "h2" and v.strip() == "Sources"), None)
    if src_i is None: fail("no Sources section")
    src_urls = re.findall(r"https?://[^\s<>\"]+", " ".join(" ".join(v) if isinstance(v, list) and v and isinstance(v[0], str) else str(v) for k, v in items[src_i + 1:] if k != "fig"))
    src_urls = [u.rstrip(".,;:)") for u in src_urls]
    linked = [html.unescape(u) for u in au.links]
    not_linked = [u for u in src_urls if u not in linked]
    if not src_urls or not_linked: fail("Sources URLs not linked: " + ", ".join(not_linked or ["(none found)"]))
    # word for word
    gen = re.sub(r"<figure.*?</figure>", " ", allhtml, flags=re.S)
    gen = norm_text(html.unescape(re.sub(r"<[^>]+>", " ", gen)))
    want = md_plain(title, items)
    if gen != want:
        import difflib
        sm = difflib.SequenceMatcher(None, want, gen)
        for op, a1, a2, b1, b2 in sm.get_opcodes():
            if op != "equal": fail("TEXT MISMATCH (%s): md %r vs html %r" % (op, want[max(0, a1 - 40):a2 + 40], gen[max(0, b1 - 40):b2 + 40]))
    intro = next(v for k, v in items if k == "p")
    sentence = re.split(r"(?<=[.!?])\s+", intro)[0]
    out = {"version": 1, "complete": True, "total_images": N_IMAGES,
           "page": {"slug": SLUG, "title": title, "seo_title": title + " | Only Bridges", "seo_description": sentence[:300],
                    "src": MD_NAME, "blocks_html": blocks, "block_ids": ["crb%02d" % (i + 1) for i in range(len(blocks))],
                    "images": images},
           "nav": NAV, "sources_links": src_urls, "salary_table_rows": len(tables[0]) - 1}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("wrote %s: 1 page (%s), %d blocks, %d figures, %d Sources links; text word for word ok" % (OUT, SLUG, len(blocks), N_IMAGES, len(src_urls)))
    print("next: git add img/guides/careers data/cms/careers tools && git commit && git push origin only-bridges-careers, then: python3 tools/build-careers.py --oneliner")


main()
