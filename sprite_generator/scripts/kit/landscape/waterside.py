"""Waterside plants and the waterfront kit: reeds and cattails, lily pads, sedge tussocks, dead
snags, and the pieces docks and bridges are laid from (deck sections, railings, pilings).

Roles: reeds uses stem and head; lily_pads uses pad and flower; snag uses bark;
deck_section uses plank and beam; railing and piling use timber; stone_deck uses stone,
stone_alt, mortar and trim; parapet and bridge_pier use stone, stone_alt and trim.

The waterfront pieces are one metre long along x, centred on the ground point, so the map
compiler can lay them every metre along a dock or bridge. Yaw 0 runs along the game's x axis
and yaw 90 along its y axis; docks use those two, and bridge pieces are rendered every 15
degrees so a bridge can follow its road at any angle. The world is flat, so a deck's top is
at ground level; its beams (or a stone deck's masonry sides) hang below it and show as the
deck's edge over the water.
"""
import math

from mathutils import Vector

from kit.landscape import generator
from kit.landscape.flora import branch


@generator("reeds")
def reeds(model, p):
    """A clump of tall, nearly upright stems; with heads > 0, some carry a cattail head."""
    rng = model.rng
    heads = int(p.get("heads", 0))
    stems = int(p["stems"])
    for i in range(stems):
        reach = p["spread"] * math.sqrt(rng.random())
        around = rng.uniform(0, math.tau)
        base = Vector((math.cos(around) * reach, math.sin(around) * reach, -0.05))
        height = p["height"] * rng.uniform(0.6, 1.0)
        lean = math.radians(p["lean_deg"]) * rng.uniform(0.2, 1.0)
        facing = around + rng.uniform(-0.5, 0.5)
        mid = base + model.direction(facing, math.pi / 2 - lean * 0.5) * height * 0.6
        tip = mid + model.direction(facing, math.pi / 2 - lean * 1.6) * height * 0.4
        model.segment("stem", base, mid, 0.02, 0.016, sides=4, smooth=False)
        model.segment("stem", mid, tip, 0.016, 0.004, sides=4, smooth=False)
        if i < heads:
            # A cattail: a brown cylinder on its own straight stalk, poking above the leaves.
            top = base + Vector((0, 0, height * rng.uniform(1.0, 1.15)))
            model.segment("stem", base, top, 0.014, 0.012, sides=4, smooth=False)
            low = top - Vector((0, 0, p.get("head_length", 0.2) + 0.08))
            model.segment("head", low, low + Vector((0, 0, p.get("head_length", 0.2))),
                          0.035, 0.035, sides=6)


@generator("lily_pads")
def lily_pads(model, p):
    """Round leaves floating flat, each with a notch to its centre; a few carry a flower."""
    rng = model.rng
    pads = int(p["pads"])
    flowers = int(p.get("flowers", 0))
    for i in range(pads):
        reach = p["spread"] * math.sqrt(rng.random()) if i else 0.0
        around = rng.uniform(0, math.tau)
        centre = Vector((math.cos(around) * reach, math.sin(around) * reach, 0.01))
        r = p["pad_size"] * rng.uniform(0.6, 1.1) / 2
        notch = rng.uniform(0, math.tau)
        sides = 14
        verts = [centre]
        for k in range(sides + 1):
            angle = notch + 0.35 + k * (math.tau - 0.7) / sides
            verts.append(centre + Vector((math.cos(angle) * r, math.sin(angle) * r,
                                          rng.uniform(-0.004, 0.006))))
        faces = [(0, k + 1, k + 2) for k in range(sides)]
        model.add("pad", verts, faces, smooth=False)
        if i < flowers:
            model.blob("flower", centre + Vector((0, 0, 0.04)), r * 0.35,
                       scale=(1.0, 1.0, 0.6), rough=0.3, subdivisions=1, smooth=False)


