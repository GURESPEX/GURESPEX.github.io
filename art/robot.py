"""The AI agents: a tracked base, a boxy hull, a neck and two screens for eyes. Our own design.

    blender -b --factory-startup --python-exit-code 1 --python art/robot.py -- <work folder> [look]

Each moving part is its own mesh around its own pivot, listed with its parent.
Reads <work>/atlas.json, writes <work>/robot.bin.
"""
import json
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from pack import Pack, gather  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:]
WORK, LOOK = ARGS[0], "look" in ARGS
ATLAS = json.load(open(os.path.join(WORK, "atlas.json"), encoding="utf8"))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# tint alpha: 1 means "the colour of this robot", 0 keeps the tint as it is.
HULL = (1, 1, 1, 1)


def rgb(r, g, b):
    return (r / 255, g / 255, b / 255, 0)


DARK, INK, STEEL, LIGHT, RUBBER, BRASS, WHITE = rgb(86, 90, 106), rgb(40, 42, 56), rgb(186, 192, 204), rgb(232, 228, 214), rgb(66, 66, 76), rgb(214, 168, 90), rgb(255, 255, 255)


def spot(name):
    x, y, w, h = ATLAS["rects"][name]
    s = ATLAS["size"]
    return [((x + a * w) / s, 1 - (y + b * h) / s) for a, b in ((0, 1), (1, 1), (1, 0), (0, 0))]


class Mesh:
    def __init__(self, name, parent, pivot):
        self.name, self.parent, self.pivot = name, parent, pivot
        self.v, self.f, self.uv, self.c = [], [], [], []

    def face(self, pts, uv, tint):
        k = len(self.v)
        self.v += pts
        self.f.append(tuple(range(k, k + len(pts))))
        self.uv += uv
        self.c += [tint] * len(pts)

    def quad(self, pts, tex, tint):
        self.face(pts, spot(tex), tint)

    def prism(self, outline, x0, x1, tex="worn", tint=HULL, bevel=0.0, side=None):
        """An outline in (z, y), counter clockwise seen from +x, pushed along x. bevel pulls the ends in."""
        n = len(outline)
        cz, cy = sum(z for z, _ in outline) / n, sum(y for _, y in outline) / n
        inner = [(cz + (z - cz) * (1 - bevel), cy + (y - cy) * (1 - bevel)) for z, y in outline]
        b = min(0.02, abs(x1 - x0) * 0.25) if bevel else 0
        rings = [(x0, inner), (x0 + b, outline), (x1 - b, outline), (x1, inner)] if bevel else [(x0, outline), (x1, outline)]
        for (xa, ra), (xb, rb) in zip(rings, rings[1:]):
            for k in range(n):
                j = (k + 1) % n
                self.quad([(xa, ra[k][1], ra[k][0]), (xa, ra[j][1], ra[j][0]), (xb, rb[j][1], rb[j][0]), (xb, rb[k][1], rb[k][0])][::-1], tex, tint)
        for x, ring, flip in ((x0, rings[0][1], False), (x1, rings[-1][1], True)):
            zs, ys = [z for z, _ in ring], [y for _, y in ring]
            x_, y_, w, h = ATLAS["rects"][side or tex]
            s = ATLAS["size"]
            uv = [((x_ + w * (0.04 + 0.92 * (z - min(zs)) / (max(zs) - min(zs)))) / s, 1 - (y_ + h * (0.96 - 0.92 * (y - min(ys)) / (max(ys) - min(ys)))) / s) for z, y in ring]
            pts = [(x, y, z) for z, y in ring]
            self.face(pts if flip else pts[::-1], uv if flip else uv[::-1], tint)

    def box(self, w, h, d, at, tex="worn", tint=HULL, front=None, bevel=0.0):
        x, y, z = at
        self.prism([(z + d / 2, y), (z + d / 2, y + h), (z - d / 2, y + h), (z - d / 2, y)][::-1], x - w / 2, x + w / 2, tex, tint, bevel)
        if front:
            e = z + d / 2 + 0.002
            self.quad([(x - w * 0.44, y + h * 0.06, e), (x + w * 0.44, y + h * 0.06, e), (x + w * 0.44, y + h * 0.94, e), (x - w * 0.44, y + h * 0.94, e)], front, WHITE)

    def rod(self, r, l, at, axis="x", tex="plain", tint=STEEL, sides=10, r2=None):
        x, y, z = at
        r2 = r if r2 is None else r2
        def ring(rad, t):
            out = []
            for k in range(sides):
                a = 2 * math.pi * k / sides
                c, s = math.cos(a) * rad, math.sin(a) * rad
                out.append({"x": (x + t, y + c, z + s), "y": (x + s, y + t, z + c), "z": (x + c, y + s, z + t)}[axis])
            return out
        a, b = ring(r, 0), ring(r2, l)
        for k in range(sides):
            j = (k + 1) % sides
            self.quad([a[k], a[j], b[j], b[k]], tex, tint)
        uv = spot(tex)
        self.face(b, [uv[0]] * sides, tint)
        self.face(a[::-1], [uv[0]] * sides, tint)


