"""Small plants: grasses with seed heads, weeds and wildflowers, water plants, and toadstools.

Generators and their roles (optional roles appear only when the parameter that makes them is
above zero, so a design maps just the roles it uses):

  seed_grass   blade, head: grass blades with thin stalks carrying narrow seed heads
               (droop > 0 nods them over, as wild oats)
  rosette      leaf; stem and head (heads > 0: short-stalked round flowers, as dandelions);
               stem and spike (spikes > 0: a tall stalk hung with bells, as foxglove);
               strip (0 to 1) leaves that share of the leaves picked off
  leafy_stems  stem, leaf; head (heads > 0): upright stems with leaves along them (nettle,
               thistle); topped (0 to 1) cuts that share off the top of each stem, leaves
               and all (nettle tops gathered)

Any generator: drop_<role> = 1 leaves that role's parts out of the model (a picked state:
drop_head takes the flowers or cattails, drop_spike a stalk's bells), moving nothing else.
  umbels       stem, leaf, head: stalks topped with flat plates of tiny flowers (cow parsley)
  mat          leaf; head (heads > 0): a low carpet of small rounded leaves (clover, moss,
               duckweed, marsh marigold)
  plume_reeds  stem, head: tall reeds with feathery nodding plumes
  iris         leaf, stem, head: flat sword leaves in a fan, flowers on stalks among them
  horsetail    stem: jointed stems ringed with whorls of thin needles
  arrowhead    stem, leaf; head (heads > 0): arrow-shaped leaves held up on stalks
  toadstools   stem, cap; spot (spots > 0)

Thin parts stay at least about 1.5 cm across, or the pixel vote drops them.
"""
import math

from mathutils import Vector

from kit.landscape import generator

TAU = math.tau
UP = Vector((0, 0, 1))


def scatter_point(rng, spread, z=0.0):
    reach = spread * math.sqrt(rng.random())
    around = rng.uniform(0, TAU)
    return Vector((math.cos(around) * reach, math.sin(around) * reach, z)), around


def leaf(model, role, base, azimuth, rise, length, width, droop=0.0, steps=5, fold=0.25):
    """A flat leaf: a lens-shaped blade along a midrib that leaves base at an angle (rise,
    radians up from horizontal) and sags by droop metres at its tip. Faces wind upward."""
    d = model.direction(azimuth, rise)
    side = Vector((-math.sin(azimuth), math.cos(azimuth), 0))
    lift = d.cross(side).normalized()           # the blade's own up
    if lift.z < 0:
        lift = -lift
    verts, faces = [], []
    for i in range(steps + 1):
        t = i / steps
        mid = Vector(base) + d * length * t - UP * droop * t * t
        w = width * math.sin(math.pi * min(t, 0.999)) ** 0.7 * 0.5 + (0.006 if 0 < i < steps else 0)
        verts += [mid + side * w - lift * w * fold, mid, mid - side * w - lift * w * fold]
    for i in range(steps):
        a, b = 3 * i, 3 * (i + 1)
        faces += [(a + 1, a, b, b + 1), (a + 2, a + 1, b + 1, b + 2)]
    # Wind each face so its normal points up (toward the light), or the blade shades dark.
    fixed = []
    for f in faces:
        p0, p1, p2 = (verts[k] for k in f[:3])
        n = (p1 - p0).cross(p2 - p0)
        fixed.append(f if n.dot(lift) >= 0 else tuple(reversed(f)))
    model.add(role, verts, fixed, smooth=False)


def blade(model, role, base, facing, lean, height, r0=0.017, r1=0.004, bend=1.5):
    """A grass blade in two pieces, bending further near its tip. Returns the tip."""
    lower = model.direction(facing, math.pi / 2 - lean * 0.6)
    upper = model.direction(facing, math.pi / 2 - lean * bend)
    mid = base + lower * height * 0.55
    tip = mid + upper * height * 0.5
    model.segment(role, base, mid, r0, (r0 + r1) / 2 + 0.002, sides=3, smooth=False)
    model.segment(role, mid, tip, (r0 + r1) / 2 + 0.002, r1, sides=3, smooth=False)
    return tip


