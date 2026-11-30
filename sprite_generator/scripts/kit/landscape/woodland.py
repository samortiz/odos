"""Woodland: species trees, dead wood, stumps, sapling clumps, fallen logs, and shrubs.

Generators and their roles (optional roles appear only when the parameter that makes them is
above zero, so a design maps just the roles it uses):

  tree           bark, leaves; mark (marks > 0 or dark_base > 0: birch bark), fruit (fruit > 0)
                 Option crown: round, cone, column, vase, spread, weeping, or bare (no leaves).
                 weeping hangs whips (curved strands of leaves) from the crown: whips,
                 whip_radius, and hang_to (the height their tips reach).
  dead_conifer   bark: a dead spruce or pine, whorls of short drooping stubs
  broken_trunk   bark, cut; mark (marks > 0): a snapped dead trunk with a jagged top
  stump          bark, cut; moss (moss > 0). Option kind: cut or broken.
  sapling_clump  a few young trees; roles as tree (option kind broadleaf) or conifer
                 (option kind conifer: bark, needles)
  log            bark, cut; moss, earth (root_plate > 0), mark, leaves (leaf_clumps > 0):
                 a fallen trunk along x, from a short log to a whole wind-thrown tree
                 (root_plate, branches forking branch_levels times along the last
                 branch_spread of the trunk, taper, and leaf_clumps of leaf_size at a
                 leaf_chance share of the branch ends)
  deadfall       bark: fallen branches and sticks lying on the ground
  canes          bark, leaves; fruit: arching canes (bramble, wild rose)
  shrub          bark, leaves; fruit. Option form: mound, vase, or spread.

What foraging takes (the game's "picked" state of a plant: a [states.picked] table of
overrides in the design, the same seed with only those changed):
  fruit = 0      no berries, blossom or nuts (tree, shrub, canes; broadleaf_tree in flora)
  strip          share of the leaf clumps picked off, 0 to 1 (shrub, canes)
  scars          pale blazes where bark was peeled or a tap cut, role scar, between
                 scar_from and scar_to metres up the trunk (tree; conifer in flora);
                 scar_band = 1 peels a band right round instead (birch bark)
  fungi          bracket fungi on dead wood, role fungus, fungus_size across (tree,
                 broken_trunk, dead_conifer, stump, log; snag in waterside); 0 once cut away
Scars, fungi and stripping draw from a random stream of their own (side_rng), so adding or
removing them never moves anything else in the model.

Sizes are in metres. Thin parts stay at least about 1.5 cm across, or the pixel vote drops them.
"""
import math
import random

from mathutils import Vector

from kit.landscape import generator
from kit.landscape import flora

TAU = math.tau


def tilt(lean, toward):
    """A unit vector leaning lean radians from straight up, toward a compass angle."""
    return Vector((math.sin(lean) * math.cos(toward), math.sin(lean) * math.sin(toward),
                   math.cos(lean)))


def gauss_dir(rng):
    return Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized()


def grow_branch(model, start, around, rise, length, r, levels, ends, spread=0.8, climb=(0.1, 0.5)):
    """A branch, and levels more generations of two twigs from its end."""
    rng = model.rng
    end = start + model.direction(around, rise) * length
    model.segment("bark", start, end, r, max(r * 0.55, 0.012), sides=6 if r < 0.05 else 8)
    ends.append(end)
    if levels > 0:
        for _ in range(2):
            grow_branch(model, end, around + rng.uniform(-spread, spread),
                        rise + rng.uniform(*climb), length * rng.uniform(0.45, 0.65),
                        max(r * 0.5, 0.012), levels - 1, ends, spread, climb)
    return end


def bark_marks(model, start, end, r0, r1, count):
    """Dark horizontal dashes on a trunk's surface (birch)."""
    rng = model.rng
    start, end = Vector(start), Vector(end)
    axis = end - start
    d = axis.normalized()
    side = d.cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
    other = d.cross(side)
    for _ in range(count):
        t = rng.uniform(0.04, 0.96)
        r = r0 + (r1 - r0) * t
        a = rng.uniform(0, TAU)
        out = side * math.cos(a) + other * math.sin(a)
        centre = start + axis * t + out * r * 0.82
        model.blob("mark", centre, max(r * rng.uniform(0.45, 0.85), 0.03), scale=(1, 1, 0.3),
                   rough=0.2, subdivisions=1, smooth=False)


