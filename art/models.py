"""Build every model of the scene in Blender and export public/world/models.glb.

Run it inside Blender (Text editor or `blender -b -P art/models.py`). One unit
is one metre, the front of everything looks towards -Y. Textures come from the
page that art/textures.py paints; the site loads that page on its own, so the
GLB holds shapes and texture coordinates only.
"""
import math
import os

import bpy

ROOT = os.environ.get("CV_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORLD = os.path.join(ROOT, "public", "world")

# Rectangles on the texture page: x, y, width, height in pixels from the top left.
FACE = (0, 0, 64, 84)
HAIR = (65, 1, 30, 30)
SKIN = (97, 6, 14, 9)
SHIRT = (65, 33, 30, 46)
TROUSERS = (97, 17, 30, 46)
SHOE = (112, 0, 16, 16)
BLACK = (97, 65, 14, 14)
SHELL = (128, 0, 32, 32)
UNIT_FACE = (160, 0, 32, 32)
UNIT_SIDE = (192, 0, 32, 32)
FOOT = (224, 0, 16, 16)
JOB = (128, 32, 32, 32)
JOB_OK = (160, 32, 32, 32)
RACK = (0, 96, 48, 96)
RACK_SIDE = (48, 96, 16, 96)
SCREEN = (64, 96, 48, 36)
CRT = (112, 96, 32, 32)
KEYS = (144, 96, 48, 16)
DESK = (65, 145, 30, 30)
METAL = (96, 144, 32, 32)
# Both signs are six letters wide, SHIP with a blank on each side.
SIGN_REVIEW = (132.75, 144, 54, 16)
SIGN_SHIP = (132.75, 160, 54, 16)
SHUTTER = (192, 64, 64, 64)
BELT = (192, 128, 32, 32)
PANEL = (224, 128, 32, 32)


def uv(rect, u, v):
    """u runs right and v runs down, both 0 to 1, inside a rectangle of the page."""
    x, y, w, h = rect
    return ((x + 0.02 + u * (w - 0.04)) / 256, 1 - (y + 0.02 + v * (h - 0.04)) / 256)


class Shape:
    def __init__(self):
        self.verts, self.faces, self.uvs = [], [], []

    def face(self, points, coords):
        start = len(self.verts)
        self.verts.extend(points)
        self.faces.append(tuple(range(start, start + len(points))))
        self.uvs.extend(coords)

    def quad(self, a, b, c, d, rect):
        """Bottom left, bottom right, top right, top left, seen from outside."""
        self.face([a, b, c, d], [uv(rect, 0, 1), uv(rect, 1, 1), uv(rect, 1, 0), uv(rect, 0, 0)])

    def box(self, center, size, rect, front=None, back=None, top=None, bottom=None, sides=None, taper=1.0):
        cx, cy, cz = center
        w, d, h = (v / 2 for v in size)
        t = taper
        p = {
            (sx, sy, sz): (cx + sx * w * (t if sz > 0 else 1), cy + sy * d * (t if sz > 0 else 1), cz + sz * h)
            for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)
        }
        q = lambda *k: p[k]
        self.quad(q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1), front or rect)
        self.quad(q(1, 1, -1), q(-1, 1, -1), q(-1, 1, 1), q(1, 1, 1), back or rect)
        self.quad(q(1, -1, -1), q(1, 1, -1), q(1, 1, 1), q(1, -1, 1), sides or rect)
        self.quad(q(-1, 1, -1), q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), sides or rect)
        self.quad(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1), top or rect)
        self.quad(q(-1, 1, -1), q(1, 1, -1), q(1, -1, -1), q(-1, -1, -1), bottom or rect)

    def tube(self, rings, rect, n=6, turns=1.0):
        """Loft through (cx, cy, z, rx, ry) rings, listed from the top down."""
        def ring(r):
            cx, cy, z, rx, ry = r
            return [
                (cx + rx * math.sin(2 * math.pi * k / n), cy - ry * math.cos(2 * math.pi * k / n), z)
                for k in range(n)
            ]

        loops = [ring(r) for r in rings]
        top, bottom = rings[0][2], rings[-1][2]
        v = lambda z: (top - z) / (top - bottom)
        for a, b, ra, rb in zip(loops, loops[1:], rings, rings[1:]):
            for k in range(n):
                j = (k + 1) % n
                u0, u1 = abs((k * turns / n * 2) % 2 - 1), abs(((k + 1) * turns / n * 2) % 2 - 1)
                self.face(
                    [b[k], b[j], a[j], a[k]],
                    [uv(rect, u0, v(rb[2])), uv(rect, u1, v(rb[2])), uv(rect, u1, v(ra[2])), uv(rect, u0, v(ra[2]))],
                )
        flat = [uv(rect, 0.5 + 0.4 * math.sin(2 * math.pi * k / n), 0.5 - 0.4 * math.cos(2 * math.pi * k / n)) for k in range(n)]
        self.face(loops[0], flat)
        self.face(loops[-1][::-1], flat[::-1])

    def build(self, name, origin=(0, 0, 0), parent=None):
        ox, oy, oz = origin
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x - ox, y - oy, z - oz) for x, y, z in self.verts], [], self.faces)
        layer = mesh.uv_layers.new(name="page")
        for loop, coord in zip(layer.data, self.uvs):
            loop.uv = coord
        mesh.validate()
        return place(bpy.data.objects.new(name, mesh), origin, parent)