@generator("seed_grass")
def seed_grass(model, p):
    """Grass blades, and taller thin stalks each carrying a narrow seed head."""
    rng = model.rng
    for _ in range(int(p["blades"])):
        base, around = scatter_point(rng, p["spread"], -0.02)
        blade(model, "blade", base, around + rng.uniform(-0.6, 0.6),
              math.radians(p["lean_deg"]) * rng.uniform(0.5, 1.1),
              p["height"] * rng.uniform(0.45, 0.8))
    droop = p.get("droop", 0.0)
    for _ in range(int(p["stalks"])):
        base, around = scatter_point(rng, p["spread"] * 0.7, -0.02)
        facing = around + rng.uniform(-0.5, 0.5)
        lean = math.radians(rng.uniform(2, p["lean_deg"] * 0.5))
        top = base + model.direction(facing, math.pi / 2 - lean) * p["height"] * rng.uniform(0.85, 1.15)
        model.segment("blade", base, top, 0.013, 0.01, sides=3, smooth=False)
        length = p["head_length"] * rng.uniform(0.8, 1.2)
        if droop:
            way = model.direction(facing, math.radians(rng.uniform(-60, -20) * droop + 70 * (1 - droop)))
            for k in range(3):    # a few nodding spikelets hanging from the top
                w = model.direction(facing + rng.uniform(-0.9, 0.9), math.radians(rng.uniform(-70, -25)))
                model.segment("blade", top, top + w * length * 0.5, 0.01, 0.01, sides=3, smooth=False)
                model.blob("head", top + w * length * 0.55, 0.026, scale=(1, 1, 1.6), rough=0.2,
                           subdivisions=1, smooth=False)
        else:
            way = model.direction(facing, math.radians(80))
            model.segment("head", top - way * 0.01, top + way * length, 0.024, 0.012, sides=5)


def spike(model, base, height, length, bells, bell_size, lean, facing, taper=0.5):
    """A stalk whose top part is hung with bells, shrinking toward the tip."""
    rng = model.rng
    d = model.direction(facing, math.pi / 2 - lean)
    top = base + d * height
    model.segment("stem", base, top, 0.02, 0.012, sides=4, smooth=False)
    for k in range(bells):
        t = k / max(bells - 1, 1)
        at = top - d * length * (1 - t)
        size = bell_size * (1 - taper * t) * rng.uniform(0.85, 1.1)
        side = model.direction(rng.uniform(0, TAU), 0) * size * 0.55
        model.blob("spike", at + side, size, scale=(1, 1, 1.15), rough=0.2, subdivisions=1,
                   smooth=False)


@generator("rosette")
def rosette(model, p):
    """Leaves spread flat from a centre; short-stalked flower heads, or tall flower spikes."""
    rng = model.rng
    n = int(p["leaves"])
    turn = rng.uniform(0, TAU)
    from kit.landscape.woodland import side_rng
    picks = side_rng(model, "strip")
    strip = p.get("strip", 0)
    for i in range(n):
        a = turn + i * TAU / n + rng.uniform(-0.25, 0.25)
        length = p["leaf_length"] * rng.uniform(0.7, 1.1)
        rise = math.radians(p["leaf_rise_deg"]) * rng.uniform(0.7, 1.2)
        width = p["leaf_width"] * rng.uniform(0.8, 1.1)
        if strip and picks.random() < strip:
            continue   # picked off (its own random stream, so the rest stays put)
        leaf(model, "leaf", Vector((0, 0, 0.01)), a, rise, length, width, droop=length * p.get("leaf_droop", 0.35))
    for _ in range(int(p.get("heads", 0))):
        base, around = scatter_point(rng, 0.06)
        top = base + model.direction(around, math.radians(rng.uniform(60, 85))) * p["head_height"] * rng.uniform(0.6, 1.1)
        model.segment("stem", base, top, 0.012, 0.01, sides=3, smooth=False)
        model.blob("head", top, p["head_size"] * rng.uniform(0.8, 1.15), scale=(1, 1, 0.6),
                   rough=0.25, subdivisions=1, smooth=False)
    for k in range(int(p.get("spikes", 0))):
        base, around = scatter_point(rng, 0.05)
        spike(model, base, p["spike_height"] * (1.0 if k == 0 else rng.uniform(0.55, 0.85)),
              p["spike_length"] * (1.0 if k == 0 else 0.7), int(p["bells"] * (1.0 if k == 0 else 0.7)),
              p["bell_size"], math.radians(rng.uniform(0, 8)), around, p.get("taper", 0.5))