def side_rng(model, tag):
    """A random stream apart from the model's own, fixed to the seed: for marks laid on top
    of a model (scars, fungi, stripped clumps), so a state that adds or removes them leaves
    everything else where it was."""
    return random.Random(f"{tag}:{model.offset.x:.6f}:{model.offset.y:.6f}")


def span_basis(start, end):
    """A trunk span's axis, and two unit vectors across it (the second as near up as can be)."""
    start, end = Vector(start), Vector(end)
    d = (end - start).normalized()
    side = d.cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
    other = side.cross(d).normalized()
    if other.z < 0:
        other = -other
    return start, end, d, side, other


def trunk_scars(model, p, spans):
    """Pale blazes on a trunk where bark was peeled or a tap cut for sap or resin: flat,
    upright patches standing a little proud of the bark, spread round the trunk so one shows
    from any side. spans: (start, end, r_start, r_end) of the trunks, main one first."""
    count = int(p.get("scars", 0))
    if not count or not spans:
        return
    rng = side_rng(model, "scar")
    lo, hi = p.get("scar_from", 0.45), p.get("scar_to", 1.4)
    turn = rng.uniform(0, TAU)
    for k in range(count):
        start, end, r0, r1 = spans[k % len(spans)]   # round the stems of a clump
        start, end, d, side, other = span_basis(start, end)
        length = (end - start).length
        z = min(rng.uniform(lo, hi), length * 0.85)
        t = z / max(length, 1e-3)
        r = r0 + (r1 - r0) * t
        a = turn + k * TAU / count + rng.uniform(-0.35, 0.35)
        out = side * math.cos(a) + other * math.sin(a)
        out = (out - d * out.dot(d)).normalized()
        across = d.cross(out).normalized()
        tall = min(0.5, max(0.18, rng.uniform(1.8, 2.6) * r))
        if p.get("scar_band", 0):
            # A band of outer bark peeled right round (birch): it shows from every side.
            model.segment("scar", start + d * z, start + d * (z + tall), r * 1.07, r * 1.05, sides=10)
            continue
        model.box("scar", start + d * z + out * r * 0.9, (max(r * 0.4, 0.03), max(r * 1.1, 0.05), tall),
                  ux=out, uy=across)


def brackets(model, p, spans, t_range=(0.1, 0.9)):
    """Bracket fungi on dead wood: shelves of one to three flat lobes stacked down the bark,
    on a trunk's sides or a log's flanks and back (never underneath). spans as trunk_scars."""
    count = int(p.get("fungi", 0))
    if not count or not spans:
        return
    rng = side_rng(model, "fungus")
    size = p.get("fungus_size", 0.12)
    weights = [(Vector(e) - Vector(s)).length for s, e, _, _ in spans]
    for _ in range(count):
        start, end, r0, r1 = rng.choices(spans, weights=weights)[0]
        start, end, d, side, other = span_basis(start, end)
        t = rng.uniform(*t_range)
        r = r0 + (r1 - r0) * t
        if abs(d.z) < 0.5:                           # lying down: the flanks and the back
            a = rng.choice((-1, 1)) * rng.uniform(0.0, 1.35)
            out = side * math.cos(a) * (1 if a >= 0 else -1) + other * abs(math.sin(a))
        else:                                        # standing: any way round
            a = rng.uniform(0, TAU)
            out = side * math.cos(a) + other * math.sin(a)
            out = (out - d * out.dot(d)).normalized()
        foot = start + (end - start) * t
        s = size * rng.uniform(0.75, 1.2)
        for i in range(rng.randint(1, 3)):
            si = s * (1 - 0.2 * i)
            c = foot + out * (r + si * 0.3) + Vector((rng.uniform(-0.02, 0.02), rng.uniform(-0.02, 0.02), -i * s * 0.55))
            model.blob("fungus", c, si, scale=(1, 1, 0.36), rough=0.22, frequency=2.0 / si,
                       subdivisions=2)


