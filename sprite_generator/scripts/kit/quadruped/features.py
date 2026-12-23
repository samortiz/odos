"""Four-legged features and tack: hooves, mane, horns, antlers, tusks, snout, fleece, spines, stripes,
socks, saddle, bridle, and collar."""
import math

from mathutils import Vector

from kit import part
from kit.quadruped.body import LEGS, neck_depth, neck_tilt, rounded
from kit.quadruped.head import segment

def neck_axes(beast):
    """The neck's direction and the direction up its back (its mane side), in the neck frame."""
    tilt = neck_tilt(beast.body)
    along = Vector((0, -math.sin(tilt), math.cos(tilt)))
    back = Vector((0, math.cos(tilt), math.sin(tilt)))
    return along, back


@part("hooves", materials=["feather"])
def part_hooves(beast, spec):
    """Hooves instead of paws (built by the body), with optional shaggy feathering above
    them, as on a draft horse."""
    if not spec.get("feather"):
        return
    b, m = beast.b, beast.body
    p, r = m["paw_radius"], m["leg_radius"]
    for leg in LEGS:
        meta = beast.joints[f"{leg}_meta"]
        length = m[f"{'front' if leg.startswith('front') else 'rear'}_meta"]
        b.ball(meta, (0, r * 0.2, -length * 0.85), (p * 1.25, p * 1.35, length * 0.4), spec["feather"])


@part("socks")
def part_socks(beast, spec):
    """Pale lower legs on the listed legs (front_l, front_r, rear_l, rear_r; "l" is the
    animal's right)."""
    b, m = beast.b, beast.body
    r, material = m["leg_radius"], spec.get("material", "skin")
    for leg in spec.get("legs", list(LEGS)):
        meta = beast.joints[f"{leg}_meta"]
        length = m[f"{'front' if leg.startswith('front') else 'rear'}_meta"]
        b.limb(meta, length * spec.get("height", 0.9), r * 0.86, r * 0.78, material)


@part("mane", materials=["forelock"])
def part_mane(beast, spec):
    """A crest of hair along the top of the neck, with a forelock between the ears.
    style = "flat" for a long hanging mane (horses), "brush" for a short upright one
    (donkeys), "shag" for a thick ragged neck mane (a stag)."""
    b, m = beast.b, beast.body
    neck, head, r = beast.joints["neck"], beast.joints["head"], m["neck_radius"]
    hr, length = m["head_radius"], m["neck_length"]
    material, style = spec.get("material", "skin"), spec.get("style", "flat")
    along, back = neck_axes(beast)
    size = spec.get("size", 1.0)
    if style == "shag":
        for t in (0.0, 0.35, 0.7):
            centre = along * length * t + Vector((0, 0, -r * 0.35))
            b.ball(neck, tuple(centre), (r * 1.35 * size, r * 1.3 * size, r * 1.45 * size), material)
        return
    steps = 13  # close together, so the crest reads as one line of hair, not beads
    for i in range(steps):
        t = i / (steps - 1)
        top = neck_depth(m, t) / 1.2 if m.get("neck_style") != "tapered" else neck_depth(m, t)
        centre = along * length * (t * 1.02) + back * top * (0.95 if style == "brush" else 0.85)
        if style == "brush":
            b.ball(neck, tuple(centre + back * r * 0.2), (r * 0.22, r * 0.42, r * 0.5 * size), material,
                   (neck_tilt(m), 0, 0))
        else:  # falls to one side of the neck
            b.ball(neck, tuple(centre + Vector((r * 0.3, 0, -r * 0.1))), (r * 0.36, r * 0.42, r * 0.55 * size),
                   material, (neck_tilt(m), 0.25, 0))
    forelock = spec.get("forelock", material)
    if style != "brush":
        segment(b, head, (0, hr * 0.15, hr * 0.85), (0, -hr * 0.55, hr * 0.62), hr * 0.18, hr * 0.06,
                forelock, 0.5)


