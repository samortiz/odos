"""Caves, mines and sewers: the ways between levels, doors inside, and a cave mouth that hides.
Each way between levels records a door point in front of it (model.meta["doors"]).

  rope_shaft    cave, stone, rope, wood
                A ragged hole in the floor with stones round its rim and a rope ladder tied to
                two stakes, going over the near edge into the dark. A way down.
  way_up        cave, stone, wood; rope (kind rope), metal (kind sewer), stone_alt
                A way up, standing by itself or against a wall, its front at +x. option kind:
                "rope" a rope ladder down the face of a rock pillar out of a cleft; "hatch" a
                timber ladder up to a hatch in a boarded frame; "sewer" iron rungs up a brick
                shaft, daylight at the top (role light).
  shaft_head    wood, wood_alt, rope, metal, cave, stone
                A mine shaft: a square timbered collar round the dark, a windlass on two
                trestles over it, its rope going down, a kibble (bucket) by the side. A way down.
  rock_stair    stone, tread, cave
                Rough steps cut in rock, the way on at the front (+x). option down: false climbs
                between two shoulders of rock into a dark arch; true goes down into a cleft.
  street_grate  stone, metal, cave
                An iron grate in a stone kerb, flush with the street (decor, painted in the ground).
  doorway       stone, leaf, metal, cave
                A door across a passage two metres wide (it runs along x), in a dressed stone
                frame. option kind: "boards" (an iron-bound door) or "bars" (a grate of bars).
                open_deg (a state parameter) swings the leaf.
  pit_props     wood, wood_alt, stone
                A set of mine timbers across a drift (it runs along y): two posts and a cap, wedged
                and lagged with boards. Nothing blocks: bodies pass under, the posts by the walls.
  spoil_heap    stone, stone_alt, wood
                A low heap of broken waste rock tipped from a mine, a barrow plank up its side.
  cairn         stone, moss
                A waymark: flat stones piled in a tapering stack, `courses` high.
  cleft         rock, scree, cave, moss
                A low way into a cave between leaning boulders: a structure, its mouth at +x.

Render the ways at yaws 0 and 270 (fronts to the camera's sides), the doorway at 0 and 90.
"""
import math

from mathutils import Matrix, Vector

from kit.landscape import generator
from kit.landscape.burrows import flat_disc

TAU = math.tau


def rungs(model, role, side_role, foot, top, half, r, every=0.3, sag=0.0):
    """A ladder from foot to top: two sides `half` apart from the middle (along y), rungs between."""
    foot, top = Vector(foot), Vector(top)
    across = Vector((0, half, 0))
    for s in (-1, 1):
        model.segment(side_role, foot + across * s, top + across * s, r, r, sides=6)
    n = max(2, int((top - foot).length / every))
    for k in range(n):
        at = foot.lerp(top, (k + 0.6) / n)
        droop = Vector((0, 0, -sag * model.rng.uniform(0.2, 1.0)))
        model.segment(role, at - across * 1.08 + droop, at + across * 1.08 - droop, r * 0.95, r * 0.95, sides=6)


def rim(model, role, rx, ry, count, size, gap=None):
    """Stones round a hole, left out where `gap(angle)` says."""
    rng = model.rng
    for k in range(count):
        a = TAU * (k + rng.uniform(-0.3, 0.3)) / count
        if gap and gap(a):
            continue
        s = size * rng.uniform(0.7, 1.25)
        model.blob(role, (math.cos(a) * rx, math.sin(a) * ry, s * 0.15), s, scale=(1, rng.uniform(0.75, 1.0), 0.65),
                   rough=0.3, subdivisions=1, smooth=False)


