"""Biped head parts: face, ears, hair, beard, hood, helmet, hat, and braid."""
import math

from kit import part
from kit.shapes import cone, torus


@part("face", materials=['eye', 'brow', 'fang'])
def part_face(kit, spec):
    b, m = kit.b, kit.body
    head, r = kit.joints["head"], m["head_radius"]
    eye_x, eye_z = r * 0.42, r * 0.98
    for side in (-1, 1):
        b.ball(head, (side * eye_x, -r * 0.84, eye_z), (r * 0.2, r * 0.1, r * 0.17), spec.get("eye", "eye"))
        b.ball(head, (side * eye_x, -r * 0.93, eye_z), (r * 0.09, r * 0.05, r * 0.11), "ink")
        b.box(head, (side * eye_x * 0.95, -r * 0.92, eye_z + r * 0.22), (r * 0.48, r * 0.09, r * 0.1),
              spec.get("brow", "skin"), (0, side * math.radians(-18), 0))
        if spec.get("fangs", True):
            cone(b, head, (side * r * 0.24, -r * 0.92, r * 0.08), r * 0.06, 0.002, r * 0.17,
                 spec.get("fang", "bone"), (math.pi, 0, 0))
    # nose: its length as a share of the usual (a troll's long drooping nose is about 2.2),
    # drooping further the longer it is.
    nose = spec.get("nose", 1.0)
    cone(b, head, (0, -r * 1.02, r * 0.66), r * 0.15 * min(1.4, nose ** 0.5), r * 0.035 * nose, r * 0.42 * nose, "skin",
         (math.radians(102 + 14 * max(0.0, nose - 1)), 0, 0))
    b.box(head, (0, -r * 0.9, r * 0.2), (r * 0.72, r * 0.08, r * 0.07), "ink")



@part("ears", materials=['inner'])
def part_ears(kit, spec):
    b, m = kit.b, kit.body
    head, radius = kit.joints["head"], m["head_radius"]
    length, height = spec.get("length", 0.3), spec.get("height", 0.13)
    tilt = math.radians(spec.get("lift_deg", 18))
    material, inner = spec.get("material", "skin"), spec.get("inner", "skin")
    for side in (-1, 1):
        rotation = (0, side * (math.pi / 2 - tilt), 0)
        centre = (side * (radius * 0.82 + length * 0.42), 0.015, radius * 0.92 + length * 0.42 * math.sin(tilt))
        cone(b, head, centre, height, 0.004, length, material, rotation, (1, 0.3, 1))
        inside = (centre[0] - side * 0.012, centre[1] - height * 0.25, centre[2] - 0.006)
        cone(b, head, inside, height * 0.62, 0.003, length * 0.72, inner, rotation, (1, 0.14, 1))



@part("hair")
def part_hair(kit, spec):
    b, r = kit.b, kit.body["head_radius"]
    head = kit.joints["head"]
    for x, y, tilt in ((-0.28, 0.1, -20), (0.0, 0.0, 0), (0.28, 0.1, 20)):
        cone(b, head, (x * r, y * r, r * 1.84), r * 0.13, 0.004, r * 0.4, spec.get("material", "hair"),
             (0, math.radians(tilt), 0))



@part("beard")
def part_beard(kit, spec):
    b, r = kit.b, kit.body["head_radius"]
    head, material, length = kit.joints["head"], spec.get("material", "hair"), spec.get("length", 1.0)
    b.ball(head, (0, -r * 0.62, r * 0.32), (r * 0.62, r * 0.4, r * 0.42), material)
    if length > 0.6:
        cone(b, head, (0, -r * 0.7, r * (0.1 - 0.3 * length)), r * 0.36, r * 0.05, r * 0.7 * length,
             material, (math.radians(188), 0, 0), (1, 0.7, 1))