def place(obj, origin, parent):
    bpy.context.scene.collection.objects.link(obj)
    if parent:
        obj.parent = parent
        base = parent["origin"]
        obj.location = tuple(a - b for a, b in zip(origin, base))
    else:
        obj.location = origin
    obj["origin"] = list(origin)
    return obj


# ---------------------------------------------------------------- the figure
# Measurements are read off the 1254 px portrait: chin at 835, crown at 108.
K = 0.24 / 725
CHIN = 1.50


def px(x, y, depth):
    """A portrait pixel, `depth` metres in front of the middle of the head."""
    return ((x - 632) * K, 0.01 - depth, CHIN + (835 - y) * K)


def face_uv(x, y):
    u, v = (x - 322) / 620, (y - 60) / 814
    return uv(FACE, min(max(u, 0.01), 0.99), min(max(v, 0.01), 0.99))


def head(torso):
    s = Shape()
    # y, half width in front, half width behind, depth in front, depth behind
    rings = [
        (108, 70, 70, 0.030, 0.030),
        (138, 178, 170, 0.066, 0.066),
        (205, 246, 236, 0.094, 0.094),
        (300, 288, 276, 0.110, 0.108),
        (400, 300, 286, 0.114, 0.110),
        (464, 290, 276, 0.108, 0.104),
        (468, 210, 252, 0.092, 0.098),
        (540, 210, 236, 0.098, 0.088),
        (612, 202, 200, 0.099, 0.074),
        (690, 178, 166, 0.098, 0.058),
        (760, 138, 130, 0.096, 0.040),
        (808, 98, 96, 0.090, 0.022),
        (838, 52, 50, 0.076, 0.004),
    ]
    angles = [0, 32, 62, 90, 122, 154, 180, 206, 238, 270, 298, 328]

    def ring(r):
        y, wf, wb, df, db = r
        out = []
        for a in angles:
            t = math.radians(a)
            behind = math.cos(t) < -1e-6
            sx = math.copysign(abs(math.sin(t)) ** 0.85, math.sin(t)) if abs(math.sin(t)) > 1e-6 else 0
            w, d = (wb, db) if behind else (wf, df)
            out.append((632 + sx * w, y, d * math.copysign(abs(math.cos(t)) ** 0.8, math.cos(t)) if abs(math.cos(t)) > 1e-6 else 0))
        return out

    loops = [ring(r) for r in rings]
    n = len(angles)
    for i, (a, b) in enumerate(zip(loops, loops[1:])):
        for k in range(n):
            j = (k + 1) % n
            corners = [b[k], b[j], a[j], a[k]]
            # Seen edge on, the portrait would smear, so the sides get plain patches.
            in_front = k in (0, 1, 10, 11) or (k in (2, 9) and i > 7)
            if in_front and i not in (0, 5):
                coords = [face_uv(c[0], c[1]) for c in corners]
            else:
                hair = i < 6 or (i < 8 and k not in (2, 9))
                rect = HAIR if hair else SKIN
                v0, v1 = (i % 4) / 4, (i % 4 + 1) / 4
                u0, u1 = (k % 3) / 3, (k % 3 + 1) / 3
                coords = [uv(rect, u0, v1), uv(rect, u1, v1), uv(rect, u1, v0), uv(rect, u0, v0)]
            s.face([px(*c) for c in corners], coords)
    s.face([px(*c) for c in loops[0]], [uv(HAIR, 0.5 + 0.3 * math.sin(k), 0.5 + 0.3 * math.cos(k)) for k in range(n)])
    s.face([px(*c) for c in loops[-1][::-1]], [uv(SKIN, 0.5, 0.5)] * n)

    def patch(points):
        s.face([px(*p) for p in points], [face_uv(p[0], p[1]) for p in points])

    bridge, tip, base = (632, 500, 0.100), (632, 636, 0.126), (632, 672, 0.100)
    left, right = (574, 652, 0.098), (690, 652, 0.098)
    patch([bridge, left, tip])
    patch([bridge, tip, right])
    patch([left, base, tip])
    patch([tip, base, right])

    # Sunglasses: a front that wraps round the face, a rim and two arms.
    lens = [
        (404, 470, 540, 0.094), (440, 466, 588, 0.108), (520, 464, 600, 0.120), (600, 470, 578, 0.126),
        (632, 484, 520, 0.127),
        (664, 470, 578, 0.126), (744, 464, 600, 0.120), (824, 466, 588, 0.108), (860, 470, 540, 0.094),
    ]
    for (x0, t0, b0, d0), (x1, t1, b1, d1) in zip(lens, lens[1:]):
        patch([(x0, b0, d0), (x1, b1, d1), (x1, t1, d1), (x0, t0, d0)])
        s.quad(px(x0, t0, d0), px(x1, t1, d1), px(x1, t1, d1 - 0.012), px(x0, t0, d0 - 0.012), BLACK)
        s.quad(px(x0, b0, d0 - 0.012), px(x1, b1, d1 - 0.012), px(x1, b1, d1), px(x0, b0, d0), BLACK)
    for side in (-1, 1):
        x, _, z = px(632 + side * 224, 494, 0)
        s.box((x, -0.035, z), (0.007, 0.10, 0.013), BLACK)

    for side in (-1, 1):
        x = 632 + side * 212
        outer = 632 + side * 256
        a = [(x, 478, 0.020), (outer, 486, 0.004), (outer - side * 6, 590, 0.004), (x, 640, 0.018)]
        b = [(x, 478, -0.022), (outer, 486, -0.026), (outer - side * 6, 590, -0.020), (x, 640, -0.010)]
        order = (0, 1, 2, 3) if side < 0 else (3, 2, 1, 0)
        s.face([px(*a[k]) for k in order[::-1]] if side < 0 else [px(*a[k]) for k in order[::-1]], [face_uv(a[k][0], a[k][1]) for k in order[::-1]])
        for k in range(3):
            quad = [a[k], a[k + 1], b[k + 1], b[k]]
            s.face([px(*c) for c in quad], [uv(SKIN, 0.1, 0.1), uv(SKIN, 0.1, 0.9), uv(SKIN, 0.9, 0.9), uv(SKIN, 0.9, 0.1)])
        s.face([px(*b[k]) for k in order], [uv(SKIN, 0.4 + 0.1 * k, 0.5) for k in order])

    # Loose locks, so the outline is not a helmet.
    for x, y, d, dx, dy, dd in (
        (610, 112, 0.02, -70, -14, 0.03), (655, 112, 0.02, 80, -12, 0.03),
        (366, 452, 0.045, -4, 52, 0.004), (898, 452, 0.045, 4, 58, 0.004),
        (362, 452, 0.005, 6, 74, 0.0), (902, 452, 0.005, -6, 66, 0.0),
        (372, 452, -0.040, 4, 96, -0.004), (892, 452, -0.040, -4, 104, -0.004),
        (440, 456, 0.098, -16, 34, 0.004), (824, 456, 0.098, 16, 30, 0.004),
    ):
        s.face(
            [px(x - 34, y + 10, d), px(x + dx, y + dy, d + dd), px(x + 34, y + 10, d)],
            [uv(HAIR, 0, 0), uv(HAIR, 0.5, 1), uv(HAIR, 1, 0)],
        )
        s.face(
            [px(x + 34, y + 10, d - 0.03), px(x + dx, y + dy, d + dd), px(x - 34, y + 10, d - 0.03)],
            [uv(HAIR, 0, 0), uv(HAIR, 0.5, 1), uv(HAIR, 1, 0)],
        )
    return s.build("head", (0, 0.015, 1.485), torso)


