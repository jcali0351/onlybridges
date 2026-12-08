#!/usr/bin/env python3
"""Only Bridges: turn John's new logo (1400x560 RGB on solid navy 8,18,36) into a transparent header logo.
Colour-to-alpha against the navy background (GIMP-style): for every pixel the smallest alpha is found such that the
un-premultiplied foreground colour F = B + (C - B) / alpha lies inside [0, 255] on every channel. The background
becomes fully transparent, anti-aliased edges keep their coverage, and edge colours are un-mixed from the navy so no
dark halo is left. Output: PNG + WebP at 2x the largest rendered header height (58 px -> 116 px)."""
import sys, json
import numpy as np
from PIL import Image

SRC = "/workspace/ob-logo/john-new-logo-original.png"
OUT = "/workspace/ob-logo"
BG = np.array([8, 18, 36], dtype=np.float64)
RENDER_H = 58            # largest rendered content height of the header logo (1280 desktop, not scrolled)
SCALE = 2
PAD = 2                  # transparent padding (source px) kept around the artwork so the CSS glow isn't clipped oddly

im = Image.open(SRC).convert("RGB")
C = np.asarray(im).astype(np.float64)
eps = 1e-9
up = np.where(C > BG, (C - BG) / np.maximum(255.0 - BG, eps), 0.0)
dn = np.where(C < BG, (BG - C) / np.maximum(BG, eps), 0.0)
alpha = np.clip(np.maximum(up, dn).max(axis=2), 0.0, 1.0)
# snap near-background noise (none outside the art, but be safe) to fully transparent
alpha[alpha < 0.004] = 0.0
a3 = alpha[..., None]
F = np.where(a3 > 0, BG + (C - BG) / np.where(a3 > 0, a3, 1.0), 0.0)
F = np.clip(F, 0, 255)
rgba = np.dstack([F, alpha * 255.0]).round().astype(np.uint8)
out = Image.fromarray(rgba, "RGBA")

# trim to the artwork (alpha > small threshold), keep PAD px
al = rgba[..., 3]
ys, xs = np.where(al > 2)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
x0 = max(0, x0 - PAD); y0 = max(0, y0 - PAD); x1 = min(out.width - 1, x1 + PAD); y1 = min(out.height - 1, y1 + PAD)
trim = out.crop((x0, y0, x1 + 1, y1 + 1))
tw, th = trim.size

H2 = RENDER_H * SCALE
W2 = int(round(tw * H2 / th))
logo = trim.resize((W2, H2), Image.LANCZOS)
png = f"{OUT}/only-bridges-logo-john-{W2}x{H2}.png"
webp = f"{OUT}/only-bridges-logo-john-{W2}x{H2}.webp"
logo.save(png, optimize=True)
logo.save(webp, quality=92, method=6, exact=True)
trim.save(f"{OUT}/only-bridges-logo-john-full-{tw}x{th}.png", optimize=True)

# round-trip check: composite over the original navy, compare with the source (inside the trimmed box)
chk = Image.new("RGBA", trim.size, tuple(int(v) for v in BG) + (255,))
chk.alpha_composite(trim)
src_crop = im.crop((x0, y0, x1 + 1, y1 + 1))
diff = np.abs(np.asarray(chk.convert("RGB")).astype(int) - np.asarray(src_crop).astype(int))
info = {"trim_box": [int(x0), int(y0), int(x1), int(y1)], "trim_size": [tw, th], "out_size": [W2, H2],
        "aspect": round(tw / th, 4), "roundtrip_over_navy_max_diff": int(diff.max()), "roundtrip_mean_diff": round(float(diff.mean()), 3),
        "png": png, "webp": webp}
print(json.dumps(info, indent=1))
