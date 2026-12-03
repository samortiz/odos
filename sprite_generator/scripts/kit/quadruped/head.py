"""Four-legged head parts: face, ears, and muzzle."""
import math

from mathutils import Euler, Vector

from kit import part
from kit.shapes import cone


@part("beast_face", materials=['eye', 'nose', 'teeth'])
def part_beast_face(beast, spec):
    """Eyes, nose, and an optional row of teeth for the jaw. On a grazer's head (a profile)
    the eyes sit on its sides where the face starts to taper, and the nose is a pair of
    nostrils, with an optional pad (nose = a material, as a cow's) over the muzzle's end."""
    b, m = beast.b, beast.body
    head, hr = beast.joints["head"], m["head_radius"]
    face = beast.face
    if face:
        for side in (-1, 1):
            eye = face.point(0.36, side * math.radians(62), 1.0)
            b.ball(head, tuple(eye), (hr * 0.17, hr * 0.13, hr * 0.13), spec.get("eye", "eye"))
            pupil = face.point(0.36, side * math.radians(64), 1.06)
            b.ball(head, tuple(pupil), (hr * 0.07, hr * 0.06, hr * 0.08), "ink")
        if spec.get("nose"):
            from kit.quadruped.features import flush_shell
            flush_shell(b, face, spec["nose"], lambda t, ang, *_: t > 0.9 and abs(ang) < 2.2, rows=24, sides=48)
        for side in (-1, 1):
            nostril = face.point(0.95, side * math.radians(38), 1.0)
            b.ball(head, tuple(nostril), (hr * 0.08, hr * 0.12, hr * 0.06), "ink", (0, 0, side * math.radians(20)))
        return
    bulge = spec.get("bulge", 0.0)  # a toad's: big round eyes standing up on top of the head
    for side in (-1, 1):
        if bulge:
            centre = (side * hr * 0.5, -hr * 0.45, hr * 0.62)
            size = hr * 0.24 * bulge
            b.ball(head, centre, (size, size, size), spec.get("eye", "eye"))
            # a horizontal pupil on the eye's outer front, standing just proud of it so it
            # shows as a dark bar from the front and the side
            out = Vector((side * 0.45, -0.85, 0.12)).normalized() * size * 0.88
            b.ball(head, (centre[0] + out.x, centre[1] + out.y, centre[2] + out.z),
                   (size * 0.5, size * 0.3, size * 0.2), "ink", (0, 0, side * math.radians(-28)))
            continue
        b.ball(head, (side * hr * 0.4, -hr * 0.86, hr * 0.32), (hr * 0.2, hr * 0.12, hr * 0.15),
               spec.get("eye", "eye"))
        b.ball(head, (side * hr * 0.42, -hr * 0.96, hr * 0.32), (hr * 0.08, hr * 0.05, hr * 0.1), "ink")
    tip = beast.snout_tip
    b.ball(head, (0, tip.y + 0.012, tip.z + 0.025), (hr * 0.22, hr * 0.16, hr * 0.16), spec.get("nose", "ink"))
    if spec.get("teeth"):
        snout = m["snout_length"]
        for side in (-1, 1):
            cone(b, head, (side * hr * 0.2, tip.y + snout * 0.25, tip.z - 0.045), hr * 0.06, 0.002,
                 hr * 0.18, spec["teeth"], (math.pi, 0, 0))
            cone(b, beast.joints["jaw"], (side * hr * 0.15, -snout * 0.7, 0.03), hr * 0.05, 0.002,
                 hr * 0.14, spec["teeth"])



@part("incisors")
def part_incisors(beast, spec):
    """A rodent's two long front teeth, side by side under the upper lip (a beaver's are
    orange). size scales them."""
    b, m = beast.b, beast.body
    head, hr = beast.joints["head"], m["head_radius"]
    tip = beast.snout_tip
    k = spec.get("size", 1.0)
    for side in (-1, 1):
        b.box(head, (side * hr * 0.075 * k, tip.y + 0.012, tip.z - 0.035 - hr * 0.12 * k),
              (hr * 0.07 * k, hr * 0.04 * k, hr * 0.16 * k), spec.get("material", "teeth"))


@part("beast_ears", materials=['inner'])
def part_beast_ears(beast, spec):
    """Upright pointed ears. droop_deg tips them forward and spread_deg out to the sides, for
    floppy or sideways ears (pigs, sheep, goats, cattle)."""
    b, hr = beast.b, beast.body["head_radius"]
    head = beast.joints["head"]
    length = hr * spec.get("length", 1.3)
    width = spec.get("width", 1.0)  # base width: over 1 for a cat's broad triangular ears
    if "droop_deg" in spec or "spread_deg" in spec:
        return hanging_ears(beast, spec, length)
    for side in (-1, 1):
        rot = (math.radians(-12), side * math.radians(16), 0)
        centre = (side * hr * 0.55, hr * 0.1, hr * 0.72 + length * 0.4)
        cone(b, head, centre, hr * 0.36 * width, 0.004, length, spec.get("material", "skin"), rot, (1, 0.45, 1))
        if spec.get("inner"):
            inner = (centre[0], centre[1] - hr * 0.08, centre[2] - length * 0.05)
            cone(b, head, inner, hr * 0.2 * width, 0.003, length * 0.7, spec["inner"], rot, (1, 0.2, 1))



