"""Held biped weapons: club, staff, spear, sword, axe, bow, and crossbow. A design holds at
most one.

Each starts from the grip in the weapon hand and records its meshes and tip, so the render
can hide it and keep the tip inside the frame.
"""
import math

from mathutils import Vector

from kit import part
from kit.shapes import cone, torus


def held_weapon(kit):
    """Start a weapon in the grip. Returns the pivot and the index of its first mesh.

    Weapons stand upright in "armed" animation poses, like the goblin's club.
    """
    if kit.held:
        raise SystemExit("a design can hold only one weapon")
    return kit.add_grip(), len(kit.b.meshes)


def finish_weapon(kit, first, tip):
    kit.held = [obj for obj, _ in kit.b.meshes[first:]]
    kit.tip = Vector((0, 0, tip))


@part("club", materials=['wrap', 'knob'], held=True)
def part_club(kit, spec):
    b = kit.b
    weapon, first = held_weapon(kit)
    length = spec.get("length", 0.62)
    radius = spec.get("radius", 0.05)
    wood, wrap = spec.get("material", "wood"), spec.get("wrap", "leather")
    b.ball(weapon, (0, 0, -0.085), (0.03, 0.03, 0.026), wood)
    cone(b, weapon, (0, 0, length * 0.32 - 0.04), radius * 0.62, radius * 1.05, length * 0.72 + 0.08, wood)
    b.cyl(weapon, (0, 0, -0.012), (radius * 0.72, radius * 0.72, 0.13), wrap)
    head_z = length * 0.74
    b.ball(weapon, (0, 0, head_z), (radius * 1.9, radius * 1.9, length * 0.29), wood)
    for level, count, spread in ((-0.62, 5, 0.86), (-0.1, 6, 1.0), (0.46, 5, 0.86), (0.86, 3, 0.48)):
        for index in range(count):
            angle = 2 * math.pi * (index + level) / count
            x, y = radius * 1.9 * spread * math.cos(angle), radius * 1.9 * spread * math.sin(angle)
            b.ball(weapon, (x, y, head_z + level * length * 0.27), (radius * 0.48,) * 3, spec.get("knob", "knot"))
    kit.held = [obj for obj, _ in b.meshes[first:]]
    kit.tip = Vector((0, 0, length * 1.04))



@part("staff", materials=['wrap', 'orb'], held=True)
def part_staff(kit, spec):
    """A walking staff held at the middle, with an optional glowing orb or a crook."""
    b = kit.b
    weapon, first = held_weapon(kit)
    length, below = spec.get("length", 1.15), spec.get("below", 0.32)
    radius, material = spec.get("radius", 0.022), spec.get("material", "wood")
    cone(b, weapon, (0, 0, length / 2 - below), radius, radius * 0.85, length, material)
    if spec.get("wrap"):
        b.cyl(weapon, (0, 0, 0.0), (radius * 1.25, radius * 1.25, 0.12), spec["wrap"])
    top = length - below
    if spec.get("orb"):
        for angle in (0, 120, 240):  # prongs that cradle the orb
            x, y = math.cos(math.radians(angle)) * radius * 2, math.sin(math.radians(angle)) * radius * 2
            cone(b, weapon, (x, y, top + 0.04), radius * 0.6, radius * 0.3, 0.1, material)
        b.ball(weapon, (0, 0, top + 0.08), (0.05, 0.05, 0.05), spec["orb"])
        top += 0.13
    finish_weapon(kit, first, top)



