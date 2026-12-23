"""Two-legged kit body: torso, arms, legs, head, and the weapon grip.

Imported inside Blender. Our "l" side is at -X, which is the character's right. Parts in this
folder add to it; a design lists them.
"""
import math
import random

import bpy
from mathutils import Euler, Vector

from kit.motion import smooth
from kit.shapes import Builder
from render_toon import HELD_ANGLE


def body_height(body):
    return (body["hip_height"] + body["waist_up"] + body["chest_up"] + body["neck_up"]
            + body["head_radius"] * 1.9)


def sole_points(body):
    half, length = body["foot_half_width"], body["foot_length"]
    return [Vector((x, y, -body["ankle"])) for x in (-half, half)
            for y in (-length * 0.65, 0.0, length * 0.33)]


class Kit:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints, self.held = {}, []
        self.cloth = []  # (Cloth, frame joint, weighting function)
        self.sheath = self.sheath_grip = None  # set by a weapon worn in a scabbard
        self.sheathed = []
        # Weapons in layers (weapons.py): meshes shown while the weapon is in the hand, and
        # while it is stowed on the body; and base meshes never drawn (a hidden belt_sword).
        self.layer_held, self.layer_stowed, self.hidden = [], [], []
        self.heads = []   # each head's joints: {"head": pivot, "tail": pivot} (heads in bodies.toml)
        self.thrown = []  # meshes held between both hands for part of a throw (the rock part)

    def build_body(self):
        # A design with style = "stone" (a golem) is built of fitted blocks: every ball of the
        # body becomes a block turned a little at random, and every limb a stack of them.
        if self.design.get("style") == "stone":
            restore = stone_shapes(self.b, self.design.get("seed", 7))
            try:
                self._build_body()
            finally:
                restore()
        else:
            self._build_body()

    def _build_body(self):
        b, m = self.b, self.body
        skin = "skin"
        root = b.pivot("root", None, (0, 0, 0))
        hips = b.pivot("hips", root, (0, 0, m["hip_height"]))
        waist = b.pivot("waist", hips, (0, 0, m["waist_up"]))
        chest = b.pivot("chest", waist, (0, 0, m["chest_up"]))
        width, depth = m["torso_half_width"], m["torso_half_depth"]
        b.ball(hips, (0, 0, 0), (width * 0.86, depth * 0.9, width * 0.62), skin)
        b.ball(waist, (0, 0, m["chest_up"] * 0.45), (width * 0.86, depth * 0.88, m["chest_up"] * 1.05), skin)
        b.ball(chest, (0, 0, m["shoulder_up"] * 0.42), (width, depth, m["shoulder_up"] * 0.95), skin)
        count = m.get("heads", 1)
        for index in range(count):
            self.build_head(chest, index, 0 if count == 1 else (index / (count - 1) * 2 - 1))
        self.joints.update({"root": root, "hips": hips, "waist": waist, "chest": chest, **self.heads[0],
                            "pack": b.pivot("pack", hips, (0, -depth * 0.8, -0.02)),
                            "sway": b.pivot("sway", chest, (0, depth, m["shoulder_up"]))})
        for index, joints in enumerate(self.heads[1:], 2):
            self.joints.update({f"{name}_{index}": joint for name, joint in joints.items()})
        for side, key in ((-1, "l"), (1, "r")):
            self.build_arm(chest, side, key)
            self.build_leg(hips, side, key)

    def build_head(self, chest, index, side):
        """A neck and a bare head. side runs from -1 (the character's right) to 1 on a body with
        several heads, which stand head_spread metres out from the middle on leaning necks."""
        b, m, skin = self.b, self.body, "skin"
        width, radius = m["torso_half_width"], m["head_radius"]
        out, length = side * m.get("head_spread", 0.0), m["neck_up"] - m["shoulder_up"] + 0.05
        thick = width * (0.34 if side == 0 else 0.28)
        lean = math.atan2(out * 0.5, length)
        b.cyl(chest, (out * 0.75, 0, (m["shoulder_up"] + m["neck_up"]) / 2),
              (thick, thick, length / math.cos(lean)), skin, (0, lean, 0))
        head = b.pivot(f"head_{index + 1}" if index else "head", chest, (out, 0, m["neck_up"]))
        b.ball(head, (0, 0, radius * 0.86), (radius, radius * 0.94, radius * 0.92), skin)
        b.ball(head, (0, -radius * 0.42, radius * 0.34), (radius * 0.66, radius * 0.6, radius * 0.48), skin)
        tail = b.pivot(f"tail_{index + 1}" if index else "tail", head, (0, radius * 0.55, radius * 1.45))
        self.heads.append({"head": head, "tail": tail})

    def build_arm(self, chest, side, key):
        b, m = self.b, self.body
        r = m["arm_radius"]
        shoulder = b.pivot(f"shoulder_{key}", chest, (side * m["shoulder_half"], 0, m["shoulder_up"]))
        b.limb(shoulder, m["upper_arm"], r * 1.12, r * 0.9, "skin")
        elbow = b.pivot(f"elbow_{key}", shoulder, (0, 0, -m["upper_arm"]))
        b.limb(elbow, m["forearm"] * 0.9, r * 0.94, r * 0.76, "skin")
        hand_z = -m["forearm"]
        b.ball(elbow, (0, -0.006, hand_z), (r * 1.15, r * 1.05, r * 1.25), "skin")
        b.ball(elbow, (side * -r * 0.8, -r * 0.55, hand_z + r * 0.25), (r * 0.42, r * 0.42, r * 0.56), "skin")
        self.joints.update({f"shoulder_{key}": shoulder, f"elbow_{key}": elbow})

    def build_leg(self, hips, side, key):
        b, m = self.b, self.body
        hip = b.pivot(f"hip_{key}", hips, (side * m["hip_half"], 0, -m["pelvis_drop"]))
        b.limb(hip, m["thigh"], m["thigh_radius"], m["shin_radius"] * 1.12, "skin")
        knee = b.pivot(f"knee_{key}", hip, (0, 0, -m["thigh"]))
        b.limb(knee, m["shin"], m["shin_radius"] * 1.08, m["shin_radius"] * 0.82, "skin")
        ankle = b.pivot(f"ankle_{key}", knee, (0, 0, -m["shin"]))
        half, length, height = m["foot_half_width"], m["foot_length"], m["ankle"]
        material = self.design.get("foot_material", "skin")
        b.ball(ankle, (0, -length * 0.2, -height * 0.45), (half * 1.04, length * 0.5, height * 0.62), material)
        toes = self.design.get("toe_material", material)
        for offset in (-0.62, 0.0, 0.62):
            b.ball(ankle, (offset * half, -length * 0.62, -height * 0.62),
                   (half * 0.34, length * 0.16, height * 0.34), toes)
        b.box(ankle, (0, -length * 0.16, -height + 0.012), (half * 1.9, length * 0.98, 0.024), "ink")
        self.joints.update({f"hip_{key}": hip, f"knee_{key}": knee, f"ankle_{key}": ankle})

    def build_parts(self):
        for spec in self.design.get("parts", []):
            self.build_part(spec)
        if "grip" not in self.joints:
            self.add_grip()

    def build_part(self, spec):
        """A part of the head (head.py) is built once on every head, or on the one it names
        (head = 1, the character's right, or 2)."""
        function = self.parts[spec["type"]]
        if len(self.heads) == 1 or not function.__module__.endswith(".head"):
            return function(self, spec)
        for index, joints in enumerate(self.heads, 1):
            if spec.get("head", index) == index:
                self.joints.update(joints)
                function(self, spec)
        self.joints.update(self.heads[0])

    def add_grip(self):
        self.joints["grip"] = self.b.pivot("grip", self.joints["elbow_l"],
                                           (0, -0.006, -self.body["forearm"]))
        held = self.b.pivot("held", self.joints["grip"], (0, 0, 0))
        held.rotation_euler.x = HELD_ANGLE
        self.weapon = self.b.pivot("blade", held, (0, 0, 0))
        self.tip = Vector((0, 0, 0.1))
        return self.weapon


