"""Illustrations for the LEGO deck-arch guide: 18-in clear span, 5-6 in rise, two ribs on wide abutments."""
from svg import S, heading, INK, STEEL, RIVER, RUST, EMBER, AMBER, LINE, MUTED, TENS, COMP
PX = 32
X0 = 70
ABUT = 4.5 * PX          # each abutment, ~4.5 in
SPAN = 18 * PX           # 18 in clear, inner face to inner face
L1, L2 = X0 + ABUT, X0 + ABUT + SPAN
BOARD = 26 * PX
XB = X0 - 0.5 * PX
SPRING, RISE = 520, 5.5 * PX
CROWN = SPRING - RISE
DECK_Y = CROWN - 1.6 * PX
RED, ORG, YEL, BLU, GRY, TAN = "#C2552B", "#E07B39", "#E8C45A", "#5A8FC4", "#8A949D", "#D8C3A0"
WOOD = "#C9A97A"

def arch_y(x, rise=RISE, spring=SPRING):
    mid, half = (L1 + L2) / 2, SPAN / 2
    t = (x - mid) / half
    return spring - rise * (1 - t * t)

def dim(s, a, b, y, txt, c=RUST):
    s.line(a, y, b, y, c, 2); s.line(a, y - 8, a, y + 8, c, 2); s.line(b, y - 8, b, y + 8, c, 2)
    s.rect((a + b) / 2 - len(txt) * 5.2, y - 12, len(txt) * 10.4, 22, "#FBFAF7", "none", 0)
    s.text((a + b) / 2, y + 6, txt, 16, c, "middle", 700)

def abutments(s, hi=None):
    col = EMBER if hi == "abut" else INK
    for x in (XB, L2):
        s.rect(x, SPRING - 10, ABUT + (0.5 * PX if x == XB else 0.5 * PX), 70, GRY, col, 2)
        # stepped top seat
        s.rect(x + 8, SPRING - 22, ABUT - 16, 14, "#6E7780", col, 2)
    s.rect(XB, SPRING + 58, BOARD + PX, 16, TAN, INK, 2)

def rib(s, yoff=0, hi=None, fill=RED, n=14):
    col = EMBER if hi == "rib" else INK
    pts = []
    for i in range(n + 1):
        x = L1 + i * SPAN / n
        pts.append((x, arch_y(x) + yoff))
    # outer curve (thicker ring)
    outer = [(x, y - 22) for x, y in pts]
    d = "M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    d += " L" + " ".join(f"{x:.1f},{y:.1f}" for x, y in reversed(outer)) + " Z"
    s.path(d, col, 2, fill)
    # stepped plate joints along the inner curve
    for i in range(1, n):
        x, y = pts[i]
        s.line(x, y, x, y - 22, "#FBFAF7", 1)

def posts_and_deck(s, pad=True, hi=None):
    col = EMBER if hi == "deck" else INK
    for k in range(1, 8):
        x = L1 + k * SPAN / 8
        s.rect(x - 4, arch_y(x) - 22, 8, DECK_Y - (arch_y(x) - 22), YEL, col, 1.5)
    s.rect(L1 - 10, DECK_Y - 8, SPAN + 20, 12, ORG, col, 2)
    if pad:
        s.rect((L1 + L2) / 2 - 28, DECK_Y - 16, 56, 8, BLU, col, 2)

