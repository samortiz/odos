"""Procedural motion for eight-legged bodies (imported inside Blender).

The femur and tibia are solved with two-bone IK whose knee is pulled up and outward, so the
knees ride high above the body as on a real spider; the tarsus then reaches the foot.

Motions:
  idle      a slow sway, twitching palps, a breathing abdomen
  walk      alternating tetrapod gait with locked feet
  scuttle   a fast version of the walk
  bite      rear up with the front legs raised, then strike down with the fangs
  flinch    recoil from a hit
  collapse  sink to the ground with the legs curling in, and stay down
  sting     a scorpion's: brace, then whip the tail (the `stinger` joint) forward over the head

Motions are tuned on the giant spider and scale with the body: distances by its leg length
(femur plus tibia) relative to the giant spider's, and periods by the square root of that, so
a small spider takes short quick steps. A body can set motion_scale in bodies.toml.
"""
import math

import bpy
from mathutils import Euler, Vector

from kit.arachnid.body import LEGS, UP, ankle_lift, leg_pair, leg_sizes, leg_top, outward
from kit.motion import aim, bump, measure_slip, smooth, two_bone


class Pose:
    def __init__(self, body):
        self.location = Vector((0, 0, body["body_height"]))
        self.pitch = self.roll = self.yaw = 0.0
        self.feet = {}                       # leg -> foot tip, or None for a curled leg
        self.abdomen = Euler((0, 0, 0))
        self.fangs = 0.0                     # opening angle
        self.palps = Euler((0, 0, 0))
        self.curl = 0.0                      # 0 = standing legs, 1 = curled in death
        self.sting = 0.0                     # the tail's swing forward (a stinger_tail)


