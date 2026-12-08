#!/usr/bin/env python3
"""Only Bridges: build the Blog (listing page + posts) for tools/cms-blog.js.

Inputs : /workspace/ob-blog/posts/*.md      (front matter + markdown; the text is used word for word)
         /workspace/ob-blog/images/...      (hero_image and inline images named in the posts)
Outputs: img/blog/<name>.webp               (max 1400 px wide)
         data/cms/blog/index.json           (the listing page, the posts, nav entry, image list)

Post format (front matter): title, slug, date, author, category, excerpt, hero_image, hero_alt, hero_credit
  body: ## / ### / #### headings, paragraphs, - and 1. lists, > quotes, | tables |, **bold**, *italic*, [links](https://...)
  images on their own line:  ![alt](images/01-02.jpg "Caption | Credit: Name / Source, Licence")
  The first "# Title" line in the body is dropped (the title comes from the front matter and must match it).

Usage (from the repo root):
  python3 tools/build-blog.py [--src /workspace/ob-blog] [--expect 4] [--allow-missing]

Launch size: 4 posts (files NN-*.md in <src>/posts; add --expect N to change). Every post needs its hero image and its inline
images, and every credit must be filled in. The build refuses otherwise (missing posts, missing images, empty/TBD credits)
unless --allow-missing (local previews only: the data is marked incomplete and the installer refuses it).
  git add img/blog data/cms/blog tools cms && git commit -m "Blog: images + pages" && git push origin only-bridges-blog
  python3 tools/build-blog.py --oneliner            # pinned one-liners for the commit just pushed
  python3 tools/build-blog.py --oneliner --check    # only the check-only one-liner (no data needed)

Refuses (nothing written) when an image is missing or a credit is empty/TBD, unless --allow-missing (dry run only; the
installer refuses that data because the images have no size).
Every block is balanced HTML that uses only the CMS's Custom HTML (ADVANCED) tags: div, section, article, figure, figcaption,
img, table/thead/tbody/tr/th/td, h1-h6, p, a, ul/ol/li, blockquote, span, strong, em, hr. Classes only, no style attributes."""
import argparse, glob, html, json, math, os, re, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DEFAULT = "/workspace/ob-blog"
E = lambda s: html.escape(s, quote=False)
EA = lambda s: html.escape(s, quote=True)
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
LISTING_TITLE = "The Only Bridges Blog"
LISTING_LEAD = "Guides, history and records from the world of bridges."
IMG_RE = re.compile(r'^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"(.*)")?\)\s*$')


def fail(msg): sys.exit("STOP: " + msg)


def front_matter(text, path):
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m: fail("%s: no front matter" % path)
    fm = {}
    for ln in m.group(1).split("\n"):
        if not ln.strip(): continue
        k, _, v = ln.partition(":")
        v = v.strip()
        if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'": v = v[1:-1]
        fm[k.strip()] = v
    for k in ("title", "slug", "date", "author", "category", "excerpt", "hero_image", "hero_alt", "hero_credit"):
        if not fm.get(k): fail("%s: front matter field '%s' is missing" % (path, k))
    if not re.fullmatch(r"[a-z0-9-]+", fm["slug"]) or len("blog-" + fm["slug"]) > 40: fail("%s: slug must be a-z0-9- and 'blog-'+slug at most 40 characters" % path)
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", fm["date"]): fail("%s: date must be YYYY-MM-DD" % path)
    return fm, text[m.end():]


def inline(s):
    """**bold**, *italic*, [text](url) -> HTML (everything else escaped)"""
    pats = [(re.compile(r"\*\*(.+?)\*\*"), "strong"), (re.compile(r"\*(?!\s)(.+?)(?<!\s)\*"), "em"), (re.compile(r"\[([^\]]+)\]\(([^)\s]+)\)"), "a")]
    best = None
    for rx, kind in pats:
        m = rx.search(s)
        if m and (best is None or m.start() < best[0].start()): best = (m, kind)
    if not best: return E(s)
    m, kind = best
    pre, post = E(s[:m.start()]), inline(s[m.end():])
    if kind == "a":
        url = m.group(2)
        if not re.match(r"^(https?://|[a-z0-9._/#-]+$)", url): fail("unsafe link: " + url)
        return pre + '<a href="%s" rel="noopener">%s</a>' % (EA(url), inline(m.group(1))) + post
    return pre + "<%s>%s</%s>" % (kind, inline(m.group(1)), kind) + post


