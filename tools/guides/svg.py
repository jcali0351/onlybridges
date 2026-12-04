"""Only Bridges how-to guides: clean SVG illustrations (labelled diagrams, step drawings, part boards, charts).
Every drawing is 1200 x 700 (or 1200 x H) with the site's ironwork palette. All are labelled 'Illustration' in captions."""
import math, html

INK, STEEL, RIVER, RUST, EMBER, AMBER, PAPER, LINE, MUTED = "#1F2A36", "#34495E", "#2E6F95", "#C2552B", "#E07B39", "#E8B04A", "#F5F3EE", "#DCD8CE", "#7A8590"
PANELS = None   # optional panel-count override for truss drawings (None = each drawing's default)
TENS, COMP = "#2E6F95", "#C2552B"
FONT = "font-family='Inter, Segoe UI, Arial, sans-serif'"

def esc(s): return html.escape(str(s), quote=True)

class S:
    def __init__(self, w=1200, h=700, title=""):
        self.w, self.h, self.p = w, h, []
        self.title = title
    def add(self, s): self.p.append(s); return self
    def line(self, x1, y1, x2, y2, c=INK, w=6, cap="round", dash=None, op=1):
        d = f" stroke-dasharray='{dash}'" if dash else ""
        return self.add(f"<line x1='{x1:.1f}' y1='{y1:.1f}' x2='{x2:.1f}' y2='{y2:.1f}' stroke='{c}' stroke-width='{w}' stroke-linecap='{cap}' opacity='{op}'{d}/>")
    def rect(self, x, y, w, h, fill="none", c=INK, sw=2, r=0, op=1):
        return self.add(f"<rect x='{x:.1f}' y='{y:.1f}' width='{w:.1f}' height='{h:.1f}' rx='{r}' fill='{fill}' stroke='{c}' stroke-width='{sw}' opacity='{op}'/>")
    def circle(self, x, y, r, fill=INK, c="none", sw=0):
        return self.add(f"<circle cx='{x:.1f}' cy='{y:.1f}' r='{r}' fill='{fill}' stroke='{c}' stroke-width='{sw}'/>")
    def path(self, d, c=INK, w=4, fill="none", dash=None, op=1):
        dd = f" stroke-dasharray='{dash}'" if dash else ""
        return self.add(f"<path d='{d}' stroke='{c}' stroke-width='{w}' fill='{fill}' stroke-linecap='round' stroke-linejoin='round' opacity='{op}'{dd}/>")
    def text(self, x, y, s, size=22, c=INK, anchor="start", weight=500, italic=False):
        it = " font-style='italic'" if italic else ""
        return self.add(f"<text x='{x:.1f}' y='{y:.1f}' font-size='{size}' fill='{c}' text-anchor='{anchor}' font-weight='{weight}' {FONT}{it}>{esc(s)}</text>")
    def arrow(self, x1, y1, x2, y2, c=INK, w=3, head=12):
        self.line(x1, y1, x2, y2, c, w)
        a = math.atan2(y2 - y1, x2 - x1)
        p1 = (x2 - head * math.cos(a - .45), y2 - head * math.sin(a - .45)); p2 = (x2 - head * math.cos(a + .45), y2 - head * math.sin(a + .45))
        return self.add(f"<path d='M{x2:.1f},{y2:.1f} L{p1[0]:.1f},{p1[1]:.1f} L{p2[0]:.1f},{p2[1]:.1f} Z' fill='{c}'/>")
    def label(self, x, y, tx, ty, s, c=INK, size=20, anchor=None):
        """leader line from point (x,y) to text at (tx,ty)"""
        self.line(x, y, tx, ty - 6, MUTED, 1.6)
        self.circle(x, y, 4, MUTED)
        return self.text(tx, ty + (14 if ty > y else -4), s, size, c, anchor or ("start" if tx >= x else "end"), 600)
    def svg(self):
        head = (f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {self.w} {self.h}' width='{self.w}' height='{self.h}' role='img'>"
                f"<title>{esc(self.title)}</title><rect width='{self.w}' height='{self.h}' fill='#FBFAF7'/>")
        grid = "".join(f"<line x1='{x}' y1='0' x2='{x}' y2='{self.h}' stroke='{LINE}' stroke-width='1' opacity='.45'/>" for x in range(0, self.w, 50))
        grid += "".join(f"<line x1='0' y1='{y}' x2='{self.w}' y2='{y}' stroke='{LINE}' stroke-width='1' opacity='.45'/>" for y in range(0, self.h, 50))
        foot = f"<text x='{self.w-16}' y='{self.h-14}' font-size='15' fill='{MUTED}' text-anchor='end' {FONT}>Illustration · Only Bridges</text></svg>"
        return head + grid + "".join(self.p) + foot

def heading(s, t, sub=None):
    s.rect(0, 0, s.w, 78, INK, "none", 0)
    s.text(36, 50, t, 30, "#FFFFFF", weight=700)
    if sub: s.text(s.w - 36, 50, sub, 20, AMBER, "end", 600)

# ------------------------------------------------------------------ structures
def truss_members(kind, x0=120, x1=1080, yb=480, h=200, n=6):
    """members: list of (x1,y1,x2,y2,group,sign) sign: +1 tension, -1 compression, 0 zero/none"""
    m = []; dx = (x1 - x0) / n
    bot = [(x0 + i * dx, yb) for i in range(n + 1)]
    if kind in ("warren", "warren_v"):
        top = [(x0 + (i + .5) * dx, yb - h) for i in range(n)]
        for i in range(n): m.append((*bot[i], *bot[i + 1], "bottom chord", 1))
        for i in range(n - 1): m.append((*top[i], *top[i + 1], "top chord", -1))
        for i in range(n):
            m.append((*bot[i], *top[i], "diagonals", -1 if i < n / 2 else 1))
            m.append((*top[i], *bot[i + 1], "diagonals", 1 if i < n / 2 else -1))
        if kind == "warren_v":
            for i in range(1, n): m.append((bot[i][0], yb, bot[i][0], yb - h * .5, "verticals", 0))
        return m
    top = [(x0 + i * dx, yb - h) for i in range(1, n)]
    for i in range(n): m.append((*bot[i], *bot[i + 1], "bottom chord", 1))
    for i in range(len(top) - 1): m.append((*top[i], *top[i + 1], "top chord", -1))
    m.append((*bot[0], *top[0], "end posts", -1)); m.append((*bot[n], *top[-1], "end posts", -1))
    for i in range(1, n): m.append((bot[i][0], yb, bot[i][0], yb - h, "verticals", -1 if kind == "pratt" else 1))
    for i in range(1, n - 1):
        mid = n / 2
        if kind == "pratt":
            if i < mid: m.append((bot[i + 1][0], yb, bot[i][0], yb - h, "diagonals", 1))
            else: m.append((bot[i][0], yb, bot[i + 1][0], yb - h, "diagonals", 1))
        else:  # howe
            if i < mid: m.append((bot[i][0], yb, bot[i + 1][0], yb - h, "diagonals", -1))
            else: m.append((bot[i + 1][0], yb, bot[i][0], yb - h, "diagonals", -1))
    return m

