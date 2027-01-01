"""Build the owner's figure: a real body mesh, dressed by cloth simulation, baked down to a PS1-sized model.

    blender -b --factory-startup --python-exit-code 1 --python art/person.py -- <makehuman data folder> <portrait.png> <work folder> [quick]

The MakeHuman base mesh, targets, rig and weights are CC0 (see README). The
portrait is only projected on the front of the face and then baked to texels.
Writes <work>/person.bin and <work>/person.png.
"""
import hashlib
import json
import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import Pack, gather  # noqa: E402

ARGS = sys.argv[sys.argv.index("--") + 1:]
MH, PORTRAIT, WORK = ARGS[:3]
QUICK = "quick" in ARGS
SIZE = 1024
HEIGHT = 1.70

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
START = time.time()


def stamp(what):
    print(f"STAMP {time.time() - START:6.1f} {what}", flush=True)


# ---------------------------------------------------------------- the body data

def load_body():
    verts, faces, groups, group = [], [], [], None
    with open(os.path.join(MH, "base.obj"), encoding="utf8") as file:
        for line in file:
            if line.startswith("v "):
                verts.append([float(x) for x in line.split()[1:4]])
            elif line.startswith("g "):
                group = line.split()[1]
            elif line.startswith("f "):
                faces.append([int(t.split("/")[0]) - 1 for t in line.split()[1:]])
                groups.append(group)
    verts = np.array(verts)
    shape = {
        "asian-male-young": 1,
        "universal-male-young-averagemuscle-averageweight": 0.6,
        "universal-male-young-averagemuscle-minweight": 0.4,
        "proportions/male-young-averagemuscle-averageweight-idealproportions": 0.55,
    }
    for name, weight in shape.items():
        with open(os.path.join(MH, "targets", "macrodetails", name + ".target"), encoding="utf8") as file:
            for line in file:
                if line[0] != "#" and line.strip():
                    i, *d = line.split()
                    verts[int(i)] += weight * np.array([float(x) for x in d])
    return verts, faces, groups


RAW, FACES, GROUPS = load_body()


def inside_mouth(face):
    return all(abs(RAW[i][0]) < 0.34 and 6.12 < RAW[i][1] < 6.72 and 0.3 < RAW[i][2] < 1.24 for i in face)


BODY_FACES = [f for f, g in zip(FACES, GROUPS) if g == "body" and not inside_mouth(f)]
TIGHTS = [f for f, g in zip(FACES, GROUPS) if g == "helper-tights"]
body_ids = sorted({i for f in BODY_FACES for i in f})
LOW = RAW[body_ids, 1].min()
S = HEIGHT / (RAW[body_ids, 1].max() - LOW)


def to_world(p):
    """MakeHuman decimetres, y up, facing +z, to metres, z up, facing -y."""
    return Vector((p[0] * S, -p[2] * S, (p[1] - LOW) * S))


POS = [to_world(p) for p in RAW]

with open(os.path.join(MH, "rigs", "default.mhskel"), encoding="utf8") as file:
    SKEL = json.load(file)
JOINT = {k: to_world(RAW[v].mean(0)) for k, v in SKEL["joints"].items()}


def joint(bone, end="head"):
    return JOINT[SKEL["bones"][bone][end]]


# Which of the 163 rig bones each of ours takes over.
OURS = {
    "hips": ("root", "pelvis", "spine05"), "spine": ("spine04", "spine03"), "chest": ("spine02", "spine01", "breast"),
    "neck": ("neck",), "clav": ("clavicle", "shoulder01"), "arm": ("upperarm",), "fore": ("lowerarm",),
    "hand": ("wrist", "metacarpal"), "thumb": ("finger1",), "fing": ("finger2-1", "finger3-1", "finger4-1", "finger5-1"),
    "tips": ("finger",), "thigh": ("upperleg",), "shin": ("lowerleg",), "toe": ("toe",), "foot": ("foot",),
}
SIDED = {"clav", "arm", "fore", "hand", "thumb", "fing", "tips", "thigh", "shin", "foot", "toe"}


def our_bone(name):
    for ours, prefixes in OURS.items():
        if name.startswith(prefixes):
            return ours + name[-2:] if ours in SIDED else ours
    return "head"


with open(os.path.join(MH, "rigs", "default_weights.mhw"), encoding="utf8") as file:
    SOURCE_WEIGHTS = json.load(file)["weights"]
WEIGHT = [dict() for _ in RAW]
for name, pairs in SOURCE_WEIGHTS.items():
    bone = our_bone(name)
    for i, w in pairs:
        WEIGHT[i][bone] = WEIGHT[i].get(bone, 0) + w


# ---------------------------------------------------------------- materials, painted in nodes and baked

def material(name, color, grain=0.0, scale=900, rough=1.0, stretch=(1, 1, 1)):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfDiffuse")
    links.new(bsdf.outputs[0], out.inputs[0])
    lin = [((c / 255 + 0.055) / 1.055) ** 2.4 for c in color] + [1]
    if grain:
        coord = nodes.new("ShaderNodeTexCoord")
        mapping = nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = stretch
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale
        noise.inputs["Detail"].default_value = 3
        ramp = nodes.new("ShaderNodeMix")
        ramp.data_type = "RGBA"
        links.new(coord.outputs["Object"], mapping.inputs[0])
        links.new(mapping.outputs[0], noise.inputs["Vector"])
        links.new(noise.outputs[0], ramp.inputs[0])
        ramp.inputs[6].default_value = [max(0, c * (1 - grain)) for c in lin[:3]] + [1]
        ramp.inputs[7].default_value = [min(1, c * (1 + grain)) for c in lin[:3]] + [1]
        links.new(ramp.outputs[2], bsdf.inputs[0])
    else:
        bsdf.inputs[0].default_value = lin
    return mat