def figure():
    root = place(bpy.data.objects.new("figure", None), (0, 0, 0), None)
    legs = Shape()
    legs.tube([(0, 0.01, 1.00, 0.158, 0.100), (0, 0.01, 0.92, 0.168, 0.108), (0, 0.01, 0.84, 0.150, 0.098)], TROUSERS, 8)
    for x in (-0.085, 0.085):
        legs.tube([(x, 0.01, 0.88, 0.084, 0.092), (x, 0.005, 0.50, 0.062, 0.068), (x * 1.08, 0.015, 0.09, 0.056, 0.064)], TROUSERS, 6)
        legs.box((x * 1.1, -0.035, 0.05), (0.095, 0.27, 0.10), SHOE, taper=0.86)
    legs.build("legs", (0, 0, 0), root)

    t = Shape()
    t.tube(
        [
            (0, 0.012, 1.486, 0.066, 0.058), (0, 0.014, 1.466, 0.118, 0.074), (0, 0.014, 1.430, 0.160, 0.090),
            (0, 0.010, 1.300, 0.166, 0.112), (0, 0.010, 1.120, 0.156, 0.104), (0, 0.010, 0.960, 0.164, 0.110),
        ],
        SHIRT, 8, 2,
    )
    t.tube([(0, 0.012, 1.560, 0.050, 0.050), (0, 0.012, 1.470, 0.060, 0.056)], SKIN, 8)
    torso = t.build("torso", (0, 0.01, 0.98), root)
    head(torso)

    for name, side in (("R", -1), ("L", 1)):
        x = side * 0.172
        a = Shape()
        a.tube([(x * 0.80, 0.012, 1.458, 0.024, 0.046), (x, 0.012, 1.420, 0.054, 0.062), (x * 1.10, 0.012, 1.200, 0.060, 0.066)], SHIRT, 6)
        a.tube([(x * 1.10, 0.012, 1.215, 0.042, 0.044), (x * 1.12, 0.012, 1.130, 0.038, 0.040)], SKIN, 6)
        arm = a.build("arm" + name, (x, 0.012, 1.425), torso)
        f = Shape()
        f.tube([(x * 1.12, 0.012, 1.150, 0.040, 0.042), (x * 1.14, 0.006, 1.040, 0.040, 0.040), (x * 1.16, 0.000, 0.900, 0.027, 0.030)], SKIN, 6)
        f.box((x * 1.16, -0.004, 0.855), (0.036, 0.080, 0.100), SKIN)
        f.box((x * 1.16 - side * 0.016, -0.040, 0.862), (0.024, 0.030, 0.056), SKIN)
        f.build("fore" + name, (x * 1.12, 0.012, 1.140), arm)


