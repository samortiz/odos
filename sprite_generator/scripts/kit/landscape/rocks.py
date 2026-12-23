"""Rocks: fieldstones and boulders, faceted and partly sunk, with moss on upward faces.

Edges are softened in two ways: relax passes round the shape (each vertex moves toward the
average of its neighbours), and smooth_share of the faces, in patches, are shaded smooth.
The rest stay flat, so some sharp edges remain, as on weathered stone.

Roles: stone, moss (what lies on the upward faces: moss, lichen, a crust of salt or brimstone).
Role seam (seam_width > 0): a band of another mineral through the rock (a coal seam), `seam_width`
of its height thick and centred `seam_at` of the way up, dipping `seam_dip` across its width.
"""
import math

from mathutils import Matrix, Vector

from kit.landscape import generator


def stone(model, center_xy, size, p):
    """One faceted stone of the given width, sitting on (and partly in) the ground."""
    rng = model.rng
    radius = size / 2
    shape = (Matrix.Rotation(rng.uniform(0, math.tau), 4, "Z")
             @ Matrix.Diagonal(Vector((1.0, rng.uniform(0.7, 1.0), p["squash"]))).to_4x4()
             @ Matrix.Scale(radius, 4))
    verts, faces = model.icosphere(int(p["facets"]), shape)
    for vert in verts:
        vert += vert.normalized() * radius * p["roughness"] * model.noise(vert, 1.4 / radius) * 2
    relax(verts, faces, int(p.get("relax", 0)))
    low = min(v.z for v in verts)
    high = max(v.z for v in verts)
    shift = Vector((center_xy[0], center_xy[1], -low - p["sink"] * (high - low)))
    verts = [v + shift for v in verts]
    moss = []
    smooth = []
    share = p.get("smooth_share", 0.0)
    tall = max(v.z for v in verts)
    band = p.get("seam_width", 0.0)
    for face in faces:
        a, b, c = (verts[i] for i in face[:3])
        normal = (b - a).cross(c - a).normalized()
        centre = sum((verts[i] for i in face), Vector()) / len(face)
        # Moss grows on faces that look up, in patches.
        patch = (model.noise(centre, 2.2 / radius) + 1) / 2
        slot = 1 if normal.z > 0.55 and patch < p["moss"] else 0
        if band > 0:
            up = centre.z / tall + p.get("seam_dip", 0.0) * (centre.x - center_xy[0]) / size
            wave = 0.06 * model.noise(centre, 2.0 / radius)
            if abs(up + wave - p["seam_at"]) < band / 2:
                slot = 2
        moss.append(slot)
        # Smooth in patches, so worn faces and crisp ones sit side by side.
        worn = (model.noise(centre + Vector((7.1, 3.3, 1.7)), 1.6 / radius) + 1) / 2
        smooth.append(worn < share)
    model.add("stone", verts, faces, smooth=smooth, material=moss,
              slots=["stone", "moss", "seam"] if band > 0 else ["stone", "moss"])


def relax(verts, faces, passes):
    """Rounds a mesh: each pass moves every vertex halfway to its neighbours' average."""
    if passes <= 0:
        return
    near = [set() for _ in verts]
    for face in faces:
        for i, a in enumerate(face):
            b = face[(i + 1) % len(face)]
            near[a].add(b)
            near[b].add(a)
    for _ in range(passes):
        moved = [sum((verts[j] for j in n), Vector()) / len(n) if n else verts[i]
                 for i, n in enumerate(near)]
        for v, m in zip(verts, moved):
            v += (m - v) * 0.5


@generator("rock")
def rock(model, p):
    rng = model.rng
    pieces = max(1, int(round(p.get("pieces", 1))))
    stone(model, (0.0, 0.0), p["size"], p)
    for _ in range(pieces - 1):
        size = p["size"] * rng.uniform(0.4, 0.7)
        angle = rng.uniform(0, math.tau)
        reach = (p["size"] + size) * 0.45
        stone(model, (math.cos(angle) * reach, math.sin(angle) * reach), size, p)
