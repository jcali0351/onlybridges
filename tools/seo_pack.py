"""Wraps the bridges' and counties' own pages (data/cms/seo/*.json) in the live site's shell and packs them as one tar, for
copying straight into the CMS template folder when uploading 18,000 files one request at a time would take hours.
Same result as tools/cms-seo.js (keep the two in step).

  python tools/seo_pack.py OUT.tar
  scp OUT.tar root@<server>:/tmp/ && ssh root@<server> 'tar -xf /tmp/OUT.tar -C <template>/current && chown -R tenshi:tenshi <template>/current'
  then deploy the site from the CMS."""
import glob, html, io, json, os, re, sys, tarfile, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEO = os.path.join(ROOT, "data", "cms", "seo")
BASE = "https://onlybridges.tenshisystems.com/"
SHELL = "https://onlybridges-wall.jcali0351.workers.dev/shell"


def H(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def main(out, only=None):
    req = urllib.request.Request(SHELL, headers={"User-Agent": "OnlyBridgesBuilder/1.0", "Origin": "https://cms.tenshisystems.com"})
    shell = urllib.request.urlopen(req, timeout=60).read().decode("utf-8")
    shell = re.sub(r"<title>[\s\S]*?</title>", "", shell, count=1, flags=re.I)
    shell = re.sub(r'<meta\s+(name="description"|property="og:(title|description|url|image|image:alt|image:width|image:height|type)"|name="twitter:[a-z]+")[^>]*>\s*', "", shell, flags=re.I)
    shell = re.sub(r'<link rel="canonical"[^>]*>\s*', "", shell, flags=re.I)
    shell = re.sub(r'<script type="application/ld\+json">[\s\S]*?</script>', "", shell, flags=re.I)
    shell = re.sub(r'(href|src)="(style\.css|site\.js)\?v=[^"]*"', r'\1="\2"', shell)
    main_re = re.compile(r'(<main id="main">)[\s\S]*?(</main>)')
    assert main_re.search(shell) and "</head>" in shell, "the shell doesn't look like a site page"
    n = 0
    with tarfile.open(out, "w") as tar:
        def add(name, text):
            data = text.encode("utf-8")
            ti = tarfile.TarInfo(name); ti.size = len(data); ti.mode = 0o664
            tar.addfile(ti, io.BytesIO(data))
        chunks = sorted(glob.glob(os.path.join(SEO, "p[0-9]*.json"))) + sorted(glob.glob(os.path.join(SEO, "d[0-9]*.json")))   # bridges and counties; districts
        for f in [c for c in chunks if not only or os.path.basename(c).startswith(only)]:
            for p in json.load(open(f, encoding="utf-8")):
                ld = "\n".join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c") + "</script>" for x in p.get("ld") or [])
                head = ("<title>" + H(p["t"]) + '</title>\n<meta name="description" content="' + H(p["d"]) + '">\n<link rel="canonical" href="' + BASE + p["f"] + '">\n' +
                        '<meta property="og:type" content="website">\n<meta property="og:title" content="' + H(re.sub(r" \| Only Bridges$", "", p["t"])) + '">\n' +
                        '<meta property="og:description" content="' + H(p["d"]) + '">\n<meta property="og:url" content="' + BASE + p["f"] + '">\n' +
                        '<meta property="og:image" content="' + H(p["i"]) + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n' +
                        '<meta property="og:image:alt" content="' + H(p["a"]) + '">\n<meta name="twitter:card" content="summary_large_image">\n' + ld + "\n")
                page = shell.replace("</head>", head + "</head>", 1)
                page = main_re.sub(lambda m: m.group(1) + '<section class="band html-block"><div class="wrap">' + p["h"] + "</div></section>" + m.group(2), page, count=1)
                add(p["f"], page)
                n += 1
        for f in ("sitemap-bridges.txt", "sitemap-counties.txt", "sitemap-districts.txt", "robots.txt"):
            add(f, open(os.path.join(SEO, f), encoding="utf-8").read())
    print(n, "pages in", out, "%.1f MB" % (os.path.getsize(out) / 1e6))


if __name__ == "__main__":
    # python tools/seo_pack.py OUT.tar [d]   ("d": only the district pages)
    main(sys.argv[1] if len(sys.argv) > 1 else "seo-pages.tar", sys.argv[2] if len(sys.argv) > 2 else None)