@generator("rope_shaft")
def rope_shaft(model, p):
    r = p["radius"]
    flat_disc(model, "cave", (0, 0, 0.012), (0, 0, 1), r, r, sides=22, rough=0.1)
    near = lambda a: abs((a + math.pi) % TAU - math.pi) < 0.42
    rim(model, "stone", r * 1.1, r * 1.1, 16, r * 0.26, near)
    # Two stakes driven in at the near side, the ropes round them and over the edge.
    for y in (-0.26, 0.26):
        model.segment("wood", (r + 0.3, y * 1.25, -0.1), (r + 0.42, y * 1.3, 0.5), 0.05, 0.045, sides=7)
        model.segment("rope", (r + 0.36, y * 1.25, 0.2), (r - 0.05, y, 0.06), 0.03, 0.03, sides=6)
        model.segment("rope", (r + 0.36, y * 1.25, 0.14), (r + 0.36, y * 1.25, 0.26), 0.075, 0.075, sides=8)
    rungs(model, "wood", "rope", (r - 0.05, 0, 0.05), (-r * 0.35, 0, 0.03), 0.26, 0.03, every=0.26)
    model.meta["doors"] = [(r + 0.75, 0.0, -1.0, 0.0)]


@generator("way_up")
def way_up(model, p):
    rng = model.rng
    kind = p.get("kind", "rope")
    h = p["height"]
    if kind == "rope":
        # A pillar of rough rock with a dark cleft at the top, the ladder let down its face.
        for k in range(4):
            z = h * (0.12 + 0.24 * k)
            model.blob("stone", (-0.35 + rng.uniform(-0.06, 0.06), rng.uniform(-0.08, 0.08), z), 0.72,
                       scale=(0.75, 1.05, 0.95), rough=0.28, subdivisions=2, smooth=False)
        for y in (-0.62, 0.62):
            model.blob("stone", (-0.15, y, h * 0.98), 0.4, scale=(0.8, 0.8, 1.0), rough=0.3, subdivisions=1, smooth=False)
        flat_disc(model, "cave", (0.22, 0, h * 0.95), (1, 0, 0.1), 0.42, 0.42)
        rungs(model, "wood", "rope", (0.52, 0, 0.06), (0.28, 0, h * 0.97), 0.23, 0.028, every=0.32, sag=0.03)
        for k in range(3):  # the spare rope, coiled at its foot
            a = [Vector((0.72 + math.cos(t * TAU / 9) * (0.2 - k * 0.03), 0.5 + math.sin(t * TAU / 9) * (0.2 - k * 0.03), 0.03 + k * 0.045)) for t in range(10)]
            for u, v in zip(a, a[1:]):
                model.segment("rope", u, v, 0.026, 0.026, sides=5)
        front = 1.15
    elif kind == "hatch":
        # Four posts, a boarded ceiling with a square hatch open to the dark, and the ladder.
        for x in (-0.65, 0.65):
            for y in (-0.7, 0.7):
                if x < 0 or abs(y) > 0.5:
                    model.box("wood", (x if x < 0 else 0.35, y, h / 2), (0.14, 0.14, h))
        for y in (-0.7, 0.7):
            model.box("wood", (-0.15, y, h + 0.05), (1.3, 0.16, 0.14))
        for k in range(6):
            x = -0.72 + k * 0.22
            for y0, y1 in (((-0.85, -0.36), (0.36, 0.85)) if 1 <= k <= 4 else ((-0.85, 0.85),)):
                model.box("wood_alt" if k % 2 else "wood", (x, (y0 + y1) / 2, h + 0.15 + rng.uniform(-0.01, 0.01)), (0.205, y1 - y0, 0.05))
        model.box("cave", (-0.17, 0, h + 0.1), (0.9, 0.74, 0.02))
        rungs(model, "wood", "wood_alt", (0.62, 0, 0.0), (-0.08, 0, h + 0.35), 0.24, 0.04, every=0.3)
        front = 1.2
    else:
        # A brick shaft open at the front, iron rungs up its back, and the light of the street
        # coming through the grate at the top.
        course = 0.17
        for row in range(int(h / course)):
            z = (row + 0.5) * course
            shift = 0.13 if row % 2 else 0.0
            for k in range(6):  # the back
                y = -0.65 + k * 0.26 + shift - 0.065
                model.box("stone_alt" if rng.random() < 0.25 else "stone", (-0.42 + rng.uniform(-0.012, 0.012), y, z), (0.16, 0.245, course - 0.02))
            for s in (-1, 1):   # the cheeks
                for k in range(2):
                    model.box("stone_alt" if rng.random() < 0.25 else "stone", (-0.2 + k * 0.26 - shift * 0.5, s * 0.74, z), (0.245, 0.16, course - 0.02))
        model.box("cave", (-0.33, 0, h / 2), (0.02, 1.3, h - 0.05))
        model.box("stone", (-0.12, 0, h + 0.06), (0.85, 1.75, 0.16))
        model.box("light", (0.0, 0, h - 0.05), (0.45, 0.9, 0.03))
        for k in range(5):
            model.box("metal", (0.0, -0.36 + k * 0.18, h - 0.075), (0.5, 0.035, 0.035))
        for k in range(int(h / 0.32)):  # rungs: staples set in the brick
            z = 0.25 + k * 0.32
            if z > h - 0.15:
                break
            model.segment("metal", (-0.12, -0.25, z), (-0.12, 0.25, z), 0.03, 0.03, sides=6)
            for y in (-0.25, 0.25):
                model.segment("metal", (-0.34, y, z), (-0.12, y, z), 0.028, 0.028, sides=6)
        front = 0.95
    model.meta["doors"] = [(front, 0.0, -1.0, 0.0)]


