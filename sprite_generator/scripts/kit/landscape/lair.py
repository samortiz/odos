"""A dragon's lair: the stone pillars of an old dwarf hall, a heaped hoard, and the scorched
bones of the livestock it has carried off (animal bones only: no people's).

  pillar   stone, trim; scorch (scorch > 0)
           A squared stone column on a stepped base under a broad capital, its block courses
           showing, soot climbing it. broken > 0 snaps it off part way up with a ragged top
           and its fallen blocks about the foot.
  hoard    gold, silver, gem, gem_alt, wood; trim (the chests' iron)
           A heap of coin with cups, plate, a crown, gems, and a couple of chests half sunk in
           it. A low mound, wider than it is high.
  bones    bone; char (the scorched ones)
           Scattered bones of cattle and sheep: a horned skull, a rib cage arching up out of
           the ground, long bones, a jaw.

Parameters: pillar: height, width, broken (0 or the share of the height left), scorch.
hoard: radius, height, items. bones: spread, ribs (0 or 1), long_bones.
"""
import math

from mathutils import Vector

from kit.landscape import generator


@generator("pillar")
def pillar(model, p):
    rng = model.rng
    h, w = p["height"], p["width"]
    broken = p.get("broken", 0)
    top = h * broken if broken else h
    # A stepped base.
    model.box("stone", (0, 0, 0.12), (w * 1.5, w * 1.5, 0.24))
    model.box("trim", (0, 0, 0.32), (w * 1.25, w * 1.25, 0.16))
    # The shaft in courses of squared blocks, each turned a hair so the bands break up.
    z, course = 0.4, w * 0.62
    while z < top - 0.05:
        hgt = min(course, top - z)
        twist = rng.uniform(-0.03, 0.03)
        model.box("stone", (rng.uniform(-0.01, 0.01), rng.uniform(-0.01, 0.01), z + hgt / 2), (w, w, hgt - 0.015),
                  ux=(math.cos(twist), math.sin(twist), 0), uy=(-math.sin(twist), math.cos(twist), 0))
        z += hgt
    if broken:
        # A ragged snapped top, and its fallen blocks.
        for _ in range(3):
            model.box("stone", (rng.uniform(-w * 0.25, w * 0.25), rng.uniform(-w * 0.25, w * 0.25), top + rng.uniform(0.0, 0.1)),
                      (w * rng.uniform(0.3, 0.55), w * rng.uniform(0.3, 0.55), rng.uniform(0.12, 0.3)))
        for _ in range(int(p.get("rubble", 3))):
            a = rng.uniform(0, math.tau)
            d = w * rng.uniform(1.0, 1.9)
            s = w * rng.uniform(0.35, 0.6)
            tilt = rng.uniform(-0.3, 0.3)
            model.box("stone", (math.cos(a) * d, math.sin(a) * d, s * 0.4), (s, s * rng.uniform(0.8, 1.3), s * 0.75),
                      ux=(math.cos(a + tilt), math.sin(a + tilt), 0), uy=(-math.sin(a + tilt), math.cos(a + tilt), 0))
    else:
        # A broad capital, a band, and the roof's springing above it (cut off by the frame).
        model.box("trim", (0, 0, top + 0.08), (w * 1.18, w * 1.18, 0.16))
        model.box("stone", (0, 0, top + 0.3), (w * 1.45, w * 1.45, 0.28))
    # Soot climbing the stone on the side toward the hall (the dragon's breath).
    for _ in range(int(p.get("scorch", 0))):
        a = rng.uniform(-0.9, 0.9)
        zc = rng.uniform(0.6, min(top, 2.4))
        model.blob("scorch", (math.cos(a) * w * 0.5, math.sin(a) * w * 0.5, zc), w * rng.uniform(0.18, 0.3),
                   scale=(0.35, 1.0, 1.8), rough=0.25, subdivisions=2, smooth=False)