@part("spear", materials=['tip', 'wrap'], held=True)
def part_spear(kit, spec):
    b = kit.b
    weapon, first = held_weapon(kit)
    length, below = spec.get("length", 1.25), spec.get("below", 0.38)
    radius = spec.get("radius", 0.02)
    cone(b, weapon, (0, 0, length / 2 - below), radius, radius, length, spec.get("material", "wood"))
    top = length - below
    tip = spec.get("tip", "iron")
    b.cyl(weapon, (0, 0, top + 0.01), (radius * 1.4, radius * 1.4, 0.05), tip)
    cone(b, weapon, (0, 0, top + 0.1), 0.045, 0.0, 0.16, tip, scale=(0.4, 1, 1))
    if spec.get("wrap"):
        b.cyl(weapon, (0, 0, 0.0), (radius * 1.3, radius * 1.3, 0.12), spec["wrap"])
    finish_weapon(kit, first, top + 0.18)



@part("sword", materials=['guard', 'pommel', 'wrap'], held=True)
def part_sword(kit, spec):
    """Straight short sword: pommel and grip in the fist, crossguard, and blade."""
    b = kit.b
    weapon, first = held_weapon(kit)
    length, steel = spec.get("length", 0.55), spec.get("material", "iron")
    b.ball(weapon, (0, 0, -0.09), (0.03, 0.03, 0.03), spec.get("pommel", "brass"))
    b.cyl(weapon, (0, 0, -0.025), (0.02, 0.02, 0.11), spec.get("wrap", "leather"))
    b.box(weapon, (0, 0, 0.04), (0.035, 0.2, 0.028), spec.get("guard", steel))
    b.box(weapon, (0, 0, 0.05 + length / 2), (0.016, 0.06, length), steel)
    cone(b, weapon, (0, 0, 0.05 + length + 0.03), 0.03, 0.0, 0.06, steel, scale=(0.5, 1, 1))
    finish_weapon(kit, first, 0.05 + length + 0.06)



@part("axe", materials=['blade', 'wrap'], held=True)
def part_axe(kit, spec):
    """Hand axe: a wooden haft with an iron bit on the forward side. `head_size` (1.0) scales
    the bit, for a great axe."""
    b = kit.b
    weapon, first = held_weapon(kit)
    length, k = spec.get("length", 0.6), spec.get("head_size", 1.0)
    haft = 0.022 * (1 + (k - 1) * 0.4)
    b.cyl(weapon, (0, 0, length / 2 - 0.1), (haft, haft, length), spec.get("material", "wood"))
    if spec.get("wrap"):
        b.cyl(weapon, (0, 0, -0.03), (haft * 1.23, haft * 1.23, 0.12), spec["wrap"])
    head_z, steel = length - 0.2 * k, spec.get("blade", "iron")
    b.box(weapon, (0, -0.045 * k, head_z), (0.03 * k, 0.09 * k, 0.07 * k), steel)
    b.box(weapon, (0, -0.1 * k, head_z), (0.022 * k, 0.05 * k, 0.16 * k), steel)
    b.box(weapon, (0, 0.035 * k, head_z), (0.034 * k, 0.03 * k, 0.05 * k), steel)
    finish_weapon(kit, first, length - 0.08)


@part("bow", materials=["grip", "string"], held=True)
def part_bow(kit, spec):
    """A short bow held at its middle, stave upright and bowed forward (held). Use a strike
    animation that raises it, like the explorer's shoot, for drawing and loosing."""
    b = kit.b
    weapon, first = held_weapon(kit)
    length, radius = spec.get("length", 0.9), spec.get("radius", 0.022)
    top, bottom = stave(b, weapon, length, spec.get("bend", 0.1), radius, spec.get("material", "wood"))
    b.cyl(weapon, (0, 0, 0.0), (radius * 1.05, radius * 1.05, 0.1), spec.get("grip", "leather"))
    (y0, z0), (y1, z1) = top, bottom
    b.cyl(weapon, (0, (y0 + y1) / 2 - 0.004, (z0 + z1) / 2), (0.004, 0.004, abs(z1 - z0)),
          spec.get("string", "linen"))
    finish_weapon(kit, first, length / 2 + 0.02)


