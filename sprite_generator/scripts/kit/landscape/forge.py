"""The forge kit: what stands in a smith's yard.

  furnace   a smith's furnace: a waist-high stone hearth of live coals under a hood and
            chimney, open to +x, with a leather bellows on a timber stand at its +y side
            blowing into it. Roles: stone, mortar, trim, cave, coal, fire, ember, soot,
            metal, wood, leather (optional stone_alt). It records its flue in model.meta["chimneys"],
            so the game draws its smoke.
  anvil     an anvil on an iron-banded stump, its horn toward +x, a hammer lying on its
            face and tongs leaning on the stump. Roles: wood, metal, face, handle.
"""
import math

from mathutils import Vector

from kit.landscape import generator
from kit.landscape.structures import WALLS, flat, masonry_face


def stone_block(model, x0, x1, y0, y1, z0, z1, rng, holes=()):
    """A mortar core between two corners, with rubble coursed over its four sides. holes are
    left clear in the front (+x) face (see masonry_face)."""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    model.box("mortar", (cx, cy, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0))
    for name, (n, _) in WALLS.items():
        half, across = ((x1 - x0) / 2, y1 - y0) if n.x else ((y1 - y0) / 2, x1 - x0)
        masonry_face(model, "stone", Vector((cx, cy, z0)) + n * half, n, across + 0.04, z1 - z0,
                     "rubble", rng, holes=holes if name == "front" else ())


def bellows(model, at):
    """A smith's bellows lying on a trestle: two pear-shaped boards with folded leather
    between them, the nozzle toward -y."""
    def pear(scale):
        # (across, along): round at the back, narrowing to the nozzle.
        back = [(0.36 * math.cos(a), 0.42 + 0.32 * math.sin(a))
                for a in (math.radians(-10 + 200 * i / 12) for i in range(13))]
        return [(x * scale, y * (0.5 + scale / 2)) for x, y in back + [(-0.09, -0.12), (0.09, -0.12)]]

    x, y, z = at
    across, along = Vector((1, 0, 0)), Vector((0, 1, 0))
    for k, (role, scale, dz, thick) in enumerate((
            ("wood", 1.0, 0.0, 0.06), ("leather", 0.93, 0.08, 0.09), ("leather", 0.8, 0.15, 0.06),
            ("leather", 0.93, 0.22, 0.09), ("leather", 0.8, 0.29, 0.06), ("leather", 0.93, 0.36, 0.09),
            ("wood", 1.0, 0.44, 0.06))):
        flat(model, role, pear(scale), Vector((x, y, z + dz)), across, along, thick)
    model.segment("metal", (x, y - 0.1, z + 0.18), (x, y - 0.5, z + 0.12), 0.07, 0.045, sides=8)
    # The trestle, and the pole that works the upper board.
    for sx in (-0.26, 0.26):
        for dy in (0.12, 0.62):
            model.box("wood", (x + sx, y + dy, z / 2 - 0.02), (0.08, 0.08, z))
    for dy in (0.12, 0.62):
        model.box("wood", (x, y + dy, z - 0.08), (0.62, 0.08, 0.08))
    model.segment("wood", (x, y + 0.45, z + 0.5), (x + 0.75, y + 0.62, z + 0.72), 0.035, 0.03, sides=6)


