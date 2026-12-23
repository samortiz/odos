"""Soft kit bodies with no limbs to speak of: a slime, a walking mushroom (imported inside Blender).

Everything hangs on the `body` pivot, which the animator (motions.py) squashes and leans; a `reach` pivot at
the front throws a lobe of slime forward, and a mushroom's cap has a pivot of its own, with root feet and a
puff of spores.

Body fields (bodies.toml): style ("slime", "mushroom"), radius (of the slime, or the cap), height (of the
slime, or the stalk), and optionally spores (how many balls in the puff, 14), stalk (its radius as a
share of the cap's, 0.4).
"""
import math

import bpy
from mathutils import Vector

from kit.shapes import Builder, cone, torus


class Ooze:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints = {}

    def colour(self, *names):
        return next((n for n in names if n in self.b.colors), "skin")

    def build(self):
        b, j = self.b, self.joints
        root = b.pivot("root", None, (0, 0, 0))
        core = b.pivot("body", root, (0, 0, 0))
        j.update(root=root, body=core)
        for name in ("pack", "tail", "sway"):  # driven by the render loop; unused here
            j[name] = b.pivot(name, core, (0, 0, 0))
        getattr(self, f"build_{self.body['style']}")(core)

    def build_slime(self, core):
        b, m = self.b, self.body
        r, h = m["radius"], m["height"]
        b.ball(core, (0, 0, h * 0.42), (r * 0.8, r * 0.8, h * 0.62), "skin")
        b.ball(core, (r * 0.1, r * 0.14, h * 0.66), (r * 0.5, r * 0.5, h * 0.42), self.colour("light"))
        for i in range(7):  # the skirt it spreads on the ground
            a = 2 * math.pi * i / 7 + 0.3
            k = 0.74 + 0.16 * math.sin(i * 2.3)
            b.ball(core, (r * k * math.cos(a), r * k * math.sin(a), h * 0.14), (r * 0.36, r * 0.36, h * 0.2), self.colour("dark"))
        for i in range(5):  # bubbles in its back
            a = 2.4 * i + 0.5
            b.ball(core, (r * 0.46 * math.cos(a), r * 0.46 * math.sin(a), h * (0.72 + 0.12 * math.sin(i))), (r * (0.09 + 0.02 * (i % 3)),) * 3, self.colour("bubble", "light"))
        reach = b.pivot("reach", core, (0, -r * 0.35, h * 0.35))
        self.joints["reach"] = reach
        b.ball(reach, (0, -r * 0.3, 0), (r * 0.42, r * 0.5, h * 0.36), "skin")
        b.ball(reach, (0, -r * 0.62, h * 0.02), (r * 0.22, r * 0.2, h * 0.18), self.colour("maw", "dark"))

    def build_mushroom(self, core):
        b, m = self.b, self.body
        r, h = m["radius"], m["height"]
        s = r * m.get("stalk", 0.4)
        stem = self.colour("stem")
        for i in range(4):  # root feet
            a = math.pi / 4 + i * math.pi / 2
            foot = b.pivot(f"foot_{i}", self.joints["root"], (s * 0.95 * math.cos(a), s * 0.95 * math.sin(a), 0))
            self.joints[f"foot_{i}"] = foot
            b.ball(foot, (0, -s * 0.12, s * 0.22), (s * 0.42, s * 0.55, s * 0.26), self.colour("root", "stem"))
        cone(b, core, (0, 0, h * 0.5), s * 1.05, s * 0.72, h, stem)
        b.ball(core, (0, 0, h * 0.14), (s * 1.15, s * 1.15, h * 0.2), stem)
        torus(b, core, (0, 0, h * 0.72), s * 0.9, s * 0.16, self.colour("ring", "stem"))
        for side in (-1, 1):  # two dark hollows that serve for eyes, with a gleam in them
            b.ball(core, (side * s * 0.36, -s * 0.78, h * 0.5), (s * 0.2, s * 0.16, s * 0.28), "ink")
            b.ball(core, (side * s * 0.36, -s * 0.94, h * 0.5), (s * 0.08, s * 0.05, s * 0.1), self.colour("eye", "glow"))
        b.ball(core, (0, -s * 0.84, h * 0.3), (s * 0.34, s * 0.12, s * 0.1), "ink")
        cap = b.pivot("cap", core, (0, 0, h * 0.94))
        self.joints["cap"] = cap
        cone(b, cap, (0, 0, r * 0.02), s * 0.8, r * 0.93, r * 0.24, self.colour("gill"))
        b.ball(cap, (0, 0, r * 0.14), (r, r, r * 0.2), self.colour("rim", "skin"))
        b.ball(cap, (0, 0, r * 0.2), (r * 0.95, r * 0.95, r * 0.55), "skin")
        for i in range(9):  # spots that shine
            a = i * 2.4
            q = 0.2 + 0.62 * (i / 8)
            z = r * 0.2 + r * 0.55 * math.sqrt(max(0, 1 - q * q))
            b.ball(cap, (r * 0.95 * q * math.cos(a), r * 0.95 * q * math.sin(a), z), (r * 0.13, r * 0.13, r * 0.07), self.colour("glow"))
        for i, (a, k) in enumerate(((2.2, 0.36), (0.6, 0.28), (3.6, 0.24))):  # young ones about its foot
            x, y = s * 1.35 * math.cos(a), s * 1.35 * math.sin(a)
            cone(b, core, (x, y, h * k * 0.5), s * 0.2, s * 0.14, h * k, stem)
            b.ball(core, (x, y, h * k), (r * k * 0.7, r * k * 0.7, r * k * 0.45), "skin")
        for i in range(self.body.get("spores", 14)):
            spore = b.pivot(f"spore_{i}", self.joints["root"], (0, 0, h))
            self.joints[f"spore_{i}"] = spore
            b.ball(spore, (0, 0, 0), (r * 0.13,) * 3, self.colour("spore", "glow"))

    def build_parts(self):
        for spec in self.design.get("parts", []):
            self.parts[spec["type"]](self, spec)


def build_character(design, body, ramps, parts):
    """Build the body, then the design's parts. parts maps each part name to its function."""
    ooze = Ooze(design, body, ramps)
    ooze.parts = parts
    ooze.build()
    ooze.build_parts()
    blade = ooze.b.pivot("blade", ooze.joints["root"], (0, 0, 0))  # no held weapon
    bpy.context.view_layer.update()
    props = {"held": [], "sheathed": [], "blade": blade, "tip": Vector((0, 0, 0)), "always_held": False, "cloth": []}
    return ooze.joints, ooze.b.meshes, props
