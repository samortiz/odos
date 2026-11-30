"""Bird kit body (imported inside Blender).

The body is an egg along the facing direction (-Y) with a neck and head in front, a tail fan
behind, two wings, and two legs. Each wing has a shoulder and a hand joint; folded, the arm
points back along the body's side and the hand shortens (its pivot is scaled) so the wing
lies flat against the body. Each leg is a feathered upper segment, a bare scaly lower
segment (the tarsus), and a foot of four toes. Motion is in motions.py.

Optional materials recolour parts of the body; each falls back as listed:
  head -> skin, wing -> skin, wingtip -> wing, tail -> wing, legs -> skin,
  finger -> wingtip (a leather wing's bones).

Body options beyond a bird's:
  wing_style = "leather"   a bat's or a wyvern's wing: a membrane stretched between the arm
                           and three long fingers, its trailing edge scalloped between them,
                           with a thumb claw at the wrist (build_leather_wing)
  tail_style = "none"      no tail fan (a bat)
  tail_style = "whip"      a long tail of `tail_segments` (8) jointed pivots, tapering from
                           `tail_radius`, which the motions curl and swing (a wyvern)
"""
import math

import bpy
from mathutils import Vector

from kit.shapes import Builder, cone

SIDES = ("l", "r")


def side_sign(side):
    return -1 if side == "l" else 1  # "l" is the bird's right, at -X


def segment(b, parent, start, end, r_start, r_end, material, flat=1.0):
    """A tapered cone from start to end in the parent's frame; flat < 1 flattens it."""
    start, end = Vector(start), Vector(end)
    axis = end - start
    rot = axis.to_track_quat("Z", "Y").to_euler()
    return cone(b, parent, tuple((start + end) / 2), r_start, r_end, axis.length, material, rot,
                (1, flat, 1))


def prism(b, parent, outline, thick, material, name="membrane"):
    """A thin flat plate in the parent's XY plane: the outline (x, y) points, fanned from
    their centre, given `thick` metres of thickness."""
    cx = sum(p[0] for p in outline) / len(outline)
    cy = sum(p[1] for p in outline) / len(outline)
    n = len(outline)
    verts = [(x, y, thick / 2) for x, y in outline] + [(x, y, -thick / 2) for x, y in outline]
    verts += [(cx, cy, thick / 2), (cx, cy, -thick / 2)]
    top, bottom = 2 * n, 2 * n + 1
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((top, i, j))
        faces.append((bottom, n + j, n + i))
        faces.append((i, n + i, n + j, j))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    # Outward normals whichever way round the outline runs.
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent
    b.meshes.append((obj, material))
    return obj


def leather_wing(b, parent, side, at, span, chord, wing, finger):
    """A bat's or a wyvern's (or a dragon's) wing on `parent` at `at`: a membrane between the
    arm and three long fingers, its trailing edge scalloped between the tips, with a thumb claw
    at the wrist. The arm runs out along the side (x) with the chord behind it (+y), as a
    feathered wing's does, so wing_rotations folds and beats it the same way. Returns the
    shoulder and hand pivots (named wing_<side> and wing_<side>_hand)."""
    s = side_sign(side)
    arm_len, hand_len = span * 0.4, span * 0.6
    thick = max(0.004, chord * 0.025)
    bone = max(0.004, chord * 0.045)
    shoulder = b.pivot(f"wing_{side}", parent, at)
    segment(b, shoulder, (0, 0, 0), (s * arm_len, 0, 0), bone * 1.6, bone * 1.2, finger)
    b.ball(shoulder, (s * arm_len, 0, 0), (bone * 1.5,) * 3, finger)  # the wrist
    prism(b, shoulder, [(0, -chord * 0.04), (s * arm_len, -chord * 0.02), (s * arm_len, chord * 0.38),
                        (s * arm_len * 0.55, chord * 0.62), (0, chord * 0.9)], thick, wing)
    hand = b.pivot(f"wing_{side}_hand", shoulder, (s * arm_len, 0, 0))
    tips = [(s * hand_len, chord * 0.04), (s * hand_len * 0.82, chord * 0.58), (s * hand_len * 0.5, chord * 0.95)]
    wrist_back = (0, chord * 0.38)

    def scallop(a, c):
        mx, my = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
        return (mx * 0.8, my * 0.8 + chord * 0.03)
    outline = [(0, -chord * 0.02), tips[0], scallop(tips[0], tips[1]), tips[1],
               scallop(tips[1], tips[2]), tips[2], scallop(tips[2], wrist_back), wrist_back]
    prism(b, hand, outline, thick, wing)
    for i, (x, y) in enumerate(tips):
        segment(b, hand, (0, 0, 0), (x, y, 0), bone * (1.2 - 0.15 * i), bone * 0.45, finger)
    # The thumb: a hooked claw at the wrist's leading edge.
    segment(b, hand, (0, -chord * 0.02, 0), (s * hand_len * 0.06, -chord * 0.12, bone), bone * 1.2, bone * 0.2, finger)
    return shoulder, hand