@generator("shaft_head")
def shaft_head(model, p):
    rng = model.rng
    w = p["width"]
    half = w / 2
    model.box("cave", (0, 0, 0.02), (w, w, 0.02))
    # The collar: squared timbers laid two high, crossing at the corners.
    for level, z in ((0, 0.12), (1, 0.33)):
        long, short = (w + 0.55, w + 0.2)
        for s in (-1, 1):
            a, b = (long, short) if level else (short, long)
            model.box("wood", (0, s * (half + 0.1), z), (a, 0.2, 0.2))
            model.box("wood_alt", (s * (half + 0.1), 0, z), (0.2, b, 0.2))
    # Trestles either side, and the windlass across them.
    top = p["height"]
    for s in (-1, 1):
        y = s * (half + 0.28)
        for x in (-0.42, 0.42):
            model.segment("wood", (x, y, 0), (0, y, top + 0.05), 0.065, 0.055, sides=7)
        model.box("wood_alt", (0, y, top * 0.45), (0.5, 0.07, 0.1))
    model.segment("wood", (0, -half - 0.45, top), (0, half + 0.45, top), 0.12, 0.12, sides=12)
    for k in range(7):  # rope wound on the drum
        y = -0.3 + k * 0.09
        model.segment("rope", (0, y, top), (0, y + 0.075, top), 0.155, 0.155, sides=12)
    model.segment("rope", (0.14, 0.05, top), (0.14, 0.05, 0.03), 0.028, 0.028, sides=6)
    crank = half + 0.45
    model.segment("metal", (0, crank, top), (0, crank + 0.1, top), 0.035, 0.035, sides=6)
    model.segment("metal", (0, crank + 0.1, top), (0.26, crank + 0.1, top - 0.2), 0.03, 0.03, sides=6)
    model.segment("wood", (0.26, crank + 0.08, top - 0.2), (0.26, crank + 0.36, top - 0.2), 0.035, 0.035, sides=7)
    # The kibble stands by, and broken stone lies about.
    at = Vector((half + 0.55, -half - 0.1, 0))
    model.segment("wood_alt", at, at + Vector((0, 0, 0.42)), 0.18, 0.23, sides=12)
    model.segment("cave", at + Vector((0, 0, 0.4)), at + Vector((0, 0, 0.43)), 0.19, 0.19, sides=12)
    for z in (0.1, 0.33):
        model.segment("metal", at + Vector((0, 0, z)), at + Vector((0, 0, z + 0.05)), 0.215 + z * 0.08, 0.215 + z * 0.08, sides=12)
    for _ in range(int(p.get("spoil", 6))):
        a = rng.uniform(1.9, 4.4)
        d = half + rng.uniform(0.35, 0.65)
        s = rng.uniform(0.09, 0.17)
        model.blob("stone", (math.cos(a) * d, math.sin(a) * d, s * 0.3), s, rough=0.3, subdivisions=1, smooth=False)
    model.meta["doors"] = [(half + 0.75, 0.15, -1.0, 0.0)]


