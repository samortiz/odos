"""Procedural motion for plated crawlers (imported inside Blender).

A pose places every plate (an x, y, height and pitch), turns the head, and swings each leg on its pivot
(`swing`, fore and aft; `lift`, up). Legs step in a wave running up the body, each pair half a stride from
its twin.

Motions:
  idle      feelers searching, the plates breathing
  crawl     walking: a slow side-to-side wave down a long body
  scuttle   the same, hurried, held low
            (a long body's wave runs back along it as fast as it goes forward, so its plates follow one another
            down the same winding path)
  bite      the front reared up, then thrown forward with the jaws closing
  pinch     both claws spread and snapped shut (the crayfish)
  flinch    jerked back and curled up a little
  collapse  over on its back, the legs drawn in; terminal
"""
import math

import bpy
from mathutils import Euler, Vector

from kit.crawler.body import front_y, leg_places, plate_count, plate_y
from kit.motion import bump, smooth


class Pose:
    def __init__(self, n):
        self.plates = [[0.0, 0.0, 0.0, 0.0] for _ in range(n)]  # x, y shift, height, pitch
        self.legs = {}           # name -> (swing, lift), radians
        self.head = (0.0, 0.0)   # pitch, yaw
        self.jaw = 0.0           # jaws or claws opening, radians
        self.arm = 0.0           # the crayfish's arms thrown forward, 0 to 1
        self.feel = (0.0, 0.0)   # the feelers' yaw each
        self.roll = 0.0
        self.sink = 0.0