def add_fruit(model, p, clumps, centre, top_only=False):
    """Berries or blossom on the outside of the leaf clumps."""
    rng = model.rng
    count = int(p.get("fruit", 0))
    if not count or not clumps:
        return
    size = p.get("fruit_size", 0.07)
    flat = p.get("fruit_flat", 1.0)
    pool = clumps
    if top_only:
        pool = sorted(clumps, key=lambda c: -c[0].z)[:max(3, len(clumps) // 2)]
    for _ in range(count):
        c, s = rng.choice(pool)
        out = c - centre
        out.z = 0
        way = gauss_dir(rng)
        way.z = abs(way.z) * (1.6 if top_only else 0.6) + 0.15
        if out.length > 1e-3:
            way += out.normalized() * (0.4 if top_only else 1.0)
        way.normalize()
        model.blob("fruit", c + way * s * 0.98, size * rng.uniform(0.8, 1.25),
                   scale=(1, 1, flat), rough=0.25, subdivisions=1, smooth=False)


# ---- trees -----------------------------------------------------------------------------------

def profile(shape, t):
    """How wide the crown is at relative height t (-1 bottom, 1 top), as a fraction."""
    u = (t + 1) / 2
    if shape == "cone":
        return 1.0 - 0.78 * u
    if shape == "vase":
        return 0.45 + 0.55 * u
    if shape == "column":
        return 1.0 - 0.35 * abs(t)
    return 1.0


def grow_stem(model, p, base, lean_to, lean, scale, clumps, trunks=None):
    rng = model.rng
    shape = p.get("crown", "round")
    h = p["height"] * scale
    th = p["trunk_height"] * scale
    tr = p["trunk_radius"] * (0.7 + 0.3 * scale)
    up = tilt(lean, lean_to)
    fork = base + up * th

    model.segment("bark", base + Vector((0, 0, -0.2)), base + Vector((0, 0, 0.3)),
                  tr * 1.3, tr * 0.9, sides=10)  # root flare
    gnarl = p.get("gnarl", 0.0)
    if gnarl:
        bend = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), 0)).normalized() * gnarl
        mid = base + up * th * 0.5 + bend
        model.segment("bark", base, mid, tr, tr * 0.9, sides=10)
        model.segment("bark", mid, fork, tr * 0.9, tr * 0.78, sides=10)
    else:
        model.segment("bark", base, fork, tr, tr * 0.78, sides=10)
    if trunks is not None:
        trunks.append((Vector(base), Vector(fork), tr, tr * 0.78))
    if p.get("dark_base", 0) > 0:
        model.segment("mark", base + Vector((0, 0, -0.1)), base + up * p["dark_base"] * scale,
                      tr * 1.12, tr * 1.03, sides=10)
    if p.get("marks", 0) > 0:
        bark_marks(model, base + up * 0.3, fork, tr, tr * 0.78, int(p["marks"] * scale))

    ends = []
    tall = shape in ("cone", "column")
    leader_len = (h - th) * (0.85 if tall else 0.55)
    leader_dir = tilt(lean * 0.5, lean_to)
    if shape != "spread":
        top = fork + leader_dir * leader_len
        model.segment("bark", fork, top, tr * 0.6, tr * 0.2, sides=8)
        ends.append(top)
        if p.get("marks", 0) > 0:
            bark_marks(model, fork, top, tr * 0.6, tr * 0.25, int(p["marks"] * scale * 0.5))

    limbs = int(p["limbs"])
    levels = int(p.get("twig_levels", 1))
    start = rng.uniform(0, TAU)
    rise0 = math.radians(p["limb_rise_deg"])
    for i in range(limbs):
        around = start + i * TAU / limbs + rng.uniform(-0.35, 0.35)
        rise = rise0 * rng.uniform(0.85, 1.15)
        at = fork + leader_dir * leader_len * rng.uniform(0.0, 0.7) if tall else fork
        length = p["limb_length"] * scale * rng.uniform(0.8, 1.1)
        if tall:
            length *= 1 - 0.5 * (at.z - fork.z) / max(leader_len, 0.1)
        # A willow's limbs are slender: its weight is in the hanging whips.
        grow_branch(model, at, around, rise, length, tr * (0.3 if shape == "weeping" else 0.55), levels, ends)

    if shape == "bare":
        return

    crown_bottom = p.get("crown_base", p["trunk_height"] + 0.2) * scale
    half = (h - crown_bottom) / 2
    centre = Vector((fork.x, fork.y, crown_bottom + half))
    radius = p["crown_radius"] * scale
    clump = p["clump_radius"] * (0.75 + 0.25 * scale)
    flat = p.get("clump_flat", 0.78)

    def add_clump(c, size, squash=flat):
        model.blob("leaves", c, size, scale=(1.0, 1.0, squash), rough=p.get("leaf_rough", 0.22),
                   frequency=2.2 / size, subdivisions=3)
        clumps.append((Vector(c), size))

    for end in ends:
        add_clump(end + Vector((0, 0, clump * 0.35)), clump * rng.uniform(0.8, 1.05))
    count = int(p["clumps"] * (0.45 + 0.55 * scale))
    for _ in range(count):
        way = gauss_dir(rng)
        depth = rng.uniform(0.55, 1.0)
        f = profile(shape, way.z * depth)
        c = centre + Vector((way.x * (radius - clump) * depth * f,
                             way.y * (radius - clump) * depth * f,
                             way.z * (half - clump * 0.5) * depth))
        add_clump(c, clump * rng.uniform(0.85, 1.15))

    if shape == "weeping":
        weeping_whips(model, p, centre, half, radius, scale)


