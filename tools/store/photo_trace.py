"""Photo line art for the shop: each design is traced from a real photograph of that exact aircraft, train, bridge,
tractor or breed. The same file lives in open-hangar, onlytrains, onlybridges and onlyfarms (tools/store/photo_trace.py).

  python tools/store/photo_trace.py jobs.json data/site/store/trace

jobs.json: [{ "key": catalogue key, "file": local picture | "url": picture to fetch, "by": photographer, "lic": licence,
              "src": the photo's page }]. Only photos that may be used on things we sell with a credit are traced:
public domain, CC0, CC BY (any version) and "no restrictions"; never CC BY-SA, NC, ND or GFDL (eligible() below).

For each job: cut the subject out of the photo (rembg, ISNet), trace its outline and its inner lines (Canny edges at 2,000 px)
with Potrace, and write <out>/<safe key>.json.gz (gzip) = { w, h, sil, ink, by, lic, src }: sil and ink are SVG path data in a
w x h box (y down, the subject resting on the bottom edge): sil is filled with the paper colour, ink with the ink colour.
A photo whose cut-out fails the quality gates in lineart() (a near-rectangle, scattered pieces, cut off by the frame
unless --edges, too small, too few or too many lines) is skipped and listed in <out>/_skipped.json. Runs again
resume: existing traces are kept unless --force.
Needs: pip install opencv-python-headless "rembg[gpu]" potracer pillow numpy
"""
import gzip, io, json, os, re, sys, time, urllib.request
import numpy as np, cv2, potrace
from PIL import Image

UA = {"User-Agent": "ShopTraceBuilder/1.0 (Tenshi Systems open data sites)"}
W = 2000
ALLOW_EDGES = "--edges" in sys.argv   # bridges and long trains often run out of the frame: allow it for them


def eligible(lic):
    l = (lic or "").lower().replace("-", " ")
    if not l or "sa" in re.findall(r"\b\w+\b", l) or "share" in l or "nc" in re.findall(r"\b\w+\b", l) or "nd" in re.findall(r"\b\w+\b", l) or "gfdl" in l or "gnu" in l: return False
    return "public domain" in l or "cc0" in l or l.startswith("pd") or "no restrictions" in l or "copyrighted free use" in l or re.match(r"^cc by( \d(\.\d)?)?$", l.strip()) is not None or l.strip() == "attribution"


def safe(key):
    return re.sub(r"[^A-Za-z0-9_-]", "_", key)


_session = None
def cutout(img):
    global _session
    from rembg import remove, new_session
    if _session is None: _session = new_session("isnet-general-use")
    a = np.array(remove(img, session=_session))[:, :, 3]
    m = (a > 128).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    if n <= 1: return None
    big = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
    keep = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > st[big, cv2.CC_STAT_AREA] * 0.08]
    m = np.isin(lab, keep).astype(np.uint8)
    return cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))


def xdog(gray, sigma=0.9, k=1.6, p=19, eps=-0.02, phi=12):
    g = gray.astype(np.float32) / 255.0
    d = (1 + p) * cv2.GaussianBlur(g, (0, 0), sigma) - p * cv2.GaussianBlur(g, (0, 0), sigma * k)
    return np.where(d >= eps, 1.0, 1.0 + np.tanh(phi * (d - eps)))


def trace(bits, turd, tol):
    pl = potrace.Bitmap(~bits).trace(turdsize=turd, alphamax=1.0, opticurve=True, opttolerance=tol)
    out = []
    for c in pl:
        s = c.start_point; d = "M%d %d" % (s.x, s.y)
        for seg in c.segments:
            if seg.is_corner: d += "L%d %dL%d %d" % (seg.c.x, seg.c.y, seg.end_point.x, seg.end_point.y)
            else: d += "C%d %d %d %d %d %d" % (seg.c1.x, seg.c1.y, seg.c2.x, seg.c2.y, seg.end_point.x, seg.end_point.y)
        out.append(d + "Z")
    return "".join(out)