@part("muzzle")
def part_muzzle(beast, spec):
    """A lighter muzzle, cheeks, and lower jaw."""
    b, m = beast.b, beast.body
    head, hr, snout = beast.joints["head"], m["head_radius"], m["snout_length"]
    material = spec.get("material", "skin")
    if beast.face:  # a grazer's head: the pale part lies on it, over the muzzle and lip
        from kit.quadruped.features import flush_shell
        flush_shell(b, beast.face, material, lambda t, ang, *_: t > 0.62 - 0.12 * abs(ang) / math.pi,
                    rows=36, sides=64)
        lip = beast.joints["jaw"]
        y, _, rx, rz = beast.face.section(0.86)
        ly, _, lrx, lrz = beast.face.section(0.97)
        b.ball(lip, (0, (ly - y) * 0.5, -hr * 0.005), (lrx * 0.75, abs(ly - y) * 0.77 + hr * 0.08, lrz * 0.44),
               material)
        return
    cone(b, head, (0, -hr * 0.55 - snout / 2, -0.03), hr * 0.57, hr * 0.3, snout * 0.98, material,
         (math.radians(90), 0, 0), (1, 0.62, 1))
    for side in (-1, 1):
        b.ball(head, (side * hr * 0.55, -hr * 0.35, -hr * 0.18), (hr * 0.42, hr * 0.42, hr * 0.38), material)
    cone(b, beast.joints["jaw"], (0, -snout * 0.42, -0.004), hr * 0.39, hr * 0.21, snout * 0.84, material,
         (math.radians(90), 0, 0), (1, 0.43, 1))



@part("head_stripes")
def part_head_stripes(beast, spec):
    """Two bold stripes from the nose back over the eyes to the ears, as on a badger, or with
    style = "blaze" one pale stripe down the middle of the face, as on a horse."""
    b, m = beast.b, beast.body
    head, hr, snout = beast.joints["head"], m["head_radius"], m["snout_length"]
    material = spec.get("material", "ink")
    width = spec.get("width", 1.0)
    if spec.get("style") == "blaze" and beast.face:
        # On a grazer's head it lies on the face: a star on the forehead narrowing to a
        # stripe down the nose.
        from kit.quadruped.features import flush_shell

        def inside(t, ang, *_):
            star = max(0.0, 1 - abs(t - 0.3) / 0.14)
            return 0.18 < t < 0.95 and abs(ang) < (0.22 + 0.3 * star) * width
        flush_shell(b, beast.face, material, inside, rows=48, sides=64, lift=1.016)
        return
    if spec.get("style") == "blaze":
        b.ball(head, (0, -hr * 0.62, hr * 0.62), (hr * 0.2 * width, hr * 0.55, hr * 0.32), material,
               (math.radians(-20), 0, 0))
        tip = beast.snout_tip
        segment(b, head, (0, -hr * 0.8, hr * 0.5), (0, tip.y * 0.85, tip.z + hr * 0.27),
                hr * 0.13 * width, hr * 0.1 * width, material, 0.6)
        return
    for side in (-1, 1):  # each stripe rides on the head's surface, over the eye
        b.ball(head, (side * hr * 0.36, -hr * 0.5, hr * 0.66), (hr * 0.22 * width, hr * 0.95, hr * 0.4),
               material, (math.radians(-14), side * math.radians(-24), 0))


def segment(b, parent, start, end, r_start, r_end, material, flat=1.0):
    """A tapered cone from start to end in the parent's frame; flat < 1 flattens it."""
    start, end = Vector(start), Vector(end)
    axis = end - start
    rot = axis.to_track_quat("Z", "Y").to_euler()
    return cone(b, parent, tuple((start + end) / 2), r_start, r_end, axis.length, material, rot,
                (1, flat, 1))


def hanging_ears(beast, spec, length):
    b, hr = beast.b, beast.body["head_radius"]
    head = beast.joints["head"]
    droop, spread = math.radians(spec.get("droop_deg", 0)), math.radians(spec.get("spread_deg", 16))
    for side in (-1, 1):
        base = Vector((side * hr * 0.55, hr * 0.1, hr * 0.62))
        # Out to the side about the forward axis, then tipped forward and down.
        direction = Euler((droop, 0, 0)) .to_matrix() @ Euler((0, side * spread, 0)).to_matrix() @ Vector((0, 0, 1))
        segment(b, head, base, base + direction * length, hr * 0.34, 0.004, spec.get("material", "skin"), 0.45)
        if spec.get("inner"):
            lift = Vector((0, -hr * 0.05, 0)) if droop < math.radians(60) else Vector((0, 0, -hr * 0.05))
            segment(b, head, base + lift + direction * length * 0.1, base + lift + direction * length * 0.8,
                    hr * 0.2, 0.003, spec["inner"], 0.25)
