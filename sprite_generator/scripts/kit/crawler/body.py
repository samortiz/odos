"""Plated crawling kit bodies: a centipede, a beetle, a crayfish (imported inside Blender).

A chain of plates along a spine, each on its own pivot (`seg_0` at the front), with legs on pivots of
their own at the plates' sides, a head carried by the first, and whatever the style adds. The animator
(motions.py) lays the plates along a curve and swings the legs. Forward is -Y; the legs' feet are at z = 0
when a plate rides at `ride` metres.

Body fields (bodies.toml): style ("centipede", "beetle", "crayfish"), ride (height of the plates' middles),
width (half the widest plate), plates (how many), spacing (between their middles), leg_out (how far a foot
stands from the plate's side), leg_radius, and optionally thick (a plate's half height as a share of its
width, 0.5) and speed (metres a second at a crawl, 0.9).
"""
import math

import bpy
from mathutils import Vector

from kit.shapes import Builder, cone


def rod(b, parent, start, end, r0, r1, material, joints=True):
    """A tapered rod from one point to another in the parent's frame."""
    a, c = Vector(start), Vector(end)
    way = c - a
    turn = Vector((0, 0, 1)).rotation_difference(way.normalized()).to_euler()
    cone(b, parent, (a + c) / 2, r0, r1, way.length, material, tuple(turn))
    if joints:
        b.ball(parent, a, (r0,) * 3, material)
        b.ball(parent, c, (r1,) * 3, material)


def plate_count(body):
    return int(body["plates"])


def plate_width(body, i):
    """Half the width of plate i."""
    n, w = plate_count(body), body["width"]
    u = i / max(1, n - 1)
    style = body["style"]
    if style == "centipede":
        return w * (0.82 + 0.18 * math.sin(math.pi * min(1, u * 1.6)) if u < 0.6 else 1 - 0.5 * (u - 0.6) / 0.4)
    if style == "crayfish":
        return w if i == 0 else w * (0.82 - 0.36 * (i - 1) / max(1, n - 2))
    return w * (0.74 if i == 0 else 1.0)


def plate_y(body, i):
    """How far behind the front plate's middle plate i's is, at rest."""
    if body["style"] == "crayfish":
        return 0 if i == 0 else body["width"] * 1.55 + (i - 1) * body["spacing"]
    return i * body["spacing"]


def front_y(body):
    """The front plate's y at rest, so that the whole is centred on the ground point."""
    return -plate_y(body, plate_count(body) - 1) / 2


def leg_places(body):
    """Each leg: (name, plate, side, how far along the plate, the way it splays, length share)."""
    style, out = body["style"], []
    if style == "centipede":
        for i in range(plate_count(body)):
            last = i == plate_count(body) - 1
            for side in (-1, 1):
                out.append((f"leg{i}_{'l' if side < 0 else 'r'}", i, side, 0.0, -0.25 + 0.5 * i / plate_count(body) if not last else 1.2, 1.5 if last else 1.0))
        return out
    pairs = 3 if style == "beetle" else 4
    for k in range(pairs):
        t = k / (pairs - 1)
        for side in (-1, 1):
            plate = 0 if style == "crayfish" or k == 0 else 1
            along = (-0.55 + 1.2 * t) * body["width"] if style == "crayfish" else (0.1 if k == 0 else -0.75 + 0.95 * (k - 1)) * body["width"]
            out.append((f"leg{k}_{'l' if side < 0 else 'r'}", plate, side, along, -0.7 + 1.5 * t, 1.0 + (0.15 if k == pairs - 1 else 0)))
    return out


