"""Download the Wikimedia Commons photos a guide uses, as WebP (max 1400 px wide), with their credits.
   python tools/guides/fetch_photos.py <slug>   (reads PHOTOS[slug] from tools/guides/specs.py)"""
import sys, json, io, re, urllib.request, urllib.parse, pathlib, time
from PIL import Image
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from commons_search import info, UA
ROOT = pathlib.Path(__file__).resolve().parents[2]

def fetch(slug, photos):
    out = ROOT / "img" / "guides" / slug; out.mkdir(parents=True, exist_ok=True)
    metaf = ROOT / "data" / "guides" / "photos" / f"{slug}.json"; metaf.parent.mkdir(parents=True, exist_ok=True)
    meta = json.loads(metaf.read_text()) if metaf.exists() else {}
    need = [p for p in photos if p["key"] not in meta or not (out / f'{p["key"]}.webp').exists()]
    for i in range(0, len(need), 20):
        batch = need[i:i + 20]
        inf = info(["File:" + p["file"] for p in batch])
        norm = {k.replace("_", " "): v for k, v in inf.items()}
        for p in batch:
            m = norm.get("File:" + p["file"].replace("_", " "))
            if not m or not m.get("thumb"):
                print("MISSING", p["file"]); continue
            lic = m["license"]
            if not re.search(r"CC BY|CC0|Public domain|PD|FAL|Attribution", lic, re.I) or re.search(r"\bNC\b|ND", lic):
                print("LICENSE?", p["file"], lic); continue
            for attempt in range(4):
                try:
                    data = urllib.request.urlopen(urllib.request.Request(m["thumb"], headers=UA), timeout=60).read(); break
                except Exception as e:
                    print("retry", p["file"], e); time.sleep(5 * (attempt + 1))
            else:
                continue
            im = Image.open(io.BytesIO(data)).convert("RGB")
            if im.width > 1400: im = im.resize((1400, round(im.height * 1400 / im.width)), Image.LANCZOS)
            im.save(out / f'{p["key"]}.webp', "WEBP", quality=80, method=6)
            meta[p["key"]] = {"file": p["file"], "page": m["page"], "license": lic, "license_url": m["licurl"], "author": m["artist"] or "Unknown", "w": im.width, "h": im.height}
            print("ok", p["key"], lic, im.size); time.sleep(1)
    metaf.write_text(json.dumps(meta, indent=1, ensure_ascii=False))
    return meta

if __name__ == "__main__":
    from specs import GUIDES
    for slug in sys.argv[1:]:
        g = GUIDES[slug]; fetch(slug, [i for i in g["images"] + g.get("extras", []) if i["kind"] == "photo"])