@part("horns", materials=["tip"])
def part_horns(beast, spec):
    """A pair of horns. style = "swept" curves back over the neck (goats), "curved" goes
    out to the sides and up (cattle)."""
    b, hr = beast.b, beast.body["head_radius"]
    head = beast.joints["head"]
    length = hr * spec.get("length", 1.0)
    base_r = hr * spec.get("thickness", 0.16)
    material = spec.get("material", "horn")
    style = spec.get("style", "swept")
    for side in (-1, 1):
        start = Vector((side * hr * 0.32, -hr * 0.1, hr * 0.78))
        if style == "curved":
            bends = [Vector((side * 0.75, -0.15, 0.25)), Vector((side * 0.55, -0.35, 0.55)),
                     Vector((side * 0.1, -0.2, 0.9))]
        else:
            bends = [Vector((side * 0.15, 0.25, 0.9)), Vector((side * 0.25, 0.75, 0.5)),
                     Vector((side * 0.2, 0.9, -0.15))]
        pieces = len(bends)
        point = start
        for i, bend in enumerate(bends):
            nxt = point + bend.normalized() * length / pieces
            r0 = base_r * (1 - i / pieces)
            r1 = max(0.003, base_r * (1 - (i + 1) / pieces))
            tip = spec.get("tip") if i == pieces - 1 and spec.get("tip") else material
            segment(b, head, point, nxt, r0, r1, tip)
            point = nxt


@part("crown")
def part_crown(beast, spec):
    """A bent crown jammed on between the ears: a band with six points, tipped to one side."""
    b, hr = beast.b, beast.body["head_radius"]
    material = spec.get("material", "crown")
    crown = b.pivot("crown", beast.joints["head"], (hr * 0.08, hr * 0.05, hr * 1.0))
    crown.rotation_euler = (math.radians(-8), math.radians(11), 0)
    b.cyl(crown, (0, 0, 0), (hr * 0.62, hr * 0.6, hr * 0.26), material)
    for i in range(6):
        a = 2 * math.pi * i / 6 - math.pi / 2
        tall = hr * (0.62 if i % 3 else 0.42)  # two of its points are broken
        segment(b, crown, Vector((hr * 0.56 * math.cos(a), hr * 0.54 * math.sin(a), hr * 0.1)),
                Vector((hr * 0.68 * math.cos(a), hr * 0.66 * math.sin(a), hr * 0.1 + tall)), hr * 0.14, hr * 0.02, material)


@part("antlers")
def part_antlers(beast, spec):
    """Branching antlers: a main beam sweeping up and back with tines along its front and a
    crown of points at the top."""
    b, hr = beast.b, beast.body["head_radius"]
    head = beast.joints["head"]
    length = hr * spec.get("length", 5.0)
    r = hr * spec.get("thickness", 0.12)
    material = spec.get("material", "antler")
    tines = spec.get("tines", 3)
    for side in (-1, 1):
        point = Vector((side * hr * 0.35, -hr * 0.05, hr * 0.8))
        beam = [Vector((side * 0.55, 0.35, 0.75)), Vector((side * 0.35, 0.25, 0.9)),
                Vector((side * 0.2, 0.05, 1.0)), Vector((side * 0.15, -0.1, 1.0))]
        pieces = len(beam)
        for i, bend in enumerate(beam):
            nxt = point + bend.normalized() * length / pieces
            r0, r1 = r * (1 - 0.18 * i), r * (1 - 0.18 * (i + 1))
            segment(b, head, point, nxt, r0, r1, material)
            if i < tines:  # a tine forward and up from the front of the beam
                reach = length * (0.32 - 0.05 * i)
                forward = Vector((side * 0.15, -1.0, 0.55 + 0.25 * i)).normalized()
                segment(b, head, point + (nxt - point) * 0.3, point + (nxt - point) * 0.3 + forward * reach,
                        r0 * 0.75, 0.003, material)
            point = nxt
        for spread in (-0.6, 0.15, 0.8):  # the crown
            tip = Vector((side * (0.3 + 0.25 * spread), -0.35 * spread, 0.9)).normalized() * length * 0.22
            segment(b, head, point, point + tip, r * 0.4, 0.003, material)


@part("snout")
def part_snout(beast, spec):
    """A flat round snout disc with nostrils on the end of the muzzle, as on a pig."""
    b, m = beast.b, beast.body
    head, hr = beast.joints["head"], m["head_radius"]
    tip = beast.snout_tip
    size = spec.get("size", 1.0)
    material = spec.get("material", "skin")
    b.cyl(head, (0, tip.y - hr * 0.05, tip.z + 0.005), (hr * 0.34 * size, hr * 0.28 * size, hr * 0.09),
          material, (math.radians(90), 0, 0))
    for x in (-1, 1):
        b.ball(head, (x * hr * 0.11 * size, tip.y - hr * 0.14, tip.z + 0.005),
               (hr * 0.06, hr * 0.03, hr * 0.08), "ink")