def weeping_whips(model, p, centre, half, radius, scale):
    """A willow's curtain: many thin whips, each a smooth curve that rises a little out of
    the crown, arches over, and falls nearly to the ground, thinning toward its tip. Drawn
    as chains of short leafy segments, so they read as fine hanging lines, not lumps."""
    rng = model.rng
    whips = int(p.get("whips", 48) * (0.5 + 0.5 * scale))
    drop_to = p.get("hang_to", 0.4)
    thick = p.get("whip_radius", 0.04)
    for k in range(whips):
        a = k * TAU / whips + rng.uniform(-0.12, 0.12)
        out = Vector((math.cos(a), math.sin(a), 0))
        start = centre + out * radius * rng.uniform(0.15, 0.5) + Vector((0, 0, half * rng.uniform(0.0, 0.7)))
        apex = (start + out * radius * rng.uniform(0.35, 0.6)
                + Vector((0, 0, half * rng.uniform(0.15, 0.4))))
        tip = (centre + out * radius * rng.uniform(0.85, 1.08)
               + Vector((rng.uniform(-0.1, 0.1), rng.uniform(-0.1, 0.1), 0)))
        tip.z = drop_to + rng.uniform(0.0, 0.9)
        # A cubic curve: up and out to the apex, then hanging straight down to the tip.
        c1 = start + (apex - start) * 0.7
        c2 = Vector((tip.x, tip.y, apex.z - (apex.z - tip.z) * 0.15))
        steps = 9
        points = []
        for i in range(steps + 1):
            t = i / steps
            u = 1 - t
            q = (start * u ** 3 + c1 * 3 * u * u * t + c2 * 3 * u * t * t + tip * t ** 3)
            points.append(q)
        for i in range(steps):
            t = i / steps
            r0 = thick * (1.0 - 0.45 * t)
            r1 = thick * (1.0 - 0.45 * (t + 1 / steps))
            model.segment("leaves", points[i], points[i + 1], max(r0, 0.02), max(r1, 0.018), sides=6)


@generator("tree")
def tree(model, p):
    """A broadleaf tree of one or more stems; the crown option gives the species its shape."""
    rng = model.rng
    stems = int(p.get("stems", 1))
    clumps = []
    trunks = []
    for s in range(stems):
        if stems == 1:
            base, lean_to = Vector((0, 0, 0)), rng.uniform(0, TAU)
            lean, scale = math.radians(p["lean_deg"]), 1.0
        else:
            around = s * TAU / stems + rng.uniform(-0.4, 0.4)
            reach = p.get("stem_spread", 0.15) * rng.uniform(0.5, 1.0)
            base = Vector((math.cos(around) * reach, math.sin(around) * reach, 0))
            lean_to = around + rng.uniform(-0.3, 0.3)
            lean = math.radians(p.get("stem_splay_deg", 12)) * rng.uniform(0.6, 1.2)
            scale = 1.0 if s == 0 else rng.uniform(0.7, 0.98)
        grow_stem(model, p, base, lean_to, lean, scale, clumps, trunks)
    if clumps:
        centre = sum((c for c, _ in clumps), Vector()) / len(clumps)
        add_fruit(model, p, clumps, centre, top_only=bool(p.get("fruit_top", 0)))
    trunk_scars(model, p, trunks)
    brackets(model, p, trunks, (0.12, 0.8))