def draw_supports(s, x0, x1, y, kind="tables"):
    if kind == "tables":
        for x, a in ((x0, -1), (x1, 1)):
            s.rect(x + (a * 0 if a > 0 else -200), y, 200, 26, "#C9B79C", INK, 2)
            s.rect(x + (20 if a > 0 else -180), y + 26, 18, s.h - y - 70, "#B49F80", INK, 2)
    else:
        s.path(f"M{x0-160},{y} L{x0+10},{y} L{x0-40},{y+120} L{x0-160},{y+120} Z", INK, 2, "#D8CFC0")
        s.path(f"M{x1+160},{y} L{x1-10},{y} L{x1+40},{y+120} L{x1+160},{y+120} Z", INK, 2, "#D8CFC0")

def draw_members(s, mem, groups=None, highlight=None, colour_by_force=False, w=9):
    for (a, b, c, d, g, sign) in mem:
        if groups is not None and g not in groups: continue
        col = INK
        if colour_by_force: col = TENS if sign > 0 else (COMP if sign < 0 else MUTED)
        if highlight and g == highlight: col = EMBER
        s.line(a, b, c, d, col, w)
    pts = set()
    for (a, b, c, d, g, sign) in mem:
        if groups is not None and g not in groups: continue
        pts.add((round(a), round(b))); pts.add((round(c), round(d)))
    for (x, y) in pts: s.circle(x, y, 6, "#FFFFFF", INK, 3)

def structure(kind, title, sub=None, groups=None, highlight=None, force=False, labels=True, note=None, load=False):
    s = S(1200, 700, title); heading(s, title, sub)
    if kind in ("warren", "warren_v", "pratt", "howe"):
        mem = truss_members(kind, 150, 1050, 520, 240, PANELS or 6)
        draw_supports(s, 150, 1050, 532)
        draw_members(s, mem, groups, highlight, force)
        if labels and groups is None and not force:
            s.label(600, 280, 700, 150, "top chord (squeezed)", RUST)
            s.label(450, 520, 380, 640, "bottom chord (stretched)", RIVER)
            s.label(375, 400, 250, 200, "web members", INK)
        if load: s.arrow(600, 150, 600, 270, RUST, 5, 18); s.text(615, 175, "load", 22, RUST, weight=700)
    elif kind == "beam":
        draw_supports(s, 200, 1000, 470)
        s.rect(180, 420, 840, 50, "#E8DCC4", INK, 3)
        if force:
            s.rect(180, 420, 840, 16, COMP, "none", 0, .75); s.rect(180, 454, 840, 16, TENS, "none", 0, .75)
            s.line(180, 445, 1020, 445, MUTED, 2, dash="10 8")
            s.text(600, 405, "top face squeezed (compression)", 22, RUST, "middle", 700)
            s.text(600, 505, "bottom face stretched (tension)", 22, RIVER, "middle", 700)
            s.text(1030, 450, "neutral axis", 18, MUTED, "start", 600)
        if load: s.arrow(600, 250, 600, 405, RUST, 5, 18); s.text(615, 300, "load", 22, RUST, weight=700)
    elif kind == "arch":
        draw_supports(s, 220, 980, 520, "banks")
        cx, r = 600, 380; pts = []
        for i in range(13):
            a = math.pi - i * math.pi / 12
            pts.append((cx + r * math.cos(a), 520 - 300 * math.sin(a)))
        col = COMP if force else INK
        for i in range(12):
            (a, b), (c, d) = pts[i], pts[i + 1]
            s.line(a, b, c, d, EMBER if highlight and i in (5, 6) else col, 30, "butt")
        for (a, b) in pts[1:-1]:
            s.circle(a, b, 3, "#FFFFFF")
        s.line(160, 210, 1040, 210, INK, 14, "butt")
        if labels: s.label(600, 222, 720, 140, "keystone at the crown", INK); s.label(240, 500, 180, 640, "abutment pushes back", RUST, anchor="start"); s.label(380, 300, 260, 260, "voussoirs (wedges)", INK)
        if force:
            s.arrow(250, 560, 160, 600, RUST, 5); s.arrow(950, 560, 1040, 600, RUST, 5)
            s.text(600, 670, "Every block is squeezed; the arch pushes outward on its feet (thrust).", 21, RUST, "middle", 600)
        if load: s.arrow(600, 100, 600, 195, RUST, 5, 18)
    elif kind == "suspension":
        s.path("M80,560 L1120,560", RIVER, 4); s.rect(0, 560, 1200, 140, "#D9E6EE", "none", 0)
        t1, t2, top, deck = 330, 870, 150, 470
        s.line(t1, 600, t1, top, COMP if force else INK, 18, "butt"); s.line(t2, 600, t2, top, COMP if force else INK, 18, "butt")
        cab = TENS if force else STEEL
        s.path(f"M60,{deck-40} Q{t1-120},{top+60} {t1},{top}", cab, 6)
        s.path(f"M{t1},{top} Q600,{deck+180} {t2},{top}", cab, 6)
        s.path(f"M{t2},{top} Q{t2+120},{top+60} 1140,{deck-40}", cab, 6)
        for i in range(1, 18):
            x = t1 + i * (t2 - t1) / 18; t = (x - t1) / (t2 - t1)
            y = (1 - t) ** 2 * top + 2 * (1 - t) * t * (deck + 180) + t ** 2 * top
            s.line(x, y, x, deck, cab, 2.5)
        s.line(60, deck, 1140, deck, EMBER if highlight == "deck" else INK, 14, "butt")
        s.rect(30, deck - 50, 40, 80, "#9AA5AE", INK, 2); s.rect(1130, deck - 50, 40, 80, "#9AA5AE", INK, 2)
        if labels:
            s.label(t1, top + 20, 200, 120, "tower (compression)", RUST); s.label(600, 400, 700, 300, "main cable (tension)", RIVER)
            s.label(700, 440, 820, 520, "hangers", RIVER); s.label(50, deck - 20, 120, 380, "anchorage", INK)
    elif kind == "davinci":
        davinci_draw(s, 4)
    elif kind == "garden":
        garden_draw(s)
    if note: s.text(600, 668, note, 20, STEEL, "middle", 600)
    return s.svg()

