"""Build the hall he walks through, bake its lamp light into the corners, and pack it.

    blender -b --factory-startup --python-exit-code 1 --python art/room.py -- <work folder> [quick] [look]

x runs along the hall, the visitor looks at -z (three.js axes). Positions shared
with the page come from src/world/hall.json. Reads <work>/atlas.json, writes
<work>/room.bin. With "look" it also renders pictures of every stop.
"""
import json
import math
import os
import random
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from pack import Pack, gather  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:]
WORK, QUICK, LOOK = ARGS[0], "quick" in ARGS, "look" in ARGS
ATLAS = json.load(open(os.path.join(WORK, "atlas.json"), encoding="utf8"))
HALL = json.load(open(os.path.join(HERE, "..", "src", "world", "hall.json"), encoding="utf8"))
STOP, LINE = HALL["stops"], HALL["line"]
START = time.time()
random.seed(7)
HEIGHT = 3.5
BACK = -2.6
NEAR = 3.4

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def rgb(r, g, b):
    return (r / 255, g / 255, b / 255)


WOOD, DARKWOOD, PALE = rgb(190, 132, 84), rgb(112, 70, 50), rgb(226, 190, 140)
WHITE, BONE, GREY, DARK, INK = rgb(244, 242, 236), rgb(222, 212, 190), rgb(150, 154, 168), rgb(66, 68, 84), rgb(36, 38, 52)
COBALT, ORANGE, RED, GREEN, YELLOW, TEAL, PLUM = rgb(58, 84, 224), rgb(244, 112, 44), rgb(206, 62, 54), rgb(64, 160, 104), rgb(250, 190, 70), rgb(62, 132, 130), rgb(116, 72, 134)
LEAF, LEAFDARK, STEEL, BRASS = rgb(84, 156, 82), rgb(50, 110, 70), rgb(190, 196, 208), rgb(212, 164, 84)
LAMP = (1.0, 0.72, 0.42)


class Part:
    """Triangles and quads with a texture place, a tint and how much of it shines by itself."""

    def __init__(self):
        self.v, self.f, self.uv, self.tint, self.glow = [], [], [], [], []

    def face(self, points, uvs, tint=WHITE, glow=0.0):
        k = len(self.v)
        self.v += [tuple(p) for p in points]
        self.f.append(tuple(range(k, k + len(points))))
        self.uv += uvs
        self.tint += [tint] * len(points)
        self.glow += [glow] * len(points)


PARTS = {}  # name -> Part, all drawn with the atlas
TILES = {}  # tile name -> Part


def part(name="static"):
    return PARTS.setdefault(name, Part())


def spot(name, crop=None):
    """Texture corners of an atlas picture: bottom left, bottom right, top right, top left."""
    x, y, w, h = ATLAS["rects"][name]
    size = ATLAS["size"]
    if crop:  # a share of the picture, so small things do not get a whole board squeezed on them
        cx, cy = min(1, crop[0]), min(1, crop[1])
        ox, oy = random.random() * (1 - cx) * w, random.random() * (1 - cy) * h
        x, y, w, h = x + ox, y + oy, w * cx, h * cy
    a, b, c, d = (x + 0.02) / size, (y + 0.02) / size, (x + w - 0.02) / size, (y + h - 0.02) / size
    return [(a, 1 - d), (c, 1 - d), (c, 1 - b), (a, 1 - b)]


def quad(points, tex="plain", tint=WHITE, glow=0.0, to="static", whole=True):
    size = ((Vector(points[1]) - Vector(points[0])).length, (Vector(points[3]) - Vector(points[0])).length)
    part(to).face(points, spot(tex, None if whole else size), tint, glow)


class Frame:
    """A place and a turn, so furniture is drawn around its own feet."""

    def __init__(self, x=0, y=0, z=0, turn=0, to="static"):
        self.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Y")
        self.to = to

    def at(self, x, y, z, turn=0, tilt=0, roll=0):
        other = Frame(to=self.to)
        other.m = self.m @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Y") @ Matrix.Rotation(tilt, 4, "X") @ Matrix.Rotation(roll, 4, "Z")
        return other

    def p(self, x, y, z):
        return self.m @ Vector((x, y, z))

    def quad(self, pts, tex="plain", tint=WHITE, glow=0.0, whole=True):
        quad([self.p(*q) for q in pts], tex, tint, glow, self.to, whole)

    def box(self, w, h, d, at=(0, 0, 0), tex="worn", tint=WHITE, front=None, glow=0.0, top=None, skip="", taper=1.0, whole=False, fglow=None):
        """Sits on at, centred in x and z. front: a picture for the side facing the visitor."""
        x, y, z = at
        a, b = w / 2, d / 2
        ta, tb = a * taper, b * taper
        lo = [(x - a, y, z + b), (x + a, y, z + b), (x + a, y, z - b), (x - a, y, z - b)]
        hi = [(x - ta, y + h, z + tb), (x + ta, y + h, z + tb), (x + ta, y + h, z - tb), (x - ta, y + h, z - tb)]
        sides = {"f": (0, 1), "r": (1, 2), "b": (2, 3), "l": (3, 0)}
        for name, (i, j) in sides.items():
            if name in skip:
                continue
            pts = [lo[i], lo[j], hi[j], hi[i]]
            if name == "f" and front:
                self.quad(pts, front, WHITE, glow if fglow is None else fglow)
            else:
                self.quad(pts, tex, tint, glow, whole)
        if "t" not in skip:
            self.quad([hi[0], hi[1], hi[2], hi[3]], top or tex, tint if not top else WHITE, glow, whole or bool(top))
        if "u" not in skip and y > 0.02:
            self.quad([lo[3], lo[2], lo[1], lo[0]], tex, tint, glow, whole)

    def rod(self, r, h, at=(0, 0, 0), tex="plain", tint=WHITE, sides=8, r2=None, glow=0.0, cap=True, axis="y"):
        """A cylinder or a cone standing on at."""
        x, y, z = at
        r2 = r if r2 is None else r2
        ring = lambda rad, up: [(math.cos(2 * math.pi * k / sides) * rad, up, -math.sin(2 * math.pi * k / sides) * rad) for k in range(sides)]
        turn = {"y": lambda q: q, "x": lambda q: (q[1], q[0], -q[2]), "z": lambda q: (q[0], -q[2], q[1])}[axis]
        move = lambda q: tuple(a + b for a, b in zip(turn(q), (x, y, z)))
        lo, hi = [move(q) for q in ring(r, 0)], [move(q) for q in ring(r2, h)]
        for k in range(sides):
            j = (k + 1) % sides
            pts = [lo[k], lo[j], hi[j], hi[k]]
            if r2 < 1e-4:
                part(self.to).face([self.p(*q) for q in pts[:3]], spot(tex)[:3], tint, glow)
            else:
                self.quad(pts, tex, tint, glow, False)
        if cap and r2 > 1e-4:
            uv = spot(tex)
            part(self.to).face([self.p(*q) for q in hi], [uv[0]] * sides, tint, glow)
        if cap and y > 0.02:
            uv = spot(tex)
            part(self.to).face([self.p(*q) for q in reversed(lo)], [uv[0]] * sides, tint, glow)

    def ball(self, r, at=(0, 0, 0), tint=WHITE, sides=8, rings=5, squash=1.0, tex="plain", glow=0.0):
        x, y, z = at
        pt = lambda i, j: (x + math.sin(math.pi * i / rings) * math.cos(2 * math.pi * j / sides) * r, y + math.cos(math.pi * i / rings) * r * squash, z - math.sin(math.pi * i / rings) * math.sin(2 * math.pi * j / sides) * r)
        for i in range(rings):
            for j in range(sides):
                a, b, c, d = pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), pt(i, j)
                if i == 0:
                    part(self.to).face([self.p(*q) for q in (a, b, c)], spot(tex)[:3], tint, glow)
                elif i == rings - 1:
                    part(self.to).face([self.p(*q) for q in (a, c, d)], spot(tex)[:3], tint, glow)
                else:
                    self.quad([a, b, c, d], tex, tint, glow, False)

    def cable(self, points, r=0.012, tint=INK, sides=4):
        pts = [Vector(p) for p in points]
        # A sagging line through the points.
        path = []
        for a, b in zip(pts, pts[1:]):
            for k in range(6):
                t = k / 6
                p = a.lerp(b, t)
                p.y -= math.sin(t * math.pi) * (a - b).length * 0.09
                path.append(p)
        path.append(pts[-1])
        rings = []
        for i, p in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            s = t.cross(Vector((0, 1, 0.01))).normalized()
            u = s.cross(t)
            rings.append([p + s * math.cos(2 * math.pi * k / sides) * r + u * math.sin(2 * math.pi * k / sides) * r for k in range(sides)])
        for a, b in zip(rings, rings[1:]):
            for k in range(sides):
                j = (k + 1) % sides
                self.quad([a[k], a[j], b[j], b[k]], "plain", tint)


LAMPS = []  # position, colour, strength: also read by the page for whatever moves


def lamp(x, y, z, strength=34, color=LAMP, radius=0.07):
    LAMPS.append((x, y, z, strength, color, radius))


# ---------------------------------------------------------------- walls and floors that repeat