SKIN = (206, 158, 128)
M = {
    "skin": material("skin", SKIN, 0.05, 60),
    "tee": material("tee", (38, 39, 46), 0.18, 420),
    "shirt": material("shirt", (176, 172, 160), 0.10, 340, stretch=(1, 1, 3)),
    "shirtDark": material("shirtDark", (140, 136, 126), 0.08, 340),
    "cargo": material("cargo", (48, 75, 132), 0.24, 380, stretch=(1, 1, 2.5)),
    "cargoDark": material("cargoDark", (34, 54, 100), 0.18, 380),
    "hair": material("hair", (34, 31, 33), 0.75, 90, stretch=(1, 1, 0.12)),
    "black": material("black", (22, 22, 27)),
    "lens": material("lens", (30, 33, 44)),
    "steel": material("steel", (176, 180, 190)),
    "graphite": material("graphite", (74, 78, 92), 0.05, 200),
    "white": material("white", (236, 236, 232), 0.03, 300),
    "offwhite": material("offwhite", (214, 213, 207), 0.05, 300),
    "sole": material("sole", (232, 226, 208), 0.05, 200),
    "orange": material("orange", (240, 98, 34)),
    "cobalt": material("cobalt", (58, 84, 220)),
    "sock": material("sock", (226, 226, 226), 0.08, 300),
    "screen": material("screen", (110, 214, 190)),
}


def face_material():
    """The portrait on the front of the face, fading to plain skin round the sides."""
    mat = material("face", SKIN, 0.05, 60)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_DIFFUSE")
    skin = bsdf.inputs[0].links[0].from_socket
    uv = nodes.new("ShaderNodeUVMap")
    uv.uv_map = "photo"
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(PORTRAIT)
    tex.extension = "EXTEND"
    attr = nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "front"
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    links.new(uv.outputs[0], tex.inputs[0])
    links.new(attr.outputs[0], mix.inputs[0])
    links.new(skin, mix.inputs[6])
    links.new(tex.outputs[0], mix.inputs[7])
    links.new(mix.outputs[2], bsdf.inputs[0])
    return mat


M["face"] = face_material()


# ---------------------------------------------------------------- helpers

def make(name, verts, faces, mats="skin"):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    for m in ([mats] if isinstance(mats, str) else mats):
        mesh.materials.append(M[m])
    return obj


def take(faces, keep):
    """A sub mesh of the source faces whose corners all pass keep(raw position)."""
    chosen = [f for f in faces if all(keep(RAW[i]) for i in f)]
    ids = sorted({i for f in chosen for i in f})
    at = {i: k for k, i in enumerate(ids)}
    return ids, [[at[i] for i in f] for f in chosen]


def only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def apply_all(obj):
    only(obj)
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def inflate(obj, amount):
    obj.data.update()
    normals = [v.normal.copy() for v in obj.data.vertices]
    for v, n in zip(obj.data.vertices, normals):
        v.co += n * (amount(v.co) if callable(amount) else amount)


def duplicate(obj, name):
    copy = obj.copy()
    copy.data = obj.data.copy()
    copy.name = name
    scene.collection.objects.link(copy)
    return copy


def decimate(obj, triangles, mirror=True):
    now = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    mod = obj.modifiers.new("d", "DECIMATE")
    mod.ratio = min(1, triangles / now)
    mod.use_symmetry = mirror
    mod.symmetry_axis = "X"
    apply_all(obj)


def fair(obj, rounds=4):
    """Evens out the open edges: hems and openings are sewn lines, not torn ones."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for _ in range(rounds):
        moved = {}
        for v in bm.verts:
            rim = [e.other_vert(v).co for e in v.link_edges if e.is_boundary]
            if len(rim) == 2:
                moved[v] = v.co * 0.4 + (rim[0] + rim[1]) * 0.3
        for v, co in moved.items():
            v.co = co
    bm.to_mesh(obj.data)
    bm.free()


def calm(obj, amount, rounds):
    """Irons the cloth where amount(place) says so, and leaves the creases elsewhere."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    weights = {v: amount(v.co) for v in bm.verts}
    for _ in range(rounds):
        moved = {v: v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges), w * 0.7) for v, w in weights.items() if w > 0 and not v.is_boundary}
        for v, co in moved.items():
            v.co = co
    bm.to_mesh(obj.data)
    bm.free()


def smooth(obj, on=True):
    for p in obj.data.polygons:
        p.use_smooth = on


def join(name, objs):
    only(objs[0])
    for o in objs:
        o.select_set(True)
    bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