@generator("snag")
def snag(model, p):
    """A dead tree: a bare, leaning trunk with a few broken limbs and no leaves."""
    rng = model.rng
    trunk_r = p["trunk_radius"]
    lean_to = rng.uniform(0, math.tau)
    lean = math.radians(p["lean_deg"])
    top = Vector((math.sin(lean) * math.cos(lean_to), math.sin(lean) * math.sin(lean_to),
                  math.cos(lean))) * p["height"]
    model.segment("bark", (0, 0, -0.2), (0, 0, 0.3), trunk_r * 1.35, trunk_r * 0.9, sides=9)
    model.segment("bark", (0, 0, 0.0), top, trunk_r, trunk_r * 0.45, sides=9)
    ends = []
    for _ in range(int(p["limbs"])):
        at = top * rng.uniform(0.45, 0.95)
        way = model.direction(rng.uniform(0, math.tau), math.radians(rng.uniform(15, 60)))
        end = branch(model, at, way, p["limb_length"] * rng.uniform(0.5, 1.0),
                     trunk_r * 0.45, trunk_r * 0.15, ends)
        if rng.random() < 0.6:
            twig = model.direction(rng.uniform(0, math.tau), math.radians(rng.uniform(20, 70)))
            branch(model, end, twig, p["limb_length"] * 0.4, trunk_r * 0.15, trunk_r * 0.06,
                   ends)
    from kit.landscape.woodland import brackets
    brackets(model, p, [(Vector((0, 0, 0)), top, trunk_r, trunk_r * 0.45)], (0.1, 0.7))


@generator("deck_section")
def deck_section(model, p):
    """One metre of plank deck along x: planks across the width on two beams below."""
    rng = model.rng
    width = p["width"]
    planks = int(p["planks"])
    thick = 0.05
    gap = 0.012
    plank_w = (1.0 - gap * planks) / planks
    for i in range(planks):
        x0 = -0.5 + gap / 2 + i * (plank_w + gap)
        sag = rng.uniform(-0.012, 0.006)
        jag = [rng.uniform(-0.06, 0.06) for _ in range(2)]
        y0, y1 = -width / 2 + jag[0], width / 2 + jag[1]
        z1 = 0.02 + sag
        z0 = z1 - thick
        corners = [(x0, y0), (x0 + plank_w, y0), (x0 + plank_w, y1), (x0, y1)]
        verts = [(x, y, z0) for x, y in corners] + [(x, y, z1) for x, y in corners]
        faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        model.add("plank", verts, faces, smooth=False)
    for side in (-1, 1):
        y = side * (width / 2 - 0.25)
        model.segment("beam", (-0.52, y, -0.12), (0.52, y, -0.12), 0.09, 0.09, sides=4,
                      smooth=False)


def _stone(rng, alt):
    """A block's role: now and then the browner alternate stone."""
    return "stone_alt" if rng.random() < alt else "stone"


def _turn(rng, amount=0.025):
    """Axes turned a hair about z, so blocks in a course catch the light differently."""
    t = rng.uniform(-amount, amount)
    return (math.cos(t), math.sin(t), 0), (-math.sin(t), math.cos(t), 0)


@generator("stone_deck")
def stone_deck(model, p):
    """One metre of a stone bridge's roadway along x: flags laid in two courses across the
    width on a mortar bed, a string course along each edge, and the masonry of the bridge's
    sides below it (shown as the deck's edge over the water)."""
    rng = model.rng
    width = p["width"]
    alt = p.get("alt", 0.25)
    model.box("mortar", (0, 0, -0.04), (1.0, width, 0.08))
    # The flags: two courses along x, each a row of stones of random widths across.
    courses = int(p.get("courses", 2))
    length = 1.0 / courses
    for c in range(courses):
        x = -0.5 + (c + 0.5) * length
        y = -width / 2
        while y < width / 2 - 0.05:
            w = min(rng.uniform(0.38, 0.72), width / 2 - y)
            ux, uy = _turn(rng, 0.02)
            model.box(_stone(rng, alt), (x + rng.uniform(-0.01, 0.01), y + w / 2, 0.012 + rng.uniform(-0.008, 0.006)),
                      (length - 0.035, w - 0.035, 0.05), ux=ux, uy=uy)
            y += w
    # The sides: coursed blocks down from the roadway, and a projecting string course.
    depth = p.get("side_depth", 0.5)
    for side in (-1, 1):
        y = side * (width / 2 - 0.12)
        model.box("trim", (0, side * (width / 2 + 0.02), -0.06), (1.02, 0.14, 0.1))
        z = -0.12
        while z > -depth:
            h = min(rng.uniform(0.16, 0.24), z + depth)
            x = -0.5 + rng.uniform(-0.2, 0.0)
            while x < 0.5:
                l = rng.uniform(0.28, 0.48)
                x0, x1 = max(x, -0.5), min(x + l, 0.5)
                if x1 - x0 > 0.06:
                    model.box(_stone(rng, alt), ((x0 + x1) / 2, y + side * rng.uniform(0.0, 0.015), z - h / 2),
                              (x1 - x0 - 0.02, 0.24, h - 0.02))
                x += l
            z -= h