@generator("dead_conifer")
def dead_conifer(model, p):
    """A dead conifer: a straight grey trunk with whorls of short drooping stubs."""
    rng = model.rng
    h, tr = p["height"], p["trunk_radius"]
    up = tilt(math.radians(p.get("lean_deg", 2)), rng.uniform(0, TAU))
    top = up * h
    model.segment("bark", (0, 0, -0.2), (0, 0, 0.3), tr * 1.4, tr, sides=10)
    model.segment("bark", (0, 0, 0), top, tr, max(tr * 0.2, 0.02), sides=10)
    whorls = int(p["whorls"])
    first = p["first_whorl"]
    for i in range(whorls):
        t = i / max(whorls - 1, 1)
        z = first + (h * 0.92 - first) * t
        at = up * z
        n = rng.randint(3, 5)
        turn = rng.uniform(0, TAU)
        for k in range(n):
            if rng.random() < 0.3:
                continue
            length = p["stub_length"] * (1 - 0.7 * t) * rng.uniform(0.35, 1.1)
            way = model.direction(turn + k * TAU / n + rng.uniform(-0.3, 0.3),
                                  math.radians(rng.uniform(-30, 8)))
            r = max(tr * 0.2 * (1 - 0.5 * t), 0.014)
            model.segment("bark", at, at + way * length, r, 0.01, sides=5)
    brackets(model, p, [(Vector((0, 0, 0)), top, tr, max(tr * 0.2, 0.02))], (0.06, 0.45))


def jagged_top(model, top, d, r, spikes, reach):
    rng = model.rng
    side = d.cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
    other = d.cross(side)
    for k in range(spikes):
        a = k * TAU / spikes + rng.uniform(-0.3, 0.3)
        out = side * math.cos(a) + other * math.sin(a)
        foot = top - d * 0.04 + out * r * 0.55
        tip = top + d * reach * rng.uniform(0.2, 1.0) + out * r * rng.uniform(0.1, 0.5)
        model.segment("bark", foot, tip, r * 0.42, 0.01, sides=5)
    model.segment("cut", top - d * 0.06, top - d * 0.01, r * 0.92, r * 0.85, sides=10)


@generator("broken_trunk")
def broken_trunk(model, p):
    """A dead tree snapped off part way up: a jagged top and a few broken limbs."""
    rng = model.rng
    tr = p["trunk_radius"]
    up = tilt(math.radians(p["lean_deg"]), rng.uniform(0, TAU))
    top = up * p["height"]
    model.segment("bark", (0, 0, -0.2), (0, 0, 0.3), tr * 1.35, tr * 0.9, sides=10)
    model.segment("bark", (0, 0, 0), top, tr, tr * 0.8, sides=10)
    if p.get("marks", 0) > 0:
        bark_marks(model, up * 0.25, top, tr, tr * 0.8, int(p["marks"]))
    if p.get("dark_base", 0) > 0:
        model.segment("mark", (0, 0, -0.1), up * p["dark_base"], tr * 1.12, tr * 1.03, sides=10)
    jagged_top(model, top, up, tr * 0.8, rng.randint(4, 6), tr * 2.2)
    ends = []
    for _ in range(int(p["limbs"])):
        at = top * rng.uniform(0.4, 0.92)
        grow_branch(model, at, rng.uniform(0, TAU), math.radians(rng.uniform(10, 55)),
                    p["limb_length"] * rng.uniform(0.4, 1.0), max(tr * 0.35, 0.02), 0, ends)
    brackets(model, p, [(Vector((0, 0, 0)), top, tr, tr * 0.8)], (0.12, 0.85))


@generator("stump")
def stump(model, p):
    """A stump with spreading roots: sawn flat, or broken off jagged."""
    rng = model.rng
    r, h = p["radius"], p["height"]
    kind = p.get("kind", "cut")
    model.segment("bark", (0, 0, -0.15), (0, 0, h), r * 1.18, r, sides=14)
    if kind == "cut":
        model.segment("cut", (0, 0, h - 0.02), (0, 0, h + 0.012), r * 0.93, r * 0.93, sides=14)
    else:
        jagged_top(model, Vector((0, 0, h)), Vector((0, 0, 1)), r, rng.randint(5, 7), h * 0.9 + 0.1)
    roots = int(p["roots"])
    turn = rng.uniform(0, TAU)
    for k in range(roots):
        a = turn + k * TAU / roots + rng.uniform(-0.3, 0.3)
        out = Vector((math.cos(a), math.sin(a), 0))
        reach = r * rng.uniform(0.6, 1.4)
        model.segment("bark", out * r * 0.6 + Vector((0, 0, h * 0.35)),
                      out * (r + reach) + Vector((0, 0, -0.06)), r * 0.38, r * 0.1, sides=6)
    for _ in range(int(p.get("moss", 0))):
        a = rng.uniform(0, TAU)
        d = r * rng.uniform(0.6, 1.0)
        z = h * rng.uniform(0.55, 1.0) if kind == "cut" else h * rng.uniform(0.2, 0.9)
        model.blob("moss", (math.cos(a) * d, math.sin(a) * d, z), r * rng.uniform(0.35, 0.55),
                   scale=(1, 1, 0.45), rough=0.3, subdivisions=2)
    brackets(model, p, [(Vector((0, 0, 0)), Vector((0, 0, h)), r * 1.05, r)], (0.2, 0.8))