@generator("leafy_stems")
def leafy_stems(model, p):
    """Upright stems with leaves in pairs along them, drooping out; optional heads on top."""
    rng = model.rng
    heads = int(p.get("heads", 0))
    for s in range(int(p["stems"])):
        base, around = scatter_point(rng, p["spread"], -0.02)
        facing = around + rng.uniform(-0.5, 0.5)
        height = p["height"] * rng.uniform(0.65, 1.05)
        d = model.direction(facing, math.pi / 2 - math.radians(p["lean_deg"]) * rng.uniform(0.2, 1.0))
        top = base + d * height
        keep = 1 - p.get("topped", 0)   # gathered: the tops pinched out
        model.segment("stem", base, base + d * height * keep, 0.018, 0.012, sides=4, smooth=False)
        pairs = int(p["leaf_pairs"])
        turn = rng.uniform(0, TAU)
        for k in range(pairs):
            t = 0.25 + 0.7 * k / max(pairs - 1, 1)
            at = base + d * height * t
            size = 1.0 - 0.5 * t
            for side in (0, math.pi):
                a = turn + side + k * math.pi / 2
                length = p["leaf_length"] * size * rng.uniform(0.8, 1.1)
                rise = math.radians(rng.uniform(-5, 30))
                if t > keep:
                    continue
                leaf(model, "leaf", at, a, rise, length, p["leaf_width"] * size, droop=length * 0.3, steps=4)
        if s < heads:
            model.blob("head", top + d * p["head_size"] * 0.5, p["head_size"] * rng.uniform(0.85, 1.15),
                       scale=(1, 1, 1.1), rough=p.get("head_rough", 0.25), subdivisions=2, smooth=False)


@generator("umbels")
def umbels(model, p):
    """Stalks branching near the top into flat plates of tiny flowers, over low leaves."""
    rng = model.rng
    for _ in range(int(p["leaves"])):
        base, around = scatter_point(rng, p["spread"] * 0.6, 0.01)
        length = p["leaf_length"] * rng.uniform(0.7, 1.1)
        leaf(model, "leaf", base, around, math.radians(rng.uniform(15, 40)), length,
             p["leaf_width"], droop=length * 0.4, steps=4, fold=0.4)
    for _ in range(int(p["stems"])):
        base, around = scatter_point(rng, p["spread"], -0.02)
        facing = around + rng.uniform(-0.4, 0.4)
        height = p["height"] * rng.uniform(0.7, 1.05)
        d = model.direction(facing, math.pi / 2 - math.radians(rng.uniform(2, p["lean_deg"])))
        fork = base + d * height * 0.8
        model.segment("stem", base, fork, 0.016, 0.013, sides=4, smooth=False)
        for k in range(int(p["umbels_per_stem"])):
            a = facing + k * TAU / p["umbels_per_stem"] + rng.uniform(-0.4, 0.4)
            top = fork + model.direction(a, math.radians(rng.uniform(55, 80))) * height * rng.uniform(0.15, 0.28)
            model.segment("stem", fork, top, 0.012, 0.01, sides=3, smooth=False)
            model.blob("head", top, p["umbel_radius"] * rng.uniform(0.75, 1.1), scale=(1, 1, 0.3),
                       rough=0.3, subdivisions=2, smooth=False)