def davinci_draw(s, rows=4, highlight_last=False, n_show=None):
    """Leonardo's self-supporting bridge in side view: alternating long sticks woven over short cross pieces."""
    x0, x1, base = 160, 1040, 560
    pts = []
    cx, r = 600, 470
    for i in range(9):
        a = math.pi * (0.86 - i * 0.72 / 8)
        pts.append((cx + r * math.cos(a), base + 80 - 330 * math.sin(a)))
    s.path(f"M60,{base+10} L1140,{base+10}", MUTED, 3)
    sticks = []
    for i in range(len(pts) - 2):
        (a, b), (c, d) = pts[i], pts[i + 2]
        sticks.append((a, b, c, d, i))
    shown = sticks if n_show is None else sticks[:n_show]
    for (a, b, c, d, i) in shown:
        col = EMBER if (highlight_last and i == shown[-1][4]) else (INK if i % 2 == 0 else STEEL)
        s.line(a, b, c, d, col, 16)
    for (x, y) in pts[:(len(shown) + 2) if n_show else None]:
        s.circle(x, y, 9, AMBER, INK, 2)
    return s

def garden_draw(s, show=("footings", "stringers", "deck", "rail"), highlight=None):
    s.path("M0,560 Q300,520 420,600 L780,600 Q900,520 1200,560 L1200,700 L0,700 Z", "none", 0, "#CFE0D0")
    s.path("M420,600 Q600,660 780,600", RIVER, 4, "#BCD6E4")
    def col(g): return EMBER if g == highlight else INK
    if "footings" in show:
        s.rect(150, 545, 160, 40, "#A9A39A", col("footings"), 3); s.rect(890, 545, 160, 40, "#A9A39A", col("footings"), 3)
        s.text(230, 610, "gravel pad + sill", 18, MUTED, "middle", 600); s.text(970, 610, "gravel pad + sill", 18, MUTED, "middle", 600)
    if "stringers" in show:
        s.rect(160, 470, 880, 75, "#D9C6A3", col("stringers"), 4)
        s.text(600, 518, "2x10 stringers (one each side)", 20, INK, "middle", 700)
    if "deck" in show:
        for i in range(22): s.rect(165 + i * 40, 448, 34, 22, "#C9A97A", col("deck"), 2)
    if "rail" in show:
        for x in (190, 600, 1010): s.rect(x - 9, 300, 18, 150, "#C9A97A", col("rail"), 3)
        s.rect(170, 295, 860, 16, "#C9A97A", col("rail"), 3)
    return s

# ------------------------------------------------------------------ step drawings
def step(kind, n, total, caption, groups, highlight, extra=None):
    title = f"Step {n} of {total}"
    if kind in ("warren", "warren_v", "pratt", "howe"):
        s = S(1200, 700, title + ": " + caption); heading(s, title, caption)
        mem = truss_members(kind, 150, 1050, 540, 260, PANELS or 6)
        # template paper
        s.rect(110, 230, 980, 360, "#FFFFFF", LINE, 2)
        draw_members(s, mem, groups, highlight)
        if extra == "glue":
            for (a, b, c, d, g, sg) in mem:
                if g == highlight: s.circle(c, d, 14, AMBER, "none")
        if extra == "clips":
            for x in (300, 600, 900): s.rect(x - 16, 520, 32, 40, STEEL, INK, 2, 4)
        return s.svg()
    if kind == "suspension": s = S(1200, 700, title); heading(s, title, caption); structure_into(s, "suspension", highlight); return s.svg()
    s = S(1200, 700, title); heading(s, title, caption); return s.svg()

def structure_into(s, kind, highlight):
    return s

