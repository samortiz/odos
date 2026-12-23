"""Biped gear: pouch, backpack, quiver, pauldron, bracer, shield, belly, rune, moss, an
off-hand knife, and a rock to throw."""
import random
import math

from kit import part
from kit.biped.body import sides
from kit.shapes import cone, torus


@part("pouch", materials=['tie'])
def part_pouch(kit, spec):
    b, m = kit.b, kit.body
    side = sides(spec)[0]
    width = m["torso_half_width"]
    b.ball(kit.joints["hips"], (side * width * 1.08, -0.035, -0.035), (0.042, 0.066, 0.07),
           spec.get("material", "leather"))
    b.ball(kit.joints["hips"], (side * width * 1.09, -0.035, 0.022), (0.03, 0.04, 0.016),
           spec.get("tie", "bone"))



@part("backpack", materials=['strap', 'roll'])
def part_backpack(kit, spec):
    """Satchel on the back with a rolled blanket on top and two shoulder straps."""
    b, m = kit.b, kit.body
    chest = kit.joints["chest"]
    width, depth, top = m["torso_half_width"], m["torso_half_depth"], m["shoulder_up"]
    size = spec.get("size", 1.0)
    material, strap = spec.get("material", "leather"), spec.get("strap", "leather")
    b.box(chest, (0, depth * 1.05 + 0.06 * size, top * 0.45), (width * 1.1 * size, 0.13 * size, top * 0.95 * size),
          material)
    b.box(chest, (0, depth * 1.05 + 0.13 * size, top * 0.5), (width * 0.62 * size, 0.04, top * 0.5 * size), strap)
    if spec.get("roll"):
        b.cyl(chest, (0, depth * 1.05 + 0.07 * size, top * 0.95 + 0.05), (0.06, 0.06, width * 1.45 * size),
              spec["roll"], (0, math.pi / 2, 0))
    for side in (-1, 1):
        b.box(chest, (side * width * 0.55, -depth * 0.98, top * 0.55), (0.04, 0.02, top * 1.0), strap,
              (math.radians(-6), 0, 0))
        b.box(chest, (side * width * 0.55, 0, top * 1.03), (0.04, depth * 2.0, 0.02), strap)



@part("quiver", materials=["strap", "fletch"])
def part_quiver(kit, spec):
    """A leather quiver slung across the back, mouth over the weapon shoulder, with the
    fletched ends of a sheaf of arrows standing out of it, and a strap across the chest."""
    b, m = kit.b, kit.body
    chest = kit.joints["chest"]
    width, depth, top = m["torso_half_width"], m["torso_half_depth"], m["shoulder_up"]
    size = spec.get("size", 1.0)
    length, radius = top * 2.4 * size, width * 0.32 * size
    tilt = (0, math.radians(-28), 0)  # mouth up over the right (weapon) shoulder
    centre = (-width * 0.15, depth + radius * 0.9, top * 0.55)
    b.cyl(chest, centre, (radius, radius, length), spec.get("material", "leather"), tilt)
    lean = math.sin(math.radians(28))
    mouth = (centre[0] - lean * length * 0.5, centre[1], centre[2] + math.cos(math.radians(28)) * length * 0.5)
    torus(b, chest, mouth, radius * 1.02, radius * 0.18, spec.get("strap", "leather"), tilt)
    fletch = spec.get("fletch", "bone")
    for k, (dx, dy) in enumerate(((0.0, 0.0), (radius * 0.45, radius * 0.3), (-radius * 0.4, -radius * 0.35))):
        rise = radius * (1.6 + 0.35 * k)
        x = mouth[0] - lean * rise + dx
        z = mouth[2] + math.cos(math.radians(28)) * rise
        b.box(chest, (x, mouth[1] + dy, z), (radius * 0.22, radius * 0.6, rise * 0.9), fletch, tilt)
    b.box(chest, (0, -depth * 0.98, top * 0.4), (0.035, 0.02, top * 1.5), spec.get("strap", "leather"),
          (0, math.radians(40), 0))



@part("pauldron", materials=['trim', 'rivet'])
def part_pauldron(kit, spec):
    b, r = kit.b, kit.body["arm_radius"]
    for side in sides(spec):
        key = "l" if side < 0 else "r"
        shoulder = kit.joints[f"shoulder_{key}"]
        b.ball(shoulder, (side * r * 0.25, 0, r * 0.45), (r * 1.95, r * 1.85, r * 1.45),
               spec.get("material", "iron"))
        torus(b, shoulder, (side * r * 0.25, 0, r * 0.02), r * 1.78, r * 0.2, spec.get("trim", "leather"),
              (0, side * math.radians(10), 0))
        for angle in (40, 140, 220, 320):
            x = side * r * 0.25 + r * 1.5 * math.cos(math.radians(angle))
            b.ball(shoulder, (x, r * 1.5 * math.sin(math.radians(angle)), r * 0.62),
                   (r * 0.2, r * 0.2, r * 0.2), spec.get("rivet", "brass"))