# ---------------------------------------------------------------- everything else
def unit():
    s = Shape()
    s.box((0, 0, 0.42), (0.42, 0.38, 0.34), SHELL, front=UNIT_FACE, sides=UNIT_SIDE, taper=0.92)
    s.box((0, 0, 0.60), (0.34, 0.30, 0.03), METAL)
    s.box((0.15, 0.13, 0.69), (0.018, 0.018, 0.20), METAL)
    s.box((0.15, 0.13, 0.80), (0.05, 0.05, 0.05), (165, 25, 10, 2))
    body = s.build("unit")
    for name, side in (("R", -1), ("L", 1)):
        leg = Shape()
        leg.box((side * 0.12, 0, 0.17), (0.08, 0.09, 0.20), METAL)
        leg.box((side * 0.12, -0.03, 0.035), (0.13, 0.22, 0.07), FOOT, taper=0.8)
        leg.build("unitLeg" + name, (side * 0.12, 0, 0.26), body)


def sign(shape, edge, half, y, low, high, rect):
    """A plate cut between its letters: every corner snaps to a whole pixel, and a cut through a letter tears it."""
    left, top, width, height = rect
    for k in range(6):
        a, b = (half * (k / 3 - 1), half * ((k + 1) / 3 - 1))
        strip = (left + width * k / 6, top, width / 6, height)
        shape.quad((a, y, low), (b, y, low), (b, y, high), (a, y, high), strip)
    # Plain plate beside the first and the last letter, so neither stands on the edge.
    for a, b in ((-edge, -half), (half, edge)):
        shape.quad((a, y, low), (b, y, low), (b, y, high), (a, y, high), (left + 2, top + 1.5, 1, 1))