@generator("pit_props")
def pit_props(model, p):
    rng = model.rng
    half, h = p["width"] / 2, p["height"]
    for s in (-1, 1):
        lean = s * rng.uniform(0.04, 0.1)
        model.segment("wood", (rng.uniform(-0.03, 0.03), s * half + lean, -0.05), (0, s * (half - 0.08), h), 0.13, 0.11, sides=8)
        # a brace from the post to the cap, and stones packed at the foot
        model.segment("wood_alt", (0, s * (half - 0.08), h * 0.72), (0, s * (half - 0.5), h - 0.02), 0.055, 0.055, sides=6)
        for _ in range(3):
            r = rng.uniform(0.1, 0.18)
            model.blob("stone", (rng.uniform(-0.25, 0.25), s * (half + rng.uniform(0.0, 0.15)), r * 0.3), r, rough=0.3, subdivisions=1, smooth=False)
    sag = rng.uniform(-0.04, 0.04)
    model.segment("wood", (0, -half - 0.22, h + 0.1 + sag), (0, half + 0.22, h + 0.1 - sag), 0.14, 0.13, sides=8)
    # lagging: short boards laid over the cap to hold the roof
    n = max(3, int(half * 2 / 0.42))
    for k in range(n):
        if rng.random() < 0.2:
            continue
        y = -half + (k + 0.5) * 2 * half / n
        model.box("wood_alt" if k % 2 else "wood", (rng.uniform(-0.06, 0.06), y, h + 0.26), (rng.uniform(0.6, 0.85), 0.24, 0.05))


@generator("spoil_heap")
def spoil_heap(model, p):
    rng = model.rng
    r, h = p["radius"], p["height"]
    # A cone of tipped rubble: a plain cone, and loose stones all over it, spilling past its foot.
    model.segment("stone", (0, 0, 0), (0, 0, h * 0.95), r * 0.88, r * 0.12, sides=14, smooth=False)
    for _ in range(int(p["stones"])):
        a, t = rng.uniform(0, TAU), math.sqrt(rng.uniform(0.0, 1.2))
        size = rng.uniform(0.07, 0.15) * (0.75 + 0.55 * t)
        z = max(0.02, h * (1 - min(1.0, t)) ** 0.85)
        model.blob("stone_alt" if rng.random() < 0.16 else "stone", (math.cos(a) * r * t, math.sin(a) * r * 0.92 * t, z), size,
                   scale=(1, rng.uniform(0.65, 1), rng.uniform(0.6, 0.95)), rough=0.34, subdivisions=1, smooth=False)
    if p.get("plank"):  # the barrow run, a plank left on the slope
        a, b = Vector((r * 1.25, 0.2, 0.1)), Vector((r * 0.2, 0.05, h * 0.98))
        model.box("wood", (a + b) / 2, ((b - a).length, 0.24, 0.05), ux=(b - a).normalized(), uy=(0, 1, 0))


