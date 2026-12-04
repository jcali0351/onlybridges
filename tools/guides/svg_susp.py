"""Illustrations for the string-and-dowel suspension bridge (18-in main span, 6-in side spans, 36-in baseboard)."""
from svg import S, heading, INK, STEEL, RIVER, RUST, EMBER, AMBER, LINE, MUTED, TENS, COMP
PX = 30                                    # px per inch; board 36 in = 1080 px
X0, YB = 60, 560                           # board left end, board top
T1, T2 = X0 + 9 * PX, X0 + 27 * PX         # towers at 9 and 27 in (18-in main span, 6-in side spans, 3 in for anchors)
TOP, DECK, SAG = YB - 9 * PX, YB - 4 * PX, 2.25 * PX
WOOD, CORD = "#C9A97A", "#8C5A2B"

def cable_y(x): t = (x - (T1 + T2) / 2) / ((T2 - T1) / 2); return TOP + SAG * (1 - t * t)

def dim(s, a, b, y, txt):
    s.line(a, y, b, y, RUST, 2); s.line(a, y - 9, a, y + 9, RUST, 2); s.line(b, y - 9, b, y + 9, RUST, 2)
    s.rect((a + b) / 2 - len(txt) * 5.4, y - 13, len(txt) * 10.8, 24, "#FBFAF7", "none", 0); s.text((a + b) / 2, y + 6, txt, 17, RUST, "middle", 700)

def side(title, sub=None, dims=False, deck=True, hangers=True, temp=False, hi=None, sag_ruler=False, load=False, ruler=False, note=None, labels=False):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(X0, YB, 36 * PX, 22, "#D8C3A0", INK, 2)
    for x in (T1, T2):
        s.rect(x - 6, TOP, 12, YB - TOP, WOOD, EMBER if hi == "tower" else INK, 2); s.circle(x, TOP, 7, AMBER, INK, 2)
    ax1, ax2 = X0 + 25, X0 + 36 * PX - 25
    for a in (ax1, ax2): s.circle(a, YB - 8, 8, "none", EMBER if hi == "anchor" else INK, 3)
    side_col = EMBER if hi == "side" else CORD
    s.line(ax1, YB - 8, T1, TOP, side_col, 3); s.line(T2, TOP, ax2, YB - 8, side_col, 3)
    pts = " ".join(f"{'M' if i == 0 else 'L'}{x:.1f},{cable_y(x):.1f}" for i, x in enumerate(range(int(T1), int(T2) + 1, 6)))
    dip = 30 if load else 0
    if load:
        mid = (T1 + T2) / 2
        pts = " ".join(f"{'M' if i == 0 else 'L'}{x:.1f},{cable_y(x) + dip * (1 - ((x - mid) / (mid - T1)) ** 2):.1f}" for i, x in enumerate(range(int(T1), int(T2) + 1, 6)))
    s.path(pts, EMBER if hi == "cable" else CORD, 4)
    dy = (lambda x: dip * (1 - ((x - (T1 + T2) / 2) / ((T2 - T1) / 2)) ** 2)) if load else (lambda x: 0)
    if deck:
        s.path(f"M{T1-20},{DECK} " + " ".join(f"L{x},{DECK + dy(x):.1f}" for x in range(int(T1), int(T2) + 1, 15)) + f" L{T2+20},{DECK}", EMBER if hi == "deck" else INK, 9)
        if temp:
            for x in (T1 + 120, (T1 + T2) / 2, T2 - 120): s.rect(x - 30, DECK + 6, 60, YB - DECK - 6, "#BFB4A0", INK, 2)
            s.text((T1 + T2) / 2, YB + 50, "temporary blocks hold the deck level while you tie the hangers", 17, MUTED, "middle", 700)
    if hangers and deck:
        for k in range(1, 9):
            x = T1 + k * 2 * PX
            s.line(x, cable_y(x) + dy(x), x, DECK + dy(x), EMBER if hi == "hangers" else STEEL, 2)
    if dims:
        dim(s, T1, T2, TOP - 40, "main span 18 in (tower centre to centre)"); dim(s, X0, T1, YB + 45, "side span ~6 in + anchor"); dim(s, T2, X0 + 36 * PX, YB + 45, "side span ~6 in + anchor")
        dim(s, X0, X0 + 36 * PX, YB + 85, "baseboard 32-36 in"); s.line(T2 + 40, TOP, T2 + 40, YB, RUST, 2); s.text(T2 + 48, (TOP + YB) / 2, "towers 8-10 in", 16, RUST, "start", 700)
        s.line((T1 + T2) / 2 + 30, TOP, (T1 + T2) / 2 + 30, TOP + SAG, RUST, 2); s.text((T1 + T2) / 2 + 38, TOP + SAG / 2 + 6, "sag 2-2.5 in", 16, RUST, "start", 700)
        s.text((T1 + T2) / 2, DECK + 30, "hangers every 2-2.5 in", 16, STEEL, "middle", 700)
    if labels:
        s.label(T1, TOP, T1 - 60, TOP - 60, "saddle on tower (compression)", RUST); s.label((T1 + T2) / 2 + 80, cable_y((T1 + T2) / 2 + 80), 760, 170, "main cable (tension)", RIVER)
        s.label(T1 + 4 * PX, DECK - 20, 520, 330, "hangers", STEEL); s.label(ax1, YB - 8, 120, 640, "anchorage (pull)", INK, anchor="start"); s.label(T2 - 60, DECK, 980, 460, "stiffened deck", INK)
    if sag_ruler:
        x = (T1 + T2) / 2 + 40; s.rect(x, TOP - 10, 12, SAG + 30, "#F3E7C2", INK, 2); s.text(x + 20, TOP + 20, "measure the sag", 17, RUST, "start", 700)
    if ruler or load:
        s.rect(1120, DECK - 120, 14, 200, "#F3E7C2", INK, 2); s.text(1110, DECK - 130, "ruler at midspan", 16, INK, "end", 700)
    if load:
        mid = (T1 + T2) / 2; s.line(mid, DECK + dip, mid, DECK + dip + 40, INK, 2); s.add(f"<path d='M{mid-30},{DECK+dip+40} L{mid+30},{DECK+dip+40} L{mid+22},{DECK+dip+80} L{mid-22},{DECK+dip+80} Z' fill='#5A8FC4' stroke='{INK}' stroke-width='2'/>")
    if note: s.text(600, 685, note, 18, STEEL, "middle", 600)
    return s.svg()

