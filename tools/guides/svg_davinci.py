"""Illustrations for the Leonardo da Vinci self-supporting bridge guide: woven plan views, joint details, side views."""
import math
from svg import S, heading, davinci_draw, INK, STEEL, RIVER, RUST, EMBER, AMBER, LINE, MUTED, TENS, COMP

LONG, CROSS, HI = "#D9B77E", "#7FA7C4", EMBER

def items(nmax=30):
    """the build order: ('c', id, node) cross pieces and ('p', (id1,id2), j) pairs spanning nodes j..j+2"""
    seq = [("c", 1, 2), ("p", (2, 3), 0), ("c", 4, 1), ("p", (5, 6), 1), ("c", 7, 3), ("p", (8, 9), 2), ("p", (10, 11), 3), ("c", 12, 4)]
    nid, j = 13, 4
    while nid < nmax:
        seq += [("p", (nid, nid + 1), j), ("c", nid + 2, j + 1), ("p", (nid + 3, nid + 4), j + 1), ("c", nid + 5, j + 2)]
        nid += 6; j += 2
    return seq

def plan(title, sub=None, upto=4, hi=(), nodes=6, note=None):
    s = S(1200, 700, title); heading(s, title, sub)
    X = lambda k: 1090 - k * (900 / nodes)
    seq = [it for it in items() if (max(it[1]) if it[0] == "p" else it[1]) <= upto]
    def ys(j): return (250, 450) if j % 2 == 0 else (318, 382)
    def stick(j, y, idd, over=False):
        x0, x1 = X(j + 2) - 18, X(j) + 18
        col = HI if idd in hi else LONG
        if over:
            for k in (j, j + 2):
                s.rect(X(k) - 22, y - 11, 44, 22, col, INK, 2)
        else:
            s.rect(x0, y - 11, x1 - x0, 22, col, INK, 2, 6)
    pairs = [it for it in seq if it[0] == "p"]; crosses = [it for it in seq if it[0] == "c"]
    for _, ids, j in pairs:
        for idd, y in zip(ids, ys(j)): stick(j, y, idd)
    for _, idd, k in crosses:
        s.rect(X(k) - 11, 195, 22, 310, HI if idd in hi else CROSS, INK, 2, 6)
        s.text(X(k), 530, str(idd), 20, RUST if idd in hi else STEEL, "middle", 800)
    for _, idd, k in crosses:                      # ends lie on top of the cross piece
        for _, ids, j in pairs:
            if j == k or j + 2 == k:
                for idx, y in zip(ids, ys(j)):
                    col = HI if idx in hi else LONG
                    s.rect(X(k) - 24, y - 11, 48, 22, col, INK, 2, 4)
    for _, ids, j in pairs:
        for idd, y in zip(ids, ys(j)):
            s.text((X(j) + X(j + 2)) / 2 + 30, y - 16 if y < 350 else y + 32, str(idd), 18, RUST if idd in hi else INK, "middle", 800)
    s.text(600, 590, "orange = sticks added in this step · blue = cross pieces · tan = long members", 18, MUTED, "middle", 600)
    s.text(600, 625, note or "Rule: at every cross piece, stick ENDS lie on top; the pair passing through its MIDDLE goes underneath.", 19, STEEL, "middle", 600)
    s.arrow(160, 160, 80, 160, MUTED, 2); s.text(170, 166, "bridge grows this way", 16, MUTED, "start", 600)
    return s.svg()

def side(title, sub=None, labels=True, stops=False, load=False, n_show=None, note=None):
    s = S(1200, 700, title); heading(s, title, sub)
    davinci_draw(s, 4, n_show is not None, n_show)
    if labels:
        s.label(470, 330, 380, 170, "long members (in pairs)", INK); s.label(600, 248, 760, 150, "cross pieces (end-on, amber)", RUST)
        s.label(600, 560, 720, 630, "the whole bridge works as an arch", STEEL)
    if stops or labels:
        s.arrow(250, 580, 140, 580, RUST, 5); s.arrow(950, 580, 1060, 580, RUST, 5); s.text(140, 610, "thrust", 20, RUST, "start", 700); s.text(1060, 610, "thrust", 20, RUST, "end", 700)
    if stops:
        s.rect(60, 470, 90, 100, "#8E6F52", INK, 3); s.rect(1050, 470, 90, 100, "#8E6F52", INK, 3); s.text(105, 460, "book", 18, INK, "middle", 700); s.text(1095, 460, "book", 18, INK, "middle", 700)
    if load:
        s.add("<path d='M565,180 L635,180 L625,240 L575,240 Z' fill='#5A8FC4' stroke='#1F2A36' stroke-width='2'/>"); s.text(650, 210, "cup of weights on the crown", 20, RIVER, "start", 700)
    if note: s.text(600, 668, note, 19, STEEL, "middle", 600)
    return s.svg()

