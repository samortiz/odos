"""Bird parts: face, beak, comb and wattles, crest, breast, neck ring, and wing bars; and for
bats and wyverns, ears, a nose leaf, fangs, horns, spines and a tail sting."""
import math

from kit import part
from mathutils import Vector

from kit.avian.body import SIDES, neck_direction, segment, side_sign, tail_segments


@part("bird_face", materials=["eye"])
def part_bird_face(bird, spec):
    """Round eyes on the sides of the head."""
    b, hr = bird.b, bird.body["head_radius"]
    head = bird.joints["head"]
    for side in (-1, 1):
        b.ball(head, (side * hr * 0.72, -hr * 0.35, hr * 0.28), (hr * 0.2, hr * 0.2, hr * 0.2),
               spec.get("eye", "eye"))
        b.ball(head, (side * hr * 0.84, -hr * 0.38, hr * 0.28), (hr * 0.09, hr * 0.1, hr * 0.1), "ink")


@part("beak", materials=["spot"])
def part_beak(bird, spec):
    """The beak. style = "pointed" (songbirds and fowl), "hooked" (gulls, with an optional
    red spot), or "bill" (ducks: long, flat, and wide)."""
    b, m = bird.b, bird.body
    head, hr, length = bird.joints["head"], m["head_radius"], m["beak_length"]
    r = m["beak_radius"]
    material, style = spec.get("material", "beak"), spec.get("style", "pointed")
    start = (0, -hr * 0.72, 0)
    end = (0, -hr * 0.85 - length, -r * 0.2)
    if style == "bill":
        segment(b, head, start, end, r * 1.2, r * 0.95, material, 0.38)
        b.ball(head, (0, -hr * 0.85 - length * 0.92, -r * 0.2), (r * 0.95, r * 0.6, r * 0.38), material)
        return
    segment(b, head, start, end, r, r * 0.15, material, 0.8)
    if style == "hooked":
        segment(b, head, (0, -hr * 0.8 - length * 0.85, r * 0.05), (0, -hr * 0.85 - length * 1.02, -r * 0.6),
                r * 0.4, r * 0.1, material)
        if spec.get("spot"):
            b.ball(head, (0, -hr * 0.85 - length * 0.75, -r * 0.55), (r * 0.42, r * 0.35, r * 0.3), spec["spot"])


@part("comb", materials=["wattle"])
def part_comb(bird, spec):
    """A fleshy serrated comb on the crown and wattles under the beak, as on a hen."""
    b, hr = bird.b, bird.body["head_radius"]
    head = bird.joints["head"]
    material = spec.get("material", "comb")
    size = spec.get("size", 1.0)
    for i, y in enumerate((-0.55, -0.15, 0.25, 0.6)):
        height = hr * (0.42 + 0.12 * (i in (1, 2))) * size
        segment(b, head, (0, y * hr, hr * 0.7), (0, (y + 0.08) * hr, hr * 0.7 + height), hr * 0.2 * size,
                hr * 0.08, material, 0.5)
    wattle = spec.get("wattle", material)
    for side in (-1, 1):
        b.ball(head, (side * hr * 0.15, -hr * 0.85, -hr * 0.55), (hr * 0.16, hr * 0.14, hr * 0.3 * size), wattle)


@part("crest")
def part_crest(bird, spec):
    """A short raised crest of feathers on the crown, as on a lark. back_deg lays it back
    from upright toward the nape (a heron's plume trails behind the head at about 75)."""
    b, hr = bird.b, bird.body["head_radius"]
    head = bird.joints["head"]
    length = hr * spec.get("length", 0.8)
    back = math.radians(spec.get("back_deg", 0))
    tip = (0, hr * 0.45 + length * math.sin(back), hr * 0.75 + length * math.cos(back))
    segment(b, head, (0, -hr * 0.1, hr * 0.75), tip, hr * 0.32, hr * 0.05,
            spec.get("material", "skin"), 0.45)


@part("breast")
def part_breast(bird, spec):
    """A paler or brighter breast and belly."""
    b, m = bird.b, bird.body
    spine = bird.joints["body"]
    length, width, depth = m["body_length"], m["body_width"], m["body_depth"]
    b.ball(spine, (0, -length * 0.4, -depth * 0.12), (width * 0.86, length * 0.62, depth * 0.9),
           spec.get("material", "skin"))


@part("neck_ring")
def part_neck_ring(bird, spec):
    """A narrow ring around the base of the neck, as on a mallard drake."""
    b, m = bird.b, bird.body
    neck, r = bird.joints["neck"], m["neck_radius"]
    tilt = math.radians(m["neck_tilt_deg"])
    at = m["neck_length"] * spec.get("at", 0.55)
    b.cyl(neck, (0, -math.sin(tilt) * at, math.cos(tilt) * at), (r * 1.02, r * 1.02, r * 0.16),
          spec.get("material", "skin"), (tilt, 0, 0))


@part("wing_bar")
def part_wing_bar(bird, spec):
    """A coloured band across each folded wing (a duck's speculum, a gull's white trailing
    edge)."""
    b, m = bird.b, bird.body
    span, chord = m["wing_length"], m["wing_chord"]
    thick = max(0.006, chord * 0.12)
    for side in SIDES:
        s = side_sign(side)
        shoulder = bird.joints[f"wing_{side}"]
        b.ball(shoulder, (s * span * 0.32, chord * 0.42, 0), (span * 0.2, chord * 0.18, thick * 1.15),
               spec.get("material", "skin"))