def board(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(X0, 220, 36 * PX, 240, "#E3CFAC", INK, 3)
    s.line(X0, 340, X0 + 36 * PX, 340, MUTED, 2, dash="10 8"); s.text(X0 + 10, 333, "centreline", 15, MUTED, "start", 700)
    for y in (290, 390): s.line(X0 + 25, y, X0 + 36 * PX - 25, y, CORD, 2, dash="6 6")
    for x in (T1, T2):
        for y in (290, 390): s.circle(x, y, 9, WOOD, INK, 2)
    for x in (X0 + 25, X0 + 36 * PX - 25):
        for y in (290, 390): s.circle(x, y, 7, "none", INK, 3)
    dim(s, T1, T2, 180, "18 in, tower centre to centre"); s.text(600, 500, "cable lines 3-4 in apart · anchorages in line with the saddles · board 32-36 in", 18, INK, "middle", 700)
    s.line(T2 + 50, 290, T2 + 50, 390, RUST, 2); s.text(T2 + 58, 345, "3-4 in", 16, RUST, "start", 700)
    return s.svg()

def tower(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    for x in (480, 720): s.rect(x - 10, 160, 20, 420, WOOD, INK, 2); s.circle(x, 160, 9, AMBER, INK, 2)
    for y in (200, 450): s.rect(470, y, 260, 16, WOOD, INK, 2)
    s.line(490, 216, 710, 450, WOOD, 8); s.line(710, 216, 490, 450, WOOD, 8)
    s.rect(380, 580, 440, 20, "#D8C3A0", INK, 2)
    s.path("M740,580 L740,500 L820,580 Z", INK, 2, "#E9E2D3"); s.text(800, 620, "check square", 17, INK, "middle", 700)
    s.text(600, 140, "saddles", 18, RUST, "middle", 700); s.text(600, 660, "portal tower: two dowel legs, cross pieces and an X brace", 19, STEEL, "middle", 600)
    return s.svg()

def saddle(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(540, 260, 120, 330, WOOD, INK, 3)
    s.path("M540,260 L585,260 L600,300 L615,260 L660,260", INK, 3, "#FBFAF7")
    s.path("M200,420 Q420,250 600,296 Q780,250 1000,420", CORD, 6)
    s.text(600, 220, "smooth, rounded notch: the cable can slide while you adjust it", 19, INK, "middle", 700)
    s.text(600, 640, "Sand the notch; a sharp edge frays and cuts string under load.", 18, STEEL, "middle", 600)
    return s.svg()

def anchor(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(100, 420, 1000, 60, "#D8C3A0", INK, 3); s.text(600, 520, "baseboard end", 18, MUTED, "middle", 700)
    for x in (300, 900):
        s.line(x, 420, x, 380, STEEL, 6); s.circle(x, 362, 18, "none", STEEL, 6)
    for x in (300, 900): s.line(x, 362, x + 260 if x < 600 else x - 260, 180, CORD, 4)
    s.text(600, 150, "screw eyes in line with the saddles; the cable pulls up and toward the tower", 19, INK, "middle", 700)
    s.text(600, 620, "The anchorages carry the largest pull in the whole model: drill a pilot hole and seat them firmly.", 18, STEEL, "middle", 600)
    return s.svg()

def endview(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(300, 600, 600, 20, "#D8C3A0", INK, 2)
    for x in (480, 720): s.rect(x - 10, 160, 20, 440, WOOD, INK, 2); s.circle(x, 160, 10, CORD, INK, 2)
    for y in (200, 470): s.rect(470, y, 260, 14, WOOD, INK, 2)
    s.rect(490, 390, 220, 14, INK, INK, 2); s.line(480, 230, 490, 390, STEEL, 2); s.line(720, 230, 710, 390, STEEL, 2)
    s.text(600, 380, "deck", 17, "#FFFFFF", "middle", 700); s.text(600, 120, "two cables, same height, same spacing", 19, INK, "middle", 700)
    s.text(600, 670, "Looking along the bridge: towers plumb, cables level with each other.", 18, STEEL, "middle", 600)
    return s.svg()

def stayed_vs_susp(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.text(300, 140, "suspension", 24, INK, "middle", 800); s.text(900, 140, "cable-stayed", 24, INK, "middle", 800)
    s.line(60, 480, 540, 480, INK, 8); s.line(170, 520, 170, 220, INK, 10); s.line(430, 520, 430, 220, INK, 10)
    s.path("M70,470 L170,220 Q300,420 430,220 L530,470", CORD, 4)
    for k in range(1, 8): x = 170 + k * 32.5; t = (x - 300) / 130; s.line(x, 220 + 200 * (1 - t * t) * .9, x, 480, STEEL, 2)
    s.line(660, 480, 1140, 480, INK, 8); s.line(900, 520, 900, 200, INK, 10)
    for k in range(1, 6): s.line(900, 210 + k * 12, 900 - k * 45, 480, CORD, 3); s.line(900, 210 + k * 12, 900 + k * 45, 480, CORD, 3)
    s.text(300, 560, "deck hangs from cables draped to anchorages", 17, INK, "middle", 700); s.text(900, 560, "straight stays run tower to deck", 17, INK, "middle", 700)
    return s.svg()

def deck_truss(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    x0, x1, yb, h = 120, 1080, 420, 70
    s.line(x0, yb, x1, yb, WOOD, 10); s.line(x0, yb - h, x1, yb - h, WOOD, 10)
    n = 12
    for k in range(n): a = x0 + k * (x1 - x0) / n; b = a + (x1 - x0) / n; s.line(a, yb, (a + b) / 2, yb - h, WOOD, 6); s.line((a + b) / 2, yb - h, b, yb, WOOD, 6)
    for k in range(1, 9): x = x0 + k * (x1 - x0) / 9; s.circle(x, yb - h - 14, 7, AMBER, INK, 2)
    s.text(600, yb - h - 40, "hanger points marked", 18, RUST, "middle", 700); s.rect(560, yb - 8, 80, 16, EMBER, INK, 2); s.text(600, yb + 40, "midspan pad", 17, RUST, "middle", 700)
    s.text(600, 560, "two shallow side trusses (or deep side beams) + light cross pieces + thin slats on top", 19, STEEL, "middle", 600)
    return s.svg()

def hangers_close(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.path("M80,200 Q600,330 1120,200", CORD, 7)
    for k in range(1, 10):
        x = 80 + k * 104; t = (x - 600) / 520; y = 200 + 65 * (1 - t * t)
        s.line(x, y, x, 520, STEEL, 3); s.circle(x, y, 7, AMBER, INK, 1.5)
    s.rect(60, 520, 1080, 22, INK, INK, 2)
    s.text(600, 610, "even spacing, nearly vertical, each knot glued", 20, INK, "middle", 700)
    return s.svg()

def variations(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    for i, lab in enumerate(("deeper sag", "truss deck vs beam deck", "small cable-stayed")):
        x = 60 + i * 370; s.rect(x, 140, 340, 380, "#FFFFFF", LINE, 2, 10); cx = x + 170
        if i == 0:
            for sag, col in ((60, MUTED), (120, CORD)): s.path(f"M{x+40},220 Q{cx},{220+2*sag} {x+300},220", col, 4)
            s.line(x + 40, 420, x + 300, 420, INK, 6)
        if i == 1:
            s.line(x + 30, 300, x + 310, 300, INK, 6)
            for k in range(7): a = x + 30 + k * 40; s.line(a, 420, a + 20, 380, WOOD, 4); s.line(a + 20, 380, a + 40, 420, WOOD, 4)
            s.line(x + 30, 420, x + 310, 420, WOOD, 6); s.line(x + 30, 380, x + 310, 380, WOOD, 6)
        if i == 2:
            s.line(cx, 440, cx, 200, INK, 8); s.line(x + 30, 420, x + 310, 420, INK, 6)
            for k in range(1, 4): s.line(cx, 210 + k * 10, cx - k * 40, 420, CORD, 3); s.line(cx, 210 + k * 10, cx + k * 40, 420, CORD, 3)
        s.text(cx, 495, lab, 20, INK, "middle", 800)
    return s.svg()
