"""Burrows: the earths and setts animals sleep in.

  burrow   earth, hole, spoil; roots (roots > 0), grass (tufts > 0)
           A low bank of earth with a dark mouth dug into its front (+x), the dug-out spoil
           fanned out on the ground before it, and maybe roots arching over the mouth and
           tufts of grass on the bank. One mouth for a fox's earth; `mouths` 2 or 3 for a
           badger's sett, spread around the front.

  rock_den stone, hole; moss (on the stones), grass (tufts > 0)
           A dark gap under two or three boulders leaned together, a capstone over it, the
           way in at the front (+x): an adder's or a spider's hole, a fox's in the fells.

  ground_web silk, stem
           A sheet web spun low over the ground between grass stems: radial threads and
           rings, sagging a little between its anchors. `torn = 1` (the state a blade or
           fire leaves) breaks it: most of the rings gone, loose ends hanging.

Parameters: width (across the bank, metres), height (of the bank), mouth (the mouth's width),
mouths, spoil (how far the spoil fans out in front), roots, tufts; cover: tufts of grass over
the whole bank and round the mouth, to hide it in a meadow; litter: flat drifts of dead leaves
(role litter) over the bank and spoil, to hide it on a forest floor.
rock_den: size (the boulders), mouth, tufts. ground_web: radius, spokes, rings, torn.

The mouth faces +x: render at yaws 0, 270 and 315 so it faces south-east, south-west or south,
where the camera can see into it.
"""
import math

from mathutils import Vector

from kit.landscape import generator

TAU = math.tau


def flat_disc(model, role, center, normal, rx, ry, sides=18, rough=0.12):
    """A thin ragged ellipse facing `normal`, rx across (horizontal) and ry up its slope."""
    c = Vector(center)
    n = Vector(normal).normalized()
    across = Vector((0, 0, 1)).cross(n)
    if across.length < 1e-6:
        across = Vector((0, 1, 0))
    across.normalize()
    up = n.cross(across).normalized()
    verts = [c]
    for k in range(sides):
        a = TAU * k / sides
        wobble = 1 + rough * model.noise(c + Vector((math.cos(a), math.sin(a), 0)), 2.5)
        verts.append(c + across * math.cos(a) * rx * wobble + up * math.sin(a) * ry * wobble)
    faces = [(0, 1 + k, 1 + (k + 1) % sides) for k in range(sides)]
    model.add(role, verts, faces, smooth=False)


