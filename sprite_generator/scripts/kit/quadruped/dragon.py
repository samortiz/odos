"""A dragon's parts: leather wings on the shoulders, a jointed tail ending in a spade of bone,
a ridge of spines from crown to tail, plated bands under the belly, and an ember glow in the
throat.

The wings are the avian kit's leather wing (kit.avian.body.leather_wing), folded and beaten
the same way (wing_rotations); the motions (motions.py) drive them through the pose's
wing_open, flap and bend. The tail's joints (tail_1 .. tail_n) are curled and swung by the
pose's tail_curl, tail_swing and tail_wave, as a wyvern's are.
"""
import math

from mathutils import Vector

from kit import part
from kit.avian.body import leather_wing
from kit.quadruped.head import segment

TAIL_JOINTS = 10


def tail_joints(beast):
    return [beast.joints[f"tail_{i + 1}"] for i in range(TAIL_JOINTS) if f"tail_{i + 1}" in beast.joints]


@part("dragon_wings", materials=["finger"])
def part_dragon_wings(beast, spec):
    """A pair of great leather wings set on top of the shoulders, folded along the flanks at
    rest. span (one wing, metres) and chord set their size."""
    b, m = beast.b, beast.body
    spine = beast.joints["body"]
    half = m["body_half_length"]
    span, chord = spec.get("span", m["chest_radius"] * 5), spec.get("chord", m["chest_radius"] * 2.6)
    wing = spec.get("material", "wing")
    finger = spec.get("finger", wing)
    for side, s in (("l", -1), ("r", 1)):
        at = Vector((s * m["chest_radius"] * 0.45, -half * 0.5, m["chest_radius"] * 0.85))
        shoulder, hand = leather_wing(b, spine, side, at, span, chord, wing, finger)
        b.ball(shoulder, (0, 0, 0), (m["chest_radius"] * 0.18,) * 3, "skin")  # where it meets the back
        beast.joints.update({f"wing_{side}": shoulder, f"wing_{side}_hand": hand})


@part("whip_tail", materials=["spade"])
def part_whip_tail(beast, spec):
    """A long heavy tail of jointed segments from the rump, tapering to a spade of bone. The
    motions curl and swing every joint a little, so it bends in one smooth arc."""
    b = beast.b
    length = spec.get("length", 3.0)
    r0 = spec.get("thickness", 0.25)
    droop = math.radians(spec.get("droop_deg", 12))
    material = spec.get("material", "skin")
    step = length / TAIL_JOINTS
    parent = beast.joints["tail_base"]
    joint0 = b.pivot("tail_1", parent, (0, 0, 0))
    joint0["droop"] = droop  # the rest droop; the animator adds the pose's curl to it
    beast.joints["tail_1"] = joint0
    beast.design_tail_r = r0
    parent = joint0
    for i in range(TAIL_JOINTS):
        r = r0 * (1 - i / TAIL_JOINTS) ** 0.85
        r_end = r0 * max(0.06, (1 - (i + 1) / TAIL_JOINTS) ** 0.85)
        joint = parent if i == 0 else b.pivot(f"tail_{i + 1}", parent, (0, step, 0))
        beast.joints[f"tail_{i + 1}"] = joint
        b.ball(joint, (0, 0, 0), (r * 1.02, r * 1.02, r * 0.95), material)
        segment(b, joint, (0, 0, 0), (0, step, 0), r, r_end, material)
        parent = joint
    tip = b.pivot("tail_tip", parent, (0, step, 0))
    beast.joints["tail_tip"] = tip
    spade, w = spec.get("spade", material), r0 * spec.get("spade_size", 1.6)
    # A flat, pointed spade of bone: two flattened cones back to back.
    segment(b, tip, (0, -w * 0.2, 0), (0, w * 1.1, 0), w * 0.75, w * 0.02, spade, 0.22)
    segment(b, tip, (0, w * 0.1, 0), (0, -w * 0.45, 0), w * 0.6, w * 0.1, spade, 0.22)