@part("crossbow", materials=["prod", "string", "stirrup"], held=True)
def part_crossbow(kit, spec):
    """A heavy crossbow held by the stock's wrist: the stock runs forward along the weapon
    axis, with a steel prod across its end, the string drawn back to the nut, and a stirrup
    at the front for spanning (held). Aim it with a strike pose pointing the weapon ahead."""
    b = kit.b
    weapon, first = held_weapon(kit)
    length = spec.get("length", 0.7)
    wood, steel = spec.get("material", "wood"), spec.get("prod", "iron")
    b.box(weapon, (0, 0.01, length * 0.35), (0.045, 0.06, length), wood)          # the stock
    b.box(weapon, (0, 0.035, -length * 0.12), (0.05, 0.09, length * 0.22), wood)   # the butt
    front = length * 0.8
    prod = spec.get("span", 0.6)
    for side in (-1, 1):  # the prod, swept back a little to each tip
        b.box(weapon, (side * prod / 4, -0.02, front - 0.02), (prod / 2, 0.03, 0.028), steel,
              (0, side * math.radians(8), 0))
    b.cyl(weapon, (0, -0.02, front - 0.13), (0.004, 0.004, prod * 0.98), spec.get("string", "linen"),
          (0, math.pi / 2, 0))
    torus(b, weapon, (0, -0.02, front + 0.07), 0.05, 0.008, spec.get("stirrup", steel), (0, math.pi / 2, 0))
    finish_weapon(kit, first, front + 0.12)


BLADE_TIP = Vector((0, 0, 0.57))  # the drawn blade's tip, in the blade pivot's space


def sword_hilt(b, parent, offset, guard, wrap, pommel, gem):
    """Crossguard, grip, and pommel along the parent's Z axis."""
    b.box(parent, (0, 0, offset), (0.038, 0.25, 0.03), guard)
    b.cyl(parent, (0, 0, offset + 0.073), (0.022, 0.022, 0.125), wrap)
    b.ball(parent, (0, 0, offset + 0.158), (0.043, 0.043, 0.043), pommel)
    if gem:
        b.ball(parent, (0.036, 0, offset + 0.158), (0.014, 0.021, 0.021), gem)


@part("belt_sword", materials=["scabbard", "guard", "wrap", "pommel", "gem", "fuller", "chape",
                               "locket"], held=True, sheathes=True)
def part_belt_sword(kit, spec):
    """A sword in a scabbard on the off-hand hip. It stays sheathed until a draw animation
    pulls it, and a sheathe animation puts it back; this is what draw and sheathe need.

    hidden = true builds it for the animations but never draws it: the weapons are then
    layers (worn_sword, worn_axe, ...), which follow the same draw and sheathe."""
    b, m = kit.b, kit.body
    start = len(b.meshes)
    steel = spec.get("material", "iron")
    guard, wrap = spec.get("guard", steel), spec.get("wrap", "wood")
    pommel, gem = spec.get("pommel", "brass"), spec.get("gem")
    if kit.held:
        raise SystemExit("a design can hold only one weapon")
    sheath = b.pivot("sheath", kit.joints["hips"], (m["torso_half_width"] * 1.2, -0.01, 0.09))
    sheath.rotation_euler.x = math.radians(38)
    b.box(sheath, (0, 0, -0.29), (0.03, 0.078, 0.56), spec.get("scabbard", "leather"))
    b.box(sheath, (0, 0, -0.545), (0.036, 0.086, 0.07), spec.get("chape", steel))
    b.box(sheath, (0, 0, -0.06), (0.036, 0.086, 0.035), spec.get("locket", pommel))
    first = len(b.meshes)
    sword_hilt(b, sheath, 0.012, guard, wrap, pommel, gem)
    kit.sheathed = [obj for obj, _ in b.meshes[first:]]
    kit.sheath, kit.sheath_grip = sheath, b.pivot("sheath_grip", sheath, (0, 0, 0.085))

    held = kit.add_grip().parent
    first = len(b.meshes)
    hilt = b.pivot("held_hilt", held, (0, 0, 0.073))  # built pommel-up, so flip it
    hilt.rotation_euler.x = math.pi
    sword_hilt(b, hilt, 0.0, guard, wrap, pommel, gem)
    blade = b.pivot("drawn_blade", held, (0, 0, 0.088))  # scales as it leaves the scabbard
    b.box(blade, (0, 0, 0.25), (0.018, 0.07, 0.5), steel)
    if spec.get("fuller"):
        b.box(blade, (0.008, 0, 0.24), (0.006, 0.018, 0.45), spec["fuller"])
    cone(b, blade, (0, 0, 0.535), 0.035, 0.0, 0.07, steel, scale=(0.5, 1, 1))
    kit.held = [obj for obj, _ in b.meshes[first:]]
    kit.weapon, kit.tip = blade, BLADE_TIP
    if spec.get("hidden"):
        kit.hidden += [obj for obj, _ in b.meshes[start:]]
        kit.held, kit.sheathed = [], []