def slugify(s): return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48].strip("-")
def nice_date(d): y, m, dd = d.split("-"); return "%s %d, %s" % (MONTHS[int(m) - 1], int(dd), y)


def split_caption(cap, where):
    if cap is None or "| Credit:" not in cap: fail("%s: image needs \"Caption | Credit: ...\"" % where)
    c, _, cr = cap.rpartition("| Credit:")
    return c.strip(), cr.strip()


def check_credit(cr, where, allow):
    if (not cr.strip() or re.fullmatch(r"(?i)\s*(tbd|todo|\?+|n/?a)?\s*", cr) or re.search(r"(?i)\btbd\b", cr)) and not allow:
        fail("%s: credit is empty or TBD" % where)


def parse_body(body, fm, path):
    """-> list of (kind, payload) in order: h2/h3/h4/p/ul/ol/quote/table/img/hr"""
    lines = body.strip("\n").split("\n")
    items, i = [], 0
    first_h1 = False
    while i < len(lines):
        s = lines[i].rstrip()
        if not s.strip(): i += 1; continue
        if s.startswith("# ") and not first_h1:
            first_h1 = True
            if s[2:].strip() != fm["title"]: fail("%s: the '# ' heading differs from the front matter title" % path)
            i += 1; continue
        m = re.match(r"^(#{2,4}) (.+)$", s)
        if m: items.append(("h%d" % len(m.group(1)), m.group(2).strip())); i += 1; continue
        if s.startswith("#"): fail("%s: unsupported heading line %r" % (path, s[:60]))
        if re.fullmatch(r"-{3,}|\*{3,}", s.strip()): items.append(("hr", None)); i += 1; continue
        m = IMG_RE.match(s)
        if m: items.append(("img", (m.group(1), m.group(2), m.group(3)))); i += 1; continue
        if s.startswith("!["): fail("%s: unreadable image line %r" % (path, s[:80]))
        if s.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"): rows.append(lines[i].strip()); i += 1
            cells = lambda r: [c.strip() for c in r.strip("|").split("|")]
            if len(rows) < 2 or not re.fullmatch(r"\|?[\s:|-]+\|?", rows[1]): fail("%s: a table needs a header and a |---| line" % path)
            items.append(("table", (cells(rows[0]), [cells(r) for r in rows[2:]]))); continue
        if s.startswith(">"):
            q = []
            while i < len(lines) and lines[i].startswith(">"): q.append(lines[i][1:].strip()); i += 1
            items.append(("quote", " ".join(x for x in q if x))); continue
        m = re.match(r"^(-|\*|\d+\.) +(.+)$", s)
        if m:
            ordered = m.group(1)[0].isdigit(); li = []
            while i < len(lines):
                mm = re.match(r"^(-|\*|\d+\.) +(.+)$", lines[i].rstrip())
                if not mm or mm.group(1)[0].isdigit() != ordered: break
                li.append(mm.group(2).strip()); i += 1
            if i < len(lines) and re.match(r"^\s+(-|\*|\d+\.) ", lines[i]): fail("%s: nested lists are not supported" % path)
            items.append(("ol" if ordered else "ul", li)); continue
        para = [s.strip()]; i += 1
        while i < len(lines) and lines[i].strip() and not re.match(r"^(#|\||>|!\[|(-|\*|\d+\.) +\S)", lines[i]): para.append(lines[i].strip()); i += 1
        items.append(("p", " ".join(para)))
    return items


def md_words(body, title):
    """independent plain-text of the markdown body (images excluded), for the word-for-word check"""
    out = []
    first = True
    for ln in body.strip("\n").split("\n"):
        s = ln.strip()
        if not s or IMG_RE.match(s) or re.fullmatch(r"\|?[\s:|-]+\|?", s) or re.fullmatch(r"-{3,}|\*{3,}", s): continue
        if first and s.startswith("# "): first = False; continue
        s = re.sub(r"^#{1,6} +|^> ?|^(-|\*) +|^\d+\. +", "", s)
        s = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", s).replace("|", " ")
        s = re.sub(r"\*+", "", s)
        out.append(s)
    return re.sub(r"\s+", "", " ".join(out))


def fig(key, alt, cap, credit, w, h, cls="obblog-fig"):
    return ('<figure class="%s"><img src="{{RAW}}img/blog/%s.webp" alt="%s" width="%d" height="%d" loading="lazy" decoding="async">'
            '<figcaption><span class="obblog-cap">%s</span> <span class="obblog-credit">Credit: %s</span></figcaption></figure>') % (cls, key, EA(alt), w, h, E(cap), E(credit)) if cap else \
           ('<figure class="%s"><img src="{{RAW}}img/blog/%s.webp" alt="%s" width="%d" height="%d" decoding="async">'
            '<figcaption><span class="obblog-credit">%s</span></figcaption></figure>') % (cls, key, EA(alt), w, h, E(credit))