@generator("cairn")
def cairn(model, p):
    rng = model.rng
    r, h, courses = p["radius"], p["height"], int(p["courses"])
    for k in range(courses):
        t = k / (courses - 1)
        ring = r * (1 - 0.82 * t)
        n = max(1, round(5 * (1 - t)))
        for j in range(n):
            a = TAU * (j + 0.5 * (k % 2) + rng.uniform(-0.2, 0.2)) / n
            d = ring * 0.62 if n > 1 else 0.0
            model.blob("moss" if t < 0.6 and rng.random() < 0.18 else "stone", (math.cos(a) * d, math.sin(a) * d, h * (k + 0.5) / courses),
                       max(0.13, ring * (0.62 if n > 1 else 1.1)), scale=(1, rng.uniform(0.75, 1), 0.42), rough=0.24, subdivisions=1, smooth=False)


@generator("rock_stair")
def rock_stair(model, p):
    rng = model.rng
    steps, w = int(p["steps"]), p["width"]
    if not p.get("down"):
        run, h = p["run"], p["height"]
        x0 = run / 2
        for k in range(steps):  # rough treads, each a worn slab
            x = x0 - (k + 0.5) * run / steps
            z = (k + 1) * h / steps
            tilt = rng.uniform(-0.04, 0.04)
            model.box("tread", (x, rng.uniform(-0.03, 0.03), z / 2), (run / steps + 0.06, w * rng.uniform(0.96, 1.06), z),
                      ux=(1, tilt, 0), uy=(-tilt, 1, 0))
        for s in (-1, 1):  # shoulders of rock, rising with it
            for k in range(5):
                t = k / 4
                r = 0.42 + 0.22 * t
                model.blob("stone", (x0 - 0.15 - t * run, s * (w / 2 + 0.3), h * t * 0.75 + 0.15), r,
                           scale=(1.0, 0.75, 1.0 + 1.1 * t), rough=0.3, subdivisions=2, smooth=False)
        top = Vector((-run / 2 - 0.05, 0, h))
        flat_disc(model, "cave", top + Vector((0.08, 0, 0.62)), (1, 0, 0), w * 0.52, 0.85)
        for k in range(7):  # the arch over the dark
            a = math.pi * k / 6
            model.blob("stone", top + Vector((0, math.cos(a) * (w * 0.62), 0.55 + math.sin(a) * 0.95)), rng.uniform(0.32, 0.42),
                       rough=0.3, subdivisions=1, smooth=False)
        model.meta["doors"] = [(run / 2 + 0.5, 0.0, -1.0, 0.0)]
    else:
        run = p["run"]
        flat_disc(model, "cave", (-0.1, 0, 0.012), (0, 0, 1), run * 0.52, w * 0.62, sides=20, rough=0.1)
        for k in range(steps):  # the first treads, each narrower and sunk further in the dark
            t = k / steps
            tilt = rng.uniform(-0.09, 0.09)
            model.box("tread" if k < steps - 2 else "stone", (run * 0.42 - k * 0.29, rng.uniform(-0.04, 0.04), 0.035 - 0.004 * k), (0.25 - 0.035 * k, w * (1.0 - 0.2 * t), 0.03),
                      ux=(1, tilt, 0), uy=(-tilt, 1, 0))
        near = lambda a: abs((a + math.pi) % TAU - math.pi) < 0.62
        rim(model, "stone", run * 0.58, w * 0.76, 14, 0.27, near)
        model.blob("stone", (-run * 0.6, 0.1, 0.25), 0.5, scale=(0.7, 1.3, 1.0), rough=0.3, subdivisions=2, smooth=False)
        model.meta["doors"] = [(run / 2 + 0.45, 0.0, -1.0, 0.0)]