class Animator:
    """Same apply(local, hip) call as the humanoid Retargeter."""

    def __init__(self, joints, body):
        self.joints, self.body = joints, body
        self.n = plate_count(body)
        self.w = body["width"]
        self.legs = leg_places(body)
        self.long = body["style"] == "centipede"

    def rest(self):
        return Pose(self.n)

    def apply(self, pose, hip):
        j, m = self.joints, self.body
        front = front_y(m)
        at = [Vector((p[0], front + plate_y(m, i) + p[1], m["ride"] + p[2])) for i, p in enumerate(pose.plates)]
        for i, p in enumerate(pose.plates):
            a, c = at[max(0, i - 1)], at[min(self.n - 1, i + 1)]
            yaw = math.atan2(-(c.x - a.x), max(1e-4, c.y - a.y)) if self.n > 2 else 0.0
            seg = j[f"seg_{i}"]
            seg.location = at[i]
            seg.rotation_euler = Euler((p[3], 0, yaw))
        j["body"].rotation_euler = Euler((0, pose.roll, 0))
        j["body"].location = hip + Vector((0, 0, pose.sink))
        j["head"].rotation_euler = Euler((pose.head[0], 0, pose.head[1]))
        for name, _, side, *_ in self.legs:
            swing, lift = pose.legs.get(name, (0.0, 0.0))
            j[name].rotation_euler = Euler((0, -side * lift, side * swing))
        for side, key in ((-1, "l"), (1, "r")):
            j[f"jaw_{key}"].rotation_euler.z = side * pose.jaw * (-1 if self.body["style"] == "crayfish" else 1)
            j[f"feeler_{key}"].rotation_euler.z = side * pose.feel[0 if side < 0 else 1]
            if f"arm_{key}" in j:
                j[f"arm_{key}"].rotation_euler = Euler((pose.arm * 0.25, 0, -side * pose.arm * 0.5))
                j[f"claw_{key}"].rotation_euler.z = side * (0.35 - pose.arm * 0.5)
        bpy.context.view_layer.update()

    def clip(self, motion, count, loop):
        period, speed, make = getattr(self, f"motion_{motion}")()
        poses, chest = [], []
        for index in range(count):
            phase = index / count if loop else index / max(1, count - 1)
            poses.append((make(phase), Vector((0, 0, 0))))
            chest.append(0.0)
        if not loop:
            period = period * count / max(1, count - 1)
        return {"poses": poses, "ground": 0.0, "chest": chest, "duration": period, "speed": speed, "slip": 0.0,
                "floor_error": 0.0, "max_hip_drop": 0.0, "stance": 0.0}

    # ----- motions -------------------------------------------------------------
    def walk(self, phase, swing, wave, steps=1):
        """Legs stepping in a wave (`steps` times a loop), the plates of a long body snaking a little."""
        pose = self.rest()
        for name, plate, side, along, _, _ in self.legs:
            order = plate / self.n * 2.2 if self.long else (int(name[3]) * 0.5)
            t = (phase * steps + order + (0.5 if side > 0 else 0.0)) % 1.0
            # Planted, a foot goes back at an even pace; then it is lifted and brought forward.
            s, up = (1 - 2 * t / 0.6, 0.0) if t < 0.6 else (-1 + 2 * smooth((t - 0.6) / 0.4), math.sin(math.pi * (t - 0.6) / 0.4))
            pose.legs[name] = (-swing * s, 0.34 * up)
        w = 2 * math.pi * phase
        for i, p in enumerate(pose.plates):
            u = i / max(1, self.n - 1)
            p[0] = wave * self.w * math.sin(w - 2 * math.pi * u) * (0.4 + 0.6 * u) if self.long else 0.0
            p[2] = 0.04 * self.w * math.sin(2 * w + i)
        pose.feel = (0.18 * math.sin(w), 0.18 * math.sin(w + 1.7))
        return pose

    def pace(self, swing, period):
        """How fast legs swinging so far carry the body, metres a second."""
        return 2 * math.sin(swing) * self.body["leg_out"] * 0.95 / (0.6 * period)

    def trail(self, speed, swing, wave):
        """A long body's gait at `speed` metres a second: one wave along it, that stands still on the ground."""
        period = self.body["spacing"] * (self.n - 1) / speed
        return period, speed, lambda phase: self.walk(phase, swing, wave, steps=2)

    def motion_crawl(self):
        if self.long:
            return self.trail(self.body["crawl_speed"], 0.42, 0.8)
        period, swing = self.body.get("stride_seconds", 0.7), 0.42
        return period, self.pace(swing, period), lambda phase: self.walk(phase, swing, 0.55)

    def motion_scuttle(self):
        if self.long:
            return self.trail(self.body["scuttle_speed"], 0.52, 0.95)
        period, swing = self.body.get("stride_seconds", 0.7) * 0.55, 0.52
        return period, self.pace(swing, period), lambda phase: self.walk(phase, swing, 0.8)

    def motion_idle(self):
        def make(phase):
            pose = self.rest()
            w = 2 * math.pi * phase
            for i, p in enumerate(pose.plates):
                p[2] = 0.05 * self.w * math.sin(w - i * 0.5)
                p[0] = 0.22 * self.w * math.sin(2.2 * math.pi * i / self.n) if self.long else 0.0
            pose.head = (0.05 * math.sin(w), 0.12 * math.sin(w))
            pose.feel = (0.35 * math.sin(w), 0.35 * math.sin(w + 2.1))
            pose.jaw = 0.12 * max(0.0, math.sin(2 * w))
            pose.arm = 0.1 * math.sin(w)
            return pose
        return 2.0, 0.0, make

    def rear(self, pose, up, ahead):
        """The front raised and thrown forward: the first third of a long body, the whole of a short one."""
        k = max(1, self.n // 3) if self.long else self.n
        for i in range(k):
            share = 1 - i / k if self.long else (1.0 if i == 0 else 0.55)
            pose.plates[i][2] += up * self.w * share * (3.4 if self.long else 0.5)
            pose.plates[i][1] -= ahead * self.w * (share if self.long else 1.0)
            pose.plates[i][3] += -up * (0.5 if self.long else 0.22) * (1 if self.long else (1 if i == 0 else 0.6))
        for name, plate, *_ in self.legs:
            if self.long and plate < k:
                pose.legs[name] = (0.3 * up, 0.5 * up)

    def motion_bite(self):
        def make(t):
            pose = self.rest()
            up = bump(t, 0.0, 0.32, 0.62)
            hit = bump(t, 0.3, 0.55, 1.0)
            self.rear(pose, up, 2.2 * hit - 0.8 * up)
            pose.jaw = 0.75 * bump(t, 0.0, 0.42, 0.58)
            pose.head = (0.35 * up - 0.3 * hit, 0.0)
            pose.feel = (-0.4 * hit, -0.4 * hit)
            return pose
        return 0.75, 0.0, make

    def motion_pinch(self):
        def make(t):
            pose = self.rest()
            back = bump(t, 0.0, 0.3, 0.55)
            hit = bump(t, 0.3, 0.52, 1.0)
            for p in pose.plates:
                p[1] = self.w * (0.7 * back - 1.5 * hit)
            pose.plates[0][2] += 0.25 * self.w * back
            pose.plates[0][3] = -0.18 * back
            pose.arm = 1.25 * hit - 0.7 * back
            pose.jaw = 0.75 * bump(t, 0.0, 0.42, 0.56)
            return pose
        return 0.75, 0.0, make

    def motion_flinch(self):
        def make(t):
            pose = self.rest()
            hit = bump(t, 0.0, 0.25, 1.0)
            for i, p in enumerate(pose.plates):
                p[1] = self.w * 0.9 * hit * (1 - i / self.n if self.long else 1)
                p[2] = self.w * 0.3 * hit * abs(math.sin(i * 0.9 + 1))
                p[0] = self.w * 0.5 * hit * math.sin(i * 1.1) if self.long else 0.0
            pose.head = (-0.3 * hit, 0.2 * hit)
            pose.jaw = 0.4 * hit
            for name, *_ in self.legs:
                pose.legs[name] = (0.0, 0.25 * hit)
            return pose
        return 0.4, 0.0, make

    def motion_collapse(self):
        def make(t):
            pose = self.rest()
            over = smooth((t - 0.15) / 0.5)
            curl = smooth((t - 0.45) / 0.5)
            twitch = bump(t, 0.0, 0.12, 0.3)
            pose.roll = math.pi * over
            # Rolled over, the plates lie on their backs on the ground.
            thick = self.w * self.body.get("thick", 0.5)
            pose.sink = (self.body["ride"] + thick) * over + self.w * 1.1 * bump(t, 0.12, 0.35, 0.62)
            for i, p in enumerate(pose.plates):
                u = i / max(1, self.n - 1)
                p[0] = self.w * (1.6 * curl * math.sin(math.pi * 1.5 * u) + 0.5 * twitch * math.sin(i)) if self.long else 0.0
            for k, (name, *_) in enumerate(self.legs):
                pose.legs[name] = (0.35 * twitch * (-1) ** k, 0.95 * curl + 0.12 * math.sin(18 * t + k) * (1 - curl))
            pose.jaw = 0.35 * curl
            return pose
        return 1.1, 0.0, make