@part("back_ridge", materials=["tip"])
def part_back_ridge(beast, spec):
    """A ridge of tall spines from the crown down the neck and back to the tail tip,
    tallest over the shoulders."""
    b, m = beast.b, beast.body
    material = spec.get("material", "horn")
    tip = spec.get("tip", material)
    size = spec.get("size", 1.0)
    hr = m["head_radius"]
    head = beast.joints["head"]
    for i in range(2):  # on the crown, behind the horns
        at = Vector((0, hr * (0.35 + 0.35 * i), hr * 0.75))
        segment(b, head, at, at + Vector((0, hr * 0.35, hr * 0.5 * size)), hr * 0.12 * size, hr * 0.01, tip)
    neck = beast.joints["neck"]
    tilt = math.radians(m.get("neck_tilt_deg", 48))
    along = Vector((0, -math.sin(tilt), math.cos(tilt)))
    back = Vector((0, math.cos(tilt), math.sin(tilt)))  # up the crest
    length, r = m["neck_length"], m["neck_radius"]
    for i in range(6):
        t = 0.08 + 0.84 * i / 5
        at = along * length * t + back * r * (1.05 + 0.6 * (1 - t))
        h = r * (0.9 + 0.5 * (1 - t)) * size
        segment(b, neck, at, at + back * h + along * h * 0.25, r * 0.28 * size, r * 0.02, material)
    spine = beast.joints["body"]
    half, cr = m["body_half_length"], m["chest_radius"]
    torso = getattr(beast, "torso", None)
    for i in range(7):
        t = -0.95 + 1.9 * i / 6
        if torso:
            y, z, _, rz = torso.section(t)
            top = z + rz
        else:
            y, top = t * half, cr
        h = cr * (0.55 - 0.18 * abs(t + 0.4)) * size
        at = Vector((0, y, top * 0.97))
        segment(b, spine, at, at + Vector((0, h * 0.3, h)), cr * 0.14 * size, cr * 0.012, material)
    for joint in tail_joints(beast)[:-1]:
        i = int(joint.name.split("_")[1])
        rr = getattr(beast, "design_tail_r", cr * 0.4) * (1 - i / TAIL_JOINTS) ** 0.85
        segment(b, joint, (0, 0, rr * 0.9), (0, rr * 0.35, rr * (0.9 + 1.1 * size)), rr * 0.35 * size, rr * 0.03, material)


@part("belly_plates")
def part_belly_plates(beast, spec):
    """Broad plated bands across the underside of the chest and belly, and down the throat."""
    b, m = beast.b, beast.body
    material = spec.get("material", "belly")
    spine = beast.joints["body"]
    torso = getattr(beast, "torso", None)
    count = spec.get("count", 9)
    for i in range(count):
        t = -1.0 + 1.75 * i / (count - 1)
        if torso:
            y, z, rx, rz = torso.section(t)
        else:
            y, z, rx, rz = t * m["body_half_length"], 0.0, m["waist_radius"], m["waist_radius"]
        width = rx * 0.78
        b.ball(spine, (0, y, z - rz * 0.9), (width, m["body_half_length"] * 0.11, rz * 0.2), material)
    neck = beast.joints["neck"]
    tilt = math.radians(m.get("neck_tilt_deg", 48))
    along = Vector((0, -math.sin(tilt), math.cos(tilt)))
    front = Vector((0, -math.cos(tilt), -math.sin(tilt)))  # the throat side
    r = m["neck_radius"]
    for i in range(5):
        t = 0.1 + 0.8 * i / 4
        at = along * m["neck_length"] * t + front * r * (1.05 + 0.55 * (1 - t))
        b.ball(neck, tuple(at), (r * 0.75, r * 0.32, r * 0.32), material, (tilt, 0, 0))


@part("ember_throat")
def part_ember_throat(beast, spec):
    """A dull ember glow in the throat under the jaw and in the nostrils: hot coals showing
    through the scales. Give its material bright warm bands."""
    b, m = beast.b, beast.body
    hr, snout = m["head_radius"], m["snout_length"]
    material = spec.get("material", "ember")
    head = beast.joints["head"]
    b.ball(head, (0, hr * 0.05, -hr * 0.62), (hr * 0.5, hr * 0.62, hr * 0.28), material)
    for side in (-1, 1):
        b.ball(head, (side * hr * 0.16, -hr * 0.55 - snout * 0.97, hr * 0.08), (hr * 0.08,) * 3, material)
