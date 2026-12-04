"""Local preview of the How To pages, inside the live site's header and footer (for screenshots only; nothing is published).
   python tools/guides/preview.py <outdir>"""
import json, re, sys, pathlib, html, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]
LIVE = "https://onlybridges.tenshisystems.com/"
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
shellf = out / "_shell.html"
if not shellf.exists():
    shellf.write_bytes(urllib.request.urlopen(LIVE + "history.html").read())
shell = shellf.read_text()
shell = re.sub(r'(href|src)="(?!https?:|#|data:|/)([^"]+)"', lambda m: f'{m.group(1)}="{LIVE}{m.group(2)}"', shell)
idx = json.loads((ROOT / "data/cms/guides/index.json").read_text())
js = (ROOT / "cms/guides.js").read_text().replace("/*OBG_MENU*/[]", json.dumps(idx["menu"]))
css = (ROOT / "cms/guides.css").read_text()
# Local preview also applies the live guide-column / logo block so screenshots match the site.
gm = (ROOT / "cms/guide-margins.css")
if gm.exists(): css += "\n" + gm.read_text()
def page(slug):
    d = json.loads((ROOT / f"data/cms/guides/{slug}.json").read_text())
    imgs = {i["key"]: i for i in d.get("images", [])}
    parts = []
    for b in d["blocks"]:
        if b["type"] == "html":
            h = b["html"]
            h = re.sub(r"\{\{media:([^/]+)/([^}]+)\}\}", lambda m: next((f"{ROOT}/{i['path']}" for i in json.loads((ROOT / f'data/cms/guides/how-to-{m.group(1)}.json').read_text())["images"] if i["key"] == m.group(2)), ""), h)
            parts.append(f'<section class="band html-block"><div class="wrap">{h}</div></section>')
        else:
            i = imgs[b["key"]]
            parts.append(f'<section class="band image-block"><figure class="wrap wide"><img src="{ROOT}/{i["path"]}" alt="{html.escape(i["alt"])}" loading="lazy"><figcaption>{html.escape(b["caption"])}</figcaption></figure></section>')
    s = re.sub(r"<main id=\"main\">[\s\S]*?</main>", '<main id="main">' + "\n".join(parts) + "</main>", shell)
    s = s.replace(' aria-current="page"', "")
    s = s.replace(f'<a href="{LIVE}about.html">About</a>', f'<a href="how-to.html">How To</a><a href="{LIVE}about.html">About</a>', 1)
    s = s.replace("</head>", f"<style>{css}</style></head>").replace("</body>", f"<script>{js}</script></body>")
    s = re.sub(r"<title>.*?</title>", f"<title>{html.escape(d['seo_title'])}</title>", s)
    (out / f"{slug}.html").write_text(s)
for slug in idx["pages"]: page(slug)
print("preview pages:", idx["pages"])