@part("tusks")
def part_tusks(beast, spec):
    """A pair of tusks curving out of the sides of the mouth, outward, up and back (a boar)."""
    b, hr = beast.b, beast.body["head_radius"]
    head, tip = beast.joints["head"], beast.snout_tip
    length = hr * spec.get("length", 0.7)
    base_r = hr * spec.get("thickness", 0.08)
    material = spec.get("material", "tusk")
    for side in (-1, 1):
        point = Vector((side * hr * 0.2, tip.y * 0.72, tip.z - hr * 0.12))
        bends = [Vector((side * 0.7, -0.3, 0.2)), Vector((side * 0.35, -0.05, 0.9)),
                 Vector((side * 0.05, 0.6, 0.75))]
        for i, bend in enumerate(bends):
            nxt = point + bend.normalized() * length / len(bends)
            r0 = base_r * (1 - 0.3 * i)
            r1 = max(0.003, base_r * (1 - 0.3 * (i + 1)) if i < len(bends) - 1 else 0.003)
            segment(b, head, point, nxt, r0, r1, material)
            point = nxt


@part("fleece", materials=["face"])
def part_fleece(beast, spec):
    """A thick round fleece, as on a sheep: one deep oval from the brisket to the tail with
    full rounded ends, a collar of wool over the neck, wool down the tops of the legs, and
    small lumps on its surface that roughen the outline without breaking its roundness."""
    b, m = beast.b, beast.body
    spine, neck = beast.joints["body"], beast.joints["neck"]
    half, size = m["body_half_length"], spec.get("size", 1.0)
    cr, rr = m["chest_radius"], m["rump_radius"]
    material = spec.get("material", "fleece")
    big = max(cr, rr) * 1.32 * size
    length = half * 1.12 + big * 0.55
    lift = big * 0.12
    b.ball(spine, (0, half * 0.02, lift), (big, length, big * 1.02), material)
    for end in (-1, 1):  # full ends, so the chest and rump are round, not pointed
        b.ball(spine, (0, end * half * 0.88, lift * 0.6), (big * 0.92, big * 0.85, big * 0.95), material)
    rng_turns = (0.0, 0.9, 1.7, 2.5)
    for i in range(10):  # lumps sitting on the surface: across the back and down the sides
        y = -length * 0.8 + i * length * 1.6 / 9
        squeeze = (1 - (y / length) ** 2) ** 0.5
        for turn in rng_turns[(i % 2):: 2]:
            x, z = math.sin(turn) * big * squeeze * 0.9, math.cos(turn) * big * squeeze * 0.92 + lift
            for side in ((-1, 1) if turn else (1,)):
                b.ball(spine, (side * x, y, z), (big * 0.32,) * 3, material)
    along, back = neck_axes(beast)
    r = m["neck_radius"]
    for t in (0.0, 0.35, 0.65):
        b.ball(neck, tuple(along * m["neck_length"] * t), (r * 1.75 * size,) * 3, material)
    for leg in LEGS:
        upper = beast.joints[f"{leg}_upper"]
        b.ball(upper, (0, 0, -m[f"{'front' if leg.startswith('front') else 'rear'}_upper"] * 0.45),
               (m["thigh_radius"] * 1.5 * size, m["thigh_radius"] * 1.5 * size,
                m[f"{'front' if leg.startswith('front') else 'rear'}_upper"] * 0.55), material)


@part("spines", materials=["tip"])
def part_spines(beast, spec):
    """A dome of spines over the back and sides, as on a hedgehog."""
    b, m = beast.b, beast.body
    spine, half = beast.joints["body"], m["body_half_length"]
    material = spec.get("material", "spine")
    tip = spec.get("tip", material)
    cr = max(m["chest_radius"], m["rump_radius"])
    length = spec.get("length", cr * 0.7)
    b.ball(spine, (0, half * 0.05, cr * 0.15), (cr * 1.2, half * 1.5, cr * 1.05), material)
    rows, around = 7, 9
    for i in range(rows):
        y = -half * 1.15 + i * half * 2.4 / (rows - 1)
        for j in range(around):
            angle = math.radians(-15 + j * 210 / (around - 1))  # from one side over the top to the other
            out = Vector((math.cos(angle), 0.45, math.sin(angle))).normalized()
            base = Vector((math.cos(angle) * cr * 1.05, y, cr * 0.15 + math.sin(angle) * cr * 0.95))
            segment(b, spine, base, base + out * length, cr * 0.13, 0.002, tip if (i + j) % 2 else material)