@generator("parapet")
def parapet(model, p):
    """One metre of a stone bridge's parapet along x, centred on the ground point: two or
    three courses of squared blocks, and flat coping stones on top."""
    rng = model.rng
    h, t = p["height"], p["thickness"]
    alt = p.get("alt", 0.25)
    cope = 0.1
    z = 0.0
    while z < h - cope - 0.03:
        ch = min(rng.uniform(0.2, 0.28), h - cope - z)
        x = -0.5 + rng.uniform(-0.25, 0.0)
        while x < 0.5:
            l = rng.uniform(0.26, 0.46)
            x0, x1 = max(x, -0.5), min(x + l, 0.5)
            if x1 - x0 > 0.06:
                ux, uy = _turn(rng)
                model.box(_stone(rng, alt), ((x0 + x1) / 2, rng.uniform(-0.01, 0.01), z + ch / 2),
                          (x1 - x0 - 0.018, t - rng.uniform(0.0, 0.03), ch - 0.018), ux=ux, uy=uy)
            x += l
        z += ch
    # Coping: two or three long stones, a little wider than the wall, their tops weathered round.
    x = -0.5
    while x < 0.49:
        l = min(rng.uniform(0.42, 0.6), 0.5 - x)
        ux, uy = _turn(rng, 0.015)
        model.box("trim", (x + l / 2, 0, z + cope / 2 + rng.uniform(-0.008, 0.008)), (l - 0.015, t + 0.07, cope), ux=ux, uy=uy)
        x += l


@generator("bridge_pier")
def bridge_pier(model, p):
    """The square pier that ends a parapet at the bridge's head: coursed blocks under a
    pyramid-topped cap stone. Square, so it serves at any yaw a quarter-turn apart."""
    rng = model.rng
    w, h = p["width"], p["height"]
    alt = p.get("alt", 0.25)
    z = 0.0
    while z < h - 0.05:
        ch = min(rng.uniform(0.22, 0.3), h - z)
        ux, uy = _turn(rng, 0.03)
        model.box(_stone(rng, alt), (rng.uniform(-0.01, 0.01), rng.uniform(-0.01, 0.01), z + ch / 2), (w, w, ch - 0.02), ux=ux, uy=uy)
        z += ch
    model.box("trim", (0, 0, z + 0.06), (w + 0.08, w + 0.08, 0.12))
    top = w * 0.5 + 0.04
    verts = [(-top, -top, z + 0.12), (top, -top, z + 0.12), (top, top, z + 0.12), (-top, top, z + 0.12), (0, 0, z + 0.12 + w * 0.35)]
    model.solid("trim", verts, [(3, 2, 1, 0), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])


@generator("railing")
def railing(model, p):
    """A post at the ground point with a top rail and a mid rail running one metre along x."""
    rng = model.rng
    height = p["height"]
    lean = rng.uniform(-0.03, 0.03)
    model.segment("timber", (0, 0, -0.1), (lean, 0, height + 0.06), 0.06, 0.055, sides=6,
                  smooth=False)
    for z in (height, height * 0.5):
        droop = rng.uniform(-0.03, 0.0)
        model.segment("timber", (-0.52, 0, z + droop), (0.52, 0, z), 0.035, 0.035, sides=5,
                      smooth=False)


