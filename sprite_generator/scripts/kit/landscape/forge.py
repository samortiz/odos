"""The forge kit: what stands in a smith's yard.

  furnace   a smith's furnace: a waist-high stone hearth of live coals under a hood and
            chimney, open to +x, with a leather bellows on a timber stand at its +y side
            blowing into it. Roles: stone, mortar, trim, cave, coal, fire, ember, soot,
            metal, wood, leather (optional stone_alt). It records its flue in model.meta["chimneys"],
            so the game draws its smoke.
  house_furnace  a smelter's shaft furnace small enough for a room: a round, iron-bound brick shaft
            narrowing upward, open at the top, its mouth and casting tray toward +x, a hand bellows at
            its +y side. Roles: stone, trim, cave, coal, fire, ember, metal, wood, leather.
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


@generator("house_furnace")
def house_furnace(model, p):
    """Parameters: height (of the shaft), fire (1 burning; 0 out: a few dull embers)."""
    rng = model.rng
    h, low, high = p["height"], 0.5, 0.34
    lit = p.get("fire", 1)

    def radius(z):
        return low + (high - low) * z / h

    # A plinth of dressed stone, then courses of brick, each a hair in or out of true.
    model.segment("trim", (0, 0, 0), (0, 0, 0.12), 0.57, 0.55, sides=12, smooth=False)
    courses = 11
    step = (h - 0.12) / courses
    for k in range(courses):
        z = 0.12 + k * step
        r = radius(z) + rng.uniform(-0.012, 0.012)
        model.segment("stone", (0, 0, z), (0, 0, z + step * 0.93), r, r - 0.012, sides=12, smooth=False)
        model.segment("trim", (0, 0, z + step * 0.9), (0, 0, z + step), r - 0.03, r - 0.03, sides=12, smooth=False)
    for z in (0.62, h - 0.2):
        r = radius(z) + 0.02
        model.segment("metal", (0, 0, z), (0, 0, z + 0.07), r, r, sides=12, smooth=False)
    # The open top: a rim, and what burns below it.
    model.segment("trim", (0, 0, h), (0, 0, h + 0.07), high + 0.05, high + 0.03, sides=12, smooth=False)
    model.segment("cave", (0, 0, h + 0.05), (0, 0, h + 0.085), high - 0.06, high - 0.06, sides=12, smooth=False)
    for _ in range(9):
        a, d = rng.uniform(0, math.tau), rng.uniform(0, 0.2)
        model.blob("coal", (d * math.cos(a), d * math.sin(a), h + 0.09), rng.uniform(0.05, 0.08), rough=0.3,
                   subdivisions=1, smooth=False)
    if lit:
        for dx, dy, tall in ((0.05, -0.1, 0.24), (-0.05, 0.03, 0.36), (0.08, 0.11, 0.2)):
            model.segment("fire", (dx, dy, h + 0.08), (dx * 0.4, dy * 0.6, h + 0.1 + tall), 0.1, 0.01, sides=6, smooth=False)
    # The mouth low in the front, arched in stone, with the fire behind it.
    front = radius(0.3)
    model.box("trim", (front - 0.02, 0, 0.34), (0.16, 0.5, 0.46))
    model.box("cave", (front + 0.055, 0, 0.32), (0.03, 0.32, 0.34))
    for k in range(5):
        y = -0.12 + k * 0.06
        model.blob("coal", (front + 0.07, y, 0.19), 0.045, rough=0.3, subdivisions=1, smooth=False)
    if lit:
        for y, tall in ((-0.08, 0.16), (0.01, 0.25), (0.09, 0.14)):
            model.segment("fire", (front + 0.075, y, 0.18), (front + 0.07, y * 0.6, 0.2 + tall), 0.05, 0.008, sides=5, smooth=False)
    for y in ((-0.06, 0.05) if not lit else ()):
        model.blob("ember", (front + 0.08, y, 0.215), 0.04, rough=0.3, subdivisions=1, smooth=False)
    # The casting tray at its foot, with two moulds.
    model.box("metal", (front + 0.24, 0, 0.07), (0.3, 0.5, 0.07))
    for y in (-0.12, 0.12):
        model.box("fire" if lit else "cave", (front + 0.24, y, 0.11), (0.2, 0.1, 0.015))
    # A hand bellows on a block, blowing in at the side.
    model.box("wood", (0.0, 0.66, 0.16), (0.3, 0.3, 0.32))
    for role, r, z, t in (("wood", 0.2, 0.32, 0.035), ("leather", 0.18, 0.355, 0.07), ("leather", 0.15, 0.425, 0.03),
                          ("leather", 0.18, 0.455, 0.05), ("wood", 0.2, 0.505, 0.035)):
        model.segment(role, (0, 0.72, z), (0, 0.72, z + t), r, r, sides=10, smooth=False)
    model.segment("metal", (0, 0.6, 0.4), (0, radius(0.4) - 0.02, 0.36), 0.05, 0.03, sides=7)
    model.box("wood", (0, 0.95, 0.525), (0.05, 0.16, 0.03))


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