def wing_rotations(side, open_, flap, bend):
    """The shoulder rotation and the hand's (rotation, x scale) for a wing folded back along
    the side (open_ 0) or spread and beating (open_ 1; flap and bend in degrees, up positive).
    The hand's pivot is scaled short when folded so the wing lies flat."""
    from mathutils import Euler, Quaternion
    s = side_sign(side)
    folded = Euler((0, -s * math.radians(80), 0)).to_quaternion() @ \
        Euler((math.radians(-8), 0, s * math.radians(92))).to_quaternion()
    spread = Euler((0, -s * math.radians(flap), 0)).to_quaternion()
    hand = Euler((0, -s * math.radians(bend), 0)).to_quaternion()
    return folded.slerp(spread, open_), (Quaternion().slerp(hand, open_), 0.32 + 0.68 * open_)


def tail_segments(body):
    return int(body.get("tail_segments", 8)) if body.get("tail_style") == "whip" else 0


def hip_offset(body, side):
    return Vector((side_sign(side) * body["leg_spread"], body["hip_y"], -body["hip_drop"]))


def shoulder_offset(body, side):
    return Vector((side_sign(side) * body["body_width"] * 0.72, -body["body_length"] * 0.4,
                   body["body_depth"] * 0.4))


def neck_offset(body):
    return Vector((0, -body["body_length"] * 0.72, body["body_depth"] * 0.35))


def neck_direction(body):
    tilt = math.radians(body["neck_tilt_deg"])
    return Vector((0, -math.sin(tilt), math.cos(tilt)))


