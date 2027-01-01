"""Paint the room's textures: one atlas of things, and six walls and floors that repeat.

    python art/textures.py <work folder>

Everything here is drawn by this file. Writes atlas.png, tile-*.png and atlas.json.
"""
import json
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
ROOT = Path(__file__).resolve().parent.parent
random.seed(1997)
FONT = str(Path(sys.argv[2]))  # a pixel font file, for the signs


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def grain(img, amount, seed=1, streak=1):
    r = random.Random(seed)
    px = img.load()
    for y in range(img.height):
        d = 0
        for x in range(img.width):
            if x % streak == 0:
                d = r.randint(-amount, amount)
            px[x, y] = tuple(max(0, min(255, c + d)) for c in px[x, y])
    return img


# ---------------------------------------------------------------- tiles, 256 texels for two metres

def floor():
    """Worn boards running along the hall."""
    img = Image.new("RGB", (256, 256))
    d = ImageDraw.Draw(img)
    r = random.Random(3)
    for row in range(8):
        y = row * 32
        x = -r.randint(0, 120)
        while x < 256:
            w = r.choice((96, 128, 160))
            base = mix((150, 100, 66), (186, 134, 92), r.random())
            d.rectangle((x, y, x + w, y + 31), fill=base)
            for _ in range(10):
                gy = y + r.randint(3, 28)
                gx = x + r.randint(0, w)
                d.line((gx, gy, gx + r.randint(12, 50), gy + r.randint(-1, 1)), fill=mix(base, (96, 58, 38), 0.35))
            d.line((x, y, x + w, y), fill=mix(base, (255, 220, 170), 0.35))
            d.line((x, y + 31, x + w, y + 31), fill=(62, 38, 30))
            d.line((x + w, y, x + w, y + 31), fill=(62, 38, 30))
            d.point((x + 4, y + 8), fill=(60, 40, 34))
            d.point((x + w - 5, y + 8), fill=(60, 40, 34))
            x += w
    return grain(img, 7, 4, 3)


def brick():
    img = Image.new("RGB", (256, 256), (118, 92, 88))
    d = ImageDraw.Draw(img)
    r = random.Random(5)
    for row in range(16):
        y = row * 16
        for col in range(-1, 9):
            x = col * 32 + (16 if row % 2 else 0)
            c = mix((168, 92, 72), (204, 128, 96), r.random())
            if r.random() < 0.12:
                c = mix(c, (110, 78, 84), 0.6)
            d.rectangle((x + 1, y + 1, x + 30, y + 14), fill=c)
            d.line((x + 1, y + 1, x + 30, y + 1), fill=mix(c, (255, 210, 180), 0.3))
            d.line((x + 1, y + 14, x + 30, y + 14), fill=mix(c, (70, 40, 44), 0.5))
    return grain(img, 9, 6, 2)


def plaster():
    """Painted wall above, boarded below: 256 texels are 3.4 metres high here."""
    img = Image.new("RGB", (256, 256), (214, 206, 192))
    d = ImageDraw.Draw(img)
    r = random.Random(7)
    for _ in range(40):
        x, y = r.randint(0, 255), r.randint(0, 150)
        d.ellipse((x - 12, y - 6, x + r.randint(4, 26), y + r.randint(3, 10)), fill=mix((214, 206, 192), (190, 182, 172), r.random() * 0.5))
    return grain(img, 5, 8, 2)


def panel():
    img = Image.new("RGB", (256, 256), (78, 118, 116))
    d = ImageDraw.Draw(img)
    for x in range(0, 256, 32):
        d.line((x, 0, x, 255), fill=(44, 74, 78))
        d.line((x + 1, 0, x + 1, 255), fill=(118, 158, 150))
    return grain(img, 6, 9, 4)


def tile():
    img = Image.new("RGB", (256, 256), (166, 184, 170))
    d = ImageDraw.Draw(img)
    r = random.Random(11)
    for y in range(0, 256, 32):
        for x in range(0, 256, 32):
            c = mix((196, 212, 194), (176, 198, 184), r.random())
            d.rectangle((x + 1, y + 1, x + 30, y + 30), fill=c)
            d.line((x + 1, y + 1, x + 30, y + 1), fill=(228, 238, 222))
            d.line((x + 1, y + 1, x + 1, y + 30), fill=(222, 234, 216))
    return grain(img, 4, 12, 2)