# ------------------------------------------------------------------ icons for part boards
def icon(s, kind, x, y, w=220, h=120):
    cx, cy = x + w / 2, y + h / 2
    if kind == "stick":
        for i, dy in enumerate((-22, 0, 22)): s.rect(cx - 90, cy + dy - 8, 180, 16, "#E3C99A", INK, 2, 8)
    elif kind == "jumbo":
        for dy in (-24, 2): s.rect(cx - 95, cy + dy - 11, 190, 22, "#DDBF8C", INK, 2, 11)
    elif kind == "glue":
        s.rect(cx - 26, cy - 30, 52, 70, "#F2E3A0", INK, 2, 8); s.path(f"M{cx-10},{cy-30} L{cx},{cy-56} L{cx+10},{cy-30}", INK, 2, "#E07B39")
    elif kind == "clamp":
        s.path(f"M{cx-60},{cy+20} L{cx+20},{cy-30} M{cx-60},{cy-20} L{cx+20},{cy+30}", STEEL, 8); s.circle(cx - 20, cy, 10, "#FFFFFF", INK, 3)
    elif kind == "clip":
        s.path(f"M{cx-30},{cy+10} L{cx+30},{cy+10} L{cx+20},{cy-20} L{cx-20},{cy-20} Z", INK, 2, INK); s.path(f"M{cx-18},{cy-20} L{cx-30},{cy-48} M{cx+18},{cy-20} L{cx+30},{cy-48}", MUTED, 4)
    elif kind == "knife":
        s.rect(cx - 80, cy - 8, 110, 16, "#B8C0C8", INK, 2, 4); s.path(f"M{cx+30},{cy-8} L{cx+80},{cy} L{cx+30},{cy+8} Z", INK, 2, "#E5E8EB")
    elif kind == "mat":
        s.rect(cx - 90, cy - 45, 180, 90, "#3E8E6A", INK, 2, 6)
        for i in range(1, 6): s.line(cx - 90 + i * 30, cy - 45, cx - 90 + i * 30, cy + 45, "#FFFFFF", 1)
    elif kind == "scale":
        s.rect(cx - 70, cy - 20, 140, 50, "#E5E8EB", INK, 2, 10); s.rect(cx - 30, cy - 8, 60, 22, "#9FD3A8", INK, 1.5, 3)
    elif kind == "bucket":
        s.path(f"M{cx-45},{cy-35} L{cx+45},{cy-35} L{cx+35},{cy+45} L{cx-35},{cy+45} Z", INK, 2, "#5A8FC4"); s.path(f"M{cx-45},{cy-35} Q{cx},{cy-80} {cx+45},{cy-35}", INK, 3)
    elif kind == "string":
        s.circle(cx, cy, 38, "#D9C49A", INK, 2); s.circle(cx, cy, 14, "#FBFAF7", INK, 2); s.path(f"M{cx+38},{cy} Q{cx+70},{cy+30} {cx+95},{cy-10}", INK, 2)
    elif kind == "dowel":
        for dy in (-18, 6): s.rect(cx - 95, cy + dy - 7, 190, 14, "#D7B98A", INK, 2, 7)
    elif kind == "brick":
        s.rect(cx - 60, cy - 18, 120, 44, "#C2552B", INK, 2, 4)
        for i in range(4): s.rect(cx - 50 + i * 28, cy - 30, 18, 12, "#C2552B", INK, 2, 3)
    elif kind == "pasta":
        for i in range(7): s.line(cx - 90, cy - 24 + i * 8, cx + 90, cy - 30 + i * 8, "#E8C66A", 4)
    elif kind == "paper":
        s.rect(cx - 45, cy - 55, 90, 110, "#FFFFFF", INK, 2); [s.line(cx - 32, cy - 35 + i * 16, cx + 32, cy - 35 + i * 16, LINE, 2) for i in range(5)]
    elif kind == "cardboard":
        s.rect(cx - 80, cy - 40, 160, 80, "#C8A574", INK, 2); s.path(" ".join(f"{'M' if i == 0 else 'L'}{cx-80+i*10},{cy+(6 if i%2 else -6)}" for i in range(17)), INK, 1.5)
    elif kind == "board":
        s.rect(cx - 100, cy - 20, 200, 40, "#D6B27C", INK, 2); s.path(f"M{cx-80},{cy-5} Q{cx},{cy-15} {cx+80},{cy+2}", "#B08850", 2)
    elif kind == "screw":
        s.line(cx - 50, cy, cx + 40, cy, STEEL, 8); s.rect(cx - 62, cy - 14, 12, 28, STEEL, INK, 1)
        for i in range(8): s.line(cx - 40 + i * 10, cy - 7, cx - 35 + i * 10, cy + 7, INK, 1.5)
    elif kind == "bolt":
        s.line(cx - 50, cy, cx + 50, cy, STEEL, 10); s.path(f"M{cx-50},{cy-18} Q{cx-72},{cy} {cx-50},{cy+18} Z", INK, 2, STEEL); s.rect(cx + 30, cy - 14, 16, 28, "#9AA5AE", INK, 2)
    elif kind == "glasses":
        s.circle(cx - 35, cy, 26, "#DCEAF3", INK, 3); s.circle(cx + 35, cy, 26, "#DCEAF3", INK, 3); s.line(cx - 9, cy, cx + 9, cy, INK, 3)
    elif kind == "tape":
        s.circle(cx, cy, 40, "#5B9BD5", INK, 2); s.circle(cx, cy, 20, "#FBFAF7", INK, 2)
    elif kind == "skewer":
        for dy in (-16, 0, 16): s.line(cx - 95, cy + dy, cx + 85, cy + dy, "#D9BF8F", 5); s.path(f"M{cx+85},{cy+dy-3} L{cx+100},{cy+dy} L{cx+85},{cy+dy+3}", "#D9BF8F", 2)
    elif kind == "epoxy":
        s.rect(cx - 70, cy - 22, 120, 18, "#F2F2F2", INK, 2, 4); s.rect(cx - 70, cy + 4, 120, 18, "#F2F2F2", INK, 2, 4); s.rect(cx + 50, cy - 26, 20, 52, STEEL, INK, 2)
    elif kind == "gluegun":
        s.path(f"M{cx-60},{cy-30} L{cx+40},{cy-30} L{cx+40},{cy} L{cx-10},{cy} L{cx-25},{cy+45} L{cx-50},{cy+45} L{cx-40},{cy} L{cx-60},{cy} Z", INK, 2, "#E07B39"); s.line(cx + 40, cy - 15, cx + 70, cy - 15, INK, 5)
    elif kind == "pencil":
        s.rect(cx - 90, cy - 8, 150, 16, AMBER, INK, 2); s.path(f"M{cx+60},{cy-8} L{cx+90},{cy} L{cx+60},{cy+8} Z", INK, 2, "#F0D9B5")
    elif kind == "ruler":
        s.rect(cx - 100, cy - 16, 200, 32, "#D8DDE2", INK, 2)
        for i in range(21): s.line(cx - 95 + i * 9.5, cy - 16, cx - 95 + i * 9.5, cy - (4 if i % 2 else 0), INK, 1.5)
    elif kind == "hook":
        s.path(f"M{cx-10},{cy-50} Q{cx+30},{cy-50} {cx+30},{cy-25} Q{cx+30},{cy} {cx},{cy} Q{cx-30},{cy} {cx-30},{cy+25} Q{cx-30},{cy+50} {cx+10},{cy+50}", STEEL, 7)
    elif kind == "eye":
        s.circle(cx - 40, cy, 18, "none", STEEL, 6); s.line(cx - 22, cy, cx + 60, cy, STEEL, 7)
    elif kind == "lumber":
        for dy in (-26, 8): s.rect(cx - 105, cy + dy - 14, 210, 28, "#D9C6A3", INK, 2)
    elif kind == "gravel":
        for i in range(18): s.circle(cx - 70 + (i * 37) % 140, cy - 25 + (i * 23) % 55, 9, "#A9A39A", INK, 1.5)
    elif kind == "drill":
        s.rect(cx - 60, cy - 32, 100, 34, "#F2C230", INK, 2, 8); s.rect(cx - 30, cy, 30, 46, INK, INK, 2, 4); s.line(cx + 40, cy - 15, cx + 85, cy - 15, STEEL, 5)
    elif kind == "saw":
        s.path(f"M{cx-90},{cy+20} L{cx+60},{cy-25} L{cx+70},{cy-5} L{cx-80},{cy+35} Z", INK, 2, "#C9CED3"); s.rect(cx + 55, cy - 40, 40, 30, "#E07B39", INK, 2, 6)
    elif kind == "can":
        s.rect(cx - 40, cy - 45, 80, 90, "#8C6A44", INK, 2, 6); s.rect(cx - 40, cy - 15, 80, 30, "#F5F3EE", INK, 1)
    elif kind == "level":
        s.rect(cx - 95, cy - 14, 190, 28, "#F2C230", INK, 2, 4); s.rect(cx - 16, cy - 8, 32, 16, "#BFE3B4", INK, 1.5, 6)
    elif kind == "plate":
        s.rect(cx - 90, cy - 40, 180, 80, "#9AA5AE", INK, 2, 4)
        for i in range(8):
            for j in range(4): s.circle(cx - 78 + i * 22, cy - 28 + j * 19, 5, "#B6C0C8", INK, 1)
    elif kind == "foam":
        s.rect(cx - 90, cy - 40, 180, 80, "#FFFFFF", INK, 2); s.rect(cx - 90, cy - 40, 180, 8, LINE, "none", 0)
    elif kind == "jug":
        s.path(f"M{cx-35},{cy-20} L{cx-35},{cy+45} L{cx+35},{cy+45} L{cx+35},{cy-20} Q{cx+35},{cy-40} {cx+10},{cy-45} L{cx+10},{cy-58} L{cx-10},{cy-58} L{cx-10},{cy-45} Q{cx-35},{cy-40} {cx-35},{cy-20} Z", INK, 2, "#DCEAF3")
    elif kind == "books":
        for i, c in enumerate((RIVER, RUST, AMBER)): s.rect(cx - 80 + i * 6, cy - 40 + i * 26, 160, 24, c, INK, 2, 3)
    else:
        s.rect(cx - 60, cy - 30, 120, 60, "#E5E8EB", INK, 2, 6)

