"""Plants: grass tufts, broadleaf trees, and conifers.

Roles: grass_tuft uses blade; broadleaf_tree uses bark and leaves; conifer uses bark and
needles.
"""
import math

from mathutils import Vector

from kit.landscape import generator


@generator("grass_tuft")
def grass_tuft(model, p):
    """Narrow blades leaning out from a small clump, each bending further near its tip.

    Blades are at least one final pixel wide (about 2 cm), or the pixel vote drops them.
    """
    rng = model.rng
    for _ in range(int(p["blades"])):
        reach = p["spread"] * math.sqrt(rng.random())
        around = rng.uniform(0, math.tau)
        base = Vector((math.cos(around) * reach, math.sin(around) * reach, -0.02))
        height = p["height"] * rng.uniform(0.55, 1.0)
        lean = math.radians(p["lean_deg"]) * rng.uniform(0.5, 1.1)
        facing = around + rng.uniform(-0.6, 0.6)
        lower = model.direction(facing, math.pi / 2 - lean * 0.6)
        upper = model.direction(facing, math.pi / 2 - lean * 1.5)
        mid = base + lower * height * 0.55
        tip = mid + upper * height * 0.5
        model.segment("blade", base, mid, 0.017, 0.013, sides=3, smooth=False)
        model.segment("blade", mid, tip, 0.013, 0.004, sides=3, smooth=False)


def branch(model, start, direction, length, r_start, r_end, ends):
    end = start + direction * length
    model.segment("bark", start, end, r_start, r_end, sides=8)
    ends.append(end)
    return end


@generator("broadleaf_tree")
def broadleaf_tree(model, p):
    """A leaning trunk that splits into limbs, under a crown of lumpy leaf clumps."""
    rng = model.rng
    trunk_r = p["trunk_radius"]
    lean_to = rng.uniform(0, math.tau)
    lean = math.radians(p["lean_deg"])
    fork = Vector((math.sin(lean) * math.cos(lean_to), math.sin(lean) * math.sin(lean_to),
                   math.cos(lean))) * p["trunk_height"]
    model.segment("bark", (0, 0, -0.2), (0, 0, 0.3), trunk_r * 1.3, trunk_r * 0.9, sides=12)  # root flare, top inside the trunk
    model.segment("bark", (0, 0, 0.0), fork, trunk_r, trunk_r * 0.78, sides=12)

    ends = []
    limbs = int(p["limbs"])
    start_angle = rng.uniform(0, math.tau)
    for i in range(limbs):
        around = start_angle + i * math.tau / limbs + rng.uniform(-0.35, 0.35)
        rise = math.radians(p["limb_rise_deg"]) * rng.uniform(0.85, 1.15)
        end = branch(model, fork, model.direction(around, rise), p["limb_length"],
                     trunk_r * 0.6, trunk_r * 0.32, ends)
        for _ in range(2):
            twig = model.direction(around + rng.uniform(-0.8, 0.8), rise + rng.uniform(0.1, 0.5))
            branch(model, end, twig, p["limb_length"] * rng.uniform(0.4, 0.6),
                   trunk_r * 0.3, trunk_r * 0.12, ends)
    # A leader carries the crown's top.
    branch(model, fork, model.direction(lean_to, math.radians(80)),
           (p["height"] - p["trunk_height"]) * 0.55, trunk_r * 0.55, trunk_r * 0.2, ends)

    crown_bottom = p["trunk_height"] + 0.25
    crown_center = Vector((fork.x, fork.y, (crown_bottom + p["height"]) / 2))
    crown_half = (p["height"] - crown_bottom) / 2
    radius = p["crown_radius"]
    clump = p["clump_radius"]

    clumps = []

    def add_clump(center, size):
        model.blob("leaves", center, size, scale=(1.0, 1.0, 0.78), rough=0.22,
                   frequency=2.2 / size, subdivisions=3)
        clumps.append((Vector(center), size))

    for end in ends:
        add_clump(end + Vector((0, 0, clump * 0.35)), clump * rng.uniform(0.8, 1.05))
    for _ in range(int(p["clumps"])):
        # Points biased toward the crown's shell, so the outline is lumpy and the inside full.
        way = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()
        depth = rng.uniform(0.55, 1.0)
        center = crown_center + Vector((way.x * (radius - clump) * depth,
                                        way.y * (radius - clump) * depth,
                                        way.z * (crown_half - clump * 0.5) * depth))
        add_clump(center, clump * rng.uniform(0.85, 1.15))
    # Acorns, nuts or keys (fruit > 0), last, so the rest of the tree is the same without them.
    from kit.landscape.woodland import add_fruit
    add_fruit(model, p, clumps, crown_center)