@generator("piling")
def piling(model, p):
    """A round post standing in the water; its top stands proud of a deck or of the water."""
    rng = model.rng
    height = p["height"] * rng.uniform(0.85, 1.1)
    r = p["radius"] * rng.uniform(0.9, 1.1)
    lean = math.radians(rng.uniform(0, p.get("lean_deg", 3)))
    way = rng.uniform(0, math.tau)
    top = Vector((math.sin(lean) * math.cos(way), math.sin(lean) * math.sin(way), 1)) * height
    model.segment("timber", (0, 0, -0.3), top, r, r * 0.9, sides=8)


@generator("bush")
def bush(model, p):
    """A low, dense bush: leaf clumps heaped on a few short stems, wider than it is tall."""
    rng = model.rng
    r, h = p["radius"], p["height"]
    for _ in range(4):
        way = model.direction(rng.uniform(0, math.tau), math.radians(rng.uniform(55, 80)))
        model.segment("bark", (0, 0, -0.1), Vector((0, 0, 0)) + way * h * 0.5, 0.045, 0.02, sides=5)
    for _ in range(int(p["clumps"])):
        a = rng.uniform(0, math.tau)
        d = r * 0.62 * math.sqrt(rng.random())
        size = p["clump_radius"] * rng.uniform(0.8, 1.15)
        z = max(size * 0.7, rng.uniform(0.3, 0.72) * h)
        model.blob("leaves", (math.cos(a) * d, math.sin(a) * d, z), size, scale=(1.0, 1.0, 0.82),
                   rough=0.24, frequency=2.2 / size, subdivisions=3)


@generator("fern")
def fern(model, p):
    """A fern: fronds arching out from the centre and drooping toward their tips, with
    leaflets along both sides that shorten toward the tip."""
    rng = model.rng
    fronds = int(p["fronds"])
    steps = 6
    for i in range(fronds):
        around = i * math.tau / fronds + rng.uniform(-0.3, 0.3)
        length = p["length"] * rng.uniform(0.75, 1.05)
        rise = math.radians(rng.uniform(42, 66))
        side = Vector((-math.sin(around), math.cos(around), 0))
        pos = Vector((0, 0, 0))
        for s in range(steps):
            t = s / steps
            d = model.direction(around, rise - t * math.radians(p["droop_deg"]))
            nxt = pos + d * length / steps
            model.segment("frond", pos, nxt, 0.014, 0.011, sides=3, smooth=False)
            w = p["leaflet"] * (1 - t * 0.75)
            for sgn in (-1, 1):
                tip = nxt + side * sgn * w - d * w * 0.4 + Vector((0, 0, -w * 0.25))
                model.segment("frond", nxt, tip, 0.022 * (1 - t * 0.5), 0.007, sides=3, smooth=False)
            pos = nxt


@generator("flowers")
def flowers(model, p):
    """Wildflowers: a few grass blades with thin stems, each topped by a small flower head."""
    rng = model.rng
    for _ in range(int(p["blades"])):
        reach = p["spread"] * math.sqrt(rng.random())
        around = rng.uniform(0, math.tau)
        base = Vector((math.cos(around) * reach, math.sin(around) * reach, -0.02))
        tip = base + model.direction(around + rng.uniform(-0.6, 0.6), math.radians(rng.uniform(55, 80))) * p["height"] * rng.uniform(0.5, 0.9)
        model.segment("stem", base, tip, 0.015, 0.004, sides=3, smooth=False)
    for _ in range(int(p["heads"])):
        reach = p["spread"] * math.sqrt(rng.random())
        around = rng.uniform(0, math.tau)
        base = Vector((math.cos(around) * reach, math.sin(around) * reach, -0.02))
        top = base + model.direction(around, math.radians(rng.uniform(70, 88))) * p["height"] * rng.uniform(0.8, 1.15)
        model.segment("stem", base, top, 0.012, 0.01, sides=3, smooth=False)
        model.blob("head", top, p["head_size"] * rng.uniform(0.8, 1.2), scale=(1, 1, 0.6), rough=0.25,
                   subdivisions=1, smooth=False)
