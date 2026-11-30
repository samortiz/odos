"""Limbless floating kit body: a will-o'-the-wisp (imported inside Blender).

A glowing core on the `body` pivot, held `float_height` metres above the ground point, with
a few motes on pivots of their own that the motions (motions.py) swing round it. There is
nothing else: no limbs, no head. Give the core's material (skin) four bands from pale to white (a
"glow") so its lit side reads as light rather than a lit surface, and an outline (`ink`) a
dark shade of the same hue; the game adds a halo over it at night.

Body fields (bodies.toml): float_height, core_radius, motes (how many, 5), mote_radius (a
share of the core's, 0.22), orbit (the motes' distance from the centre, in core radii, 1.9).
"""
import math

import bpy
from mathutils import Vector

from kit.shapes import Builder


def mote_count(body):
    return int(body.get("motes", 5))


class Floater:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints = {}

    def build(self):
        b, m, j = self.b, self.body, self.joints
        root = b.pivot("root", None, (0, 0, 0))
        core = b.pivot("body", root, (0, 0, m["float_height"]))
        j.update(root=root, body=core)
        for name in ("pack", "tail", "sway"):  # driven by the render loop; unused here
            j[name] = b.pivot(name, core, (0, 0, 0))
        r = m["core_radius"]
        b.ball(core, (0, 0, 0), (r, r, r), "skin")
        rm = r * m.get("mote_radius", 0.22)
        mote = "mote" if "mote" in b.colors else "skin"
        orbit = r * m.get("orbit", 1.9)
        for i in range(mote_count(m)):
            a = 2 * math.pi * i / mote_count(m)
            pivot = b.pivot(f"mote_{i}", core, (orbit * math.cos(a), orbit * math.sin(a), 0))
            b.ball(pivot, (0, 0, 0), (rm, rm, rm), mote)
            j[f"mote_{i}"] = pivot

    def build_parts(self):
        for spec in self.design.get("parts", []):
            self.parts[spec["type"]](self, spec)


def build_character(design, body, ramps, parts):
    """Build the body, then the design's parts. parts maps each part name to its function."""
    wisp = Floater(design, body, ramps)
    wisp.parts = parts
    wisp.build()
    wisp.build_parts()
    blade = wisp.b.pivot("blade", wisp.joints["root"], (0, 0, 0))  # no held weapon
    bpy.context.view_layer.update()
    props = {"held": [], "sheathed": [], "blade": blade, "tip": Vector((0, 0, 0)),
             "always_held": False, "cloth": []}
    return wisp.joints, wisp.b.meshes, props