def box(name, size, at, mat, turn=None, taper=1.0):
    x, y, z = (s / 2 for s in size)
    v = [Vector((sx * x * (taper if sz > 0 else 1), sy * y * (taper if sz > 0 else 1), sz * z)) for sz in (-1, 1) for sy in (-1, 1) for sx in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    if turn is not None:
        v = [turn @ p for p in v]
    return make(name, [p + Vector(at) for p in v], f, mat)


def tube(name, path, radius, mat, sides=6, flat=1.0, close=False):
    """A tube along points. radius may be a list. flat squeezes it across its second axis."""
    verts, faces = [], []
    n = len(path)
    radii = radius if isinstance(radius, (list, tuple)) else [radius] * n
    last = Vector((0, 0, 1))
    for i, p in enumerate(path):
        t = (Vector(path[min(i + 1, n - 1)]) - Vector(path[max(i - 1, 0)])).normalized()
        side = t.cross(last)
        side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
        up = side.cross(t).normalized()
        for k in range(sides):
            a = 2 * math.pi * k / sides
            verts.append(Vector(p) + side * math.cos(a) * radii[i] + up * math.sin(a) * radii[i] * flat)
    for i in range(n - 1):
        for k in range(sides):
            a, b = i * sides + k, i * sides + (k + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple(range((n - 1) * sides, n * sides)))
    return make(name, verts, faces, mat)


LOWS = []  # (low object, [high objects], texel weight)


# ---------------------------------------------------------------- body, head and hands

ids, faces = take(BODY_FACES, lambda p: True)
body = make("body", [POS[i] for i in ids], faces)
collider = duplicate(body, "collider")

PHOTO = 1254  # the portrait's side in pixels
ROWS = [(8.3, 60), (7.45, 410), (6.97, 528), (6.61, 652), (6.40, 722), (6.06, 834), (5.6, 980), (4.5, 1300)]
COLS = [(-1.2, 250), (-0.86, 378), (-0.62, 436), (0, 630), (0.62, 826), (0.86, 893), (1.2, 1010)]


def lerp(table, x):
    if (table[0][0] > table[-1][0]):
        table = table[::-1]
    if x <= table[0][0]:
        return table[0][1]
    for (a, va), (b, vb) in zip(table, table[1:]):
        if x <= b:
            return va + (vb - va) * (x - a) / (b - a)
    return table[-1][1]


eyes = [f for f, g in zip(FACES, GROUPS) if g in ("helper-l-eye", "helper-r-eye")]
ids, faces = take(BODY_FACES + eyes, lambda p: p[1] > 5.05 - 0.28 * p[2] and abs(p[0]) < 1.15 and p[1] > 4.6)
head = make("headHigh", [POS[i] for i in ids], faces, "face")
smooth(head)
uv = head.data.uv_layers.new(name="photo")
front = head.data.color_attributes.new("front", "FLOAT_COLOR", "POINT")
for v, i in zip(head.data.vertices, ids):
    p = RAW[i]
    facing = -v.normal.y
    f = min(1, max(0, (facing - 0.12) / 0.33)) * min(1, max(0, (lerp([(5.9, 0.30), (6.1, 0.42), (6.4, 0.58), (6.7, 0.64), (7.4, 0.66), (8.2, 0.6)], p[1]) - abs(p[0])) / 0.13)) * min(1, max(0, (p[1] - 5.35) / 0.35))
    # Under the jaw the photo is a shadow, not a chin.
    if p[1] < 6.2 and v.normal.z < -0.45:
        f = 0
    front.data[v.index].color = (f, f, f, 1)
for loop in head.data.loops:
    p = RAW[ids[loop.vertex_index]]
    uv.data[loop.index].uv = (lerp(COLS, p[0]) / PHOTO, 1 - lerp(ROWS, p[1]) / PHOTO)
low = duplicate(head, "head")
decimate(low, 760)
smooth(low)
LOWS.append((low, [head], 2.0))

for side, sign in (("L", 1), ("R", -1)):
    ids, faces = take(BODY_FACES, lambda p: p[0] * sign > 3.35)
    hand = make("handHigh" + side, [POS[i] for i in ids], faces)
    smooth(hand)
    low = duplicate(hand, "hand" + side)
    decimate(low, 250, mirror=False)
    smooth(low)
    LOWS.append((low, [hand], 1.0))


# ---------------------------------------------------------------- clothes: cut from the body, dropped as cloth

def cloth(name, keep, offset, mat, pin, grow, frames, subdiv=2, pressure=0):
    ids, faces = take(TIGHTS, keep)
    obj = make(name, [POS[i] for i in ids], faces, mat)
    raw = [RAW[i] for i in ids]
    for v, p in zip(obj.data.vertices, raw):
        v.co += v.normal * offset(p)
    group = obj.vertex_groups.new(name="pin")
    for v, p in zip(obj.data.vertices, raw):
        group.add([v.index], pin(p), "REPLACE")
    mod = obj.modifiers.new("s", "SUBSURF")
    mod.levels = mod.render_levels = subdiv
    apply_all(obj)
    # A simulation takes minutes, so its result is kept until the cut or the settings change.
    key = hashlib.sha1(repr([tuple(round(x, 5) for x in v.co) for v in obj.data.vertices] + [grow, frames, QUICK]).encode()).hexdigest()[:12]
    kept = os.path.join(WORK, f"{name}-{key}.npy")
    if os.path.exists(kept):
        obj.data.vertices.foreach_set("co", np.load(kept).ravel())
        obj.data.update()
        smooth(obj)
        return obj
    mod = obj.modifiers.new("c", "CLOTH")
    c = mod.settings
    c.quality = 6
    c.mass = 0.35
    c.tension_stiffness = c.compression_stiffness = 22
    c.shear_stiffness = 6
    c.bending_stiffness = 0.35
    c.vertex_group_mass = "pin"
    c.shrink_min = -grow
    mod.collision_settings.use_self_collision = False
    mod.collision_settings.distance_min = 0.004
    mod.point_cache.frame_end = frames
    scene.frame_end = frames
    for frame in range(1, (6 if QUICK else frames) + 1):
        scene.frame_set(frame)
    apply_all(obj)
    co = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("co", co)
    np.save(kept, co)
    smooth(obj)
    stamp(name)
    return obj


only(collider)
bpy.ops.object.modifier_add(type="COLLISION")
collider.collision.thickness_outer = 0.004

trousers = cloth(
    "trousersHigh",
    lambda p: p[1] < 0.95 and p[1] > -7.62 and abs(p[0]) < 3,
    lambda p: 0.008 + float(np.interp(-p[1], [-0.9, 0.6, 3.6, 7.4], [0, 0.010, 0.020, 0.022])),
    ["cargo", "cargoDark"],
    lambda p: 1.0 if p[1] > 0.55 else (0.35 if p[1] < -7.35 else 0.0),
    0.075, 46,
)
# The shirt hangs over what is already on, so it falls on a thicker body.
for v, i in zip(collider.data.vertices, body_ids):
    v.co = POS[i] + body.data.vertices[v.index].normal * float(np.interp(-RAW[i][1], [-4.6, -2.5, -0.6, 0.8], [0.008, 0.016, 0.034, 0.040]))
collider.data.update()
shirt = cloth(
    "shirtHigh",
    lambda p: p[1] > -0.12 and p[1] < 5.95 - 0.55 * p[2] and abs(p[0]) < 3.78 and not (p[2] > 0.1 and abs(p[0]) < 0.42),
    lambda p: 0.020 + float(np.interp(-p[1], [-4.6, -2.5, -0.6, 0.6], [0, 0.008, 0.026, 0.036])) * (abs(p[0]) < 2),
    ["shirt", "shirtDark"],
    lambda p: 1.0 if (p[1] > 4.75 and abs(p[0]) < 1.9) or abs(p[0]) > 3.5 else 0.0,
    0.06, 40,
)
# The seat pushed the back of the shirt into a knot. Ironed, it hangs.
waist_z = joint("upperleg01.L").z + 0.17
calm(shirt, lambda co: max(0, min(1, co.y / 0.04)) * max(0, 1 - max(0, abs(co.z - waist_z) - 0.10) / 0.10), 60)
fair(shirt, 12)
# Between the legs the cut runs up. The hem is let down to one gentle curve.
bm = bmesh.new()
bm.from_mesh(shirt.data)
rim = [(v.co.x, v.co.z) for v in bm.verts if v.is_boundary and v.co.y > 0.02 and v.co.z < waist_z]
low_z = min(z for _, z in rim)
for v in bm.verts:
    if v.co.y > 0.02 and v.co.z < waist_z + 0.04:
        now = min(z for x, z in rim if abs(x - v.co.x) < 0.012 or abs(x - v.co.x) == min(abs(a - v.co.x) for a, _ in rim))
        goal = low_z + 0.015 + 0.9 * v.co.x ** 2
        if now > goal:
            top = waist_z + 0.04
            v.co.z = top - (top - v.co.z) * (top - goal) / max(top - now, 0.02)
bm.to_mesh(shirt.data)
bm.free()
calm(shirt, lambda co: 0.5 if co.y > 0.02 and co.z < waist_z + 0.05 else 0, 12)
calm(trousers, lambda co: max(0, min(1, (0.16 - co.z) / 0.05)), 40)
fair(trousers, 16)
ids, faces = take(TIGHTS, lambda p: p[1] > 0.4 and p[1] < 5.62 - 0.42 * p[2] and abs(p[0]) < 1.5 and p[2] > -0.35)
tee = make("teeHigh", [POS[i] for i in ids], faces, "tee")
inflate(tee, 0.009)
mod = tee.modifiers.new("s", "SUBSURF")
mod.levels = 2
apply_all(tee)
smooth(tee)

bpy.data.objects.remove(collider)


def surface(obj):
    return BVHTree.FromObject(obj, bpy.context.evaluated_depsgraph_get())


def patch(name, obj, origin, direction, along, across, rows, lift, mat):
    """A flat pocket lying on a cloth surface: rows of points shot at it, lifted off it."""
    tree = surface(obj)
    nx, ny = 4, rows
    grid = []
    for j in range(ny):
        for i in range(nx):
            start = Vector(origin) + Vector(across) * (i / (nx - 1) - 0.5) + Vector(along) * (j / (ny - 1) - 0.5)
            hit, normal, *_ = tree.ray_cast(start - Vector(direction) * 0.5, Vector(direction))
            edge = i in (0, nx - 1) or j in (0, ny - 1)
            base = hit if hit else start
            grid.append(base - Vector(direction) * (lift * (0.45 if edge else 1.0)))
    faces = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    ring = [i for i in range(nx)] + [j * nx + nx - 1 for j in range(1, ny)] + [(ny - 1) * nx + i for i in range(nx - 2, -1, -1)] + [j * nx for j in range(ny - 2, 0, -1)]
    verts = list(grid)
    for i in ring:
        verts.append(grid[i] + Vector(direction) * (lift * 0.45 + 0.012))
    k = len(grid)
    for a in range(len(ring)):
        b = (a + 1) % len(ring)
        faces.append((ring[b], ring[a], k + a, k + b))
    obj = make(name, verts, faces, mat)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


extras = []


def leg_patch(name, sign, top, bottom, spread, lift, mat):
    """A pocket wrapped round the outside of the thigh: rays shot at the leg's axis."""
    tree = surface(trousers)
    side = "L" if sign > 0 else "R"
    a, b = joint("upperleg01." + side), joint("lowerleg01." + side)
    nx, ny = 5, 4
    inner, outer = [], []
    for j in range(ny):
        for i in range(nx):
            z = top + (bottom - top) * j / (ny - 1)
            axis = a + (b - a) * ((a.z - z) / (a.z - b.z))
            turn = math.radians((i / (nx - 1) - 0.5) * 2 * spread)
            out = Vector((sign * math.cos(turn), math.sin(turn), 0))
            hit = tree.ray_cast(axis + out * 0.5, -out)[0] or axis + out * 0.1
            edge = i in (0, nx - 1) or j in (0, ny - 1)
            inner.append(hit - out * 0.006)
            outer.append(hit + out * lift * (0.6 if edge else 1))
    grid = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    ring = list(range(nx)) + [j * nx + nx - 1 for j in range(1, ny)] + [(ny - 1) * nx + i for i in range(nx - 2, -1, -1)] + [j * nx for j in range(ny - 2, 0, -1)]
    k = nx * ny
    faces = grid + [(ring[c], ring[(c + 1) % len(ring)], k + ring[(c + 1) % len(ring)], k + ring[c]) for c in range(len(ring))]
    obj = make(name, outer + inner, faces, mat)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


hip_z, knee_z = joint("upperleg01.L").z, joint("lowerleg01.L").z
for sign in (1, -1):
    mid = knee_z + (hip_z - knee_z) * 0.40
    extras.append(leg_patch(f"pocket{sign}", sign, mid + 0.085, mid - 0.105, 52, 0.020, "cargo"))
    extras.append(leg_patch(f"flap{sign}", sign, mid + 0.110, mid + 0.050, 56, 0.030, "cargoDark"))

low = duplicate(trousers, "trousers")
decimate(low, 900)
fair(low)
smooth(low)
LOWS.append((low, [trousers], 1.0))
low = duplicate(shirt, "shirt")
decimate(low, 860)
fair(low, 6)
for under in (surface(tee), surface(trousers), surface(body)):
    for v in low.data.vertices:
        near, normal, _, distance = under.find_nearest(v.co)
        depth = (v.co - near).dot(normal)
        if distance < 0.08 and depth < 0.012:
            v.co += normal * (0.012 - depth)
low.data.update()
smooth(low)
LOWS.append((low, [shirt], 1.0))
for sign in (1, -1):  # breast pockets, sewn on the shirt as it is worn
    extras.append(patch(f"breast{sign}", low, (sign * 0.098, -0.3, joint("spine01").z - 0.035), (0, 1, 0), (0, 0, 0.10), (0.078, 0, 0), 3, 0.010, "shirt"))
    extras.append(patch(f"breastFlap{sign}", low, (sign * 0.098, -0.3, joint("spine01").z + 0.018), (0, 1, 0), (0, 0, 0.032), (0.082, 0, 0), 3, 0.016, "shirtDark"))
low = duplicate(tee, "tee")
decimate(low, 200)
fair(low, 6)
smooth(low)
LOWS.append((low, [tee], 0.9))
for e in extras:
    LOWS.append((e, [e], 1.0))

# Crew neck rib of the tee.
neck = joint("neck01")
rib = []
for k in range(14):
    a = 2 * math.pi * k / 14
    rib.append((math.cos(a) * 0.066, neck.y + 0.004 - math.sin(a) * 0.072, neck.z - 0.030 - 0.030 * math.sin(a)))
rib.append(rib[0])
rib = tube("rib", rib, 0.009, "tee", sides=5)
LOWS.append((rib, [rib], 0.6))

# ---------------------------------------------------------------- shoes: a low trainer, lofted along the foot


def shoe(side, sign):
    heel = joint("foot." + side)
    toe = joint("toe1-1." + side, "tail")
    ahead = Vector((toe.x - heel.x, toe.y - heel.y, 0))
    yaw = math.atan2(ahead.x, -ahead.y) + 0.05 * sign
    # distance from the heel, half width inside, half width outside, top of the upper
    rows = [(-0.078, 0.022, 0.022, 0.070), (-0.060, 0.034, 0.034, 0.088), (-0.02, 0.038, 0.039, 0.092), (0.03, 0.038, 0.041, 0.094),
            (0.07, 0.039, 0.045, 0.079), (0.11, 0.043, 0.051, 0.064), (0.15, 0.045, 0.052, 0.054), (0.18, 0.039, 0.042, 0.046), (0.203, 0.020, 0.022, 0.032)]
    rise = [0.006, 0.002, 0, 0, 0, 0, 0.002, 0.008, 0.016]
    verts, faces, mats = [], [], []
    for (y, inner, outer, top), lift in zip(rows, rise):
        left, right = (inner, outer) if sign > 0 else (outer, inner)
        for x, z in ((-left * 0.96, lift), (-left * 1.07, 0.014 + lift), (-left * 1.05, 0.031), (-left * 0.92, 0.033), (-left * 0.66, top * 0.86), (-left * 0.22, top),
                     (right * 0.22, top), (right * 0.66, top * 0.86), (right * 0.92, 0.033), (right * 1.05, 0.031), (right * 1.07, 0.014 + lift), (right * 0.96, lift)):
            verts.append(Vector((x, -y, z)))
    n = 12
    for j in range(len(rows) - 1):
        for k in range(n):
            a, b = j * n + k, j * n + (k + 1) % n
            faces.append((a, b, b + n, a + n))
            band = k if k < 6 else 10 - k
            mats.append("sole" if k in (0, 1, 2, 8, 9, 10, 11) else ("white" if j in (5, 6, 7) or j < 2 and False else ("offwhite" if k in (3, 7) else "white")))
    faces.append(tuple(range(n)))
    mats.append("orange")
    faces.append(tuple(reversed(range((len(rows) - 1) * n, len(rows) * n))))
    mats.append("sole")
    spin = Matrix.Rotation(yaw, 4, "Z")
    place = lambda p: spin @ p + Vector((heel.x, heel.y, 0))
    names = ["white", "offwhite", "sole", "orange"]
    obj = make("shoe" + side, [place(v) for v in verts], faces, names)
    for p, m in zip(obj.data.polygons, mats):
        p.material_index = names.index(m)
    smooth(obj)
    parts = [obj]
    # Laces, tongue, side stripe and heel tab.
    for k in range(4):
        y = 0.045 + 0.019 * k
        z = 0.090 - 0.0076 * k
        b = box(f"lace{side}{k}", (0.052, 0.007, 0.007), (0, 0, 0), "steel" if False else "sole")
        for v in b.data.vertices:
            v.co = place(v.co + Vector((0, -y, z)))
        parts.append(b)
    b = box("tongue" + side, (0.046, 0.016, 0.050), (0, 0, 0), "offwhite", Matrix.Rotation(0.5, 3, "X"))
    for v in b.data.vertices:
        v.co = place(v.co + Vector((0, -0.030, 0.098)))
    parts.append(b)
    for s2 in (1, -1):
        wide = (rows[3][2] if s2 * sign > 0 else rows[3][1])
        b = box(f"stripe{side}{s2}", (0.006, 0.058, 0.014), (0, 0, 0), "cobalt", Matrix.Rotation(-0.55, 3, "X"))
        for v in b.data.vertices:
            v.co = place(v.co + Vector((s2 * (wide * 0.80), -0.045, 0.056)))
        parts.append(b)
    b = box("tab" + side, (0.026, 0.010, 0.030), (0, 0, 0), "orange")
    for v in b.data.vertices:
        v.co = place(v.co + Vector((0, 0.072, 0.074)))
    parts.append(b)
    low = join("shoe" + side, parts)
    bm = bmesh.new()
    bm.from_mesh(low.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(low.data)
    bm.free()
    LOWS.append((low, [low], 0.9))
    # A sock fills the gap between the shoe and the hem.
    a = joint("foot." + side)
    k = joint("lowerleg02." + side)
    sock = tube("sock" + side, [a + Vector((0, 0.004, -0.02)), a + (k - a) * 0.35], [0.041, 0.044], "sock", sides=8)
    LOWS.append((sock, [sock], 0.4))


shoe("L", 1)
shoe("R", -1)

# ---------------------------------------------------------------- hair: a centre parting, two curtains over the brows

C = to_world((0, 7.28, 0.34))  # the middle of the skull


def hair_shell():
    """A shell in spherical steps. az 0 is the front, positive to his left."""
    steps = [0, 4, 8, 13, 19, 27, 36, 46, 57, 69, 81, 94, 108, 122, 137, 152, 167]
    around = steps + [180] + [-a for a in reversed(steps[1:])]
    columns = len(around)
    rings = 9
    verts, faces = [], []
    for i, az in enumerate(around):
        a = abs(az)
        az = math.radians(az)
        # How far down the hair hangs: a narrow open forehead, the brows, over the ears, short on the neck.
        hang = np.interp(a, [0, 4, 8, 13, 19, 30, 50, 70, 90, 112, 135, 180], [7.95, 7.84, 7.56, 7.20, 7.04, 6.98, 6.94, 6.92, 6.94, 6.80, 6.56, 6.46])
        hang += (0.09 if i % 2 else -0.07) * (0 if a < 10 else 1) + (0.05 if i % 3 == 0 else 0)
        wide = np.interp(a, [0, 25, 60, 90, 120, 180], [1.19, 1.21, 1.09, 1.03, 1.02, 1.07])
        for j in range(rings):
            t = (j / (rings - 1))
            # from the parting line down and out, fullest at two thirds
            y = 8.30 - (8.30 - hang) * (t ** 1.35)
            out = wide * math.sin(min(1, t * 1.25 + 0.05) * math.pi / 2) ** 0.72
            if t > 0.72:
                out *= 1 - 0.07 * (t - 0.72) / 0.28
            lump = 1 + 0.018 * math.sin(i * 2.1 + j * 1.3)
            px = math.sin(az) * out * lump
            pz = 0.30 + math.cos(az) * out * (1.02 if a < 90 else 1.08) * lump
            part = math.exp(-((px / 0.10) ** 2)) * (1 - t) * 0.07 if pz > 0.1 else 0
            verts.append(to_world((px, y - part, pz)))
    for i in range(columns):
        for j in range(rings - 1):
            a, b = i * rings + j, ((i + 1) % columns) * rings + j
            faces.append((a, a + 1, b + 1, b))
    faces.append(tuple(i * rings for i in range(columns)))
    obj = make("hair", verts, faces, "hair")
    smooth(obj)
    return obj


stamp("hair")
hair = hair_shell()
locks = []
for k, (az, top, reach, drop, width) in enumerate((
    (11, 7.72, 1.24, 0.60, 0.05), (-12, 7.70, 1.24, 0.66, 0.05), (21, 7.50, 1.25, 0.60, 0.07), (-23, 7.50, 1.25, 0.56, 0.07),
    (88, 7.3, 1.07, 0.52, 0.12), (-87, 7.3, 1.07, 0.56, 0.12), (128, 7.05, 1.07, 0.62, 0.14), (-126, 7.05, 1.07, 0.66, 0.14), (158, 7.0, 1.12, 0.66, 0.14), (-156, 7.0, 1.12, 0.64, 0.14))):
    r = math.radians(az)
    d = Vector((math.sin(r), math.cos(r)))
    s = Vector((math.cos(r), -math.sin(r)))
    at = lambda out, side, y: to_world((d.x * out + s.x * side, y, 0.30 + d.y * out * (1.02 if abs(az) < 90 else 1.08) + s.y * side))
    lean = -0.05 if az > 0 else 0.05
    v = [at(reach - 0.10, -width / 2, top), at(reach - 0.02, 0, top + 0.05), at(reach - 0.10, width / 2, top),
         at(reach - 0.05, -width / 2 + lean * 0.5, top - drop * 0.55), at(reach + 0.03, lean * 0.5, top - drop * 0.5), at(reach - 0.05, width / 2 + lean * 0.5, top - drop * 0.55),
         at(reach - 0.07, lean * 1.6, top - drop)]
    locks.append(make(f"lock{k}", v, [(0, 3, 4, 1), (1, 4, 5, 2), (3, 6, 4), (4, 6, 5)], "hair"))
hair = join("hair", [hair] + locks)
LOWS.append((hair, [hair], 1.3))

# ---------------------------------------------------------------- glasses, headphones, badge, watch

parts = []
ly = 6.985
for sign in (1, -1):
    outline = [(0.08, 0.15), (0.59, 0.19), (0.62, 0.11), (0.55, -0.15), (0.46, -0.20), (0.21, -0.19), (0.12, -0.12)]
    front_z = lambda x: 1.60 - 0.13 * (x / 0.6) ** 2
    shape = outline if sign > 0 else outline[::-1]
    verts = [to_world((sign * x, ly + y, front_z(x))) for x, y in shape] + [to_world((sign * x, ly + y, front_z(x) - 0.10)) for x, y in shape]
    n = len(shape)
    faces = [tuple(reversed(range(n)))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    parts.append(make(f"frame{sign}", verts, faces, "black"))
    cx, cy = 0.35, 0.0
    verts = [to_world((sign * (cx + (x - cx) * 0.80), ly + cy + (y - cy) * 0.74, front_z(x) + 0.012)) for x, y in shape]
    parts.append(make(f"lens{sign}", verts, [tuple(reversed(range(n)))], "lens"))
    arm = [to_world((sign * 0.63, ly + 0.13, 1.47)), to_world((sign * 0.80, ly + 0.11, 0.85)), to_world((sign * 0.84, ly + 0.05, 0.20))]
    parts.append(tube(f"arm{sign}", arm, 0.0045, "black", sides=4))
    parts.append(box(f"rivet{sign}", (0.007, 0.002, 0.0025), to_world((sign * 0.57, ly + 0.155, front_z(0.57) + 0.02)), "steel"))
parts.append(tube("bridge", [to_world((-0.09, ly + 0.10, 1.60)), to_world((0, ly + 0.13, 1.62)), to_world((0.09, ly + 0.10, 1.60))], 0.0045, "black", sides=4))
glasses = join("glasses", parts)
bm = bmesh.new()
bm.from_mesh(glasses.data)
bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if len(f.verts) < 7])
bm.to_mesh(glasses.data)
bm.free()
LOWS.append((glasses, [glasses], 1.6))

parts = []
band = []
for k in range(11):
    a = math.radians(-38 + 256 * k / 10)
    band.append((math.cos(a) * 0.098, neck.y + 0.010 + math.sin(a) * 0.096, neck.z - 0.012 + 0.030 * math.sin(a)))
parts.append(tube("band", band, 0.0095, "black", sides=6, flat=0.7))
for end in (0, -1):
    p = Vector(band[end])
    sign = 1 if p.x > 0 else -1
    turn = Matrix.Rotation(sign * 0.55, 3, "Z") @ Matrix.Rotation(math.radians(74), 3, "X")
    cup, ring = [], []
    for z, r in ((-0.012, 0.025), (-0.005, 0.031), (0.010, 0.031), (0.016, 0.023)):
        for k in range(10):
            a = 2 * math.pi * k / 10
            cup.append(p + Vector((sign * 0.004, -0.018, -0.026)) + turn @ Vector((math.cos(a) * r, math.sin(a) * r * 1.12, z)))
    faces = [(j * 10 + k, j * 10 + (k + 1) % 10, (j + 1) * 10 + (k + 1) % 10, (j + 1) * 10 + k) for j in range(3) for k in range(10)]
    faces += [tuple(reversed(range(10))), tuple(range(30, 40))]
    c = make(f"cup{sign}", cup, faces, ["black", "orange", "graphite"])
    for f in c.data.polygons:
        if f.index >= 30:
            f.material_index = 2
        elif f.index < 10:
            f.material_index = 1
    parts.append(c)
phones = join("phones", parts)
bm = bmesh.new()
bm.from_mesh(phones.data)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(phones.data)
bm.free()
LOWS.append((phones, [phones], 0.9))

tree = surface(tee)


def on_tee(x, z, lift=0.006):
    hit = tree.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
    return hit + Vector((0, -lift, 0)) if hit else Vector((x, -0.1, z))


parts = []
top, end = neck.z - 0.055, joint("spine02").z + 0.085
for sign in (1, -1):
    line = [on_tee(sign * 0.055 * (1 - t) ** 0.8 + sign * 0.006, top + (end - top) * t, 0.007) for t in (0, 0.25, 0.5, 0.75, 1)]
    verts = [p + Vector((dx, 0, 0)) for p in line for dx in (-0.006, 0.006)]
    parts.append(make(f"strap{sign}", verts, [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(4)], "orange"))
hook = on_tee(0, end, 0.012)
parts.append(box("hook", (0.010, 0.006, 0.022), hook + Vector((0, 0, -0.008)), "steel"))
card = hook + Vector((0, -0.002, -0.062))
parts.append(box("card", (0.058, 0.005, 0.086), card, "white"))
parts.append(box("cardTop", (0.058, 0.0056, 0.020), card + Vector((0, -0.0006, 0.033)), "cobalt"))
parts.append(box("cardFace", (0.022, 0.0058, 0.026), card + Vector((-0.013, -0.0008, 0.002)), "skin"))
for k in range(3):
    parts.append(box(f"cardLine{k}", (0.020 - 0.004 * k, 0.0058, 0.004), card + Vector((0.014, -0.0008, 0.010 - 0.009 * k)), "black"))
parts.append(box("cardCode", (0.044, 0.0058, 0.008), card + Vector((0, -0.0008, -0.028)), "black"))
badge = join("badge", parts)
LOWS.append((badge, [badge], 1.3))

w = joint("wrist.L")
e = joint("lowerarm02.L")
axis = (w - e).normalized()
mid = w - axis * 0.018
strap = tube("watch", [mid - axis * 0.011, mid + axis * 0.011], [0.0315, 0.0305], "black", sides=8, flat=0.86)
side = axis.cross(Vector((0, 0, 1))).normalized()
up = side.cross(axis).normalized()
turn = Matrix((side, axis, up)).transposed()
face = box("watchFace", (0.030, 0.034, 0.010), mid + up * 0.029, "black", turn)
glass = box("watchGlass", (0.022, 0.026, 0.0104), mid + up * 0.0296, "screen", turn)
watch = join("watch", [strap, face, glass])
LOWS.append((watch, [watch], 1.0))

stamp("modelled")
# ---------------------------------------------------------------- one atlas

for low, highs, density in LOWS:
    only(low)
    while low.data.uv_layers:
        low.data.uv_layers.remove(low.data.uv_layers[0])
    low.data.uv_layers.new(name="atlas")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.0)
    bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.object.select_all(action="DESELECT")
