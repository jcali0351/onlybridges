"""The Only Bridges logo, flat and crisp: white, blue rgb(77, 166, 232) and orange rgb(224, 123, 57), nothing else.

  python tools/flat_logo.py <glossy logo picture> [out dir]      (default out dir: brand/flat)

The glossy logo (2172 x 724, gradients, glow and bevels) is rebuilt as clean vector shapes in its own coordinates:
  - the bridge (tower, cables, suspenders, deck), the road line and both blue swooshes are drawn here as geometry:
    smooth curves through edge points measured from the picture, so their edges are clean curves and straight lines
    with no seams, lumps or shading lines;
  - the lettering ("Only" white, "Bridges" orange) is traced from the picture with Potrace: each letter is its own
    clean piece there, sorted by colour (gloss and gradients drop out), smoothed at 3x.
Writes only-bridges-flat.svg (transparent), only-bridges-flat-on-dark.svg (on black) and transparent PNGs at 2000,
1200, 600 and 320 px wide (drawn from the SVG by Edge, headless).
Needs: pip install opencv-python-headless potracer numpy
"""
import os, subprocess, sys
import numpy as np, cv2, potrace

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WHITE, BLUE, ORANGE = "#FFFFFF", "#4DA6E8", "#E07B39"
UP = 3


# ---------------------------------------------------------------------------------------------- smooth curves
def smooth(pts, k=1):
    """a light moving average along a point list (ends fixed): takes out measuring noise of a pixel or so"""
    p = np.array(pts, float)
    if len(p) < 5 or k == 0: return p
    q = p.copy()
    for i in range(1, len(p) - 1):
        a, b = max(0, i - k), min(len(p), i + k + 1)
        q[i] = p[a:b].mean(axis=0)
    return q


def curve(pts):
    """Catmull-Rom through the points as cubic Bezier segments (path data without the opening M)"""
    p = [tuple(x) for x in pts]
    out = ""
    for i in range(len(p) - 1):
        p0, p1, p2, p3 = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        out += "C%.1f %.1f %.1f %.1f %.1f %.1f" % (c1 + c2 + p2)
    return out


def band(top, bottom, k=1):
    """a closed shape between two edges, both listed left to right; edges that share an end point meet in a tip"""
    t, b = smooth(top, k), smooth(bottom, k)[::-1]
    d = "M%.1f %.1f" % tuple(t[0]) + curve(t)
    d += ("L%.1f %.1f" % tuple(b[0]) if tuple(b[0]) != tuple(t[-1]) else "") + curve(b)
    return d + "Z"


def poly(pts):
    return "M" + "L".join("%.1f %.1f" % p for p in pts) + "Z"