def parts_board(title, items, sub=None, cols=4):
    """items: list of (icon, label, qty)"""
    rows = math.ceil(len(items) / cols); h = 110 + rows * 210
    s = S(1200, h, title); heading(s, title, sub)
    cw = 1200 / cols
    for i, (ic, lab, qty) in enumerate(items):
        r, c = divmod(i, cols); x, y = c * cw, 100 + r * 210
        s.rect(x + 14, y, cw - 28, 190, "#FFFFFF", LINE, 2, 10)
        icon(s, ic, x + (cw - 220) / 2, y + 10)
        s.text(x + cw / 2, y + 152, lab, 19, INK, "middle", 700)
        if qty: s.text(x + cw / 2, y + 177, qty, 17, RUST, "middle", 600)
    return s.svg()

def cutlist(title, items, unit="in", sub=None):
    """items: list of (label, length, count)"""
    h = 130 + len(items) * 70; s = S(1200, h, title); heading(s, title, sub)
    mx = max(l for _, l, _ in items)
    for i, (lab, l, n) in enumerate(items):
        y = 110 + i * 70; w = 640 * l / mx
        s.rect(470, y, w, 30, "#E3C99A", INK, 2, 6)
        s.text(450, y + 22, lab, 20, INK, "end", 700)
        s.text(480 + w, y + 22, f"{l:g} {unit}  × {n}", 20, RUST, "start", 700)
    return s.svg()

def bar_chart(title, bars, unit, sub=None, note=None):
    h = 140 + len(bars) * 66 + (30 if note else 0); s = S(1200, h, title); heading(s, title, sub)
    mx = max(v for _, v in bars)
    for i, (lab, v) in enumerate(bars):
        y = 110 + i * 66; w = 620 * v / mx
        s.rect(430, y, w, 38, [RIVER, EMBER, STEEL, RUST, AMBER, "#5E8C61"][i % 6], "none", 0, 6)
        s.text(410, y + 26, lab, 20, INK, "end", 700); s.text(440 + w, y + 26, f"{v:g} {unit}", 20, INK, "start", 600)
    if note: s.text(600, h - 30, note, 18, MUTED, "middle", 500, True)
    return s.svg()