@part("back_stripes")
def part_back_stripes(beast, spec):
    """Two broad stripes from the crown of the head down the back to the tail, as on a
    skunk."""
    b, m = beast.b, beast.body
    spine, head, half = beast.joints["body"], beast.joints["head"], m["body_half_length"]
    material, hr = spec.get("material", "skin"), m["head_radius"]
    cr, wr = m["chest_radius"], m["waist_radius"]
    for side in (-1, 1):
        b.ball(spine, (side * wr * 0.45, -half * 0.1, wr * 0.82), (wr * 0.32, half * 1.25, wr * 0.35), material)
    b.ball(beast.joints["neck"], (0, 0.0, m["neck_radius"] * 0.9), (m["neck_radius"] * 0.6,) * 3, material)
    b.ball(head, (0, -hr * 0.55, hr * 0.7), (hr * 0.14, hr * 0.5, hr * 0.25), material, (math.radians(-20), 0, 0))


@part("riding_saddle", materials=["cloth", "girth"])
def part_riding_saddle(beast, spec):
    """A leather saddle over a wool saddle cloth, held by a girth strap."""
    b, m = beast.b, beast.body
    spine, half = beast.joints["body"], m["body_half_length"]
    cr, wr = m["chest_radius"], m["waist_radius"]
    leather = spec.get("material", "leather")
    y = -half * 0.3
    if spec.get("cloth"):
        b.ball(spine, (0, y, wr * 0.35), (wr * 1.12, half * 0.42, wr * 0.88), spec["cloth"])
    b.ball(spine, (0, y, wr * 0.92), (wr * 0.62, half * 0.34, wr * 0.22), leather)
    b.ball(spine, (0, y - half * 0.28, wr * 1.02), (wr * 0.42, half * 0.08, wr * 0.2), leather)  # pommel
    b.ball(spine, (0, y + half * 0.3, wr * 1.08), (wr * 0.5, half * 0.07, wr * 0.22), leather)    # cantle
    b.cyl(spine, (0, y, -wr * 0.02), (wr * 1.1, wr * 1.14, half * 0.05),
          spec.get("girth", leather), (math.radians(90), 0, 0))


@part("bridle", materials=["metal", "rein"])
def part_bridle(beast, spec):
    """A halter or bridle: a noseband and a strap behind the ears, with a ring at the cheek,
    and reins (rein = "...") lying along the neck."""
    b, m = beast.b, beast.body
    head, hr, snout = beast.joints["head"], m["head_radius"], m["snout_length"]
    leather = spec.get("material", "leather")
    if beast.face:  # the noseband fits round the face's own section, a little way up the nose
        y_nose, z_nose, nose_w, nose_d = beast.face.section(0.72)
        nose_w, nose_d = nose_w * 1.06, nose_d * 1.06
    else:
        y_nose, z_nose, nose_w, nose_d = -hr * 0.55 - snout * 0.55, -0.015, hr * 0.5, hr * 0.44
    b.cyl(head, (0, y_nose, z_nose), (nose_w, nose_d, hr * 0.06), leather, (math.radians(90), 0, 0))
    b.cyl(head, (0, hr * 0.25, hr * 0.1), (hr * 1.0, hr * 0.95, hr * 0.07), leather, (math.radians(70), 0, 0))
    for side in (-1, 1):
        segment(b, head, (side * hr * 0.9, hr * 0.25, hr * 0.1), (side * nose_w, y_nose, z_nose),
                hr * 0.06, hr * 0.06, leather, 0.5)
        if spec.get("metal"):
            b.ball(head, (side * nose_w, y_nose + hr * 0.05, z_nose - nose_d * 0.4), (hr * 0.08,) * 3, spec["metal"])
    if spec.get("rein"):
        along, back = neck_axes(beast)
        neck, length, r = beast.joints["neck"], m["neck_length"], m["neck_radius"]
        for side in (-1, 1):
            segment(b, neck, along * length * 0.9 + Vector((side * r * 0.9, 0, 0)),
                    back * r * 0.4 + Vector((side * r * 1.0, 0, 0)), r * 0.06, r * 0.06, spec["rein"], 1.0)