def side(title, sub=None, dims=False, labels=False, deck=True, pad=True, temp=False, seated=True, hi=None, ruler=False, load=False, note=None, spring_hi=False):
    s = S(1200, 700, title); heading(s, title, sub)
    if seated: abutments(s, hi=hi)
    else:
        s.rect(XB, SPRING + 40, BOARD + PX, 16, TAN, INK, 2)
    rib(s, hi=hi)
    if deck: posts_and_deck(s, pad=pad, hi=hi)
    if spring_hi:
        # highlight one springing lap
        s.rect(L1 - 30, SPRING - 36, 70, 40, "none", EMBER, 4)
        s.label(L1, SPRING - 20, 200, 360, "arch lapped into the abutment", RUST)
    if dims:
        dim(s, L1, L2, SPRING + 90, "clear span 18 in (inner face to inner face)")
        dim(s, XB, XB + BOARD + PX, SPRING + 125, "overall about 24-28 in, including abutments")
        s.line(L2 + 36, CROWN, L2 + 36, SPRING, RUST, 2)
        s.text(L2 + 44, (CROWN + SPRING) / 2, "rise 5-6 in", 16, RUST, "start", 700)
    if labels:
        s.label((L1 + L2) / 2, CROWN - 8, 700, 160, "crown", RUST)
        s.label(L1, SPRING, 160, 400, "springing / abutment", INK, anchor="start")
        if deck: s.label((L1 + L2) / 2 + 80, DECK_Y, 820, 250, "light deck and midspan pad", INK)
        s.label(L1 + SPAN * 0.25, arch_y(L1 + SPAN * 0.25) - 10, 280, 200, "stepped rib (plates)", EMBER)
    if ruler:
        x = (L1 + L2) / 2 + 40
        s.rect(x, CROWN - 30, 10, SPRING - CROWN + 50, "#F3E7C2", INK, 2)
        s.text(x + 16, CROWN, "crown height", 16, RUST, "start", 700)
        s.line(L1, SPRING + 24, L2, SPRING + 24, RUST, 2)
        s.text((L1 + L2) / 2, SPRING + 44, "abutment faces", 15, RUST, "middle", 700)
    if load:
        mid = (L1 + L2) / 2
        s.rect(mid - 22, DECK_Y - 70, 44, 54, BLU, INK, 2)
        s.arrow(mid, DECK_Y - 90, mid, DECK_Y - 70, RUST, 3)
        s.text(mid + 30, DECK_Y - 80, "small centered load", 16, RUST, "start", 700)
    if note: s.text(600, 685, note, 18, STEEL, "middle", 600)
    return s.svg()