def stone_shapes(b, seed):
    """Swaps the builder's ball and limb for rough blocks until the returned function is
    called. Blocks are a little smaller than the ball they stand for, so the silhouette keeps
    the body's proportions."""
    rng = random.Random(seed)
    ball, limb, box = b.ball, b.limb, b.box

    def turn(rot):
        return tuple(r + math.radians(rng.uniform(-9, 9)) for r in rot)

    def block(parent, loc, scale, color, rot=(0, 0, 0)):
        return box(parent, loc, tuple(s * 1.72 for s in scale), color, turn(rot))

    def stack(parent, length, r_top, r_bottom, color):
        count = max(2, round(length / (1.6 * max(r_top, r_bottom))))
        for i in range(count):
            t = (i + 0.5) / count
            r = r_top + (r_bottom - r_top) * t
            box(parent, (0, 0, -length * t), (r * 1.75, r * 1.6, length / count * 0.97), color, turn((0, 0, 0)))
        block(parent, (0, 0, 0), (r_top * 0.95,) * 3, color)

    b.ball, b.limb = block, stack

    def restore():
        b.ball, b.limb = ball, limb
    return restore


def turn_heads(joints, count, base, looks, t):
    """Turn each head of a many-headed body on its own at phase t of a clip. base is the head's
    rotation from the clip; looks is the clip's [[phase, [yaw, pitch, roll], ...one per head]],
    in degrees: yaw to the character's left, pitch down, roll onto the left shoulder."""
    for index in range(count):
        angles = [0.0, 0.0, 0.0]
        if looks:
            keys = [(k[0], k[1 + index]) for k in looks]
            before = max((k for k in keys if k[0] <= t), key=lambda k: k[0], default=keys[0])
            after = min((k for k in keys if k[0] > t), key=lambda k: k[0], default=keys[-1])
            blend = smooth((t - before[0]) / (after[0] - before[0])) if after[0] > before[0] else 0.0
            angles = [a + (b - a) * blend for a, b in zip(before[1], after[1])]
        yaw, pitch, roll = (math.radians(a) for a in angles)
        joint = joints[f"head_{index + 1}" if index else "head"]
        joint.rotation_mode = "QUATERNION"
        joint.rotation_quaternion = base @ Euler((pitch, roll, yaw), "XYZ").to_quaternion()


