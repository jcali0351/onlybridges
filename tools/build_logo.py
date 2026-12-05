"""The Only Bridges logo: white and orange, drawn as vector outlines (no font needed to show it).

  python tools/build_logo.py [path to Oswald[wght].ttf]

Writes brand/: logo.svg (for dark backgrounds: ONLY in white, BRIDGES in orange), logo-light.svg (for light backgrounds),
logo-tagline.svg (with "Every bridge on Earth"), mark.svg (the badge alone), favicon.svg; the PNGs are made from these
by brand/render.html in a browser (see the README there). The lettering is Oswald Bold (SIL Open Font License 1.1).
"""
import os, sys
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "brand")
ORANGE, ORANGE_DEEP, WHITE, NAVY = "#FF7A1A", "#E4570E", "#FFFFFF", "#1F2A36"


def bold_font(path):
    f = TTFont(path)
    return instancer.instantiateVariableFont(f, {"wght": 700}) if "fvar" in f else f


def text_path(font, blob, text, x, baseline, cap_px, track=0.0):
    """The outline of `text` with its baseline at y=baseline and capitals cap_px tall; returns (svg path d, width)."""
    face = hb.Face(blob); hfont = hb.Font(face)
    buf = hb.Buffer(); buf.add_str(text); buf.guess_segment_properties()
    hb.shape(hfont, buf, {"kern": True, "liga": False})
    cap = font["OS/2"].sCapHeight or 700
    s = cap_px / cap
    gs, order = font.getGlyphSet(), font.getGlyphOrder()
    d, pen_x = [], 0.0
    for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
        name = order[info.codepoint]
        pen = SVGPathPen(gs)
        gs[name].draw(TransformPen(pen, (s, 0, 0, -s, x + (pen_x + pos.x_offset) * s, baseline - pos.y_offset * s)))
        d.append(pen.getCommands())
        pen_x += pos.x_advance + track * cap
    return " ".join(d), pen_x * s - track * cap * s


def mark(cx, cy, r, ring=False, flat=False):
    """The badge: an orange disc with a white suspension bridge over the water. Drawn in a 100-unit box, scaled to radius r."""
    k = r / 48.0
    def P(x, y): return "%.2f %.2f" % (cx + (x - 50) * k, cy + (y - 50) * k)
    def W(v): return "%.2f" % (v * k)
    gid = "obg%d" % int(cx * 7 + cy)
    fill = ORANGE if flat else "url(#%s)" % gid
    g = ['<defs><linearGradient id="%s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF9440"/><stop offset="1" stop-color="%s"/></linearGradient>'
         '<clipPath id="%sc"><circle cx="%.2f" cy="%.2f" r="%.2f"/></clipPath></defs>' % (gid, ORANGE_DEEP, gid, cx, cy, r * 0.985)]
    g.append('<circle cx="%.2f" cy="%.2f" r="%.2f" fill="%s"/>' % (cx, cy, r, fill))
    g.append('<g clip-path="url(#%sc)" fill="none" stroke="%s" stroke-linecap="round" stroke-linejoin="round">' % (gid, WHITE))
    # main cable (a parabola from tower top to tower top) and the side spans down to the anchorages
    g.append('<path d="M%s Q%s %s" stroke-width="%s"/>' % (P(31, 25), P(50, 80), P(69, 25), W(3.2)))
    g.append('<path d="M%s Q%s %s M%s Q%s %s" stroke-width="%s"/>' % (P(31, 25), P(20, 50), P(4, 61), P(69, 25), P(80, 50), P(96, 61), W(3.2)))
    # hangers
    hx = [36, 41, 46, 54, 59, 64]
    def cable_y(x): t = (x - 31) / 38.0; return (1 - t) ** 2 * 25 + 2 * (1 - t) * t * 80 + t * t * 25
    g.append('<path d="%s" stroke-width="%s"/>' % (" ".join("M%s L%s" % (P(x, cable_y(x) + 1.5), P(x, 60)) for x in hx), W(1.5)))
    g.append('<path d="%s" stroke-width="%s"/>' % (" ".join("M%s L%s" % (P(x, y), P(x, 60)) for x, y in [(25, 35.5), (19.5, 45), (75, 35.5), (80.5, 45)]), W(1.5)))
    g.append("</g>")
    # towers (with a portal opening), the deck and the water
    g.append('<g fill="%s" clip-path="url(#%sc)">' % (WHITE, gid))
    for tx in (31, 69):
        g.append('<path d="M%s L%s L%s L%s Z"/>' % (P(tx - 2.6, 21), P(tx + 2.6, 21), P(tx + 3.1, 73), P(tx - 3.1, 73)))
    g.append('<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx="%.2f"/>' % (cx - 50 * k, cy + 10 * k, 100 * k, 5 * k, 1 * k))
    g.append("</g>")
    g.append('<path d="M%s q%s %s %s 0 t%s 0 t%s 0 t%s 0 t%s 0 M%s q%s %s %s 0 t%s 0 t%s 0 t%s 0" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" opacity=".9" clip-path="url(#%sc)"/>' % (
        P(27.5, 79), W(4.5), W(-3), W(9), W(9), W(9), W(9), W(9), P(32, 86.5), W(4.5), W(-3), W(9), W(9), W(9), W(9), WHITE, W(2.2), gid))
    if ring: g.append('<circle cx="%.2f" cy="%.2f" r="%.2f" fill="none" stroke="%s" stroke-width="%s" opacity=".9"/>' % (cx, cy, r * 0.9, WHITE, W(1.6)))
    return "".join(g)