for low, *_ in LOWS:
    low.select_set(True)
bpy.context.view_layer.objects.active = LOWS[0][0]
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode="OBJECT")
for low, highs, density in LOWS:
    for loop in low.data.uv_layers[0].data:
        loop.uv *= density
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
bpy.ops.object.mode_set(mode="OBJECT")

stamp("unwrapped")
image = bpy.data.images.new("person", SIZE, SIZE)
image.generated_color = (0.5, 0.5, 0.5, 1)
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 12 if QUICK else 64
world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (1, 1, 1, 1)
bg.inputs[1].default_value = 0.58
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy = 2.0
sun.data.angle = 0.6
sun.rotation_euler = (math.radians(38), math.radians(14), 0)
scene.collection.objects.link(sun)
scene.render.bake.use_selected_to_active = True
scene.render.bake.margin = 6
scene.render.bake.use_clear = False

for low, highs, _ in LOWS:
    mats = [s.material for s in low.material_slots] if highs == [low] else []
    if highs != [low]:
        low.data.materials.clear()
        for p in low.data.polygons:
            p.material_index = 0
        plain = bpy.data.materials.new("bake")
        plain.use_nodes = True
        low.data.materials.append(plain)
        mats = [plain]
    for mat in set(mats):
        nodes = mat.node_tree.nodes
        node = next((n for n in nodes if n.type == "TEX_IMAGE" and n.image == image), None) or nodes.new("ShaderNodeTexImage")
        node.image = image
        nodes.active = node
    for high in highs:
        high.hide_render = False

