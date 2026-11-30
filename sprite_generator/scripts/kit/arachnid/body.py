"""Eight-legged kit body (imported inside Blender).

A cephalothorax (the spine joint, at the front) with an abdomen behind it on a pivot,
chelicerae with fangs, and two pedipalps. Eight legs spread out from the cephalothorax; each
has an upper (femur), lower (tibia), and tarsus segment. Motion is in motions.py; parts in
this folder add to the body.
"""
import math

import bpy
from mathutils import Vector

from kit.shapes import Builder, cone

UP = Vector((0, 0, 1))


PAIRS = (1, 2, 3, 4)


LEGS = tuple(f"leg{n}_{s}" for n in PAIRS for s in "lr")


SPREAD_DEG = {1: 32, 2: 72, 3: 108, 4: 148}   # angle from straight ahead to each leg pair


def leg_side(leg):
    return -1 if leg.endswith("_l") else 1  # "l" is the character's right, at -X


def leg_pair(leg):
    return int(leg[3])


def outward(leg):
    """The leg's horizontal direction out from the body, in the spine's frame."""
    angle = math.radians(SPREAD_DEG[leg_pair(leg)])
    return Vector((leg_side(leg) * math.sin(angle), -math.cos(angle), 0))


def leg_sizes(body, leg):
    scale = body["outer_leg_scale"] if leg_pair(leg) in (1, 4) else 1.0
    return body["femur"] * scale, body["tibia"] * scale, body["tarsus"] * scale


def leg_top(body, leg):
    return outward(leg) * body["thorax_radius"] * 0.85 + Vector((0, 0, -body["leg_drop"]))


def ankle_lift(body, leg):
    """The ankle (top of the tarsus) relative to the foot tip."""
    _, _, tarsus = leg_sizes(body, leg)
    return -outward(leg) * tarsus * 0.35 + UP * tarsus * 0.94


class Spider:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints = {}

    def build(self):
        b, m, j = self.b, self.body, self.joints
        root = b.pivot("root", None, (0, 0, 0))
        spine = b.pivot("body", root, (0, 0, m["body_height"]))
        j.update(root=root, body=spine)
        for name in ("pack", "tail", "sway"):  # driven by the render loop; unused here
            j[name] = b.pivot(name, spine, (0, 0, 0))
        tr = m["thorax_radius"]
        b.ball(spine, (0, 0, 0), (tr, tr * 1.15, tr * 0.7), "skin")
        b.ball(spine, (0, -tr * 0.55, tr * 0.18), (tr * 0.68, tr * 0.6, tr * 0.55), "skin")  # head
        ar = m["abdomen_radius"]
        abdomen = b.pivot("abdomen", spine, (0, tr * 1.05, tr * 0.1))
        if m.get("abdomen_style") == "segmented":
            # A scorpion's: a long, flat abdomen of overlapping plates, widest near the front.
            for i in range(6):
                t = i / 5
                width = ar * (0.95 - 0.35 * t)
                b.ball(abdomen, (0, ar * (0.25 + 0.5 * i), ar * 0.05), (width, ar * 0.34, ar * 0.42), "skin")
        else:
            b.ball(abdomen, (0, ar * 0.95, ar * 0.25), (ar * 0.88, ar * 1.15, ar * 0.85), "skin")
        j["abdomen"] = abdomen
        self.build_mouth(spine)
        for leg in LEGS:
            self.build_leg(spine, leg)

    def build_mouth(self, spine):
        b, m, tr = self.b, self.body, self.body["thorax_radius"]
        for side, key in ((-1, "l"), (1, "r")):
            fang = b.pivot(f"fang_{key}", spine, (side * tr * 0.22, -tr * 1.05, 0.0))
            cone(b, fang, (0, -0.01, -tr * 0.25), tr * 0.17, tr * 0.1, tr * 0.5, "skin",
                 (math.radians(-15), 0, 0))
            palp = b.pivot(f"palp_{key}", spine, (side * tr * 0.45, -tr * 0.95, -tr * 0.05))
            length = m["femur"] * 0.38
            b.limb(palp, length, m["leg_radius"] * 0.8, m["leg_radius"] * 0.7, "skin")
            self.joints.update({f"fang_{key}": fang, f"palp_{key}": palp})

    def build_leg(self, spine, leg):
        b, r = self.b, self.body["leg_radius"]
        femur, tibia, tarsus = leg_sizes(self.body, leg)
        upper = b.pivot(f"{leg}_upper", spine, leg_top(self.body, leg))
        b.limb(upper, femur, r * 1.25, r * 1.05, "skin")
        lower = b.pivot(f"{leg}_lower", upper, (0, 0, -femur))
        b.limb(lower, tibia, r * 1.05, r * 0.75, "skin")
        foot = b.pivot(f"{leg}_tarsus", lower, (0, 0, -tibia))
        b.limb(foot, tarsus, r * 0.72, r * 0.5, "skin")
        b.ball(foot, (0, 0, -tarsus), (r * 0.85,) * 3, "ink")  # the tip the drift check follows
        self.joints.update({f"{leg}_upper": upper, f"{leg}_lower": lower, f"{leg}_tarsus": foot})

    def build_parts(self):
        for spec in self.design.get("parts", []):
            self.parts[spec["type"]](self, spec)


def build_character(design, body, ramps, parts):
    """Build the body, then the design's parts. parts maps each part name to its function."""
    spider = Spider(design, body, ramps)
    spider.parts = parts
    spider.build()
    spider.build_parts()
    blade = spider.b.pivot("blade", spider.joints["root"], (0, 0, 0))  # no held weapon
    props = {"held": [], "sheathed": [], "blade": blade, "tip": Vector((0, 0, 0)),
             "always_held": False, "cloth": []}
    bpy.context.view_layer.update()
    return spider.joints, spider.b.meshes, props