@part("bracer", materials=['strap'])
def part_bracer(kit, spec):
    b, m = kit.b, kit.body
    for side in sides(spec):
        key = "l" if side < 0 else "r"
        elbow, r = kit.joints[f"elbow_{key}"], m["arm_radius"]
        b.cyl(elbow, (0, 0, -m["forearm"] * 0.55), (r * 1.08, r * 1.08, m["forearm"] * 0.52),
              spec.get("material", "leather"))
        for z in (-0.34, -0.74):
            b.cyl(elbow, (0, 0, m["forearm"] * z), (r * 1.14, r * 1.14, 0.016), spec.get("strap", "bone"))



@part("shield", materials=['rim', 'boss'])
def part_shield(kit, spec):
    """Round shield strapped to the outside of the off-hand forearm."""
    b, m = kit.b, kit.body
    side = 1 if spec.get("side", "left") == "left" else -1
    key = "l" if side < 0 else "r"
    elbow, r = kit.joints[f"elbow_{key}"], m["arm_radius"]
    radius = spec.get("radius", 0.26)
    # oval = 1.5 makes a tall shield half again as high as it is wide.
    tall = spec.get("oval", 1.0)
    centre = (side * r * 1.55, 0, -m["forearm"] * 0.55)
    face = (0, side * math.pi / 2, 0)
    b.cyl(elbow, centre, (radius * tall, radius, 0.03), spec.get("material", "wood"), face)
    torus(b, elbow, centre, radius, 0.022, spec.get("rim", "iron"), face, (tall, 1, 1))
    b.ball(elbow, (side * (r * 1.55 + 0.022), 0, centre[2]), (0.03, radius * 0.24, radius * 0.24),
           spec.get("boss", "iron"))


@part("back_frame", materials=["sack", "roll", "roll_core", "cord"])
def part_back_frame(kit, spec):
    """A pedlar's wooden back-frame with a tied sack and a rolled blanket, on shoulder straps.
    It hangs from the sway joint, so it swings a little as they move."""
    b, m = kit.b, kit.body
    chest, s = kit.joints["chest"], spec.get("size", 1.0) * m["torso_half_width"] / 0.22
    wood, sack = spec.get("material", "wood"), spec.get("sack", "sack")
    roll, cord = spec.get("roll", "cloth"), spec.get("cord", "leather")
    top = (0, 0.17 * s, 0.32 * s)  # the frame's hanging point on the chest
    sway = kit.joints["sway"].location
    frame = b.pivot("back_frame", kit.joints["sway"],
                    (top[0] - sway.x, top[1] - sway.y, top[2] - sway.z))

    def at(x, y, z):  # the hand-built model's coordinates, relative to the hanging point
        return (x * s, (y - 0.17) * s, (z - 0.5) * s)

    for side in (-1, 1):
        b.cyl(frame, at(side * 0.19, 0.2, 0.34), (0.021 * s, 0.021 * s, 0.78 * s), wood)
    for z in (0.03, 0.34, 0.62):
        b.cyl(frame, at(0, 0.2, z), (0.018 * s, 0.018 * s, 0.42 * s), wood, (0, math.pi / 2, 0))
    b.ball(frame, at(0, 0.335, 0.23), (0.19 * s, 0.145 * s, 0.235 * s), sack)
    b.ball(frame, at(0.055, 0.405, 0.13), (0.105 * s, 0.075 * s, 0.095 * s), sack)
    cone(b, frame, at(0, 0.335, 0.475), 0.105 * s, 0.05 * s, 0.1 * s, sack)
    torus(b, frame, at(0, 0.335, 0.455), 0.085 * s, 0.014 * s, cord)
    b.ball(frame, at(0, 0.335, 0.54), (0.075 * s, 0.06 * s, 0.04 * s), sack)
    b.cyl(frame, at(0, 0.25, 0.665), (0.075 * s, 0.075 * s, 0.42 * s), roll, (0, math.pi / 2, 0))
    if spec.get("roll_core"):
        b.cyl(frame, at(0, 0.25, 0.665), (0.036 * s, 0.036 * s, 0.43 * s), spec["roll_core"],
              (0, math.pi / 2, 0))
    for side in (-1, 1):
        torus(b, frame, at(side * 0.13, 0.25, 0.665), 0.078 * s, 0.012 * s, cord, (0, math.pi / 2, 0))
        b.box(chest, (side * 0.125 * s, -0.137 * s, 0.02 * s), (0.04 * s, 0.022 * s, 0.3 * s), cord)
        b.box(chest, (side * 0.125 * s, 0.14 * s, 0.08 * s), (0.04 * s, 0.03 * s, 0.34 * s), cord)