parts = []


def part(name, parent=-1, pivot=(0, 0, 0)):
    m = Mesh(name, parent, pivot)
    parts.append(m)
    return m


# The base: a chassis between two tracks. The tracks' texture runs as it drives.
base = part("base")
base.box(0.24, 0.13, 0.34, (0, 0.09, 0), "worn", DARK)
base.box(0.30, 0.05, 0.10, (0, 0.10, 0.17), "hazard", WHITE)
base.rod(0.055, 0.06, (0, 0.20, 0), "y", "plain", STEEL, 10)
for s, name in ((-1, "trackL"), (1, "trackR")):
    t = part(name, 0)
    # A belt round three wheels: flat below, a slope up in front and behind.
    out = [(0.13, 0.0), (0.225, 0.075), (0.225, 0.115), (0.10, 0.215), (-0.10, 0.215), (-0.225, 0.115), (-0.225, 0.075), (-0.13, 0.0)]
    x0, x1 = s * 0.20 - 0.052, s * 0.20 + 0.052
    total, run = sum(math.dist(a, b) for a, b in zip(out, out[1:] + out[:1])), 0
    rx, ry, rw, rh = ATLAS["rects"]["tread"]
    size = ATLAS["size"]
    for a, b in zip(out, out[1:] + out[:1]):
        u0, u1 = run / total * 4, (run + math.dist(a, b)) / total * 4
        run += math.dist(a, b)
        # u past one wraps inside the page's shader, so the belt can run.
        uv = [(u0, 0), (u0, 1), (u1, 1), (u1, 0)]
        t.face([(x0, a[1], a[0]), (x1, a[1], a[0]), (x1, b[1], b[0]), (x0, b[1], b[0])], uv, RUBBER)
    w = part(name + "Wheels", 0)
    for z, y, r in ((0.145, 0.095, 0.072), (-0.145, 0.095, 0.072), (0, 0.075, 0.060)):
        w.rod(r, 0.03, (s * 0.20 + (0.040 if s > 0 else -0.070), y, z), "x", "worn", STEEL, 10)
        w.rod(r * 0.45, 0.036, (s * 0.20 + (0.044 if s > 0 else -0.080), y, z), "x", "plain", HULL, 8)
    plate = [(0.10, 0.018), (0.20, 0.08), (0.20, 0.11), (0.09, 0.20), (-0.09, 0.20), (-0.20, 0.11), (-0.20, 0.08), (-0.10, 0.018)]
    w.prism(plate, s * 0.20 - 0.046, s * 0.20 + 0.046, "worn", INK)