@generator("burrow")
def burrow(model, p):
    rng = model.rng
    w, h = p["width"], p["height"]
    mouth = p["mouth"]
    mouths = int(p.get("mouths", 1))
    r = w / 2

    # The bank: lumps in a horseshoe round the back and sides, open to the front (+x), and
    # a lip of earth over each mouth.
    lumps = int(8 + 4 * mouths)
    for k in range(lumps):
        a = math.pi * 0.45 + (k / (lumps - 1)) * math.pi * 1.1 + rng.uniform(-0.12, 0.12)
        d = r * rng.uniform(0.35, 0.75)
        size = r * rng.uniform(0.38, 0.55)
        model.blob("earth", (math.cos(a) * d, math.sin(a) * d, -h * 0.35),
                   size, scale=(1.15, 1.15, h / size * rng.uniform(0.85, 1.1)), rough=0.25,
                   subdivisions=2)
    model.blob("earth", (-r * 0.1, 0, -h * 0.25), r * 0.75, scale=(1, 1.15, h / (r * 0.75) * 1.1),
               rough=0.2, subdivisions=3)

    spots = [0.0] if mouths == 1 else [(i / (mouths - 1) - 0.5) * r * 1.1 for i in range(mouths)]
    for y in spots:
        y += rng.uniform(-0.05, 0.05) * r
        m = mouth * rng.uniform(0.9, 1.1)
        front = r * 0.5 + rng.uniform(-0.04, 0.04)
        # The mouth: a dark oval set into the front of the bank, leaning back as a hole dug
        # down into a bank does, with a second one deeper in so it reads as going in.
        flat_disc(model, "hole", (front + 0.02, y, h * 0.4), (1, 0, 0.6), m * 0.5, m * 0.45)
        flat_disc(model, "hole", (front - 0.04, y, h * 0.38), (1, 0, 0.3), m * 0.4, m * 0.38)
        # The lip over it, so the bank overhangs the mouth.
        model.blob("earth", (front - m * 0.25, y, h * 0.62), m * 0.42,
                   scale=(0.8, 1.35, 0.55), rough=0.2, subdivisions=2)
        # Spoil: earth thrown out in a fan before the mouth, flattened by comings and goings.
        fan = p["spoil"]
        model.blob("spoil", (front + m * 0.35 + fan * 0.45, y, -m * 0.25), m * 0.85,
                   scale=(fan / m * 0.6, 1.1, 0.33), rough=0.3, subdivisions=3)
        for _ in range(rng.randint(2, 4)):
            d = rng.uniform(0.4, 1.0) * fan
            side = rng.uniform(-0.8, 0.8) * (0.4 + d / fan) * m
            size = m * rng.uniform(0.3, 0.45)
            model.blob("spoil", (front + mouth * 0.2 + d, y + side, -size * 0.6), size,
                       scale=(1.3, 1, 0.35), rough=0.3, subdivisions=2)

    # Roots arching out of the bank over the mouth.
    for _ in range(int(p.get("roots", 0))):
        y = rng.choice(spots) + rng.uniform(-0.6, 0.6) * mouth
        a = Vector((r * 0.2, y, h * 0.9))
        b = Vector((r * 0.62, y + rng.uniform(-0.25, 0.25) * mouth, h * rng.uniform(0.45, 0.65)))
        c = Vector((r * 0.75 + rng.uniform(0, 0.12), b.y + rng.uniform(-0.1, 0.1), -0.03))
        t = rng.uniform(0.018, 0.03)
        model.segment("roots", a, b, t * 1.4, t, sides=6)
        model.segment("roots", b, c, t, t * 0.6, sides=6)

    # Grass on the back of the bank.
    for _ in range(int(p.get("tufts", 0))):
        a = rng.uniform(math.pi * 0.55, math.pi * 1.45)
        d = r * rng.uniform(0.2, 0.7)
        tuft(model, rng, (math.cos(a) * d, math.sin(a) * d, h * rng.uniform(0.55, 0.85)))

    # Overgrown: grass all over the bank and drooping round the mouths, so it is hard to see.
    for _ in range(int(p.get("cover", 0))):
        a = rng.uniform(0, TAU)
        d = r * math.sqrt(rng.uniform(0.0, 1.0)) * 1.05
        x, y = math.cos(a) * d, math.sin(a) * d
        z = max(0.0, h * (1 - (d / (r * 1.05)) ** 2)) * 0.8
        tuft(model, rng, (x, y, z), rng.randint(6, 10), (0.14, 0.3))
    for y in spots:
        for _ in range(int(p.get("cover", 0)) // 4):
            base = (r * 0.5 + rng.uniform(-0.05, 0.15), y + rng.uniform(-0.6, 0.6) * mouth, h * rng.uniform(0.3, 0.7))
            tuft(model, rng, base, rng.randint(4, 7), (0.14, 0.26), droop=0.9)

    # Dead leaves drifted over it.
    for _ in range(int(p.get("litter", 0))):
        a = rng.uniform(0, TAU)
        d = r * math.sqrt(rng.uniform(0.0, 1.0)) * 1.2
        x, y = math.cos(a) * d, math.sin(a) * d
        z = max(0.0, h * (1 - (d / (r * 1.2)) ** 2)) * 0.95 - 0.02
        size = rng.uniform(0.12, 0.22)
        model.blob("litter", (x, y, z), size, scale=(1.2, 1.0, 0.25), rough=0.35, subdivisions=2)


def tuft(model, rng, base, blades=None, length=(0.12, 0.22), droop=0.6):
    """A tuft of grass blades from one point."""
    base = Vector(base)
    for _ in range(blades or rng.randint(5, 8)):
        lean = Vector((rng.uniform(-droop, droop), rng.uniform(-droop, droop), 1)).normalized()
        model.segment("grass", base, base + lean * rng.uniform(*length), 0.012, 0.008,
                      sides=4, smooth=False)


@generator("rock_den")
def rock_den(model, p):
    from kit.landscape.rocks import stone

    rng = model.rng
    size = p["size"]
    mouth = p["mouth"]
    rock = {"squash": 0.7, "facets": 2, "roughness": 0.12, "relax": 1, "sink": 0.25,
            "moss": p.get("moss", 0.35), "smooth_share": 0.3}
    # Two side stones either side of the way in, one behind, and a flat capstone over the gap.
    stone(model, (-size * 0.25, -mouth * 0.5 - size * 0.42), size * rng.uniform(0.85, 1.0), rock)
    stone(model, (-size * 0.2, mouth * 0.5 + size * 0.42), size * rng.uniform(0.75, 0.95), rock)
    stone(model, (-size * 0.75, rng.uniform(-0.1, 0.1) * size), size * rng.uniform(0.8, 1.0), rock)
    cap = dict(rock, squash=0.38, sink=0.0)
    before = len(model.parts["stone"].verts) if "stone" in model.parts else 0
    stone(model, (-size * 0.3, 0.0), size * rng.uniform(1.05, 1.2), cap)
    # Raise the capstone onto the others: the last stone added is lifted.
    lift_last(model, "stone", before, size * 0.32)
    # The dark way in under the capstone.
    flat_disc(model, "hole", (size * 0.12, 0, size * 0.16), (1, 0, 0.35), mouth * 0.5, size * 0.17)
    flat_disc(model, "hole", (size * 0.02, 0, size * 0.15), (1, 0, 0.15), mouth * 0.42, size * 0.15)
    for _ in range(int(p.get("tufts", 0))):
        a = rng.uniform(0, TAU)
        d = size * rng.uniform(0.6, 1.0)
        if math.cos(a) > 0.6:
            continue  # keep the mouth clear
        tuft(model, rng, (math.cos(a) * d - size * 0.3, math.sin(a) * d, 0.0), rng.randint(5, 9), (0.12, 0.25))


def lift_last(model, role, before, dz):
    """Raises what was added to `role` since it had `before` vertices by dz."""
    part = model.parts.get(role)
    if part:
        part.verts[before:] = [(x, y, z + dz) for x, y, z in part.verts[before:]]


@generator("ground_web")
def ground_web(model, p):
    rng = model.rng
    radius = p["radius"]
    spokes = int(p["spokes"])
    rings = int(p["rings"])
    torn = p.get("torn", 0) > 0.5
    lift = 0.06
    # Anchors: grass stems round the rim that the web is slung between.
    angles = [TAU * k / spokes + rng.uniform(-0.12, 0.12) for k in range(spokes)]
    tips = []
    for a in angles:
        rim = radius * rng.uniform(0.92, 1.08)
        foot = Vector((math.cos(a) * rim, math.sin(a) * rim, 0))
        high = rng.uniform(0.1, 0.2)
        model.segment("stem", foot, foot + Vector((0, 0, high)), 0.01, 0.006, sides=4, smooth=False)
        tips.append(foot + Vector((0, 0, high * 0.8)))
    hub = Vector((0, 0, lift))

    def sag(a, b, t):
        q = a.lerp(b, t)
        q.z -= math.sin(math.pi * t) * 0.025
        return q

    def thread(a, b, n=3, w=0.012):
        pts = [sag(a, b, i / n) for i in range(n + 1)]
        for u, v in zip(pts, pts[1:]):
            model.segment("silk", u, v, w, w, sides=3, smooth=False)

    gone = set(rng.sample(range(spokes), k=max(1, spokes // 2))) if torn else set()
    for k, tip in enumerate(tips):
        if k in gone:
            # A broken spoke: a loose end hanging from the stem.
            thread(tip, tip.lerp(hub, rng.uniform(0.15, 0.35)) + Vector((0, 0, -0.04)), 1, 0.012)
            continue
        thread(hub, tip, 3, 0.014)
    for j in range(1, rings + 1):
        if torn and rng.random() < 0.7:
            continue
        t = j / (rings + 1)
        for k in range(spokes):
            if k in gone or (k + 1) % spokes in gone:
                continue
            a = hub.lerp(tips[k], t)
            b = hub.lerp(tips[(k + 1) % spokes], t)
            thread(a, b, 1, 0.011)
    # A thin sheet of silk in the middle, where the threads are thickest.
    if not torn:
        flat_disc(model, "silk", (0, 0, lift - 0.005), (0, 0, 1), radius * 0.13, radius * 0.13, sides=10, rough=0.3)