@part("hood", materials=['lining'])
def part_hood(kit, spec):
    """Cloth hood that leaves the face open, with a cowl and an optional hanging point.
    crown = true adds a close cap over the crown and forehead down to the brows, tilted so
    it comes lower at the sides and back, as a mail coif fits: only the face shows."""
    b, m = kit.b, kit.body
    head, chest, r = kit.joints["head"], kit.joints["chest"], m["head_radius"]
    material = spec.get("material", "cloth")
    b.ball(head, (0, r * 0.38, r * 0.95), (r * 1.15, r * 1.0, r * 1.1), material)
    if spec.get("crown"):
        b.ball(head, (0, r * 0.12, r * 1.16), (r * 1.2, r * 1.18, r * 0.95), material,
               (math.radians(-22), 0, 0))
    if spec.get("lining"):
        torus(b, head, (0, -r * 0.5, r * 0.98), r * 0.62, r * 0.09, spec["lining"],
              (math.radians(90), 0, 0), (1, 1.25, 1))
    width, depth = m["torso_half_width"], m["torso_half_depth"]
    b.ball(chest, (0, 0, m["neck_up"] * 0.82), (width * 0.92, depth * 1.12, r * 0.42), material)
    point = spec.get("point", 1.0)
    if point:
        # The point hangs from the follow joint behind the head, so it swings as they move.
        length, angle = r * point * 1.3, math.radians(-150)
        axis = (0, -math.sin(angle), math.cos(angle))
        base = (0, r * 0.72, -r * 0.4)
        centre = tuple(b_ + a * length / 2 for b_, a in zip(base, axis))
        cone(b, kit.joints["tail"], centre, r * 0.34, 0.01, length, material, (angle, 0, 0))



@part("helmet", materials=['rim', 'crest'])
def part_helmet(kit, spec):
    """Rounded iron cap with a rim, an optional nose guard, an optional crest spike, and an
    optional wide brim (brim = 1.7 makes a kettle hat). `lift` (head radii, 0) sets it higher
    on the head, clear of the eyes, and `size` (1.0) scales it across, for big-headed goblins."""
    b, r = kit.b, kit.body["head_radius"]
    head, material = kit.joints["head"], spec.get("material", "iron")
    up, k = r * spec.get("lift", 0.0), spec.get("size", 1.0)
    b.ball(head, (0, r * 0.08, r * 1.3 + up), (r * 1.08 * k, r * 1.06 * k, r * 0.72), material)
    torus(b, head, (0, r * 0.08, r * 1.12 + up), r * 1.0 * k, r * 0.08, spec.get("rim", material),
          scale=(1.06, 1.02, 1))
    brim = spec.get("brim", 0)
    if brim:  # a broad, slightly drooping brim, as on a kettle hat
        b.cyl(head, (0, r * 0.08, r * 1.08 + up), (r * brim, r * brim * 0.98, 0.012), spec.get("rim", material))
        torus(b, head, (0, r * 0.08, r * 1.06 + up), r * brim, 0.014, spec.get("rim", material))
    if spec.get("nasal", True):
        b.box(head, (0, -r * 0.98 * k, r * 0.9 + up), (r * 0.14, r * 0.07, r * 0.45), material)
    if spec.get("crest"):
        cone(b, head, (0, r * 0.08, r * 2.12 + up), r * 0.16, 0.004, r * 0.42, spec["crest"])



@part("crown", materials=['gem'])
def part_crown(kit, spec):
    """A crown: a band round the brow with seven points, and a gem at the front if `gem` names one."""
    b, r = kit.b, kit.body["head_radius"]
    head, material = kit.joints["head"], spec.get("material", "gold")
    up = r * (1.25 + spec.get("lift", 0.1))
    crown = b.pivot("crown", head, (0, r * 0.06, up))
    torus(b, crown, (0, 0, 0), r * 0.86, r * 0.1, material, scale=(1.04, 1.0, 1.7))
    for i in range(7):
        a = 2 * math.pi * i / 7 - math.pi / 2
        x, y = r * 0.88 * math.cos(a), r * 0.86 * math.sin(a)
        cone(b, crown, (x, y, r * 0.36), r * 0.16, r * 0.02, r * 0.6, material)
    if spec.get("gem"):
        b.ball(crown, (0, -r * 0.98, r * 0.04), (r * 0.13, r * 0.08, r * 0.15), spec["gem"])


@part("hat", materials=['band'])
def part_hat(kit, spec):
    """Wide-brimmed hat with a tall pointed crown, the kind wizards and pilgrims wear."""
    b, r = kit.b, kit.body["head_radius"]
    head, material = kit.joints["head"], spec.get("material", "cloth")
    brim = spec.get("brim", 1.7)
    b.cyl(head, (0, r * 0.05, r * 1.55), (r * brim, r * brim, 0.022), material)
    height = r * spec.get("height", 2.0)
    crown = b.pivot("hat_crown", head, (0, r * 0.05, r * 1.55))
    crown.rotation_euler.x = math.radians(spec.get("tilt_deg", 12))
    cone(b, crown, (0, 0, height / 2), r * 0.9, r * 0.04, height, material)
    if spec.get("band"):
        cone(b, crown, (0, 0, r * 0.14), r * 0.91, r * 0.84, r * 0.2, spec["band"])


