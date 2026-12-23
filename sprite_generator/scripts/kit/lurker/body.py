"""Tentacled kit body: a bog lurker (imported inside Blender).

A squat mound of a body on the `body` pivot, sitting on the ground, with a broad mantle at
its foot from which a ring of tentacles spreads over the ground. Each tentacle is one smooth
tapered tube skinned to a chain of `segments` pivots (kit.cloth.Skin), which the animator
(motions.py) lays along a curve each frame, as the serpent's spine is laid: so the tentacles
bend, curl and lash smoothly instead of reading as strings of beads. The first two
tentacles are the long grasping arms at the front; the rest are shorter, round the sides
and back.

Every tentacle is built lying straight along +Y from the origin, with its pivots on that
line (they all overlap at rest; each is skinned only to its own pivots), and the animator
places them where they belong.

Body fields (bodies.toml): dome_radius, dome_height, tentacles (how many, 6, the first two
the arms), arm_length, tentacle_length, tentacle_radius (at the root), and optionally
segments (10 a tentacle), taper (the tip's radius as a share of the root's, 0.16), arm_deg
(how far round from straight ahead the arms stand, 24) and waterline (true for a creature drawn
in deep water: the ground is the water's surface, and what is under it is cut away, by a sheet
in the mask material that the export drops).
"""
import math

import bpy
import numpy as np
from mathutils import Vector

from character_data import MASK
from kit.shapes import Builder

SIDES = 12


def tentacle_count(body):
    return int(body.get("tentacles", 6))


def segment_count(body):
    return int(body.get("segments", 10))


def tentacle_length(body, i):
    return body["arm_length"] if i < 2 else body["tentacle_length"]