# ---------------------------------------------------------------------------------------------- the drawn parts
def bridge():
    """white: cables, suspenders, tower, deck, road line and the arc above "Only" (measured from the 2172 x 724 logo)"""
    d = []
    # the two cables on the left, from the far bank up to the tower top
    d.append(band([(22, 430), (50, 414), (90, 389), (130, 363), (170, 337), (210, 310), (250, 282), (290, 254), (330, 225), (370, 195), (410, 166), (445, 140)],
                  [(22, 430), (50, 420), (90, 401), (130, 378), (170, 355), (210, 329), (250, 304), (290, 276), (330, 248), (370, 220), (410, 192), (445, 166)], 1))
    d.append(band([(44, 431), (70, 418), (110, 397), (150, 374), (190, 351), (230, 327), (270, 302), (310, 275), (350, 248), (390, 219), (440, 186)],
                  [(44, 431), (70, 424), (110, 407), (150, 386), (190, 363), (230, 341), (270, 317), (310, 292), (350, 265), (390, 237), (440, 204)], 1))
    # suspenders: from the lower cable down into the deck
    deck_top = lambda x: np.interp(x, [110, 150, 190, 230, 270, 310, 350, 390], [417, 408, 401, 396, 393, 391, 392, 395])
    # (each one starts on the lower cable's centre line, so its top follows the cable's slope, and ends inside the deck)
    cable_mid = lambda x: np.interp(x, [110, 150, 190, 230, 270, 310, 350, 390, 440], [402, 380, 357, 334, 309.5, 283.5, 256.5, 228, 195])
    for x, w in [(150, 10), (200, 10), (245, 10), (291, 10), (339, 11), (388, 12)]:
        a, b = x - w / 2, x + w / 2
        d.append(poly([(a, cable_mid(a)), (b, cable_mid(b)), (b, deck_top(b) + 8), (a, deck_top(a) + 8)]))
    # the tower: two flaring legs, three cross beams, two posts on top
    d.append(poly([(448, 117), (467, 117), (467, 140), (448, 140)]))
    d.append(poly([(440, 138), (469, 138), (459, 488), (386, 488)]))
    d.append(poly([(507, 117), (527, 117), (527, 140), (507, 140)]))
    d.append(poly([(507, 138), (535, 138), (583, 488), (515, 488)]))
    d.append(poly([(440, 138), (535, 138), (538, 162), (437, 162)]))
    d.append(poly([(431, 218), (543, 218), (545, 232), (430, 232)]))
    d.append(poly([(418, 303), (555, 303), (558, 325), (415, 325)]))
    # the two cables on the right, from the tower top down to the arc
    # (they end inside the arc band, which at x = 636 runs from y 221 to 249)
    d.append(band([(527, 148), (550, 160), (576, 178), (604, 197), (636, 224)],
                  [(527, 165), (549, 177), (574, 195), (601, 213), (636, 236)], 0))
    d.append(band([(535, 172), (551, 182), (573, 197), (595, 212), (620, 226), (636, 236)],
                  [(535, 184), (549, 193), (569, 206), (590, 221), (613, 236), (636, 246)], 0))
    # the arc that sweeps from the tower over "Only"
    d.append(band([(548, 262), (585, 240), (625, 222), (680, 211), (720, 201), (760, 191), (800, 182), (840, 173), (880, 165), (920, 158), (960, 153), (1000, 149), (1040, 145.5), (1080, 143.8), (1120, 143), (1165, 143.5)],
                  [(548, 288), (600, 266), (640, 250), (680, 234), (720, 221), (760, 209), (800, 197), (840, 187), (880, 178), (920, 169), (960, 162), (1000, 156), (1040, 151), (1080, 147.5), (1120, 145.5), (1165, 143.5)], 1))
    # the deck: from the left bank, up under the tower, down and away under "Only" to a point
    d.append(band([(10, 466), (30, 444), (70, 429), (110, 417), (150, 408), (190, 401), (230, 396), (270, 393), (310, 391), (350, 392), (390, 395), (437, 400), (498, 410), (566, 429), (606, 440), (640, 454), (680, 466), (720, 473), (760, 477), (800, 480), (840, 482.5), (920, 487), (1000, 492), (1062, 500)],
                  [(10, 466), (30, 463), (70, 453), (110, 444), (150, 438), (190, 433), (230, 430), (270, 429), (310, 429), (350, 431), (390, 434), (431, 438), (470, 448), (530, 462), (600, 473), (640, 480), (680, 485), (720, 488), (760, 489.5), (800, 491), (840, 493), (920, 496), (1000, 499), (1062, 500)], 1))
    # the road line below the deck
    d.append(band([(27, 517), (50, 512), (90, 504), (130, 498), (170, 492.5), (210, 488), (250, 485), (300, 483), (370, 482), (450, 482.5), (530, 484), (600, 487), (680, 491), (760, 497), (840, 501), (920, 507), (1000, 512), (1080, 517), (1160, 523), (1240, 529), (1290, 532.5), (1335, 535.5)],
                  [(27, 517), (50, 513.5), (90, 507), (130, 502), (170, 498), (210, 495), (250, 492), (300, 490), (370, 489), (450, 489.5), (530, 491), (600, 495), (680, 500), (760, 508), (840, 516), (920, 523), (1000, 528), (1080, 531), (1160, 533), (1240, 535), (1290, 536), (1335, 535.5)], 1))
    return d


def swooshes():
    """blue: the arc over the words and the water below the bridge"""
    # (it starts behind the tower's right leg and runs out along the white arc, so it joins the bridge)
    top = band([(544, 236), (575, 226), (605, 215), (635, 204), (665, 194), (700, 184), (740, 169), (800, 151), (860, 136), (920, 125), (980, 116), (1040, 110), (1100, 106), (1160, 105), (1220, 107), (1280, 112), (1340, 119), (1400, 129), (1460, 142), (1520, 158), (1580, 178), (1640, 202), (1700, 232), (1736, 252)],
               [(544, 262), (575, 251), (605, 239), (635, 228), (665, 217), (700, 207), (740, 195), (800, 181), (860, 168), (920, 157), (980, 149), (1040, 144), (1100, 142), (1160, 141.5), (1220, 145), (1280, 148), (1340, 154), (1400, 162), (1460, 171), (1520, 185), (1580, 204), (1640, 223), (1700, 243), (1736, 252)], 1)
    # the water: a broad stroke from the left with a long tail beneath it, a pointed notch between the two
    upper = smooth([(15, 523), (80, 514), (140, 507), (200, 501), (260, 498), (320, 495), (380, 495), (440, 495), (500, 496), (560, 499), (620, 503), (680, 505), (740, 507), (800, 513), (860, 519), (920, 524), (980, 528), (1040, 531), (1100, 533), (1160, 534), (1220, 535), (1280, 536), (1340, 538), (1422, 542)])
    under = smooth([(1422, 542), (1340, 545), (1280, 547), (1220, 550), (1160, 552), (1100, 555), (1040, 559), (980, 563), (920, 568), (860, 572), (800, 577), (740, 581), (680, 585), (620, 588), (560, 591), (500, 594), (440, 597), (380, 600), (320, 604), (260, 607), (200, 611), (184, 613)])
    tail = smooth([(184, 613), (200, 608), (260, 597), (320, 587), (380, 578), (440, 570), (500, 562), (560, 556), (600, 551), (628, 546)])
    notch = smooth([(628, 546), (600, 536), (560, 527), (500, 521), (440, 517), (380, 515), (320, 514), (260, 514), (200, 515), (140, 517), (80, 520), (15, 523)])
    water = "M%.1f %.1f" % tuple(upper[0]) + curve(upper) + curve(under) + curve(tail) + curve(notch) + "Z"
    return [top, water]


