"""Procedural motion for floating lights (imported inside Blender).

Motions:
  idle     bobbing gently, the motes circling the core
  drift    moving along: leaning into the way it goes, the motes streaming behind
  flare    swelling up with the motes flung wide, then shrinking back (its attack, and its cast)
  flicker  shrinking and jittering from a blow
  fade     guttering out, the core shrinking to a spark and the motes drawn in; terminal

The core is scaled (the motes on it scale too) and the motes are placed round it each frame.
"""
import math

import bpy
from mathutils import Vector

from kit.floater.body import mote_count
from kit.motion import bump, smooth


class Pose:
    def __init__(self, body):
        self.offset = Vector((0, 0, 0))
        self.scale = 1.0
        self.spin = 0.0          # the motes' angle round the core, radians
        self.spread = 1.0        # their distance, as a share of the orbit
        self.stream = 0.0        # how far they are swept back behind (drift), 0 to 1
        self.tilt = 0.0          # the orbit's tilt from level, radians


class Animator:
    """Same apply(local, hip) call as the humanoid Retargeter."""

    def __init__(self, joints, body):
        self.joints, self.body = joints, body
        self.n = mote_count(body)
        self.r = body["core_radius"]
        self.orbit = self.r * body.get("orbit", 1.9)

    def solve(self, pose):
        motes = []
        for i in range(self.n):
            a = pose.spin + 2 * math.pi * i / self.n
            d = self.orbit * pose.spread * (1 + 0.12 * math.sin(3 * a))
            x, y = d * math.cos(a), d * math.sin(a)
            z = d * math.sin(a * 2 + 0.5) * 0.25 + y * math.sin(pose.tilt)
            # Streaming: each mote pulled back behind the core, further for those in front.
            back = pose.stream * self.orbit * (1.2 + 0.6 * math.sin(a + 1.3))
            motes.append(Vector((x * (1 - 0.5 * pose.stream), y * (1 - 0.6 * pose.stream) + back,
                                 z - pose.stream * self.r * 0.4)))
        loc = Vector((0, 0, self.body["float_height"])) + pose.offset
        return {"motes": motes, "scale": pose.scale}, loc

    def apply(self, local, hip):
        j = self.joints
        j["body"].location = hip
        j["body"].scale = (local["scale"],) * 3
        for i, at in enumerate(local["motes"]):
            j[f"mote_{i}"].location = at
        bpy.context.view_layer.update()

    def clip(self, motion, count, loop):
        period, speed, make = getattr(self, f"motion_{motion}")()
        poses, chest = [], []
        for index in range(count):
            phase = index / count if loop else index / max(1, count - 1)
            poses.append(self.solve(make(phase)))
            chest.append(0.0)
        if not loop:
            period = period * count / max(1, count - 1)
        return {"poses": poses, "ground": 0.0, "chest": chest, "duration": period,
                "speed": speed, "slip": 0.0, "floor_error": 0.0, "max_hip_drop": 0.0,
                "stance": 0.0}

    # ----- motions -------------------------------------------------------------
    def motion_idle(self):
        def make(phase):
            pose = Pose(self.body)
            w = 2 * math.pi * phase
            pose.offset = Vector((self.r * 0.15 * math.sin(w), 0, self.r * 0.45 * math.sin(w)))
            pose.scale = 1 + 0.05 * math.sin(2 * w)
            pose.spin = w
            pose.tilt = math.radians(14)
            return pose
        return 2.4, 0.0, make

    def motion_drift(self):
        speed = self.body.get("drift_speed", 0.9)

        def make(phase):
            pose = Pose(self.body)
            w = 2 * math.pi * phase
            pose.offset = Vector((self.r * 0.2 * math.sin(w), 0, self.r * 0.35 * math.sin(2 * w)))
            pose.spin = w * 2
            pose.stream = 0.75
            pose.scale = 1 + 0.04 * math.sin(2 * w)
            return pose
        return 1.6, speed, make

    def motion_flare(self):
        def make(t):
            pose = Pose(self.body)
            swell = bump(t, 0.05, 0.45, 0.95)
            pose.scale = 1 + 0.75 * swell - 0.12 * bump(t, 0.0, 0.12, 0.3)
            pose.spread = 1 + 0.9 * swell
            pose.spin = 2.5 * math.pi * t
            pose.offset = Vector((0, -self.r * 0.6 * swell, 0))
            return pose
        return 0.7, 0.0, make

    def motion_flicker(self):
        def make(t):
            pose = Pose(self.body)
            hit = bump(t, 0.0, 0.2, 1.0)
            pose.scale = 1 - 0.35 * hit
            pose.offset = Vector((self.r * 0.5 * hit * math.sin(t * 40), self.r * 0.8 * hit, 0))
            pose.spread = 1 - 0.3 * hit
            pose.spin = 3 * t
            return pose
        return 0.4, 0.0, make

    def motion_fade(self):
        def make(t):
            pose = Pose(self.body)
            gone = smooth(t / 0.9)
            pose.scale = 1 + 0.25 * bump(t, 0.0, 0.12, 0.3) - 0.88 * gone
            pose.spread = 1 - 0.85 * gone
            pose.spin = 4 * math.pi * t
            pose.offset = Vector((0, 0, -self.body["float_height"] * 0.5 * gone))
            return pose
        return 1.2, 0.0, make
