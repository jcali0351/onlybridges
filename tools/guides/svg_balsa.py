"""Illustrations for the balsa Warren truss guide (4 panels, 18-in clear span)."""
import svg as V
from svg import S, heading, truss_members, INK, STEEL, RIVER, RUST, EMBER, AMBER, LINE, MUTED

def elevation(title, sub=None, dims=True, labels=False, pins=False):
    s = S(1200, 700, title); heading(s, title, sub)
    s.rect(60, 110, 1080, 520, "#FFFFFF", LINE, 2, 4)
    x0, x1, yb, h = 160, 1040, 500, 200                      # 22 in -> 880 px  (40 px/in)
    s.line(x0 - 0, yb, x1, yb, INK, 7)
    sx0, sx1 = x0 + 80, x1 - 80                              # 18-in span inside
    mem = truss_members("warren", sx0, sx1, yb, h, 4)
    for (a, b, c, d, g, sg) in mem: s.line(a, b, c, d, INK, 7)
    if pins:
        for (a, b, c, d, g, sg) in mem:
            for (x, y) in ((a, b), (c, d)):
                for dx, dy in ((-14, -14), (14, 14)): s.circle(x + dx, y + dy, 5, RUST)
        s.text(600, 600, "pins just outside each joint, never through the balsa", 19, RUST, "middle", 700)
    if dims:
        def dim(a, b, y, txt):
            s.line(a, y, b, y, RUST, 2); s.line(a, y - 10, a, y + 10, RUST, 2); s.line(b, y - 10, b, y + 10, RUST, 2)
            s.rect((a + b) / 2 - len(txt) * 5.6, y - 14, len(txt) * 11.2, 26, "#FFFFFF", "none", 0); s.text((a + b) / 2, y + 6, txt, 18, RUST, "middle", 700)
        dim(x0, x1, 150, "overall length 22 in"); dim(sx0, sx1, 545, "clear span 18 in"); dim(sx0, sx0 + 160, 580, "panel 4.5 in")
        s.line(x1 + 30, yb, x1 + 30, yb - h, RUST, 2); s.text(x1 + 40, yb - h / 2, "4 in", 18, RUST, "start", 700)
    if labels:
        s.label(600, yb - h, 700, 200, "top chord (compression)", RUST); s.label(500, yb, 420, 610, "bottom chord (tension)", RIVER)
        s.label(sx0 + 120, yb - 100, 250, 250, "diagonals", INK)
    return s.svg()