# ------------------------------------------------------------ weapons as layers
# Gear layers (see README, "Layered gear") for a character whose base has a hidden
# belt_sword: the base's draw, sheathe, and swing animations move these too. Each builds a
# held piece on the grip, shown while the weapon is in the hand, and a stowed piece on the
# body, shown otherwise: one-handed weapons at the off-hand hip, where the draw reaches,
# long ones on the back.


def carried(kit):
    """The held pivot (in the fist, +Z along the weapon) and the hip sheath pivot."""
    if kit.sheath is None:
        raise SystemExit("weapon layers need a belt_sword in the base (hidden = true)")
    return kit.weapon.parent, kit.sheath


def mark(kit, start, held):
    objs = [obj for obj, _ in kit.b.meshes[start:]]
    (kit.layer_held if held else kit.layer_stowed).extend(objs)


def stave(b, parent, length, bend, radius, material, centre=0.0):
    """A bent stave along the parent's Z, bowed toward +Y by `bend` metres at the middle,
    from eight straight segments. Returns the two tips."""
    points = []
    for i in range(9):
        z = centre - length / 2 + length * i / 8
        t = (z - centre) / (length / 2)
        points.append((bend * (1 - t * t), z))
    for (y0, z0), (y1, z1) in zip(points, points[1:]):
        angle = math.atan2(-(y1 - y0), z1 - z0)
        seg = math.hypot(y1 - y0, z1 - z0)
        taper = 1 - 0.35 * abs((z0 + z1) / 2 - centre) / (length / 2)
        b.cyl(parent, (0, (y0 + y1) / 2, (z0 + z1) / 2), (radius * taper, radius * taper, seg * 1.04),
              material, (angle, 0, 0))
    return points[0], points[-1]


@part("worn_sword", materials=["scabbard", "guard", "wrap", "pommel", "fuller", "chape", "locket"])
def part_worn_sword(kit, spec):
    """The belt_sword's look as a layer: scabbard and sheathed hilt at the hip, and the drawn
    sword in the hand (its blade grows as it leaves the scabbard, as the base's would)."""
    b = kit.b
    held, sheath = carried(kit)
    steel = spec.get("material", "iron")
    guard, wrap, pommel = spec.get("guard", steel), spec.get("wrap", "wood"), spec.get("pommel", "brass")
    b.box(sheath, (0, 0, -0.29), (0.03, 0.078, 0.56), spec.get("scabbard", "leather"))
    b.box(sheath, (0, 0, -0.545), (0.036, 0.086, 0.07), spec.get("chape", steel))
    b.box(sheath, (0, 0, -0.06), (0.036, 0.086, 0.035), spec.get("locket", pommel))
    start = len(b.meshes)
    sword_hilt(b, sheath, 0.012, guard, wrap, pommel, None)
    mark(kit, start, False)
    start = len(b.meshes)
    hilt = b.pivot("worn_hilt", held, (0, 0, 0.073))
    hilt.rotation_euler.x = math.pi
    sword_hilt(b, hilt, 0.0, guard, wrap, pommel, None)
    blade = kit.weapon  # the drawn_blade pivot, which the draw scales
    b.box(blade, (0, 0, 0.25), (0.018, 0.07, 0.5), steel)
    if spec.get("fuller"):
        b.box(blade, (0.008, 0, 0.24), (0.006, 0.018, 0.45), spec["fuller"])
    cone(b, blade, (0, 0, 0.535), 0.035, 0.0, 0.07, steel, scale=(0.5, 1, 1))
    mark(kit, start, True)