def metal():
    """Corrugated sheet."""
    img = Image.new("RGB", (256, 256))
    d = ImageDraw.Draw(img)
    for x in range(256):
        s = math.sin(x / 256 * math.pi * 2 * 16)
        d.line((x, 0, x, 255), fill=mix((96, 106, 122), (190, 198, 206), 0.5 + 0.5 * s))
    r = random.Random(13)
    for _ in range(26):
        x, y = r.randint(0, 255), r.randint(0, 255)
        d.line((x, y, x, y + r.randint(8, 50)), fill=(150, 104, 80))
    return grain(img, 6, 14, 1)


def concrete():
    img = Image.new("RGB", (256, 256), (150, 148, 152))
    d = ImageDraw.Draw(img)
    r = random.Random(15)
    for _ in range(70):
        x, y = r.randint(0, 255), r.randint(0, 255)
        w = r.randint(6, 30)
        d.ellipse((x, y, x + w, y + w // 2), fill=mix((150, 148, 152), (124, 124, 134), r.random()))
    for k in (0, 128):
        d.line((k, 0, k, 255), fill=(104, 104, 114))
        d.line((0, k, 255, k), fill=(104, 104, 114))
    return grain(img, 7, 16, 1)


for name, paint in {"floor": floor, "brick": brick, "plaster": plaster, "panel": panel, "tile": tile, "metal": metal, "concrete": concrete}.items():
    paint().quantize(48, dither=Image.Dither.NONE).save(OUT / f"tile-{name}.png", optimize=True)

# ---------------------------------------------------------------- the sky outside: Roi Et at dusk

W, H = 1024, 256
sky = Image.new("RGB", (W, H))
stops = [(0, (38, 34, 78)), (0.35, (92, 58, 118)), (0.58, (196, 94, 112)), (0.74, (250, 150, 92)), (0.84, (255, 204, 132)), (1, (255, 214, 150))]
px = sky.load()
bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
for y in range(H):
    t = y / (H - 1)
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        if a <= t <= b:
            base = [x + (z - x) * (t - a) / (b - a) for x, z in zip(ca, cb)]
    for x in range(W):
        k = (bayer[y % 4][x % 4] + 0.5) / 16
        px[x, y] = tuple(min(255, int((c / 12) + k) * 12) for c in base)
d = ImageDraw.Draw(sky)
r = random.Random(21)
for _ in range(46):
    x, y = r.randint(0, W), r.randint(50, 170)
    w = r.randint(60, 150)
    c = mix((120, 70, 120), (255, 168, 120), y / 200)
    for k in range(3):
        d.rectangle((x + k * 9, y + k * 2, x + w - k * 14, y + 1 + k * 2), fill=c)
d.ellipse((690, 176, 726, 212), fill=(255, 238, 190))
# Hills, palms, poles and a tower, far away.
last = 205
for x in range(W):
    h = 206 + math.sin(x / 60) * 5 + math.sin(x / 23 + 1) * 3
    d.line((x, h, x, H), fill=(74, 46, 84))
for _ in range(34):
    x = r.randint(0, W)
    h = r.randint(10, 30)
    w = r.randint(12, 34)
    d.rectangle((x, 214 - h, x + w, H), fill=mix((58, 38, 74), (84, 52, 88), r.random()))
    for wy in range(216 - h, 232, 5):
        for wx in range(x + 2, x + w - 2, 5):
            if r.random() < 0.3:
                d.rectangle((wx, wy, wx + 1, wy + 1), fill=(255, 206, 120))
for _ in range(20):
    x = r.randint(0, W)
    h = r.randint(22, 40)
    d.line((x, 232 - h, x + r.randint(-3, 3), 236), fill=(44, 28, 56), width=2)
    for a in range(0, 360, 45):
        d.line((x, 232 - h, x + math.cos(math.radians(a)) * 10, 232 - h + abs(math.sin(math.radians(a))) * 7 - 2), fill=(44, 28, 56), width=2)
for y in range(232, H):
    d.line((0, y, W, y), fill=mix((62, 66, 62), (38, 46, 50), (y - 232) / 24))
sky.quantize(56, dither=Image.Dither.NONE).save(OUT / "sky.png", optimize=True)

# ---------------------------------------------------------------- the atlas of things

SIZE = 1024
atlas = Image.new("RGB", (SIZE, SIZE), (128, 128, 128))
rects = {}
shelf = {"x": 0, "y": 0, "h": 0}


def put(name, img):
    w, h = img.size
    if shelf["x"] + w > SIZE:
        shelf["x"], shelf["y"], shelf["h"] = 0, shelf["y"] + shelf["h"] + 2, 0
    assert shelf["y"] + h <= SIZE, name
    atlas.paste(img, (shelf["x"], shelf["y"]))
    rects[name] = [shelf["x"], shelf["y"], w, h]
    shelf["x"] += w + 2
    shelf["h"] = max(shelf["h"], h)


def plain(w, h, color, amount=0, seed=1, streak=1):
    return grain(Image.new("RGB", (w, h), color), amount, seed, streak)


def text(d, xy, value, size, fill, anchor="la"):
    d.fontmode = "1"
    d.text(xy, value, font=ImageFont.truetype(FONT, size), fill=fill, anchor=anchor)


# Light greys that take a tint from the vertex colours.
def worn():
    img = plain(128, 128, (226, 226, 226), 7, 31, 3)
    d = ImageDraw.Draw(img)
    r = random.Random(32)
    d.rectangle((0, 0, 127, 127), outline=(178, 178, 178))
    d.rectangle((1, 1, 126, 126), outline=(250, 250, 250))
    for _ in range(14):
        x, y = r.randint(4, 120), r.randint(4, 120)
        d.line((x, y, x + r.randint(-14, 14), y + r.randint(-6, 6)), fill=(188, 188, 188))
    return img


def boards():
    img = plain(128, 128, (224, 224, 224), 8, 33, 5)
    d = ImageDraw.Draw(img)
    r = random.Random(34)
    for _ in range(26):
        y = r.randint(0, 127)
        x = r.randint(-20, 110)
        d.line((x, y, x + r.randint(20, 80), y), fill=(186, 186, 186))
    d.rectangle((0, 0, 127, 127), outline=(170, 170, 170))
    return img


def weave():
    img = Image.new("RGB", (64, 64), (216, 216, 216))
    px = img.load()
    for y in range(64):
        for x in range(64):
            v = 232 if (x // 2 + y // 2) % 2 else 200
            px[x, y] = (v, v, v)
    return grain(img, 6, 35)


def leaves():
    img = Image.new("RGB", (64, 64), (206, 206, 206))
    d = ImageDraw.Draw(img)
    d.line((32, 0, 32, 63), fill=(250, 250, 250), width=3)
    for y in range(4, 64, 9):
        d.line((32, y + 6, 4, y - 4), fill=(168, 168, 168))
        d.line((32, y + 6, 60, y - 4), fill=(168, 168, 168))
    return img


put("worn", worn())
put("boards", boards())
put("weave", weave())
put("leaf", leaves())
put("plain", plain(32, 32, (232, 232, 232), 3, 36))
put("glow", Image.new("RGB", (16, 16), (255, 255, 255)))


def icon(name, size, fg, bg=None, scale=None):
    """A pixelarticons drawing from its path, on a 24 unit grid."""
    import re
    svg = (ROOT / "node_modules/pixelarticons/svg" / f"{name}.svg").read_text(encoding="utf8")
    grid = [[0] * 24 for _ in range(24)]
    for path in re.findall(r' d="([^"]+)"', svg):
        polys, x, y, start, cur = [], 0.0, 0.0, None, []
        for cmd, args in re.findall(r"([MmHhVvLlZz])([^MmHhVvLlZz]*)", path):
            nums = [float(n) for n in re.findall(r"-?\d*\.?\d+", args)]
            if cmd in "Zz":
                polys.append(cur)
                cur = []
                x, y = start
                continue
            if cmd in "Hh":
                for n in nums:
                    x = n if cmd == "H" else x + n
                    cur.append((x, y))
            elif cmd in "Vv":
                for n in nums:
                    y = n if cmd == "V" else y + n
                    cur.append((x, y))
            else:
                for k in range(0, len(nums), 2):
                    x, y = (nums[k], nums[k + 1]) if cmd.isupper() else (x + nums[k], y + nums[k + 1])
                    if cmd in "Mm" and k == 0:
                        if cur:
                            polys.append(cur)
                        cur, start = [], (x, y)
                    cur.append((x, y))
        if cur:
            polys.append(cur)
        for gy in range(24):
            for gx in range(24):
                cx, cy, inside = gx + 0.5, gy + 0.5, False
                for poly in polys:
                    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
                        if (y1 > cy) != (y2 > cy) and cx < (x2 - x1) * (cy - y1) / (y2 - y1) + x1:
                            inside = not inside
                if inside:
                    grid[gy][gx] = 1
    img = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    for gy in range(24):
        for gx in range(24):
            if grid[gy][gx]:
                img.putpixel((gx, gy), (*fg, 255))
    img = img.resize((size, size), Image.Resampling.NEAREST)
    if bg is None:
        return img
    back = Image.new("RGB", (size, size), bg)
    back.paste(img, (0, 0), img)
    return back


INK = (18, 22, 34)


def code(w, h, seed, accent):
    img = Image.new("RGB", (w, h), INK)
    d = ImageDraw.Draw(img)
    r = random.Random(seed)
    d.rectangle((0, 0, w, 7), fill=(40, 46, 66))
    d.rectangle((0, 8, 9, h), fill=(28, 32, 48))
    indent = 0
    for y in range(12, h - 3, 5):
        indent = max(0, min(4, indent + r.choice((-1, 0, 0, 1))))
        x = 14 + indent * 6
        for _ in range(r.randint(1, 4)):
            n = r.randint(5, 20)
            d.rectangle((x, y, min(x + n, w - 4), y + 1), fill=r.choice((accent, (226, 228, 236), (120, 214, 190), (255, 170, 96), (132, 146, 190))))
            x += n + 4
            if x > w - 20:
                break
    return img


put("screenCode", code(160, 96, 41, (126, 150, 255)))
put("screenCode2", code(128, 96, 42, (255, 150, 96)))


def agents():
    """A list of agents at work, seen on his second screen."""
    img = Image.new("RGB", (160, 96), (22, 28, 48))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 159, 9), fill=(56, 78, 200))
    for k, (name, share, col) in enumerate((("robot", 1, (120, 220, 170)), ("robot", 0.7, (255, 178, 90)), ("robot", 0.45, (126, 150, 255)), ("robot", 0.2, (236, 120, 120)))):
        y = 14 + k * 20
        d.rectangle((5, y, 154, y + 16), fill=(36, 44, 72))
        i = icon(name, 24, col).resize((14, 14), Image.Resampling.NEAREST)
        img.paste(i, (8, y + 1), i)
        d.rectangle((28, y + 4, 90, y + 5), fill=(220, 226, 240))
        d.rectangle((28, y + 10, 148, y + 12), fill=(20, 24, 40))
        d.rectangle((28, y + 10, 28 + int(120 * share), y + 12), fill=col)
    return img


put("screenAgents", agents())


def documents():
    """Documents waiting for, and given, approval."""
    img = Image.new("RGB", (192, 120), (232, 234, 240))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 191, 12), fill=(48, 72, 200))
    d.rectangle((0, 13, 40, 119), fill=(206, 212, 228))
    for k in range(5):
        d.rectangle((6, 22 + k * 14, 34, 26 + k * 14), fill=(150, 160, 190))
        y = 20 + k * 19
        d.rectangle((46, y, 186, y + 15), fill=(255, 255, 255))
        d.rectangle((52, y + 4, 52 + 60 - k * 6, y + 6), fill=(60, 66, 90))
        d.rectangle((52, y + 9, 52 + 40 + k * 5, y + 10), fill=(160, 166, 186))
        ok = k in (0, 1, 3)
        d.rectangle((154, y + 3, 180, y + 11), fill=(60, 170, 110) if ok else (250, 160, 60))
        if ok:
            d.line((162, y + 7, 165, y + 9), fill=(255, 255, 255), width=1)
            d.line((165, y + 9, 171, y + 4), fill=(255, 255, 255), width=1)
    return img