@part("collar", materials=["bell"])
def part_collar(beast, spec):
    """A collar around the neck, with an optional bell hanging under the throat."""
    b, m = beast.b, beast.body
    neck, r = beast.joints["neck"], m["neck_radius"]
    along, back = neck_axes(beast)
    at = spec.get("at", 0.55)
    centre = along * m["neck_length"] * at
    deep = neck_depth(m, at) if m.get("neck_style") == "tapered" else r * 1.24
    wide = deep * m.get("neck_width", 0.66) if m.get("neck_style") == "tapered" else r * 1.18
    b.cyl(neck, tuple(centre), (wide * 1.08, deep * 1.04, r * 0.14), spec.get("material", "leather"),
          (neck_tilt(m), 0, 0))
    if spec.get("bell"):
        bell = centre - back * deep * 1.08
        b.ball(neck, tuple(bell), (r * 0.32, r * 0.32, r * 0.38), spec["bell"])


@part("patches")
def part_patches(beast, spec):
    """Irregular pale patches over the flanks, shoulders, and rump, as on a cow. The same
    layout every build; seed picks another."""
    import random
    b, m = beast.b, beast.body
    spine, half = beast.joints["body"], m["body_half_length"]
    rng = random.Random(spec.get("seed", 3))
    material, size = spec.get("material", "skin"), spec.get("size", 1.0)
    if getattr(beast, "torso", None):
        return _flush_patches(beast, spec, rng, material, size)
    radius = max(m["chest_radius"], m["waist_radius"], m["rump_radius"])
    for _ in range(spec.get("count", 7)):
        side = rng.choice((-1, 1))
        y = rng.uniform(-half * 0.95, half * 0.95)
        up = rng.uniform(-0.3, 0.7)
        width = radius * rng.uniform(0.35, 0.6) * size
        across = math.sqrt(max(0.0, 1 - up * up))
        centre = (side * across * radius * 0.82, y, up * radius * 0.85)
        b.ball(spine, centre, (width * 0.5, width * rng.uniform(0.9, 1.5), width), material,
               (0, side * math.asin(up) * -1, rng.uniform(-0.5, 0.5)))


@part("warts", materials=["big"])
def part_warts(beast, spec):
    """Raised warts scattered over the back and flanks and the top of the head, as on a toad:
    small round bumps half sunk in the skin, so each catches the light and an outline and
    the hide reads as rough. count is the body's (head adds that many more on the head),
    size scales them, and big (a material) colours every third wart, the largest. The same
    layout every build; seed picks another."""
    import random
    b, m = beast.b, beast.body
    rng = random.Random(spec.get("seed", 7))
    material, size = spec.get("material", "skin"), spec.get("size", 1.0)
    big = spec.get("big", material)
    radius = max(m["chest_radius"], m["waist_radius"], m["rump_radius"])
    surface = getattr(beast, "torso", None)
    spine, half = beast.joints["body"], m["body_half_length"]
    for i in range(spec.get("count", 30)):
        large = i % 3 == 0
        r = radius * 0.1 * size * (rng.uniform(1.1, 1.4) if large else rng.uniform(0.6, 0.95))
        ang = rng.choice((-1, 1)) * rng.uniform(0.0, 1.75)  # from the spine to just under the side
        if surface:
            t0, t1 = surface.span
            p = surface.point(rng.uniform(t0 * 0.85, t1 * 0.85), ang, 1.0)
            b.ball(surface.joint, tuple(p), (r, r, r), big if large else material)
        else:
            y = rng.uniform(-half * 0.95, half * 0.95)
            p = (math.sin(ang) * radius * 0.95, y, math.cos(ang) * radius * 0.95)
            b.ball(spine, p, (r, r, r), big if large else material)
    head, hr = beast.joints["head"], m["head_radius"]
    for i in range(spec.get("head", 0)):
        # on the crown and the back of the head, behind the eyes
        theta = rng.uniform(-1.2, 1.2)           # round from the top toward each side
        y = rng.uniform(-hr * 0.15, hr * 0.6)
        across = math.sqrt(max(0.0, 1 - (y / hr) ** 2)) * hr
        p = (math.sin(theta) * across * 0.97, y, math.cos(theta) * across * 0.97)
        r = hr * 0.09 * size * rng.uniform(0.7, 1.15)
        b.ball(head, p, (r, r, r), material)


