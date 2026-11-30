"""Burrows: the earths and setts animals sleep in.

  burrow   earth, hole, spoil; roots (roots > 0), grass (tufts > 0)
           A low bank of earth with a dark mouth dug into its front (+x), the dug-out spoil
           fanned out on the ground before it, and maybe roots arching over the mouth and
           tufts of grass on the bank. One mouth for a fox's earth; `mouths` 2 or 3 for a
           badger's sett, spread around the front.

Parameters: width (across the bank, metres), height (of the bank), mouth (the mouth's width),
mouths, spoil (how far the spoil fans out in front), roots, tufts.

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
        base = Vector((math.cos(a) * d, math.sin(a) * d, h * rng.uniform(0.55, 0.85)))
        for _ in range(rng.randint(5, 8)):
            lean = Vector((rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), 1)).normalized()
            model.segment("grass", base, base + lean * rng.uniform(0.12, 0.22), 0.012, 0.008,
                          sides=4, smooth=False)