def lineart(img):
    img = img.convert("RGB")
    if max(img.size) > 2400: img.thumbnail((2400, 2400))
    m = cutout(img)
    if m is None: return None, "no subject"
    frac = m.mean()
    if frac < 0.03: return None, "subject too small"
    if frac > 0.93: return None, "no background found"
    ys, xs = np.nonzero(m); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    # quality gates: a picture of a picture (a stamp, a sign, a poster) cuts out as a near-perfect rectangle; a map or a
    # crowd as scattered pieces; a subject cut off by the frame touches its edges along a long stretch
    bw, bh = x1 - x0 + 1, y1 - y0 + 1
    if m[y0:y1 + 1, x0:x1 + 1].mean() > 0.9: return None, "rectangular (a picture of a picture?)"
    hull = cv2.convexHull(np.column_stack([xs, ys]).astype(np.int32))
    if m.sum() / max(1.0, cv2.contourArea(hull)) < 0.22: return None, "scattered cut-out"
    n2, _, st2, _ = cv2.connectedComponentsWithStats(m, 8)
    if n2 - 1 > 5: return None, "too many pieces"
    H0, W0 = m.shape
    if not ALLOW_EDGES and sum(1 for e in [m[0, :].mean(), m[:, 0].mean(), m[:, -1].mean()] if e > 0.25) >= 2: return None, "cut off by the frame"
    if min(bw / W0, bh / H0) < 0.12 or max(bw / W0, bh / H0) < 0.3: return None, "subject too small"
    pad = 6; Y0, X0 = max(0, y0 - pad), max(0, x0 - pad)
    arr = np.array(img)[Y0:y1 + pad, X0:x1 + pad]; mm = m[Y0:y1 + pad, X0:x1 + pad]
    sc = W / max(arr.shape[1], arr.shape[0] / 0.6)
    arr = cv2.resize(arr, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA if sc < 1 else cv2.INTER_CUBIC)
    mm = cv2.resize(mm.astype(np.float32), (arr.shape[1], arr.shape[0]), interpolation=cv2.INTER_LINEAR)
    mm = (cv2.GaussianBlur(mm, (0, 0), max(1.0, sc)) > 0.5).astype(np.uint8)
    # the lines: every crisp edge in the photo (Canny, thresholds from the subject's own brightness), drawn as a pen line,
    # inside the outline of the cut-out, which is drawn as a steady stroke round the subject
    gray = cv2.createCLAHE(2.5, (16, 16)).apply(cv2.bilateralFilter(cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY), 9, 35, 7))
    med = float(np.median(gray[mm > 0]))
    edges = cv2.Canny(gray, int(max(10, 0.45 * med)), int(min(255, 1.1 * med)), L2gradient=True)
    ink = (cv2.dilate(edges, np.ones((3, 3), np.uint8)) > 0) & (cv2.erode(mm, np.ones((5, 5), np.uint8)) > 0)
    ink |= cv2.morphologyEx(mm, cv2.MORPH_GRADIENT, np.ones((7, 7), np.uint8)) > 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(ink.astype(np.uint8), 8)
    ink[np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] < 30])] = False
    cover = ink.sum() / max(1, mm.sum())
    if cover < 0.03: return None, "too few lines (a blank blob)"
    if cover > 0.4: return None, "too many lines (a noisy texture)"
    return {"w": int(arr.shape[1]), "h": int(arr.shape[0]), "sil": trace(mm.astype(bool), 60, 1.2), "ink": trace(ink, 8, 0.4)}, ""


def fetch(url, cache):
    os.makedirs(cache, exist_ok=True)
    f = os.path.join(cache, safe(url[-120:]))
    if not os.path.exists(f):
        for i in range(4):
            try:
                data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read(); break
            except Exception as e:
                if i == 3: raise
                time.sleep(3 * (i + 1))
        open(f, "wb").write(data); time.sleep(0.3)
    return Image.open(f)


if __name__ == "__main__":
    jobs = json.load(open(sys.argv[1], encoding="utf-8")); out = sys.argv[2]; force = "--force" in sys.argv
    cache = os.path.join(os.environ.get("TEMP", "/tmp"), "shop-trace-cache")
    os.makedirs(out, exist_ok=True)
    skipped = {}; done = 0
    rjf = os.path.join(os.path.dirname(os.path.abspath(out)), "trace_rejected.json")   # designs rejected by eye stay rejected
    rejected = set(json.load(open(rjf, encoding="utf-8"))) if os.path.exists(rjf) else set()
    for i, j in enumerate(jobs):
        if not eligible(j.get("lic")): skipped[j["key"]] = "licence " + str(j.get("lic")); continue
        if safe(j["key"]) in rejected: skipped[j["key"]] = "rejected by eye"; continue
        f = os.path.join(out, safe(j["key"]) + ".json.gz")
        if os.path.exists(f) and not force: done += 1; continue
        try:
            img = Image.open(j["file"]) if j.get("file") else fetch(j["url"], cache)
            r, why = lineart(img)
        except Exception as e:
            r, why = None, "error " + str(e)[:120]
        if not r: skipped[j["key"]] = why; continue
        r.update({"by": j.get("by") or "", "lic": j.get("lic") or "", "src": j.get("src") or ""})
        with gzip.open(f, "wt", encoding="utf-8") as fh: json.dump(r, fh, separators=(",", ":"))
        done += 1
        if i % 25 == 0: print(i, "/", len(jobs), "traced", done, "skipped", len(skipped), flush=True)
    json.dump(skipped, open(os.path.join(out, "_skipped.json"), "w", encoding="utf-8"), indent=0)
    print("done:", done, "traced;", len(skipped), "skipped")