def _flush_patches(beast, spec, rng, material, size):
    """Patches on a smooth barrel: a thin shell over the barrel's own surface, kept only
    inside each patch's ragged outline, so the patches lie flat on the coat instead of
    bulging out of it."""
    import bmesh
    import bpy
    m = beast.body
    t0, t1 = beast.torso.span
    half = m["body_half_length"]
    radius = max(m["chest_radius"], m["waist_radius"], m["rump_radius"])
    # Each patch: centre (t along the body, angle round it from the top), size, and a few
    # lobes so the outline is irregular. Angle 0 is the spine, pi/2 the side, pi the belly.
    blobs = []
    for _ in range(spec.get("count", 7)):
        side = rng.choice((-1, 1))
        t = rng.uniform(t0 * 0.8, t1 * 0.85)
        ang = side * rng.uniform(0.55, 1.75)
        w = rng.uniform(0.33, 0.55) * size * radius   # metres
        lobes = [(rng.uniform(0, math.tau), rng.uniform(0.15, 0.3)) for _ in range(3)]
        stretch = rng.uniform(1.0, 1.5)
        blobs.append((t, ang, w, stretch, lobes, rng.uniform(0, math.tau)))

    def inside(t, ang, y, z, rx, rz):
        for bt, ba, w, stretch, lobes, turn in blobs:
            # Distance on the surface, roughly: along the body in metres, round it by arc length.
            dy = (t - bt) * half
            da = (ang - ba + math.pi) % math.tau - math.pi
            dx = da * (rx + rz) * 0.5
            ca, sa = math.cos(turn), math.sin(turn)
            u, v = (dy * ca + dx * sa) / stretch, -dy * sa + dx * ca
            d = math.hypot(u, v)
            theta = math.atan2(v, u)
            edge = w * (1 + sum(amp * math.sin(theta * (k + 2) + ph) for k, (ph, amp) in enumerate(lobes)))
            if d < edge:
                return True
        return False

    flush_shell(beast.b, beast.torso, material, inside)


def flush_shell(b, surface, material, inside, rows=72, sides=96, lift=1.012):
    """A thin shell over a lofted surface (body.Surface: the barrel, a long head), kept only
    where inside(t, angle, y, z, rx, rz) holds: markings that lie flat on the coat instead of
    bulging out of it. t runs along the surface, angle round it from the top (0) by the
    sides (+-pi/2) to the bottom (+-pi)."""
    import bmesh
    import bpy
    section, (t0, t1) = surface.section, surface.span
    mesh = bmesh.new()
    grid = []
    for i in range(rows):
        t = t0 + (t1 - t0) * i / (rows - 1)
        y, z, rx, rz = section(t)
        row = []
        for k in range(sides):
            ang = math.tau * k / sides  # 0 at the top
            # On the barrel's own surface, squared as it is (body.rounded).
            c, s = rounded(math.cos(ang), math.sin(ang), surface.square)
            x, h = s * rx * lift, c * rz * lift
            row.append((Vector((x, y, z + h)), t, ang if ang <= math.pi else ang - math.tau, y, z, rx, rz))
        grid.append(row)
    verts = {}

    def vert(i, k):
        if (i, k) not in verts:
            verts[(i, k)] = mesh.verts.new(tuple(grid[i][k][0]))
        return verts[(i, k)]
    for i in range(rows - 1):
        for k in range(sides):
            k2 = (k + 1) % sides
            _, t, ang, y, z, rx, rz = grid[i][k]
            tm = (t + grid[i + 1][k][1]) / 2
            am = ang + math.pi / sides
            if inside(tm, am, y, z, rx, rz):
                mesh.faces.new((vert(i, k), vert(i, k2), vert(i + 1, k2), vert(i + 1, k)))
    if not mesh.faces:
        mesh.free()
        return
    # Faces wind round then along, so their normals already point out (an open shell has no
    # inside for recalc_face_normals to find).
    data = bpy.data.meshes.new("patches")
    mesh.to_mesh(data)
    mesh.free()
    obj = bpy.data.objects.new("patches", data)
    bpy.context.scene.collection.objects.link(obj)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    b._finish(obj, surface.joint, (0, 0, 0), (1, 1, 1), (0, 0, 0), material)

