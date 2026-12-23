"""Procedural motion for soft bodies (imported inside Blender).

Motions:
  idle      quivering (a slime), or breathing with the cap rocking (a mushroom)
  ooze      a slime's crawl: stretched ahead, then drawn up after itself
  shuffle   a mushroom's walk: rocking from foot to foot
  engulf    drawn back, then a lobe flung forward
  butt      a mushroom's nod: the cap swung down and forward
  puff      the cap squeezed down and let go, a cloud of spores bursting from under it
  flinch    knocked back and dented
  collapse  a slime runs flat; a mushroom keels over; terminal
"""
import math

import bpy
from mathutils import Euler, Vector

from kit.motion import bump, smooth


class Pose:
    def __init__(self):
        self.scale = (1.0, 1.0, 1.0)
        self.at = Vector((0, 0, 0))
        self.lean = (0.0, 0.0)       # pitch (forward positive), roll
        self.reach = 0.0             # the slime's lobe thrown out, 0 to 1
        self.cap = (0.0, 0.0, 1.0)   # the cap's pitch, roll and height
        self.feet = [0.0] * 4        # each root foot's lift and shift, as a phase of its step (-1 to 1)
        self.lift = [0.0] * 4
        self.puff = -1.0             # how far the spores have gone, 0 to 1 (-1: none)