# ---------------------------------------------------------------------------------------------- the traced letters
def trace(mask):
    pl = potrace.Bitmap(~mask).trace(turdsize=60 * UP * UP, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY,   # potracer traces False
                                     alphamax=1.0, opticurve=True, opttolerance=0.25)
    f = lambda p: "%.1f %.1f" % (p.x / UP, p.y / UP)
    out = []
    for c in pl:
        d = "M" + f(c.start_point)
        for s in c.segments:
            d += ("L" + f(s.c) + "L" + f(s.end_point)) if s.is_corner else ("C" + f(s.c1) + " " + f(s.c2) + " " + f(s.end_point))
        out.append(d + "Z")
    return "".join(out)


def letters(src):
    img = cv2.imread(src, cv2.IMREAD_COLOR)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = (hsv[..., i].astype(int) for i in range(3))
    fg = v > 70
    blue = fg & (s > 70) & (h >= 85) & (h <= 135)
    orange = fg & (s > 70) & (h <= 38)
    white = fg & ~blue & ~orange
    H, W = v.shape
    out = {}
    for name, m in (("white", white), ("orange", orange)):
        n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
        # the letters: pieces standing in the lettering's band (white "Only" sits right of the bridge)
        keep = [i for i in range(1, n) if st[i, 4] > 1500 and st[i, 1] > 240 and st[i, 1] + st[i, 3] < 520 and st[i, 3] < 230
                and (name == "orange" or st[i, 0] > 600)]
        # where each letter is: its pieces, a little grown; how much of each pixel is letter: its brightness on the black
        # (anti-aliased edges are part-bright), so the edge falls between pixels exactly and comes out smooth
        where = cv2.dilate(np.isin(lab, keep).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        cover = np.clip((v.astype(np.float32) - 25) / 85, 0, 1) * where
        big = cv2.resize(cover, (W * UP, H * UP), interpolation=cv2.INTER_CUBIC)
        big = cv2.GaussianBlur(big, (0, 0), 1.2 * UP) > 0.5
        out[name] = trace(big)
        print(name, "letters:", len(keep))
    return out


def main():
    src = sys.argv[1]
    out = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "brand", "flat"))
    os.makedirs(out, exist_ok=True)
    L = letters(src)
    x0, y0, x1, y1 = 0, 92, 2172, 628
    body = ('<path fill="%s" d="%s"/>' % (BLUE, "".join(swooshes())) +
            '<path fill="%s" d="%s"/>' % (WHITE, "".join(bridge())) +
            '<path fill="%s" fill-rule="evenodd" d="%s"/>' % (WHITE, L["white"]) +
            '<path fill="%s" fill-rule="evenodd" d="%s"/>' % (ORANGE, L["orange"]))
    vb = "%d %d %d %d" % (x0, y0, x1 - x0, y1 - y0)
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s" role="img" aria-label="Only Bridges">%s</svg>' % (vb, body)
    open(os.path.join(out, "only-bridges-flat.svg"), "w", encoding="utf-8").write(svg)
    dark = svg.replace('aria-label="Only Bridges">', 'aria-label="Only Bridges"><rect x="%d" y="%d" width="%d" height="%d" fill="#000"/>' % (x0, y0, x1 - x0, y1 - y0))
    open(os.path.join(out, "only-bridges-flat-on-dark.svg"), "w", encoding="utf-8").write(dark)
    print("svg", vb, round(len(svg) / 1024), "KB")
    edge = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    if os.path.exists(edge):
        ratio = (y1 - y0) / (x1 - x0)
        for w in (2000, 1200, 600, 320):
            hpx = round(w * ratio)
            page = os.path.join(out, "_png.html")
            open(page, "w", encoding="utf-8").write('<html><body style="margin:0;background:transparent"><img src="only-bridges-flat.svg" style="display:block;width:%dpx;height:%dpx"></body></html>' % (w, hpx))
            png = os.path.join(out, "only-bridges-flat-%d.png" % w)
            subprocess.run([edge, "--headless=new", "--disable-gpu", "--default-background-color=00000000", "--hide-scrollbars",
                            "--screenshot=" + png, "--window-size=%d,%d" % (w, hpx), "file:///" + page.replace("\\", "/")], capture_output=True)
            os.remove(page)
        print("pngs written")


if __name__ == "__main__":
    main()