@generator("street_grate")
def street_grate(model, p):
    rng = model.rng
    w = p["width"]
    half = w / 2
    model.box("cave", (0, 0, 0.004), (w, w, 0.008))
    for s in (-1, 1):  # the kerb, in blocks
        for k in range(3):
            along = (k - 1) * (w + 0.3) / 3
            size = (w + 0.3) / 3 - 0.02
            model.box("stone", (along, s * (half + 0.09), 0.02), (size, 0.18, 0.04 + rng.uniform(0, 0.012)))
            model.box("stone", (s * (half + 0.09), along * 0.86, 0.02), (0.18, size * 0.86, 0.04 + rng.uniform(0, 0.012)))
    bars = int(p["bars"])
    for k in range(bars):
        y = -half + (k + 0.5) * w / bars
        model.box("metal", (0, y, 0.03), (w, 0.05, 0.03))
    for x in (-half * 0.55, half * 0.55):
        model.box("metal", (x, 0, 0.04), (0.06, w, 0.03))
    model.segment("metal", (half * 0.55, -0.09, 0.055), (half * 0.55, 0.09, 0.055), 0.035, 0.035, sides=6)  # its ring
    model.meta["doors"] = [(0.0, 0.0, -1.0, 0.0)]


@generator("doorway")
def doorway(model, p):
    rng = model.rng
    width, height = p["width"], p["height"]     # the opening; the frame stands outside it
    jamb, deep = p["jamb"], 0.34
    for s in (-1, 1):
        z = 0.0
        while z < height - 0.02:
            hgt = min(rng.uniform(0.3, 0.42), height - z)
            model.box("stone", (s * (width / 2 + jamb / 2), 0, z + hgt / 2), (jamb + rng.uniform(-0.01, 0.03), deep, hgt - 0.018))
            z += hgt
    model.box("stone", (0, 0, height + 0.13), (width + jamb * 2 + 0.06, deep, 0.26))
    model.box("stone", (0, 0, height + 0.17), (0.3, deep + 0.05, 0.3))   # a keystone
    # The leaf, hung at the left jamb, swinging toward -y.
    a = math.radians(-p["open_deg"])
    turn = Matrix.Rotation(a, 3, "Z")
    hinge = Vector((-width / 2 + 0.02, 0, 0))
    ux, uy = turn @ Vector((1, 0, 0)), turn @ Vector((0, 1, 0))

    def put(role, x, y, z, size):
        model.box(role, hinge + ux * x + uy * y + Vector((0, 0, z)), size, ux=ux, uy=uy)
    leaf, tall = width - 0.05, height - 0.05
    if p.get("kind", "boards") == "boards":
        n = 6
        for k in range(n):
            put("leaf", leaf * (k + 0.5) / n, 0, tall / 2 + 0.02, (leaf / n - 0.012, 0.08 + rng.uniform(-0.01, 0.01), tall))
        for z in (0.35, tall * 0.55, tall - 0.3):
            put("metal", leaf * 0.46, 0, z, (leaf * 0.9, 0.12, 0.09))
        for s in (-1, 1):
            put("metal", leaf * 0.86, s * 0.07, tall * 0.44, (0.05, 0.04, 0.2))
    else:
        n = 9
        for k in range(n):
            x = 0.04 + (leaf - 0.08) * k / (n - 1)
            base = hinge + ux * x
            model.segment("metal", base + Vector((0, 0, 0.03)), base + Vector((0, 0, tall)), 0.028, 0.028, sides=6)
        for z in (0.2, tall * 0.5, tall - 0.12):
            put("metal", leaf / 2, 0, z, (leaf, 0.07, 0.08))
        put("metal", leaf * 0.9, 0, tall * 0.5, (0.2, 0.12, 0.24))