@part("worn_dagger", materials=["sheath", "guard", "wrap", "pommel"])
def part_worn_dagger(kit, spec):
    """A rondel dagger: a short sheath at the hip, and a narrow blade with disc guards."""
    b = kit.b
    held, sheath = carried(kit)
    steel, wrap = spec.get("material", "iron"), spec.get("wrap", "wood")
    guard, pommel = spec.get("guard", steel), spec.get("pommel", steel)
    b.box(sheath, (0, 0, -0.13), (0.026, 0.05, 0.24), spec.get("sheath", "leather"))
    start = len(b.meshes)
    b.cyl(sheath, (0, 0, 0.02), (0.035, 0.035, 0.012), guard)
    b.cyl(sheath, (0, 0, 0.07), (0.016, 0.016, 0.09), wrap)
    b.cyl(sheath, (0, 0, 0.12), (0.032, 0.032, 0.014), pommel)
    mark(kit, start, False)
    start = len(b.meshes)
    b.cyl(held, (0, 0, -0.07), (0.032, 0.032, 0.014), pommel)
    b.cyl(held, (0, 0, 0.0), (0.016, 0.016, 0.11), wrap)
    b.cyl(held, (0, 0, 0.065), (0.035, 0.035, 0.012), guard)
    b.box(held, (0, 0, 0.19), (0.012, 0.03, 0.24), steel)
    cone(b, held, (0, 0, 0.33), 0.02, 0.0, 0.05, steel, scale=(0.6, 1, 1))
    mark(kit, start, True)


@part("worn_axe", materials=["blade", "wrap"])
def part_worn_axe(kit, spec):
    """A bearded axe: through the belt at the hip, head up, and in the hand."""
    b = kit.b
    held, sheath = carried(kit)
    wood, steel = spec.get("material", "wood"), spec.get("blade", "iron")

    def axe(parent, base, flip):
        z = lambda v: base + v * flip  # noqa: E731
        b.cyl(parent, (0, 0, z(0.22)), (0.022, 0.022, 0.62), wood)
        if spec.get("wrap"):
            b.cyl(parent, (0, 0, z(0.0)), (0.027, 0.027, 0.12), spec["wrap"])
        head = z(0.44)
        b.box(parent, (0, -0.045, head), (0.03, 0.09, 0.07), steel)
        b.box(parent, (0, -0.1, head - 0.02 * flip), (0.022, 0.05, 0.19), steel)  # the bearded bit
        b.box(parent, (0, 0.035, head), (0.034, 0.03, 0.05), steel)

    start = len(b.meshes)
    axe(sheath, -0.36, 1)   # haft down through the belt, head resting on it
    mark(kit, start, False)
    start = len(b.meshes)
    axe(held, -0.1, 1)
    mark(kit, start, True)


