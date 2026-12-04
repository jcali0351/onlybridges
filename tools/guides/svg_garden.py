"""Illustrations for the backyard garden footbridge guide (side views, plan views, footing details)."""
from svg import S, heading, INK, STEEL, RIVER, RUST, EMBER, AMBER, LINE, MUTED, TENS, COMP

WOOD, WOOD2, DECK, GRAV, SOIL, GRASS, WATER = "#D9C6A3", "#C9B08A", "#C9A97A", "#A9A39A", "#B8A58A", "#CFE0D0", "#BCD6E4"

def ground(s, x0=150, x1=1050, y=520, water=False):
    s.path(f"M0,{y} L{x0+60},{y} Q{x0+120},{y+10} {x0+150},{y+90} L{x1-150},{y+90} Q{x1-120},{y+10} {x1-60},{y} L1200,{y} L1200,700 L0,700 Z", "none", 0, GRASS)
    if water: s.path(f"M{x0+170},{y+70} Q600,{y+110} {x1-170},{y+70} L{x1-160},{y+90} L{x0+160},{y+90} Z", RIVER, 2, WATER)

def dim(s, x0, x1, y, txt, c=RUST):
    s.line(x0, y, x1, y, c, 2); s.line(x0, y - 12, x0, y + 12, c, 2); s.line(x1, y - 12, x1, y + 12, c, 2)
    s.rect((x0 + x1) / 2 - len(txt) * 6.2, y - 17, len(txt) * 12.4, 30, "#FBFAF7", "none", 0)
    s.text((x0 + x1) / 2, y + 7, txt, 20, c, "middle", 700)

def side(title, sub=None, show=("footings", "sills", "stringers", "deck", "rail"), highlight=None, labels=False, note=None, load=False, people=False, water=False):
    s = S(1200, 700, title); heading(s, title, sub); ground(s, water=water)
    col = lambda g: EMBER if g == highlight else INK
    if "footings" in show:
        for x in (130, 910): s.rect(x, 520, 160, 34, GRAV, col("footings"), 3)
    if "sills" in show:
        for x in (140, 920): s.rect(x, 502, 140, 18, "#9C8A6A", col("sills"), 3)
    if "stringers" in show:
        s.rect(170, 420, 860, 82, WOOD, col("stringers"), 4)
        for x in (185, 600, 1015): s.line(x, 424, x, 498, MUTED, 2, dash="6 6")
    if "deck" in show:
        for i in range(21): s.rect(172 + i * 41, 398, 36, 22, DECK, col("deck"), 2)
    if "rail" in show:
        for x in (200, 600, 1000): s.rect(x - 10, 250, 20, 170, DECK, col("rail"), 3)
        s.rect(180, 244, 840, 16, DECK, col("rail"), 3)
    if labels:
        s.label(600, 260, 760, 170, "optional handrail", INK); s.label(420, 408, 330, 330, "2x6 deck boards", INK)
        s.label(780, 470, 900, 360, "two or more beams, on edge", INK); s.label(600, 470, 700, 560, "blocking (dashed)", MUTED, anchor="start")
        s.label(210, 511, 120, 630, "ground-contact sill", INK, anchor="start"); s.label(1000, 545, 1170, 640, "compacted gravel pad", INK, anchor="end")
        s.label(600, 600, 420, 665, "gap: 6 to 8 ft, low over dry ground", RIVER, anchor="end")
    if load: s.arrow(600, 120, 600, 380, RUST, 6, 20); s.text(620, 160, "people / test load", 22, RUST, "start", 700)
    if note: s.text(600, 690 - 22, note, 19, STEEL, "middle", 600)
    return s.svg()

def gap(title, sub=None, span_label="clear span 6 to 8 ft (dry ground or a shallow swale)"):
    s = S(1200, 700, title); heading(s, title, sub); ground(s, water=False)
    for x in (230, 970): s.line(x, 470, x, 540, RUST, 6)
    s.line(150, 470, 1050, 470, AMBER, 6); s.text(600, 455, "tape stretched level, bank to bank", 20, INK, "middle", 700)
    dim(s, 230, 970, 380, span_label)
    dim(s, 110, 230, 310, "12 in+"); dim(s, 970, 1090, 310, "12 in+")
    dim(s, 110, 1090, 220, "stringer length = clear span + 24 in or more")
    s.text(600, 650, "Measure from firm soil, not the soft lip of the bank.", 20, STEEL, "middle", 600)
    return s.svg()

