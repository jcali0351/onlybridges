"""Illustrations for the LEGO arch bridge guide: brick-course side views, plans and comparisons."""
from svg import S, heading, INK, STEEL, RIVER, RUST, EMBER, AMBER, LINE, MUTED, TENS, COMP

U, H = 30, 36                                 # px per stud, px per brick height
PIER, ARCH, CROWN, TIE, DECK, BASE = "#9AA5AE", "#C8473A", "#E07B39", "#E8B04A", "#56606B", "#B9C1C7"

def brick(s, x, y, studs, col, hi=False):
    s.rect(x, y, studs * U, H, col, EMBER if hi else INK, 3 if hi else 1.6, 2)
    for k in range(studs): s.rect(x + k * U + 7, y - 6, 16, 6, col, INK, 1.2, 1)

def courses(s, x0, yb, upto=9, tie=False, deck=False, gap=16, pier=6, step=1, hi=None, colors=True):
    """x0: left end of left pier at baseplate level yb. Returns (left face x, right face x)."""
    L0, LF = x0, x0 + pier * U; RF = LF + gap * U; R1 = RF + pier * U
    n_step = gap // (2 * step) - 1
    for c in range(1, upto + 1):
        y = yb - c * H
        ext = 0 if c == 1 else min((c - 1) * step, n_step * step)
        closed = c >= n_step + 2
        segs = [(L0, R1)] if closed else [(L0, LF + ext * U), (RF - ext * U, R1)]
        off = 0 if c % 2 else 2
        for a, b in segs:
            x = a - off * U if a == L0 else a
            while x < b - 1:
                x1 = min(x + 4 * U, b); xa = max(x, a)
                if x1 - xa >= U - 1:
                    st = round((x1 - xa) / U)
                    over_gap = x1 > LF + 1 and xa < RF - 1
                    col = (CROWN if closed else ARCH) if (over_gap and colors) else PIER
                    brick(s, xa, y, st, col, hi == c)
                x = x1
    top = yb - upto * H
    if tie:
        top -= H; off = 1
        x = L0 - 2 * U
        while x < R1 - 1:
            xa, x1 = max(x, L0), min(x + 4 * U, R1)
            if x1 - xa >= U - 1: brick(s, xa, top, round((x1 - xa) / U), TIE, hi == "tie")
            x += 4 * U
    if deck:
        top -= 12; s.rect(L0, top, R1 - L0, 12, DECK, INK, 1.6)
        for x in (L0, R1 - U): s.rect(x, top - H, U, H, DECK, INK, 1.6)
    return LF, RF, top

def base(s, yb=600):
    s.rect(60, yb, 1080, 14, BASE, INK, 2); s.text(600, yb + 40, "baseplate", 17, MUTED, "middle", 700)

def side(title, sub=None, upto=9, tie=False, deck=False, hi=None, note=None, ruler=False, load=False, labels=False):
    s = S(1200, 700, title); heading(s, title, sub); base(s)
    LF, RF, top = courses(s, 180, 600, upto, tie, deck, hi=hi)
    if ruler:
        n_step = 7; y = 600 - upto * H - 20
        ext = min(upto - 1, n_step)
        a, b = LF + ext * U, RF - ext * U
        s.line(a, y, b, y, RUST, 3); s.text((a + b) / 2, y - 12, f"gap: {round((b - a) / U)} studs", 20, RUST, "middle", 800)
    if load:
        s.add(f"<path d='M565,{top-70} L635,{top-70} L625,{top} L575,{top} Z' fill='#5A8FC4' stroke='{INK}' stroke-width='2'/>"); s.text(650, top - 40, "cup of weights at midspan", 19, RIVER, "start", 700)
        s.rect(1080, 300, 14, 300, "#F3E7C2", INK, 2)
        for k in range(0, 300, 20): s.line(1080, 300 + k, 1088, 300 + k, INK, 1)
        s.text(1070, 290, "upright ruler", 17, INK, "end", 700)
    if labels:
        s.text(LF + 8 * U, 600 - 4 * H, "opening", 20, MUTED, "middle", 700)
        s.label(LF - 2 * U, 600 - 3 * H, 90, 200, "pier", INK, anchor="start"); s.label(LF + 4 * U, 600 - 5.5 * H, 450, 170, "each course steps 1 stud in", RUST)
        s.label(600, 600 - 9 * H + 10, 820, 170, "crown course closes the gap", EMBER)
        s.line(LF, 640, RF, 640, RUST, 2); s.text(600, 670, "16 studs = 128 mm clear span", 19, RUST, "middle", 800)
    if note: s.text(600, 670 if not labels else 690, note, 19, STEEL, "middle", 600)
    return s.svg()