# The hull: a box with cut corners, a belly door, a badge and a pack on its back.
body = part("body", 0, (0, 0.25, 0))
shell = [(-0.17, 0.02), (0.15, 0.0), (0.19, 0.05), (0.18, 0.27), (0.13, 0.32), (-0.13, 0.32), (-0.19, 0.27), (-0.20, 0.06)]
body.prism(shell, -0.20, 0.20, "hull", HULL, 0.10, "hull")
body.quad([(-0.135, 0.055, 0.193), (0.135, 0.055, 0.193), (0.135, 0.17, 0.190), (-0.135, 0.17, 0.190)], "vent", WHITE)
body.box(0.30, 0.018, 0.02, (0, 0.176, 0.185), "plain", INK)
body.box(0.20, 0.20, 0.07, (0, 0.06, -0.215), "worn", DARK)
body.rod(0.028, 0.18, (-0.06, 0.07, -0.265), "y", "plain", BRASS, 8)
body.rod(0.028, 0.18, (0.06, 0.07, -0.265), "y", "plain", STEEL, 8)
body.rod(0.006, 0.24, (0.15, 0.30, -0.12), "y", "plain", STEEL, 5)
body.box(0.20, 0.025, 0.14, (0, 0.315, 0), "worn", DARK)
badge = part("badge", 3 + 2, (0, 0.25, 0))
badge.quad([(0.045, 0.20, 0.190), (0.125, 0.20, 0.190), (0.120, 0.28, 0.184), (0.045, 0.28, 0.184)], "badge0", WHITE)
beacon = part("beacon", 5, (0, 0.25, 0))  # lit by status
beacon.rod(0.022, 0.03, (0.15, 0.54, -0.12), "y", "glow", WHITE, 8, 0.012)
beacon.quad([(-0.12, 0.225, 0.190), (0.02, 0.225, 0.190), (0.02, 0.25, 0.188), (-0.12, 0.25, 0.188)], "glow", WHITE)

# The neck is two bars, and the head two tubes with a screen in each.
neck = part("neck", 5, (0, 0.335, 0))
neck.rod(0.022, 0.10, (0, 0, 0), "y", "plain", STEEL, 8)
neck.rod(0.036, 0.025, (0, 0.0, 0), "y", "worn", DARK, 10)
neck.box(0.05, 0.05, 0.05, (0, 0.085, 0), "worn", DARK)
head = part("head", 9 if False else 8, (0, 0.12, 0))
head.box(0.07, 0.07, 0.10, (0, 0.0, 0.0), "worn", DARK)
head.rod(0.02, 0.20, (-0.10, 0.065, 0.0), "x", "plain", STEEL, 6)
for s in (-1, 1):
    eye = part("eyeL" if s < 0 else "eyeR", 9, (s * 0.088, 0.065, 0))
    o = 0.0
    sides = 8
    for (z0, r0), (z1, r1), tex, c in (((-0.10, 0.050), (-0.075, 0.068), "worn", DARK), ((-0.075, 0.068), (0.06, 0.078), "worn", HULL), ((0.06, 0.078), (0.125, 0.086), "worn", HULL), ((0.125, 0.086), (0.125, 0.070), "plain", INK), ((0.125, 0.070), (0.10, 0.066), "plain", INK)):
        def ring(z, r):
            return [(math.cos(2 * math.pi * (k + 0.5) / sides) * r, math.sin(2 * math.pi * (k + 0.5) / sides) * r, z) for k in range(sides)]
        a, b = ring(z0, r0), ring(z1, r1)
        for k in range(sides):
            j = (k + 1) % sides
            eye.quad([a[k], a[j], b[j], b[k]], tex, c)
    back = [(math.cos(2 * math.pi * (k + 0.5) / sides) * 0.05, math.sin(2 * math.pi * (k + 0.5) / sides) * 0.05, -0.10) for k in range(sides)]
    eye.face(back[::-1], [spot("plain")[0]] * sides, DARK)
    eye.box(0.11, 0.014, 0.05, (0, 0.078, 0.105), "worn", HULL)
    screen = part("screenL" if s < 0 else "screenR", len(parts) - 1, (0, 0, 0))
    pts = [(math.cos(2 * math.pi * (k + 0.5) / sides) * 0.068, math.sin(2 * math.pi * (k + 0.5) / sides) * 0.068, 0.102) for k in range(sides)]
    # 0..1 over the screen: the page adds the place of the drawing that is on.
    screen.face(pts, [(0.5 + x / 0.136, 0.5 + y / 0.136) for x, y, _ in pts], WHITE)