# Each bake costs seconds however small it is, so everything that is its own source goes in one.
copies = [duplicate(low, low.name + "Copy") for low, highs, _ in LOWS if highs == [low]]
whole = join("whole", copies)
for low, highs in [(low, highs) for low, highs, _ in LOWS if highs != [low]] + [(whole, [whole])]:
    # Alone in the room: whatever lies under something else must not bake black.
    for obj in scene.objects:
        if obj.type == "MESH":
            obj.hide_render = obj is not low and obj not in highs
    bpy.ops.object.select_all(action="DESELECT")
    for high in highs:
        high.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    scene.render.bake.use_selected_to_active = highs != [low]
    scene.render.bake.cage_extrusion = 0.03
    scene.render.bake.max_ray_distance = 0.06
    bpy.ops.object.bake(type="COMBINED", pass_filter={"DIFFUSE", "DIRECT", "INDIRECT", "COLOR"})
    stamp("baked " + low.name)
bpy.data.objects.remove(whole)
image.filepath_raw = os.path.join(WORK, "person.png")
image.file_format = "PNG"
image.save()

# ---------------------------------------------------------------- bones and weights

J = lambda b, e="head": joint(b, e)
bones = {
    "hips": (None, (J("upperleg01.L") + J("upperleg01.R")) / 2 + Vector((0, 0, 0.02))), "spine": ("hips", J("spine04")), "chest": ("spine", J("spine02")),
    "neck": ("chest", J("neck01")), "head": ("neck", J("head")),
}
for s in ("L", "R"):
    bones.update({
        "clav." + s: ("chest", J("clavicle." + s)), "arm." + s: ("clav." + s, J("upperarm01." + s)), "fore." + s: ("arm." + s, J("lowerarm01." + s)),
        "hand." + s: ("fore." + s, J("wrist." + s)), "thumb." + s: ("hand." + s, J("finger1-1." + s)), "fing." + s: ("hand." + s, J("finger3-1." + s)), "tips." + s: ("fing." + s, J("finger3-2." + s)),
        "thigh." + s: ("hips", J("upperleg01." + s)), "shin." + s: ("thigh." + s, J("lowerleg01." + s)), "foot." + s: ("shin." + s, J("foot." + s)), "toe." + s: ("foot." + s, J("toe2-1." + s)),
        "hem." + s: ("spine", Vector(((0.10 if s == "L" else -0.10), -0.10, J("spine03").z))),
        "fringe." + s: ("head", to_world((0.35 if s == "L" else -0.35, 7.9, 1.1))),
    })
