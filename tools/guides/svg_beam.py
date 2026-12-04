"""Illustrations for the paper and cardboard beam bridge guide: oblique I-beams and boxes, plans, end views."""
import math
from svg import S, heading, INK, STEEL, RIVER, RUST, EMBER, AMBER, LINE, MUTED, TENS, COMP

CARD, CARD2, CARD3, PAPER2 = "#D6B98A", "#C4A574", "#B08F5E", "#F4EFE4"
EX, EY = math.cos(math.radians(24)), -math.sin(math.radians(24))

def ibeam_poly(d=1.0, fw=0.42, t=0.09, wt=0.08):
    h = d; return [(-fw/2, 0), (fw/2, 0), (fw/2, t), (wt/2, t), (wt/2, h - t), (fw/2, h - t), (fw/2, h), (-fw/2, h), (-fw/2, h - t), (-wt/2, h - t), (-wt/2, t), (-fw/2, t)]

def box_poly(d=1.0, w=0.8): return [(-w/2, 0), (w/2, 0), (w/2, d), (-w/2, d)]

def prism(s, poly, x0, y0, sc, L, fill=CARD, hole=None, label=None):
    """poly in units (u right, v up); drawn with near face at (x0,y0)=bottom centre, extruded L px along the oblique axis."""
    P = [(x0 + u * sc, y0 - v * sc) for u, v in poly]
    ex, ey = EX * L, EY * L
    n = len(P); area = sum(P[i][0] * P[(i+1) % n][1] - P[(i+1) % n][0] * P[i][1] for i in range(n))
    faces = []
    for i in range(n):
        (a, b), (c, d) = P[i], P[(i+1) % n]
        nx, ny = (d - b, -(c - a)) if area > 0 else (-(d - b), c - a)
        if nx * EX + ny * EY > 1e-6:
            faces.append(((b + d) / 2, f"M{a:.1f},{b:.1f} L{c:.1f},{d:.1f} L{c+ex:.1f},{d+ey:.1f} L{a+ex:.1f},{b+ey:.1f} Z", ny < 0))
    for _, dd, top in sorted(faces, key=lambda f: -f[0]):
        s.path(dd, INK, 2.5, CARD if top else CARD2)
    s.path("M" + " L".join(f"{a:.1f},{b:.1f}" for a, b in P) + " Z", INK, 3, CARD3)
    if hole:
        H = [(x0 + u * sc, y0 - v * sc) for u, v in hole]
        s.path("M" + " L".join(f"{a:.1f},{b:.1f}" for a, b in H) + " Z", INK, 2, "#6E5634")
    if label: s.text(x0, y0 + 40, label, 20, INK, "middle", 700)

