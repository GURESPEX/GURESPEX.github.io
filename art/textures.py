"""Paint the one texture page the models share, plus the floor tile. Planned at 256x256, saved at twice that.

    python art/textures.py <portrait.png>

The portrait stays where it is. Only a 64x84 pixel, 15-bit copy of the face
ends up in the page.
"""
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public" / "world"
random.seed(1997)

FOG = (197, 197, 206)
PLASTIC = (206, 206, 212)
PLASTIC_LO = (165, 165, 181)
PLASTIC_HI = (230, 230, 235)
INK = (24, 25, 33)
STEEL = (90, 90, 107)
STEEL_LO = (62, 64, 78)
COBALT = (41, 57, 206)
COBALT_HI = (120, 140, 255)
ORANGE = (240, 89, 30)

FONT = {
    "A": "010101111101101", "B": "110101110101110", "C": "011100100100011",
    "D": "110101101101110", "E": "111100110100111", "G": "011100101101011",
    "H": "101101111101101", "I": "111010010010111", "K": "101101110101101",
    "N": "110101101101101", "O": "010101101101010", "P": "110101110100100",
    "R": "110101110101101", "S": "011100010001110", "T": "111010010010010",
    "U": "101101101101111", "V": "101101101101010",
    "0": "111101101101111", "1": "010110010010111", "2": "110001010100111",
    "3": "110001010001110", "4": "101101111001001", " ": "0" * 15,
}

# Three columns cannot tell a W from an N or a V from a U, so these have five.
WIDE = {"V": "1000110001100010101000100", "W": "1000110001101011010101010"}

# Five by seven for the signs, which are read from across the floor.
SIGN = {
    "R": "11110100011000111110101001001010001", "E": "11111100001000011110100001000011111",
    "V": "10001100011000110001100010101000100", "I": "01110001000010000100001000010001110",
    "W": "10001100011000110101101011101110001", "S": "01111100001000001110000010000111110",
    "H": "10001100011000111111100011000110001", "P": "11110100011000111110100001000010000",
}

page = Image.new("RGB", (256, 256), FOG)
draw = ImageDraw.Draw(page)


def rect(x, y, w, h, color):
    draw.rectangle((x, y, x + w - 1, y + h - 1), fill=color)


def noise(x, y, w, h, amount):
    px = page.load()
    for j in range(y, y + h):
        for i in range(x, x + w):
            d = random.randint(-amount, amount)
            px[i, j] = tuple(max(0, min(255, c + d)) for c in px[i, j])