def tentacle_angle(body, i):
    """Where tentacle i leaves the body, in radians round from straight ahead (-Y), positive
    toward the creature's left (+X... the same sense as the serpent's: x = sin a). The arms
    are either side of the front; the rest are spread evenly round the sides and back."""
    n = tentacle_count(body)
    arm = body.get("arm_deg", 24)
    if i < 2:
        return math.radians(arm) * (1 if i == 0 else -1)
    rest = n - 2
    k = (i - 2) // 2
    pairs = max(1, (rest + 1) // 2)
    first = math.radians(max(70, arm + 34))
    a = first + (math.radians(165) - first) * (k / max(1, pairs - 1) if pairs > 1 else 0.5)
    return a * (1 if (i - 2) % 2 == 0 else -1)


def tentacle_base(body, i):
    """The root of tentacle i on the mantle, in the body's frame (x, y)."""
    a = tentacle_angle(body, i)
    r = body["dome_radius"] * 0.82
    return np.array((r * math.sin(a), -r * math.cos(a)))


def radius_at(body, i, u):
    """A tentacle's radius at a share u of its length (0 at the root)."""
    r0 = body["tentacle_radius"] * (1.0 if i < 2 else 0.85)
    taper = body.get("taper", 0.16)
    u = min(1.0, max(0.0, u))
    return r0 * (1 - (1 - taper) * u ** 0.9)


def stations(body, i):
    n, length = segment_count(body), tentacle_length(body, i)
    return [length * k / (n - 1) for k in range(n)]


class Lurker:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints = {}
        self.lofts = []   # (object, tentacle index, distance along per vertex)

    def build(self):
        b, m, j = self.b, self.body, self.joints
        root = b.pivot("root", None, (0, 0, 0))
        body = b.pivot("body", root, (0, 0, 0))
        j.update(root=root, body=body)
        for name in ("pack", "tail", "sway"):  # driven by the render loop; unused here
            j[name] = b.pivot(name, body, (0, 0, 0))
        R, H = m["dome_radius"], m["dome_height"]
        # The mound, and the broad mantle round its foot that the tentacles come out of.
        b.ball(body, (0, R * 0.05, H * 0.5), (R, R * 1.05, H * 0.5), "skin")
        b.ball(body, (0, 0, H * 0.14), (R * 1.08, R * 1.1, H * 0.16), "skin")
        # The mouth: a pivot at the front low on the mound, scaled open by the motions.
        j["mouth"] = b.pivot("mouth", body, (0, -R * 0.9, H * 0.3))
        # The hinge of a beak's lower half (the `beak` part), low on the front.
        j["jaw"] = b.pivot("jaw", body, (0, -R * 0.72, H * m.get("jaw_height", 0.3)))
        if m.get("waterline"):
            b.cyl(root, (0, 0, -0.01), (9, 9, 0.02), MASK)
        for i in range(tentacle_count(m)):
            for k, s in enumerate(stations(m, i)):
                j[f"t{i}_{k}"] = b.pivot(f"t{i}_{k}", root, (0, s, radius_at(m, i, s / tentacle_length(m, i))))
            self.loft(i, f"tentacle_{i}", 0.0, 1.0, (-math.pi, math.pi), 1.0, "skin", closed=True)

    def loft(self, i, name, u_from, u_to, arc, lift, material, closed=False):
        """A surface over tentacle i from u_from to u_to of its length, covering the angles
        `arc` round it (0 the left, pi/2 the top, -pi/2 the underside), at `lift` times its
        radius; closed makes the whole tube, capped at the tip."""
        m = self.body
        length = tentacle_length(m, i)
        count = max(4, int(36 * (u_to - u_from)) + 2)
        sides = SIDES if closed else SIDES // 2 + 1
        verts, along = [], []
        a0, a1 = arc
        for k in range(count):
            u = u_from + (u_to - u_from) * k / (count - 1)
            s = u * length
            r = radius_at(m, i, u)
            for q in range(sides):
                a = a0 + (a1 - a0) * q / (sides if closed else sides - 1)
                verts.append((r * lift * math.cos(a), s, r + r * lift * math.sin(a)))
                along.append(s)
        faces = []
        for k in range(count - 1):
            for q in range(sides if closed else sides - 1):
                a, c = k * sides + q, k * sides + (q + 1) % sides
                faces.append((a, a + sides, c + sides, c))
        if closed:
            tip = len(verts)
            verts.append((0, length * 1.01, radius_at(m, i, 1.0)))
            along.append(length)
            last = (count - 1) * sides
            for q in range(sides):
                faces.append((tip, last + (q + 1) % sides, last + q))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        self.b.meshes.append((obj, material))
        self.lofts.append((obj, i, np.array(along)))
        return obj

    def bind(self):
        """Skin every tentacle surface to its own chain of pivots."""
        from kit.cloth import Skin
        bpy.context.view_layer.update()
        skins = []
        for obj, i, along in self.lofts:
            st = np.array(stations(self.body, i))
            weights = {}
            for k, s in enumerate(st):
                left = st[k - 1] if k > 0 else s - 1.0
                right = st[k + 1] if k + 1 < len(st) else s + 1.0
                w = np.where(along <= s, (along - left) / (s - left), (right - along) / (right - s))
                if k == 0:
                    w = np.where(along <= s, 1.0, w)
                if k == len(st) - 1:
                    w = np.where(along >= s, 1.0, w)
                weights[f"t{i}_{k}"] = np.clip(w, 0.0, 1.0)
            skins.append(Skin(obj, self.joints, weights))
        return skins

    def build_parts(self):
        for spec in self.design.get("parts", []):
            self.parts[spec["type"]](self, spec)


def build_character(design, body, ramps, parts):
    """Build the body, then the design's parts. parts maps each part name to its function."""
    lurker = Lurker(design, body, ramps)
    lurker.parts = parts
    lurker.build()
    lurker.build_parts()
    blade = lurker.b.pivot("blade", lurker.joints["root"], (0, 0, 0))  # no held weapon
    bpy.context.view_layer.update()
    props = {"held": [], "sheathed": [], "blade": blade, "tip": Vector((0, 0, 0)),
             "always_held": False, "cloth": lurker.bind()}
    return lurker.joints, lurker.b.meshes, props