class Animator:
    """Same apply(local, hip) call as the humanoid Retargeter."""

    def __init__(self, joints, body):
        self.joints, self.body = joints, body
        self.r, self.h = body["radius"], body["height"]
        self.slime = body["style"] == "slime"
        self.stalk = self.r * body.get("stalk", 0.4)

    def apply(self, pose, hip):
        j = self.joints
        j["body"].location = pose.at + hip
        j["body"].scale = pose.scale
        j["body"].rotation_euler = Euler((pose.lean[0], pose.lean[1], 0))
        if self.slime:
            j["reach"].location = Vector((0, -self.r * (0.35 + 0.75 * pose.reach), self.h * (0.35 + 0.1 * pose.reach)))
            k = 0.75 + 0.55 * pose.reach
            j["reach"].scale = (k, 1 + 0.8 * pose.reach, k)
        else:
            j["cap"].rotation_euler = Euler((pose.cap[0], pose.cap[1], 0))
            j["cap"].scale = (2 - pose.cap[2] if pose.cap[2] < 1 else 1, 2 - pose.cap[2] if pose.cap[2] < 1 else 1, pose.cap[2])
            for i in range(4):
                a = math.pi / 4 + i * math.pi / 2
                s = self.stalk
                j[f"foot_{i}"].location = Vector((s * 0.95 * math.cos(a), s * 0.95 * math.sin(a) + pose.feet[i] * s * 0.5, pose.lift[i] * s * 0.4)) + pose.at * 0.6
            i = 0
            while f"spore_{i}" in j:
                p = pose.puff
                a = i * 2.4
                far = self.r * (0.7 + 1.0 * ((i * 7) % 5) / 5) * (0.5 + 1.1 * smooth(p)) if p >= 0 else 0
                j[f"spore_{i}"].location = Vector((far * math.cos(a), far * math.sin(a), self.h * (0.85 + 0.3 * math.sin(i * 1.7)) + self.r * 0.7 * max(0, p) * (0.3 + (i % 3) * 0.3)))
                size = max(0.001, (1.5 + 0.5 * (i % 3)) * bump(p, -0.02, 0.35, 1.0)) if p >= 0 else 0.001
                j[f"spore_{i}"].scale = (size,) * 3
                i += 1
        bpy.context.view_layer.update()

    def clip(self, motion, count, loop):
        period, speed, make = getattr(self, f"motion_{motion}")()
        poses = []
        for index in range(count):
            phase = index / count if loop else index / max(1, count - 1)
            poses.append((make(phase), Vector((0, 0, 0))))
        if not loop:
            period = period * count / max(1, count - 1)
        return {"poses": poses, "ground": 0.0, "chest": [0.0] * count, "duration": period, "speed": speed, "slip": 0.0,
                "floor_error": 0.0, "max_hip_drop": 0.0, "stance": 0.0}

    @staticmethod
    def squash(k):
        """Taller by a share k, and narrower to match (or flatter and wider)."""
        w = 1 / math.sqrt(1 + k)
        return (w, w, 1 + k)

    # ----- motions -------------------------------------------------------------
    def motion_idle(self):
        def make(phase):
            pose, w = Pose(), 2 * math.pi * phase
            pose.scale = self.squash((0.09 if self.slime else 0.025) * math.sin(w))
            pose.lean = (0.0, 0.03 * math.sin(w))
            pose.cap = (0.05 * math.sin(w + 0.6), 0.05 * math.cos(w), 1 + 0.04 * math.sin(w + 1))
            pose.reach = 0.08 + 0.08 * math.sin(w + 1)
            return pose
        return 2.0, 0.0, make

    def motion_ooze(self):
        def make(phase):
            pose, w = Pose(), 2 * math.pi * phase
            k = math.sin(w)
            pose.scale = (1 - 0.1 * k, 1 + 0.2 * k, 1 - 0.14 * k)
            pose.at = Vector((0, -self.r * 0.12 * math.cos(w), 0))
            pose.reach = 0.25 + 0.25 * k
            return pose
        return 0.9, self.r * 0.55 / 0.9 * 1.6, make

    def motion_shuffle(self):
        def make(phase):
            pose, w = Pose(), 2 * math.pi * phase
            pose.lean = (0.08, 0.13 * math.sin(w))
            pose.at = Vector((0, 0, self.stalk * 0.1 * abs(math.sin(w))))
            pose.cap = (0.05, -0.1 * math.sin(w - 0.6), 1 + 0.05 * math.sin(2 * w))
            for i in range(4):
                t = (phase + (0.5 if i in (1, 3) else 0)) % 1
                pose.feet[i] = -1 + 4 * t if t < 0.5 else 1 - 4 * (t - 0.5)
                pose.feet[i] *= -1 if t >= 0.5 else 1
                pose.feet[i] = (2 * t / 0.5 - 1) if t < 0.5 else (1 - 2 * (t - 0.5) / 0.5)
                pose.lift[i] = math.sin(math.pi * (t - 0.5) / 0.5) if t >= 0.5 else 0
            return pose
        return 0.8, self.stalk / 0.4, make

    def motion_engulf(self):
        def make(t):
            pose = Pose()
            back, hit = bump(t, 0.0, 0.3, 0.55), bump(t, 0.3, 0.55, 1.0)
            pose.scale = (1 - 0.1 * hit + 0.08 * back, 1 + 0.25 * hit - 0.08 * back, 1 + 0.25 * back - 0.22 * hit)
            pose.at = Vector((0, self.r * (0.25 * back - 0.5 * hit), 0))
            pose.reach = 1.25 * hit
            return pose
        return 0.8, 0.0, make

    def motion_butt(self):
        def make(t):
            pose = Pose()
            back, hit = bump(t, 0.0, 0.3, 0.55), bump(t, 0.32, 0.55, 1.0)
            pose.lean = (-0.3 * back + 0.62 * hit, 0)
            pose.at = Vector((0, -self.stalk * 0.5 * hit, 0))
            pose.cap = (-0.2 * back + 0.35 * hit, 0, 1)
            return pose
        return 0.75, 0.0, make

    def motion_puff(self):
        def make(t):
            pose = Pose()
            down, up = bump(t, 0.0, 0.34, 0.46), bump(t, 0.4, 0.52, 0.85)
            pose.scale = self.squash(-0.22 * down + 0.14 * up)
            pose.cap = (0, 0, 1 - 0.4 * down + 0.3 * up)
            pose.puff = (t - 0.4) / 0.6 if t > 0.4 else -1.0
            return pose
        return 1.0, 0.0, make

    def motion_flinch(self):
        def make(t):
            pose = Pose()
            hit = bump(t, 0.0, 0.25, 1.0)
            pose.scale = self.squash(-0.24 * hit if self.slime else -0.08 * hit)
            pose.at = Vector((0, self.r * 0.3 * hit, 0))
            pose.lean = (-0.28 * hit if not self.slime else -0.08 * hit, 0.1 * hit)
            pose.cap = (-0.2 * hit, 0.15 * hit, 1)
            return pose
        return 0.4, 0.0, make

    def motion_collapse(self):
        def make(t):
            pose = Pose()
            if self.slime:
                k = smooth((t - 0.1) / 0.8)
                up = bump(t, 0.0, 0.15, 0.4)
                pose.scale = (1 + 0.42 * k - 0.1 * up, 1 + 0.42 * k - 0.1 * up, 1 - 0.8 * k + 0.25 * up)
                pose.reach = 0.3 * k
            else:
                k = smooth((t - 0.12) / 0.55)
                pose.lean = (-0.15 * bump(t, 0.0, 0.12, 0.3), 1.42 * k + 0.07 * bump(t, 0.62, 0.75, 0.95))
                pose.at = Vector((self.h * 0.25 * -k, 0, self.stalk * 0.9 * k))
                pose.cap = (0, 0.18 * k, 1 - 0.25 * smooth((t - 0.6) / 0.3))
                pose.puff = (t - 0.6) / 0.4 if t > 0.6 else -1.0
            return pose
        return 1.1, 0.0, make
