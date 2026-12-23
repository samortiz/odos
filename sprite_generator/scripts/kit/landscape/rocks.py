"""Rocks: fieldstones and boulders, faceted and partly sunk, with moss on upward faces.

Edges are softened in two ways: relax passes round the shape (each vertex moves toward the
average of its neighbours), and smooth_share of the faces, in patches, are shaded smooth.
The rest stay flat, so some sharp edges remain, as on weathered stone.

Roles: stone, moss (what lies on the upward faces: moss, lichen, a crust of salt or brimstone).
Role seam (seam_width > 0): a band of another mineral through the rock (a coal seam), `seam_width`
of its height thick and centred `seam_at` of the way up, dipping `seam_dip` across its width.

Generator `ore_rock` is the rock a pickaxe works: one boulder in broad facets, each cut fine so
that what shows in it can be thin. Its roles are repainted by the game, a kind of rock to a paint.
Roles stone, moss, scar (fresh stone where it was struck), and
  vein, vein_b  `streaks` sheets of mineral through it, by turns, `streak` metres thick, with
                `flecks` (share of the stone beside them) of the same
  crystal, crystal_b, crystal_c  `crystals` clusters of points on its upper faces, by turns
`mined` = 1 is the same boulder worked out: threads of the veins, sockets where the crystals
were, pick scars and a little rubble at its foot.
"""
import math
import random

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


def cut_fine(verts, faces, times):
    """Cuts every triangle in four, `times` over, each staying flat: finer slots, same facets."""
    verts = list(verts)
    for _ in range(times):
        middle = {}

        def mid(a, b):
            key = (min(a, b), max(a, b))
            if key not in middle:
                middle[key] = len(verts)
                verts.append((verts[a] + verts[b]) / 2)
            return middle[key]

        fine = []
        for a, b, c in faces:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            fine += [(a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca)]
        faces = fine
    return verts, faces


def crystal_point(model, role, foot, along, length, radius, turn):
    """One six-sided crystal standing on `foot`: a straight shank and a sharp tip."""
    aim = Vector((0, 0, 1)).rotation_difference(along).to_matrix()
    ring = [aim @ Vector((math.cos(turn + math.tau * k / 6) * radius,
                          math.sin(turn + math.tau * k / 6) * radius, 0)) for k in range(6)]
    low, neck = foot - along * radius, foot + along * length * 0.62
    verts = [low + r for r in ring] + [neck + r * 0.92 for r in ring] + [foot + along * length]
    faces = [(k, (k + 1) % 6, 6 + (k + 1) % 6, 6 + k) for k in range(6)]
    faces += [(6 + k, 6 + (k + 1) % 6, 12) for k in range(6)]
    model.add(role, verts, faces, smooth=False)


