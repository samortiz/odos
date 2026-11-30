"""Legless kit body: a snake (imported inside Blender).

The body is one smooth tapered tube along a spine of `segments` pivots (12 to 16), each a
child of the body pivot and placed directly by the animator (motions.py), which lays the
spine along a curve: a coil, a lateral sine wave, an S reared off the ground. The tube and
every surface marking on it are skinned to the pivots (kit.cloth.Skin), so it bends smoothly
instead of reading as a chain of beads. The head is rigid, on its own pivot at the front of
the spine, with a jaw that opens and a tongue that flicks out (scaled along its length).

At rest the spine runs straight along +Y with the head at the front (-Y), lying on the
ground: the tube's underside touches z = 0.

Body fields (bodies.toml): length (nose to tail tip, metres), radius (the thickest part of
the body), head_radius, coil_radius (the open middle of the resting coil), and optionally
segments (14), neck (the neck's radius as a share of `radius`, 0.62) and tail (the share of
the body that tapers to the tip, 0.28).
"""
import math

import bpy
import numpy as np
from mathutils import Vector

from kit.shapes import Builder

RING_SIDES = 16


def head_length(body):
    return body["head_radius"] * 2.2


def spine_length(body):
    """The tube's length, from the back of the head to the tail tip."""
    return body["length"] - head_length(body)


def segment_count(body):
    return int(body.get("segments", 14))


def segment_s(body):
    """Each spine pivot's distance from the back of the head along the spine."""
    n, length = segment_count(body), spine_length(body)
    return [length * i / (n - 1) for i in range(n)]


def radius_at(body, u):
    """The tube's radius at a share u of the spine (0 at the head, 1 at the tail tip)."""
    r = body["radius"]
    neck = body.get("neck", 0.62)
    tail = body.get("tail", 0.28)
    u = min(1.0, max(0.0, u))
    if u < 0.18:  # the neck swells into the body
        k = u / 0.18
        return r * (neck + (1 - neck) * k * k * (3 - 2 * k))
    if u < 1 - tail:
        return r
    k = (u - (1 - tail)) / tail  # the tail narrows to a point, fastest at the end
    return r * max(0.06, (1 - k) ** 0.8)


def rest_front(body):
    """The y of the back of the head at rest: the whole body is centred on the origin."""
    return -spine_length(body) / 2 + head_length(body) / 2


