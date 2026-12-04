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

def module_forces(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # one repeating module, arrows for mutual support and friction
    s.rect(200, 340, 800, 28, LONG, INK, 3, 6)
    s.rect(580, 260, 40, 200, CROSS, INK, 3, 6)
    s.add("<g transform='rotate(-10 500 330)'>"); s.rect(300, 300, 300, 26, LONG, INK, 3, 6); s.add("</g>")
    s.add("<g transform='rotate(10 700 330)'>"); s.rect(600, 300, 300, 26, LONG, INK, 3, 6); s.add("</g>")
    s.arrow(600, 180, 600, 250, RUST, 4); s.text(614, 200, "load", 18, RUST, "start", 700)
    s.arrow(430, 310, 500, 330, COMP, 3); s.arrow(770, 310, 700, 330, COMP, 3)
    s.text(360, 250, "this stick is supported", 16, COMP, "middle", 700)
    s.text(840, 250, "and supports the next", 16, COMP, "middle", 700)
    s.arrow(560, 400, 560, 430, STEEL, 3); s.arrow(640, 400, 640, 430, STEEL, 3)
    s.text(600, 470, "friction at the crossing", 18, STEEL, "middle", 700)
    s.text(600, 640, "Each stick both supports and is supported. The crossing works only while the contact holds.", 18, STEEL, "middle", 600)
    return s.svg()

def vs_golden(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(40, 150, 540, 430, "#FFFFFF", LINE, 2, 8)
    davinci_draw(s, 3, False, 12)
    # shift? davinci_draw draws at fixed coords - may overlap. Draw a simple weave instead on the left.
    s.text(310, 180, "woven stick model", 20, INK, "middle", 800)
    s.rect(620, 150, 540, 430, "#FFFFFF", LINE, 2, 8)
    s.path("M680,500 Q890,220 1100,500", COMP, 10)
    s.path("M700,500 L700,560 L1080,560 L1080,500", INK, 4)
    s.path("M680,500 L640,560", INK, 4); s.path("M1100,500 L1140,560", INK, 4)
    s.text(890, 180, "Golden Horn single-span sketch", 18, INK, "middle", 800)
    s.text(890, 540, "one flattened arch, flared abutments", 15, MUTED, "middle", 700)
    s.text(600, 640, "Two different Leonardo designs. The tabletop weave is not a scale model of the Golden Horn sketch.", 18, STEEL, "middle", 600)
    return s.svg()

def three_compare(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    labs = ("woven stick model", "Golden Horn sketch", "2001 Ås pedestrian bridge")
    for i, lab in enumerate(labs):
        x = 40 + i * 380
        s.rect(x, 150, 360, 420, "#FFFFFF", LINE, 2, 8)
        s.text(x + 180, 190, lab, 17, INK, "middle", 800)
        if i == 0:
            for k in range(5):
                s.rect(x + 40 + k * 28, 320 + (k % 2) * 20, 140, 16, LONG, INK, 1)
            for k in range(4):
                s.rect(x + 70 + k * 50, 280, 14, 160, CROSS, INK, 1)
        elif i == 1:
            s.path(f"M{x+40},480 Q{x+180},260 {x+320},480", COMP, 8)
            s.line(x + 30, 500, x + 80, 480, INK, 5); s.line(x + 330, 480, x + 340, 500, INK, 5)
        else:
            s.path(f"M{x+30},500 Q{x+100},300 {x+180},500", COMP, 7)
            s.path(f"M{x+100},500 Q{x+180},260 {x+260},500", COMP, 8)
            s.path(f"M{x+180},500 Q{x+260},300 {x+330},500", COMP, 7)
            s.line(x + 40, 430, x + 320, 430, INK, 5)
    s.text(600, 640, "A notebook study, an unbuilt proposal, and a modern timber tribute: related ideas, not the same bridge.", 17, STEEL, "middle", 600)
    return s.svg()

def manuscript_plan(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.text(300, 160, "elevation", 18, MUTED, "middle", 800)
    s.path("M80,480 Q300,240 520,480", COMP, 10)
    s.path("M80,480 L40,560 L160,520 Z", INK, 2, WOOD if False else "#C9B08A")
    s.path("M520,480 L480,520 L560,560 Z", INK, 2, "#C9B08A")
    s.text(300, 580, "flattened single arch, flared abutments", 15, INK, "middle", 700)
    s.text(900, 160, "plan", 18, MUTED, "middle", 800)
    s.path("M740,240 L1060,240 L1000,420 L800,420 Z", INK, 2, "#E8D9B8")
    s.path("M800,240 L1000,240 L980,420 L820,420", COMP, 4)
    s.text(900, 500, "a ship-like plan, widening at the banks", 15, INK, "middle", 700)
    s.text(600, 640, "A careful diagram of the Manuscript L idea, not a measured survey of the page.", 18, STEEL, "middle", 600)
    return s.svg()

def stakes_layout(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(0, 400, 1200, 300, "#CFE0D0", "none", 0)
    s.rect(0, 500, 1200, 200, "#B8A58A", "none", 0)
    for x in (200, 1000):
        s.rect(x - 40, 480, 80, 30, "#8E6F52", INK, 2)
        s.text(x, 470, "low stop", 14, INK, "middle", 700)
    dim = __import__('svg', fromlist=['S'])  # noqa
    from svg import S as _S
    s.line(200, 420, 1000, 420, RUST, 2)
    s.line(200, 410, 200, 430, RUST, 2); s.line(1000, 410, 1000, 430, RUST, 2)
    s.text(600, 410, "clear opening, low over dry, level ground", 16, RUST, "middle", 700)
    # pile of stakes
    for i in range(8):
        s.rect(80 + i * 14, 220, 12, 160, LONG, INK, 1)
    s.text(140, 200, "equal-length stakes", 16, INK, "start", 700)
    s.text(600, 640, "No water, no traffic, no drop in the span. This is a demonstration, not a path.", 18, STEEL, "middle", 600)
    return s.svg()

def two_people(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # simple figures and a partial weave
    def person(x, y, label):
        s.circle(x, y, 16, "#F3E0C8", INK, 2)
        s.line(x, y + 16, x, y + 70, INK, 4)
        s.line(x, y + 30, x + 30, y + 50, INK, 3)
        s.line(x, y + 30, x - 20, y + 50, INK, 3)
        s.line(x, y + 70, x - 16, y + 120, INK, 3)
        s.line(x, y + 70, x + 16, y + 120, INK, 3)
        s.text(x, y + 140, label, 15, INK, "middle", 700)
    person(260, 280, "holds the completed bays")
    person(900, 280, "slides in the next pair")
    for k in range(6):
        s.rect(400 + k * 40, 360 + (k % 2) * 16, 180, 14, LONG, INK, 1)
    for k in range(5):
        s.rect(460 + k * 60, 330, 12, 120, CROSS, INK, 1)
    s.text(600, 200, "A stake weave is not a one-person job once the span grows.", 18, INK, "middle", 700)
    s.text(600, 640, "Agree who holds and who weaves. Keep points where they cannot injure a hand or a foot.", 18, STEEL, "middle", 600)
    return s.svg()

def stake_elev(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(0, 500, 1200, 200, "#CFE0D0", "none", 0)
    davinci_draw(s, 4, False, None)
    # two people standing beside, not on, the span — simple marks
    for x in (120, 1080):
        s.circle(x, 430, 14, "#F3E0C8", INK, 2)
        s.line(x, 444, x, 520, INK, 3)
    s.text(600, 160, "completed garden-stake demonstration, low over dry ground", 18, INK, "middle", 700)
    s.text(600, 640, "People stand beside the span, not on it. Do not use this as a path over a ditch or a drop.", 18, STEEL, "middle", 600)
    return s.svg()

def table_vs_stake(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(40, 150, 540, 430, "#FFFFFF", LINE, 2, 8)
    s.text(310, 190, "tabletop pencils or dowels", 18, INK, "middle", 800)
    for k in range(5):
        s.rect(80 + k * 36, 320 + (k % 2) * 16, 160, 14, LONG, INK, 1)
    for k in range(4):
        s.rect(120 + k * 70, 280, 12, 140, CROSS, INK, 1)
    s.rect(620, 150, 540, 430, "#FFFFFF", LINE, 2, 8)
    s.text(890, 190, "larger garden-stake weave", 18, INK, "middle", 800)
    for k in range(5):
        s.rect(660 + k * 36, 320 + (k % 2) * 16, 200, 18, LONG, INK, 1)
    for k in range(4):
        s.rect(710 + k * 80, 270, 16, 180, CROSS, INK, 1)
    s.text(600, 640, "The repeating module is the same. Only the scale, and the need for helpers, has changed.", 18, STEEL, "middle", 600)
    return s.svg()

def measure(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    davinci_draw(s, 4, False, None)
    s.rect(60, 470, 90, 100, "#8E6F52", INK, 3); s.rect(1050, 470, 90, 100, "#8E6F52", INK, 3)
    s.line(105, 200, 105, 470, RUST, 2)
    s.text(40, 320, "unloaded midspan height", 16, RUST, "start", 700)
    s.line(150, 580, 1050, 580, RUST, 2)
    s.line(150, 570, 150, 590, RUST, 2); s.line(1050, 570, 1050, 590, RUST, 2)
    s.text(600, 610, "distance between the supports or end marks", 16, RUST, "middle", 700)
    s.text(600, 670, "Write both numbers down before you add any weight.", 18, STEEL, "middle", 600)
    return s.svg()