@part("belly")
def part_belly(kit, spec):
    """A big round belly hanging forward over the belt."""
    b, m = kit.b, kit.body
    size = spec.get("size", 1.0)
    width, depth = m["torso_half_width"], m["torso_half_depth"]
    b.ball(kit.joints["waist"], (0, -depth * 0.35, m["chest_up"] * 0.1),
           (width * 0.95 * size, depth * 1.05 * size, m["chest_up"] * 1.45 * size), spec.get("material", "skin"))


@part("rune")
def part_rune(kit, spec):
    """A glowing rune carved in the chest: a ring with a bar through it and two cross-strokes."""
    b, m = kit.b, kit.body
    chest, material = kit.joints["chest"], spec.get("material", "rune")
    width, depth, top = m["torso_half_width"], m["torso_half_depth"], m["shoulder_up"]
    z, y = top * 0.45, -depth * 1.02
    size = width * spec.get("size", 0.38)
    face = (math.pi / 2, 0, 0)
    torus(b, chest, (0, y, z), size, size * 0.16, material, face)
    b.box(chest, (0, y, z), (size * 0.24, 0.02, size * 2.4), material)
    for dz in (-0.45, 0.45):
        b.box(chest, (0, y, z + dz * size), (size * 1.3, 0.02, size * 0.2), material)


@part("moss")
def part_moss(kit, spec):
    """Clumps of moss on the shoulders and back, as on old stone left out in the rain."""
    b, m = kit.b, kit.body
    rng = random.Random(spec.get("seed", 3))
    chest, material = kit.joints["chest"], spec.get("material", "moss")
    width, depth, top = m["torso_half_width"], m["torso_half_depth"], m["shoulder_up"]
    for _ in range(spec.get("count", 9)):
        x = rng.uniform(-1, 1) * width * 0.9
        y = rng.uniform(-0.2, 1) * depth * 0.9
        b.ball(chest, (x, y, top * rng.uniform(0.8, 1.05)),
               (width * rng.uniform(0.14, 0.24), depth * rng.uniform(0.2, 0.32), width * 0.1), material)


@part("off_dagger", materials=["guard", "wrap"])
def part_off_dagger(kit, spec):
    """A long knife held point-down in the off hand (not a held weapon: it moves with the
    hand), for a fighter with a blade in each."""
    b, m = kit.b, kit.body
    elbow = kit.joints["elbow_r"]
    hand = -m["forearm"]
    length, steel = spec.get("length", 0.26), spec.get("material", "iron")
    b.cyl(elbow, (0, -0.01, hand), (0.018, 0.018, 0.1), spec.get("wrap", "leather"))
    b.box(elbow, (0, -0.01, hand - 0.055), (0.025, 0.1, 0.02), spec.get("guard", steel))
    b.box(elbow, (0, -0.01, hand - 0.06 - length / 2), (0.012, 0.04, length), steel)


@part("necklace", materials=["cord"])
def part_necklace(kit, spec):
    """A string of teeth (or beads) hanging round the neck onto the chest: a cord around the
    base of the neck and a row of small pointed teeth along its front."""
    b, m = kit.b, kit.body
    chest, material = kit.joints["chest"], spec.get("material", "bone")
    width, depth, top = m["torso_half_width"], m["torso_half_depth"], m["shoulder_up"]
    count, size = spec.get("count", 9), spec.get("size", 1.0)
    cord = spec.get("cord", "leather")
    rx, ry = width * 0.62, depth * 1.08
    for i in range(count):
        # From one side of the neck, down across the chest, to the other.
        a = math.pi * (0.15 + 0.7 * i / max(1, count - 1))
        x, y = -math.cos(a) * rx, -math.sin(a) * ry
        z = top * (0.92 - 0.28 * math.sin(a))
        b.ball(chest, (x, y, z), (0.012, 0.012, 0.012), cord)
        if 0 < i < count - 1:
            cone(b, chest, (x, y - 0.006, z - 0.02 * size), 0.014 * size, 0.002, 0.04 * size, material, (math.pi, 0, 0))


@part("rock")
def part_rock(kit, spec):
    """A rough rock held up between both hands, for a throw: drawn only in the share of a clip
    given by its `holds` (render_rigged.py), which also keeps it midway between the hands."""
    b, r = kit.b, spec.get("size", 0.24)
    rock, material = b.pivot("rock", kit.joints["root"], (0, 0, 0)), spec.get("material", "stone")
    start = len(b.meshes)
    b.box(rock, (0, 0, 0), (r * 1.7, r * 1.5, r * 1.45), material, (0.3, 0.2, 0.4))
    b.box(rock, (r * 0.2, -r * 0.1, r * 0.25), (r * 1.25, r * 1.45, r * 1.2), material, (-0.4, 0.5, -0.3))
    b.box(rock, (-r * 0.3, r * 0.1, -r * 0.2), (r * 1.2, r * 1.2, r * 1.3), material, (0.6, -0.4, 0.2))
    kit.thrown += [obj for obj, _ in b.meshes[start:]]
    kit.joints["rock"] = rock