class Animator:
    """Same apply(local, hip) call as the humanoid Retargeter."""

    GIANT_LEGS = 0.36 + 0.42  # the giant spider's femur and tibia, which the motions are tuned on

    def __init__(self, joints, body):
        self.joints, self.body = joints, body
        self.size = body.get("motion_scale", (body["femur"] + body["tibia"]) / self.GIANT_LEGS)
        animated = ["body", "abdomen", "fang_l", "fang_r", "palp_l", "palp_r"]
        animated += [f"{leg}_{part}" for leg in LEGS for part in ("upper", "lower", "tarsus")]
        if "stinger" in joints:
            animated.append("stinger")
        for name in animated:  # the root keeps Euler rotation for the facing direction
            joints[name].rotation_mode = "QUATERNION"

    def home(self, leg):
        reach = self.body["foot_reach"] * (1.08 if leg_pair(leg) in (1, 4) else 1.0)
        point = outward(leg) * reach
        return Vector((point.x, point.y, self.body["leg_radius"] * 0.85))

    def chain(self, spine, directions, leg):
        """Local rotations for the femur, tibia, and tarsus from world directions."""
        names = [f"{leg}_upper", f"{leg}_lower", f"{leg}_tarsus"]
        local, parent = {}, spine
        for name, direction in zip(names, directions):
            rotation = aim(parent.inverted() @ direction)
            local[name] = rotation
            parent = parent @ rotation
        return local

    def solve(self, pose):
        m = self.body
        spine = Euler((pose.pitch, pose.roll, pose.yaw), "XYZ").to_quaternion()
        local = {"body": spine, "abdomen": pose.abdomen.to_quaternion(),
                 "palp_l": Euler((pose.palps.x, pose.palps.y, -pose.palps.z)).to_quaternion(),
                 "palp_r": pose.palps.to_quaternion()}
        if "stinger" in self.joints:
            local["stinger"] = Euler((pose.sting, 0, 0)).to_quaternion()
        for key, side in (("l", -1), ("r", 1)):
            local[f"fang_{key}"] = Euler((pose.fangs * 0.6, side * pose.fangs * 0.5, 0)).to_quaternion()
        flat = Euler((0, 0, pose.yaw)).to_quaternion()
        for leg in LEGS:
            femur, tibia, tarsus = leg_sizes(m, leg)
            out = spine @ outward(leg)
            curled = self.chain(spine, [(out * 0.45 + UP * 0.9).normalized(),
                                        (-out * 0.85 - UP * 0.35).normalized(),
                                        (-out * 0.55 + UP * 0.6).normalized()], leg)
            foot = pose.feet.get(leg)
            if foot is None:
                local.update(curled)
                continue
            top = pose.location + spine @ leg_top(m, leg)
            ankle = foot + flat @ ankle_lift(m, leg)
            knee, ankle = two_bone(top, ankle, femur, tibia, UP + out * 0.35)
            standing = self.chain(spine, [(knee - top).normalized(), (ankle - knee).normalized(),
                                          (foot - ankle).normalized()], leg)
            for name, rotation in standing.items():
                local[name] = rotation.slerp(curled[name], pose.curl) if pose.curl else rotation
        return local, pose.location.copy()

    def apply(self, local, hip):
        for name, rotation in local.items():
            self.joints[name].rotation_quaternion = rotation
        self.joints["body"].location = hip
        bpy.context.view_layer.update()

    def clip(self, motion, count, loop):
        period, speed, make = getattr(self, f"motion_{motion}")()
        poses, chest = [], []
        for index in range(count):
            phase = index / count if loop else index / max(1, count - 1)
            pose = make(phase)
            poses.append(self.solve(pose))
            chest.append(pose.location.z)
        slip = 0.0
        if speed:
            def tips():
                return {leg: self.joints[f"{leg}_tarsus"].matrix_world
                        @ Vector((0, 0, -leg_sizes(self.body, leg)[2])) for leg in LEGS}
            slip = measure_slip(self, poses, tips, speed * period / count)
        if not loop:
            period = period * count / max(1, count - 1)
        return {"poses": poses, "ground": 0.0, "chest": chest, "duration": period,
                "speed": speed, "slip": slip, "floor_error": 0.0, "max_hip_drop": 0.0,
                "stance": 0.0}

    # ----- motions -----------------------------------------------------------
    def gait(self, period, stride, duty, lift, bob):
        """Alternating tetrapod: L1 R2 L3 R4 step together, then R1 L2 R3 L4."""
        k = self.size
        period, stride, lift, bob = period * math.sqrt(k), stride * k, lift * k, bob * k
        speed = stride / (duty * period)
        offsets = {}
        for leg in LEGS:
            group = (leg_pair(leg) + (0 if leg.endswith("_l") else 1)) % 2
            offsets[leg] = group * 0.5 + (leg_pair(leg) - 1) * 0.04  # a slight ripple

        def make(phase):
            pose = Pose(self.body)
            pose.location.z += bob * math.cos(4 * math.pi * phase)
            pose.roll = math.radians(1.5) * math.sin(2 * math.pi * phase)
            for leg in LEGS:
                local = (phase - offsets[leg]) % 1.0
                home = self.home(leg)
                if local < duty:  # planted: slides back at exactly the body speed
                    y = home.y - stride / 2 + stride * local / duty
                    pose.feet[leg] = Vector((home.x, y, home.z))
                else:
                    s = (local - duty) / (1 - duty)
                    y = home.y + stride / 2 - stride * smooth(s)
                    pose.feet[leg] = Vector((home.x, y, home.z + lift * math.sin(math.pi * s)))
            pose.abdomen = Euler((math.radians(3) * math.sin(2 * math.pi * phase), 0,
                                  math.radians(3) * math.sin(2 * math.pi * phase + 1)))
            pose.palps = Euler((math.radians(-20 + 12 * math.sin(4 * math.pi * phase)), 0, 0))
            return pose
        return period, speed, make

    def motion_walk(self):
        return self.gait(0.9, 0.24, 0.6, 0.09, 0.006)

    def motion_scuttle(self):
        return self.gait(0.42, 0.3, 0.52, 0.11, 0.012)

    def motion_idle(self):
        k = self.size

        def make(phase):
            pose = Pose(self.body)
            wave = math.sin(2 * math.pi * phase)
            pose.location.z += 0.008 * k * wave
            pose.location.x += 0.012 * k * math.sin(2 * math.pi * phase + 0.8)
            pose.feet = {leg: self.home(leg) for leg in LEGS}
            pose.abdomen = Euler((math.radians(4 * wave), 0, 0))
            pose.palps = Euler((math.radians(-25 + 15 * math.sin(4 * math.pi * phase)), 0,
                                math.radians(10 * wave)))
            pose.fangs = math.radians(6) * max(0.0, wave)
            return pose
        return 2.0 * math.sqrt(k), 0.0, make

    def motion_bite(self):
        k = self.size

        def make(t):
            pose = Pose(self.body)
            rear = bump(t, 0.0, 0.38, 0.6)
            strike = bump(t, 0.4, 0.55, 0.95)
            pose.location += Vector((0, 0.06 * rear - 0.2 * strike, 0.1 * rear - 0.06 * strike)) * k
            pose.pitch = math.radians(28 * rear - 14 * strike)
            for leg in LEGS:
                home = self.home(leg)
                if leg_pair(leg) == 1:  # front legs lift high, then stab forward
                    raised = home + (Vector((0, 0.12, 0.42)) * rear + Vector((0, -0.16, 0.0)) * strike) * k
                    pose.feet[leg] = raised
                elif leg_pair(leg) == 2:
                    pose.feet[leg] = home + Vector((0, 0.05, 0.12)) * rear * k
                else:
                    pose.feet[leg] = home
            pose.fangs = math.radians(40) * bump(t, 0.25, 0.45, 0.62)
            pose.palps = Euler((math.radians(-40 * rear), 0, 0))
            pose.abdomen = Euler((math.radians(-14 * rear + 8 * strike), 0, 0))
            return pose
        return 0.9 * math.sqrt(k), 0.0, make

    def motion_sting(self):
        """Brace on the legs with the pincers spread, draw the tail back, then whip it forward
        over the head and hold a moment before drawing it back."""
        k = self.size

        def make(t):
            pose = Pose(self.body)
            brace = bump(t, 0.0, 0.3, 0.85)
            draw = bump(t, 0.05, 0.3, 0.42)
            strike = bump(t, 0.38, 0.5, 0.78)
            pose.location += Vector((0, 0.03 * brace, -0.04 * brace)) * k
            pose.pitch = math.radians(6 * strike - 4 * draw)
            pose.feet = {leg: self.home(leg) for leg in LEGS}
            pose.sting = math.radians(-25 * draw + 55 * strike)
            pose.palps = Euler((math.radians(-35 * brace), 0, math.radians(18 * brace)))
            pose.abdomen = Euler((math.radians(-6 * draw + 4 * strike), 0, 0))
            return pose
        return 0.9 * math.sqrt(k), 0.0, make

    def motion_flinch(self):
        k = self.size

        def make(t):
            pose = Pose(self.body)
            hit = bump(t, 0.0, 0.25, 1.0)
            pose.location += Vector((0, 0.07 * hit, -0.06 * hit)) * k
            pose.roll = math.radians(6 * hit)
            pose.pitch = math.radians(-8 * hit)
            pose.feet = {leg: self.home(leg) for leg in LEGS}
            pose.palps = Euler((math.radians(-50 * hit), 0, math.radians(20 * hit)))
            pose.fangs = math.radians(25) * hit
            pose.abdomen = Euler((math.radians(12 * hit), 0, 0))
            return pose
        return 0.45 * math.sqrt(k), 0.0, make

    def motion_collapse(self):
        m, k = self.body, self.size

        def make(t):
            pose = Pose(self.body)
            sink = smooth(t / 0.6)
            pose.feet = {leg: self.home(leg) for leg in LEGS}
            pose.location.z = m["body_height"] + (m["thorax_radius"] * 0.75 - m["body_height"]) * sink
            pose.roll = math.radians(8) * sink
            pose.pitch = math.radians(-6) * sink
            pose.curl = smooth((t - 0.15) / 0.75)
            if pose.curl >= 0.999:
                pose.feet = {}
            pose.abdomen = Euler((math.radians(-10) * sink, 0, 0))
            pose.palps = Euler((math.radians(30) * sink, 0, 0))
            pose.fangs = math.radians(10) * sink
            return pose
        return 1.5 * math.sqrt(k), 0.0, make