bones["back"] = ("spine", Vector((0, 0.10, J("spine03").z)))
bones["badge"] = ("chest", hook + Vector((0, 0.01, 0.02)))

arm_data = bpy.data.armatures.new("person")
rig = bpy.data.objects.new("person", arm_data)
scene.collection.objects.link(rig)
only(rig)
bpy.ops.object.mode_set(mode="EDIT")
for name, (parent, at) in bones.items():
    b = arm_data.edit_bones.new(name)
    # Every bone lies along +y with no roll, so a pose is a plain rotation about the model's own axes.
    b.head, b.tail, b.roll = at, at + Vector((0, 0.05, 0)), 0
    if parent:
        b.parent = arm_data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")

tree = KDTree(len(body_ids))
for k, i in enumerate(body_ids):
    tree.insert(POS[i], k)
tree.balance()


def copied(co):
    total = {}
    for _, k, d in tree.find_n(co, 5):
        share = 1 / (d + 0.004)
        for bone, w in WEIGHT[body_ids[k]].items():
            total[bone] = total.get(bone, 0) + w * share
    return total


def blend(weights, bone, amount):
    size = sum(weights.values())
    weights = {b: w / size * (1 - amount) for b, w in weights.items()}
    weights[bone] = weights.get(bone, 0) + amount
    return weights


