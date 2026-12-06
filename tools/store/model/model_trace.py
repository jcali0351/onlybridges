"""Shop line art from a 3D model instead of a photograph: the clean way for bridges we have a model of.

  1. blender -b -P tools/store/model/model_render.py -- <model.glb> <normals.png> q34l <cut z>
  2. python tools/store/model/model_trace.py <normals.png> <catalogue key> [angle]

Step 1 renders the model's surface directions as colours (base cut away, transparent background). Step 2 draws a line
wherever the surface turns by more than the angle (24 degrees by default) between neighbouring pixels, adds the outline,
and writes data/site/store/trace/<safe key>.json.gz in the same form as tools/store/photo_trace.py (w, h, sil, ink) with
kind "model", so the artwork credits the model instead of a photographer. Add the key to data/site/store/curated.json once
the drawing has been checked by eye at full size.
"""
import gzip, json, os, sys
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path.insert(0, os.path.dirname(HERE))
from photo_trace import trace, safe   # noqa: E402

W = 2000


def lines(src, ang):
    im = np.array(Image.open(src).convert("RGBA")).astype(np.float32) / 255
    a = im[..., 3] > 0.5
    n = im[..., :3] * 2 - 1
    n /= np.maximum(1e-6, np.linalg.norm(n, axis=2, keepdims=True))
    n = cv2.GaussianBlur(n, (0, 0), 1.2)
    n /= np.maximum(1e-6, np.linalg.norm(n, axis=2, keepdims=True))
    cos = np.cos(np.radians(ang))
    e = np.zeros(a.shape, bool)
    for dy, dx in [(0, 2), (2, 0), (2, 2), (2, -2)]:
        m = np.roll(n, (-dy, -dx), (0, 1)); ma = np.roll(a, (-dy, -dx), (0, 1))
        e |= ((n * m).sum(2) < cos) & a & ma
    e = cv2.morphologyEx(e.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
    num, lab, st, _ = cv2.connectedComponentsWithStats(e, 8)
    keep = np.zeros(num, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] >= 40
    outline = cv2.morphologyEx(a.astype(np.uint8), cv2.MORPH_GRADIENT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    return a.astype(np.uint8), (keep[lab] | (outline > 0))


def main():
    src, key = sys.argv[1], sys.argv[2]
    ang = float(sys.argv[3]) if len(sys.argv) > 3 else 24
    mask, ink = lines(src, ang)
    ys, xs = np.nonzero(mask); pad = 8
    y0, y1, x0, x1 = max(0, ys.min() - pad), ys.max() + pad, max(0, xs.min() - pad), xs.max() + pad
    mask, ink = mask[y0:y1, x0:x1], ink[y0:y1, x0:x1].astype(np.uint8)
    sc = W / max(mask.shape[1], mask.shape[0] / 0.6)
    size = (round(mask.shape[1] * sc), round(mask.shape[0] * sc))
    mask = cv2.resize(mask.astype(np.float32), size, interpolation=cv2.INTER_AREA) > 0.5
    ink = cv2.resize(ink.astype(np.float32), size, interpolation=cv2.INTER_AREA) > 0.25
    out = {"w": size[0], "h": size[1], "sil": trace(mask, 60, 1.2), "ink": trace(ink, 8, 0.4), "kind": "model", "by": "Only Bridges", "lic": "", "src": ""}
    dest = os.path.join(ROOT, "data", "site", "store", "trace", safe(key) + ".json.gz")
    with gzip.open(dest, "wt", encoding="utf-8") as f: json.dump(out, f, separators=(",", ":"))
    print(dest, out["w"], "x", out["h"], "ink cover", round(ink.sum() / max(1, mask.sum()), 3))


if __name__ == "__main__":
    main()
