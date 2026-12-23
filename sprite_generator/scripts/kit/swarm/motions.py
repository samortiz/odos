"""Procedural motion for a swarm (imported inside Blender).

Motions:
  mill     each beast nosing about its own small circle
  pour     running together, each bounding out of step, weaving past its neighbours
  leap     the swarm bunched, then thrown forward in a heap
  burst    flung apart by a blow, and closing again
  scatter  most run off every way and are gone; a few are left lying; terminal
"""
import math

import bpy
from mathutils import Euler, Vector

from kit.motion import bump, smooth
from kit.swarm.body import beast_count, home


class Animator:
    """Same apply(local, hip) call as the humanoid Retargeter. A pose: each beast's place, its yaw, pitch and
    roll, and its size."""

    def __init__(self, joints, body):
        self.joints, self.body = joints, body
        self.n, self.s = beast_count(body), body["size"]

    def apply(self, pose, hip):
        for i, (at, yaw, pitch, roll, size) in enumerate(pose):
            j = self.joints[f"beast_{i}"]
            j.location = at + hip
            j.rotation_euler = Euler((pitch, roll, yaw))
            j.scale = (max(size, 0.001),) * 3
            self.joints[f"tail_{i}"].rotation_euler.z = 0.5 * math.sin(yaw * 3 + pitch * 9 + i)
        bpy.context.view_layer.update()

    def clip(self, motion, count, loop):
        period, speed, make = getattr(self, f"motion_{motion}")()
        poses = []
        for index in range(count):
            phase = index / count if loop else index / max(1, count - 1)
            poses.append(([make(phase, i, home(self.body, i)) for i in range(self.n)], Vector((0, 0, 0))))
        if not loop:
            period = period * count / max(1, count - 1)
        return {"poses": poses, "ground": 0.0, "chest": [0.0] * count, "duration": period, "speed": speed, "slip": 0.0,
                "floor_error": 0.0, "max_hip_drop": 0.0, "stance": 0.0}

    def motion_mill(self):
        def make(t, i, at):
            w = 2 * math.pi * t + i * 1.9
            turn = 1 if i % 2 else -1
            r = self.s * 0.28
            return at + Vector((r * math.cos(w), r * math.sin(w) * turn, 0)), math.pi / 2 * (1 + turn) + turn * w * 1.0, 0.0, 0.0, 1.0
        return 1.8, 0.0, make

    def motion_pour(self):
        def make(t, i, at):
            w = 2 * math.pi * t
            hop = math.sin(2 * w + i * 2.1)
            return (at + Vector((self.s * 0.22 * math.sin(w + i * 1.3), self.s * 0.3 * math.sin(w + i * 2.2), self.s * 0.16 * max(0, hop))),
                    0.22 * math.cos(w + i * 1.3), 0.2 * math.cos(2 * w + i * 2.1), 0.0, 1.0)
        return 0.55, 2.2, make

    def motion_leap(self):
        def make(t, i, at):
            draw, hit = bump(t, 0.0, 0.28, 0.5), bump(t, 0.25 + 0.012 * i, 0.52 + 0.01 * i, 1.0)
            place = at * (1 - 0.35 * draw - 0.25 * hit) + Vector((0, self.s * (0.4 * draw - 1.7 * hit), self.s * (0.3 + 0.13 * (i % 5)) * hit))
            return place, 0.25 * math.sin(i * 2.7) * (1 - hit), -0.45 * bump(t, 0.25, 0.42, 0.62) + 0.3 * hit, 0.0, 1.0
        return 0.7, 0.0, make

    def motion_burst(self):
        def make(t, i, at):
            out = bump(t, 0.0, 0.3, 1.0)
            return at * (1 + 0.55 * out) + Vector((0, self.s * 0.3 * out, self.s * 0.4 * out * (0.4 + 0.3 * (i % 3)))), 1.2 * out * (-1) ** i, 0.0, 0.7 * out * math.sin(i * 1.7), 1.0
        return 0.4, 0.0, make

    def motion_scatter(self):
        def make(t, i, at):
            if i % 3 == 0:  # left lying on its side
                k = smooth(t / 0.35)
                return at + Vector((0, 0, self.s * 0.35 * bump(t, 0.0, 0.15, 0.35) + self.s * 0.2 * k)), 0.8 * math.sin(i * 2.1), 0.0, 1.5 * k * (-1) ** i, 1.0
            run = smooth(t / 0.85)
            way = Vector((at.x, at.y, 0)).normalized() if at.length > 1e-4 else Vector((0, -1, 0))
            return at + way * self.body["spread"] * 1.5 * run, math.atan2(way.x, -way.y), 0.0, 0.0, 1 - smooth((t - 0.55) / 0.35)
        return 1.0, 0.0, make