put("screenDocs", documents())


def figma():
    """One layout at three widths."""
    img = Image.new("RGB", (192, 120), (58, 60, 74))
    d = ImageDraw.Draw(img)
    for x, w, h in ((8, 92, 76), (108, 46, 66), (160, 24, 52)):
        y = 22
        d.rectangle((x, y, x + w, y + h), fill=(240, 240, 244))
        d.rectangle((x, y, x + w, y + 7), fill=(64, 88, 224))
        d.rectangle((x + 4, y + 12, x + w - 4, y + 12 + h // 4), fill=(255, 180, 120))
        cols = 3 if w > 60 else 2 if w > 30 else 1
        cw = (w - 4) // cols
        for c in range(cols):
            d.rectangle((x + 4 + c * cw, y + 20 + h // 4, x + c * cw + cw - 2, y + h - 6), fill=(190, 198, 222))
        d.rectangle((x - 2, y - 2, x + w + 2, y + h + 2), outline=(120, 150, 255))
    return img


put("boardFigma", figma())


def er():
    """An entity relationship drawing on a white board."""
    img = plain(224, 120, (240, 243, 240), 3, 51, 6)
    d = ImageDraw.Draw(img)
    blue, red, green = (44, 66, 180), (206, 62, 52), (40, 130, 90)
    def table(x, y, rows, col):
        d.rectangle((x, y, x + 46, y + 9 + rows * 7), outline=col, width=1)
        d.rectangle((x, y, x + 46, y + 7), fill=col)
        for k in range(rows):
            d.rectangle((x + 4, y + 11 + k * 7, x + 14, y + 12 + k * 7), fill=red if k == 0 else col)
            d.rectangle((x + 18, y + 11 + k * 7, x + 40, y + 12 + k * 7), fill=(120, 126, 140))
    table(12, 12, 4, blue)
    table(90, 8, 3, blue)
    table(90, 66, 5, blue)
    table(166, 34, 4, blue)
    for a in (((58, 26), (90, 18)), ((58, 34), (74, 34), (74, 80), (90, 80)), ((136, 22), (150, 22), (150, 48), (166, 48)), ((136, 88), (152, 88), (152, 60), (166, 60))):
        d.line(a, fill=(60, 64, 76), width=1)
    d.ellipse((160, 76, 218, 108), outline=red, width=2)
    d.line((176, 92, 184, 99), fill=green, width=2)
    d.line((184, 99, 200, 84), fill=green, width=2)
    d.rectangle((14, 84, 60, 86), fill=red)
    d.rectangle((14, 92, 70, 94), fill=(60, 64, 76))
    d.rectangle((14, 100, 52, 102), fill=(60, 64, 76))
    return img


put("boardER", er())


def site_map():
    """A survey map: contours, a river, a grid and pins."""
    img = Image.new("RGB", (192, 128), (206, 214, 176))
    d = ImageDraw.Draw(img)
    for k in range(9):
        pts = [(60 + math.cos(a / 18 * math.pi) * (10 + k * 8) * (1 + 0.16 * math.sin(a * 0.9 + k * 0.3)), 52 + math.sin(a / 18 * math.pi) * (7 + k * 6)) for a in range(37)]
        d.line(pts, fill=(160, 150, 104))
    river = [(x, 92 + math.sin(x / 21) * 12) for x in range(0, 196, 4)]
    d.line(river, fill=(92, 148, 196), width=7)
    d.line([(0, 30), (70, 64), (120, 60), (192, 20)], fill=(240, 236, 220), width=4)
    for x in range(0, 192, 32):
        d.line((x, 0, x, 127), fill=(178, 186, 150))
    for y in range(0, 128, 32):
        d.line((0, y, 191, y), fill=(178, 186, 150))
    for x, y in ((62, 50), (124, 58), (150, 36), (104, 100)):
        d.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(220, 62, 48))
        d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=(255, 255, 255))
    d.rectangle((0, 0, 191, 127), outline=(120, 116, 90), width=2)
    return img


put("map", site_map())


def branches():
    img = Image.new("RGB", (128, 96), (30, 34, 50))
    d = ImageDraw.Draw(img)
    lanes = (20, 44, 68)
    cols = ((120, 150, 255), (255, 160, 92), (110, 214, 170))
    d.line((8, 20, 120, 20), fill=cols[0], width=3)
    d.line([(24, 20), (40, 44), (84, 44), (100, 20)], fill=cols[1], width=3)
    d.line([(44, 44), (56, 68), (90, 68), (104, 44)], fill=cols[2], width=3)
    for x, k in ((24, 0), (60, 0), (100, 0), (44, 1), (70, 1), (60, 2), (82, 2)):
        d.ellipse((x - 5, lanes[k] - 5, x + 5, lanes[k] + 5), fill=(240, 240, 244))
        d.ellipse((x - 3, lanes[k] - 3, x + 3, lanes[k] + 3), fill=cols[k])
    return img


put("screenGit", branches())


def books(seed, w=128):
    img = Image.new("RGB", (w, 48), (40, 28, 30))
    d = ImageDraw.Draw(img)
    r = random.Random(seed)
    x = 1
    while x < w - 5:
        t = r.randint(5, 11)
        h = r.randint(32, 46)
        c = r.choice(((186, 70, 58), (58, 84, 160), (212, 168, 84), (70, 130, 110), (226, 220, 204), (104, 72, 120), (228, 120, 60), (52, 58, 78)))
        d.rectangle((x, 48 - h, x + t - 1, 47), fill=c)
        d.line((x, 48 - h, x, 47), fill=mix(c, (255, 255, 255), 0.3))
        d.rectangle((x + 1, 54 - h, x + t - 2, 56 - h), fill=mix(c, (255, 240, 200), 0.6))
        x += t + (0 if r.random() < 0.9 else 4)
    return img


put("books1", books(61))
put("books2", books(62))


def poster(kind):
    img = Image.new("RGB", (72, 100), (240, 232, 214))
    d = ImageDraw.Draw(img)
    if kind == 0:  # a rocket path: ship small
        d.rectangle((0, 0, 71, 99), fill=(36, 44, 104))
        d.ellipse((38, 10, 64, 36), fill=(255, 196, 110))
        for k in range(2, 7):
            d.rectangle((8 + k * 7, 88 - k * 9, 12 + k * 7, 92 - k * 9), fill=(240, 240, 250))
        text(d, (36, 84), "SHIP IT", 20, (255, 255, 255), "mm")
    elif kind == 1:  # elephant and goldfish
        d.rectangle((0, 0, 71, 99), fill=(244, 222, 186))
        d.ellipse((12, 22, 50, 54), fill=(128, 138, 160))
        d.ellipse((38, 18, 60, 42), fill=(140, 150, 172))
        d.line([(56, 34), (62, 48), (58, 58)], fill=(140, 150, 172), width=5)
        for x in (16, 26, 38):
            d.rectangle((x, 48, x + 6, 62), fill=(118, 128, 150))
        d.rectangle((46, 24, 48, 26), fill=INK)
        d.ellipse((14, 70, 40, 86), fill=(250, 126, 44))
        d.polygon([(38, 78), (52, 68), (52, 88)], fill=(250, 126, 44))
        d.rectangle((18, 75, 20, 77), fill=INK)
    else:  # red, green, refactor
        d.rectangle((0, 0, 71, 99), fill=(232, 236, 232))
        for k, c in enumerate(((214, 60, 54), (62, 164, 98), (70, 96, 220))):
            d.ellipse((22, 10 + k * 28, 48, 36 + k * 28), fill=c)
            d.ellipse((27, 14 + k * 28, 33, 20 + k * 28), fill=mix(c, (255, 255, 255), 0.6))
    d.rectangle((0, 0, 71, 99), outline=(250, 246, 236), width=2)
    return img


for k in range(3):
    put(f"poster{k}", poster(k))


def sign(value, w, h, bg, fg, size, pix=None):
    img = Image.new("RGB", (w, h), bg)
    d = ImageDraw.Draw(img)
    d.rectangle((1, 1, w - 2, h - 2), outline=fg)
    x = w // 2
    if pix:
        i = icon(pix, 24, fg)
        img.paste(i, (6, (h - 24) // 2), i)
        x = (w + 30) // 2
    text(d, (x, h // 2), value, size, fg, "mm")
    return img


for k, (name, pix) in enumerate((("PLAN", "lightbulb"), ("BUILD", "code"), ("TEST", "test-tube"), ("CHECK", "eye"), ("PROOF", "clipboard-note"), ("SHIP", "truck"))):
    put(f"sign{k}", sign(name, 112, 34, (28, 32, 48), (255, 196, 96), 25, pix))


def hazard():
    img = Image.new("RGB", (64, 16), (244, 178, 52))
    d = ImageDraw.Draw(img)
    for x in range(-16, 80, 16):
        d.polygon([(x, 15), (x + 8, 15), (x + 16, 0), (x + 8, 0)], fill=(36, 34, 40))
    return img


put("hazard", hazard())


def rug():
    img = Image.new("RGB", (160, 96), (120, 44, 56))
    d = ImageDraw.Draw(img)
    for k, c in enumerate(((226, 176, 104), (120, 44, 56), (52, 66, 120), (226, 176, 104), (150, 58, 62))):
        d.rectangle((3 + k * 5, 3 + k * 5, 156 - k * 5, 92 - k * 5), fill=c)
    for x in range(40, 124, 16):
        d.polygon([(x, 48), (x + 8, 38), (x + 16, 48), (x + 8, 58)], fill=(226, 176, 104))
        d.polygon([(x + 4, 48), (x + 8, 43), (x + 12, 48), (x + 8, 53)], fill=(52, 66, 120))
    return grain(img, 8, 71)


put("rug", rug())


def certificate():
    img = Image.new("RGB", (128, 92), (246, 238, 214))
    d = ImageDraw.Draw(img)
    d.rectangle((3, 3, 124, 88), outline=(176, 128, 60), width=2)
    d.rectangle((8, 8, 119, 83), outline=(206, 170, 104))
    d.rectangle((36, 16, 92, 20), fill=(90, 46, 50))
    for k, w in enumerate((70, 84, 60)):
        d.rectangle((64 - w // 2, 32 + k * 9, 64 + w // 2, 33 + k * 9), fill=(130, 110, 90))
    d.ellipse((54, 60, 74, 80), fill=(200, 60, 48))
    d.ellipse((58, 64, 70, 76), fill=(240, 180, 90))
    return img


put("certificate", certificate())


PROJECTS = (("search", (58, 74, 168), (255, 214, 120)), ("receipt", (176, 62, 52), (255, 236, 210)), ("target", (40, 44, 60), (250, 92, 84)), ("user", (64, 124, 116), (238, 246, 230)), ("shopping-cart", (224, 132, 44), (40, 32, 44)), ("layout", (108, 72, 140), (240, 224, 255)))
for k, (pix, bg, fg) in enumerate(PROJECTS):
    img = Image.new("RGB", (64, 84), bg)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 63, 11), fill=mix(bg, (0, 0, 0), 0.45))
    d.rectangle((4, 4, 30, 7), fill=fg)
    i = icon(pix, 48, fg)
    img.paste(i, (8, 20), i)
    d.rectangle((4, 74, 60, 79), fill=mix(bg, (0, 0, 0), 0.3))
    d.rectangle((4, 74, 24 + k * 5, 79), fill=fg)
    put(f"case{k}", img)
    big = Image.new("RGB", (128, 96), mix(bg, (10, 12, 24), 0.55))
    d = ImageDraw.Draw(big)
    for y in range(0, 96, 4):
        d.line((0, y, 127, y), fill=mix(bg, (10, 12, 24), 0.68))
    i = icon(pix, 72, fg)
    big.paste(i, (28, 10), i)
    d.rectangle((20, 86, 108, 88), fill=fg)
    put(f"tv{k}", big)


def drawers():
    img = plain(96, 128, (216, 216, 216), 5, 81, 4)
    d = ImageDraw.Draw(img)
    for y in range(4):
        for x in range(3):
            a, b = x * 32, y * 32
            d.rectangle((a + 2, b + 2, a + 29, b + 29), outline=(140, 140, 140))
            d.line((a + 3, b + 3, a + 28, b + 3), fill=(255, 255, 255))
            d.rectangle((a + 9, b + 7, a + 22, b + 14), fill=(250, 246, 228))
            d.rectangle((a + 11, b + 10, a + 20, b + 10), fill=(90, 90, 100))
            d.rectangle((a + 13, b + 20, a + 18, b + 23), fill=(110, 96, 70))
    return img


put("drawers", drawers())


def sockets():
    img = plain(128, 96, (60, 66, 84), 3, 82, 3)
    d = ImageDraw.Draw(img)
    for y in range(4):
        for x in range(6):
            a, b = 6 + x * 20, 6 + y * 22
            d.rectangle((a, b, a + 14, b + 12), fill=(20, 22, 32))
            d.rectangle((a + 3, b + 3, a + 11, b + 9), fill=(70, 78, 104))
            d.rectangle((a, b + 14, a + 4, b + 16), fill=((110, 220, 150), (250, 176, 80))[(x * 3 + y) % 4 == 0])
    return img


put("sockets", sockets())


def scope():
    img = Image.new("RGB", (96, 72), (16, 40, 40))
    d = ImageDraw.Draw(img)
    for x in range(0, 96, 12):
        d.line((x, 0, x, 71), fill=(28, 66, 62))
    for y in range(0, 72, 12):
        d.line((0, y, 95, y), fill=(28, 66, 62))
    d.line([(x, 36 - (20 if x % 32 < 16 else -16)) for x in range(96)], fill=(130, 250, 180), width=2)
    return img


put("screenScope", scope())


def pegboard():
    img = plain(128, 128, (196, 152, 106), 5, 83, 2)
    d = ImageDraw.Draw(img)
    for y in range(8, 128, 16):
        for x in range(8, 128, 16):
            d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=(96, 66, 44))
    return img


put("pegboard", pegboard())


def keyboard():
    img = Image.new("RGB", (96, 32), (196, 196, 204))
    d = ImageDraw.Draw(img)
    for y in range(4):
        for x in range(13):
            c = (240, 98, 34) if (x, y) in ((12, 1), (0, 0)) else (238, 238, 242)
            d.rectangle((3 + x * 7, 3 + y * 7, 8 + x * 7, 8 + y * 7), fill=c)
    return img


put("keyboard", keyboard())

SKILL_ICONS = (("cpu", (58, 84, 220)), ("code", (224, 92, 44)), ("monitor", (40, 140, 120)), ("server", (150, 84, 170)), ("git-merge", (206, 156, 48)))
for k, (pix, bg) in enumerate(SKILL_ICONS):
    img = Image.new("RGB", (48, 48), bg)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 47, 47), outline=mix(bg, (255, 255, 255), 0.5), width=2)
    i = icon(pix, 24, (255, 255, 255)).resize((36, 36), Image.Resampling.NEAREST)
    img.paste(i, (6, 6), i)
    put(f"skill{k}", img)


def crate():
    img = plain(64, 64, (206, 158, 100), 7, 84, 4)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 63, 63), outline=(120, 82, 50), width=3)
    d.rectangle((3, 3, 60, 60), outline=(236, 196, 138))
    d.line((0, 31, 63, 31), fill=(150, 106, 66))
    d.rectangle((24, 0, 39, 63), fill=(226, 196, 146))
    return img


put("crate", crate())


def label(fg, pix):
    img = Image.new("RGB", (48, 48), (246, 242, 230))
    d = ImageDraw.Draw(img)
    i = icon(pix, 48, fg)
    img.paste(i, (0, 0), i)
    d.rectangle((0, 0, 47, 47), outline=fg, width=2)
    return img


put("labelOpen", label((58, 84, 220), "file-text"))
put("labelBack", label((214, 60, 54), "undo"))
put("labelDone", label((40, 150, 92), "check"))

# ---- the robots' faces: two pixel screens that share one drawing each

def eye(kind):
    img = Image.new("RGB", (32, 32), (14, 20, 34))
    d = ImageDraw.Draw(img)
    c, hi = (126, 226, 255), (232, 252, 255)
    if kind == "open":
        d.ellipse((5, 5, 26, 26), fill=c)
        d.ellipse((11, 11, 21, 21), fill=(20, 40, 66))
        d.rectangle((9, 8, 13, 12), fill=hi)
    elif kind == "focus":
        d.ellipse((5, 5, 26, 26), fill=c)
        d.rectangle((0, 0, 31, 11), fill=(14, 20, 34))
        d.rectangle((0, 23, 31, 31), fill=(14, 20, 34))
        d.rectangle((12, 13, 20, 20), fill=(20, 40, 66))
    elif kind == "happy":
        d.arc((4, 7, 27, 32), 180, 360, fill=(140, 255, 190), width=6)
    elif kind == "sad":
        d.ellipse((6, 8, 25, 27), fill=(255, 190, 96))
        d.polygon([(0, 0), (31, 0), (31, 16), (0, 6)], fill=(14, 20, 34))
        d.rectangle((13, 15, 20, 22), fill=(70, 36, 20))
    elif kind == "surprise":
        d.ellipse((2, 2, 29, 29), fill=hi)
        d.ellipse((12, 12, 19, 19), fill=(20, 40, 66))
    elif kind == "sleep":
        d.rectangle((5, 16, 26, 19), fill=(90, 130, 170))
    elif kind == "think":
        d.ellipse((5, 5, 26, 26), fill=c)
        d.ellipse((13, 5, 22, 14), fill=(20, 40, 66))
        d.rectangle((9, 15, 12, 18), fill=hi)
    elif kind == "blink":
        d.rectangle((4, 14, 27, 18), fill=c)
    return img


for kind in ("open", "focus", "happy", "sad", "surprise", "sleep", "think", "blink"):
    put("eye-" + kind, eye(kind))


def tread():
    img = Image.new("RGB", (64, 32), (46, 46, 54))
    d = ImageDraw.Draw(img)
    for x in range(0, 64, 8):
        d.rectangle((x, 0, x + 4, 31), fill=(74, 74, 84))
        d.line((x, 0, x, 31), fill=(112, 112, 122))
    return img


put("tread", tread())


def hull():
    """A dented, painted panel for the robots. Tinted per robot."""
    img = plain(96, 96, (236, 236, 236), 6, 91, 2)
    d = ImageDraw.Draw(img)
    r = random.Random(92)
    d.rectangle((0, 0, 95, 95), outline=(150, 150, 150), width=2)
    d.rectangle((3, 3, 92, 92), outline=(255, 255, 255))
    for x, y in ((7, 7), (86, 7), (7, 86), (86, 86)):
        d.rectangle((x, y, x + 3, y + 3), fill=(140, 140, 140))
    for _ in range(12):
        x, y = r.randint(6, 88), r.choice((r.randint(4, 10), r.randint(70, 90)))
        d.rectangle((x, y, x + r.randint(2, 9), y + r.randint(1, 3)), fill=(176, 150, 128))
    return img


put("hull", hull())


def vent():
    img = plain(48, 32, (120, 124, 136), 3, 93)
    d = ImageDraw.Draw(img)
    for y in range(3, 32, 6):
        d.rectangle((3, y, 44, y + 2), fill=(44, 46, 58))
    return img


put("vent", vent())
for k, (pix, bg) in enumerate((("lightbulb", (250, 176, 60)), ("code", (64, 92, 226)), ("test-tube", (50, 160, 120)), ("eye", (206, 72, 64)), ("clipboard-note", (140, 92, 190)))):
    put(f"badge{k}", icon(pix, 48, (255, 255, 255), bg))

print("atlas used to row", shelf["y"] + shelf["h"])
atlas = atlas.crop((0, 0, SIZE, SIZE))
atlas.quantize(200, dither=Image.Dither.NONE).save(OUT / "atlas.png", optimize=True)
(OUT / "atlas.json").write_text(json.dumps({"size": SIZE, "rects": rects}))
for f in sorted(OUT.glob("*.png")):
    print(f.name, f.stat().st_size)