def joint(title, sub=None, ok=True, single=True):
    s = S(1200, 700, title); heading(s, title, sub)
    def draw(cx, cy, good, sc=1.0):
        s.rect(cx - 280 * sc, cy + 30 * sc, 560 * sc, 26 * sc, LONG, INK, 2, 6)                      # passing stick, underneath
        s.rect(cx - 22 * sc, cy - 4 * sc, 44 * sc, 34 * sc, CROSS, INK, 2, 6)                          # cross piece end-on
        if good:
            s.add(f"<g transform='rotate(-8 {cx} {cy})'>"); s.rect(cx - 300 * sc, cy - 30 * sc, 300 * sc, 26 * sc, LONG, INK, 2, 6); s.add("</g>")
            s.add(f"<g transform='rotate(8 {cx} {cy})'>"); s.rect(cx, cy - 30 * sc, 300 * sc, 26 * sc, LONG, INK, 2, 6); s.add("</g>")
        else:
            s.add(f"<g transform='rotate(-8 {cx} {cy})'>"); s.rect(cx - 300 * sc, cy - 30 * sc, 300 * sc, 26 * sc, LONG, INK, 2, 6); s.add("</g>")
            s.rect(cx, cy + 60 * sc, 300 * sc, 26 * sc, LONG, RUST, 3, 6)
    if single:
        draw(600, 360, True)
        s.label(420, 330, 120, 200, "end of a long member: ON TOP", INK, anchor="start"); s.label(600, 360, 760, 220, "cross piece (seen end-on)", STEEL)
        s.label(800, 410, 900, 520, "middle of another pair: UNDERNEATH", INK)
        s.arrow(600, 150, 600, 300, RUST, 4); s.text(615, 170, "load squeezes the joint tighter", 20, RUST, "start", 700)
    else:
        for j, good in enumerate((True, False)):
            x = 60 + j * 560; s.rect(x, 130, 520, 420, "#FFFFFF", "#5E8C61" if good else RUST, 3, 10); draw(x + 260, 340, good, 0.75)
            s.text(x + 260, 520, ("✓ ends over, middle under" if good else "✗ an end tucked underneath: the weave can't lock"), 19, "#3F7A45" if good else RUST, "middle", 800)
    return s.svg()

def press(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.path("M200,470 Q600,420 1000,470", INK, 14, dash="50 12")
    s.path("M470,390 Q520,300 640,310 L760,330 Q800,350 760,380 L520,400 Z", INK, 3, "#F0CDA8"); s.text(620, 290, "flat hand presses the bridge down", 20, INK, "middle", 700)
    s.arrow(600, 250, 600, 300, RUST, 4)
    s.line(250, 560, 470, 480, EMBER, 12); s.text(240, 600, "new stick slides in at an angle, then straightens", 19, RUST, "start", 700)
    s.text(600, 660, "Pressing loosens the joints just enough to weave, and stops placed sticks springing out.", 19, STEEL, "middle", 600)
    return s.svg()

def sort_sticks(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    for j, ok in enumerate((True, False)):
        x = 60 + j * 560; s.rect(x, 130, 520, 400, "#FFFFFF", "#5E8C61" if ok else RUST, 3, 10)
        if ok: s.rect(x + 60, 300, 400, 34, LONG, INK, 2, 16)
        else: s.path(f"M{x+60},{330} Q{x+260},{250} {x+460},{320} L{x+460},{352} Q{x+260},{282} {x+60},{362} Z", INK, 2, LONG)
        s.line(x + 40, 420, x + 480, 420, MUTED, 2, dash="8 6")
        s.text(x + 260, 480, "✓ straight: sits flat on a cross piece" if ok else "✗ warped: rocks and loosens the weave", 19, "#3F7A45" if ok else RUST, "middle", 800)
    s.text(600, 600, "Sight along every stick before you start; set warped or cracked ones aside.", 19, STEEL, "middle", 600)
    return s.svg()

def variations(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    labs = ("round dowels", "notched joints", "closer cross pieces", "garden canes / 2x2s")
    for i, lab in enumerate(labs):
        x = 40 + i * 285; s.rect(x, 140, 260, 380, "#FFFFFF", LINE, 2, 10); cx = x + 130
        if i == 0:
            for k in range(3): s.circle(cx - 60 + k * 60, 300, 22, LONG, INK, 2)
            s.rect(cx - 100, 330, 200, 14, CROSS, INK, 2)
        if i == 1:
            s.path(f"M{cx-110},280 L{cx-20},280 L{cx-14},296 L{cx+14},296 L{cx+20},280 L{cx+110},280 L{cx+110},310 L{cx-110},310 Z", INK, 2, LONG)
            s.circle(cx, 286, 13, CROSS, INK, 2); s.text(cx, 360, "shallow notch, 1/3 deep", 16, MUTED, "middle", 600)
        if i == 2: s.path(f"M{cx-110},440 Q{cx},230 {cx+110},440", INK, 10, dash="22 8")
        if i == 3:
            s.path(f"M{cx-115},440 Q{cx},330 {cx+115},440", INK, 14, dash="40 10"); s.rect(cx - 125, 440, 250, 20, "#CFE0D0", "none", 0)
        s.text(cx, 500, lab, 20, INK, "middle", 800)
    s.text(600, 600, "Change one thing at a time; keep the same stops and the same loading cup.", 19, STEEL, "middle", 600)
    return s.svg()

def first_four(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.line(80, 520, 1120, 520, MUTED, 3)
    s.circle(900, 498, 22, CROSS, INK, 2); s.text(900, 560, "stick 1 (under the ends)", 19, STEEL, "middle", 700)
    s.line(260, 512, 930, 470, LONG, 22); s.line(260, 512, 930, 470, INK, 1)
    s.circle(600, 466, 22, HI, INK, 2); s.text(600, 420, "stick 4 (on top of the middles)", 19, RUST, "middle", 700)
    s.text(420, 580, "sticks 2 and 3 (one behind the other)", 19, INK, "middle", 700)
    s.text(600, 650, "The ends of 2 and 3 rest on stick 1; stick 4 lies across their middles.", 19, STEEL, "middle", 600)
    return s.svg()