@part("worn_pickaxe", materials=["head", "wrap"])
def part_worn_pickaxe(kit, spec):
    """A miner's pickaxe: carried like the axe, a long head of two curved points."""
    b = kit.b
    held, sheath = carried(kit)
    wood, steel = spec.get("material", "wood"), spec.get("head", "iron")

    def pick(parent, base):
        b.cyl(parent, (0, 0, base + 0.24), (0.022, 0.022, 0.68), wood)
        if spec.get("wrap"):
            b.cyl(parent, (0, 0, base), (0.027, 0.027, 0.12), spec["wrap"])
        top = base + 0.52
        b.box(parent, (0, 0, top), (0.05, 0.08, 0.06), steel)
        # Each arm in three lengths, drooping and thinning toward its point.
        for side in (-1, 1):
            for out, drop, thick, tall in ((0.07, 0.004, 0.044, 0.06), (0.135, 0.022, 0.038, 0.05), (0.2, 0.052, 0.028, 0.038)):
                b.box(parent, (0, side * out, top - drop), (thick, 0.075, tall), steel)

    start = len(b.meshes)
    pick(sheath, -0.36)
    mark(kit, start, False)
    start = len(b.meshes)
    pick(held, -0.1)
    mark(kit, start, True)


@part("worn_hammer", materials=["head", "wrap"])
def part_worn_hammer(kit, spec):
    """A smith's hammer: a short haft and a square iron head, through the belt or in the hand."""
    b = kit.b
    held, sheath = carried(kit)
    wood, steel = spec.get("material", "wood"), spec.get("head", "iron")

    def hammer(parent, base):
        b.cyl(parent, (0, 0, base + 0.13), (0.02, 0.02, 0.42), wood)
        if spec.get("wrap"):
            b.cyl(parent, (0, 0, base), (0.025, 0.025, 0.11), spec["wrap"])
        b.box(parent, (0, -0.02, base + 0.33), (0.075, 0.13, 0.08), steel)
        b.box(parent, (0, 0.07, base + 0.33), (0.05, 0.06, 0.05), steel)   # the peen

    start = len(b.meshes)
    hammer(sheath, -0.2)
    mark(kit, start, False)
    start = len(b.meshes)
    hammer(held, -0.04)
    mark(kit, start, True)


@part("worn_staff", materials=["wrap", "shoe"])
def part_worn_staff(kit, spec):
    """A quarterstaff: slung on the back, and held near one end (`grip`, metres from the
    butt; the staff animations put the off hand below it), so it reaches far."""
    b, m = kit.b, kit.body
    held, _ = carried(kit)
    wood, length = spec.get("material", "wood"), spec.get("length", 1.4)
    radius, grip = spec.get("radius", 0.022), spec.get("grip", 0.22)

    def staff(parent, centre, wrap_at):
        b.cyl(parent, (0, 0, centre), (radius, radius, length), wood)
        if spec.get("shoe"):
            for end in (-1, 1):
                b.cyl(parent, (0, 0, centre + end * (length / 2 - 0.03)), (radius * 1.2, radius * 1.2, 0.06), spec["shoe"])
        if spec.get("wrap"):
            b.cyl(parent, (0, 0, wrap_at), (radius * 1.3, radius * 1.3, 0.26), spec["wrap"])

    back = b.pivot("staff_back", kit.joints["chest"],
                   (-m["torso_half_width"] * 0.55, m["torso_half_depth"] * 1.5, m["shoulder_up"] * 0.2))
    back.rotation_euler.y = math.radians(-28)
    start = len(b.meshes)
    staff(back, 0.0, grip - length / 2 - 0.08)
    mark(kit, start, False)
    start = len(b.meshes)
    staff(held, length / 2 - grip, -0.08)  # the wrap under both hands
    mark(kit, start, True)