def forces(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # simple arch
    pts = [(180 + i * 28, 520 - 180 * (1 - ((i - 15) / 15) ** 2)) for i in range(31)]
    s.path("M" + " ".join(f"{x},{y}" for x, y in pts), COMP, 10)
    s.rect(150, 520, 70, 80, GRY, INK, 2); s.rect(980, 520, 70, 80, GRY, INK, 2)
    s.arrow(600, 200, 600, pts[15][1] - 16, RUST, 5)
    s.text(614, 230, "load", 20, RUST, "start", 700)
    # compression along ring
    s.arrow(400, 380, 250, 500, COMP, 4); s.arrow(800, 380, 950, 500, COMP, 4)
    s.text(300, 360, "compression along the ring", 18, COMP, "middle", 700)
    s.arrow(185, 560, 80, 560, EMBER, 5); s.arrow(1015, 560, 1120, 560, EMBER, 5)
    s.text(80, 600, "thrust", 18, EMBER, "start", 700); s.text(1120, 600, "thrust", 18, EMBER, "end", 700)
    s.arrow(185, 600, 185, 640, GRY, 4); s.arrow(1015, 600, 1015, 640, GRY, 4)
    s.text(600, 670, "The abutments push back. If the feet spread, the curve flattens and the ring can fold.", 18, STEEL, "middle", 600)
    return s.svg()

def catenary(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # hanging chain
    s.line(80, 200, 500, 200, INK, 4); s.circle(80, 200, 8, INK); s.circle(500, 200, 8, INK)
    chain = [(80 + i * 14, 200 + 140 * (1 - ((i - 15) / 15) ** 2)) for i in range(31)]
    s.path("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in chain), RIVER, 4)
    for x, y in chain[::2]: s.circle(x, y, 4, RIVER)
    s.text(290, 160, "hanging chain (tension)", 20, RIVER, "middle", 700)
    # inverted arch
    s.rect(700, 480, 50, 70, GRY, INK, 2); s.rect(1070, 480, 50, 70, GRY, INK, 2)
    arch = [(730 + i * 12.7, 480 - 140 * (1 - ((i - 15) / 15) ** 2)) for i in range(31)]
    s.path("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in arch), COMP, 8)
    s.text(910, 160, "the same curve, upside down (compression)", 18, COMP, "middle", 700)
    s.text(600, 640, "A simple catenary or funicular idea, not a precise survey. Invert the hanging rope and you have the arch.", 18, STEEL, "middle", 600)
    return s.svg()

def deck_vs_through(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    def mini(x0, through=False):
        l1, l2, spr, rise = x0 + 40, x0 + 480, 520, 140
        s.rect(x0, spr, 40, 70, GRY, INK, 2); s.rect(l2, spr, 40, 70, GRY, INK, 2)
        pts = [(l1 + i * (l2 - l1) / 20, spr - rise * (1 - ((i - 10) / 10) ** 2)) for i in range(21)]
        if through:
            # taller ring, deck lower with hangers
            pts = [(x, y - 80) for x, y in pts]
            s.path("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts), COMP, 7)
            s.line(l1, spr - 30, l2, spr - 30, INK, 6)
            for i in range(2, 19, 2):
                x, y = pts[i]; s.line(x, y, x, spr - 30, STEEL, 2)
        else:
            s.path("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts), COMP, 7)
            s.line(l1, pts[10][1] - 24, l2, pts[10][1] - 24, INK, 6)
            for i in range(2, 19, 2):
                x, y = pts[i]; s.line(x, y, x, pts[10][1] - 24, YEL, 2)
    mini(40, False); mini(660, True)
    s.text(300, 150, "deck-arch", 24, INK, "middle", 800)
    s.text(900, 150, "through-arch", 24, INK, "middle", 800)
    s.text(300, 640, "deck on posts above the ring", 17, STEEL, "middle", 700)
    s.text(900, 640, "deck hung below a taller ring", 17, STEEL, "middle", 700)
    return s.svg()

def template(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(60, 140, 1080, 500, "#F7F1E3", INK, 2)
    s.line(140, 520, 1060, 520, MUTED, 2, dash="8 6")
    s.text(140, 510, "springing line", 15, MUTED, "start", 700)
    l1, l2 = 180, 1020
    s.circle(l1, 520, 6, RUST); s.circle(l2, 520, 6, RUST)
    pts = [(l1 + i * (l2 - l1) / 24, 520 - 200 * (1 - ((i - 12) / 12) ** 2)) for i in range(25)]
    s.path("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts), EMBER, 3)
    dim(s, l1, l2, 580, "18 in, inner faces")
    s.line(l2 + 20, pts[12][1], l2 + 20, 520, RUST, 2)
    s.text(l2 + 28, (pts[12][1] + 520) / 2, "rise 5-6 in", 16, RUST, "start", 700)
    s.text(600, 160, "full-size paper template, at least 20 in wide", 18, INK, "middle", 700)
    s.text(600, 660, "Draw a fair curve through the marks; this is the inner line the plates will follow.", 18, STEEL, "middle", 600)
    return s.svg()

def board(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(80, 200, 1040, 320, TAN, INK, 3)
    # abutment outlines
    s.rect(80, 200, 180, 320, "#E8D9B8", EMBER, 3)
    s.rect(940, 200, 180, 320, "#E8D9B8", EMBER, 3)
    s.line(260, 200, 260, 520, RUST, 3); s.line(940, 200, 940, 520, RUST, 3)
    dim(s, 260, 940, 160, "18 in opening, inner face to inner face")
    s.line(80, 360, 1120, 360, MUTED, 2, dash="8 6")
    s.text(600, 350, "centreline", 15, MUTED, "middle", 700)
    s.text(170, 370, "abutment", 16, EMBER, "middle", 700)
    s.text(1030, 370, "abutment", 16, EMBER, "middle", 700)
    s.text(600, 580, "Mark the opening and the abutment outlines on the baseboard or joined baseplates.", 18, STEEL, "middle", 600)
    return s.svg()

def abut_build(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # two wide abutments on a base, 18 in gap
    s.rect(80, 560, 1040, 24, TAN, INK, 2)
    def pier(x):
        # interlocking brick courses
        colors = [GRY, "#6E7780", "#9AA3AB"]
        for r in range(6):
            off = 8 if r % 2 else 0
            s.rect(x + off, 560 - 28 * (r + 1), 200 - 2 * off, 26, colors[r % 3], INK, 1.5)
        s.rect(x + 20, 560 - 28 * 6 - 14, 160, 14, "#5A626A", INK, 2)  # seat
    pier(80); pier(920)
    dim(s, 80 + 200, 920, 620, "18 in clear, inner face to inner face")
    s.text(180, 150, "wide, interlocked, level seats", 18, INK, "middle", 700)
    s.text(1040, 150, "matching bank", 18, INK, "middle", 700)
    s.text(600, 670, "Build both abutments on one stiff base so they cannot spread.", 18, STEEL, "middle", 600)
    return s.svg()

def stepping(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # paper curve
    pts = [(80 + i * 20, 500 - 200 * (1 - ((i - 25) / 25) ** 2)) for i in range(28)]
    s.path("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts), MUTED, 2, dash="6 6")
    s.text(200, 160, "paper template", 16, MUTED, "start", 700)
    # stepped plates following the curve (left half)
    plates = [(80, 480, 80, 24), (140, 455, 90, 22), (210, 420, 90, 22), (280, 375, 90, 20),
              (350, 330, 90, 20), (420, 290, 80, 18), (490, 260, 80, 16)]
    for i, (x, y, w, h) in enumerate(plates):
        s.rect(x, y, w, h, RED if i % 2 == 0 else ORG, INK, 2)
    s.text(300, 600, "plates stepped along the curve: overlaps, a smooth inner line", 18, INK, "middle", 700)
    # coarse brick stair on the right
    bx = 740
    for i, h in enumerate((80, 70, 60, 50, 40)):
        s.rect(bx + i * 60, 500 - h, 58, h, GRY, INK, 2)
    s.text(900, 600, "a coarse brick stair: too jumpy for this span", 18, MUTED, "middle", 700)
    s.text(600, 670, "Practice against the template. Prefer plates; they step a fairer curve than full bricks.", 18, STEEL, "middle", 600)
    return s.svg()

def first_rib(title, sub=None, two=False):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(80, 160, 1040, 480, "#F7F1E3", INK, 2)
    s.line(160, 560, 1040, 560, MUTED, 2, dash="8 6")
    def one(yoff, col):
        pts = [(160 + i * 36, 560 + yoff - 220 * (1 - ((i - 12) / 12) ** 2)) for i in range(25)]
        outer = [(x, y - 24) for x, y in pts]
        d = "M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts) + " L" + " ".join(f"{x:.1f},{y:.1f}" for x, y in reversed(outer)) + " Z"
        s.path(d, INK, 2, col)
        s.circle(pts[12][0], pts[12][1] - 12, 5, AMBER, INK, 1)
    if two:
        one(-10, RED); one(40, ORG)
        s.text(600, 200, "compare at the crown and at both springings", 18, INK, "middle", 700)
    else:
        one(0, RED)
        s.text(600, 200, "first rib: inner and outer curves, crown joint closed", 18, INK, "middle", 700)
    s.text(600, 660, "Build on or against the template so both ribs match.", 18, STEEL, "middle", 600)
    return s.svg()

def join_ribs(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # plan / low end view of two ribs with transverse plates
    s.text(600, 150, "looking along the arch, or from above", 18, MUTED, "middle", 700)
    # two ribs as thick bars curving in plan? Better: end view + plan
    # plan
    s.rect(200, 220, 800, 28, RED, INK, 2)
    s.rect(200, 420, 800, 28, RED, INK, 2)
    for i in range(9):
        x = 230 + i * 90
        s.rect(x, 220, 16, 228, YEL, INK, 2)
    s.text(180, 236, "rib 1", 16, INK, "end", 700)
    s.text(180, 436, "rib 2", 16, INK, "end", 700)
    s.text(600, 500, "transverse plates (diaphragms) keep the spacing even", 18, INK, "middle", 700)
    s.text(600, 660, "Join the two ribs before you try to seat them, so they move as one.", 18, STEEL, "middle", 600)
    return s.svg()

def springing(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # close-up: arch lapped into abutment, not merely butted
    s.rect(80, 200, 420, 400, GRY, INK, 3)
    for r in range(8):
        off = 12 if r % 2 else 0
        s.rect(90 + off, 560 - r * 40, 400 - 2 * off, 36, "#8A949D" if r % 2 == 0 else "#6E7780", INK, 1)
    # arch coming in and lapping
    s.path("M500,420 Q700,280 1100,220 L1100,260 Q720,330 500,460 Z", INK, 2, RED)
    # lap plates into the seat
    s.rect(360, 400, 180, 28, ORG, EMBER, 3)
    s.rect(360, 428, 180, 28, YEL, EMBER, 3)
    s.label(450, 414, 700, 160, "lapped into the abutment, not only butted", RUST)
    s.text(600, 660, "The springing should land fully on the seat, with plates overlapping the abutment.", 18, STEEL, "middle", 600)
    return s.svg()

def endview(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(200, 560, 800, 24, TAN, INK, 2)
    # two abutments seen end-on as wide blocks
    s.rect(260, 280, 280, 280, GRY, INK, 2)
    s.rect(660, 280, 280, 280, GRY, INK, 2)
    # two ribs as rectangles on top, with transverse
    s.rect(330, 200, 40, 90, RED, INK, 2)
    s.rect(430, 200, 40, 90, RED, INK, 2)
    s.rect(730, 200, 40, 90, RED, INK, 2)
    s.rect(830, 200, 40, 90, RED, INK, 2)
    s.rect(330, 190, 140, 14, YEL, INK, 2)
    s.rect(730, 190, 140, 14, YEL, INK, 2)
    s.rect(370, 160, 60, 30, ORG, INK, 2)
    s.rect(770, 160, 60, 30, ORG, INK, 2)
    s.text(400, 150, "two ribs", 16, INK, "middle", 700)
    s.text(800, 150, "two ribs", 16, INK, "middle", 700)
    s.text(600, 640, "The abutments are wider than the pair of ribs; transverse plates hold the spacing.", 18, STEEL, "middle", 600)
    return s.svg()

def test_stand(title, sub=None, load=False, fail=False):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(80, 580, 1040, 20, "#8E6F52", INK, 2)
    abutments(s)
    # lift the model so there is space under the span: already spring at 520, table at 580
    rib(s)
    posts_and_deck(s)
    if load:
        mid = (L1 + L2) / 2
        s.rect(mid - 22, DECK_Y - 70, 44, 54, BLU, INK, 2)
    if fail:
        # open joint near a springing
        s.path("M" + f"{L1+80},{arch_y(L1+80)-22} L{L1+80},{arch_y(L1+80)+8}", EMBER, 5)
        s.label(L1 + 80, arch_y(L1 + 80), 280, 280, "a joint or abutment about to open", RUST)
    else:
        s.text(200, 640, "space under the span", 16, MUTED, "start", 700)
        s.rect(1000, 500, 70, 40, "#E8D9B8", INK, 2)
        s.text(1035, 490, "weights waiting, off the deck", 14, MUTED, "middle", 700)
    note = "Hands and faces clear of the space under the deck. Add weight in small, centered steps."
    s.text(600, 680, note, 18, STEEL, "middle", 600)
    return s.svg()

def variations(title, sub=None, through=False):
    s = S(1200, 700, title); heading(s, title, sub)
    if through:
        # one large through-arch
        l1, l2, spr, rise = 160, 1040, 560, 280
        s.rect(100, spr, 60, 80, GRY, INK, 2); s.rect(l2, spr, 60, 80, GRY, INK, 2)
        pts = [(l1 + i * (l2 - l1) / 24, spr - rise * (1 - ((i - 12) / 12) ** 2)) for i in range(25)]
        s.path("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts), COMP, 8)
        s.line(l1, spr - 80, l2, spr - 80, INK, 7)
        for i in range(2, 23, 2):
            x, y = pts[i]; s.line(x, y, x, spr - 80, STEEL, 2)
        s.text(600, 150, "through-arch variation: deck hung below the ring, hangers visible", 20, INK, "middle", 700)
        s.text(600, 660, "Change one thing at a time: the hangers, not the abutments, carry the deck.", 18, STEEL, "middle", 600)
        return s.svg()
    # three panels: teaching, shallower, tied
    for i, lab in enumerate(("teaching arch, 5-6 in rise", "shallower arch: more thrust", "tied-arch: a plate locks the feet")):
        x = 40 + i * 380
        s.rect(x, 150, 360, 430, "#FFFFFF", LINE, 2, 8)
        l1, l2, spr = x + 40, x + 320, 500
        rise = 140 if i == 0 else (80 if i == 1 else 140)
        s.rect(x + 20, spr, 30, 50, GRY, INK, 2); s.rect(l2, spr, 30, 50, GRY, INK, 2)
        pts = [(l1 + k * (l2 - l1) / 16, spr - rise * (1 - ((k - 8) / 8) ** 2)) for k in range(17)]
        s.path("M" + " ".join(f"{px:.1f},{py:.1f}" for px, py in pts), COMP, 5)
        if i == 2:
            s.line(l1, spr + 8, l2, spr + 8, EMBER, 6)
        s.text(x + 180, 540, lab, 16, INK, "middle", 700)
    return s.svg()