@generator("sapling_clump")
def sapling_clump(model, p):
    """A few young trees growing close together, of one kind (broadleaf or conifer)."""
    rng = model.rng
    count = int(p["count"])
    kind = p.get("kind", "broadleaf")
    for i in range(count):
        a = i * TAU / count + rng.uniform(-0.5, 0.5)
        d = 0 if i == 0 else p["spread"] * rng.uniform(0.45, 1.0)
        offset = (math.cos(a) * d, math.sin(a) * d)
        sub = dict(p)
        s = 1.0 if i == 0 else rng.uniform(0.55, 0.95)
        for key in ("height", "trunk_height", "crown_radius", "limb_length", "first_tier",
                    "base_radius", "crown_base"):
            if key in sub:
                sub[key] = sub[key] * s
        if "trunk_radius" in sub:
            sub["trunk_radius"] = max(sub["trunk_radius"] * (0.6 + 0.4 * s), 0.035)
        marks = {role: len(part.verts) for role, part in model.parts.items()}
        if kind == "conifer":
            flora.conifer(model, sub)
        else:
            tree(model, sub)
        for role, part in model.parts.items():
            first = marks.get(role, 0)
            part.verts[first:] = [(x + offset[0], y + offset[1], z) for x, y, z in part.verts[first:]]


# ---- dead wood on the ground ----------------------------------------------------------------