@part("worn_greatsword", materials=["guard", "wrap", "pommel", "fuller", "scabbard"])
def part_worn_greatsword(kit, spec):
    """A two-handed sword: a long blade, a cross of wide quillons and a grip long enough
    for both fists (the off hand below the weapon hand), slung scabbarded across the back,
    hilt up behind the weapon shoulder."""
    b, m = kit.b, kit.body
    held, _ = carried(kit)
    steel, length = spec.get("material", "iron"), spec.get("length", 0.95)
    guard, wrap, pommel = spec.get("guard", steel), spec.get("wrap", "leather"), spec.get("pommel", steel)

    def hilt(parent):
        b.ball(parent, (0, 0, -0.22), (0.038, 0.038, 0.038), pommel)
        b.cyl(parent, (0, 0, -0.07), (0.022, 0.022, 0.28), wrap)
        b.box(parent, (0, 0, 0.085), (0.04, 0.34, 0.032), guard)
        b.box(parent, (0, 0, 0.12), (0.03, 0.09, 0.05), steel)   # the ricasso, above the cross

    def blade(parent):
        b.box(parent, (0, 0, 0.1 + length / 2), (0.02, 0.075, length), steel)
        if spec.get("fuller"):
            b.box(parent, (0.009, 0, 0.1 + length * 0.42), (0.006, 0.02, length * 0.7), spec["fuller"])
        cone(b, parent, (0, 0, 0.1 + length + 0.04), 0.038, 0.0, 0.08, steel, scale=(0.5, 1, 1))

    back = b.pivot("greatsword_back", kit.joints["chest"],
                   (-m["torso_half_width"] * 0.3, m["torso_half_depth"] * 1.55, m["shoulder_up"] * 0.1))
    back.rotation_euler.y = math.radians(152)   # hilt up behind the weapon shoulder, point down
    start = len(b.meshes)
    b.box(back, (0, 0, 0.1 + length / 2), (0.036, 0.095, length + 0.02), spec.get("scabbard", "leather"))
    hilt(back)
    mark(kit, start, False)
    start = len(b.meshes)
    hilt(held)
    blade(held)
    mark(kit, start, True)


@part("worn_bow", materials=["grip", "string"])
def part_worn_bow(kit, spec):
    """A longbow: slung on the back, and held in the hand, stave upright."""
    b, m = kit.b, kit.body
    held, _ = carried(kit)
    wood, length = spec.get("material", "wood"), spec.get("length", 1.25)
    string = spec.get("string", "linen")

    def bow(parent):
        top, bottom = stave(b, parent, length, 0.13, 0.024, wood)  # thick enough to read edge-on
        b.cyl(parent, (0, 0, 0.0), (0.022, 0.022, 0.12), spec.get("grip", "leather"))
        (y0, z0), (y1, z1) = top, bottom
        b.cyl(parent, (0, (y0 + y1) / 2 - 0.004, (z0 + z1) / 2), (0.004, 0.004, abs(z1 - z0)), string)

    back = b.pivot("bow_back", kit.joints["chest"],
                   (m["torso_half_width"] * 0.3, m["torso_half_depth"] * 1.45, m["shoulder_up"] * 0.15))
    back.rotation_euler.y = math.radians(32)
    start = len(b.meshes)
    bow(back)
    mark(kit, start, False)
    start = len(b.meshes)
    bow(held)
    mark(kit, start, True)


@part("worn_rod", materials=["line", "cork"])
def part_worn_rod(kit, spec):
    """A fishing rod: a tapering hazel rod held in the grip, with a short drop of line from its
    tip. Nothing is stowed, so the layer shows only while it is in the hand (the explorer's
    fish state); the game wears it in place of the weapon while fishing."""
    b = kit.b
    held, _ = carried(kit)
    wood, length = spec.get("material", "wood"), spec.get("length", 1.3)
    start = len(b.meshes)
    b.cyl(held, (0, 0, 0.0), (0.02, 0.02, 0.16), spec.get("cork", "leather"))   # the butt grip
    segments = 5
    for i in range(segments):
        z0 = 0.06 + (length - 0.06) * i / segments
        z1 = 0.06 + (length - 0.06) * (i + 1) / segments
        r = 0.017 * (1 - 0.65 * (i + 0.5) / segments)
        b.cyl(held, (0, 0, (z0 + z1) / 2), (r, r, (z1 - z0) * 1.02), wood)
    # The line hangs from the tip; the game draws it on out to the float.
    b.cyl(held, (0, -0.06, length - 0.1), (0.005, 0.005, 0.22), spec.get("line", "linen"), (0.5, 0, 0))
    mark(kit, start, True)
