"""A swarm of small beasts drawn as one (imported inside Blender): rats.

Each beast is a handful of balls and a tail on a pivot of its own (`beast_<i>`); the animator (motions.py) moves
them about one another. Forward is -Y.

Body fields (bodies.toml): beasts (how many), size (a beast's body length, metres), spread (how far
from the middle they run, metres).
"""
import math

import bpy
from mathutils import Vector

from kit.crawler.body import rod
from kit.shapes import Builder


def beast_count(body):
    return int(body["beasts"])


def home(body, i):
    """Where beast i runs in the swarm: spiralled out from the middle, so they never line up."""
    n = beast_count(body)
    a, k = i * 2.39996, math.sqrt((i + 0.4) / n)
    return Vector((math.cos(a) * k * body["spread"], math.sin(a) * k * body["spread"] * 0.9, 0))


class Swarm:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints = {}

    def build(self):
        b, m, j = self.b, self.body, self.joints
        root = b.pivot("root", None, (0, 0, 0))
        core = b.pivot("body", root, (0, 0, 0))
        j.update(root=root, body=core)
        for name in ("pack", "tail", "sway"):  # driven by the render loop; unused here
            j[name] = b.pivot(name, core, (0, 0, 0))
        coats = [c for c in ("skin", "coat_2", "coat_3") if c in b.colors]
        for i in range(beast_count(m)):
            s = m["size"] * (0.85 + 0.3 * ((i * 5) % 4) / 3)
            coat = coats[i % len(coats)]
            pivot = b.pivot(f"beast_{i}", core, home(m, i))
            j[f"beast_{i}"] = pivot
            b.ball(pivot, (0, s * 0.12, s * 0.27), (s * 0.23, s * 0.4, s * 0.23), coat)
            b.ball(pivot, (0, -s * 0.34, s * 0.27), (s * 0.15, s * 0.22, s * 0.15), coat)
            b.ball(pivot, (0, -s * 0.56, s * 0.23), (s * 0.06, s * 0.09, s * 0.06), "pink")
            for side in (-1, 1):
                b.ball(pivot, (side * s * 0.12, -s * 0.24, s * 0.42), (s * 0.085, s * 0.04, s * 0.085), "pink")
                b.ball(pivot, (side * s * 0.09, -s * 0.44, s * 0.32), (s * 0.035,) * 3, "eye" if "eye" in b.colors else "ink")
                for y in (-0.18, 0.32):
                    rod(b, pivot, (side * s * 0.14, s * y, s * 0.16), (side * s * 0.18, s * y - s * 0.05, s * 0.02), s * 0.05, s * 0.035, "pink")
            tail = b.pivot(f"tail_{i}", pivot, (0, s * 0.48, s * 0.2))
            j[f"tail_{i}"] = tail
            rod(b, tail, (0, 0, 0), (s * 0.08, s * 0.28, -s * 0.14), s * 0.045, s * 0.035, "pink")
            rod(b, tail, (s * 0.08, s * 0.28, -s * 0.14), (-s * 0.04, s * 0.62, -s * 0.15), s * 0.035, s * 0.015, "pink")


def build_character(design, body, ramps, parts):
    """Build the swarm. It has no parts to add."""
    swarm = Swarm(design, body, ramps)
    swarm.build()
    blade = swarm.b.pivot("blade", swarm.joints["root"], (0, 0, 0))  # no held weapon
    bpy.context.view_layer.update()
    props = {"held": [], "sheathed": [], "blade": blade, "tip": Vector((0, 0, 0)), "always_held": False, "cloth": []}
    return swarm.joints, swarm.b.meshes, props