@generator("ore_rock")
def ore_rock(model, p):
    rng = model.rng
    side = random.Random(rng.random())   # for what the states change, so the boulder never does
    size, radius = p["size"], p["size"] / 2
    mined = p.get("mined", 0) > 0
    shape = (Matrix.Rotation(rng.uniform(0, math.tau), 4, "Z")
             @ Matrix.Diagonal(Vector((1.0, rng.uniform(0.75, 1.0), p["squash"]))).to_4x4()
             @ Matrix.Scale(radius, 4))
    verts, faces = model.icosphere(int(p["facets"]), shape)
    for vert in verts:
        vert += vert.normalized() * radius * p["roughness"] * model.noise(vert, 1.4 / radius) * 2
    relax(verts, faces, int(p.get("relax", 0)))
    low, high = min(v.z for v in verts), max(v.z for v in verts)
    verts = [v + Vector((0, 0, -low - p["sink"] * (high - low))) for v in verts]
    tall = max(v.z for v in verts)
    coarse = [(sum((verts[i] for i in f), Vector()) / 3,
               (verts[f[1]] - verts[f[0]]).cross(verts[f[2]] - verts[f[0]]).normalized()) for f in faces]
    verts, faces = cut_fine(verts, faces, 5 - int(p["facets"]))

    # The sheets of mineral: near enough parallel, spaced across the boulder.
    count = int(p.get("streaks", 0))
    lean, face_to = rng.uniform(0.85, 1.15), rng.uniform(0, math.tau)
    sheets = []
    for k in range(count):
        normal = model.direction(face_to + rng.uniform(-0.3, 0.3), lean + rng.uniform(-0.25, 0.25))
        at = Vector((0, 0, tall * 0.5)) + normal * size * 0.6 * p["squash"] * ((k + 0.5) / count - 0.5)
        sheets.append((normal, at, p["streak"] * rng.uniform(0.7, 1.3)))

    # Where the clusters of crystals stand: on faces that can be seen, well apart.
    clusters = []
    spots = [(c, n) for c, n in coarse if n.z > -0.05 and c.z > tall * 0.22]
    side.shuffle(spots)
    for c, n in spots:
        if len(clusters) >= int(p.get("crystals", 0)):
            break
        if all((c - o).length > radius * 0.5 for o, _ in clusters):
            clusters.append((c, n))
    # Where the pick went in.
    struck = [c for c, _ in clusters]
    for c, n in spots:
        if len(struck) >= len(clusters) + int(p.get("scars", 4)):
            break
        if n.z < 0.75:
            struck.append(c)

    slots = []
    for face in faces:
        a, b, c = (verts[i] for i in face)
        normal = (b - a).cross(c - a).normalized()
        centre = (a + b + c) / 3
        patch = (model.noise(centre, 2.2 / radius) + 1) / 2
        slot = 1 if normal.z > 0.55 and patch < p["moss"] else 0
        wave = 0.09 * model.noise(centre, 2.6) + 0.03 * model.noise(centre, 11.0)
        for k, (across, at, thick) in enumerate(sheets):
            off = abs((centre - at).dot(across) + wave)
            swell = 1 + 0.6 * model.noise(centre + across * 3, 4.0)
            if off < thick * swell * (0.25 if mined else 0.5):
                slot = 2 + k % 2
            elif off < thick * 2.2 and not mined and slot == 0 \
                    and (model.noise(centre, 19.0) + 1) / 2 < p.get("flecks", 0):
                slot = 2 + k % 2
        if mined:
            for spot in struck:
                if (centre - spot).length < radius * (0.2 + 0.12 * model.noise(centre, 9.0)):
                    slot = 4
        slots.append(slot)
    model.add("stone", verts, faces, smooth=False, material=slots,
              slots=["stone", "moss", "vein", "vein_b", "scar"] if count
              else ["stone", "moss", "scar", "scar", "scar"])

    if mined:
        for _ in range(int(p.get("rubble", 6))):
            angle, reach = side.uniform(0, math.tau), radius * side.uniform(0.85, 1.12)
            chip = side.uniform(0.05, 0.1)
            place = Matrix.Translation(Vector((math.cos(angle) * reach, math.sin(angle) * reach, chip * 0.35)))
            bits, sides = model.icosphere(1, place @ Matrix.Rotation(side.uniform(0, 3), 4, "Z")
                                          @ Matrix.Diagonal(Vector((chip, chip * 0.8, chip * 0.6))).to_4x4())
            model.add("scar" if side.random() < 0.5 else "stone", bits, sides, smooth=False)
        return
    names = ("crystal", "crystal_b", "crystal_c")
    for k, (spot, normal) in enumerate(clusters):
        up = (normal + Vector((0, 0, 0.35))).normalized()
        flat = up.orthogonal().normalized()
        for j in range(int(p.get("points", 5))):
            around = Matrix.Rotation(side.uniform(0, math.tau), 3, up) @ flat
            out = 0 if j == 0 else side.uniform(0.35, 1.0)
            length = p["crystal"] * (1.0 if j == 0 else side.uniform(0.45, 0.85))
            along = (up + around * out * 0.6).normalized()
            crystal_point(model, names[k % 3], spot + around * out * p["crystal"] * 0.45, along,
                          length, length * side.uniform(0.24, 0.32), side.uniform(0, math.tau))