class Bird:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints = {}
        colours = design.get("materials", {})

        def pick(*names):
            return next((n for n in names if n in colours), "skin")
        self.mat = {"head": pick("head"), "wing": pick("wing"), "wingtip": pick("wingtip", "wing"),
                    "tail": pick("tail", "wing"), "legs": pick("legs"),
                    "finger": pick("finger", "wingtip", "wing")}

    def build(self):
        b, m, j = self.b, self.body, self.joints
        root = b.pivot("root", None, (0, 0, 0))
        spine = b.pivot("body", root, (0, 0, m["body_height"]))
        j.update(root=root, body=spine)
        for name in ("pack", "tail", "sway"):  # driven by the render loop; unused here
            j[name] = b.pivot(name, spine, (0, 0, 0))
        length, width, depth = m["body_length"], m["body_width"], m["body_depth"]
        b.ball(spine, (0, 0, 0), (width, length, depth), "skin")
        b.ball(spine, (0, -length * 0.45, depth * 0.1), (width * 0.92, length * 0.55, depth * 0.95), "skin")
        for side in SIDES:
            self.build_leg(spine, side)
            self.build_wing(spine, side)
        self.build_neck(spine)
        self.build_tail(spine)

    def build_leg(self, spine, side):
        b, m = self.b, self.body
        upper_len, lower_len, r = m["leg_upper"], m["leg_lower"], m["leg_radius"]
        upper = b.pivot(f"leg_{side}_upper", spine, hip_offset(m, side))
        b.ball(upper, (0, 0, -upper_len * 0.45), (r * 2.6, r * 2.9, upper_len * 0.62), "skin")  # drumstick
        b.limb(upper, upper_len, r * 1.6, r * 1.1, "skin")
        lower = b.pivot(f"leg_{side}_lower", upper, (0, 0, -upper_len))
        b.limb(lower, lower_len, r, r * 0.9, self.mat["legs"])
        foot = b.pivot(f"leg_{side}_foot", lower, (0, 0, -lower_len))
        toe, legs = m["foot_length"], self.mat["legs"]
        for angle in (-28, 0, 28):  # three toes forward and one back, flat on the ground
            a = math.radians(angle)
            tip = Vector((math.sin(a) * toe, -math.cos(a) * toe, -r * 0.6))
            segment(b, foot, (0, 0, -r * 0.6), tip, r * 0.85, r * 0.45, legs)
        segment(b, foot, (0, 0, -r * 0.6), (0, toe * 0.45, -r * 0.6), r * 0.8, r * 0.45, legs)
        if m.get("webbed"):
            b.ball(foot, (0, -toe * 0.55, -r * 0.6), (toe * 0.45, toe * 0.4, r * 0.25), legs)
        self.joints.update({f"leg_{side}_upper": upper, f"leg_{side}_lower": lower,
                            f"leg_{side}_foot": foot})

    def build_wing(self, spine, side):
        if self.body.get("wing_style") == "leather":
            return self.build_leather_wing(spine, side)
        b, m, s = self.b, self.body, side_sign(side)
        span, chord = m["wing_length"], m["wing_chord"]
        arm_len, hand_len = span * 0.42, span * 0.58
        thick = max(0.006, chord * 0.12)
        shoulder = b.pivot(f"wing_{side}", spine, shoulder_offset(m, side))
        b.ball(shoulder, (s * arm_len * 0.5, chord * 0.12, 0), (arm_len * 0.62, chord * 0.5, thick), self.mat["wing"])
        hand = b.pivot(f"wing_{side}_hand", shoulder, (s * arm_len, 0, 0))
        b.ball(hand, (s * hand_len * 0.35, chord * 0.12, 0), (hand_len * 0.45, chord * 0.42, thick * 0.9),
               self.mat["wing"])
        segment(b, hand, (s * hand_len * 0.45, chord * 0.1, 0), (s * hand_len, chord * 0.32, 0),
                chord * 0.34, chord * 0.06, self.mat["wingtip"], max(0.08, thick / chord * 0.8))
        self.joints.update({f"wing_{side}": shoulder, f"wing_{side}_hand": hand})

    def build_leather_wing(self, spine, side):
        """A membrane between the arm and three long fingers (leather_wing)."""
        m = self.body
        shoulder, hand = leather_wing(self.b, spine, side, shoulder_offset(m, side), m["wing_length"],
                                      m["wing_chord"], self.mat["wing"], self.mat["finger"])
        self.joints.update({f"wing_{side}": shoulder, f"wing_{side}_hand": hand})

    def build_neck(self, spine):
        b, m = self.b, self.body
        neck = b.pivot("neck", spine, neck_offset(m))
        along, length, r = neck_direction(m), m["neck_length"], m["neck_radius"]
        # Enough balls that a long neck (over four radii) reads as one smooth column; a
        # bird's has three.
        count = 3 if length <= r * 4 else math.ceil(length / (r * 0.8)) + 1
        for i in range(count):
            t = i / (count - 1)
            b.ball(neck, tuple(along * length * t), (r * (1.2 - 0.25 * t),) * 3, "skin" if t < 0.6 else self.mat["head"])
        head = b.pivot("head", neck, tuple(along * length))
        hr = m["head_radius"]
        b.ball(head, (0, -hr * 0.1, hr * 0.1), (hr * 0.9, hr * 1.05, hr * 0.92), self.mat["head"])
        tip = b.pivot("beak_tip", head, (0, -hr * 0.85 - m["beak_length"], 0))
        self.joints.update(neck=neck, head=head, beak_tip=tip)

    def build_tail(self, spine):
        b, m = self.b, self.body
        length = m["tail_length"]
        base = b.pivot("tail_base", spine, (0, m["body_length"] * 0.8, m["body_depth"] * 0.15))
        style = m.get("tail_style", "fan")
        if style == "none":
            self.joints["tail_base"] = base
            return
        if style == "whip":
            # A chain of jointed segments, each a tapering cone with a ball at its root.
            n, r0 = tail_segments(m), m["tail_radius"]
            step = length / n
            parent = base
            for i in range(n):
                r = r0 * (1 - i / n) ** 0.9
                r_end = r0 * max(0.08, (1 - (i + 1) / n) ** 0.9)
                joint = b.pivot(f"tail_{i + 1}", parent, (0, 0, 0) if i == 0 else (0, step, 0))
                b.ball(joint, (0, 0, 0), (r * 1.02, r * 1.02, r * 1.02), self.mat["tail"] if i else "skin")
                segment(b, joint, (0, 0, 0), (0, step, 0), r, r_end, self.mat["tail"])
                self.joints[f"tail_{i + 1}"] = joint
                parent = joint
            self.joints["tail_tip"] = b.pivot("tail_tip", parent, (0, step, 0))
            self.joints["tail_base"] = base
            return
        up = math.radians(m.get("tail_angle_deg", 10))
        along = Vector((0, math.cos(up), math.sin(up)))
        width = m["tail_width"]
        segment(b, base, (0, 0, 0), along * length, width * 0.45, width, self.mat["tail"], 0.18)
        self.joints["tail_base"] = base

    def build_parts(self):
        for spec in self.design.get("parts", []):
            self.parts[spec["type"]](self, spec)


def build_character(design, body, ramps, parts):
    """Build the body, then the design's parts. parts maps each part name to its function."""
    bird = Bird(design, body, ramps)
    bird.parts = parts
    bird.build()
    bird.build_parts()
    blade = bird.b.pivot("blade", bird.joints["root"], (0, 0, 0))  # no held weapon
    props = {"held": [], "sheathed": [], "blade": blade, "tip": Vector((0, 0, 0)),
             "always_held": False, "cloth": []}
    bpy.context.view_layer.update()
    return bird.joints, bird.b.meshes, props