@generator("log")
def log(model, p):
    """A fallen trunk lying along x, slightly bent, with branch stubs, sawn or broken ends,
    moss on its back, and optionally its root plate torn up at one end. With root_plate and
    branches it is a whole fallen tree: the branches spread from the last branch_spread of
    the trunk, fork branch_levels times, and may keep leaf_clumps of dead leaves."""
    rng = model.rng
    length, r = p["length"], p["radius"]
    sink = p.get("sink", 0.03)
    bend = p.get("bend", 0.15) * rng.uniform(-1, 1)
    taper = p.get("taper", 0.25)
    n = max(4, round(length / 1.3))
    pts, radii = [], []
    for i in range(n + 1):
        t = i / n
        radii.append(r * (1 - taper * t))
        # The trunk lies on the ground along its length, so its centre drops as it thins.
        pts.append(Vector((-length / 2 + length * t, bend * math.sin(math.pi * t),
                           min(r * (1 - 0.2 * t), radii[-1] * 1.05) - sink)))
    for i in range(n):
        model.segment("bark", pts[i], pts[i + 1], radii[i], radii[i + 1], sides=11)
    if p.get("marks", 0) > 0:
        for i in range(n):
            bark_marks(model, pts[i], pts[i + 1], radii[i], radii[i + 1], int(p["marks"] / n))
    head, tail = pts[0], pts[-1]
    axis0 = (pts[1] - pts[0]).normalized()
    axis1 = (pts[-1] - pts[-2]).normalized()
    plate = p.get("root_plate", 0) > 0
    if not plate:
        model.segment("cut", head - axis0 * 0.012, head + axis0 * 0.01, radii[0] * 0.92,
                      radii[0] * 0.92, sides=11)
    if p.get("broken_end", 0) > 0:
        jagged_top(model, tail, axis1, radii[-1], rng.randint(4, 6), radii[-1] * 2.5)
    else:
        model.segment("cut", tail - axis1 * 0.01, tail + axis1 * 0.012, radii[-1] * 0.92,
                      radii[-1] * 0.92, sides=11)

    ends = []
    for _ in range(int(p.get("stubs", 0))):
        t = rng.uniform(0.15, 0.95)
        i = min(int(t * n), n - 1)
        at = pts[i].lerp(pts[i + 1], t * n - i)
        a = rng.uniform(0.15, math.pi - 0.15)        # the upper half, around the log
        way = Vector((rng.uniform(0.1, 0.6), math.cos(a), math.sin(a))).normalized()
        length_b = p.get("stub_length", 0.35) * rng.uniform(0.4, 1.0)
        start = at + way * radii[i] * 0.6
        model.segment("bark", start, start + way * length_b, radii[i] * 0.3,
                      max(radii[i] * 0.15, 0.012), sides=6)
    spread = p.get("branch_spread", 0.0)
    levels = int(p.get("branch_levels", 1))
    count = int(p.get("branches", 0))
    for k in range(count):
        if spread > 0:
            # Spread along the crown end, alternating sides, the inner ones longest.
            t = 1.0 - spread * (k + rng.uniform(0.2, 0.8)) / count
            i = min(int(t * n), n - 1)
            at = pts[i].lerp(pts[i + 1], t * n - i)
            side = 1 if k % 2 else -1
            a = side * rng.uniform(0.35, 1.25)
            reach = p.get("branch_length", 1.0) * rng.uniform(0.7, 1.0) * (0.6 + 0.4 * (1 - t) / spread)
            r_b = radii[i] * rng.uniform(0.35, 0.5)
        else:
            at, a = tail - axis1 * 0.2, rng.uniform(-1.2, 1.2)
            reach = p.get("branch_length", 1.0) * rng.uniform(0.6, 1.0)
            r_b = radii[-1] * 0.45
        grow_branch(model, at, a, math.radians(rng.uniform(5, 35)), reach, r_b, levels,
                    ends, climb=(-0.2, 0.2))
    if spread > 0:
        # The crown's own leader, carrying on past the top of the trunk.
        grow_branch(model, tail, rng.uniform(-0.2, 0.2), math.radians(rng.uniform(2, 12)),
                    p.get("branch_length", 1.0) * 0.8, radii[-1] * 0.9, levels, ends,
                    climb=(-0.15, 0.15))
    for end in ends:
        if rng.random() >= p.get("leaf_chance", 1.0):
            continue
        for _ in range(int(p.get("leaf_clumps", 0))):
            size = p.get("leaf_size", 0.3) * rng.uniform(0.7, 1.2)
            at = end + gauss_dir(rng) * size * 0.6
            at.z = max(at.z, size * 0.4)
            model.blob("leaves", at, size, scale=(1, 1, 0.7), rough=0.3, frequency=2.4 / size,
                       subdivisions=2)

    for _ in range(int(p.get("moss", 0))):
        t = rng.uniform(0.05, 0.9)
        i = min(int(t * n), n - 1)
        at = pts[i].lerp(pts[i + 1], t * n - i)
        rr = radii[i]
        a = rng.uniform(-0.9, 0.9)
        pos = at + Vector((0, math.sin(a) * rr * 0.75, math.cos(a) * rr * 0.75))
        model.blob("moss", pos, rr * rng.uniform(0.5, 0.8), scale=(1.8, 1.0, 0.45), rough=0.3,
                   subdivisions=2)
    brackets(model, p, [(pts[i], pts[i + 1], radii[i], radii[i + 1]) for i in range(n)], (0.05, 0.95))

    if plate:
        pr = r * p["root_plate"]
        centre = head + Vector((-0.12, 0, pr * 0.72 - r))
        model.blob("earth", centre, pr * 0.85, scale=(0.3, 1.0, 0.9), rough=0.45,
                   frequency=3.5 / pr, subdivisions=3)
        for k in range(12):
            a = k * TAU / 12 + rng.uniform(-0.2, 0.2)
            out = Vector((0, math.cos(a), math.sin(a)))
            start = head + Vector((0.05, 0, 0))
            mid = centre + out * pr * rng.uniform(0.5, 0.75) + Vector((rng.uniform(0.0, 0.1), 0, 0))
            end = centre + out * pr * rng.uniform(0.95, 1.35) + Vector((rng.uniform(-0.2, 0.15), 0, 0))
            if end.z < 0.02:
                end.z = 0.02
            model.segment("bark", start, mid, r * 0.4, r * 0.22, sides=6)
            model.segment("bark", mid, end, r * 0.22, 0.015, sides=5)


@generator("deadfall")
def deadfall(model, p):
    """Fallen branches and sticks lying on the ground, forked and crossing."""
    rng = model.rng
    for k in range(int(p["sticks"])):
        a = rng.uniform(0, TAU)
        d = p["spread"] * math.sqrt(rng.random())
        r = p["radius"] * (1.0 if k == 0 else rng.uniform(0.45, 0.8))
        start = Vector((math.cos(a) * d, math.sin(a) * d, r * 0.8))
        length = p["length"] * (1.0 if k == 0 else rng.uniform(0.3, 0.7))
        levels = int(p.get("fork_levels", 1)) if k == 0 else rng.randint(0, 1)
        grow_branch(model, start, rng.uniform(0, TAU), math.radians(rng.uniform(-2, 6)), length,
                    r, levels, [], spread=0.7, climb=(-0.04, 0.12))