@generator("cleft")
def cleft(model, p):
    rng = model.rng
    size, mouth, tall = p["size"], p["mouth"], p["mouth_height"]
    rock = lambda at, r, scale: model.blob("rock", at, r, scale=scale, rough=0.26, subdivisions=3, smooth=False)
    # Two great boulders leaning together, more heaped behind, and a slab across the gap.
    side = mouth / 2 + size * 0.62
    rock((0.1, -side, size * 0.45), size, (0.95, 0.75, 1.0))
    rock((-0.1, side, size * 0.4), size * 0.95, (1.0, 0.75, 0.92))
    rock((-size * 0.95, rng.uniform(-0.2, 0.2), size * 0.5), size * 1.05, (0.8, 1.25, 1.0))
    rock((-size * 0.05, 0.05, tall + size * 0.42), size * 0.62, (1.1, 1.5, 0.6))
    front = 0.42 * size
    # The dark between them, low and narrow, wider at the ground.
    top = Vector((front, 0.06, tall))
    verts = [Vector((front, -mouth / 2, 0.0)), Vector((front, mouth / 2, 0.0)), Vector((front - 0.05, mouth * 0.42, tall * 0.6)),
             top, Vector((front - 0.05, -mouth * 0.36, tall * 0.65))]
    model.add("cave", verts, [(0, 1, 2, 3, 4)], smooth=False)
    for s in (-1, 1):  # smaller rocks framing it
        for z, r in ((0.12, 0.34), (tall * 0.62, 0.3)):
            model.blob("rock", (front + 0.02, s * (mouth / 2 + 0.2 - z * 0.12), z), r * rng.uniform(0.9, 1.1), rough=0.3, subdivisions=1, smooth=False)
    model.blob("rock", (front, 0.05, tall + 0.2), 0.36, scale=(0.8, 1.7, 0.7), rough=0.3, subdivisions=1, smooth=False)
    for _ in range(int(p["scree"])):
        a = rng.uniform(0, TAU)
        d = size * rng.uniform(1.5, 1.95)
        at = Vector((math.cos(a) * d * 0.8, math.sin(a) * d, 0))
        if at.x > 0 and abs(at.y) < mouth * 0.8:
            continue
        r = rng.uniform(0.12, 0.3)
        model.blob("scree", at + Vector((0, 0, r * 0.2)), r, scale=(1, 0.85, 0.6), rough=0.3, subdivisions=1, smooth=False)
    for _ in range(int(p.get("moss", 0))):
        s = rng.choice((-1, 1))
        model.blob("moss", (rng.uniform(-0.5, 0.3), s * side + rng.uniform(-0.4, 0.4), size * 1.36), rng.uniform(0.2, 0.34), scale=(1, 1, 0.3), rough=0.35, subdivisions=2, smooth=False)
    model.meta["circles"] = [[0.1, -side, size * 0.72], [-0.1, side, size * 0.7], [-size * 0.95, 0.0, size * 0.95]]
    model.meta["doors"] = [(front + 0.75, 0.0, -1.0, 0.0)]


# ---------------------------------------------------------------------------- solid walls

def seam(z, h):
    """How far a rock block stands out at height z where it meets the next: the same for every
    block, so that they join without a step."""
    return 0.07 * math.sin(z * 4.1 + 0.6) + 0.05 * math.sin(z * 9.3) - 0.16 * (z / h) ** 2