class Crawler:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints = {}

    def colour(self, *names):
        return next((n for n in names if n in self.b.colors), "skin")

    def build(self):
        b, m, j = self.b, self.body, self.joints
        root = b.pivot("root", None, (0, 0, 0))
        core = b.pivot("body", root, (0, 0, 0))
        j.update(root=root, body=core)
        for name in ("pack", "tail", "sway"):  # driven by the render loop; unused here
            j[name] = b.pivot(name, core, (0, 0, 0))
        for i in range(plate_count(m)):
            seg = b.pivot(f"seg_{i}", core, (0, front_y(m) + plate_y(m, i), m["ride"]))
            j[f"seg_{i}"] = seg
            getattr(self, f"plate_{m['style']}")(seg, i)
        head = b.pivot("head", j["seg_0"], (0, 0, 0))
        j["head"] = head
        getattr(self, f"head_{m['style']}")(head)
        for name, plate, side, along, splay, share in leg_places(m):
            self.leg(name, j[f"seg_{plate}"], side * plate_width(m, plate) * 0.8, along, side, splay, share)

    def leg(self, name, seg, x, y, side, splay, share):
        """A bent leg on a pivot at the plate's side, reaching out and down to the ground."""
        b, m = self.b, self.body
        r, out = m["leg_radius"], m["leg_out"] * share
        legs = self.colour("legs")
        pivot = b.pivot(name, seg, (x, y, -m["ride"] * 0.15))
        self.joints[name] = pivot
        way = Vector((side * math.cos(splay), math.sin(splay), 0))
        knee = way * out * 0.5 + Vector((0, 0, m["ride"] * m.get("knee", 0.55)))
        foot = way * out + Vector((0, 0, -m["ride"] * 0.85 + r * 0.4))
        rod(b, pivot, (0, 0, 0), knee, r * 1.25, r, legs)
        rod(b, pivot, knee, foot, r, r * 0.45, self.colour("feet", "legs"))

    def feeler(self, name, parent, at, side, length, radius, up):
        """A long feeler in three bends, sweeping forward and out."""
        b = self.b
        pivot = b.pivot(name, parent, at)
        self.joints[name] = pivot
        points = [Vector((0, 0, 0))]
        for k, (fx, fy, fz) in enumerate(((0.25, -0.35, up), (0.55, -0.72, up * 1.15), (0.95, -0.95, up * 0.6))):
            points.append(Vector((side * fx * length, fy * length, fz * length)))
        for k in range(3):
            rod(b, pivot, points[k], points[k + 1], radius * (1 - 0.25 * k), radius * (0.75 - 0.25 * k), self.colour("feeler", "legs"))

    def eyes(self, head, x, y, z, r, stalk=0.0):
        for side in (-1, 1):
            if stalk:
                rod(self.b, head, (side * x * 0.7, y + r, z - stalk), (side * x, y, z), r * 0.7, r * 0.7, "skin")
            self.b.ball(head, (side * x, y, z), (r,) * 3, self.colour("eye", "ink"))

    # ----- the centipede ---------------------------------------------------------
    def plate_centipede(self, seg, i):
        b, m = self.b, self.body
        w, h = plate_width(m, i), plate_width(m, i) * m.get("thick", 0.5)
        half = m["spacing"] * 0.62
        b.ball(seg, (0, 0, 0), (w, half, h), "skin" if i % 2 == 0 else self.colour("band"))
        b.ball(seg, (0, half * 0.72, -h * 0.05), (w * 0.86, half * 0.42, h * 0.86), self.colour("joint", "band"))
        b.ball(seg, (0, 0, -h * 0.35), (w * 0.8, half * 1.02, h * 0.75), self.colour("belly"))

    def head_centipede(self, head):
        b, m = self.b, self.body
        w = m["width"]
        y = -m["spacing"] * 0.9
        colour = self.colour("head")
        b.ball(head, (0, y, w * 0.02), (w * 0.86, w * 0.78, w * 0.46), colour)
        self.eyes(head, w * 0.46, y - w * 0.45, w * 0.26, w * 0.14)
        for side, key in ((-1, "l"), (1, "r")):  # the poison claws, curved in under the mouth
            jaw = b.pivot(f"jaw_{key}", head, (side * w * 0.62, y - w * 0.3, -w * 0.12))
            self.joints[f"jaw_{key}"] = jaw
            rod(b, jaw, (0, 0, 0), (side * w * 0.22, -w * 0.62, 0), w * 0.2, w * 0.15, colour)
            rod(b, jaw, (side * w * 0.22, -w * 0.62, 0), (-side * w * 0.3, -w * 1.12, -w * 0.05), w * 0.14, w * 0.03, self.colour("fang"))
            self.feeler(f"feeler_{key}", head, (side * w * 0.3, y - w * 0.6, w * 0.15), side, w * 3.4, w * 0.075, 0.28)

    # ----- the beetle ------------------------------------------------------------
    def plate_beetle(self, seg, i):
        b, m = self.b, self.body
        w = m["width"]
        if i == 0:  # the shield behind the head
            b.ball(seg, (0, 0, w * 0.06), (w * 0.8, w * 0.5, w * 0.52), self.colour("shield"))
            return
        case = self.colour("case")
        h = w * m.get("thick", 0.75)
        for side in (-1, 1):  # two wing cases, meeting in a groove down the back
            b.ball(seg, (side * w * 0.3, w * 0.12, h * 0.12), (w * 0.7, w * 1.22, h), case)
            for k in (0.34, 0.62):
                b.ball(seg, (side * w * (0.3 + k * 0.62), w * 0.14, h * (0.42 - k * 0.42)), (w * 0.09, w * 0.98, h * 0.62), self.colour("ridge", "case"))
        b.ball(seg, (0, w * 0.1, -h * 0.34), (w * 0.9, w * 1.14, h * 0.7), self.colour("belly", "ink"))
        b.box(seg, (0, w * 0.12, h * 1.02), (w * 0.05, w * 1.9, w * 0.08), "ink")

    def head_beetle(self, head):
        b, m = self.b, self.body
        w = m["width"]
        b.ball(head, (0, -w * 0.55, -w * 0.02), (w * 0.46, w * 0.42, w * 0.34), self.colour("head", "shield"))
        self.eyes(head, w * 0.36, -w * 0.7, w * 0.1, w * 0.1)
        for side, key in ((-1, "l"), (1, "r")):  # stag's jaws
            jaw = b.pivot(f"jaw_{key}", head, (side * w * 0.26, -w * 0.88, -w * 0.02))
            self.joints[f"jaw_{key}"] = jaw
            horn = self.colour("horn", "legs")
            rod(b, jaw, (0, 0, 0), (side * w * 0.26, -w * 0.5, w * 0.08), w * 0.12, w * 0.1, horn)
            rod(b, jaw, (side * w * 0.26, -w * 0.5, w * 0.08), (-side * w * 0.08, -w * 0.98, w * 0.16), w * 0.1, w * 0.03, horn)
            rod(b, jaw, (side * w * 0.24, -w * 0.55, w * 0.08), (-side * w * 0.06, -w * 0.6, w * 0.1), w * 0.07, w * 0.02, horn, False)
            self.feeler(f"feeler_{key}", head, (side * w * 0.36, -w * 0.72, w * 0.05), side, w * 0.9, w * 0.05, 0.2)

    # ----- the crayfish -----------------------------------------------------------
    def plate_crayfish(self, seg, i):
        b, m = self.b, self.body
        w, n = plate_width(m, i), plate_count(m)
        if i == 0:
            b.ball(seg, (0, w * 0.12, w * 0.1), (w * 0.86, w * 1.6, w * 0.78), "skin")
            b.ball(seg, (0, w * 0.45, w * 0.16), (w * 0.9, w * 1.12, w * 0.8), self.colour("shell"))
            cone(b, seg, (0, -w * 1.62, w * 0.3), w * 0.3, w * 0.02, w * 0.75, "skin", (math.radians(84), 0, 0))
            return
        b.ball(seg, (0, 0, 0), (w, m["spacing"] * 0.72, w * 0.68), self.colour("shell") if i % 2 else "skin")
        if i == n - 1:  # the tail fan
            for a in (-0.9, -0.45, 0, 0.45, 0.9):
                b.ball(seg, (math.sin(a) * w * 1.15, m["spacing"] * 0.4 + math.cos(a) * w * 1.1, -w * 0.12), (w * 0.4, w * 0.75, w * 0.12), self.colour("fan", "shell"), (0, 0, -a))

    def head_crayfish(self, head):
        b, m = self.b, self.body
        w = m["width"]
        self.eyes(head, w * 0.5, -w * 1.32, w * 0.62, w * 0.15, w * 0.25)
        for side, key in ((-1, "l"), (1, "r")):
            arm = b.pivot(f"arm_{key}", head, (side * w * 0.7, -w * 0.85, -w * 0.05))
            self.joints[f"arm_{key}"] = arm
            elbow = Vector((side * w * 0.95, -w * 0.55, w * 0.25))
            rod(b, arm, (0, 0, 0), elbow, w * 0.2, w * 0.24, "skin")
            claw = b.pivot(f"claw_{key}", arm, elbow)
            self.joints[f"claw_{key}"] = claw
            colour = self.colour("claw", "shell")
            b.ball(claw, (-side * w * 0.05, -w * 0.72, 0), (w * 0.42, w * 0.78, w * 0.3), colour)
            rod(b, claw, (side * w * 0.18, -w * 1.2, 0), (side * w * 0.02, -w * 2.0, 0), w * 0.2, w * 0.05, colour)
            finger = b.pivot(f"jaw_{key}", claw, (-side * w * 0.24, -w * 1.1, 0))
            self.joints[f"jaw_{key}"] = finger
            rod(b, finger, (0, 0, 0), (side * w * 0.1, -w * 0.82, 0), w * 0.16, w * 0.04, self.colour("fang", "claw"))
            self.feeler(f"feeler_{key}", head, (side * w * 0.26, -w * 1.5, w * 0.25), side, w * 3.0, w * 0.06, 0.3)

    def build_parts(self):
        for spec in self.design.get("parts", []):
            self.parts[spec["type"]](self, spec)


def build_character(design, body, ramps, parts):
    """Build the body, then the design's parts. parts maps each part name to its function."""
    beast = Crawler(design, body, ramps)
    beast.parts = parts
    beast.build()
    beast.build_parts()
    blade = beast.b.pivot("blade", beast.joints["root"], (0, 0, 0))  # no held weapon
    bpy.context.view_layer.update()
    props = {"held": [], "sheathed": [], "blade": blade, "tip": Vector((0, 0, 0)), "always_held": False, "cloth": []}
    return beast.joints, beast.b.meshes, props
