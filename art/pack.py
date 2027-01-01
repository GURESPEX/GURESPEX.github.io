"""Write meshes in the one small file format the page reads (src/scene/load.ts).

    u32 length of the JSON, the JSON, padding to 4, then the arrays one after another.
"""
import json
import struct

import numpy as np


class Pack:
    def __init__(self):
        self.meshes, self.chunks, self.size, self.extra = [], [], 0, {}

    def _put(self, array):
        data = array.tobytes()
        at = self.size
        data += b"\0" * (-len(data) % 4)
        self.chunks.append(data)
        self.size += len(data)
        return [at, int(array.size)]

    def add(self, name, corners, faces, **arrays):
        """corners: one dict row per loop corner already merged. arrays: pos, uv, color, normal, bones, weights."""
        pos = np.asarray(arrays["pos"], np.float32)
        low, high = pos.min(0), pos.max(0)
        span = np.maximum(high - low, 1e-6)
        mesh = {"name": name, "low": [round(float(x), 5) for x in low], "span": [round(float(x), 5) for x in span], "count": len(pos)}
        mesh["pos"] = self._put(np.round((pos - low) / span * 65535).astype(np.uint16))
        mesh["index"] = self._put(np.asarray(faces, np.uint16).ravel())
        uv = np.asarray(arrays["uv"], np.float32)
        mesh["uv"] = self._put(np.round(uv * 2048).astype(np.int16))
        for key, kind, scale in (("color", np.uint8, 255), ("normal", np.int8, 127), ("weights", np.uint8, 255), ("bones", np.uint8, 1)):
            if arrays.get(key) is not None:
                data = np.asarray(arrays[key], np.float32)
                mesh[key] = self._put(np.clip(np.round(data * scale), -128 if kind is np.int8 else 0, 127 if kind is np.int8 else 255).astype(kind))
        mesh.update(arrays.get("extra") or {})
        self.meshes.append(mesh)

    def save(self, path):
        head = json.dumps({"meshes": self.meshes, **self.extra}, separators=(",", ":")).encode()
        head += b" " * (-len(head) % 4)
        with open(path, "wb") as file:
            file.write(struct.pack("<I", len(head)) + head + b"".join(self.chunks))
        print("packed", path, 4 + len(head) + self.size, "bytes,", sum(m["index"][1] // 3 for m in self.meshes), "triangles")


def gather(obj, pack, name=None, color=None, normals=True, bones=None, extra=None, uv_name=None):
    """Turn a Blender mesh object into one packed mesh: z up to y up, corners that agree are shared."""
    mesh = obj.data
    mesh.calc_loop_triangles()
    uv = (mesh.uv_layers[uv_name] if uv_name else mesh.uv_layers[0]).data
    groups = [g.name for g in obj.vertex_groups]
    world = obj.matrix_world if bones is None else None
    rows, seen, index = [], {}, []
    for tri in mesh.loop_triangles:
        for loop, normal in zip(tri.loops, tri.split_normals):
            vertex = mesh.loops[loop].vertex_index
            n = normal if normals else (0, 0, 0)
            u = uv[loop].uv
            c = tuple(color[loop]) if color is not None else ()
            key = (vertex, round(u[0], 5), round(u[1], 5), tuple(round(x, 1) for x in n), tuple(round(x, 2) for x in c))
            if key not in seen:
                seen[key] = len(rows)
                co = mesh.vertices[vertex].co
                co = world @ co if world is not None else co
                rows.append(((co[0], co[2], -co[1]), (u[0], 1 - u[1]), (n[0], n[2], -n[1]), c, vertex))
            index.append(seen[key])
    arrays = {"pos": [r[0] for r in rows], "uv": [r[1] for r in rows]}
    if normals:
        arrays["normal"] = np.pad(np.array([r[2] for r in rows]), ((0, 0), (0, 1)))
    if color is not None:
        arrays["color"] = [r[3] for r in rows]
    if bones is not None:
        ids, weights = np.zeros((len(rows), 4)), np.zeros((len(rows), 4))
        for k, r in enumerate(rows):
            gs = sorted(((g.weight, bones.index(groups[g.group])) for g in mesh.vertices[r[4]].groups), reverse=True)[:4]
            total = sum(w for w, _ in gs) or 1
            for j, (w, b) in enumerate(gs):
                ids[k, j], weights[k, j] = b, w / total
        arrays["bones"], arrays["weights"] = ids, weights
    pack.add(name or obj.name, None, index, extra=extra, **arrays)