spine_z = J("spine03").z
for low, highs, _ in LOWS:
    name = low.name
    low.vertex_groups.clear()
    groups = {b: low.vertex_groups.new(name=b) for b in bones}
    for v in low.data.vertices:
        co = v.co
        side = "L" if co.x > 0 else "R"
        if name in ("hair", "glasses"):
            w = {"head": 1}
            if name == "hair" and co.y < -0.05:
                w = blend(w, "fringe." + side, min(0.9, max(0, (to_world((0, 7.9, 0)).z - co.z) / 0.11)))
        elif name == "head":
            w = copied(co)
        elif name.startswith("shoe"):
            s = name[-1]
            t = min(1, max(0, (J("toe2-1." + s).y - co.y) / 0.02 + 0.5))
            w = {"foot." + s: 1 - t, "toe." + s: t}
        elif name.startswith("sock"):
            w = {"foot." + name[-1]: 1} if co.z < J("foot." + name[-1]).z + 0.02 else {"shin." + name[-1]: 1}
        elif name in ("phones", "rib", "collar"):
            w = {"chest": 0.75, "neck": 0.25} if name != "phones" else {"chest": 1}
        elif name == "badge":
            w = {"badge": 1} if co.z < hook.z + 0.01 else {"chest": 1}
        elif name == "watch":
            w = {"fore.L": 0.6, "hand.L": 0.4}
        else:
            w = copied(co)
            if name == "trousers" or name.startswith(("pocket", "flap")):
                w = {b: x for b, x in w.items() if not b.startswith(("arm", "fore", "hand", "fing", "tips", "thumb", "clav", "chest", "foot", "toe"))} or {"shin." + side: 1}
            elif name in ("shirt", "tee") or name.startswith("breast"):
                # Nothing of the shirt may follow a leg.
                legs = sum(x for b, x in w.items() if b.startswith("thigh"))
                w = {b: x for b, x in w.items() if not b.startswith(("thigh", "hand", "fing", "tips", "thumb"))}
                if legs or not w:
                    w["hips"] = w.get("hips", 0) + max(legs, 0.01)
                loose = min(1, max(0, (spine_z - co.z) / 0.24))
                if name != "tee" and loose and abs(co.x) < 0.24:
                    w = blend(w, ("hem." + side) if co.y < 0.01 else "back", 0.85 * loose)
        top4 = sorted(w.items(), key=lambda x: -x[1])[:4]
        size = sum(x for _, x in top4)
        for b, x in top4:
            if x / size > 0.01:
                groups[b].add([v.index], x / size, "REPLACE")