# Two arms from the shoulders, each with a two finger grip.
for s in (-1, 1):
    arm = part("armL" if s < 0 else "armR", 5, (s * 0.215, 0.215, 0.02))
    arm.rod(0.045, 0.04, (0 if s > 0 else -0.04, 0, 0), "x", "worn", DARK, 10)
    arm.box(0.045, 0.06, 0.20, (s * 0.032, -0.03, 0.10), "worn", HULL)
    arm.rod(0.016, 0.10, (s * 0.032, 0, 0.19), "z", "plain", STEEL, 6)
    grip = part("gripL" if s < 0 else "gripR", len(parts) - 1, (s * 0.032, 0, 0.28))
    grip.box(0.05, 0.075, 0.03, (0, -0.0375, 0.0), "worn", DARK)
    for y in (-0.034, 0.022):
        grip.box(0.045, 0.014, 0.075, (0, y, 0.045), "worn", STEEL)

index = {m.name: k for k, m in enumerate(parts)}
parent = {"trackL": "base", "trackLWheels": "base", "trackR": "base", "trackRWheels": "base", "body": "base", "badge": "body", "beacon": "body", "neck": "body", "head": "neck", "eyeL": "head", "eyeR": "head",
          "screenL": "eyeL", "screenR": "eyeR", "armL": "body", "armR": "body", "gripL": "armL", "gripR": "armR"}
pack = Pack()
objects = []


def add(m, group, extra):
    mesh = bpy.data.meshes.new(m.name)
    mesh.from_pydata([(x, -z, y) for x, y, z in m.v], [], m.f)
    mesh.uv_layers.new(name="uv").data.foreach_set("uv", np.array(m.uv, np.float32).ravel())
    mesh.validate()
    obj = bpy.data.objects.new(m.name, mesh)
    scene.collection.objects.link(obj)
    gather(obj, pack, name=m.name, color=m.c, extra={"group": group, **extra})
    objects.append((obj, m))


for m in parts:
    pivot = (0, 0, 0) if m.name in ("badge", "beacon") else m.pivot
    if m.name in ("badge", "beacon"):  # drawn in the body's own space already, less its pivot
        m.v = [(x, y - 0.0, z) for x, y, z in m.v]
    add(m, "robot", {"parent": parent.get(m.name), "pivot": pivot})

# What they carry: a crate with a paper label on top and in front.
c = Mesh("crate", None, (0, 0, 0))
c.box(0.36, 0.30, 0.36, (0, 0, 0), "crate", WHITE, bevel=0.0)
add(c, "crate", {"parent": None, "pivot": (0, 0, 0)})
l = Mesh("label", None, (0, 0, 0))
l.face([(-0.09, 0.07, 0.183), (0.09, 0.07, 0.183), (0.09, 0.25, 0.183), (-0.09, 0.25, 0.183)], [(0, 0), (1, 0), (1, 1), (0, 1)], WHITE)
l.face([(-0.09, 0.303, 0.09), (0.09, 0.303, 0.09), (0.09, 0.303, -0.09), (-0.09, 0.303, -0.09)], [(0, 0), (1, 0), (1, 1), (0, 1)], WHITE)
add(l, "crate", {"parent": "crate", "pivot": (0, 0, 0)})
# The big screen of the games corner, in its own space.
t = Mesh("tv", None, (0, 0, 0))
t.face([(-0.54, 0.0, 0), (0.54, 0.0, 0), (0.54, 0.81, 0), (-0.54, 0.81, 0)], [(0, 0), (1, 0), (1, 1), (0, 1)], WHITE)
add(t, "tv", {"parent": None, "pivot": (0, 0, 0)})
pack.extra["rects"] = {k: v for k, v in ATLAS["rects"].items() if k.startswith(("eye-", "label", "badge", "tv", "tread"))}
pack.extra["size"] = ATLAS["size"]
pack.save(os.path.join(WORK, "robot.bin"))