@generator("solid_wall")
def solid_wall(model, p):
    """A solid block of wall one metre square, for the cells of rock or masonry round a floor
    (src/walls.ts, layBlocks): its sides and top meet the next block's, so a row of them is one
    thick wall. Render it with outline = "inside". roles: wall, course, top. option kind:
    "brick" (courses, a stone one among them: role sill), "stone" (dressed blocks), "rock"."""
    rng = model.rng
    h, kind = p["height"], p.get("kind", "stone")
    if kind == "rock":
        around, up = 5, max(2, round(h / 0.38))
        rings = []
        for j in range(up + 1):
            z = h * j / up
            ring = []
            for side in range(4):
                turn = Matrix.Rotation(side * TAU / 4, 3, "Z")
                for k in range(around):
                    u = k / around
                    inner = math.sin(u * math.pi) ** 0.6 if k else 0.0
                    out = seam(z, h) + inner * (rng.uniform(-0.16, 0.2) - 0.05 * j / up)
                    at = Vector((0.51 + out, u - 0.5 + (rng.uniform(-0.05, 0.05) if k else 0), z))
                    if k == 0:
                        at = Vector((0.51 + seam(z, h), -0.51 - seam(z, h), z))
                    elif 0 < j:
                        at.z += rng.uniform(-0.11, 0.11) * inner
                    ring.append(turn @ at)
            rings.append(ring)
        n = 4 * around
        verts = [v for ring in rings for v in ring]
        faces = []
        for j in range(up):
            for k in range(n):
                a, b = j * n + k, j * n + (k + 1) % n
                faces += [(a, b, b + n), (a, b + n, a + n)]
        model.add("wall", verts, faces, smooth=False)
        lid = rings[-1] + [Vector((rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1), h + rng.uniform(0.0, 0.14)))]
        model.add("top", lid, [(k, (k + 1) % n, n) for k in range(n)], smooth=False)
        return
    model.box("wall", (0, 0, h / 2 - 0.01), (1.0, 1.0, h - 0.02))
    model.box("top", (0, 0, h - 0.02), (1.02, 1.02, 0.04))
    tall, long = (0.15, 0.25) if kind == "brick" else (0.3, 0.5)
    joint = 0.032 if kind == "brick" else 0.045
    for side in range(4):
        turn = Matrix.Rotation(side * TAU / 4, 3, "Z")
        ux, uy = turn @ Vector((1, 0, 0)), turn @ Vector((0, 1, 0))
        for row in range(round(h / tall)):
            z = (row + 0.5) * tall
            if kind == "brick" and row == 6:
                model.box("sill", turn @ Vector((0.51, 0, z)), (0.06, 1.0, tall - 0.01), ux, uy)
                continue
            shift = 0.0 if row % 2 else long / 2
            for k in range(-1, round(1 / long) + 1):
                a, b = max(-0.5, -0.5 + k * long + shift), min(0.5, -0.5 + (k + 1) * long + shift)
                if b - a < 0.02:
                    continue
                # Cut by the block's edge: the joint is only at the stone's own end.
                a, b = a + (joint / 2 if a > -0.5 else 0), b - (joint / 2 if b < 0.5 else 0)
                # (A course's odd ones are whole on both sides of the seam: never a cut one.)
                odd = -0.5 < a - joint / 2 and b + joint / 2 < 0.5 and rng.random() < 0.3
                model.box("course_alt" if odd else "course", turn @ Vector((0.505, (a + b) / 2, z)), (0.05, b - a, tall - joint), ux, uy)


@generator("drain_hole")
def drain_hole(model, p):
    """A low round-headed hole in the foot of a wall, dark inside, that things come out of: flat
    against the wall behind it, its front at +x. roles: stone, cave."""
    rng = model.rng
    half, rise = p["width"] / 2, p["height"]
    spring = rise - half
    arch = [(-half, 0), (half, 0), (half, spring)]
    arch += [(math.cos(k * math.pi / 8) * half, spring + math.sin(k * math.pi / 8) * half) for k in range(1, 8)]
    arch += [(-half, spring)]
    model.prism("cave", arch, 0.0, 0.05)
    for side in (-1, 1):
        for k in range(2):
            h = spring / 2
            model.box("stone", (0.07, side * (half + 0.09), (k + 0.5) * h), (0.14, 0.2 + rng.uniform(-0.03, 0.03), h - 0.03))
    for k in range(7):
        a = (k + 0.5) * math.pi / 7
        out = Vector((0, math.cos(a), math.sin(a)))
        model.box("stone", Vector((0.07, 0, spring)) + out * (half + 0.1), (0.14 + rng.uniform(-0.02, 0.03), 0.22, half * math.pi / 7 + 0.03),
                  (1, 0, 0), out)
    model.box("stone", (0.12, 0, 0.02), (0.24, 2 * half + 0.1, 0.05))