def timeline(title, events, sub=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.line(80, 380, 1120, 380, INK, 5)
    n = len(events)
    for i, (year, lab) in enumerate(events):
        x = 110 + i * (980 / max(1, n - 1)); up = i % 2 == 0
        s.circle(x, 380, 12, EMBER, INK, 3)
        y = 250 if up else 470
        s.line(x, 380, x, y + (40 if up else -30), MUTED, 2)
        s.text(x, y, year, 24, RUST, "middle", 800)
        words = lab.split(); lines = []; cur = ""
        for w in words:
            if len(cur) + len(w) > 18: lines.append(cur.strip()); cur = ""
            cur += w + " "
        lines.append(cur.strip())
        for j, ln in enumerate(lines[:3]): s.text(x, y + 28 + j * 24, ln, 18, INK, "middle", 600)
    return s.svg()

def loadtest(title, kind="truss", sub=None, note=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(60, 330, 330, 26, "#C9B79C", INK, 2); s.rect(810, 330, 330, 26, "#C9B79C", INK, 2)
    s.rect(90, 356, 18, 300, "#B49F80", INK, 2); s.rect(1092, 356, 18, 300, "#B49F80", INK, 2)
    s.rect(342, 356, 18, 300, "#B49F80", INK, 2); s.rect(840, 356, 18, 300, "#B49F80", INK, 2)
    if kind == "truss":
        for (a, b, c, d, g, sg) in truss_members("warren", 330, 870, 330, 120, PANELS or 6): s.line(a, b, c, d, INK, 6)
    elif kind == "arch":
        s.path("M330,330 Q600,120 870,330", INK, 16); s.line(330, 230, 870, 230, INK, 8)
    elif kind == "beam":
        s.rect(320, 300, 560, 30, "#C8A574", INK, 3)
    elif kind == "suspension":
        s.line(400, 330, 400, 160, INK, 10); s.line(800, 330, 800, 160, INK, 10); s.path("M300,300 L400,160 Q600,330 800,160 L900,300", STEEL, 4); s.line(330, 320, 870, 320, INK, 10)
    elif kind == "davinci":
        s.path("M340,330 Q600,150 860,330", INK, 18, dash="60 14")
    s.line(600, 330, 600, 470, INK, 3); s.add(f"<path d='M545,470 L655,470 L640,600 L560,600 Z' fill='#5A8FC4' stroke='{INK}' stroke-width='2'/>")
    s.path("M545,470 Q600,430 655,470", INK, 3)
    s.label(600, 520, 720, 560, "bucket: add sand or water slowly", RIVER)
    s.label(600, 400, 700, 420, "hanger: S-hook + cord at midspan", INK)
    s.text(600, 690 - 40, note or "Weigh the bucket and its contents after failure: that is the load your bridge carried.", 19, STEEL, "middle", 600)
    return s.svg()

def mistakes(title, pairs, sub=None):
    """pairs: list of (good_label, bad_label, kind) kind selects a mini-drawing"""
    h = 110 + len(pairs) * 190; s = S(1200, h, title); heading(s, title, sub)
    for i, (good, bad, k) in enumerate(pairs):
        y = 100 + i * 190
        for j, (lab, ok) in enumerate(((good, True), (bad, False))):
            x = 30 + j * 585
            s.rect(x, y, 555, 170, "#FFFFFF", "#5E8C61" if ok else RUST, 3, 10)
            mini(s, k, ok, x + 30, y + 25)
            s.text(x + 300, y + 60, ("✓ " if ok else "✗ ") + ("Do" if ok else "Avoid"), 22, "#3F7A45" if ok else RUST, "start", 800)
            words = lab.split(); lines = []; cur = ""
            for w in words:
                if len(cur) + len(w) > 24: lines.append(cur.strip()); cur = ""
                cur += w + " "
            lines.append(cur.strip())
            for n, ln in enumerate(lines[:3]): s.text(x + 300, y + 92 + n * 24, ln, 18, INK, "start", 600)
    return s.svg()

def mini(s, k, ok, x, y):
    if k == "joint":
        s.rect(x, y + 50, 240, 22, "#E3C99A", INK, 2, 8)
        if ok: s.rect(x + 100, y, 22, 130, "#E3C99A", INK, 2, 8); s.circle(x + 111, y + 61, 12, AMBER)
        else: s.rect(x + 200, y + 10, 22, 50, "#E3C99A", INK, 2, 8); s.circle(x + 211, y + 52, 5, AMBER)
    elif k == "glue":
        s.rect(x, y + 50, 240, 22, "#E3C99A", INK, 2, 8)
        if ok: s.circle(x + 120, y + 61, 10, AMBER)
        else: s.path(f"M{x+60},{y+50} Q{x+120},{y+20} {x+180},{y+50} L{x+180},{y+80} Q{x+120},{y+110} {x+60},{y+80} Z", AMBER, 1, AMBER, op=.9)
    elif k == "straight":
        if ok: s.line(x, y + 60, x + 240, y + 60, INK, 10)
        else: s.path(f"M{x},{y+60} Q{x+120},{y+20} {x+240},{y+70}", INK, 10)
    elif k == "symmetry":
        pts = [(x, y + 120), (x + 60, y + 20), (x + 120, y + 120), (x + 180, y + 20), (x + 240, y + 120)]
        if not ok: pts[3] = (x + 205, y + 45)
        s.path("M" + " L".join(f"{a},{b}" for a, b in pts), INK, 6)
    elif k == "load":
        s.line(x, y + 60, x + 240, y + 60, INK, 10)
        if ok: s.arrow(x + 120, y, x + 120, y + 50, RUST, 4)
        else: s.arrow(x + 30, y, x + 30, y + 50, RUST, 4)
    elif k == "cure":
        s.circle(x + 70, y + 65, 50, "#FFFFFF", INK, 3); s.line(x + 70, y + 65, x + 70, y + 30, INK, 4); s.line(x + 70, y + 65, x + (100 if ok else 80), y + 65, INK, 4)
        s.text(x + 140, y + 75, "24 h" if ok else "10 min", 24, INK, "start", 800)
    elif k == "level":
        s.line(x, y + (60 if ok else 40), x + 240, y + (60 if ok else 90), INK, 10)
    elif k == "cut":
        s.line(x, y + 60, x + 200, y + 60, "#E8C66A", 12, "butt")
        if ok: s.line(x + 200, y + 50, x + 200, y + 70, INK, 2)
        else: s.path(f"M{x+200},{y+54} L{x+215},{y+44} M{x+200},{y+60} L{x+222},{y+60} M{x+200},{y+66} L{x+214},{y+78}", "#E8C66A", 5)
    elif k == "butt":
        s.line(x, y + 60, x + 115, y + 60, INK, 10)
        if ok: s.line(x + 95, y + 52, x + 240, y + 52, STEEL, 10); s.rect(x + 80, y + 40, 50, 32, "none", AMBER, 4, 4)
        else: s.line(x + 125, y + 60, x + 240, y + 60, STEEL, 10); s.circle(x + 120, y + 60, 6, AMBER)
    else:
        s.rect(x, y + 30, 240, 70, "#E5E8EB", INK, 2)

def section(title, kind, sub=None, notes=()):
    """cross-sections / details"""
    s = S(1200, 700, title); heading(s, title, sub)
    if kind == "ibeam":
        s.path("M300,200 L600,200 L600,240 L470,240 L470,460 L600,460 L600,500 L300,500 L300,460 L430,460 L430,240 L300,240 Z", INK, 3, "#E3C99A")
        s.text(450, 560, "I-beam: material far from the middle", 22, INK, "middle", 700)
        s.rect(750, 330, 300, 40, "#E3C99A", INK, 3); s.text(900, 420, "flat strip: weak in bending", 22, INK, "middle", 700)
    elif kind == "tube":
        s.circle(380, 360, 120, "none", INK, 14); s.text(380, 540, "rolled tube", 22, INK, "middle", 700)
        s.path("M700,260 L1000,260 L1000,460 L700,460 Z", INK, 12); s.text(850, 540, "folded box", 22, INK, "middle", 700)
    elif kind == "corrugated":
        s.rect(200, 260, 800, 20, "#C8A574", INK, 2); s.rect(200, 400, 800, 20, "#C8A574", INK, 2)
        s.path(" ".join(f"{'M' if i == 0 else 'L'}{200+i*25},{280 if i % 2 == 0 else 400}" for i in range(33)), INK, 4)
        s.text(600, 480, "liners + fluting = a tiny truss inside every sheet", 22, INK, "middle", 700)
        s.label(500, 270, 420, 200, "liner", INK); s.label(612, 340, 760, 220, "fluting (flutes run this way for stiffness)", RUST)
    elif kind == "lap":
        for i in range(5): s.rect(150 + i * 170, 320, 260, 30, "#E3C99A", INK, 2, 10)
        for i in range(5): s.rect(150 + i * 170 + 85, 285, 260, 30, "#DDBF8C", INK, 2, 10)
        s.text(600, 440, "stagger the joints so no two breaks line up", 22, INK, "middle", 700)
    elif kind == "gusset":
        s.line(300, 500, 900, 500, INK, 22); s.line(600, 500, 450, 260, INK, 22); s.line(600, 500, 750, 260, INK, 22)
        s.path("M520,470 L680,470 L640,420 L560,420 Z", AMBER, 3, "#F3D9A6", op=.9)
        s.text(600, 580, "gusset plate spreads the joint over more glue area", 22, INK, "middle", 700)
    elif kind == "cable":
        s.line(300, 200, 300, 560, INK, 18); s.path("M300,210 Q520,520 900,210", STEEL, 6)
        s.arrow(300, 210, 230, 160, TENS, 4); s.arrow(900, 210, 970, 160, TENS, 4)
        s.text(600, 620, "sag ratio = sag ÷ main span; real bridges use about 1:8 to 1:12", 22, INK, "middle", 700)
        s.line(600, 210, 600, 440, MUTED, 2, dash="8 6"); s.text(615, 340, "sag", 22, MUTED, "start", 700)
    elif kind == "thrust":
        s.path("M250,520 Q600,120 950,520", COMP, 26)
        s.arrow(250, 520, 140, 560, RUST, 6); s.arrow(950, 520, 1060, 560, RUST, 6); s.arrow(600, 200, 600, 320, INK, 6)
        s.text(600, 620, "the load becomes thrust down and outward at the feet", 22, INK, "middle", 700)
    elif kind == "weave":
        davinci_draw(s, 4)
    elif kind == "footing":
        s.rect(200, 430, 800, 200, "#B9A88E", "none", 0); s.rect(200, 380, 800, 60, "#A9A39A", INK, 2)
        s.rect(350, 320, 500, 60, "#B08850", INK, 3); s.rect(380, 230, 440, 90, "#D9C6A3", INK, 3)
        s.label(600, 410, 760, 470, "4-6 in compacted gravel", INK); s.label(600, 350, 900, 340, "pressure-treated sill", INK); s.label(600, 275, 300, 210, "stringer end", INK)
    elif kind == "bundle":
        for j, (n, lab) in enumerate(((1, "1 strand"), (3, "3 strands"), (5, "5 strands"), (7, "7 strands"))):
            cx = 200 + j * 270; r = 26
            pts = {1: [(0, 0)], 3: [(-1, .58), (1, .58), (0, -1.15)], 5: [(-2, 0), (0, 0), (2, 0), (-1, -1.73), (1, -1.73)], 7: [(0, 0), (2, 0), (-2, 0), (1, 1.73), (-1, 1.73), (1, -1.73), (-1, -1.73)]}[n]
            for (a, b) in pts: s.circle(cx + a * r, 340 + b * r, r, "#E8C66A", INK, 2)
            s.text(cx, 470, lab, 22, INK, "middle", 700)
        s.text(600, 560, "a bundle of glued strands acts like one thicker, stiffer bar", 22, INK, "middle", 700)
        s.text(600, 595, "buckling resistance grows much faster than the strand count", 20, STEEL, "middle", 600)
    for i, n in enumerate(notes): s.text(60, 640 - (len(notes) - 1 - i) * 26, n, 18, STEEL, "start", 600)
    return s.svg()

# ------------------------------------------------------------------ more scenes
def iso_box(title, sub=None, stage=5, kind="warren", highlight=None, note=None, load=False):
    """3/4 view of two side trusses: stage 1 one side, 2 both sides, 3 portals, 4 bracing, 5 deck"""
    s = S(1200, 700, title); heading(s, title, sub)
    dx, dy = 150, -90
    mem = truss_members(kind, 140, 920, 560, 190, PANELS or 5)
    if kind == "warren":  # deck truss: deck on the top chord
        pass
    def sidecol(g, back):
        if highlight == g: return EMBER
        return STEEL if back else INK
    if stage >= 2:
        for (a, b, c, d, g, sg) in mem: s.line(a + dx, b + dy, c + dx, d + dy, sidecol("side2", True), 7)
    if stage >= 3:
        for x, y in ((140, 560), (920, 560)):
            s.line(x, y, x + dx, y + dy, EMBER if highlight == "portal" else INK, 7)
        tops = sorted({(round(a), round(b)) for (a, b, c, d, g, sg) in mem if g == "top chord"} | {(round(c), round(d)) for (a, b, c, d, g, sg) in mem if g == "top chord"})
        for x, y in (tops[0], tops[-1]): s.line(x, y, x + dx, y + dy, EMBER if highlight == "portal" else INK, 7)
    if stage >= 4:
        tops = sorted({(round(a), round(b)) for (a, b, c, d, g, sg) in mem if g == "top chord"} | {(round(c), round(d)) for (a, b, c, d, g, sg) in mem if g == "top chord"})
        for i in range(len(tops) - 1):
            (x1, y1), (x2, y2) = tops[i], tops[i + 1]
            col = EMBER if highlight == "bracing" else "#5E8C61"
            s.line(x1, y1, x2 + dx, y2 + dy, col, 4); s.line(x1 + dx, y1 + dy, x2, y2, col, 4)
    for (a, b, c, d, g, sg) in mem: s.line(a, b, c, d, sidecol("side1", False), 9)
    if stage >= 5:
        tops = sorted({(round(a), round(b)) for (a, b, c, d, g, sg) in mem if g == "top chord"} | {(round(c), round(d)) for (a, b, c, d, g, sg) in mem if g == "top chord"})
        x0, y0 = tops[0]; x1, y1 = tops[-1]
        for i in range(14):
            t = i / 13; x = x0 + (x1 - x0) * t; y = y0
            s.line(x - 10, y - 4, x + dx + 10, y + dy - 4, EMBER if highlight == "deck" else "#B08850", 11, "butt")
    if load: s.arrow(600, 160, 600, 260, RUST, 5, 16)
    s.rect(60, 572, 200, 22, "#C9B79C", INK, 2); s.rect(820, 572, 200, 22, "#C9B79C", INK, 2)
    if note: s.text(600, 660, note, 20, STEEL, "middle", 600)
    return s.svg()

def endview(title, sub=None, kind="deck", note=None):
    s = S(1200, 700, title); heading(s, title, sub)
    L, R, top, bot = 420, 780, 230, 520
    s.line(L, top, L, bot, INK, 16, "butt"); s.line(R, top, R, bot, INK, 16, "butt")
    s.line(L - 30, top - 14, R + 30, top - 14, "#B08850", 18, "butt")
    s.line(L, bot - 10, R, bot - 10, "#5E8C61", 6); s.line(L, top + 10, R, bot - 10, "#5E8C61", 4, dash="12 8"); s.line(R, top + 10, L, bot - 10, "#5E8C61", 4, dash="12 8")
    s.label(L, 380, 260, 380, "side truss", INK); s.label(600, top - 14, 640, 130, "deck sticks overhang evenly", "#8C6A44")
    s.label(600, bot - 10, 700, 600, "bottom lateral brace", "#3F7A45"); s.label(520, 330, 300, 250, "portal / sway brace", "#3F7A45")
    s.line(L, 600, R, 600, MUTED, 2); s.text(600, 630, "3 to 4 in between the trusses (outside to outside)", 20, MUTED, "middle", 700)
    if note: s.text(600, 668, note, 18, STEEL, "middle", 600)
    return s.svg()

def workspace(title, items, sub=None, note=None):
    """top view of a table with tools laid out: items list of (icon,label)"""
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(40, 100, 1120, 540, "#E9DFCF", "#B9A88E", 3, 16)
    pos = [(80, 140), (380, 140), (680, 140), (930, 140), (80, 390), (380, 390), (680, 390), (930, 390)]
    for (ic, lab), (x, y) in zip(items, pos):
        icon(s, ic, x, y, 220, 140); s.text(x + 110, y + 190, lab, 19, INK, "middle", 700)
    if note: s.text(600, 672, note, 18, STEEL, "middle", 600)
    return s.svg()

def results_sheet(title, rows, sub=None, note=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(160, 110, 880, 540, "#FFFFFF", INK, 2, 6)
    cols = ["Load (g)", "Midspan sag (mm)", "What you see"]; xs = [200, 420, 680]
    for x, c in zip(xs, cols): s.text(x, 160, c, 21, RUST, "start", 800)
    s.line(180, 175, 1020, 175, INK, 2)
    for i, r in enumerate(rows):
        y = 215 + i * 46
        for x, v in zip(xs, r): s.text(x, y, v, 20, INK, "start", 500, italic=True)
        s.line(180, y + 14, 1020, y + 14, LINE, 1.5)
    if note: s.text(600, 680, note, 18, STEEL, "middle", 600)
    return s.svg()

def deflection(title, sub=None, sag=40, note=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(80, 420, 260, 26, "#C9B79C", INK, 2); s.rect(860, 420, 260, 26, "#C9B79C", INK, 2)
    s.line(320, 420, 880, 420, MUTED, 3, dash="10 8")
    s.path(f"M320,420 Q600,{420 + 2 * sag} 880,420", INK, 10)
    s.rect(640, 220, 46, 300, "#F2E3A0", INK, 2)
    for i in range(30): s.line(640, 230 + i * 10, 640 + (22 if i % 5 == 0 else 12), 230 + i * 10, INK, 1.5)
    s.arrow(600, 330, 600, 412, RUST, 4); s.text(560, 360, "sag", 22, RUST, "end", 800)
    s.text(600, 560, "Read the ruler at midspan before loading, then after every step.", 21, INK, "middle", 700)
    if note: s.text(600, 610, note, 19, STEEL, "middle", 600)
    return s.svg()

def failure_modes(title, modes, sub=None):
    """modes: list of (kind,label). kinds: buckle, peel, crush, twist, split, slip"""
    n = len(modes); cols = 3 if n > 4 else n; rows = math.ceil(n / cols)
    s = S(1200, 110 + rows * 280, title); heading(s, title, sub)
    cw = 1200 / cols
    for i, (k, lab) in enumerate(modes):
        r, c = divmod(i, cols); x, y = c * cw + 20, 100 + r * 280
        s.rect(x, y, cw - 40, 260, "#FFFFFF", LINE, 2, 10); cx = x + (cw - 40) / 2
        if k == "buckle": s.path(f"M{cx-130},{y+120} Q{cx},{y+40} {cx+130},{y+120}", RUST, 10); s.arrow(cx - 170, y + 120, cx - 135, y + 120, INK, 3); s.arrow(cx + 170, y + 120, cx + 135, y + 120, INK, 3)
        elif k == "peel": s.rect(cx - 130, y + 110, 150, 22, "#E3C99A", INK, 2, 8); s.path(f"M{cx},{y+100} L{cx+130},{y+60} L{cx+136},{y+80} L{cx+6},{y+120} Z", INK, 2, "#E3C99A"); s.circle(cx + 10, y + 112, 6, RUST)
        elif k == "crush": s.rect(cx - 130, y + 140, 260, 20, "#C9B79C", INK, 2); s.path(f"M{cx-130},{y+130} L{cx-40},{y+130} L{cx-50},{y+118} L{cx-60},{y+138} L{cx-70},{y+118}", RUST, 4)
        elif k == "twist": s.path(f"M{cx-130},{y+150} L{cx+90},{y+150} L{cx+130},{y+60} L{cx-90},{y+60} Z", RUST, 6)
        elif k == "split": s.rect(cx - 130, y + 110, 260, 24, "#E3C99A", INK, 2, 8); s.path(f"M{cx-20},{y+110} L{cx},{y+122} L{cx-10},{y+134}", RUST, 4)
        elif k == "slip": s.rect(cx - 130, y + 140, 120, 20, "#C9B79C", INK, 2); s.line(cx - 40, y + 130, cx + 130, y + 110, INK, 10); s.arrow(cx + 20, y + 90, cx + 80, y + 90, RUST, 3)
        elif k == "sag": s.path(f"M{cx-130},{y+90} Q{cx},{y+190} {cx+130},{y+90}", RUST, 10)
        words = lab.split(); lines = []; cur = ""
        for w in words:
            if len(cur) + len(w) > 30: lines.append(cur.strip()); cur = ""
            cur += w + " "
        lines.append(cur.strip())
        for j, ln in enumerate(lines[:3]): s.text(cx, y + 200 + j * 24, ln, 18, INK, "middle", 600)
    return s.svg()

def note_card(title, lines, sub=None, ic=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(120, 120, 960, 520, "#FFFFFF", LINE, 2, 14)
    if ic: icon(s, ic, 860, 150, 200, 140)
    for i, ln in enumerate(lines): s.text(170, 200 + i * 52, ln, 25, INK if i else RUST, "start", 700 if i == 0 else 500)
    return s.svg()

def compare3(title, kinds=("warren", "pratt", "howe"), sub=None, names=None):
    s = S(1200, 760, title); heading(s, title, sub)
    for i, k in enumerate(kinds):
        y = 250 + i * 210
        for (a, b, c, d, g, sg) in truss_members(k, 330, 1080, y, 120, 6): s.line(a, b, c, d, TENS if sg > 0 else (COMP if sg < 0 else MUTED), 6)
        s.text(60, y - 50, (names or kinds)[i], 28, INK, "start", 800)
    s.text(60, 735, "blue = tension (pulled)   rust = compression (squeezed)   grey = little force, under a load at midspan", 18, STEEL, "start", 600)
    return s.svg()

def template(title, mode="foam", sub=None, kind="warren", note=None):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(70, 130, 1060, 470, "#FFFFFF", INK, 3, 4)        # foam board
    s.text(90, 160, "foam board", 18, MUTED, "start", 700)
    s.rect(110, 190, 980, 360, "#FDFDF8", LINE, 2)           # paper with grid
    for x in range(110, 1091, 35): s.line(x, 190, x, 550, "#CFE0EE", 1)
    for y in range(190, 551, 35): s.line(110, y, 1090, y, "#CFE0EE", 1)
    for (a, b, c, d, g, sg) in truss_members(kind, 160, 1040, 500, 250, PANELS or 5): s.line(a, b, c, d, MUTED, 3, dash="10 7")
    for (a, b, c, d, g, sg) in truss_members(kind, 160, 1040, 500, 250, PANELS or 5): s.circle(a, b, 5, RUST); s.circle(c, d, 5, RUST)
    for (x, y) in ((110, 190), (1090, 190), (110, 550), (1090, 550)): s.rect(x - 22, y - 10, 44, 20, "#F2E3A0", "none", 0, 3, .9)
    if mode in ("wax", "rails"):
        s.rect(130, 205, 940, 330, "#E8EEF2", "#AFC3D0", 2, 2, .55); s.text(1060, 528, "wax paper", 18, STEEL, "end", 700)
    if mode == "rails":
        s.rect(150, 506, 900, 14, "#E3C99A", INK, 2, 6); s.rect(270, 236, 660, 14, "#E3C99A", INK, 2, 6)
        s.text(600, 580, "scrap-stick rails just outside the chord lines", 20, INK, "middle", 700)
    if note: s.text(600, 650, note, 20, STEEL, "middle", 600)
    return s.svg()