def cover(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(60, 560, 1080, 20, "#C9B79C", INK, 2)
    for i, x in enumerate((150, 330)): prism(s, ibeam_poly(), x, 555, 150, 470)
    prism(s, box_poly(1.0, 0.8), 930, 555, 140, 260, hole=[(-0.33, 0.07), (0.33, 0.07), (0.33, 0.93), (-0.33, 0.93)])
    s.text(330, 640, "I-girders: flanges top and bottom, a thin web between", 19, INK, "middle", 700)
    s.text(930, 640, "box girder: a closed tube", 19, INK, "middle", 700)
    return s.svg()

def iso_set(title, sub=None, kind="ibeam", n=3, note=None, diaphragm=False):
    s = S(1200, 700, title); heading(s, title, sub)
    if kind == "ibeam":
        for i in range(n): prism(s, ibeam_poly(), 200 + i * 230, 560, 150, 480, label=f"girder {i+1}")
    else:
        prism(s, box_poly(1.0, 0.8), 330, 560, 190, 520, hole=[(-0.33, 0.07), (0.33, 0.07), (0.33, 0.93), (-0.33, 0.93)])
        if diaphragm:
            s.rect(330 - 0.33 * 190 + 30, 560 - 0.93 * 190 + 30, 0.66 * 190 - 60, 0.86 * 190 - 60, CARD, INK, 2)
            s.label(330, 470, 520, 640, "internal diaphragm (seen through the open end)", RUST)
    if note: s.text(600, 668, note, 19, STEEL, "middle", 600)
    return s.svg()

def iend(s, cx, by, d=150, fw=60, t=10, wt=10, ok=True, fill=CARD):
    if ok:
        s.rect(cx - fw/2, by - t, fw, t, fill, INK, 2); s.rect(cx - wt/2, by - d + t, wt, d - 2*t, fill, INK, 2); s.rect(cx - fw/2, by - d, fw, t, fill, INK, 2)
    else:
        s.add(f"<g transform='rotate(-7 {cx} {by})'>"); s.rect(cx - fw/2 + 14, by - t, fw, t, fill, RUST, 2); s.rect(cx - wt/2, by - d + t, wt, d - 2*t, fill, RUST, 2); s.rect(cx - fw/2 - 10, by - d, fw, t, fill, RUST, 2); s.add("</g>")

def dim(s, x0, x1, y, txt, c=RUST):
    s.line(x0, y, x1, y, c, 2); s.line(x0, y - 10, x0, y + 10, c, 2); s.line(x1, y - 10, x1, y + 10, c, 2)
    s.rect((x0 + x1) / 2 - len(txt) * 5.8, y - 15, len(txt) * 11.6, 26, "#FBFAF7", "none", 0); s.text((x0 + x1) / 2, y + 6, txt, 18, c, "middle", 700)

def vdim(s, x, y0, y1, txt, c=RUST):
    s.line(x, y0, x, y1, c, 2); s.line(x - 8, y0, x + 8, y0, c, 2); s.line(x - 8, y1, x + 8, y1, c, 2); s.text(x + 12, (y0 + y1) / 2 + 6, txt, 18, c, "start", 700)

def flutes(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(100, 140, 640, 420, CARD, INK, 3)
    for x in range(120, 740, 18): s.line(x, 145, x, 555, CARD2, 2)
    s.arrow(420, 520, 420, 190, RUST, 6, 20); s.text(440, 360, "flutes run this way", 22, RUST, "start", 800)
    s.text(420, 600, "pencil an arrow on every sheet: long girder parts with flutes along their length are usually stiffer", 17, STEEL, "middle", 600)
    s.rect(820, 300, 300, 30, CARD2, INK, 2)
    s.path(" ".join(f"{'M' if i == 0 else 'L'}{820+i*15},{304 if i % 2 == 0 else 326}" for i in range(21)), INK, 2)
    vdim(s, 1135, 300, 330, "~1/8-3/16 in"); s.text(970, 380, "measure the board thickness", 19, INK, "middle", 700)
    s.text(970, 410, "dry, flat, flutes not crushed", 17, MUTED, "middle", 600)
    return s.svg()

def plan(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(40, 100, 1120, 560, "#FFFFFF", LINE, 2, 6); s.text(70, 140, "SIDE VIEW (full size on your paper)", 17, MUTED, "start", 800)
    s.rect(100, 230, 1000, 70, CARD, INK, 3); s.rect(80, 300, 80, 30, "#C9B79C", INK, 2); s.rect(1040, 300, 80, 30, "#C9B79C", INK, 2)
    dim(s, 100, 1100, 190, "girder 22 in"); dim(s, 145, 1055, 360, "clear span 18 in"); vdim(s, 1120, 230, 300, "2.5-3.5 in deep")
    s.text(70, 420, "END VIEWS", 17, MUTED, "start", 800)
    iend(s, 300, 620, 150, 66, 12, 12); s.text(300, 645, "I-beam: flange 1-1 1/4 in", 17, INK, "middle", 700)
    for cx in (560, 660): iend(s, cx, 620, 150, 66, 12, 12)
    dim(s, 560, 660, 450, "2-3 in"); s.text(610, 645, "two I-girders, spaced", 17, INK, "middle", 700)
    s.rect(850, 470, 140, 150, CARD, INK, 3); s.rect(862, 482, 116, 126, "#FFFFFF", INK, 2); s.text(920, 645, "box: 2-3 in wide", 17, INK, "middle", 700)
    return s.svg()

def folddemo(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    for x0 in (80, 640):
        s.rect(x0, 380, 90, 160, "#B49F80", INK, 2); s.rect(x0 + 390, 380, 90, 160, "#B49F80", INK, 2)
    s.path("M120,378 Q305,470 520,378", INK, 6); s.arrow(305, 320, 305, 410, RUST, 4); s.text(305, 590, "flat strip: sags under a finger", 20, INK, "middle", 700)
    s.rect(680, 360, 400, 18, PAPER2, INK, 3); s.line(680, 360, 680, 330, INK, 3); s.line(1080, 360, 1080, 330, INK, 3)
    s.arrow(880, 280, 880, 350, RUST, 4); s.text(880, 590, "same strip folded into a C: barely moves", 20, INK, "middle", 700)
    s.path("M840,180 L840,215 L920,215 L920,180", INK, 5); s.text(880, 160, "end view of the C-channel", 17, MUTED, "middle", 700)
    s.text(600, 650, "Same paper, same weight: depth, not material, made the difference.", 20, STEEL, "middle", 600)
    return s.svg()

def corrugate(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.text(320, 170, "handmade: pleat paper, glue a liner to the peaks", 20, INK, "middle", 700)
    s.path(" ".join(f"{'M' if i == 0 else 'L'}{80+i*30},{320 if i % 2 == 0 else 260}" for i in range(17)), INK, 4)
    s.rect(70, 240, 500, 14, PAPER2, INK, 2, op=.95); s.arrow(320, 200, 320, 236, RUST, 3); s.rect(70, 322, 500, 10, PAPER2, INK, 2)
    s.text(900, 170, "manufactured corrugated board", 20, INK, "middle", 700)
    s.rect(650, 250, 500, 14, CARD2, INK, 2); s.rect(650, 320, 500, 14, CARD2, INK, 2)
    s.path(" ".join(f"{'M' if i == 0 else 'L'}{650+i*20},{264 if i % 2 == 0 else 320}" for i in range(26)), INK, 3)
    s.label(800, 257, 760, 420, "liner", INK); s.label(905, 300, 960, 440, "fluting", RUST)
    s.text(600, 560, "Two thin sheets held apart by a wavy core: a little truss in every sheet.", 21, STEEL, "middle", 600)
    return s.svg()

def glue_i(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(200, 540, 300, 26, CARD, INK, 2); s.rect(338, 330, 24, 210, CARD, INK, 2)
    s.path("M380,540 L380,450 L470,540 Z", INK, 3, "#E9E2D3"); s.text(430, 600, "check 90°", 18, INK, "middle", 700)
    for y in (540, 330): s.circle(350, y, 9, AMBER)
    s.rect(200, 250, 300, 26, CARD, INK, 2, op=.9); s.arrow(350, 240, 350, 300, RUST, 4, 14); s.text(520, 268, "top flange goes on last", 19, RUST, "start", 700)
    s.text(780, 300, "1. bead of glue along the web edge", 20, INK, "start", 600)
    s.text(780, 340, "2. stand the web on the bottom flange", 20, INK, "start", 600)
    s.text(780, 380, "3. square it, tape or weight it", 20, INK, "start", 600)
    s.text(780, 420, "4. add the top flange, check again", 20, INK, "start", 600)
    s.text(780, 460, "5. let it set before handling", 20, INK, "start", 600)
    return s.svg()

def joints(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    for j, ok in enumerate((True, False)):
        x = 60 + j * 560; s.rect(x, 130, 520, 440, "#FFFFFF", "#5E8C61" if ok else RUST, 3, 10)
        iend(s, x + 260, 470, 260, 120, 18, 18, ok)
        s.text(x + 260, 530, ("✓ square, flanges centred, glue line full" if ok else "✗ web leans, flange off-centre: remake it"), 19, "#3F7A45" if ok else RUST, "middle", 800)
    s.text(600, 630, "A leaning web turns load into twisting; the girder rolls over long before it bends.", 19, STEEL, "middle", 600)
    return s.svg()

def diaphragms(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub); s.text(70, 135, "TOP VIEW", 17, MUTED, "start", 800)
    for y in (180, 300): s.rect(100, y, 1000, 26, CARD, INK, 2)
    for x in (120, 590, 1050): s.rect(x, 206, 30, 94, CARD2, RUST, 3)
    s.text(605, 360, "diaphragms at each end and at midspan", 19, RUST, "middle", 700)
    dim(s, 1130, 1130, 0, "") if False else None
    s.text(70, 420, "END VIEW", 17, MUTED, "start", 800)
    for cx in (480, 720): iend(s, cx, 640, 170, 70, 12, 12)
    s.rect(492, 486, 216, 140, CARD2, RUST, 3); dim(s, 480, 720, 455, "2-3 in, same at both ends and the middle")
    s.text(950, 560, "diaphragm sits between the flanges,", 18, INK, "middle", 600); s.text(950, 585, "a little shorter than the girder depth", 18, INK, "middle", 600)
    return s.svg()

def deck(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    for cx in (480, 720): iend(s, cx, 560, 220, 80, 14, 14)
    s.rect(380, 326, 440, 14, PAPER2, INK, 3); s.text(860, 338, "light cardstock deck", 19, INK, "start", 700)
    s.rect(560, 312, 80, 14, CARD, RUST, 3); s.text(860, 300, "doubled pad at midspan", 19, RUST, "start", 700)
    s.line(600, 340, 600, 620, INK, 3); s.circle(600, 630, 12, "none", INK, 3); s.text(620, 640, "string loop / hook under both girders", 18, INK, "start", 600)
    s.text(600, 670, "The load must go into both girders equally: centre the loop exactly.", 19, STEEL, "middle", 600)
    return s.svg()

def net(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    parts = [("bottom", 80), ("web", 120), ("top", 80), ("web", 120), ("flap", 30)]
    y = 160
    for lab, h in parts:
        s.rect(120, y, 960, h, CARD if lab != "flap" else "#E9DCC2", INK, 2); s.text(600, y + h / 2 + 7, lab + (" (glue here)" if lab == "flap" else ""), 20, INK, "middle", 700)
        if lab != "flap": s.line(120, y + h, 1080, y + h, RUST, 2, dash="12 8")
        y += h
    s.text(600, 620, "dashed = light score for folding, not a cut through · flutes along the length", 20, STEEL, "middle", 600)
    return s.svg()

def variations(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    labs = ("deeper I", "T-beam", "two boxes", "honeycomb core")
    for i, lab in enumerate(labs):
        x = 40 + i * 285; s.rect(x, 140, 260, 380, "#FFFFFF", LINE, 2, 10); cx = x + 130
        if i == 0: iend(s, cx, 460, 260, 80, 14, 14)
        if i == 1: s.rect(cx - 50, 260, 100, 14, CARD, INK, 2); s.rect(cx - 7, 274, 14, 186, CARD, INK, 2)
        if i == 2:
            for dx in (-55, 55): s.rect(cx + dx - 40, 300, 80, 160, CARD, INK, 3); s.rect(cx + dx - 30, 310, 60, 140, "#FFFFFF", INK, 2)
        if i == 3:
            s.rect(cx - 100, 300, 200, 12, CARD, INK, 2); s.rect(cx - 100, 448, 200, 12, CARD, INK, 2)
            s.path(" ".join(f"{'M' if k == 0 else 'L'}{cx-100+k*20},{312 if k % 2 == 0 else 448}" for k in range(11)), INK, 3)
        s.text(cx, 500, lab, 21, INK, "middle", 800)
    s.text(600, 600, "Change one idea at a time, and test each on the same 18-inch span.", 20, STEEL, "middle", 600)
    return s.svg()