@generator("mat")
def mat(model, p):
    """A low carpet of small rounded leaves, thickest in the middle; optional flower heads."""
    rng = model.rng
    r = p["radius"]
    for _ in range(int(p["bits"])):
        at, _ = scatter_point(rng, r)
        fall = 1 - (at.length / r) ** 2 * 0.6
        size = p["bit_size"] * rng.uniform(0.7, 1.2) * (0.7 + 0.3 * fall)
        at.z = p.get("height", 0.03) * fall * rng.uniform(0.5, 1.0)
        model.blob("leaf", at, size, scale=(1, 1, p.get("flat", 0.4)), rough=0.25,
                   subdivisions=1, smooth=False)
    for _ in range(int(p.get("heads", 0))):
        at, _ = scatter_point(rng, r * 0.85)
        at.z = p.get("height", 0.03) + p.get("head_lift", 0.02) * rng.uniform(0.5, 1.2)
        model.blob("head", at, p["head_size"] * rng.uniform(0.8, 1.2), scale=(1, 1, 0.7), rough=0.25,
                   subdivisions=1, smooth=False)


@generator("plume_reeds")
def plume_reeds(model, p):
    """Tall reeds: stems with a few long leaves, most topped by a feathery nodding plume."""
    rng = model.rng
    for i in range(int(p["stems"])):
        base, around = scatter_point(rng, p["spread"], -0.05)
        facing = around + rng.uniform(-0.5, 0.5)
        height = p["height"] * rng.uniform(0.65, 1.05)
        lean = math.radians(p["lean_deg"]) * rng.uniform(0.2, 1.0)
        d = model.direction(facing, math.pi / 2 - lean)
        top = base + d * height
        model.segment("stem", base, top, 0.02, 0.013, sides=4, smooth=False)
        for k in range(2):     # leaves leaving the stem and arching out
            at = base + d * height * rng.uniform(0.25, 0.65)
            blade(model, "stem", at, facing + rng.uniform(-2.5, 2.5), math.radians(rng.uniform(40, 65)),
                  height * 0.35, r0=0.016, r1=0.005, bend=1.8)
        if rng.random() < p.get("plume_share", 0.7):
            nod = model.direction(facing, math.radians(rng.uniform(10, 50)))
            for k in range(5):    # a loose feathery spray: small tufts along a drooping line
                t = (k + 0.5) / 5
                at = (top + nod * p["plume_length"] * t - UP * 0.06 * t * t
                      + Vector((rng.uniform(-0.02, 0.02), rng.uniform(-0.02, 0.02), 0)))
                model.blob("head", at, p["plume_length"] * (0.13 - 0.05 * t), scale=(1, 1, 0.8),
                           rough=0.35, subdivisions=1, smooth=False)


@generator("iris")
def iris(model, p):
    """Flat sword leaves rising in fans, with a few flowers on stalks among them."""
    rng = model.rng
    for f in range(int(p["fans"])):
        base, around = scatter_point(rng, p["spread"], -0.02)
        plane = rng.uniform(0, TAU)
        n = int(p["leaves"])
        for k in range(n):
            tilt = (k - (n - 1) / 2) * 0.18
            a = plane if tilt >= 0 else plane + math.pi
            leaf(model, "leaf", base, a, math.pi / 2 - abs(tilt) - rng.uniform(0, 0.1),
                 p["height"] * rng.uniform(0.7, 1.05), p["leaf_width"], droop=0.03, steps=4, fold=0.1)
    for _ in range(int(p["flowers"])):
        base, around = scatter_point(rng, p["spread"] * 0.8, -0.02)
        top = base + model.direction(around, math.radians(rng.uniform(78, 88))) * p["height"] * rng.uniform(0.85, 1.1)
        model.segment("stem", base, top, 0.012, 0.01, sides=3, smooth=False)
        for k in range(3):     # three falls hanging out and down, and a standard on top
            a = rng.uniform(0, TAU) + k * TAU / 3
            model.blob("head", top + model.direction(a, -0.5) * p["flower_size"] * 0.7,
                       p["flower_size"] * 0.6, scale=(1, 1, 0.6), rough=0.2, subdivisions=1, smooth=False)
        model.blob("head", top + UP * p["flower_size"] * 0.4, p["flower_size"] * 0.5,
                   scale=(1, 1, 1.2), rough=0.2, subdivisions=1, smooth=False)