@generator("furnace")
def furnace(model, p):
    """Parameters: height (to the top of the stack), fire (1 burning; 0 banked: the coals
    raked low over dull embers, with no flames and no bar heating)."""
    rng = model.rng
    x0, x1, y0, y1 = -0.8, 0.65, -1.3, 0.35
    cy = (y0 + y1) / 2
    top = 0.82           # the hearth's bed
    mouth = 1.62         # the underside of the hood
    shoulder = 2.45      # where the hood has drawn in to the stack

    # The hearth, with the ash hole under it.
    stone_block(model, x0, x1, y0, y1, 0.0, top, rng, holes=[(-0.3, 0.3, 0.0, 0.5)])
    model.box("cave", (x1 + 0.005, cy, 0.24), (0.03, 0.6, 0.48))
    model.box("trim", (x1 + 0.02, cy, 0.55), (0.12, 0.82, 0.13))
    # Its kerb, round a bed of coals.
    model.box("trim", (x1 - 0.06, cy, top + 0.06), (0.22, y1 - y0 + 0.1, 0.14))
    model.box("coal", ((x0 + x1) / 2, cy, top + 0.04), (x1 - x0 - 0.2, y1 - y0 - 0.2, 0.1))

    # The back and cheeks that carry the hood, sooted inside.
    stone_block(model, x0, x0 + 0.3, y0, y1, top, mouth, rng)
    model.box("soot", (x0 + 0.39, cy, (top + mouth) / 2), (0.06, y1 - y0 - 0.4, mouth - top))
    for a, b, inner in ((y0, y0 + 0.24, 1), (y1 - 0.24, y1, -1)):
        stone_block(model, x0 + 0.1, 0.3, a, b, top, mouth, rng)
        model.box("soot", (-0.2, (b if inner > 0 else a) + inner * 0.06, (top + mouth) / 2),
                  (0.96, 0.05, mouth - top))

    # The fire: charcoal heaped to the back, live coals across it, and a flame or two.
    for _ in range(26):
        at = (rng.uniform(-0.3, 0.45), cy + rng.uniform(-0.5, 0.5), top + rng.uniform(0.09, 0.15))
        model.blob("coal", at, rng.uniform(0.07, 0.11), rough=0.3, subdivisions=1, smooth=False)
    if p.get("fire", 1):
        model.blob("fire", (0.08, cy, top + 0.12), 0.32, scale=(1.0, 1.25, 0.5), rough=0.4, subdivisions=2,
                   smooth=False)
        for dy, h in ((-0.2, 0.28), (0.02, 0.42), (0.2, 0.24)):
            model.segment("fire", (0.02, cy + dy, top + 0.15), (-0.06, cy + dy * 0.7, top + 0.15 + h), 0.11, 0.01,
                          sides=6, smooth=False)
        # A bar heating in it, its cold end out over the kerb.
        model.segment("metal", (0.15, cy + 0.2, top + 0.2), (0.95, cy + 0.36, top + 0.22), 0.028, 0.028, sides=6)
    else:
        for x, dy, size in ((0.12, -0.14, 0.13), (0.2, 0.14, 0.11), (0.0, 0.04, 0.12), (0.3, -0.02, 0.08)):
            model.blob("ember", (x, cy + dy, top + 0.14), size, scale=(1.0, 1.2, 0.6), rough=0.4,
                       subdivisions=1, smooth=False)

    # The hood: courses stepping in from the mouth to the stack, on an iron bar.
    stack = (x0 + 0.02, x0 + 0.72, cy - 0.36, cy + 0.36)
    courses = 4
    for k in range(courses):
        f = k / courses
        a, b, c, d = (lo + (hi - lo) * f for lo, hi in zip((x0, 0.5, y0, y1), stack))
        z = mouth + (shoulder - mouth) * f
        stone_block(model, a, b, c, d, z, z + (shoulder - mouth) / courses, rng)
    model.box("metal", (0.5, cy, mouth + 0.01), (0.1, y1 - y0 + 0.06, 0.09))

    # The stack, its cap and flue.
    a, b, c, d = stack
    h = p["height"]
    stone_block(model, a, b, c, d, shoulder, h, rng)
    sx, sy = (a + b) / 2, (c + d) / 2
    model.box("trim", (sx, sy, h + 0.06), (b - a + 0.16, d - c + 0.16, 0.13))
    model.box("cave", (sx, sy, h + 0.11), (b - a - 0.25, d - c - 0.25, 0.06))
    model.meta.setdefault("chimneys", []).append((sx, sy, h + 0.14))

    bellows(model, (-0.05, 0.62, 0.68))


@generator("anvil")
def anvil(model, p):
    """Parameters: stump (its height)."""
    s = p["stump"]
    model.segment("wood", (0, 0, 0), (0, 0, s), 0.33, 0.29, sides=11, smooth=False)
    model.segment("metal", (0, 0, s - 0.14), (0, 0, s - 0.07), 0.315, 0.31, sides=11, smooth=False)
    # Foot, waist and body, then the bright face, the heel behind and the horn before.
    model.box("metal", (0, 0, s + 0.04), (0.46, 0.34, 0.08))
    model.box("metal", (0, 0, s + 0.13), (0.27, 0.2, 0.12))
    model.box("metal", (-0.04, 0, s + 0.25), (0.56, 0.24, 0.14))
    model.box("face", (-0.08, 0, s + 0.335), (0.66, 0.25, 0.04))
    model.segment("metal", (0.22, 0, s + 0.26), (0.6, 0, s + 0.31), 0.105, 0.018, sides=8, smooth=False)
    # The hammer, laid across the face.
    z = s + 0.355
    model.segment("handle", (-0.2, -0.2, z + 0.06), (-0.12, 0.26, z + 0.05), 0.02, 0.022, sides=6)
    model.box("metal", (-0.195, -0.17, z + 0.06), (0.22, 0.1, 0.1), ux=(0.985, -0.17, 0), uy=(0.17, 0.985, 0))
    # Tongs, leaning on the stump.
    for dx in (-0.05, 0.05):
        model.segment("metal", (dx - 0.1, 0.52, 0.0), (-dx * 0.6 - 0.1, 0.31, s + 0.1), 0.018, 0.018, sides=5)