def sides(spec):
    return {"both": (-1, 1), "right": (-1,), "left": (1,)}[spec.get("side", "both")]


def build_character(design, body, ramps, parts):
    """Return the same joints, meshes, and props as the hand-built character.

    parts maps each part name to its function.
    """
    kit = Kit(design, body, ramps)
    kit.parts = parts
    kit.build_body()
    kit.build_parts()
    # Layered gear: built on the same joints after the base, its meshes listed by layer so the
    # renderer can draw each layer on its own (render_rigged.py).
    layers = {}
    for layer in design.get("layers", []):
        start = len(kit.b.meshes)
        for spec in layer["parts"]:
            kit.build_part(spec)
        layers[layer["name"]] = [obj for obj, _ in kit.b.meshes[start:]]
    bpy.context.view_layer.update()
    pieces = []
    for piece, frame, weigh in kit.cloth:
        weights, free, colliders = weigh(piece.place(frame))
        piece.bind(kit.joints, weights, free, colliders)
        pieces.append(piece)
    props = {"held": kit.held, "sheathed": kit.sheathed, "blade": kit.weapon, "tip": kit.tip,
             "always_held": kit.sheath is None, "cloth": pieces, "layers": layers,
             "layer_held": kit.layer_held, "layer_stowed": kit.layer_stowed, "hidden": kit.hidden,
             "thrown": kit.thrown, "forearm": body["forearm"], "heads": len(kit.heads)}
    if kit.sheath is not None:  # the draw and sheathe animations move the sword between these
        props.update(sheath=kit.sheath, sheath_grip=kit.sheath_grip)
    return kit.joints, kit.b.meshes, props