def mark2(cx, cy, r, flat=False, stays=6):
    """The mark: an orange rounded tile holding a white cable-stayed bridge (an A-frame pylon, two fans of stays,
    a gently arched deck) and its reflection. Drawn in a 100-unit box, scaled so the tile is 2r wide."""
    k = r / 50.0
    def X(x): return cx + (x - 50) * k
    def Y(y): return cy + (y - 50) * k
    def P(x, y): return "%.2f %.2f" % (X(x), Y(y))
    def W(v): return "%.2f" % (v * k)
    gid = "obm%d" % int(cx * 13 + cy * 7 + r)
    def deck_y(x): u = (x - 50) / 44.0; return 64 - 6.5 * (1 - u * u)
    g = ['<defs><linearGradient id="%s" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#FF9A45"/><stop offset=".55" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>'
         '<linearGradient id="%ss" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>'
         '<clipPath id="%sc"><rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx="%.2f"/></clipPath></defs>' % (gid, ORANGE, ORANGE_DEEP, gid, gid, X(0), Y(0), 100 * k, 100 * k, 23 * k)]
    g.append('<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx="%.2f" fill="%s"/>' % (X(0), Y(0), 100 * k, 100 * k, 23 * k, ORANGE if flat else "url(#%s)" % gid))
    if not flat: g.append('<rect x="%.2f" y="%.2f" width="%.2f" height="%.2f" rx="%.2f" fill="url(#%ss)"/>' % (X(0), Y(0), 100 * k, 100 * k, 23 * k, gid))
    g.append('<g clip-path="url(#%sc)">' % gid)
    # the stays: from the pylon head down to the deck, fanned
    lefts = [8 + i * (34.0 / stays) for i in range(stays)]
    d = []
    for i, x in enumerate(lefts):
        ya = 19 + i * (16.0 / stays)
        d.append("M%s L%s" % (P(48.6, ya), P(x, deck_y(x) - 1)))
        d.append("M%s L%s" % (P(51.4, ya), P(100 - x, deck_y(100 - x) - 1)))
    g.append('<path d="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (" ".join(d), WHITE, W(1.45)))
    # the A-frame pylon
    g.append('<path d="M%s L%s L%s L%s L%s L%s Z" fill="%s"/>' % (P(50, 11), P(53.2, 15), P(58.5, 80), P(54.6, 80), P(50, 26), P(45.4, 80), WHITE))
    g.append('<path d="M%s L%s L%s L%s Z" fill="%s"/>' % (P(50, 26), P(41.5, 80), P(45.4, 80), P(50, 26), WHITE))
    g.append('<path d="M%s L%s L%s Z" fill="%s"/>' % (P(50, 11), P(46.8, 15), P(41.5, 80), WHITE))
    # the deck, arched
    g.append('<path d="M%s Q%s %s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (P(4, 64.5), P(50, 51.5), P(96, 64.5), WHITE, W(5)))
    # its reflection in the water
    g.append('<path d="M%s Q%s %s M%s Q%s %s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" opacity=".42"/>' % (
        P(18, 79), P(50, 86), P(82, 79), P(30, 87.5), P(50, 92), P(70, 87.5), WHITE, W(2.2)))
    g.append("</g>")
    return "".join(g)


def svg(w, h, body, title):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" role="img" aria-label="%s"><title>%s</title>%s</svg>\n'
            % (w, h, w, h, title, title, body))


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "tools", "store", "fonts", "Oswald.ttf")
    font = bold_font(path)
    tmp = os.path.join(OUT, ".oswald-bold.ttf"); os.makedirs(OUT, exist_ok=True); font.save(tmp)
    blob = hb.Blob.from_file_path(tmp)

    def lockup(first, tagline=False):
        H = 150 if tagline else 120
        T = 112 if tagline else 104                  # the tile
        cap = 50
        x0 = T + 24
        base = (H / 2 + cap / 2) - (12 if tagline else 6)
        d1, w1 = text_path(font, blob, "ONLY", x0, base, cap, track=0.015)
        d2, w2 = text_path(font, blob, "BRIDGES", x0 + w1 + 14, base, cap, track=0.015)
        end = x0 + w1 + 14 + w2
        # the deck line under the name: a shallow arch, like the bridge's
        yd = base + 13
        deck = '<path d="M%.1f %.1f Q%.1f %.1f %.1f %.1f" fill="none" stroke="%s" stroke-width="3.2" stroke-linecap="round"/>' % (x0 + 1, yd, (x0 + end) / 2, yd - 5, end - 1, yd, ORANGE)
        body = mark2(T / 2 + 4, H / 2, T / 2) + '<path d="%s" fill="%s"/><path d="%s" fill="%s"/>' % (d1, first, d2, ORANGE) + deck
        W = end + 8
        if tagline:
            tl, tw = text_path(font, blob, "EVERY BRIDGE ON EARTH", x0 + 1, yd + 26, 13.5, track=0.5)
            body += '<path d="%s" fill="%s" opacity=".75"/>' % (tl, first)
            W = max(W, x0 + tw + 8)
        return svg(int(W), H, body, "Only Bridges" + (": every bridge on Earth" if tagline else ""))

    open(os.path.join(OUT, "logo.svg"), "w", encoding="utf-8").write(lockup(WHITE))
    open(os.path.join(OUT, "logo-light.svg"), "w", encoding="utf-8").write(lockup(NAVY))
    open(os.path.join(OUT, "logo-tagline.svg"), "w", encoding="utf-8").write(lockup(WHITE, True))
    open(os.path.join(OUT, "logo-tagline-light.svg"), "w", encoding="utf-8").write(lockup(NAVY, True))
    open(os.path.join(OUT, "mark.svg"), "w", encoding="utf-8").write(svg(512, 512, mark2(256, 256, 256), "Only Bridges"))
    open(os.path.join(OUT, "app-icon.svg"), "w", encoding="utf-8").write(svg(512, 512, '<rect width="512" height="512" fill="%s"/>' % ORANGE_DEEP + mark2(256, 256, 256), "Only Bridges"))
    open(os.path.join(OUT, "favicon.svg"), "w", encoding="utf-8").write(svg(64, 64, mark2(32, 32, 32, flat=True, stays=4), "Only Bridges"))
    os.remove(tmp)
    print("brand/ written")


if __name__ == "__main__":
    main()