@generator("conifer")
def conifer(model, p):
    """A straight trunk under drooping, ragged tiers that narrow to a point. bare_tiers strips
    the needles from that many of the lowest tiers (gathered); scars blazes the trunk.

    Option form: "tiers" (the default: spruce, fir, larch) or "pine" (a Scots pine: a tall
    bare trunk that leans and kinks, and a crown of crooked boughs, each ending in a flat,
    lumpy pad of needles; see scots_pine). In tiers, fringe (metres) hangs a skirt of
    drooping branchlets from each tier's edge, as a spruce has, and sway (metres) moves each
    tier's centre off the trunk a little, so the stack is not a perfect spinning top."""
    if p.get("form", "tiers") == "pine":
        return scots_pine(model, p)
    rng = model.rng
    height = p["height"]
    model.segment("bark", (0, 0, -0.2), (0, 0, height * 0.9), p["trunk_radius"], 0.03, sides=10)
    model.segment("bark", (0, 0, -0.2), (0, 0, 0.35), p["trunk_radius"] * 1.4,
                  p["trunk_radius"], sides=10)

    tiers = int(p["tiers"])
    bottom, top = p["first_tier"], height - 0.5
    spacing = (top - bottom) / tiers
    for i in range(tiers + 1):
        t = i / tiers
        z = bottom + (top - bottom) * t ** 0.92
        last = i == tiers
        radius = (p["base_radius"] + (p["top_radius"] - p["base_radius"]) * t) * (0.6 if last else 1)
        rise = spacing * (2.2 if last else 1.7)
        droop = p["droop"] * (1 - 0.6 * t)
        spikes = max(7, int(round(radius * p.get("spikes_per_m", 7))))
        turn = rng.uniform(0, math.tau)
        fringe = p.get("fringe", 0) * (1 - 0.5 * t)
        sway = p.get("sway", 0) * (1 - t)
        ox, oy = (rng.uniform(-sway, sway), rng.uniform(-sway, sway)) if sway else (0, 0)
        # Vertex 0 is the apex, 1 the underside's centre, then inner and outer rings (and,
        # with a fringe, a ring of branchlet tips hanging below the outer one).
        verts = [(ox * 0.3, oy * 0.3, z + rise), (ox, oy, z + droop * 0.3)]
        inner, outer, hang = [], [], []
        for k in range(spikes):
            angle = turn + k * math.tau / spikes
            jag = 1 + p["ragged"] * (rng.uniform(-1, 1) if k % 2 else rng.uniform(0, 0.6))
            r = radius * jag
            ca, sa = math.cos(angle), math.sin(angle)
            inner.append(len(verts))
            verts.append((ox + ca * r * 0.55, oy + sa * r * 0.55, z + rise * 0.3))
            outer.append(len(verts))
            zo = z - droop * rng.uniform(0.7, 1.2)
            verts.append((ox + ca * r, oy + sa * r, zo))
            if fringe:
                hang.append(len(verts))
                down = fringe * (rng.uniform(0.5, 1.2) if k % 2 else rng.uniform(0.2, 0.6))
                verts.append((ox + ca * r * 0.93, oy + sa * r * 0.93, zo - down))
        faces = []
        for k in range(spikes):
            n = (k + 1) % spikes
            faces.append((0, inner[k], inner[n]))
            faces.append((inner[k], outer[k], outer[n], inner[n]))
            if fringe:
                faces.append((outer[k], hang[k], hang[n], outer[n]))
                faces.append((1, hang[n], hang[k]))
            else:
                faces.append((1, outer[n], outer[k]))
        if i >= int(p.get("bare_tiers", 0)):
            model.add("needles", verts, faces, smooth=True)
    from kit.landscape.woodland import trunk_scars
    trunk_scars(model, p, [(Vector((0, 0, 0)), Vector((0, 0, height * 0.9)), p["trunk_radius"], 0.03)])