def text(x, y, value, color, scale=1):
    for ch in value:
        if ch in WIDE:
            for k, bit in enumerate(WIDE[ch]):
                if bit == "1":
                    rect(x + (k % 5) * scale, y + (k // 5) * scale, scale, scale, color)
            x += 6 * scale
            continue
        for k, bit in enumerate(FONT[ch]):
            if bit == "1":
                rect(x + (k % 3) * scale, y + (k // 3) * scale, scale, scale, color)
        x += 4 * scale


def bevel(x, y, w, h, base, hi, lo):
    rect(x, y, w, h, base)
    rect(x, y, w, 1, hi)
    rect(x, y, 1, h, hi)
    rect(x, y + h - 1, w, 1, lo)
    rect(x + w - 1, y, 1, h, lo)


def face(portrait):
    """Crop the head, then stretch each row's edge over the backdrop."""
    crop = portrait.crop((322, 60, 942, 874)).resize((64, 84), Image.LANCZOS)
    px = crop.load()
    for y in range(84):
        def is_backdrop(c):
            r, g, b = c
            return min(c) > 95 and b >= r - 6

        solid = [x for x in range(64) if not is_backdrop(px[x, y])]
        if not solid:
            for x in range(64):
                px[x, y] = (34, 31, 32)
            continue
        # Step in from the outline, so the blend with the backdrop is dropped.
        inset = 4 if y < 42 else 7
        left = min(solid[0] + inset, 31)
        right = max(solid[-1] - inset, 32)
        for x in range(64):
            if x < left:
                px[x, y] = px[left, y]
            elif x > right:
                px[x, y] = px[right, y]
    return crop


def main():
    portrait = Image.open(sys.argv[1]).convert("RGB")
    page.paste(face(portrait), (0, 0))
    page.paste(portrait.crop((400, 230, 560, 390)).resize((32, 32), Image.LANCZOS), (64, 0))
    page.paste(portrait.crop((560, 860, 700, 1000)).resize((16, 16), Image.LANCZOS), (96, 0))
    page.paste(portrait.crop((420, 1090, 840, 1254)).resize((32, 48), Image.LANCZOS), (64, 32))

    # Trousers and shoes are not in the portrait.
    rect(96, 16, 32, 48, (58, 60, 74))
    for x in (99, 111, 112, 124):
        rect(x, 16, 1, 48, (47, 49, 61))
    noise(96, 16, 32, 48, 4)
    bevel(112, 0, 16, 16, (222, 222, 226), PLASTIC_HI, PLASTIC_LO)
    rect(112, 11, 16, 5, (150, 151, 162))
    rect(96, 64, 16, 16, (20, 20, 25))
    rect(96, 66, 16, 1, (74, 75, 88))

    # Unit: shell, face, side.
    bevel(128, 0, 32, 32, PLASTIC, PLASTIC_HI, PLASTIC_LO)
    rect(128, 21, 32, 1, PLASTIC_LO)
    for x in (131, 156):
        rect(x, 3, 1, 1, STEEL)
        rect(x, 28, 1, 1, STEEL)
    bevel(160, 0, 32, 32, PLASTIC, PLASTIC_HI, PLASTIC_LO)
    rect(163, 4, 26, 17, INK)
    rect(168, 8, 4, 8, COBALT_HI)
    rect(180, 8, 4, 8, COBALT_HI)
    rect(164, 24, 12, 4, COBALT)
    rect(184, 24, 4, 4, INK)
    bevel(192, 0, 32, 32, PLASTIC, PLASTIC_HI, PLASTIC_LO)
    rect(192, 12, 32, 6, COBALT)
    for y in (22, 24, 26):
        rect(198, y, 20, 1, STEEL)
    bevel(224, 0, 16, 16, STEEL, (128, 131, 146), STEEL_LO)

    # Job crate, before and after review.
    for x, color in ((128, COBALT), (160, ORANGE)):
        bevel(x, 32, 32, 32, PLASTIC_HI, (246, 246, 248), PLASTIC_LO)
        rect(x + 3, 35, 26, 26, color)
        rect(x + 14, 32, 4, 32, PLASTIC_HI)
    rect(128 + 9, 44, 14, 8, PLASTIC_HI)
    for i in range(3):
        rect(139, 45 + i * 2, 10 - i * 3, 1, INK)
    rect(160 + 7, 40, 18, 16, PLASTIC_HI)
    for i, (dx, dy) in enumerate(((10, 48), (11, 49), (12, 50), (13, 51), (14, 50), (15, 49), (16, 48), (17, 47), (18, 46), (19, 45), (20, 44))):
        rect(160 + dx, dy, 2, 2, INK)

    # Server rack.
    rect(0, 96, 48, 96, (44, 46, 57))
    for i in range(11):
        y = 100 + i * 8
        bevel(3, y, 42, 7, (64, 67, 81), (92, 95, 110), (40, 42, 52))
        for k in range(7):
            rect(6 + k * 3, y + 2, 2, 3, (38, 40, 50))
        rect(31, y + 3, 2, 2, COBALT_HI if i % 3 else ORANGE)
        rect(35, y + 3, 2, 2, COBALT_HI if i % 2 else STEEL_LO)
        rect(39, y + 3, 2, 2, STEEL_LO)
    rect(48, 96, 16, 96, (54, 56, 69))
    for y in range(100, 190, 6):
        rect(51, y, 10, 2, (42, 44, 55))

    # CRT screen, shell and keyboard.
    rect(64, 96, 48, 36, (20, 24, 60))
    rng = random.Random(7)
    for row in range(8):
        x = 68 + rng.choice((0, 0, 3, 6))
        for _ in range(rng.randint(1, 4)):
            w = rng.randint(3, 10)
            if x + w > 108:
                break
            rect(x, 100 + row * 4, w, 2, rng.choice((COBALT_HI, (200, 206, 255), (86, 100, 220))))
            x += w + 2
    rect(68, 128, 3, 2, ORANGE)
    bevel(112, 96, 32, 32, (196, 196, 203), PLASTIC_HI, PLASTIC_LO)
    for y in (102, 105, 108, 111):
        rect(118, y, 20, 1, PLASTIC_LO)
    bevel(144, 96, 48, 16, PLASTIC, PLASTIC_HI, PLASTIC_LO)
    for r in range(4):
        for c in range(14):
            rect(146 + c * 3 + (r % 2), 98 + r * 3, 2, 2, (120, 122, 136))

    # Desk, metal, signs, shutter, belt.
    rect(64, 144, 32, 32, (222, 222, 226))
    noise(64, 144, 32, 32, 3)
    bevel(96, 144, 32, 32, STEEL, (128, 131, 146), STEEL_LO)
    bevel(128, 144, 64, 16, ORANGE, (255, 140, 90), (180, 58, 14))
    bevel(128, 160, 64, 16, ORANGE, (255, 140, 90), (180, 58, 14))
    for i in range(8):
        bevel(192, 64 + i * 8, 64, 8, (181, 181, 189), PLASTIC_HI, (132, 132, 148))
    rect(192, 128, 32, 32, (52, 54, 66))
    for y in range(128, 160, 8):
        rect(192, y, 32, 2, (78, 81, 96))
    bevel(224, 128, 32, 32, (214, 214, 219), PLASTIC_HI, PLASTIC_LO)
    rect(224, 150, 32, 4, ORANGE)

    # A glint on each lens, so the glasses still read when the head tips into its own shade.
    for x in (16, 43):
        rect(x + 2, 43, 4, 1, (156, 164, 197))
        rect(x, 44, 4, 1, (156, 164, 197))
        rect(x, 45, 2, 1, (107, 115, 148))

    # 15-bit color, five bits a channel, as the console stored it.
    def quantize(image):
        return image.point(lambda v: round(round(v / 255 * 31) * 255 / 31))

    # The page doubles, so the words on the signs get twice the detail.
    double = page.resize((512, 512), Image.NEAREST)
    letters = ImageDraw.Draw(double)
    for word, y in (("REVIEW", 288), ("SHIP", 320)):
        x = 256 + (128 - len(word) * 18 + 3) // 2
        for ch in word:
            for k, bit in enumerate(SIGN[ch]):
                if bit == "1":
                    left, top = x + k % 5 * 3, y + 6 + k // 5 * 3
                    letters.rectangle((left, top, left + 2, top + 2), fill=INK)
            x += 18

    OUT.mkdir(parents=True, exist_ok=True)
    quantize(double).save(OUT / "page.png", optimize=True)

    tile = Image.new("RGB", (64, 64), (181, 181, 189))
    t = ImageDraw.Draw(tile)
    for x in (0, 32):
        for y in (0, 32):
            # Whole 15-bit steps, or the grey turns green and purple.
            base = (189, 189, 197) if (x + y) % 64 else (181, 181, 189)
            t.rectangle((x, y, x + 31, y + 31), fill=base)
            t.rectangle((x, y, x + 31, y), fill=(165, 165, 173))
            t.rectangle((x, y, x, y + 31), fill=(165, 165, 173))
    for _ in range(70):
        x, y = random.randrange(64), random.randrange(64)
        t.point((x, y), fill=(173, 173, 181))
    quantize(tile).save(OUT / "floor.png", optimize=True)


main()