def plan(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(60, 120, 1080, 520, BASE, INK, 2)
    for x in range(75, 1140, 30):
        for y in range(135, 640, 30): s.circle(x, y, 7, "#A9B1B7", INK, .6)
    y0 = 320
    s.rect(150, y0, 180, 120, PIER, INK, 3, op=.9); s.rect(810, y0, 180, 120, PIER, INK, 3, op=.9)
    s.text(240, y0 + 68, "pier 6×4", 20, INK, "middle", 800); s.text(900, y0 + 68, "pier 6×4", 20, INK, "middle", 800)
    s.line(330, y0 - 30, 810, y0 - 30, RUST, 3); s.text(570, y0 - 42, "16 studs between the inside faces", 20, RUST, "middle", 800)
    s.line(1010, y0, 1010, y0 + 120, RUST, 3); s.text(1020, y0 + 66, "4 studs wide", 18, RUST, "start", 700)
    s.text(600, 610, "Count the gap twice: 15 or 17 studs makes uneven halves.", 19, INK, "middle", 700)
    return s.svg()

def pier_bond(title, sub=None, good=True, compare=False):
    s = S(1200, 700, title); heading(s, title, sub)
    def wall(x0, yb, ok, w=6, n=6):
        for c in range(n):
            y = yb - (c + 1) * H; off = (2 if c % 2 else 0) if ok else 0
            x = x0 - off * U
            while x < x0 + w * U - 1:
                xa, x1 = max(x, x0), min(x + 4 * U, x0 + w * U)
                if x1 - xa >= U - 1: brick(s, xa, y, round((x1 - xa) / U), PIER)
                x += 4 * U
        if not ok: s.path(f"M{x0+4*U},{yb} L{x0+4*U},{yb-n*H}", RUST, 5, dash="10 6")
    if compare:
        for j, ok in enumerate((True, False)):
            x = 60 + j * 560; s.rect(x, 120, 520, 470, "#FFFFFF", "#5E8C61" if ok else RUST, 3, 10); wall(x + 170, 500, ok)
            s.text(x + 260, 550, "✓ running bond: joints staggered" if ok else "✗ stack bond: one straight crack line", 19, "#3F7A45" if ok else RUST, "middle", 800)
    else:
        wall(420, 580, True, 6, 9); s.text(600, 640, "Each joint sits over the middle of a brick below.", 20, INK, "middle", 700)
    return s.svg()

def corbel_vs_true(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    import math
    cx, r1, r2, yb = 320, 120, 200, 520
    for i in range(9):
        a0, a1 = math.pi - i * math.pi / 9, math.pi - (i + 1) * math.pi / 9
        pts = [(cx + r1 * math.cos(a0), yb - r1 * math.sin(a0)), (cx + r2 * math.cos(a0), yb - r2 * math.sin(a0)), (cx + r2 * math.cos(a1), yb - r2 * math.sin(a1)), (cx + r1 * math.cos(a1), yb - r1 * math.sin(a1))]
        s.path("M" + " L".join(f"{a:.1f},{b:.1f}" for a, b in pts) + " Z", INK, 2, EMBER if i == 4 else "#D9C3A0")
    s.text(cx, 570, "true arch: wedge-shaped voussoirs", 20, INK, "middle", 800); s.text(cx, 598, "joints point to the centre; all squeezed", 17, MUTED, "middle", 600)
    x0 = 700
    for c in range(7):
        y = yb - (c + 1) * 40; w = 60 + c * 30
        s.rect(x0, y, w, 40, "#D9C3A0", INK, 2); s.rect(x0 + 440 - w, y, w, 40, "#D9C3A0", INK, 2)
    s.rect(x0 + 200 - 50, yb - 8 * 40, 140, 40, EMBER, INK, 2)
    s.text(x0 + 220, 570, "corbel arch: flat courses stepping in", 20, INK, "middle", 800); s.text(x0 + 220, 598, "each step is a small cantilever", 17, MUTED, "middle", 600)
    return s.svg()

def beam(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub); base(s)
    for x0 in (180, 840):
        for c in range(9):
            y = 600 - (c + 1) * H; off = 2 if c % 2 else 0; x = x0 - off * U
            while x < x0 + 6 * U - 1:
                xa, x1 = max(x, x0), min(x + 4 * U, x0 + 6 * U)
                if x1 - xa >= U - 1: brick(s, xa, y, round((x1 - xa) / U), PIER)
                x += 4 * U
    y = 600 - 9 * H
    for k, (a, b) in enumerate(((240, 600), (600, 960), (360, 720), (720, 1020), (180, 360))):
        s.rect(a, y - 12 * (1 if k < 2 else 2 if k < 4 else 3) , b - a, 12, "#6E7A86" if k % 2 else "#8E99A4", INK, 1.6)
    s.text(600, y - 60, "layers of plates, joints offset", 20, INK, "middle", 700)
    s.text(600, 670, "Same piers, same 16-stud gap: a flat beam for comparison.", 19, STEEL, "middle", 600)
    return s.svg()

def variations(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    labs = ("taller arch (½-stud steps)", "two spans, centre pier", "three-tier aqueduct")
    for i, lab in enumerate(labs):
        x = 60 + i * 370; s.rect(x, 140, 340, 380, "#FFFFFF", LINE, 2, 10); cx = x + 170
        if i == 0:
            for c in range(10): w = 20 + c * 8; s.rect(x + 30, 460 - c * 26, w, 26, ARCH, INK, 1); s.rect(x + 310 - w, 460 - c * 26, w, 26, ARCH, INK, 1)
        if i == 1:
            for px in (x + 30, cx - 25, x + 260): s.rect(px, 330, 50, 156, PIER, INK, 2)
            s.path(f"M{x+80},420 Q{x+115},340 {cx-25},420", ARCH, 10); s.path(f"M{cx+25},420 Q{cx+70},340 {x+260},420", ARCH, 10); s.rect(x + 30, 316, 280, 14, DECK, INK, 2)
        if i == 2:
            for tier, (n, yb, hh) in enumerate(((3, 486, 90), (5, 396, 60), (9, 336, 34))):
                w = 280 / n
                for k in range(n): s.path(f"M{x+30+k*w},{yb} L{x+30+k*w},{yb-hh*0.4} Q{x+30+k*w+w/2},{yb-hh} {x+30+(k+1)*w},{yb-hh*0.4} L{x+30+(k+1)*w},{yb}", INK, 3, "#D9C3A0")
        s.text(cx, 500, lab, 19, INK, "middle", 800)
    s.text(600, 600, "Change one thing, rebuild, and test again with the same cup and weights.", 19, STEEL, "middle", 600)
    return s.svg()