def scots_pine(model, p):
    """A Scots pine: a tall trunk, bare for most of its height, that leans and kinks a little
    on the way up; crooked boughs from its upper part, each ending in a flat, lumpy pad of
    needles, the pads largest low in the crown and small at its top, under a rounded head.

    Parameters: height, trunk_radius, crown_from (share of the height where the boughs
    begin), boughs, pad_radius, lean (metres the top stands off the foot); bare_tiers
    leaves that many of the lowest pads off (gathered), scars blazes the trunk."""
    rng = model.rng
    height = p["height"]
    r0 = p["trunk_radius"]
    lean = p.get("lean", 0.3)
    way = rng.uniform(0, math.tau)
    # The trunk in four kinked lengths, tapering.
    joints = [Vector((0, 0, -0.2))]
    for k in range(1, 5):
        t = k / 4
        kink = rng.uniform(-0.08, 0.08) * height * 0.1
        joints.append(Vector((math.cos(way) * lean * t ** 1.5 + kink, math.sin(way) * lean * t ** 1.5 - kink,
                              height * 0.93 * t)))
    radii = [r0 * (1 - 0.8 * k / 4) for k in range(5)]
    for k in range(4):
        model.segment("bark", joints[k], joints[k + 1], radii[k], radii[k + 1], sides=10)
    model.segment("bark", (0, 0, -0.2), (0, 0, 0.35), r0 * 1.45, r0, sides=10)

    def trunk_at(z):
        z = max(0.0, min(z, joints[-1].z))
        for k in range(4):
            if joints[k + 1].z >= z:
                t = (z - joints[k].z) / max(joints[k + 1].z - joints[k].z, 1e-6)
                return joints[k].lerp(joints[k + 1], t), radii[k] + (radii[k + 1] - radii[k]) * t
        return joints[-1], radii[-1]

    lo = height * p.get("crown_from", 0.55)
    hi = height * 0.9
    boughs = int(p.get("boughs", 7))
    pad = p.get("pad_radius", 0.8)
    bare = int(p.get("bare_tiers", 0))
    turn = rng.uniform(0, math.tau)
    pads = []
    for i in range(boughs):
        t = i / max(boughs - 1, 1)
        z = lo + (hi - lo) * t + rng.uniform(-0.15, 0.15)
        root, rr = trunk_at(z)
        around = turn + i * 2.4 + rng.uniform(-0.4, 0.4)   # the golden angle, roughly
        reach = pad * (1.6 - 0.9 * t) * rng.uniform(0.8, 1.15)
        rise = rng.uniform(0.15, 0.45)
        elbow = root + Vector((math.cos(around) * reach * 0.55, math.sin(around) * reach * 0.55, reach * rise * 0.4))
        end = root + Vector((math.cos(around + rng.uniform(-0.4, 0.4)) * reach, math.sin(around + rng.uniform(-0.4, 0.4)) * reach,
                             reach * rise))
        size = pad * (1.05 - 0.5 * t) * rng.uniform(0.85, 1.15)
        pads.append((i, root, elbow, end, rr, size, rng.uniform(0, 1)))
    for i, root, elbow, end, rr, size, seed in pads:
        if i < bare:
            # Gathered: the bough stays, bare, with its stub of needles gone.
            model.segment("bark", root, elbow, rr * 0.45, rr * 0.3, sides=6)
            model.segment("bark", elbow, end, rr * 0.3, rr * 0.15, sides=6)
            continue
        model.segment("bark", root, elbow, rr * 0.45, rr * 0.3, sides=6)
        model.segment("bark", elbow, end, rr * 0.3, rr * 0.18, sides=6)
        # The pad: a flat main clump with two or three smaller lumps round it, so its
        # outline is ragged and its top uneven.
        centre = end + Vector((0, 0, size * 0.12))
        model.blob("needles", centre, size, scale=(1.0, 1.0, 0.42), rough=0.3, frequency=2.6 / size, subdivisions=3)
        for k in range(2 + int(seed * 2)):
            a = seed * math.tau + k * 2.1
            off = Vector((math.cos(a) * size * 0.7, math.sin(a) * size * 0.7, -size * 0.08 + k * 0.04))
            model.blob("needles", centre + off, size * 0.55, scale=(1.0, 1.0, 0.5), rough=0.3,
                       frequency=2.6 / size, subdivisions=2)
    # The head: a rounded clump at the top of the trunk.
    top = joints[-1]
    model.blob("needles", top + Vector((0, 0, pad * 0.2)), pad * 0.6, scale=(1.0, 1.0, 0.7), rough=0.3,
               frequency=2.6 / pad, subdivisions=3)
    from kit.landscape.woodland import trunk_scars
    trunk_scars(model, p, [(joints[0], joints[2], radii[0], radii[2])])