# ---- shrubs ---------------------------------------------------------------------------------

@generator("canes")
def canes(model, p):
    """Long canes arching out from a heaped middle, leafy along their length (bramble, rose)."""
    rng = model.rng
    h, reach = p["height"], p["radius"]
    clumps = []
    strip, picker = p.get("strip", 0.0), side_rng(model, "strip")

    def add_clump(c, size):
        if picker.random() < strip:
            return                                   # picked off
        model.blob("leaves", c, size, scale=(1, 1, 0.8), rough=0.26, frequency=2.4 / size,
                   subdivisions=2)
        clumps.append((Vector(c), size))

    for _ in range(int(p["mound"])):
        a = rng.uniform(0, TAU)
        d = reach * 0.35 * math.sqrt(rng.random())
        size = p["clump_radius"] * rng.uniform(1.0, 1.35)
        add_clump((math.cos(a) * d, math.sin(a) * d, max(size * 0.7, h * rng.uniform(0.35, 0.7))), size)
    for k in range(int(p["canes"])):
        a = k * TAU / p["canes"] + rng.uniform(-0.4, 0.4)
        out = Vector((math.cos(a), math.sin(a), 0))
        length = reach * rng.uniform(0.75, 1.1)
        top = h * rng.uniform(0.75, 1.15)
        prev = out * 0.08
        steps = 5
        for j in range(1, steps + 1):
            t = j / steps
            pt = out * (0.08 + length * t) + Vector((0, 0, top * math.sin(math.pi * t * 0.82)))
            model.segment("bark", prev, pt, 0.022, 0.017, sides=5)
            if j >= 2:
                add_clump(pt + Vector((0, 0, p["clump_radius"] * 0.2)),
                          p["clump_radius"] * rng.uniform(0.6, 0.9))
            prev = pt
    add_fruit(model, p, clumps, Vector((0, 0, h * 0.5)))


@generator("shrub")
def shrub(model, p):
    """A shrub of leaf clumps on short stems. form: mound (heaped), vase (upright, open, as an
    elder), or spread (low and wide, as a juniper). spiky roughens the clumps' outline."""
    rng = model.rng
    r, h = p["radius"], p["height"]
    form = p.get("form", "mound")
    spiky = p.get("spiky", 0.0)
    stems = int(p.get("stems", 4))
    clumps = []
    strip, picker = p.get("strip", 0.0), side_rng(model, "strip")
    for _ in range(stems):
        if form == "vase":
            way = model.direction(rng.uniform(0, TAU), math.radians(rng.uniform(62, 80)))
            reach = h * 0.75
        elif form == "spread":
            way = model.direction(rng.uniform(0, TAU), math.radians(rng.uniform(15, 35)))
            reach = r * 0.7
        else:
            way = model.direction(rng.uniform(0, TAU), math.radians(rng.uniform(55, 80)))
            reach = h * 0.5
        model.segment("bark", (0, 0, -0.1), way * reach, 0.045, 0.02, sides=5)
    for _ in range(int(p["clumps"])):
        a = rng.uniform(0, TAU)
        size = p["clump_radius"] * rng.uniform(0.8, 1.15)
        if form == "vase":
            d = r * 0.7 * rng.uniform(0.2, 1.0) ** 0.7
            z = max(size * 0.7, rng.uniform(0.3, 0.85) * h)
        elif form == "spread":
            d = r * 0.75 * math.sqrt(rng.random())
            z = max(size * 0.45, (1 - d / r) * rng.uniform(0.5, 0.8) * h)
        else:
            d = r * 0.62 * math.sqrt(rng.random())
            z = max(size * 0.7, rng.uniform(0.3, 0.72) * h)
        c = Vector((math.cos(a) * d, math.sin(a) * d, z))
        if picker.random() < strip:
            continue                                 # picked off
        model.blob("leaves", c, size, scale=(1.0, 1.0, p.get("clump_flat", 0.82)),
                   rough=0.24 + spiky * 0.25, frequency=(2.2 + spiky * 5) / size, subdivisions=3)
        clumps.append((c, size))
    add_fruit(model, p, clumps, Vector((0, 0, h * 0.45)), top_only=bool(p.get("fruit_top", 0)))