@generator("hoard")
def hoard(model, p):
    rng = model.rng
    r, h = p["radius"], p["height"]
    # The heap: a broad, low mound of coin, with smaller mounds slumped about it.
    model.blob("gold", (0, 0, 0), r, scale=(1.0, 0.85, h / r), rough=0.22, subdivisions=3)
    for _ in range(4):
        a = rng.uniform(0, math.tau)
        d = r * rng.uniform(0.55, 0.9)
        rr = r * rng.uniform(0.3, 0.45)
        model.blob("gold", (math.cos(a) * d, math.sin(a) * d, 0), rr, scale=(1.0, 1.0, 0.45), rough=0.15, subdivisions=2)

    def surface(x, y):
        """Roughly the heap's height at (x, y)."""
        q = (x / r) ** 2 + (y / (r * 0.85)) ** 2
        return h * math.sqrt(max(0.0, 1 - q))

    # Coins spilled round the foot.
    for _ in range(26):
        a = rng.uniform(0, math.tau)
        d = r * rng.uniform(0.85, 1.35)
        x, y = math.cos(a) * d, math.sin(a) * d
        model.segment("gold" if rng.random() < 0.8 else "silver", (x, y, 0.0), (x, y, 0.025), 0.045, 0.045, sides=8)
    # Things in the heap: cups, plates, gems, a crown.
    for i in range(int(p.get("items", 10))):
        a = rng.uniform(0, math.tau)
        d = r * rng.uniform(0.0, 0.75)
        x, y = math.cos(a) * d, math.sin(a) * d
        z = surface(x, y) - 0.02
        kind = i % 5
        if kind == 0:  # a goblet
            role = "gold" if rng.random() < 0.6 else "silver"
            model.segment(role, (x, y, z), (x, y, z + 0.1), 0.05, 0.02, sides=10)
            model.segment(role, (x, y, z + 0.1), (x, y, z + 0.24), 0.02, 0.08, sides=10)
        elif kind == 1:  # a plate on its edge
            model.segment("silver", (x - 0.02, y, z + 0.16), (x + 0.02, y, z + 0.16), 0.18, 0.18, sides=16)
        elif kind in (2, 3):  # gems
            model.blob("gem" if kind == 2 else "gem_alt", (x, y, z + 0.05), rng.uniform(0.05, 0.08),
                       rough=0.0, subdivisions=1, smooth=False)
        elif i < 5:  # a crown, once
            for k in range(8):
                ang = k * math.tau / 8
                cx, cy = x + math.cos(ang) * 0.14, y + math.sin(ang) * 0.14
                model.segment("gold", (cx, cy, z), (cx, cy, z + (0.18 if k % 2 else 0.1)), 0.035, 0.01, sides=6)
            model.segment("gold", (x, y, z), (x, y, z + 0.06), 0.16, 0.16, sides=16)
    # Chests half sunk in it.
    for _ in range(int(p.get("chests", 2))):
        a = rng.uniform(0, math.tau)
        d = r * rng.uniform(0.55, 0.85)
        x, y = math.cos(a) * d, math.sin(a) * d
        z = surface(x, y) * 0.5
        model.box("wood", (x, y, z + 0.18), (0.75, 0.48, 0.42), ux=(math.cos(a), math.sin(a), 0),
                  uy=(-math.sin(a), math.cos(a), 0))
        model.box("trim", (x, y, z + 0.4), (0.78, 0.08, 0.04), ux=(math.cos(a), math.sin(a), 0),
                  uy=(-math.sin(a), math.cos(a), 0))


@generator("bones")
def bones(model, p):
    rng = model.rng
    spread = p["spread"]

    def role():
        return "char" if rng.random() < 0.45 else "bone"
    # A horned skull of an ox, or a sheep's.
    a = rng.uniform(0, math.tau)
    sx, sy = math.cos(a) * spread * 0.3, math.sin(a) * spread * 0.3
    face = Vector((math.cos(a + 1.2), math.sin(a + 1.2), 0))
    model.blob(role(), (sx, sy, 0.12), 0.16, scale=(1.0, 1.0, 0.8), rough=0.1, subdivisions=2)
    model.segment(role(), (sx, sy, 0.1), tuple(Vector((sx, sy, 0.06)) + face * 0.32), 0.1, 0.06, sides=8)
    side = Vector((-face.y, face.x, 0))
    for s in (-1, 1):
        root = Vector((sx, sy, 0.2)) + side * s * 0.12
        tip = root + side * s * 0.3 + Vector((0, 0, 0.2)) - face * 0.05
        model.segment("bone", root, tip, 0.04, 0.008, sides=6)
    # A rib cage arching up out of the ground, along a spine.
    if p.get("ribs", 1):
        b = rng.uniform(0, math.tau)
        along = Vector((math.cos(b), math.sin(b), 0))
        across = Vector((-along.y, along.x, 0))
        start = Vector((math.cos(b + 2.2), math.sin(b + 2.2), 0)) * spread * 0.25
        model.segment(role(), start - along * 0.5, start + along * 0.5, 0.035, 0.03, sides=6)
        for k in range(7):
            base = start + along * (-0.42 + 0.14 * k)
            rr = role()
            for s in (-1, 1):
                prev = base
                for j in range(1, 5):
                    ang = math.pi * 0.5 * j / 4
                    pt = base + across * s * 0.3 * math.sin(ang) + Vector((0, 0, 0.32 * (1 - math.cos(ang)) * (1 - 0.15 * k / 7)))
                    pt.z = 0.32 * math.sin(ang) * (1 - 0.1 * abs(k - 3) / 3)
                    model.segment(rr, prev, pt, 0.018, 0.016, sides=5)
                    prev = pt
    # Long bones and a jaw.
    for _ in range(int(p.get("long_bones", 4))):
        c = Vector((rng.uniform(-1, 1) * spread * 0.5, rng.uniform(-1, 1) * spread * 0.5, 0.04))
        d = rng.uniform(0, math.tau)
        half = Vector((math.cos(d), math.sin(d), 0)) * rng.uniform(0.18, 0.3)
        rr = role()
        model.segment(rr, c - half, c + half, 0.03, 0.03, sides=6)
        for end in (c - half, c + half):
            model.blob(rr, end, 0.05, rough=0.1, subdivisions=1)