def sheet(tile, origin, right, up, w, h, step=0.5, scale=2.0, tint=WHITE, holes=(), vscale=None, grade=None):
    """A flat wall cut into squares, so the baked light has corners to live on. holes: x0, x1, y0, y1."""
    p = TILES.setdefault(tile, Part())
    o, r, u = Vector(origin), Vector(right), Vector(up)
    xs = sorted({round(min(w, k * step), 4) for k in range(int(math.ceil(w / step)) + 1)} | {v for q in holes for v in q[:2]})
    ys = sorted({round(min(h, k * step), 4) for k in range(int(math.ceil(h / step)) + 1)} | {v for q in holes for v in q[2:]})
    base = (o.x if abs(r.x) > 0.5 else -o.z, o.y if abs(u.y) > 0.5 else -o.z)
    vs = vscale or scale
    for x0, x1 in zip(xs, xs[1:]):
        for y0, y1 in zip(ys, ys[1:]):
            if x1 - x0 < 1e-4 or y1 - y0 < 1e-4:
                continue
            mx, my = (x0 + x1) / 2, (y0 + y1) / 2
            if any(a < mx < b and c < my < d for a, b, c, d in holes):
                continue
            pts = [o + r * a + u * b for a, b in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
            uv = [((base[0] + a) / scale, (base[1] + b) / vs) for a, b in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
            p.face(pts, uv, tint)


def window(x0, x1, y0, y1, panes=(3, 2), frame=DARKWOOD):
    """The frame of a hole in the back wall, with a deep sill and the evening behind it."""
    f = Frame(0, 0, BACK)
    w, h = x1 - x0, y1 - y0
    t, deep = 0.07, 0.22
    for x in (x0, x1):
        f.box(t, h + t, deep, (x, y0 - t / 2, -0.06), "boards", frame)
    for y in (y0 - t / 2, y1 - t / 2):
        f.box(w, t, deep, ((x0 + x1) / 2, y, -0.06), "boards", frame)
    f.box(w + 0.3, 0.05, 0.34, ((x0 + x1) / 2, y0 - 0.08, 0.02), "boards", frame)
    for k in range(1, panes[0]):
        f.box(0.035, h, 0.05, (x0 + w * k / panes[0], y0, -0.08), "boards", frame)
    for k in range(1, panes[1]):
        f.box(w, 0.035, 0.05, ((x0 + x1) / 2, y0 + h * k / panes[1], -0.08), "boards", frame)


BAYS = HALL["bays"]
WALLS = ["brick", "panel", "plaster", "tile", "metal", "concrete", "panel", "brick", "plaster"]
TINTS = [WHITE, WHITE, rgb(232, 196, 150), WHITE, rgb(214, 220, 232), rgb(206, 208, 224), rgb(190, 150, 214), rgb(250, 226, 206), rgb(186, 206, 176)]
WINDOWS = {  # bay -> windows as x from the bay's start, width, bottom, top
    0: [(1.0, 3.1, 0.95, 2.75), (6.9, 2.6, 0.95, 2.75)],
    1: [(6.0, 1.8, 1.25, 2.75)],
    2: [(5.8, 1.7, 1.25, 2.75)],
    3: [(3.95, 1.5, 1.45, 2.8), (6.5, 1.3, 1.3, 2.8)],
    4: [(6.2, 2.0, 1.15, 2.6)],
    5: [(1.4, 2.6, 1.75, 2.9), (6.6, 2.6, 1.75, 2.9), (12.0, 2.6, 1.75, 2.9)],
    6: [],
    7: [],
    8: [(5.6, 2.0, 1.1, 2.8)],
}
for k, (a, b) in enumerate(zip(BAYS, BAYS[1:])):
    holes = [(x, x + w, lo, hi) for x, w, lo, hi in WINDOWS[k]]
    sheet(WALLS[k], (a, 0, BACK), (1, 0, 0), (0, 1, 0), b - a, HEIGHT, tint=TINTS[k], holes=holes)
    for x, w, lo, hi in WINDOWS[k]:
        window(a + x, a + x + w, lo, hi)
    # A skirting board, and a rail where the wall is panelled.
    Frame(0, 0, BACK).box(b - a, 0.16, 0.04, ((a + b) / 2, 0, 0.02), "boards", DARKWOOD)
    # Ceiling beams along the bay.
    for j in range(int((b - a) / 1.5)):
        Frame(a + 0.75 + j * 1.5, HEIGHT - 0.22, 0).box(0.14, 0.18, NEAR - BACK, (0, 0, (NEAR + BACK) / 2), "boards", DARKWOOD)
sheet("floor", (BAYS[0], 0, NEAR + 1), (1, 0, 0), (0, 0, -1), BAYS[-1] - BAYS[0], NEAR + 1 - BACK, step=0.5)
sheet("plaster", (BAYS[0], HEIGHT, BACK), (1, 0, 0), (0, 0, 1), BAYS[-1] - BAYS[0], NEAR - BACK, step=1.5, tint=rgb(120, 96, 92))
# End wall on the left.
sheet("brick", (BAYS[0], 0, NEAR), (0, 0, -1), (0, 1, 0), NEAR - BACK, HEIGHT)

# The dividers: a pier at the back and a beam over the walk, thick enough to pass through.
for k, x in enumerate(BAYS[1:-1]):
    f = Frame(x)
    f.box(0.34, HEIGHT, 0.62, (0, 0, BACK + 0.31), "boards", DARKWOOD)
    f.box(0.34, 0.34, NEAR - BACK, (0, HEIGHT - 0.5, (NEAR + BACK) / 2), "boards", DARKWOOD)
    f.box(0.40, 0.10, 0.70, (0, 0, BACK + 0.33), "boards", rgb(84, 52, 40))
    # A bracket and a cable tray along the beam.
    f.box(0.10, 0.10, 0.6, (0, HEIGHT - 0.62, BACK + 0.9), "worn", DARK)
# Cable tray and a pipe along the whole back wall.
run = Frame((BAYS[0] + BAYS[-1]) / 2, 0, BACK)
run.box(BAYS[-1] - BAYS[0], 0.05, 0.22, (0, 3.02, 0.13), "worn", DARK)
for dz, c in ((0.07, COBALT), (0.12, ORANGE), (0.17, GREY)):
    run.box(BAYS[-1] - BAYS[0], 0.035, 0.03, (0, 3.07, dz), "plain", c, skip="b")
run.rod(0.05, BAYS[-1] - BAYS[0], (-(BAYS[-1] - BAYS[0]) / 2, 3.24, 0.12), "worn", rgb(170, 110, 84), axis="x", sides=6)


# ---------------------------------------------------------------- things

def pendant(x, z=0.2, drop=0.95, color=TEAL, strength=36, light=LAMP):
    """A hanging lamp: the light of each bay."""
    f = Frame(x, HEIGHT - 0.2, z)
    f.rod(0.008, drop - 0.1, (0, -drop + 0.1, 0), "plain", INK, sides=4, cap=False)
    f.rod(0.24, 0.15, (0, -drop - 0.06, 0), "worn", color, sides=10, r2=0.07, cap=False)
    f.rod(0.07, 0.06, (0, -drop + 0.09, 0), "worn", color, sides=8, r2=0.03)
    f.ball(0.065, (0, -drop - 0.05, 0), rgb(255, 232, 180), glow=1.0, tex="glow", sides=8, rings=4)
    lamp(x, HEIGHT - 0.2 - drop - 0.12, z, strength, light)


def desk(f, w=1.6, d=0.72, h=0.74, top=PALE, leg=DARK):
    f.box(w, 0.045, d, (0, h - 0.045, 0), "boards", top)
    f.box(w - 0.08, 0.07, 0.03, (0, h - 0.115, d / 2 - 0.06), "boards", top)
    for sx in (-1, 1):
        for sz in (-1, 1):
            f.box(0.05, h - 0.045, 0.05, (sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06)), "worn", leg)
        f.box(0.03, 0.04, d - 0.16, (sx * (w / 2 - 0.06), 0.16, 0), "worn", leg)


def monitor(f, screen, w=0.62, h=0.38, tint=INK, to=None):
    f.box(0.22, 0.015, 0.16, (0, 0, 0), "worn", tint)
    f.box(0.04, 0.16, 0.03, (0, 0.01, -0.02), "worn", tint)
    f.box(w + 0.03, h + 0.03, 0.035, (0, 0.12, 0), "worn", tint)
    f.quad([(-w / 2, 0.135, 0.0185), (w / 2, 0.135, 0.0185), (w / 2, 0.135 + h, 0.0185), (-w / 2, 0.135 + h, 0.0185)], screen, WHITE, 0.95)


def crt(f, screen, w=0.50, tint=BONE, glow=0.95):
    h = w * 0.84
    f.box(w, h, 0.10, (0, 0.03, 0.14), "worn", tint)
    f.box(w * 0.94, h * 0.92, 0.34, (0, 0.05, -0.08), "worn", tint, taper=0.94)
    f.box(w * 0.62, h * 0.62, 0.14, (0, 0.12, -0.30), "vent", WHITE, whole=True)
    a, b0, b1 = w * 0.40, h * 0.24, h * 0.95
    f.quad([(-a - 0.02, b0 - 0.02, 0.192), (a + 0.02, b0 - 0.02, 0.192), (a + 0.02, b1 + 0.02, 0.192), (-a - 0.02, b1 + 0.02, 0.192)], "plain", INK)
    mid = (b0 + b1) / 2
    # The tube bulges: four pieces that meet in front of the glass.
    c = (0, mid, 0.212)
    uv = spot(screen)
    centre = (sum(u for u, _ in uv) / 4, sum(v for _, v in uv) / 4)
    ring = [(-a, b0, 0.196), (a, b0, 0.196), (a, b1, 0.196), (-a, b1, 0.196)]
    for i in range(4):
        j = (i + 1) % 4
        part(f.to).face([f.p(*ring[i]), f.p(*ring[j]), f.p(*c)], [uv[i], uv[j], centre], WHITE, glow)
    f.box(0.03, 0.03, 0.02, (w * 0.36, 0.05, 0.195), "plain", RED, glow=0.5)
    f.box(0.05, 0.02, 0.02, (w * 0.22, 0.055, 0.195), "plain", DARK)


def stool(f, seat=ORANGE):
    f.rod(0.17, 0.05, (0, 0.46, 0), "weave", seat, sides=10)
    f.rod(0.02, 0.46, (0, 0, 0), "plain", STEEL, sides=6, cap=False)
    f.rod(0.19, 0.02, (0, 0, 0), "worn", DARK, sides=10)


def chair(f, c=COBALT):
    f.box(0.46, 0.08, 0.44, (0, 0.44, 0), "weave", c)
    f.box(0.44, 0.52, 0.06, (0, 0.60, -0.22), "weave", c, taper=0.92)
    f.rod(0.03, 0.36, (0, 0.09, 0), "plain", STEEL, sides=6, cap=False)
    for k in range(5):
        g = f.at(0, 0, 0, k * math.pi * 2 / 5)
        g.box(0.05, 0.035, 0.27, (0, 0.06, 0.13), "worn", DARK)
        g.ball(0.03, (0, 0.03, 0.26), INK, sides=6, rings=4)
    for s in (-1, 1):
        f.box(0.05, 0.03, 0.26, (s * 0.25, 0.64, 0), "worn", DARK)
        f.box(0.03, 0.2, 0.04, (s * 0.25, 0.46, 0), "worn", DARK)


def plant(f, size=1.0, pot=rgb(196, 104, 70), leaves=9, lean=0.5):
    f.rod(0.13 * size, 0.24 * size, (0, 0, 0), "worn", pot, sides=8, r2=0.17 * size)
    f.rod(0.15 * size, 0.01, (0, 0.225 * size, 0), "plain", rgb(70, 48, 40), sides=8)
    r = random.Random(int(size * 100) + leaves)
    for k in range(leaves):
        a = 2 * math.pi * k / leaves + r.random() * 0.5
        tall = size * r.uniform(0.34, 0.72)
        out = size * r.uniform(0.18, 0.38) * (1 + lean)
        g = f.at(0, 0.24 * size, 0, a)
        w = 0.075 * size
        c = LEAF if k % 2 else LEAFDARK
        pts = [(0, 0), (out * 0.45, tall * 0.72), (out, tall * 0.80), (out * 1.35, tall * 0.55)]
        ws = [w * 0.3, w, w * 0.9, 0.004]
        for (p0, w0), (p1, w1) in zip(zip(pts, ws), list(zip(pts, ws))[1:]):
            g.quad([(-w0, p0[1], p0[0]), (w0, p0[1], p0[0]), (w1, p1[1], p1[0]), (-w1, p1[1], p1[0])], "leaf", c)


def mug(f, c=WHITE):
    f.rod(0.036, 0.09, (0, 0, 0), "plain", c, sides=8)
    f.box(0.012, 0.05, 0.03, (0.046, 0.02, 0), "plain", c)
    f.rod(0.030, 0.002, (0, 0.089, 0), "plain", rgb(70, 40, 30), sides=8)


def shelf_books(f, w=1.3, tex="books1"):
    f.box(w, 0.035, 0.24, (0, 0, 0), "boards", WOOD)
    for s in (-1, 1):
        f.box(0.03, 0.12, 0.18, (s * (w / 2 - 0.1), -0.12, -0.02), "worn", DARK)
    n = max(1, round(w / 0.62))
    for k in range(n):
        x0 = -w / 2 + 0.06 + k * (w - 0.3) / n
        x1 = x0 + (w - 0.3) / n
        f.quad([(x0, 0.035, 0.07), (x1, 0.035, 0.07), (x1, 0.28, 0.07), (x0, 0.28, 0.07)], tex if k % 2 == 0 else "books2")
        f.quad([(x0, 0.27, 0.07), (x1, 0.27, 0.07), (x1, 0.27, -0.10), (x0, 0.27, -0.10)], "plain", BONE)
        f.quad([(x1, 0.035, 0.07), (x1, 0.035, -0.10), (x1, 0.28, -0.10), (x1, 0.28, 0.07)], "plain", DARKWOOD)


def paper(f, tint=WHITE, w=0.15, d=0.21):
    f.box(w, 0.008, d, (0, 0, 0), "plain", tint)
    for k in range(4):
        f.box(w * (0.7 - 0.1 * (k % 2)), 0.001, 0.008, (-0.01, 0.008, -d * 0.3 + k * 0.035), "plain", GREY)


def hang(name, x, y, w, h, z=BACK + 0.03, frame=DARKWOOD, to="static", glow=0.0):
    """A picture on the wall."""
    f = Frame(x, y, z, to=to)
    f.box(w + 0.07, h + 0.07, 0.04, (0, -0.035, 0), "boards", frame)
    f.quad([(-w / 2, 0, 0.025), (w / 2, 0, 0.025), (w / 2, h, 0.025), (-w / 2, h, 0.025)], name, WHITE, glow)
    return f


def crates(f, n=3):
    for k, (x, y, z, t) in enumerate(((0, 0, 0, 0.1), (0.46, 0, 0.05, -0.15), (0.2, 0.4, 0.02, 0.25))[:n]):
        f.at(x, y, z, t).box(0.4, 0.4, 0.4, (0, 0, 0), "crate", WHITE, whole=True)


# ------------------------------------------------ the studio: where he is when you come in
x = STOP["hero"]
f = Frame(x + 1.75, 0, -1.75)
desk(f, 2.3, 0.86)
monitor(f.at(-0.42, 0.74, -0.12, 0.12), "screenCode", 0.78, 0.47)
monitor(f.at(0.46, 0.74, -0.12, -0.16), "screenAgents", 0.78, 0.47)
f.at(0.02, 0.74, 0.22).box(0.46, 0.025, 0.16, (0, 0, 0), "plain", BONE, top="keyboard")
f.at(0.40, 0.74, 0.24).box(0.06, 0.03, 0.10, (0, 0, 0), "plain", WHITE)
f.box(0.72, 0.008, 0.30, (0.10, 0.74, 0.22), "weave", INK)
mug(f.at(-0.55, 0.74, 0.20), ORANGE)
paper(f.at(-0.86, 0.74, 0.12, 0.3))
paper(f.at(-0.80, 0.75, 0.14, -0.1), YELLOW)
f.at(0.98, 0, -0.06).box(0.24, 0.52, 0.50, (-0.10, 0, 0), "worn", INK, front="vent")
for k in range(3):
    f.box(0.16, 0.012, 0.01, (0.88, 0.40 - k * 0.05, 0.20), "glow", (COBALT, ORANGE, TEAL)[k], glow=1)
# A desk lamp leaning over the work.
g = f.at(-0.98, 0.74, -0.14)
g.rod(0.08, 0.02, (0, 0, 0), "worn", RED)
g.at(0, 0.02, 0, 0, 0.0, -0.35).rod(0.011, 0.32, (0, 0, 0), "plain", STEEL, sides=5)
g.at(0.11, 0.32, 0, 0, 0, -1.15).rod(0.011, 0.24, (0, 0, 0), "plain", STEEL, sides=5)
g.at(0.32, 0.36, 0, 0, 0, 0.35).rod(0.085, 0.10, (0, 0, 0), "worn", RED, sides=8, r2=0.03)
g.ball(0.035, (0.31, 0.385, 0), rgb(255, 236, 190), tex="glow", glow=1)
lamp(x + 1.75 - 0.66, 1.06, -1.85, 4.5, LAMP, 0.03)
chair(Frame(x + 1.45, 0, -0.95, math.pi + 0.5), COBALT)
shelf_books(Frame(x + 1.5, 2.94 - 0.5, BACK + 0.16), 1.5) if False else None
hang("poster0", x - 0.35 + 0.0, 1.35, 0.56, 0.78)
hang("poster1", x + 4.95, 1.42, 0.52, 0.72)
Frame(x - 1.0, 0.004, 0.7).quad([(-0.2, 0, 1.0), (3.0, 0, 1.0), (3.0, 0, -0.9), (-0.2, 0, -0.9)], "rug")
plant(Frame(x - 1.55, 0, -1.95), 1.35)
plant(Frame(x + 3.6, 0, -2.0), 1.0, COBALT, 7)
plant(Frame(x + 0.55, 0.96, BACK + 0.06), 0.34, WHITE, 6)
g = Frame(x - 3.2, 0, -1.9)  # a low cupboard with a game console and a small set
g.box(1.5, 0.52, 0.46, (0, 0, 0), "boards", WOOD)
for s in (-0.5, 0, 0.5):
    g.box(0.46, 0.42, 0.02, (s, 0.05, 0.235), "boards", PALE)
    g.box(0.05, 0.02, 0.02, (s, 0.28, 0.25), "worn", BRASS)
crt(g.at(-0.28, 0.52, 0, 0.1), "screenCode2", 0.46, GREY)
g.box(0.30, 0.07, 0.24, (0.30, 0.52, 0.02), "worn", GREY)
g.rod(0.075, 0.012, (0.30, 0.59, 0.02), "plain", BONE, sides=12)
g.box(0.10, 0.03, 0.07, (0.62, 0.52, 0.12), "plain", GREY)
g.cable([(0.40, 0.54, 0.12), (0.60, 0.53, 0.14)], 0.006)
# The robot dock: a mat with a charging post.
g = Frame(x + 4.1, 0, -0.6)
g.box(0.9, 0.03, 0.8, (0, 0, 0), "worn", DARK, top=None)
g.box(0.9, 0.032, 0.10, (0, 0, 0.36), "hazard", WHITE, whole=True)
g.box(0.18, 0.95, 0.16, (0.0, 0, -0.44), "worn", BONE)
g.box(0.12, 0.10, 0.02, (0, 0.74, -0.355), "glow", TEAL, glow=0.9)
pendant(x + 0.35, 0.35, 0.72, TEAL, 40)
pendant(x + 3.4, -0.3, 0.9, ORANGE, 22)
pendant(x - 3.2, -0.6, 0.9, TEAL, 20)

# ------------------------------------------------ job A: an approval system, built in parts, tested, live
x = STOP["job-0"]
hang("screenDocs", x - 2.55, 1.05, 1.9, 1.19, frame=INK, to="job-0-0", glow=0.9)
g = Frame(x - 2.55, 0, BACK + 0.34, to="job-0-0")
g.box(1.7, 0.72, 0.46, (0, 0, 0), "boards", WOOD)
for k in range(3):
    g.box(0.46, 0.05, 0.34, (-0.52 + k * 0.52, 0.72, 0.02), "worn", (COBALT, ORANGE, GREEN)[k])
    for j in range(4 - k):
        paper(g.at(-0.52 + k * 0.52, 0.77 + j * 0.012, 0.03, 0.05 * j), WHITE, 0.26, 0.24)
    g.box(0.46, 0.5, 0.02, (-0.52 + k * 0.52, 0.10, 0.235), "boards", PALE)
# Modules that plug into a rack, one job each.
g = Frame(x - 0.25, 0, BACK + 0.38, to="job-0-1")
g.box(1.25, 0.10, 0.56, (0, 0, 0), "worn", DARK)
for s in (-0.6, 0.6):
    g.box(0.05, 2.0, 0.5, (s, 0.1, 0), "worn", DARK)
for y in (0.55, 1.08, 1.61, 2.08):
    g.box(1.2, 0.035, 0.5, (0, y, 0), "worn", DARK)
cols = [COBALT, ORANGE, TEAL, YELLOW, PLUM, GREEN, RED, COBALT, BONE]
n = 0
for row, y in enumerate((0.585, 1.115, 1.645)):
    for k in range(3):
        if (row, k) == (1, 2):
            continue  # one place is open: its module is on the bench in front
        cx = -0.38 + k * 0.38
        g.box(0.32, 0.36, 0.42, (cx, y, 0.02), "hull", cols[n], whole=True)
        g.box(0.16, 0.05, 0.02, (cx, y + 0.24, 0.24), "plain", BONE)
        g.box(0.03, 0.03, 0.02, (cx - 0.10, y + 0.08, 0.24), "glow", GREEN, glow=1)
        g.box(0.10, 0.025, 0.03, (cx + 0.04, y + 0.08, 0.245), "plain", STEEL)
        n += 1
g.box(0.32, 0.36, 0.42, (0.98, 0, 0.35), "hull", PLUM, whole=True)
g.box(0.16, 0.05, 0.02, (0.98, 0.24, 0.57), "plain", BONE)
# A test bench: red, green, refactor.
g = Frame(x + 1.75, 0, BACK + 0.46, to="job-0-2")
desk(g, 1.4, 0.6)
g.box(0.20, 0.62, 0.16, (-0.46, 0.74, -0.06), "worn", INK)
for k, c in enumerate((GREEN, YELLOW, RED)):
    g.at(-0.46, 0.84 + k * 0.19, 0.03).rod(0.065, 0.03, (0, 0, 0), "glow", c, axis="z", sides=10, glow=1 if k == 0 else 0.25)
for k, c in enumerate((RED, GREEN, COBALT, YELLOW)):
    g.rod(0.025, 0.18, (0.0 + k * 0.10, 0.80, 0.02), "plain", c, sides=6, glow=0.25)
    g.rod(0.028, 0.03, (0.0 + k * 0.10, 0.97, 0.02), "plain", WHITE, sides=6)
g.box(0.48, 0.05, 0.10, (0.15, 0.80, 0.02), "boards", WOOD)
g.box(0.48, 0.03, 0.10, (0.15, 0.74, 0.02), "boards", WOOD)
hang("poster2", x + 2.1, 1.62, 0.5, 0.70, to="job-0-2")
paper(g.at(0.52, 0.74, 0.12, 0.3))
# Two masts that talk to each other: real time.
for s, c in ((3.0, COBALT), (4.05, ORANGE)):
    g = Frame(x + s, 0, BACK + 0.62 + (0.2 if s > 4 else 0), to="job-0-3")
    g.box(0.36, 0.44, 0.36, (0, 0, 0), "worn", BONE, front="sockets", fglow=0.5)
    g.rod(0.022, 1.25, (0, 0.44, 0), "plain", STEEL, sides=6)
    for y, w in ((1.0, 0.34), (1.25, 0.25), (1.5, 0.16)):
        g.box(w, 0.022, 0.022, (0, y, 0), "plain", STEEL)
    g.ball(0.055, (0, 1.72, 0), c, tex="glow", glow=1, sides=8, rings=4)
    for r in (0.15, 0.24):
        for k in range(8):
            a = math.pi * 2 * k / 8
            g.at(math.cos(a) * r, 1.72 + math.sin(a) * r, 0, 0, 0, a + math.pi / 2).box(0.05, 0.012, 0.012, (0, 0, 0), "glow", c, glow=0.9)
Frame(x, 0, 0, to="job-0-3").cable([(3.0, 0.3, BACK + 0.82), (3.5, 0.02, BACK + 1.0), (4.05, 0.3, BACK + 1.02)], 0.014, ORANGE)
plant(Frame(x + 0.62, 2.11, BACK + 0.36), 0.34, BONE, 6)
pendant(x - 2.3, 0.1, 0.8, ORANGE)
pendant(x + 1.8, 0.1, 0.8, ORANGE)
stool(Frame(x + 1.5, 0, BACK + 1.15), COBALT)
crates(Frame(x - 4.0, 0, BACK + 0.45), 2)

# ------------------------------------------------ job B: from drawings to working screens
x = STOP["job-1"]
hang("boardFigma", x - 2.2, 1.05, 2.0, 1.25, frame=WOOD, to="job-1-0", glow=0.25)
g = Frame(x - 2.2, 0, BACK + 0.52, to="job-1-0")
desk(g, 2.0, 0.62)
monitor(g.at(-0.5, 0.74, -0.06, 0.1), "boardFigma", 0.56, 0.35)
g.at(0.22, 0.74, 0.02, -0.1, -0.25).box(0.24, 0.32, 0.018, (0, 0, 0), "plain", INK, front="boardFigma", fglow=0.8)
g.at(0.55, 0.74, 0.06, -0.2, -0.25).box(0.09, 0.18, 0.014, (0, 0, 0), "plain", INK, front="tv5", fglow=0.9)
for k, c in enumerate((RED, ORANGE, YELLOW, GREEN, COBALT, PLUM)):
    g.at(0.70 + (k % 3) * 0.05, 0.74, 0.10 + (k // 3) * 0.05).rod(0.008, 0.16, (0, 0, 0), "plain", c, sides=5)
stool(Frame(x - 2.0, 0, BACK + 1.25), YELLOW)
# Cupboards by feature: every drawer holds all it needs.
g = Frame(x + 0.35, 0, BACK + 0.32, to="job-1-1")
for k, c in enumerate((COBALT, ORANGE, TEAL)):
    h = 1.72 - 0.0 * k
    g.box(0.58, h, 0.48, (-0.62 + k * 0.62, 0, 0), "worn", c, skip="f")
    cx = -0.62 + k * 0.62
    g.quad([(cx - 0.27, 0.05, 0.245), (cx + 0.27, 0.05, 0.245), (cx + 0.27, h - 0.04, 0.245), (cx - 0.27, h - 0.04, 0.245)], "drawers", tuple(0.35 + 0.65 * v for v in c))
g.box(0.30, 0.14, 0.34, (0.0, 0.94, 0.34), "worn", ORANGE)
for k in range(3):
    g.box(0.05, 0.12, 0.26, (-0.09 + k * 0.09, 0.99, 0.34), "plain", (WHITE, YELLOW, TEAL)[k])
plant(Frame(x + 0.95, 1.72, BACK + 0.32), 0.42, WHITE, 7)
g = Frame(x - 0.3, 1.72, BACK + 0.32)
g.box(0.4, 0.28, 0.3, (0, 0, 0), "crate", WHITE, whole=True)
# End points in the wall.
g = Frame(x + 2.95, 0, BACK + 0.10, to="job-1-2")
g.box(1.5, 1.05, 0.14, (0, 0.95, 0), "worn", DARK)
g.quad([(-0.70, 1.0, 0.075), (0.70, 1.0, 0.075), (0.70, 1.95, 0.075), (-0.70, 1.95, 0.075)], "sockets", WHITE, 0.55)
g.box(1.5, 0.05, 0.3, (0, 0.88, 0.08), "boards", WOOD)
for (a, b, c) in (((-0.55, 1.85), (0.30, 1.40), ORANGE), ((-0.1, 1.62), (0.52, 1.85), YELLOW), ((-0.33, 1.18), (0.07, 1.40), COBALT), ((0.3, 1.18), (0.55, 1.18), GREEN)):
    g.cable([(a[0], a[1], 0.10), ((a[0] + b[0]) / 2, min(a[1], b[1]) - 0.12, 0.22), (b[0], b[1], 0.10)], 0.016, c)
g.box(0.9, 0.7, 0.4, (0, 0, 0.16), "worn", INK, front="vent")
pendant(x - 2.2, 0.1, 0.8, TEAL)
pendant(x + 1.7, 0.1, 0.8, TEAL)
crates(Frame(x + 3.3, 0, BACK + 0.9), 1)

# ------------------------------------------------ job C: the database lab
x = STOP["job-2"]
g = hang("boardER", x - 2.25, 1.0, 2.5, 1.34, frame=STEEL, to="job-2-0", glow=0.12)
g.box(2.5, 0.03, 0.09, (0, -0.07, 0.06), "worn", STEEL)
for k, c in enumerate((RED, COBALT, GREEN)):
    g.box(0.11, 0.022, 0.022, (-0.5 + k * 0.17, -0.04, 0.07), "plain", c)
g.box(0.14, 0.045, 0.05, (0.3, -0.04, 0.07), "plain", INK)
# The index: a card cabinet with one drawer out.
g = Frame(x + 0.35, 0, BACK + 0.30, to="job-2-1")
g.box(1.05, 0.30, 0.42, (0, 0, 0), "boards", DARKWOOD)
g.box(1.05, 1.0, 0.44, (0, 0.30, 0), "boards", WOOD, skip="f")
g.quad([(-0.52, 0.31, 0.222), (0.52, 0.31, 0.222), (0.52, 1.29, 0.222), (-0.52, 1.29, 0.222)], "drawers", PALE)
g.box(0.30, 0.20, 0.36, (0.0, 0.565, 0.36), "boards", PALE)
for k in range(7):
    g.box(0.24, 0.11 + 0.012 * (k % 3), 0.008, (0.0, 0.70, 0.24 + k * 0.038), "plain", (WHITE, BONE, YELLOW)[k % 3])
g.rod(0.10, 0.03, (-0.3, 1.30, 0), "worn", BRASS)
g.ball(0.15, (-0.3, 1.50, 0), rgb(96, 146, 196), sides=10, rings=6)
for a, b in ((0.1, 0.06), (0.9, -0.03), (-0.5, 0.02)):
    g.ball(0.07, (-0.3 + math.sin(a) * 0.10, 1.50 + b, math.cos(a) * 0.10), rgb(120, 170, 96), sides=6, rings=4)
# Lab places.
g = Frame(x + 2.75, 0, BACK + 0.72, to="job-2-2")
desk(g, 2.3, 0.66, top=BONE)
crt(g.at(-0.62, 0.74, -0.08, 0.08), "screenCode2", 0.46)
crt(g.at(0.56, 0.74, -0.08, -0.08), "boardER", 0.46)
for s in (-0.62, 0.56):
    g.at(s, 0.74, 0.24).box(0.40, 0.022, 0.14, (0, 0, 0), "plain", BONE, top="keyboard")
paper(g.at(0.0, 0.74, 0.1, 0.2), WHITE)
mug(g.at(1.0, 0.74, 0.1), TEAL)
stool(Frame(x + 2.1, 0, BACK + 1.55), RED)
stool(Frame(x + 3.3, 0, BACK + 1.50), TEAL)
plant(Frame(x - 0.60, 0, BACK + 0.40), 0.95, TEAL, 8)
plant(Frame(x - 3.85, 0, BACK + 0.40), 0.8, ORANGE, 7)
pendant(x - 2.2, 0.1, 0.75, GREEN)
pendant(x + 1.9, 0.1, 0.75, GREEN)

# ------------------------------------------------ job D: the survey office
x = STOP["job-3"]
hang("map", x - 2.35, 1.0, 1.95, 1.30, frame=WOOD, to="job-3-0")
g = Frame(x - 2.35, 0, BACK + 0.66, to="job-3-0")
desk(g, 1.9, 0.74, top=WOOD)
m = g.at(-0.25, 0.74, 0.05, 0.1)  # a laptop
m.box(0.40, 0.02, 0.27, (0, 0, 0), "plain", STEEL, top="keyboard")
m.at(0, 0.02, -0.13, 0, -0.25).box(0.40, 0.27, 0.012, (0, 0, 0), "plain", STEEL, front="screenCode", fglow=0.95)
g.at(0.5, 0.74, 0.05, -0.25).quad([(-0.28, 0.006, 0.19), (0.28, 0.006, 0.19), (0.28, 0.006, -0.19), (-0.28, 0.006, -0.19)], "map")
for s in (-0.25, 0.27):
    g.at(0.5, 0.745, 0.05, -0.25).rod(0.022, 0.05, (s, 0, 0.16), "plain", BRASS, sides=6)
# The tools of the trade: a total station on its legs, and the branches of a repository.
g = Frame(x + 0.25, 0, BACK + 1.05, to="job-3-1")
for k in range(3):
    a = math.pi * 2 * k / 3 + 0.5
    b = g.at(0, 1.18, 0, a, 0.34)
    b.box(0.05, 1.27, 0.035, (0, -1.27, 0), "boards", YELLOW)
    b.box(0.03, 0.06, 0.03, (0, -1.27, 0), "worn", INK)
g.rod(0.11, 0.05, (0, 1.16, 0), "worn", INK, sides=8)
g.box(0.20, 0.07, 0.17, (0, 1.21, 0), "worn", YELLOW)
for s in (-0.085, 0.085):
    g.box(0.04, 0.24, 0.13, (s, 1.28, 0), "worn", YELLOW)
g.at(0, 1.40, 0, 0.5).rod(0.055, 0.24, (0, 0, -0.10), "worn", INK, axis="z", sides=8)
g.at(0, 1.40, 0, 0.5).rod(0.045, 0.01, (0, 0, 0.14), "glow", TEAL, axis="z", sides=8, glow=0.7)
g.box(0.16, 0.03, 0.05, (0, 1.52, 0), "worn", INK)
hang("screenGit", x + 1.35, 1.12, 1.3, 0.98, frame=INK, to="job-3-1", glow=0.9)
g = Frame(x + 1.9, 0, BACK + 0.5)
g.box(1.1, 0.66, 0.5, (0, 0, 0), "worn", rgb(96, 120, 92))
g.box(1.12, 0.06, 0.52, (0, 0.60, 0), "worn", rgb(78, 98, 78))
d = g.at(0.1, 0.80, 0, 0.4)  # a small drone, resting
d.box(0.20, 0.07, 0.14, (0, 0, 0), "worn", WHITE)
for sx in (-1, 1):
    for sz in (-1, 1):
        d.box(0.14, 0.02, 0.03, (sx * 0.14, 0.04, sz * 0.10), "worn", INK)
        d.rod(0.095, 0.008, (sx * 0.21, 0.07, sz * 0.11), "plain", GREY, sides=10)
        d.box(0.02, 0.08, 0.02, (sx * 0.08, -0.08, sz * 0.06), "plain", INK)
for k in range(5):  # survey poles in the corner
    Frame(x + 3.9 + k * 0.07, 0, BACK + 0.22, 0, ).at(0, 0, 0, 0, -0.04, 0.03 * (k - 2)).rod(0.016, 1.9, (0, 0, 0), "plain", RED if k % 2 else WHITE, sides=6)
for k in range(2):
    Frame(x + 3.3, 0, BACK + 0.8 + 0.3 * k).rod(0.17, 0.02, (k * 0.3, 0, 0), "worn", ORANGE, sides=4)
    Frame(x + 3.3, 0, BACK + 0.8 + 0.3 * k).rod(0.11, 0.42, (k * 0.3, 0.02, 0), "worn", ORANGE, sides=8, r2=0.02)
    Frame(x + 3.3, 0, BACK + 0.8 + 0.3 * k).rod(0.085, 0.07, (k * 0.3, 0.16, 0), "plain", WHITE, sides=8, r2=0.07, cap=False)
pendant(x - 2.3, 0.1, 0.8, YELLOW)
pendant(x + 1.9, 0.1, 0.8, YELLOW)

# ------------------------------------------------ how he works: the line of robots
first, pitch, lz = LINE["first"], LINE["pitch"], LINE["z"]
pads = [first + k * pitch for k in range(LINE["pads"])]
# The strip of floor each robot owns, and a pad between two strips.
for k in range(5):
    a, b = pads[k] + 0.42, pads[k + 1] - 0.42
    for j in range(4):
        x0, x1 = a + (b - a) * j / 4, a + (b - a) * (j + 1) / 4
        Frame(0, 0.012, lz + 0.05).quad([(x0, 0, 0.62), (x1, 0, 0.62), (x1, 0, -0.56), (x0, 0, -0.56)], "weave", (rgb(250, 200, 120), rgb(150, 166, 250), rgb(130, 214, 170), rgb(244, 150, 130), rgb(200, 166, 236))[k], whole=False)
    for s in (0.64, -0.58):
        Frame((a + b) / 2, 0.014, lz + 0.05 + s).quad([(-(b - a) / 2, 0, 0.03), ((b - a) / 2, 0, 0.03), ((b - a) / 2, 0, -0.03), (-(b - a) / 2, 0, -0.03)], "hazard")
for k, px in enumerate(pads):
    g = Frame(px, 0, lz)
    g.box(0.62, 0.30, 0.62, (0, 0, 0), "worn", DARK)
    g.box(0.66, 0.05, 0.66, (0, 0.30, 0), "worn", STEEL)
    for s in (-1, 1):
        g.box(0.66, 0.05, 0.02, (0, 0.245, s * 0.325), "hazard", WHITE, whole=True)
    if k < 5:
        mid = px + pitch / 2
        hang(f"sign{k}", mid, 2.20 if False else 1.30, 0.92, 0.28, frame=INK, to=f"method-{k}", glow=0.75)
hang("sign5", pads[5] + 0.2, 1.30, 0.92, 0.28, frame=INK, to="method-5", glow=0.75)
for k in range(5):
    mid = pads[k] + pitch / 2
    g = Frame(mid, 0, BACK + 0.50, to=f"method-{k}")
    if k == 0:  # plan: the elephant that remembers and the goldfish that does not
        desk(g, 1.7, 0.62, top=WOOD)
        e = g.at(-0.42, 0.74, 0.02, -0.5)
        grey = rgb(140, 150, 176)
        e.ball(0.155, (0, 0.24, 0), grey, squash=0.85, sides=9, rings=6)
        e.ball(0.105, (0.17, 0.30, 0), grey, sides=8, rings=5)
        for sx in (-0.08, 0.08):
            for sz in (-0.06, 0.06):
                e.rod(0.035, 0.15, (sx, 0, sz), "worn", grey, sides=6)
        for s in (-1, 1):
            e.at(0.14, 0.31, s * 0.10, s * 0.5).box(0.02, 0.15, 0.13, (0, -0.07, 0), "worn", rgb(168, 160, 190))
        e.cable([(0.26, 0.28, 0), (0.33, 0.16, 0), (0.36, 0.10, 0)], 0.022, grey, 5)
        e.box(0.02, 0.025, 0.02, (0.25, 0.34, 0.045), "plain", INK)
        b = g.at(0.42, 0.74, 0.04)
        b.rod(0.10, 0.02, (0, 0, 0), "plain", STEEL, sides=10)
        b.ball(0.16, (0, 0.17, 0), rgb(120, 196, 226), sides=10, rings=6, glow=0.25)
        b.at(0.02, 0.18, 0.14, 0.2).box(0.10, 0.055, 0.03, (0, 0, 0), "plain", ORANGE, glow=0.5)
        b.at(-0.05, 0.18, 0.135, 0.2).box(0.05, 0.075, 0.015, (0, -0.01, 0), "plain", YELLOW, glow=0.5)
        paper(g.at(0, 0.74, 0.1, 0.2))
        paper(g.at(0.04, 0.75, 0.08, -0.2), YELLOW)
        hang("poster1", mid + 0.88, 1.66, 0.40, 0.56, to="method-0")
    elif k == 1:  # build: a press with an arm
        g.box(1.3, 0.74, 0.6, (0, 0, 0), "worn", COBALT)
        g.box(1.34, 0.05, 0.64, (0, 0.74, 0), "worn", STEEL)
        monitor(g.at(-0.40, 0.79, -0.08, 0.15), "screenCode", 0.46, 0.29)
        g.rod(0.10, 0.09, (0.36, 0.79, 0), "worn", INK)
        g.at(0.36, 0.86, 0, 0, 0, 0.4).box(0.07, 0.34, 0.07, (0, 0, 0), "worn", ORANGE)
        g.at(0.235, 1.16, 0, 0, 0, 1.9).box(0.06, 0.30, 0.06, (0, 0, 0), "worn", ORANGE)
        g.ball(0.055, (0.235, 1.17, 0), INK, sides=8, rings=4)
        g.box(0.08, 0.07, 0.08, (-0.04, 1.00, 0), "worn", INK)
        g.box(0.22, 0.14, 0.2, (-0.02, 0.79, 0.14), "hull", YELLOW, whole=True)
    elif k == 2:  # test: a scope, tubes and the lights
        desk(g, 1.6, 0.6, top=BONE)
        g.box(0.56, 0.38, 0.30, (-0.40, 0.74, -0.06), "worn", BONE)
        g.quad([(-0.63, 0.82, 0.095), (-0.29, 0.82, 0.095), (-0.29, 1.08, 0.095), (-0.63, 1.08, 0.095)], "screenScope", WHITE, 1)
        for j in range(4):
            g.rod(0.018, 0.02, (-0.22 + (j % 2) * 0.05, 0.84 + (j // 2) * 0.09, 0.09), "plain", INK, axis="z", sides=6)
        for j, c in enumerate((GREEN, GREEN, RED, GREEN)):
            g.rod(0.024, 0.19, (0.14 + j * 0.09, 0.78, 0), "plain", c, sides=6, glow=0.4)
        g.box(0.44, 0.04, 0.10, (0.275, 0.82, 0), "boards", WOOD)
        g.box(0.44, 0.04, 0.10, (0.275, 0.74, 0), "boards", WOOD)
    elif k == 3:  # check: a second pair of eyes behind a lens
        desk(g, 1.6, 0.6, top=PALE, leg=RED)
        g.rod(0.10, 0.02, (-0.30, 0.74, 0), "worn", INK)
        g.at(-0.30, 0.76, 0, 0, 0, -0.18).rod(0.014, 0.40, (0, 0, 0), "plain", STEEL, sides=5)
        for j in range(12):
            a = math.pi * 2 * j / 12
            g.at(-0.14 + math.cos(a) * 0.16, 1.22 + math.sin(a) * 0.16, 0.04, 0, 0, a + math.pi / 2).box(0.09, 0.035, 0.05, (0, -0.0175, 0), "worn", BRASS)
        g.at(-0.14, 1.22, 0.04).rod(0.145, 0.006, (0, 0, 0), "glow", rgb(150, 210, 236), axis="z", sides=12, glow=0.45)
        monitor(g.at(0.42, 0.74, -0.06, -0.15), "screenAgents", 0.50, 0.31)
        paper(g.at(-0.12, 0.74, 0.16, 0.1), WHITE, 0.2, 0.26)
    else:  # evidence: pictures and results pinned up
        g.box(1.6, 0.74, 0.5, (0, 0, 0), "boards", DARKWOOD)
        g.box(0.5, 0.24, 0.36, (-0.4, 0.74, 0), "worn", BONE)
        g.at(-0.4, 0.86, 0.22, 0, 0.35).box(0.30, 0.004, 0.24, (0, 0, 0), "plain", WHITE)
        for j, t in enumerate(("screenScope", "screenDocs", "boardER", "tv0", "screenGit")):
            hang(t, mid + 0.02 + (j % 3) * 0.34, 1.74 + (j // 3) * 0.33 if False else 0.86 + (j // 3) * 0.24 + 0.0, 0.27, 0.17, to="method-4", frame=BONE)
# The gate: his desk with the green button, then the lorry.
g = Frame(pads[5] + 0.0, 0, BACK + 0.62, to="method-5")
g.box(1.1, 0.78, 0.55, (0.1, 0, 0), "boards", WOOD)
g.box(0.26, 0.05, 0.26, (-0.1, 0.78, 0.04), "worn", INK)
g.rod(0.09, 0.06, (-0.1, 0.83, 0.04), "glow", GREEN, sides=10, glow=0.9)
g.at(0.34, 0.78, 0.04).rod(0.05, 0.05, (0, 0, 0), "boards", WOOD, sides=8)
g.at(0.34, 0.83, 0.04).rod(0.022, 0.09, (0, 0, 0), "boards", WOOD, sides=6)
# A shutter door with the back of a lorry in it.
tx = LINE["truck"]
g = Frame(tx, 0, BACK + 0.05)
g.box(2.3, 0.16, 0.14, (0, 2.15, 0), "hazard", WHITE, whole=True)
for s in (-1.1, 1.1):
    g.box(0.12, 2.15, 0.14, (s, 0, 0), "worn", YELLOW)
g.box(2.1, 2.1, 0.05, (0, 0.0, 0), "worn", INK)
g.box(1.9, 0.12, 0.9, (0, 0.34, 0.42), "worn", STEEL)
g.box(1.9, 0.34, 0.06, (0, 0, 0.84), "worn", DARK)
for s in (-0.78, 0.78):
    g.box(0.20, 0.10, 0.05, (s, 0.12, 0.88), "glow", RED, glow=0.9)
for j in range(3):
    g.at(-0.55 + j * 0.5, 0.46, 0.16).box(0.4, 0.4, 0.36, (0, 0, 0), "crate", WHITE, whole=True)
for k in range(5):
    pendant(pads[k] + pitch / 2, 0.15, 0.72, (YELLOW, COBALT, GREEN, RED, PLUM)[k], 30)
pendant(pads[5] + 1.2, 0.1, 0.72, TEAL, 30)
# A return rail, overhead, for work the checker sends back.
g = Frame(0, 0, 0)
a, b = pads[1], pads[4]
for s in (-0.16, 0.16):
    g.box(b - a + 0.5, 0.04, 0.04, ((a + b) / 2, 2.28, lz - 1.05 + s), "worn", ORANGE)
for k in range(8):
    g.box(0.04, 0.04, 0.36, (a + (b - a) * k / 7, 2.27, lz - 1.05), "worn", DARK)
for px in (a, b):
    g.box(0.04, 1.2, 0.04, (px, 2.30, lz - 1.05), "worn", DARK)

# ------------------------------------------------ projects: a games corner
x = STOP["projects"]
g = Frame(x - 0.85, 0, BACK + 0.42)
g.box(1.75, 0.46, 0.62, (0, 0, 0), "boards", DARKWOOD)
for s in (-0.42, 0.42):
    g.box(0.78, 0.30, 0.02, (s, 0.08, 0.315), "boards", WOOD)
    g.rod(0.02, 0.02, (s, 0.23, 0.33), "plain", BRASS, axis="z", sides=6)
big = Frame(x - 0.85, 0.46, BACK + 0.42)
h = 0.98
big.box(1.30, h + 0.10, 0.14, (0, 0.02, 0.18), "worn", GREY)
big.box(1.20, h, 0.42, (0, 0.05, -0.08), "worn", DARK, taper=0.92)
big.box(1.14, 0.88, 0.01, (0, 0.125, 0.25), "plain", INK)
big.box(0.05, 0.03, 0.02, (0.52, 0.05, 0.25), "glow", RED, glow=0.9)
# A row of books and a plant over the set.
shelf_books(Frame(x - 0.85, 2.02, BACK + 0.16), 1.5, "books2")
plant(Frame(x - 1.45, 2.06, BACK + 0.18), 0.30, ORANGE, 6)
c = Frame(x - 0.45, 0.016, -0.95, 0.25)  # the console on the rug, pads and wires
c.box(0.36, 0.08, 0.28, (0, 0.01, 0), "worn", GREY)
c.rod(0.09, 0.012, (0, 0.09, 0), "plain", BONE, sides=12)
for s in (-1, 1):
    p = c.at(s * 0.34, 0.01, 0.42, s * 0.3)
    p.box(0.16, 0.035, 0.08, (0, 0, 0), "plain", GREY)
    for q in (-1, 1):
        p.rod(0.03, 0.04, (q * 0.075, 0, 0.035), "plain", GREY, sides=7)
    c.cable([(s * 0.1, 0.04, 0.14), (s * 0.22, 0.02, 0.28), (s * 0.34, 0.03, 0.38)], 0.007)
c.cable([(0, 0.05, -0.14), (-0.3, 0.02, -0.4), (-0.4, 0.06, -0.75)], 0.009)
Frame(x - 0.6, 0.02, -0.55).quad([(-1.3, 0, 0.8), (1.3, 0, 0.8), (1.3, 0, -0.75), (-1.3, 0, -0.75)], "rug", rgb(214, 190, 255))
# Six cases on lit shelves. Each is its own thing, so it can come forward.
s0 = Frame(x + 0.88, 0, BACK + 0.24)
s0.box(1.30, 2.28, 0.06, (0, 0.18, -0.14), "boards", rgb(150, 104, 170))
for y in (0.18, 0.90, 1.62, 2.44):
    s0.box(1.30, 0.045, 0.36, (0, y, 0.04), "boards", DARKWOOD)
    if y > 0.5:
        s0.box(1.2, 0.02, 0.03, (0, y - 0.02, 0.19), "glow", YELLOW, glow=0.9)
for s in (-0.65, 0.65):
    s0.box(0.05, 2.3, 0.36, (s, 0.18, 0.04), "boards", DARKWOOD)
for k in range(6):
    g = Frame(x + 0.88 - 0.30 + (k % 2) * 0.60, (1.665, 0.945, 0.225)[k // 2], BACK + 0.30, 0, f"projects-{k}")
    g.at(0, 0, 0, 0, -0.08).box(0.43, 0.57, 0.07, (0, 0, 0), "plain", INK, front=f"case{k}", fglow=0.28)
b = Frame(x - 2.55, 0, -0.9, 0.7)  # a bean bag
b.ball(0.42, (0, 0.26, 0), ORANGE, squash=0.66, sides=10, rings=6, tex="weave")
b.ball(0.28, (-0.10, 0.52, -0.12), ORANGE, squash=0.8, sides=9, rings=5, tex="weave")
hang("poster0", x - 3.0, 1.30, 0.62, 0.86)
pendant(x - 1.0, 0.2, 0.70, PLUM, 22, (1.0, 0.66, 0.60))
pendant(x + 1.3, 0.2, 0.80, PLUM, 24, (1.0, 0.70, 0.56))
lamp(x - 0.85, 1.0, BACK + 1.1, 5, (0.5, 0.6, 1.0), 0.2)

# ------------------------------------------------ skills: the tool wall
x = STOP["skills"]
g = Frame(x, 0, BACK + 0.05)
g.box(6.4, 1.62, 0.05, (0, 1.06, 0), "boards", DARKWOOD)
for k in range(5):
    cx = -2.5 + k * 1.25
    z = Frame(x + cx, 0, BACK + 0.085, 0, f"skills-{k}")
    z.quad([(-0.6, 1.12, 0), (0.6, 1.12, 0), (0.6, 2.62, 0), (-0.6, 2.62, 0)], "pegboard")
    z.box(0.34, 0.34, 0.03, (0, 2.20, 0), "plain", INK, front=f"skill{k}", fglow=0.35)
    c = (COBALT, ORANGE, TEAL, PLUM, YELLOW)[k]
    if k == 0:  # chips and a small brain of blocks
        for j in range(3):
            z.box(0.20, 0.20, 0.04, (-0.36 + j * 0.36, 1.78, 0.02), "hull", INK, whole=True)
            z.box(0.10, 0.10, 0.02, (-0.36 + j * 0.36, 1.83, 0.045), "glow", c, glow=0.8)
            for s in (-1, 1):
                z.box(0.03, 0.16, 0.02, (-0.36 + j * 0.36 + s * 0.115, 1.80, 0.02), "plain", BRASS)
        z.box(0.9, 0.05, 0.12, (0, 1.30, 0.05), "boards", WOOD)
        for j in range(5):
            z.box(0.12, 0.10 + 0.05 * j, 0.08, (-0.34 + j * 0.17, 1.35, 0.05), "plain", c if j % 2 else ORANGE)
    elif k == 1:  # spanners in order of size
        for j in range(6):
            t = z.at(-0.44 + j * 0.175, 1.95, 0.03)
            l = 0.62 - j * 0.065
            t.box(0.035, l, 0.02, (0, -l, 0), "worn", STEEL)
            for s in (-1, 1):
                t.at(0, 0, 0, 0, 0, s * 0.5).box(0.03, 0.07, 0.022, (s * 0.01, 0.0, 0), "worn", STEEL)
            t.at(0, -l, 0).rod(0.035, 0.022, (0, 0, -0.01), "worn", STEEL, axis="z", sides=7)
    elif k == 2:  # frames and brushes
        for j, (w, hh) in enumerate(((0.44, 0.30), (0.22, 0.30), (0.13, 0.24))):
            z.box(w, hh, 0.03, (-0.30 + (0, 0.42, 0.66)[j], 1.68, 0.02), "plain", INK, front=("tv5", "tv3", "tv4")[j], fglow=0.7)
        for j in range(5):
            z.box(0.03, 0.26, 0.02, (-0.4 + j * 0.2, 1.30, 0.03), "boards", WOOD)
            z.box(0.07, 0.08, 0.025, (-0.4 + j * 0.2, 1.24, 0.03), "plain", (RED, ORANGE, YELLOW, TEAL, COBALT)[j])
    elif k == 3:  # drives
        for j in range(4):
            z.box(0.92, 0.13, 0.12, (0, 1.24 + j * 0.16, 0.05), "worn", DARK)
            z.box(0.30, 0.05, 0.02, (-0.24, 1.28 + j * 0.16, 0.115), "vent", WHITE, whole=True)
            for q in range(3):
                z.box(0.03, 0.03, 0.02, (0.12 + q * 0.09, 1.29 + j * 0.16, 0.115), "glow", (GREEN, GREEN, YELLOW)[(q + j) % 3], glow=0.9)
    else:  # reels of cable
        for j, c2 in enumerate((ORANGE, COBALT, GREEN, RED)):
            q = z.at(-0.28 + (j % 2) * 0.54, 1.34 + (j // 2) * 0.36, 0.02)
            q.rod(0.15, 0.03, (0, 0, 0), "boards", WOOD, axis="z", sides=12)
            q.rod(0.115, 0.05, (0, 0, 0.03), "weave", c2, axis="z", sides=12)
            q.rod(0.05, 0.03, (0, 0, 0.08), "boards", WOOD, axis="z", sides=10)
b = Frame(x, 0, BACK + 0.52)  # the bench under it
b.box(6.2, 0.09, 0.78, (0, 0.83, 0), "boards", WOOD)
for k in range(5):
    b.box(0.10, 0.83, 0.62, (-2.95 + k * 1.475, 0, 0), "boards", DARKWOOD)
for k in range(4):
    b.box(1.3, 0.30, 0.55, (-2.21 + k * 1.475, 0.50, 0), "boards", PALE)
    b.box(0.16, 0.03, 0.03, (-2.21 + k * 1.475, 0.64, 0.29), "worn", BRASS)
v = b.at(1.9, 0.92, 0.18)  # a vice
v.box(0.16, 0.08, 0.18, (0, 0, 0), "worn", COBALT)
v.box(0.20, 0.09, 0.05, (0, 0.08, 0.04), "worn", COBALT)
v.box(0.20, 0.09, 0.05, (0, 0.08, 0.15), "worn", COBALT)
v.rod(0.012, 0.16, (-0.08, 0.10, 0.24), "plain", STEEL, axis="x", sides=5)
monitor(b.at(-1.9, 0.92, -0.08, 0.2), "screenCode", 0.54, 0.34)
b.at(-1.9, 0.92, 0.22, 0.1).box(0.36, 0.022, 0.13, (0, 0, 0), "plain", BONE, top="keyboard")
mug(b.at(-1.3, 0.92, 0.15), RED)
b.box(0.5, 0.22, 0.26, (0.2, 0.92, -0.08), "worn", RED)
b.box(0.5, 0.02, 0.28, (0.2, 1.14, -0.08), "worn", DARK)
b.box(0.16, 0.05, 0.03, (0.2, 1.17, -0.08), "plain", INK)
stool(Frame(x - 1.0, 0, BACK + 1.5), ORANGE)
pendant(x - 1.7, 0.0, 0.75, RED)
pendant(x + 1.7, 0.0, 0.75, RED)

# ------------------------------------------------ education
x = STOP["education"]
for k in range(3):
    shelf_books(Frame(x - 2.3, 0.95 + k * 0.62, BACK + 0.16), 2.0, ("books1", "books2", "books1")[k])
hang("certificate", x + 0.2, 1.28, 1.10, 0.79, to="education-0", frame=BRASS, glow=0.18)
g = Frame(x + 0.2, 0, BACK + 0.38, to="education-0")
g.box(1.2, 0.72, 0.42, (0, 0, 0), "boards", DARKWOOD)
g.box(1.28, 0.05, 0.50, (0, 0.72, 0), "boards", WOOD)
cap = g.at(0.0, 0.77, 0.04, 0.5)  # the cap
cap.rod(0.12, 0.10, (0, 0, 0), "weave", INK, sides=10)
cap.box(0.36, 0.02, 0.36, (0, 0.10, 0), "weave", INK)
cap.rod(0.016, 0.015, (0, 0.12, 0), "plain", YELLOW, sides=6)
cap.cable([(0, 0.13, 0), (0.14, 0.125, 0.12), (0.19, 0.06, 0.19)], 0.006, YELLOW)
cap.box(0.03, 0.07, 0.03, (0.19, -0.01, 0.19), "plain", YELLOW)
g.at(0.42, 0.77, 0.06, -0.4).rod(0.03, 0.26, (0, 0.03, 0), "plain", BONE, axis="x", sides=8)
g.at(0.42, 0.77, 0.06, -0.4).rod(0.032, 0.03, (0.11, 0.03, 0), "plain", RED, axis="x", sides=8)
d = Frame(x + 2.5, 0, BACK + 0.62)
desk(d, 1.5, 0.66, top=WOOD)
for k, c in enumerate((COBALT, ORANGE, TEAL, PLUM)):  # one book per course
    Frame(x + 2.25, 0, BACK + 0.62, 0, f"education-{k + 1}").at(0, 0.74 + k * 0.058, 0, 0.1 * (k % 2) - 0.06 * k).box(0.34, 0.052, 0.25, (0, 0, 0), "plain", c)
    Frame(x + 2.25, 0, BACK + 0.62, 0, f"education-{k + 1}").at(0, 0.745 + k * 0.058, 0.004, 0.1 * (k % 2) - 0.06 * k).box(0.325, 0.040, 0.25, (0.004, 0, 0), "plain", BONE)
d.rod(0.08, 0.02, (0.45, 0.74, 0), "worn", GREEN)
d.rod(0.012, 0.30, (0.45, 0.76, 0), "plain", BRASS, sides=5)
d.rod(0.13, 0.10, (0.45, 1.04, 0), "worn", GREEN, sides=10, r2=0.07)
lamp(x + 2.95, 0.98, BACK + 0.66, 5, LAMP, 0.05)
chair(Frame(x + 2.4, 0, BACK + 1.35, math.pi - 0.4), RED)
plant(Frame(x + 1.25, 0, BACK + 0.35), 1.15, WHITE, 9)
pendant(x - 1.6, 0.2, 0.75, GREEN)
pendant(x + 1.5, 0.2, 0.75, GREEN)

# ------------------------------------------------ the end wall with the open door, and the evening outside
x = BAYS[-1]
e = Frame(x, 0, 0)
depth = NEAR - BACK
e.box(0.30, HEIGHT, 1.5, (0, 0, BACK + 0.75), "boards", DARKWOOD)
e.box(0.30, 0.9, depth - 1.5, (0, HEIGHT - 0.9, BACK + 1.5 + (depth - 1.5) / 2), "boards", DARKWOOD)
e.box(0.34, 0.06, depth - 1.5, (0, 0, BACK + 1.5 + (depth - 1.5) / 2), "worn", STEEL)
end = HALL["street"]
sheet("concrete", (x, 0, NEAR + 0.6), (1, 0, 0), (0, 0, -1), end - x + 6, NEAR + 0.6 - 0.0 + 1.2, step=0.75)
# The kerb, the lane and the field behind it.
k = Frame((x + end) / 2, 0, 0)
k.box(end - x + 12, 0.14, 0.16, (3, -0.02, -1.28), "worn", GREY)
sheet("concrete", (x + 0.15, -0.02, -1.35), (1, 0, 0), (0, 0, -1), end - x + 6, 2.1, step=1.0, tint=rgb(110, 108, 124))
p = part()
r = random.Random(5)
for gx in np.arange(x - 3, end + 9, 1.0):
    for gz in (-3.5, -4.5, -5.5, -6.5):
        quad([(gx, 0, gz), (gx + 1, 0, gz), (gx + 1, 0, gz - 1), (gx, 0, gz - 1)], "weave", rgb(118, 140, 74) if int(gz * 2 + gx) % 2 else rgb(104, 128, 70), to="static")
for _ in range(150):
    gx, gz = r.uniform(x + 0.3, end + 8), r.uniform(-6.8, -3.6)
    hh = r.uniform(0.18, 0.5)
    c = r.choice((rgb(150, 168, 84), rgb(120, 148, 74), rgb(190, 180, 96)))
    quad([(gx - 0.05, 0, gz), (gx + 0.05, 0, gz), (gx + 0.12, hh, gz), (gx + 0.06, hh, gz)], "leaf", c)
x = STOP["contact"]
# Poles and wires across the lane.
tops = []
for k, px in enumerate((x - 4.6, x + 1.4, x + 7.4)):
    g = Frame(px, 0, -3.35)
    g.rod(0.10, 5.2, (0, 0, 0), "worn", rgb(168, 160, 156), sides=6, r2=0.07)
    g.box(1.3, 0.08, 0.08, (0, 4.3, 0), "boards", DARKWOOD)
    g.box(0.9, 0.08, 0.08, (0, 3.75, 0), "boards", DARKWOOD)
    for s in (-0.55, -0.2, 0.2, 0.55):
        g.rod(0.025, 0.08, (s, 4.38, 0), "plain", WHITE, sides=5)
    if k == 1:
        g.rod(0.17, 0.5, (0.26, 3.05, 0.05), "worn", GREY, sides=8)
    tops.append(px)
for a, b in zip([tops[0] - 6] + tops, tops + [tops[-1] + 6]):
    for s, y in ((-0.55, 4.45), (-0.2, 4.45), (0.2, 4.45), (0.55, 4.45), (-0.4, 3.85), (0.4, 3.80)):
        Frame().cable([(a + s, y, -3.35), (b + s, y, -3.35)], 0.011, rgb(44, 32, 52), 3)
# A street lamp, a letter box, a bench, a scooter and banana plants.
g = Frame(x + 2.5, 0, -0.95)
g.rod(0.05, 2.7, (0, 0, 0), "worn", DARK, sides=7, r2=0.035)
g.at(0, 2.68, 0, 0, 0, math.pi / 2).rod(0.025, 0.6, (0, 0, 0), "worn", DARK, sides=6)
g.box(0.34, 0.07, 0.16, (-0.62, 2.62, 0), "worn", DARK)
g.box(0.28, 0.025, 0.12, (-0.62, 2.60, 0), "glow", rgb(255, 226, 170), glow=1)
lamp(x + 1.88, 2.5, -0.9, 34)
g = Frame(x + 1.35, 0, -0.75, -0.2, "contact-0")
g.box(0.08, 0.86, 0.08, (0, 0, 0), "worn", DARK)
g.box(0.36, 0.34, 0.26, (0, 0.86, 0), "worn", RED)
g.at(0, 1.20, 0).rod(0.13, 0.36, (-0.18, 0, 0), "worn", RED, axis="x", sides=10)
g.box(0.22, 0.03, 0.02, (0, 1.08, 0.135), "plain", INK)
g.box(0.20, 0.10, 0.012, (0, 0.92, 0.135), "plain", WHITE)
g.box(0.02, 0.16, 0.05, (0.19, 1.06, 0.0), "plain", YELLOW)
g = Frame(x - 2.35, 0, -0.85, 0.15)
for y, z, t in ((0.44, 0.0, 0), (0.44, 0.17, 0), (0.44, -0.17, 0)):
    g.box(1.5, 0.045, 0.14, (0, y, z), "boards", WOOD)
for y in (0.62, 0.80):
    g.box(1.5, 0.13, 0.035, (0, y, -0.28), "boards", WOOD)
for s in (-0.62, 0.62):
    g.box(0.05, 0.95, 0.05, (s, 0, -0.30), "worn", INK)
    g.box(0.05, 0.44, 0.05, (s, 0, 0.18), "worn", INK)
g = Frame(x + 4.3, 0, -0.75, -0.25)  # the scooter
for s in (-0.52, 0.52):
    g.rod(0.20, 0.09, (s, 0.20, -0.045), "worn", INK, axis="z", sides=12)
    g.rod(0.10, 0.10, (s, 0.20, -0.05), "worn", STEEL, axis="z", sides=10)
g.box(0.62, 0.10, 0.22, (0.0, 0.22, 0), "worn", TEAL)
g.box(0.52, 0.30, 0.24, (-0.40, 0.34, 0), "worn", TEAL, taper=0.84)
g.box(0.56, 0.08, 0.22, (-0.36, 0.64, 0), "weave", rgb(120, 70, 50))
g.at(0.46, 0.22, 0, 0, 0, 0.22).box(0.07, 0.66, 0.30, (0, 0.06, 0), "worn", TEAL)
g.at(0.46, 0.22, 0, 0, 0, 0.22).box(0.05, 0.16, 0.05, (0, 0.72, 0), "plain", STEEL)
g.box(0.05, 0.04, 0.50, (0.30, 1.02, 0), "plain", INK)
g.ball(0.07, (0.40, 0.92, 0), rgb(255, 236, 190), tex="glow", glow=0.9, sides=8, rings=4)
for px, size in ((x - 4.1, 2.3), (x + 5.9, 2.7), (x - 5.6, 1.9)):
    plant(Frame(px, -0.3, -1.9), size, rgb(90, 66, 52), 10, 0.3)
# The outside of the workshop, and its sign.
hang("sign1", BAYS[-1] + 1.15 if False else BAYS[-1] - 0.9, 2.35, 0.9, 0.28, frame=INK, glow=0.8) if False else None

# ---------------------------------------------------------------- light

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 24 if QUICK else 160
scene.cycles.max_bounces = 3 if QUICK else 5
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.42, 0.34, 0.62, 1)
bg.inputs[1].default_value = 0.55


def flip(co):
    """three.js axes to Blender's."""
    return (co[0], -co[2], co[1])


def add_light(kind, at, energy, color, size, look=None):
    data = bpy.data.lights.new("l", kind)
    data.energy, data.color = energy, color
    if kind == "POINT":
        data.shadow_soft_size = size
    elif kind == "AREA":
        data.shape, data.size, data.size_y = "RECTANGLE", *size
    else:
        data.angle = size
    obj = bpy.data.objects.new("l", data)
    obj.location = flip(at)
    if look:
        obj.rotation_euler = (Vector(flip(look)) - Vector(flip(at))).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(obj)


for lx, ly, lz2, strength, color, radius in LAMPS:
    add_light("POINT", (lx, ly, lz2), strength * 2.6, color, radius)
# Dusk through the windows, and a soft fill from the visitor's side so nothing is black.
for k, bay in enumerate(zip(BAYS, BAYS[1:])):
    for wx, w, lo, hi in WINDOWS[k]:
        cx = bay[0] + wx + w / 2
        add_light("AREA", (cx, (lo + hi) / 2 + 0.3, BACK - 0.5), 46 * w, (1.0, 0.52, 0.42), (w, hi - lo), (cx + 0.4, 0, 1.0))
add_light("SUN", (0, 5, 0), 1.3, (1.0, 0.60, 0.40), 0.25, (-2.0, 2.2, 2.6))
for k in range(12):
    add_light("AREA", (-4 + k * 9, 2.3, 6.5), 120, (0.80, 0.74, 1.0), (8, 2), (-4 + k * 9, 1.1, -1))


def to_object(name, p, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([flip(v) for v in p.v], [], p.f)
    uv = mesh.uv_layers.new(name="uv")
    uv.data.foreach_set("uv", np.array([c for c in p.uv], np.float32).ravel())
    light = mesh.color_attributes.new("light", "FLOAT_COLOR", "CORNER")
    mesh.color_attributes.active_color = light
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj


flat = bpy.data.materials.new("flat")
flat.use_nodes = True
nodes = flat.node_tree.nodes
nodes.clear()
out, diffuse = nodes.new("ShaderNodeOutputMaterial"), nodes.new("ShaderNodeBsdfDiffuse")
diffuse.inputs[0].default_value = (0.5, 0.46, 0.44, 1)
flat.node_tree.links.new(diffuse.outputs[0], out.inputs[0])

objects = {}
for name, p in TILES.items():
    objects["tile:" + name] = (to_object("tile:" + name, p), p)
for name, p in PARTS.items():
    if name == "static":  # one mesh may not pass 65535 corners, and a bay out of sight need not be drawn
        edges = [BAYS[0] - 1] + BAYS[1:] + [999]
        lists = [Part() for _ in edges[1:]]
        for f in p.f:
            cx = sum(p.v[i][0] for i in f) / len(f)
            span = max(p.v[i][0] for i in f) - min(p.v[i][0] for i in f)
            k = 0 if span > 30 else next(j for j in range(len(edges) - 1) if cx < edges[j + 1])
            lists[k].face([p.v[i] for i in f], [p.uv[i] for i in f], p.tint[f[0]], p.glow[f[0]])
        for k, q in enumerate(lists):
            if q.f:
                objects[f"bay:{k}"] = (to_object(f"bay:{k}", q), q)
    else:
        objects[name] = (to_object(name, p), p)
for obj, _ in objects.values():
    obj.data.materials.append(flat)
print(f"STAMP {time.time() - START:.1f} modelled, {len(objects)} meshes, {sum(len(f) - 2 for _, p in objects.values() for f in p.f)} triangles", flush=True)

# One joined copy is baked at once: each separate bake costs seconds.
order = list(objects.values())
bpy.ops.object.select_all(action="DESELECT")
copies = []
for obj, _ in order:
    c = obj.copy()
    c.data = obj.data.copy()
    scene.collection.objects.link(c)
    c.select_set(True)
    copies.append(c)
bpy.context.view_layer.objects.active = copies[0]
bpy.ops.object.join()
whole = copies[0]
for obj, _ in order:
    obj.hide_render = True
bpy.ops.object.select_all(action="DESELECT")
whole.select_set(True)
bpy.context.view_layer.objects.active = whole
whole.data.color_attributes.active_color = whole.data.color_attributes["light"]
scene.render.bake.target = "VERTEX_COLORS"
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
print(f"STAMP {time.time() - START:.1f} baked", flush=True)
light = np.empty(len(whole.data.loops) * 4, np.float32)
whole.data.color_attributes["light"].data.foreach_get("color", light)
light = light.reshape(-1, 4)[:, :3]

# Neighbours share their light, so a flat wall has no seams: average by place and direction.
co = np.empty(len(whole.data.vertices) * 3, np.float32)
whole.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
idx = np.empty(len(whole.data.loops), np.int32)
whole.data.loops.foreach_get("vertex_index", idx)
normals = np.repeat(np.array([p.normal for p in whole.data.polygons]), [p.loop_total for p in whole.data.polygons], axis=0)
keys = np.round(np.concatenate([co[idx] * 200, normals * 3], axis=1)).astype(np.int64)
_, inverse = np.unique(keys, axis=0, return_inverse=True)
inverse = inverse.ravel()
count = np.bincount(inverse)
for c in range(3):
    light[:, c] = (np.bincount(inverse, weights=light[:, c]) / count)[inverse]

# A corner under a rug or behind a window frame is black, and its black would run out over the open
# floor and wall. Such a corner takes the light of the open corners nearest to it on the same plane.
tree = BVHTree.FromPolygons([Vector(v) for v in co], [tuple(p.vertices) for p in whole.data.polygons])
middle = np.repeat(np.array([p.center for p in whole.data.polygons]), [p.loop_total for p in whole.data.polygons], axis=0)
first = np.unique(inverse, return_index=True)[1]
covered = np.zeros(len(count))
for k, (v, m, n) in enumerate(zip(co[idx], middle, normals)):
    way = Vector(n)
    _, face, _, far = tree.ray_cast(Vector(v * 0.98 + m * 0.02) + way * 0.001, way, 0.6)
    covered[inverse[k]] += far is not None and (far < 0.08 or face.dot(way) > 0.5)
covered = covered / count > 0.5
spots, facing = co[idx][first], normals[first]
planes = np.round(np.concatenate([facing * 50, (facing * spots).sum(1, keepdims=True) * 100], axis=1)).astype(np.int64)
plane = np.unique(planes, axis=0, return_inverse=True)[1].ravel()
value = light[first]
for g in np.unique(plane[covered]):
    here = np.flatnonzero((plane == g) & covered)
    open_ = np.flatnonzero((plane == g) & ~covered)
    if len(open_) < 4:
        continue
    for k in here:
        near = np.linalg.norm(spots[open_] - spots[k], axis=1)
        pick = np.argsort(near)[:6]
        if near[pick[0]] < 1.6:
            weight = 1 / (near[pick] + 0.02) ** 2
            value[k] = (value[open_[pick]] * weight[:, None]).sum(0) / weight.sum()
light = value[inverse]
print(f"STAMP {time.time() - START:.1f} {int(covered.sum())} covered corners lit by their neighbours", flush=True)

# A soft shoulder, then display space: the console multiplied in display space.
light = light * 1.25
light = light / (1 + light * 0.34)
shown = np.clip(light, 0, 1.6) ** (1 / 2.2)
print("light percentiles", np.percentile(shown, [2, 25, 50, 75, 98]).round(2))

pack = Pack()
at = 0
for (name, (obj, p)) in objects.items():
    n = len(obj.data.loops)
    tint = np.array(p.tint, np.float32)
    glow = np.array(p.glow, np.float32)[:, None]
    lit = shown[at:at + n]
    color = tint * (lit * (1 - glow) + 1.12 * glow) / 2  # halved, so light may go past white
    at += n
    gather(obj, pack, name=name, color=np.concatenate([np.clip(color, 0, 1), glow], axis=1), normals=False)
    if LOOK:
        attr = obj.data.color_attributes.new("show", "FLOAT_COLOR", "CORNER")
        lin = np.clip(color * 2, 0, 2) ** 2.2
        attr.data.foreach_set("color", np.concatenate([lin, np.ones((n, 1))], axis=1).astype(np.float32).ravel())
pack.extra["lamps"] = [[round(v, 3) for v in (lx, ly, lz2, s, *c)] for lx, ly, lz2, s, c, _ in LAMPS]
pack.save(os.path.join(WORK, "room.bin"))

if LOOK:
    bpy.data.objects.remove(whole)
    for light_obj in [o for o in scene.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(light_obj)
    for name, (obj, _) in objects.items():
        obj.hide_render = False
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        ns, ls = mat.node_tree.nodes, mat.node_tree.links
        ns.clear()
        o, em, tex, vc, mul = (ns.new("ShaderNode" + n) for n in ("OutputMaterial", "Emission", "TexImage", "VertexColor", "VectorMath"))
        tex.image = bpy.data.images.load(os.path.join(WORK, f"tile-{name[5:]}.png" if name.startswith("tile:") else "atlas.png"), check_existing=True)
        tex.interpolation = "Closest"
        vc.layer_name = "show"
        mul.operation = "MULTIPLY"
        ls.new(tex.outputs[0], mul.inputs[0])
        ls.new(vc.outputs[0], mul.inputs[1])
        ls.new(mul.outputs[0], em.inputs[0])
        ls.new(em.outputs[0], o.inputs[0])
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    bg.inputs[0].default_value = (0.9, 0.45, 0.3, 1)
    scene.cycles.samples = 4
    scene.view_settings.view_transform = "Standard"
    scene.render.resolution_x, scene.render.resolution_y = 640, 400
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 34
    scene.collection.objects.link(cam)
    scene.camera = cam
    views = {**STOP, "method-a": STOP["method"] - 4.5, "method-b": STOP["method"] + 4.5}
    for name, vx in views.items():
        cam.location = flip((vx, 1.75, 7.2))
        cam.rotation_euler = (math.radians(86), 0, 0)
        scene.render.filepath = os.path.join(WORK, f"look-{name}.png")
        bpy.ops.render.render(write_still=True)
print(f"STAMP {time.time() - START:.1f} DONE")