def props():
    for name, rect in (("job", JOB), ("jobOk", JOB_OK)):
        s = Shape()
        s.box((0, 0, 0.15), (0.30, 0.30, 0.30), rect)
        s.build(name)

    s = Shape()
    s.box((0, 0, 1.05), (0.72, 0.80, 2.10), RACK_SIDE, front=RACK, top=METAL)
    s.build("rack")

    s = Shape()
    s.box((0, 0, 0.74), (1.70, 0.74, 0.05), DESK)
    for x in (-0.78, 0.78):
        s.box((x, 0, 0.36), (0.05, 0.66, 0.72), METAL)
    s.box((0.10, 0.10, 0.795), (0.30, 0.28, 0.06), CRT)
    s.box((0.10, 0.06, 1.02), (0.50, 0.20, 0.42), CRT)
    s.quad((-0.12, -0.045, 0.86), (0.32, -0.045, 0.86), (0.32, -0.045, 1.19), (-0.12, -0.045, 1.19), SCREEN)
    s.box((0.10, 0.26, 1.02), (0.36, 0.22, 0.30), CRT)
    s.box((0.10, -0.22, 0.78), (0.48, 0.17, 0.03), KEYS)
    s.box((-0.52, 0.02, 0.89), (0.20, 0.42, 0.25), CRT)
    s.build("desk")

    s = Shape()
    s.box((0, 0, 0.44), (1.10, 0.52, 0.88), PANEL, front=PANEL)
    s.box((0, 0, 0.90), (1.18, 0.60, 0.05), DESK)
    sign(s, 0.54, 0.47, -0.285, 0.46, 0.78, SIGN_REVIEW)
    s.build("counter")

    s = Shape()
    s.box((0, 0, 0.86), (4.0, 0.50, 0.10), METAL, top=BELT)
    for x in (-1.8, -0.6, 0.6, 1.8):
        s.box((x, 0, 0.41), (0.10, 0.40, 0.82), METAL)
    s.build("belt")

    s = Shape()
    for x in (-0.95, 0.95):
        s.box((x, 0, 1.15), (0.26, 0.40, 2.30), PANEL)
    s.box((0, 0, 2.48), (2.30, 0.46, 0.42), PANEL)
    sign(s, 0.82, 0.80, -0.255, 2.29, 2.67, SIGN_SHIP)
    s.build("gate")

    s = Shape()
    s.box((0, 0, 1.15), (1.64, 0.06, 2.30), SHUTTER)
    s.build("shutter", (0, 0, 2.30))

    s = Shape()
    s.box((0, 0, 2.2), (0.09, 0.09, 4.4), METAL)
    s.box((0, -0.24, 4.32), (0.50, 0.70, 0.08), PANEL)
    s.box((0, 0, 0.06), (0.34, 0.34, 0.12), METAL)
    s.build("mast")


def main():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)
    figure()
    unit()
    props()

    image = bpy.data.images.load(os.path.join(WORLD, "page.png"), check_existing=True)
    image.reload()
    mat = bpy.data.materials.get("page") or bpy.data.materials.new("page")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Roughness"].default_value = 1
    tex = next((n for n in nodes if n.type == "TEX_IMAGE"), None) or nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.interpolation = "Closest"
    mat.node_tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])

    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        obj.data.materials.clear()
        obj.data.materials.append(mat)

    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(WORLD, "models.glb"),
        export_format="GLB",
        export_materials="NONE",
        export_animations=False,
        export_yup=True,
    )
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print("exported", len(bpy.data.objects), "objects,", tris, "triangles,", os.path.getsize(os.path.join(WORLD, "models.glb")), "bytes")


main()