@generator("horsetail")
def horsetail(model, p):
    """Jointed upright stems, each ringed with whorls of thin needles sloping up and out."""
    rng = model.rng
    for _ in range(int(p["stems"])):
        base, around = scatter_point(rng, p["spread"], -0.02)
        height = p["height"] * rng.uniform(0.6, 1.05)
        d = model.direction(around, math.pi / 2 - math.radians(rng.uniform(0, p["lean_deg"])))
        model.segment("stem", base, base + d * height, 0.016, 0.01, sides=4, smooth=False)
        whorls = int(p["whorls"])
        for k in range(whorls):
            t = 0.2 + 0.75 * k / max(whorls - 1, 1)
            at = base + d * height * t
            length = p["needle_length"] * (1 - 0.6 * t)
            turn = rng.uniform(0, TAU)
            for j in range(6):
                way = model.direction(turn + j * TAU / 6, math.radians(rng.uniform(-10, 25)))
                model.segment("stem", at, at + way * length, 0.01, 0.008, sides=3, smooth=False)


@generator("arrowhead")
def arrowhead(model, p):
    """Arrow-shaped leaves held up on stalks out of the shallows, a few white flowers."""
    rng = model.rng
    for _ in range(int(p["leaves"])):
        base, around = scatter_point(rng, p["spread"], -0.05)
        facing = around + rng.uniform(-0.6, 0.6)
        height = p["height"] * rng.uniform(0.6, 1.05)
        top = base + model.direction(facing, math.radians(rng.uniform(65, 85))) * height
        model.segment("stem", base, top, 0.014, 0.012, sides=3, smooth=False)
        size = p["leaf_size"] * rng.uniform(0.8, 1.15)
        tip_dir = model.direction(facing, math.radians(rng.uniform(15, 45)))
        side = Vector((-math.sin(facing), math.cos(facing), 0))
        back = -tip_dir
        verts = [top, top + tip_dir * size, top + back * size * 0.75 + side * size * 0.45,
                 top + side * size * 0.25, top - side * size * 0.25,
                 top + back * size * 0.75 - side * size * 0.45]
        faces = [(0, 3, 1), (0, 1, 4), (0, 2, 3), (0, 4, 5)]
        fixed = []
        for f in faces:
            a, b, c = (verts[k] for k in f)
            fixed.append(f if (b - a).cross(c - a).z >= 0 else tuple(reversed(f)))
        model.add("leaf", verts, fixed, smooth=False)
    for _ in range(int(p.get("heads", 0))):
        base, around = scatter_point(rng, p["spread"] * 0.6, -0.05)
        top = base + model.direction(around, math.radians(82)) * p["height"] * rng.uniform(0.9, 1.2)
        model.segment("stem", base, top, 0.012, 0.01, sides=3, smooth=False)
        for k in range(3):
            model.blob("head", top - UP * 0.07 * k + model.direction(k * 2.1, 0) * 0.03, 0.03,
                       scale=(1, 1, 0.6), rough=0.2, subdivisions=1, smooth=False)


@generator("toadstools")
def toadstools(model, p):
    """A few toadstools: pale stems under domed caps, optionally spotted."""
    rng = model.rng
    spots = int(p.get("spots", 0))
    for i in range(int(p["count"])):
        base, _ = scatter_point(rng, p["spread"]) if i else (Vector((0, 0, 0)), 0)
        s = 1.0 if i == 0 else rng.uniform(0.45, 0.85)
        height = p["height"] * s
        cap = p["cap_radius"] * s
        lean = model.direction(rng.uniform(0, TAU), math.radians(rng.uniform(78, 90)))
        top = base + lean * height
        model.segment("stem", base - UP * 0.02, top, cap * 0.32, cap * 0.26, sides=6)
        centre = top + UP * cap * 0.1
        model.blob("cap", centre, cap, scale=(1, 1, p.get("cap_flat", 0.55)), rough=0.08,
                   subdivisions=2)
        for _ in range(int(spots * s)):
            a = rng.uniform(0, TAU)
            up = rng.uniform(0.35, 1.0)
            out = Vector((math.cos(a) * math.sqrt(1 - up * up), math.sin(a) * math.sqrt(1 - up * up), up))
            at = centre + Vector((out.x * cap, out.y * cap, out.z * cap * p.get("cap_flat", 0.55)))
            model.blob("spot", at, max(cap * 0.16, 0.012), scale=(1, 1, 0.5), rough=0.1,
                       subdivisions=1, smooth=False)