class Serpent:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints = {}
        self.lofts = []          # meshes to skin to the spine once everything is built
        self.length = spine_length(body)
        self.front = rest_front(body)

    # ----- the spine -----------------------------------------------------------
    def build(self):
        b, m, j = self.b, self.body, self.joints
        root = b.pivot("root", None, (0, 0, 0))
        spine = b.pivot("body", root, (0, 0, 0))
        j.update(root=root, body=spine)
        for name in ("pack", "tail", "sway"):  # driven by the render loop; unused here
            j[name] = b.pivot(name, spine, (0, 0, 0))
        for i, s in enumerate(segment_s(m)):
            j[f"seg_{i}"] = b.pivot(f"seg_{i}", spine, (0, self.front + s, radius_at(m, s / self.length)))
        self.build_head(spine)
        self.loft("body_tube", 0.0, 1.0, lambda u: (-math.pi, math.pi), 1.0, "skin", closed=True)

    def build_head(self, spine):
        b, m = self.b, self.body
        hr = m["head_radius"]
        r0 = radius_at(m, 0.0)
        head = b.pivot("head", spine, (0, self.front, r0))
        head_material = "head" if "head" in b.colors else "skin"
        # A broad, flat, blunt-snouted head: wider at the jaws than the neck behind it.
        b.ball(head, (0, -hr * 0.72, hr * 0.08), (hr * 0.92, hr * 1.12, hr * 0.6), head_material)
        b.ball(head, (0, -hr * 1.55, hr * 0.0), (hr * 0.62, hr * 0.62, hr * 0.44), head_material)
        b.ball(head, (0, -hr * 0.05, 0), (r0 * 1.05, r0 * 1.1, r0 * 0.98), head_material)  # the throat
        jaw = b.pivot("jaw", head, (0, -hr * 0.1, -hr * 0.2))
        b.ball(jaw, (0, -hr * 0.9, -hr * 0.02), (hr * 0.74, hr * 1.12, hr * 0.26), head_material)
        tongue = b.pivot("tongue", head, (0, -hr * 2.0, -hr * 0.12))
        self.joints.update(head=head, jaw=jaw, tongue=tongue)

    # ----- skinned surfaces ------------------------------------------------------
    def loft(self, name, u_from, u_to, arc, lift, material, closed=False, rings=None):
        """A surface over the tube from u_from to u_to along the spine. arc(u) gives the
        angles round the tube it covers (0 is the character's left, pi/2 the top), lift its
        radius as a share of the tube's (a little over 1 so markings sit on the scales).
        closed makes a full tube with its ends capped."""
        m = self.body
        span = u_to - u_from
        count = rings or max(4, int(48 * span) + 2)
        sides = RING_SIDES + 1 if not closed else RING_SIDES
        verts, along = [], []
        for k in range(count):
            u = u_from + span * k / (count - 1)
            s = u * self.length
            r = radius_at(m, u) * lift
            a0, a1 = arc(u)
            for j in range(sides):
                a = a0 + (a1 - a0) * j / (sides if closed else sides - 1)
                verts.append((r * math.cos(a), self.front + s, radius_at(m, u) + r * math.sin(a)))
                along.append(s)
        faces = []
        for k in range(count - 1):
            for j in range(sides if closed else sides - 1):
                a, b2 = k * sides + j, k * sides + (j + 1) % sides
                faces.append((a, a + sides, b2 + sides, b2))  # outward normals
        if closed:  # caps: under the head, and at the tail tip
            front = len(verts)
            verts.append((0, self.front - radius_at(m, 0) * 0.4, radius_at(m, 0)))
            along.append(0.0)
            back = len(verts)
            verts.append((0, self.front + self.length * 1.004, radius_at(m, 1.0)))
            along.append(self.length)
            for j in range(sides):
                faces.append((front, j, (j + 1) % sides))
                last = (count - 1) * sides
                faces.append((back, last + (j + 1) % sides, last + j))
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        self.b.meshes.append((obj, material))
        self.lofts.append((obj, np.array(along)))
        return obj

    def bind(self):
        """Skin every lofted surface to the spine: each vertex follows the two pivots on
        either side of it, by how far along it is."""
        from kit.cloth import Skin
        stations = np.array(segment_s(self.body))
        bpy.context.view_layer.update()
        skins = []
        for obj, along in self.lofts:
            weights = {}
            for i, s in enumerate(stations):
                left = stations[i - 1] if i > 0 else s - 1.0
                right = stations[i + 1] if i + 1 < len(stations) else s + 1.0
                w = np.where(along <= s, (along - left) / (s - left), (right - along) / (right - s))
                if i == 0:
                    w = np.where(along <= s, 1.0, w)
                if i == len(stations) - 1:
                    w = np.where(along >= s, 1.0, w)
                weights[f"seg_{i}"] = np.clip(w, 0.0, 1.0)
            skins.append(Skin(obj, self.joints, weights))
        return skins

    def build_parts(self):
        for spec in self.design.get("parts", []):
            self.parts[spec["type"]](self, spec)


def build_character(design, body, ramps, parts):
    """Build the body, then the design's parts. parts maps each part name to its function."""
    snake = Serpent(design, body, ramps)
    snake.parts = parts
    snake.build()
    snake.build_parts()
    blade = snake.b.pivot("blade", snake.joints["root"], (0, 0, 0))  # no held weapon
    bpy.context.view_layer.update()
    props = {"held": [], "sheathed": [], "blade": blade, "tip": Vector((0, 0, 0)),
             "always_held": False, "cloth": snake.bind()}
    return snake.joints, snake.b.meshes, props