def convert(src_dir, rel, key, img_dir, missing, imgs_out):
    from PIL import Image
    base = os.path.splitext(rel)[0]
    cand = [os.path.join(src_dir, rel)] + [os.path.join(src_dir, base + e) for e in (".jpg", ".jpeg", ".png", ".webp")]
    cand += [os.path.join(src_dir, os.path.dirname(rel), os.path.basename(base) + e) for e in (".jpg", ".jpeg", ".png", ".webp")]
    f = next((c for c in cand if os.path.isfile(c)), None)
    if not f: missing.append(rel); return 0, 0
    im = Image.open(f).convert("RGB")
    if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
    os.makedirs(img_dir, exist_ok=True)
    im.save(os.path.join(img_dir, key + ".webp"), "WEBP", quality=82, method=6)
    return im.size


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=SRC_DEFAULT)
    ap.add_argument("--out", default=os.path.join(REPO, "data", "cms", "blog", "index.json"))
    ap.add_argument("--img-dir", default=os.path.join(REPO, "img", "blog"))
    ap.add_argument("--allow-missing", action="store_true")
    ap.add_argument("--expect", type=int, default=4, help="number of posts the blog launches with (default 4)")
    ap.add_argument("--oneliner", action="store_true")
    ap.add_argument("--check", action="store_true", help="with --oneliner: only the check-only line")
    a = ap.parse_args()
    if a.oneliner:
        paths = ["tools/cms-blog.js", "tools/build-blog.py", "cms/obblog.css"] + ([] if a.check else ["img/blog", "data/cms/blog"])
        dirty = subprocess.check_output(["git", "-C", REPO, "status", "--porcelain", "--"] + paths, text=True).strip()
        if dirty: sys.exit("uncommitted work in %s; commit first:\n%s" % (", ".join(paths), dirty))
        if not a.check:
            ix = os.path.join(REPO, "data", "cms", "blog", "index.json")
            if not os.path.exists(ix) or not json.load(open(ix)).get("complete"): sys.exit("data/cms/blog/index.json is missing or incomplete (run the build without --allow-missing and commit it)")
        sha = subprocess.check_output(["git", "-C", REPO, "rev-parse", "HEAD"], text=True).strip()
        if not subprocess.check_output(["git", "-C", REPO, "branch", "-r", "--contains", sha], text=True).strip(): sys.exit("this commit is not pushed yet: git push origin only-bridges-blog (raw.githubusercontent only serves pushed commits)")
        raw = "https://raw.githubusercontent.com/jcali0351/onlybridges/%s/" % sha
        run = lambda extra: 'window.BL={raw:"%s"%s}; eval(await (await fetch(BL.raw+"tools/cms-blog.js")).text());' % (raw, extra)
        print("# 1. check only (no writes):\n" + run(",check:true"))
        if not a.check:
            print("\n# 2. save in the CMS, do not publish:\n" + run(""))
            print("\n# 3. save and publish:\n" + run(",deploy:true"))
        return
    allmd = sorted(glob.glob(os.path.join(a.src, "posts", "*.md")))
    files = [f for f in allmd if re.match(r"^\d{2}-", os.path.basename(f))]   # posts are NN-<slug>.md
    skipped = [os.path.basename(f) for f in allmd if f not in files]
    if skipped: print("ignoring non-post markdown: " + ", ".join(skipped))
    img_dir_src = os.path.join(a.src, "images")
    have = sorted(os.path.basename(x) for x in glob.glob(os.path.join(img_dir_src, "*")) if os.path.isfile(x)) if os.path.isdir(img_dir_src) else []
    print("found %d post(s): %s" % (len(files), ", ".join(os.path.basename(f) for f in files)))
    print("found %d image file(s) in %s" % (len(have), img_dir_src))
    if len(files) != a.expect:   # always refuse: --allow-missing only relaxes images and credits
        fail("expected %d posts in %s/posts, found %d (%s). Nothing written." % (a.expect, a.src, len(files), ", ".join(os.path.basename(f) for f in files) or "none"))
    if not files: fail("no posts in %s/posts" % a.src)
    posts, missing, nimg = [], [], 0
    for path in files:
        fm, body = front_matter(open(path, encoding="utf-8").read(), path)
        items = parse_body(body, fm, path)
        where = os.path.basename(path)
        check_credit(fm["hero_credit"], where + " hero_credit", a.allow_missing)
        stem = lambda rel: os.path.splitext(os.path.basename(rel))[0]
        imgs = []
        hk = stem(fm["hero_image"])
        hw, hh = convert(a.src, fm["hero_image"], hk, a.img_dir, missing, imgs)
        imgs.append({"key": hk, "path": "img/blog/%s.webp" % hk, "alt": fm["hero_alt"], "width": hw, "height": hh, "role": "hero"})
        hero_credit = fm["hero_credit"] if re.match(r"(?i)(photo|credit|image|source)", fm["hero_credit"]) else "Photo: " + fm["hero_credit"]
        hero_credit = re.sub(r"^(?i:credit):\s*", "Credit: ", hero_credit)
        out, nref = [], 0
        for k, v in items:
            if k in ("h2", "h3", "h4"): out.append("<%s%s>%s</%s>" % (k, ' id="%s"' % slugify(v) if k == "h2" else "", inline(v), k))
            elif k == "p": out.append("<p>%s</p>" % inline(v))
            elif k == "hr": out.append("<hr>")
            elif k == "quote": out.append("<blockquote><p>%s</p></blockquote>" % inline(v))
            elif k in ("ul", "ol"): out.append("<%s>\n%s\n</%s>" % (k, "\n".join("<li>%s</li>" % inline(x) for x in v), k))
            elif k == "table":
                hd, rows = v
                out.append('<div class="obblog-table-wrap"><table class="obblog-table"><thead><tr>%s</tr></thead><tbody>%s</tbody></table></div>' % (
                    "".join("<th>%s</th>" % inline(c) for c in hd), "".join("<tr>%s</tr>" % "".join("<td>%s</td>" % inline(c) for c in r) for r in rows)))
            elif k == "img":
                alt, rel, cap = v; nref += 1
                c, cr = split_caption(cap, "%s image %s" % (where, rel)); check_credit(cr, "%s image %s" % (where, rel), a.allow_missing)
                key = stem(rel)
                if any(x["key"] == key for x in imgs): fail("%s: image name %s used twice" % (where, key))
                w, h = convert(a.src, rel, key, a.img_dir, missing, imgs)
                imgs.append({"key": key, "path": "img/blog/%s.webp" % key, "alt": alt, "width": w, "height": h, "role": "inline"})
                out.append(fig(key, alt, c, cr, w, h))
        words = len(re.findall(r"\S+", " ".join(l for l in body.split("\n") if not IMG_RE.match(l.strip()))))
        if nref < 1 and not a.allow_missing: fail("%s: no inline images (each post needs its hero and its inline images)" % where)
        posts.append({"fm": fm, "src": where, "inline_refs": nref, "imgs": imgs, "body_html": out, "hero_credit": hero_credit, "mins": max(1, math.ceil(words / 220)), "body_plain": md_words(body, fm["title"])})
        nimg += len(imgs)
    posts.sort(key=lambda p: p["fm"]["date"], reverse=True)  # stable: the same date keeps file order
    for n, p in enumerate(posts, 1): p["n"] = n; p["slug"] = "blog-" + p["fm"]["slug"]
    if len({p["slug"] for p in posts}) != len(posts): fail("two posts have the same slug")
    # ---- blocks ----
    def meta(p, extra=""):
        fm = p["fm"]
        return '<p class="obblog-meta"><span class="obblog-cat">%s</span> <span class="obblog-date">%s</span> · %d min read%s</p>' % (E(fm["category"]), nice_date(fm["date"]), p["mins"], extra)
    out_posts = []
    for p in posts:
        fm = p["fm"]; hero = p["imgs"][0]
        crumbs = '<p class="obblog-crumbs"><a href="index.html">Home</a> <span class="obblog-sep">›</span> <a href="blog.html">Blog</a> <span class="obblog-sep">›</span> <span>%s</span></p>' % E(fm["title"])
        b1 = '<div class="obblog"><section class="obblog-hero obblog-hero-post">%s%s<h1>%s</h1><p class="obblog-lead">%s</p></section></div>' % (
            crumbs, meta(p, " · By %s" % E(fm["author"])), E(fm["title"]), E(fm["excerpt"]))
        cover = fig(hero["key"], hero["alt"], "", p["hero_credit"], hero["width"], hero["height"], "obblog-cover").replace('loading="lazy" ', "")
        b2 = '<div class="obblog"><article class="obblog-article">%s\n%s</article></div>' % (cover, "\n".join(p["body_html"]))
        others = [q for q in posts if q is not p][:3]  # newest first (posts are sorted by date), at most 3
        b3 = '<div class="obblog"><section class="obblog-related"><h2>More from the blog</h2><ul>%s<li><a class="obblog-all" href="blog.html">All posts</a></li></ul></section></div>' % "".join(
            '<li><a href="%s.html">%s</a></li>' % (q["slug"], E(q["fm"]["title"])) for q in others)
        out_posts.append({"n": p["n"], "slug": p["slug"], "title": fm["title"], "src": p["src"], "date": fm["date"], "seo_description": fm["excerpt"][:300],
                          "blocks_html": [b1, b2, b3], "images": p["imgs"], "words": p["body_plain"]})
    cards = []
    for idx, p in enumerate(posts):
        fm = p["fm"]; hero = p["imgs"][0]; href = p["slug"] + ".html"
        cards.append('<article class="obblog-card%s"><a class="obblog-card-fig" href="%s"><img src="{{RAW}}img/blog/%s.webp" alt="%s" width="%d" height="%d" loading="lazy" decoding="async"></a>'
                     '<div class="obblog-card-body">%s<h3><a href="%s">%s</a></h3><p class="obblog-intro">%s</p><p><a class="obblog-read" href="%s">Read more</a></p></div></article>' % (
                         " is-feature" if idx == 0 else "", href, hero["key"], EA(hero["alt"]), hero["width"], hero["height"], meta(p), href, E(fm["title"]), E(fm["excerpt"]), href))
    listing_html = ('<div class="obblog"><section class="obblog-hero"><p class="obblog-crumbs"><a href="index.html">Home</a> <span class="obblog-sep">›</span> <span>Blog</span></p>'
                    '<h1>%s</h1><p class="obblog-lead">%s</p></section>'
                    '<section class="obblog-list"><h2>Latest posts</h2><div class="obblog-grid">%s</div></section></div>') % (E(LISTING_TITLE), E(LISTING_LEAD), "".join(cards))
    # ---- word-for-word and structure checks on the generated HTML ----
    tag_ok = {"div", "section", "article", "figure", "figcaption", "img", "table", "thead", "tbody", "tr", "th", "td", "h1", "h2", "h3", "h4", "p", "a", "ul", "ol", "li", "blockquote", "span", "strong", "em", "hr"}
    def text_of(h): return re.sub(r"\s+", "", html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"<figure.*?</figure>", " ", h, flags=re.S))))
    for q in out_posts:
        for b in q["blocks_html"] + [listing_html]:
            for t in re.findall(r"</?([a-zA-Z0-9]+)", b):
                if t.lower() not in tag_ok: fail("%s: tag <%s> is not allowed in a Custom HTML block" % (q["slug"], t))
            if re.search(r"\sstyle=|url\(", b): fail("%s: style/url() found" % q["slug"])
            if len(re.findall(r"<div\b", b)) != len(re.findall(r"</div>", b)) or len(re.findall(r"<section\b", b)) != len(re.findall(r"</section>", b)): fail("%s: unbalanced block" % q["slug"])
        art = q["blocks_html"][1].split("</figure>", 1)[1]
        if text_of(art) != q["words"]: fail("TEXT MISMATCH in %s: the generated article text differs from the markdown" % q["slug"])
        del q["words"]
    ok_posts = len(out_posts) == a.expect
    out = {"version": 1, "complete": (not missing) and ok_posts, "expected_posts": a.expect, "total_images": nimg, "nav": {"label": "Blog", "link": "blog"},
           "live_check": ["blog.html"] + [q["slug"] + ".html" for q in out_posts],
           "listing": {"slug": "blog", "title": "Blog", "seo_title": "Blog | Only Bridges", "seo_description": LISTING_LEAD, "blocks_html": [listing_html]},
           "posts": out_posts}
    if missing and not a.allow_missing: fail("%d image(s) missing in %s: %s. Nothing written." % (len(missing), a.src, ", ".join(missing)))
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    if not ok_posts: fail("expected %d posts, built %d. Nothing written." % (a.expect, len(out_posts)))
    json.dump(out, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("wrote %s: listing + %d posts, %d images%s" % (a.out, len(out_posts), nimg, " (%d MISSING, dry run: not installable)" % len(missing) if missing else ""))
    for p in out_posts: print("  %s  %s  (%d blocks, %d images)" % (p["slug"], p["date"], len(p["blocks_html"]), len(p["images"])))


main()