# ----- bats and wyverns ----------------------------------------------------------------

@part("bat_ears", materials=["inner"])
def part_bat_ears(bird, spec):
    """Big upright ears, tall rounded triangles with a paler inner face (a bat)."""
    b, hr = bird.b, bird.body["head_radius"]
    head = bird.joints["head"]
    length = hr * spec.get("length", 1.5)
    material = spec.get("material", "skin")
    inner = spec.get("inner", material)
    for side in (-1, 1):
        base = (side * hr * 0.5, hr * 0.05, hr * 0.55)
        tip = (side * hr * (0.75 + 0.25 * spec.get("spread", 1.0)), hr * 0.15, hr * 0.55 + length)
        segment(b, head, base, tip, hr * 0.42, hr * 0.06, material, 0.3)
        segment(b, head, (base[0], base[1] - hr * 0.06, base[2] + hr * 0.1),
                (tip[0] * 0.95, tip[1] - hr * 0.05, tip[2] - length * 0.2), hr * 0.28, hr * 0.04, inner, 0.2)


@part("nose_leaf")
def part_nose_leaf(bird, spec):
    """A pug snout with an upturned leaf of skin over the nostrils (a bat's)."""
    b, hr = bird.b, bird.body["head_radius"]
    head = bird.joints["head"]
    material = spec.get("material", "skin")
    b.ball(head, (0, -hr * 0.85, -hr * 0.12), (hr * 0.45, hr * 0.32, hr * 0.38), material)
    segment(b, head, (0, -hr * 1.05, -hr * 0.05), (0, -hr * 1.05, hr * 0.42), hr * 0.22, hr * 0.06, material, 0.35)


@part("fangs")
def part_fangs(bird, spec):
    """Two pale fangs below the snout."""
    b, hr = bird.b, bird.body["head_radius"]
    head = bird.joints["head"]
    length = hr * spec.get("length", 0.35)
    for side in (-1, 1):
        segment(b, head, (side * hr * 0.2, -hr * 0.9, -hr * 0.35), (side * hr * 0.2, -hr * 0.95, -hr * 0.35 - length),
                hr * 0.08, hr * 0.015, spec.get("material", "fang"))


@part("horns", materials=["tip"])
def part_horns(bird, spec):
    """A pair of horns swept back from the crown, darker at the tips (a wyvern's)."""
    b, hr = bird.b, bird.body["head_radius"]
    head = bird.joints["head"]
    length = hr * spec.get("length", 1.6)
    material = spec.get("material", "horn")
    tip = spec.get("tip", material)
    for side in (-1, 1):
        root = Vector((side * hr * 0.42, hr * 0.15, hr * 0.6))
        mid = root + Vector((side * length * 0.12, length * 0.55, length * 0.32))
        end = mid + Vector((side * length * 0.05, length * 0.45, length * 0.05))
        segment(b, head, root, mid, hr * 0.2, hr * 0.12, material)
        segment(b, head, mid, end, hr * 0.12, hr * 0.02, tip)


@part("spines")
def part_spines(bird, spec):
    """A row of spines down the neck, the back and the tail."""
    b, m = bird.b, bird.body
    material = spec.get("material", "horn")
    size = spec.get("size", 1.0)
    neck = bird.joints["neck"]
    along, length, r = neck_direction(m), m["neck_length"], m["neck_radius"]
    back = Vector((0, -along.z, along.y))  # the back of the neck: perpendicular, behind and up
    if back.z < 0:
        back = -back
    count = max(3, int(length / (r * 1.2)))
    for i in range(count):
        t = 0.1 + 0.85 * i / max(1, count - 1)
        at = along * length * t + back * r * 0.95
        segment(b, neck, at, at + back * r * 0.9 * size, r * 0.3 * size, r * 0.03, material)
    spine = bird.joints["body"]
    length_b, depth = m["body_length"], m["body_depth"]
    for i in range(5):
        y = -length_b * 0.55 + i * length_b * 0.3
        z = depth * math.sqrt(max(0.0, 1 - (y / length_b) ** 2))
        segment(b, spine, (0, y, z * 0.96), (0, y + depth * 0.15, z + depth * 0.4 * size), depth * 0.14 * size,
                depth * 0.015, material)
    for i in range(1, tail_segments(m) - 1):
        joint = bird.joints[f"tail_{i}"]
        rr = m["tail_radius"] * (1 - i / tail_segments(m)) ** 0.9
        segment(b, joint, (0, 0, rr * 0.9), (0, rr * 0.4, rr * 0.9 + rr * 1.2 * size), rr * 0.4 * size, rr * 0.04, material)


@part("tail_sting", materials=["barb"])
def part_tail_sting(bird, spec):
    """A venom bulb and a barbed sting at the end of a whip tail."""
    b, m = bird.b, bird.body
    tip = bird.joints["tail_tip"]
    r = m["tail_radius"] * spec.get("size", 0.9)
    material = spec.get("material", "skin")
    barb = spec.get("barb", "sting")
    b.ball(tip, (0, r * 0.6, 0), (r * 0.9, r * 1.4, r * 0.8), material)
    segment(b, tip, (0, r * 1.6, 0), (0, r * 4.2, -r * 0.4), r * 0.55, r * 0.04, barb)
    for side in (-1, 1):
        segment(b, tip, (0, r * 2.6, 0), (side * r * 0.9, r * 2.0, r * 0.1), r * 0.22, r * 0.03, barb)
