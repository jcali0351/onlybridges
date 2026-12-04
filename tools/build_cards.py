"""Draws the link-preview cards (1200 x 630 JPEGs) for X, Facebook, Discord and the rest: data/site/cards/<name>.jpg.
The share Worker (tools/wall-worker, GET /card/<name>.jpg) serves them, and the pages without a picture of their own
point og:image at them. Run: python tools/build_cards.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "site" / "cards"
LOGO = ROOT / "img" / "brand" / "only-bridges-logo.png"
FONT = "C:/Windows/Fonts/bahnschrift.ttf"
BODY = "C:/Windows/Fonts/segoeui.ttf"
W, H = 1200, 630
GOLD, INK, PAPER = (232, 176, 74), (8, 11, 16), (236, 240, 244)

CARDS = {
    "site": ("273,177 bridges", "Every bridge in the world, on a map: photos, ratings, games and the condition of every U.S. bridge."),
    "bridgle": ("Bridgle", "One famous bridge a day. Guess it from a close-up photo in six tries."),
    "bridge-madness": ("Bridge Madness", "64 famous bridges, one champion. Vote in every round."),
    "truss-builder": ("Truss builder", "Build a bridge from wood and steel, then drive a truck over it."),
    "repair-bill": ("The repair bill", "What would it cost to fix every poor bridge in America?"),
    "bridges-in-film": ("Bridges in film", "Famous movie scenes on real bridges, on a map."),
    "downloads": ("Free bridge data", "The rankings and tables behind Only Bridges, as free CSV files."),
    "extras": ("Games & Extras", "Play, vote, build and dig into the numbers."),
    "forum": ("The bridge forum", "Spotting, engineering, history, photography and road trips."),
    "passport": ("Bridge passport", "Collect every bridge you cross and earn badges."),
    "near": ("Bridges near me", "Every bridge around you, with its condition, age and type."),
    "alerts": ("Bridge alerts", "Follow a bridge and hear when anything changes."),
}


def font(path, size, bold=True):
    f = ImageFont.truetype(path, size)
    if path == FONT:
        try:
            f.set_variation_by_name("Bold Condensed" if bold else "Regular")
        except Exception:
            pass
    return f


def wrap(draw, text, f, width):
    lines, line = [], ""
    for word in text.split():
        t = (line + " " + word).strip()
        if draw.textlength(t, font=f) <= width:
            line = t
        else:
            lines.append(line)
            line = word
    return lines + [line]


def bridge(draw, y0):
    """A suspension bridge in gold lines along the bottom of the card."""
    deck = y0
    towers = [(330, deck - 190), (870, deck - 190)]
    for x, top in towers:
        draw.rectangle([x - 9, top, x + 9, deck + 60], fill=GOLD)
        draw.rectangle([x - 20, top + 40, x + 20, top + 50], fill=GOLD)
    def cable(xa, ya, xb, yb, sag):
        pts = []
        for i in range(61):
            t = i / 60
            pts.append((xa + (xb - xa) * t, ya + (yb - ya) * t + sag * 4 * t * (1 - t)))
        return pts
    spans = [cable(-40, deck - 20, 330, deck - 186, 40), cable(330, deck - 186, 870, deck - 186, 170), cable(870, deck - 186, 1240, deck - 20, 40)]
    for pts in spans:
        draw.line(pts, fill=GOLD, width=5)
        for i in range(2, len(pts) - 1, 3):
            x, y = pts[i]
            draw.line([(x, y), (x, deck)], fill=(232, 176, 74, 150), width=2)
    draw.rectangle([0, deck, W, deck + 12], fill=GOLD)


def card(name, title, sub):
    img = Image.new("RGB", (W, H), INK)
    glow = Image.new("RGB", (W, H), INK)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([600, -300, 1500, 500], fill=(40, 34, 22))
    gd.ellipse([-300, 300, 500, 900], fill=(18, 26, 38))
    img = Image.blend(img, glow.filter(ImageFilter.GaussianBlur(120)), 1)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    bridge(d, 540)
    img.paste(layer, (0, 0), layer)
    d = ImageDraw.Draw(img)
    logo = Image.open(LOGO).convert("RGBA")
    lw = 300
    logo = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
    img.paste(logo, (64, 52), logo)
    ft = font(FONT, 112)
    while d.textlength(title, font=ft) > W - 128:
        ft = font(FONT, ft.size - 6)
    y = 52 + logo.height + 34
    d.text((64, y), title.upper(), font=ft, fill=PAPER)
    y += ft.size + 18
    fs = font(BODY, 34, False)
    for line in wrap(d, sub, fs, W - 220)[:2]:
        d.text((66, y), line, font=fs, fill=(196, 205, 214))
        y += 46
    d.rectangle([64, y + 16, 64 + 90, y + 22], fill=GOLD)
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(OUT / (name + ".jpg"), quality=86, optimize=True, progressive=True)


if __name__ == "__main__":
    for n, (t, s) in CARDS.items():
        card(n, t, s)
    print(len(CARDS), "cards in", OUT)