def plan(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(40, 100, 1120, 560, "#FFFFFF", LINE, 2, 6)
    s.text(70, 140, "SIDE VIEW", 18, MUTED, "start", 800)
    s.rect(160, 200, 880, 50, WOOD, INK, 3); s.rect(170, 250, 120, 14, GRAV, INK, 2); s.rect(910, 250, 120, 14, GRAV, INK, 2)
    dim(s, 290, 910, 300, "clear span 6 to 8 ft"); dim(s, 160, 1040, 170, "beams = span plus bearing at each end")
    s.text(70, 380, "TOP VIEW", 18, MUTED, "start", 800)
    y0 = 420
    for i in range(14): s.rect(160 + i * 63, y0, 58, 180, DECK, MUTED, 1, op=.6)
    for yy in (y0 + 10, y0 + 82, y0 + 155): s.rect(160, yy, 880, 15, WOOD, INK, 2)
    s.line(1070, y0, 1070, y0 + 180, RUST, 2); s.text(1080, y0 + 95, "36 in", 20, RUST, "start", 700)
    s.text(600, 640, "two or more beams on edge · blocking between them · deck boards across, modest drainage gaps", 17, STEEL, "middle", 600)
    return s.svg()

def footing(title, sub=None, stage="dug", note=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(0, 300, 1200, 400, SOIL, "none", 0); s.rect(0, 280, 1200, 20, GRASS, "none", 0)
    s.path("M900,280 Q980,300 1000,420 L1200,420 L1200,700 L900,700 Z", "none", 0, "#C9DBE6")
    s.text(1080, 470, "bank edge / gap", 18, RIVER, "middle", 700)
    s.rect(250, 280, 560, 160, "#E9E2D3" if stage == "dug" else GRAV, INK, 3)
    if stage != "dug":
        for i in range(1, 4): s.line(250, 280 + i * 40, 810, 280 + i * 40, "#8C857A", 2, dash="8 6")
        for i in range(60): s.circle(270 + (i * 97) % 520, 300 + (i * 53) % 130, 5, "#8C857A")
    if stage == "tamp":
        s.rect(470, 120, 30, 150, WOOD2, INK, 3); s.rect(430, 250, 110, 30, STEEL, INK, 3); s.arrow(600, 160, 600, 250, RUST, 4); s.text(615, 200, "tamp each 2-in layer", 20, RUST, "start", 700)
        s.rect(640, 262, 160, 14, "#E8D9A8", INK, 2); s.circle(720, 269, 5, "#5E8C61")
    if stage == "sill":
        s.rect(300, 250, 460, 30, "#9C8A6A", INK, 3); s.text(530, 240, "2x10 ground-contact sill, laid flat, level", 20, INK, "middle", 700)
        s.rect(470, 120, 120, 130, WOOD, INK, 3); s.text(530, 110, "stringer end (12 in+ bearing)", 18, MUTED, "middle", 700)
    dim(s, 250, 810, 480, "pad ~18 in along the bridge × 48 in across")
    s.line(830, 280, 830, 440, RUST, 2); s.text(840, 365, "6-8 in deep", 20, RUST, "start", 700)
    dim(s, 810, 905, 230, "6 in+")
    s.text(600, 560, {"dug": "Dig out sod, roots and soft topsoil to firm, undisturbed soil.",
                      "tamp": "Angular crushed stone, compacted in layers, top level with the other bank.",
                      "sill": "The sill spreads the load, keeps the stringers off the stone, and is cheap to replace."}[stage], 21, INK, "middle", 700)
    if note: s.text(600, 640, note, 19, STEEL, "middle", 600)
    return s.svg()

def crown(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.path("M120,360 Q600,300 1080,360 L1080,440 Q600,380 120,440 Z", INK, 3, WOOD)
    s.line(120, 360, 1080, 360, MUTED, 2, dash="10 8"); s.arrow(600, 300, 600, 220, RUST, 5, 18)
    s.text(620, 240, "crown (exaggerated): mark it, install it UP", 22, RUST, "start", 800)
    s.circle(60, 400, 26, "#FFFFFF", INK, 3); s.circle(60, 400, 8, INK); s.line(86, 400, 1080, 400, AMBER, 2, dash="4 8")
    s.text(40, 470, "sight along the edge from one end", 20, INK, "start", 600)
    s.text(600, 600, "Weight flattens an upward crown; a downward crown starts the bridge with a sag.", 20, STEEL, "middle", 600)
    return s.svg()

def top_frame(title, sub=None, diag=True, deck=0, spacer=False, screws=False, note=None):
    s = S(1200, 700, title); heading(s, title, sub)
    x0, x1, ys = 140, 1060, (230, 375, 520)
    for y in ys: s.rect(x0, y - 11, x1 - x0, 22, WOOD, INK, 3)
    for x, dy in ((x0 + 2, 0), (x1 - 26, 0), (588, -8), (612, 8)):
        s.rect(x, ys[0] + 11, 24, ys[1] - ys[0] - 22, WOOD2, INK, 2); s.rect(x + (0 if dy >= 0 else -6), ys[1] + 11, 24, ys[2] - ys[1] - 22, WOOD2, INK, 2)
    if diag:
        s.line(x0, ys[0] - 11, x1, ys[2] + 11, RUST, 3, dash="12 8"); s.line(x0, ys[2] + 11, x1, ys[0] - 11, RUST, 3, dash="12 8")
        s.text(600, 640, "Measure both diagonals: equal within 1/4 in means the frame is square.", 21, RUST, "middle", 700)
        s.label(1060, 375, 1100, 300, "blocking", INK)
    for i in range(deck):
        x = x0 + i * 44; s.rect(x, 200, 38, 340, DECK, INK, 2, op=.95)
        if screws:
            for y in ys: s.circle(x + 10, y, 4, INK); s.circle(x + 28, y, 4, INK)
    if spacer and deck:
        xs = x0 + deck * 44 - 6; s.rect(xs - 2, 180, 8, 60, AMBER, INK, 2); s.label(xs + 2, 190, xs + 120, 150, "1/4-in spacer", RUST)
    if note: s.text(600, 640, note, 20, STEEL, "middle", 600)
    return s.svg()

def board_detail(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(130, 260, 940, 180, DECK, INK, 3)
    for x in (170, 560, 950): s.rect(x, 230, 80, 240, WOOD, INK, 2, op=.55); 
    for x in (170, 560, 950):
        for y in (285, 415): s.circle(x + 40, y, 9, INK)
    s.text(600, 215, "two screws into each stringer", 22, INK, "middle", 700)
    s.line(1100, 260, 1100, 285, RUST, 2); s.text(1110, 280, "3/4 in from edge", 18, RUST, "start", 700)
    dim(s, 130, 1070, 510, "36 in deck board (2x6)"); s.text(600, 580, "1 1/2-in overhang each side · pilot-drill near the ends if the wood splits", 20, STEEL, "middle", 600)
    return s.svg()

def endgrain(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    for j, (ok, lab) in enumerate(((True, "Bark side DOWN: if it cups, it sheds water"), (False, "Bark side up: cupping holds a puddle"))):
        x = 80 + j * 560
        s.rect(x, 150, 480, 380, "#FFFFFF", "#5E8C61" if ok else RUST, 3, 10)
        s.rect(x + 60, 300, 360, 70, DECK, INK, 3)
        for k2 in range(3):
            y1 = 312 + k2 * 18
            if ok: s.path(f"M{x+80},{y1} Q{x+240},{y1+30} {x+400},{y1}", "#8F6E46", 2, op=.7)
            else: s.path(f"M{x+80},{y1+24} Q{x+240},{y1-6} {x+400},{y1+24}", "#8F6E46", 2, op=.7)
        s.text(x + 240, 410, "growth rings on the end of the board", 15, MUTED, "middle", 600)
        if ok: s.path(f"M{x+70},{290} Q{x+240},{250} {x+410},{290}", RIVER, 3); s.arrow(x + 400, 290, x + 440, 320, RIVER, 3)
        else: s.path(f"M{x+90},{300} Q{x+240},{340} {x+390},{300}", RIVER, 6, WATER)
        s.text(x + 240, 470, ("✓ " if ok else "✗ ") + lab, 19, "#3F7A45" if ok else RUST, "middle", 800)
    s.text(600, 610, "Look at the growth rings on the end of each board before you screw it down.", 20, STEEL, "middle", 600)
    return s.svg()

def rail_detail(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(200, 380, 800, 120, WOOD, INK, 3); s.text(600, 530, "outer 2x10 stringer", 20, INK, "middle", 700)
    for i in range(16): s.rect(200 + i * 50, 356, 44, 24, DECK, INK, 2)
    s.rect(540, 120, 60, 380, DECK, INK, 3); s.rect(160, 110, 880, 22, DECK, INK, 3)
    for y in (410, 465): s.circle(570, y, 11, STEEL, INK, 2); s.line(570, y, 680, y + 40, MUTED, 1.5)
    s.text(690, 470, "two 3/8-in carriage bolts per post", 20, INK, "start", 700)
    s.line(1060, 132, 1060, 356, RUST, 2); s.text(1050, 250, "about 36 in", 20, RUST, "end", 700)
    s.text(600, 620, "A garden hand-hold, not a code-rated guard: keep the bridge low.", 20, STEEL, "middle", 600)
    return s.svg()

def bead(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    for j, (ok, lab, sub2) in enumerate(((False, "Water beads: wait", "wood still wet from treatment"), (True, "Water soaks in: ready to stain", "usually weeks to months"))):
        x = 80 + j * 560; s.rect(x, 150, 480, 300, DECK, INK, 3, 8)
        for i in range(7):
            cx, cy = x + 70 + (i * 61) % 340, 220 + (i * 37) % 170
            if ok: s.add(f"<ellipse cx='{cx}' cy='{cy}' rx='34' ry='12' fill='#8F6E46' opacity='.35'/>")
            else: s.circle(cx, cy, 14, "#D7EAF5", RIVER, 2)
        s.text(x + 240, 500, lab, 24, "#3F7A45" if ok else RUST, "middle", 800); s.text(x + 240, 535, sub2, 19, MUTED, "middle", 600)
    s.text(600, 630, "Sprinkle water on the deck; if it soaks in within a few minutes, apply an exterior penetrating stain.", 19, STEEL, "middle", 600)
    return s.svg()

def proof(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub); ground(s)
    for x in (130, 910): s.rect(x, 520, 160, 34, GRAV, INK, 3)
    s.path("M170,420 Q600,436 1030,420 L1030,502 Q600,518 170,502 Z", INK, 4, WOOD)
    for i in range(6): s.rect(470 + i * 45, 360 + (i % 2) * 6, 42, 56, "#BFAF8F", INK, 2, 8)
    s.line(170, 400, 1030, 400, AMBER, 2, dash="8 6"); s.text(300, 390, "string line end to end", 18, INK, "middle", 700)
    s.line(1080, 380, 1080, 440, RUST, 2); s.text(1060, 360, "sag < 1/4 in", 20, RUST, "end", 800)
    s.text(600, 330, "bags spread over the middle third: ~350-400 lb", 20, RUST, "middle", 700)
    s.text(600, 668, "Leave it an hour, check again, unload: the deck should spring back.", 19, STEEL, "middle", 600)
    return s.svg()

def mistakes(title, sub=None):
    s = S(1200, 760, title); heading(s, title, sub)
    rows = [(("Stringer on edge: deep = stiff", lambda x, y: s.rect(x + 90, y + 10, 30, 120, WOOD, INK, 3)),
             ("Laid flat: about 1/6 as strong, far bouncier", lambda x, y: s.rect(x + 40, y + 60, 120, 30, WOOD, INK, 3))),
            (("Footing set back on firm ground", lambda x, y: (s.rect(x, y + 80, 230, 70, SOIL, "none", 0), s.rect(x + 40, y + 60, 90, 20, GRAV, INK, 2))),
             ("Footing on the crumbling lip", lambda x, y: (s.path(f"M{x},{y+80} L{x+150},{y+80} L{x+230},{y+150} L{x},{y+150} Z", "none", 0, SOIL), s.rect(x + 130, y + 62, 90, 20, GRAV, RUST, 2), s.path(f"M{x+170},{y+90} L{x+190},{y+110} L{x+180},{y+130}", RUST, 3))))]
    for i, pair in enumerate(rows):
        y = 110 + i * 310
        for j, (lab, draw) in enumerate(pair):
            ok = j == 0; x = 30 + j * 585
            s.rect(x, y, 555, 280, "#FFFFFF", "#5E8C61" if ok else RUST, 3, 10); draw(x + 30, y + 40)
            s.text(x + 300, y + 90, ("✓ Do" if ok else "✗ Avoid"), 24, "#3F7A45" if ok else RUST, "start", 800)
            words, lines, cur = lab.split(), [], ""
            for w in words:
                if len(cur) + len(w) > 20: lines.append(cur.strip()); cur = ""
                cur += w + " "
            lines.append(cur.strip())
            for n, ln in enumerate(lines): s.text(x + 300, y + 130 + n * 28, ln, 20, INK, "start", 600)
    return s.svg()

def variations(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    for j, (n, w, lab) in enumerate(((2, 130, "Short path: 2 stringers"), (3, 170, "This guide: 3 stringers, 36 in"), (4, 220, "Wide deck: 4 stringers, 48 in"))):
        x = 60 + j * 380; s.rect(x, 130, 340, 330, "#FFFFFF", LINE, 2, 10)
        top = 180; cx = x + 170
        s.rect(cx - w / 2 - 12, top, w + 24, 14, DECK, INK, 2)
        for i in range(n): xx = cx - w / 2 + i * (w / (n - 1)) - 10; s.rect(xx, top + 14, 20, 90, WOOD, INK, 2)
        s.text(cx, top + 150, lab, 19, INK, "middle", 700); s.text(cx, top + 180, "end view", 16, MUTED, "middle", 600)
    s.path("M150,600 Q600,540 1050,600 L1050,640 L150,640 Z", INK, 3, WOOD)
    s.text(600, 525, "Arched look: shallow curve cut in the TOP edge only (never more than ~1 in at midspan)", 19, RUST, "middle", 700)
    return s.svg()

def moon_vs_beam(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # left: nearly straight beam with slight camber
    s.rect(80, 200, 500, 360, "#FFFFFF", LINE, 2, 8)
    s.path("M140,420 Q330,400 520,420", WOOD, 14)
    for i in range(12):
        s.rect(150 + i * 30, 400, 26, 14, DECK, INK, 1)
    s.rect(120, 420, 50, 24, GRAV, INK, 2); s.rect(500, 420, 50, 24, GRAV, INK, 2)
    s.text(330, 230, "nearly straight beam, slight camber", 18, INK, "middle", 700)
    # right: steep moon bridge
    s.rect(620, 200, 500, 360, "#FFFFFF", LINE, 2, 8)
    s.path("M690,480 Q870,200 1050,480", WOOD, 14)
    s.text(870, 230, "steep garden moon bridge", 18, INK, "middle", 700)
    s.text(870, 540, "a different, more demanding shape", 16, RUST, "middle", 700)
    s.text(600, 640, "This guide is for the low beam on the left, not the steep moon bridge.", 18, STEEL, "middle", 600)
    return s.svg()

def giverny_compare(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(60, 150, 520, 400, "#FFFFFF", LINE, 2, 8)
    s.path("M120,430 Q320,300 520,430", WOOD, 12)
    s.path("M140,500 Q320,520 500,500", RIVER, 2, "#BCD6E4")
    s.text(320, 180, "Giverny: historic garden crossing over a pond", 16, INK, "middle", 700)
    s.rect(620, 150, 520, 400, "#FFFFFF", LINE, 2, 8)
    s.path("M680,400 Q880,385 1080,400", WOOD, 12)
    for i in range(12):
        s.rect(700 + i * 32, 382, 28, 14, DECK, INK, 1)
    s.rect(660, 400, 50, 22, GRAV, INK, 2); s.rect(1070, 400, 50, 22, GRAV, INK, 2)
    s.path("M700,470 Q880,500 1060,470", GRASS, 0, GRASS)
    s.text(880, 180, "this project: a low backyard beam over dry ground", 16, INK, "middle", 700)
    s.text(600, 620, "Two different jobs. The Giverny bridge is a historic public example, not a plan for yours.", 18, STEEL, "middle", 600)
    return s.svg()

def safety_gear(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(80, 200, 1040, 400, "#EFE8D8", INK, 2, 8)
    # sawhorses and a beam
    s.rect(200, 360, 800, 28, WOOD, INK, 2)
    s.line(260, 388, 230, 520, INK, 6); s.line(300, 388, 330, 520, INK, 6)
    s.line(900, 388, 870, 520, INK, 6); s.line(940, 388, 970, 520, INK, 6)
    s.text(600, 350, "beam on stable sawhorses; saw not in use", 18, INK, "middle", 700)
    # gear icons as labeled boxes
    for i, lab in enumerate(("safety glasses", "hearing protection", "work gloves", "dust mask")):
        x = 160 + i * 240
        s.rect(x, 220, 180, 80, "#FFFFFF", INK, 2, 8)
        s.text(x + 90, 268, lab, 16, INK, "middle", 700)
    s.text(600, 640, "Put the gear on before you cut. Unplug or remove the battery before you change a blade.", 18, STEEL, "middle", 600)
    return s.svg()

def site_sketch(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(80, 160, 520, 420, "#FBFAF7", INK, 2)
    s.text(340, 200, "site notebook", 18, INK, "middle", 800)
    s.path("M140,360 Q340,400 540,360", MUTED, 2)
    s.line(180, 340, 180, 400, RUST, 3); s.line(500, 340, 500, 400, RUST, 3)
    dim(s, 180, 500, 320, "6-8 ft")
    s.text(340, 430, "span, width, approaches", 16, MUTED, "middle", 700)
    # tape and flags
    s.rect(660, 200, 460, 50, AMBER, INK, 2)
    s.text(890, 232, "tape on the future span", 16, INK, "middle", 700)
    for i, c in enumerate(("#C2552B", "#E8C45A", "#5A8FC4")):
        s.rect(700 + i * 120, 320, 16, 80, c, INK, 2)
        s.polygon = None
        s.path(f"M{716+i*120},320 L{716+i*120+50},340 L{716+i*120},360 Z", INK, 2, c)
    s.text(890, 440, "utility locate marks or flags, after the wait", 16, INK, "middle", 700)
    s.text(600, 640, "Photographed after the 811 (or local locate) waiting period, not while digging unmarked soil.", 18, STEEL, "middle", 600)
    return s.svg()

def site_elev(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    ground(s, water=False)
    s.line(230, 500, 970, 500, AMBER, 4, dash="10 8")
    dim(s, 230, 970, 380, "intended 6-to-8-foot span, kept low")
    s.text(600, 200, "short, shallow opening over dry ground or a mild swale", 20, INK, "middle", 700)
    s.text(600, 640, "No watercourse under the future deck. If the site floods or the ground is soft, stop and get help.", 18, STEEL, "middle", 600)
    return s.svg()

def tags_fasteners(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    # lumber end with a tag
    s.rect(80, 220, 520, 160, WOOD, INK, 3)
    s.rect(120, 250, 180, 100, "#F3E7C2", INK, 2)
    s.text(210, 290, "GROUND CONTACT", 16, RUST, "middle", 800)
    s.text(210, 320, "UC4A  ·  keep the tag", 14, INK, "middle", 700)
    s.text(340, 400, "end tag on a beam", 16, MUTED, "start", 700)
    # fasteners
    s.circle(760, 280, 18, STEEL, INK, 2)
    s.rect(820, 268, 200, 24, STEEL, INK, 2)
    s.rect(760, 360, 80, 24, "#A9A39A", INK, 2)
    s.circle(900, 372, 16, "#A9A39A", INK, 2)
    s.rect(760, 440, 220, 40, "#C9B08A", INK, 2)
    s.text(980, 250, "hot-dip galvanized or stainless", 18, INK, "start", 700)
    s.text(980, 376, "washer + nut", 16, MUTED, "start", 700)
    s.text(1000, 464, "connector, heavy coat", 16, MUTED, "start", 700)
    s.text(600, 640, "Use hardware rated for treated lumber. No indoor drywall screws.", 18, STEEL, "middle", 600)
    return s.svg()

def sawhorses(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(160, 300, 880, 50, WOOD, INK, 3)
    s.line(240, 350, 200, 540, INK, 8); s.line(300, 350, 340, 540, INK, 8)
    s.line(900, 350, 860, 540, INK, 8); s.line(960, 350, 1000, 540, INK, 8)
    s.line(400, 300, 800, 280, RUST, 3)  # slight crown
    s.circle(600, 275, 6, RUST)
    s.text(620, 270, "crown marked, crown up later", 18, RUST, "start", 700)
    s.rect(160, 300, 40, 50, EMBER, INK, 2)
    s.text(180, 200, "fresh end cut: apply end-cut preservative", 18, INK, "middle", 700)
    s.text(600, 640, "Cut on stable sawhorses. Seal every fresh cut and hole before the beam goes in place.", 18, STEEL, "middle", 600)
    return s.svg()

def approach(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    ground(s, water=False)
    s.rect(200, 398, 700, 22, DECK, INK, 2)
    s.rect(170, 420, 860, 70, WOOD, INK, 3)
    s.rect(130, 490, 160, 30, GRAV, INK, 2)
    # even approach fill
    s.path("M40,520 L130,490 L290,490 L290,520 Z", INK, 2, GRAV)
    s.text(160, 200, "firm, level place to step on, no sharp lip", 20, INK, "middle", 700)
    s.label(250, 500, 500, 300, "beam end clear of soil", RUST)
    s.text(600, 640, "Keep wood off the soil. Build the approach up to the deck, not the deck down into the dirt.", 18, STEEL, "middle", 600)
    return s.svg()

def flashlight(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(0, 400, 1200, 300, SOIL, "none", 0); s.rect(0, 380, 1200, 20, GRASS, "none", 0)
    s.rect(300, 340, 400, 40, GRAV, INK, 2)
    s.rect(340, 300, 80, 40, "#9A8B6A", INK, 2)  # block
    s.rect(360, 160, 70, 140, WOOD, INK, 3)       # beam end
    s.path("M200,220 L340,320 L340,380 L200,260 Z", "none", 0, "#F7E7A0")
    s.rect(80, 200, 120, 36, INK, INK, 2)
    s.text(140, 180, "low-angle light", 16, MUTED, "middle", 700)
    s.label(430, 300, 700, 200, "full bearing on the block", RUST)
    s.label(500, 360, 800, 480, "gap between wood and soil", INK)
    s.text(600, 640, "The footing should still be level. If a block rocks or the end is in soil, fix it before anyone walks.", 18, STEEL, "middle", 600)
    return s.svg()

def inspect_season(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    ground(s, water=False)
    s.rect(200, 398, 700, 22, DECK, INK, 2)
    s.rect(170, 420, 860, 70, WOOD, INK, 3)
    s.rect(140, 490, 160, 30, GRAV, INK, 2); s.rect(900, 490, 160, 30, GRAV, INK, 2)
    s.rect(80, 180, 200, 140, "#FBFAF7", INK, 2)
    s.text(180, 230, "notebook", 16, INK, "middle", 800)
    s.text(180, 260, "span, height,", 14, MUTED, "middle", 600)
    s.text(180, 284, "lumber tags", 14, MUTED, "middle", 600)
    s.label(220, 520, 400, 200, "look at the beam end and the footing", RUST)
    s.text(600, 640, "A seasonal look: the same measurements you wrote down on the first day.", 18, STEEL, "middle", 600)
    return s.svg()

def pads_blocks(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    ground(s, water=False)
    for x in (160, 900):
        s.rect(x, 500, 180, 28, GRAV, INK, 2)
        s.rect(x + 30, 460, 120, 40, "#9A8B6A", INK, 3)
    s.line(200, 450, 1020, 450, AMBER, 3)
    s.text(600, 430, "long level or a tight string: both bearings at the same height", 17, INK, "middle", 700)
    dim(s, 280, 960, 360, "planned span, 6 to 8 ft")
    s.text(600, 640, "Compacted gravel pads, concrete or precast blocks set level and square, wood kept out of the soil.", 18, STEEL, "middle", 600)
    return s.svg()

def first_walk(title, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    ground(s, water=False)
    s.rect(200, 398, 700, 22, DECK, INK, 2)
    s.rect(170, 420, 860, 70, WOOD, INK, 3)
    s.rect(140, 490, 160, 30, GRAV, INK, 2); s.rect(900, 490, 160, 30, GRAV, INK, 2)
    # walker on deck
    s.circle(500, 330, 14, "#F3E0C8", INK, 2)
    s.line(500, 344, 500, 398, INK, 3)
    s.line(500, 360, 520, 380, INK, 3); s.line(500, 360, 480, 380, INK, 3)
    s.text(500, 250, "one person, walking slowly", 16, INK, "middle", 700)
    # helper to the side
    s.circle(1040, 400, 14, "#F3E0C8", INK, 2)
    s.line(1040, 414, 1040, 520, INK, 3)
    s.text(1040, 250, "helper watches midspan and footings", 16, INK, "middle", 700)
    s.text(600, 640, "Not a stunt and not a crowd event. If a footing rocks or a beam feels soft, get off and fix it.", 18, STEEL, "middle", 600)
    return s.svg()