@part("short_hair")
def part_short_hair(kit, spec):
    """Short hair with a plain hairline, side locks, and loose locks at the crown and nape
    that break up the outline so it reads as hair, not a cap."""
    b, r = kit.b, kit.body["head_radius"]
    head, hair = kit.joints["head"], spec.get("material", "hair")
    k, centre = r / 0.178, r * 0.86  # scale the hand-built model's head to this one

    def at(x, y, z):
        return (x * k, y * k, (z - 0.1) * k + centre)

    def size(*v):
        return tuple(c * k for c in v)

    b.ball(head, at(0, 0.035, 0.135), size(0.186, 0.178, 0.184), hair)
    b.ball(head, at(0, 0.11, 0.05), size(0.13, 0.08, 0.1), hair)
    b.ball(head, at(0, -0.085, 0.252), size(0.152, 0.08, 0.042), hair)
    for side in (-1, 1):
        b.ball(head, at(side * 0.15, -0.085, 0.115), size(0.04, 0.062, 0.095), hair)
    for x, length in ((-0.11, 0.1), (-0.04, 0.12), (0.035, 0.11), (0.105, 0.095)):  # nape
        cone(b, head, at(x, 0.155, 0.035), 0.042 * k, 0.004, length * k, hair,
             (math.radians(-162), 0, 0))
    for x, y, tilt in ((-0.06, 0.07, -14), (0.03, 0.1, 6), (0.09, 0.05, 18)):  # crown
        cone(b, head, at(x, y, 0.292), 0.036 * k, 0.004, 0.06 * k, hair,
             (math.radians(-68), math.radians(tilt), 0))



@part("braid", materials=["tie"])
def part_braid(kit, spec):
    """A single plait hanging from the back of the head down between the shoulders. It hangs
    from the follow joint, as a hood's point does, so it swings as they move. length is in
    head radii."""
    b, r = kit.b, kit.body["head_radius"]
    material, length = spec.get("material", "hair"), r * spec.get("length", 2.4)
    angle = math.radians(-168)
    axis = (0, -math.sin(angle), math.cos(angle))
    base = (0, r * 0.3, -r * 0.85)   # the nape, in the follow joint's space
    count = max(4, int(length / (r * 0.3)))
    for i in range(count):
        t = (i + 0.5) / count
        centre = tuple(b_ + a * length * t for b_, a in zip(base, axis))
        size = r * (0.2 - 0.07 * t)
        b.ball(kit.joints["tail"], centre, (size, size * 0.85, r * 0.2), material, (angle, 0, 0))
    if spec.get("tie"):
        end = tuple(b_ + a * length for b_, a in zip(base, axis))
        b.ball(kit.joints["tail"], end, (r * 0.13, r * 0.13, r * 0.08), spec["tie"], (angle, 0, 0))



@part("topknot", materials=["tie"])
def part_topknot(kit, spec):
    """Hair drawn up into a knot on the crown, bound with a tie."""
    b, r = kit.b, kit.body["head_radius"]
    head, material = kit.joints["head"], spec.get("material", "hair")
    b.ball(head, (0, r * 0.1, r * 1.55), (r * 0.62, r * 0.7, r * 0.3), material)  # drawn-back hair
    b.cyl(head, (0, r * 0.22, r * 1.86), (r * 0.16, r * 0.16, r * 0.14), spec.get("tie", material))
    b.ball(head, (0, r * 0.26, r * 2.06), (r * 0.26, r * 0.26, r * 0.3), material)


@part("face_scarf")
def part_face_scarf(kit, spec):
    """A cloth scarf over the nose and mouth, its tail hanging at the chin."""
    b, r = kit.b, kit.body["head_radius"]
    head, material = kit.joints["head"], spec.get("material", "cloth")
    b.ball(head, (0, -r * 0.44, r * 0.4), (r * 0.76, r * 0.7, r * 0.56), material)
    b.cyl(head, (0, -r * 0.05, r * 0.62), (r * 0.98, r * 0.92, r * 0.16), material)
    cone(b, head, (0, -r * 0.78, r * 0.02), r * 0.22, 0.002, r * 0.5, material, (math.radians(180), 0, 0))
