"""Skinned cloth for kit garments: skirts, robes, and capes that bend with the body.

Imported inside Blender. A Cloth is a tube mesh built from rings. Each vertex is bound to a
few joints with weights (linear blend skinning), so a skirt's left side follows the left
thigh and its hem follows the knee. After skinning, vertices that ended up inside a leg are
pushed back out to the leg's surface, so legs never poke through.

render_rigged.py calls update() on every Cloth after posing each frame.
"""
import math

import bpy
import numpy as np


class Cloth:
    def __init__(self, name, rings, color, segments=32):
        """rings: (z, cx, cy, rx, ry, wrap) from top to bottom, in world units at rest.

        wrap bends a ring's sides forward, so a cape curves around the back.
        """
        self.name, self.color, self.segments = name, color, segments
        verts, faces = [], []
        for z, cx, cy, rx, ry, wrap in rings:
            for s in range(segments):
                angle = 2 * math.pi * s / segments
                cos, sin = math.cos(angle), math.sin(angle)
                verts.append((cx + rx * cos, cy + ry * sin - wrap * cos * cos, z))
        for k in range(len(rings) - 1):
            for s in range(segments):
                a, b = k * segments + s, k * segments + (s + 1) % segments
                faces.append((a, a + segments, b + segments, b))  # outward normals
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.attributes.new("rest_offset", "FLOAT_VECTOR", "POINT")
        mesh.update()
        self.mesh = mesh
        self.obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(self.obj)
        self.rings = len(rings)
        self.local = np.array(verts, dtype=np.float64)

    def ring_index(self):
        """The ring number of every vertex, 0 at the top."""
        return np.repeat(np.arange(self.rings), self.segments)

    def place(self, frame):
        """Fix the rest shape in world space from the joint the rings were written for."""
        homogeneous = np.c_[self.local, np.ones(len(self.local))]
        self.rest = (homogeneous @ np.array(frame.matrix_world).T)[:, :3]
        self.rest_h = np.c_[self.rest, np.ones(len(self.rest))]
        return self.rest

    def bind(self, joints, weights, free, colliders):
        """Fix the skinning. Call place() first, with the body in its rest pose.

        weights: {joint name: one weight per vertex}; normalized here.
        free: True for vertices that may be pushed out of the colliders.
        colliders: (start joint, end joint, radius) capsules, such as thighs and shins.
        """
        names = list(weights)
        w = np.stack([np.broadcast_to(np.asarray(weights[n], dtype=np.float64), len(self.rest))
                      for n in names], axis=1)
        self.weights = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
        self.joints = [joints[n] for n in names]
        self.bind_inverse = [np.linalg.inv(np.array(j.matrix_world)) for j in self.joints]
        self.free = np.asarray(free, dtype=bool)
        self.colliders = [(joints[a], joints[b], r) for a, b, r in colliders]
        self.update()

    def update(self):
        moves = np.stack([np.array(j.matrix_world) @ inverse
                          for j, inverse in zip(self.joints, self.bind_inverse)])  # J x 4 x 4
        posed = np.einsum("jab,nb->nja", moves, self.rest_h)[..., :3]
        points = np.einsum("nj,nja->na", self.weights, posed)
        for start, end, radius in self.colliders:
            a = np.array(start.matrix_world.translation)
            b = np.array(end.matrix_world.translation)
            axis = b - a
            t = np.clip((points - a) @ axis / max(axis @ axis, 1e-9), 0.0, 1.0)
            nearest = a + t[:, None] * axis
            away = points - nearest
            distance = np.linalg.norm(away, axis=1)
            inside = self.free & (distance < radius) & (distance > 1e-6)
            points[inside] = nearest[inside] + away[inside] / distance[inside, None] * radius
        self.mesh.vertices.foreach_set("co", points.ravel())
        # The grain texture reads object position plus this offset, which is the rest
        # position, so the weave stays fixed to the cloth instead of swimming.
        self.mesh.attributes["rest_offset"].data.foreach_set("vector", (self.rest - points).ravel())
        self.mesh.update()


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def leg_colliders(body, margin):
    """Thigh and shin capsules, padded for hose, boots, and the cloth's own thickness."""
    capsules = []
    for key in "lr":
        capsules.append((f"hip_{key}", f"knee_{key}", body["thigh_radius"] * 1.15 + margin))
        capsules.append((f"knee_{key}", f"ankle_{key}", body["shin_radius"] * 1.45 + margin))
    return capsules


def leg_weights(points, joints, body, start, strength, knee_share):
    """Weights that hand a garment from the hips to each leg below the given height.

    Vertices on the character's right (-X) follow the right leg, those on the left follow
    the left leg, and the front and back centre lines split between both.
    """
    z, x = points[:, 2], points[:, 0]
    knee_z = np.array(joints["knee_l"].matrix_world.translation)[2]
    width = max(np.abs(x).max(), 1e-6)
    right = np.clip(0.5 - x / width * 0.9, 0.0, 1.0)  # "l" joints are the character's right
    # Influence grows from nothing at `start` to full strength at the knee.
    leg = smoothstep(0.0, 1.0, (start - z) / max(start - knee_z, 1e-6)) * strength
    knee = smoothstep(knee_z + body["shin"] * 0.1, knee_z - body["shin"] * 0.6, z) * knee_share
    return {
        "hip_l": leg * right * (1 - knee), "knee_l": leg * right * knee,
        "hip_r": leg * (1 - right) * (1 - knee), "knee_r": leg * (1 - right) * knee,
    }, leg


class Skin:
    """Any finished mesh bent by joints (linear blend skinning), as Cloth is but without the
    rings or colliders: a beast's neck, whose base stays with the chest while the rest
    follows the neck, so lowering the head bends it instead of levering its base up.

    Bind with the body in its rest pose; render_rigged.py calls update() each frame, as for
    cloth (pass it in the props' "cloth" list)."""

    def __init__(self, obj, joints, weights):
        """weights: {joint name: one weight per vertex}; normalized here."""
        mesh = obj.data
        rest = np.empty(len(mesh.vertices) * 3)
        mesh.vertices.foreach_get("co", rest)
        rest = rest.reshape(-1, 3)
        world = np.array(obj.matrix_world)
        self.rest = (np.c_[rest, np.ones(len(rest))] @ world.T)[:, :3]
        self.rest_h = np.c_[self.rest, np.ones(len(self.rest))]
        # The mesh now lives in world space: its vertices are placed by update().
        obj.parent = None
        obj.matrix_world = np.identity(4).tolist()
        mesh.vertices.foreach_set("co", self.rest.ravel())
        if "rest_offset" not in mesh.attributes:  # keeps the grain fixed to the surface
            mesh.attributes.new("rest_offset", "FLOAT_VECTOR", "POINT")
        self.obj, self.mesh = obj, mesh
        names = list(weights)
        w = np.stack([np.asarray(weights[n], dtype=np.float64) for n in names], axis=1)
        self.weights = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
        self.joints = [joints[n] for n in names]
        self.bind_inverse = [np.linalg.inv(np.array(j.matrix_world)) for j in self.joints]
        self.update()

    def update(self):
        moves = np.stack([np.array(j.matrix_world) @ inverse
                          for j, inverse in zip(self.joints, self.bind_inverse)])
        posed = np.einsum("jab,nb->nja", moves, self.rest_h)[..., :3]
        points = np.einsum("nj,nja->na", self.weights, posed)
        self.mesh.vertices.foreach_set("co", points.ravel())
        self.mesh.attributes["rest_offset"].data.foreach_set("vector", (self.rest - points).ravel())
        self.mesh.update()