final = bpy.data.materials.new("person")
final.use_nodes = True
nodes = final.node_tree.nodes
tex = nodes.new("ShaderNodeTexImage")
tex.image = image
final.node_tree.links.new(tex.outputs[0], next(n for n in nodes if n.type == "BSDF_PRINCIPLED").inputs[0])
tex.interpolation = "Closest"
for low, highs, _ in LOWS:
    low.hide_render = False
    low.data.materials.clear()
    for p in low.data.polygons:
        p.material_index = 0
    low.data.materials.append(final)
    for attr in [a for a in low.data.color_attributes]:
        low.data.color_attributes.remove(attr)
    for extra in [u for u in low.data.uv_layers if u.name != "atlas"]:
        low.data.uv_layers.remove(extra)
person = join("figure", [low for low, *_ in LOWS])
mod = person.modifiers.new("rig", "ARMATURE")
mod.object = rig
person.parent = rig
for obj in list(bpy.data.objects):
    if obj not in (person, rig, sun):
        bpy.data.objects.remove(obj)
tris = sum(len(p.vertices) - 2 for p in person.data.polygons)
print("TRIANGLES", tris, "VERTS", len(person.data.vertices))
names = list(bones)
pack = Pack()
gather(person, pack, name="person", bones=names)
pack.extra["bones"] = [[n, names.index(p) if p else -1, *(round(x, 4) for x in (at.x, at.z, -at.y))] for n, (p, at) in bones.items()]
pack.save(os.path.join(WORK, "person.bin"))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, "person.blend"))

# ---------------------------------------------------------------- a turnaround to look at

scene.cycles.samples = 24
scene.render.resolution_x, scene.render.resolution_y = 420, 760
bg.inputs[0].default_value = (0.45, 0.48, 0.55, 1)
bg.inputs[1].default_value = 1
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
scene.camera = cam
emit = nodes.new("ShaderNodeEmission")
final.node_tree.links.new(tex.outputs[0], emit.inputs[0])
final.node_tree.links.new(emit.outputs[0], next(n for n in nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
scene.view_settings.view_transform = "Standard"
for name, turn, height, lens, dist in (("a", 0, 0.9, 50, 3.6), ("b", 40, 0.9, 50, 3.6), ("c", 90, 0.9, 50, 3.6), ("d", 180, 0.9, 50, 3.6), ("e", 0, 1.58, 85, 1.5), ("f", 50, 1.58, 85, 1.5)):
    a = math.radians(turn)
    cam.data.lens = lens
    cam.location = (math.sin(a) * dist, -math.cos(a) * dist, height)
    cam.rotation_euler = (math.radians(90), 0, a)
    scene.render.filepath = os.path.join(WORK, f"turn-{name}.png")
    bpy.ops.render.render(write_still=True)
print("DONE")
