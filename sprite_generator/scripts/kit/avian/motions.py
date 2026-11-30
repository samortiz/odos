"""Procedural motion for birds (imported inside Blender).

  idle      breathing, quick glances, a flick of the tail; wings folded
  walk      two-footed walk with locked feet, a bobbing head, and a waddle for wide birds
  run       a hurried run with the wings half open and beating
  peck      tip forward and peck the ground twice
  take_off  crouch, open the wings, and beat up to flying height (plays in place)
  fly       wing beats at flying height with the legs tucked; moves at the clip's speed
  land      glide down from flying height with the wings braking, and fold them
  flinch    recoil from a hit with a startled flutter
  collapse  fall onto one side on the ground; terminal
  fall      shot down in flight: tumble to the ground and lie still; terminal
  swim      paddling at the surface: feet kicking in turn, a gentle bob (the game sinks the
            sprite to its waterline, float_depth, so the feet are under water)
  hover     wing beats in place at flying height, bobbing and lurching a little (a bat)
  bite_air  at flying height: lunge forward with the head and bite, and fall back
  flinch_air  at flying height: jolted back and up, the wings flailing
  bite      on the ground: rear back, then strike forward and down with the neck (a wyvern)
  sting     on the ground: the whip tail sweeps round the side and lashes forward
  swoop     from flying height: dive with the talons thrown forward, and climb back (plays in
            place; the game carries the body along)

A whip tail (tail_style = "whip") is curled (pitch) and swung (yaw) a little at every joint,
so a few degrees each makes a long smooth arc.

Distances scale with the leg length (strides, lifts) and flight with the body's fly_height.
Locked feet travel backward at exactly the clip's speed. Legs are two-bone IK from the hip to
the foot, with the joint between them pointing back as a bird's does.
"""
import math

import bpy
from mathutils import Euler, Quaternion, Vector

from kit.avian.body import SIDES, hip_offset, side_sign, tail_segments, wing_rotations
from kit.motion import aim, bump, measure_slip, smooth, two_bone


class Pose:
    def __init__(self, body):
        self.location = Vector((0, 0, body["body_height"]))
        self.pitch = self.roll = self.yaw = 0.0
        self.feet = {}                              # side -> foot point, or None for tucked
        self.neck = Euler((0, 0, 0))
        self.head = Euler((0, 0, 0))
        self.tail = Euler((0, 0, 0))
        self.open = 0.0                             # 0 folded wings, 1 spread
        self.flap = 0.0                             # degrees, up is positive
        self.bend = 0.0                             # extra hand flap in degrees
        self.limp = 0.0                             # legs tucked or limp
        self.tail_curl = math.radians(-3)           # whip tail: pitch at each joint, up positive
        self.tail_swing = 0.0                       # whip tail: yaw at each joint
        self.tail_wave = 0.0                        # whip tail: a wave down it, radians at the tip


class Animator:
    def __init__(self, joints, body):
        self.joints, self.body = joints, body
        self.legs = body["leg_upper"] + body["leg_lower"]
        self.size = body.get("motion_scale", self.legs / 0.2)  # used by measure_slip's floor test
        animated = ["body", "neck", "head", "tail_base"]
        animated += [f"leg_{s}_{p}" for s in SIDES for p in ("upper", "lower", "foot")]
        animated += [f"wing_{s}{p}" for s in SIDES for p in ("", "_hand")]
        self.tail_n = tail_segments(body)
        animated += [f"tail_{i + 1}" for i in range(self.tail_n)]
        for name in animated:
            joints[name].rotation_mode = "QUATERNION"

    def home(self, side):
        hip = hip_offset(self.body, side)
        return Vector((hip.x, hip.y - self.body["foot_length"] * 0.2, self.body["leg_radius"] * 0.6))

    def wing(self, side, pose):
        return wing_rotations(side, pose.open, pose.flap, pose.bend)

    def solve(self, pose):
        m = self.body
        spine = Euler((pose.pitch, pose.roll, pose.yaw), "XYZ").to_quaternion()
        local = {"body": spine, "neck": pose.neck.to_quaternion(), "head": pose.head.to_quaternion(),
                 "tail_base": pose.tail.to_quaternion()}
        for i in range(self.tail_n):
            k = (i + 1) / self.tail_n
            swing = pose.tail_swing + pose.tail_wave * math.sin(math.pi * k * 1.5) * 0.5
            local[f"tail_{i + 1}"] = Euler((pose.tail_curl, 0, swing)).to_quaternion()
        flat = Euler((0, 0, pose.yaw)).to_quaternion()
        upper_len, lower_len = m["leg_upper"], m["leg_lower"]
        for side in SIDES:
            local[f"wing_{side}"], local[f"wing_{side}_hand"] = self.wing(side, pose)
            target = pose.feet.get(side)
            tucked = {f"leg_{side}_upper": Quaternion((1, 0, 0), math.radians(-60)),
                      f"leg_{side}_lower": Quaternion((1, 0, 0), math.radians(120)),
                      f"leg_{side}_foot": Quaternion((1, 0, 0), math.radians(-40))}
            if target is None:
                local.update(tucked)
                continue
            top = pose.location + spine @ hip_offset(m, side)
            knee, ankle = two_bone(top, target, upper_len, lower_len, spine @ Vector((0, 1, 0.2)))
            q_upper = aim(spine.inverted() @ (knee - top))
            world_upper = spine @ q_upper
            q_lower = aim(world_upper.inverted() @ (ankle - knee))
            world_lower = world_upper @ q_lower
            q_foot = world_lower.inverted() @ flat
            standing = {f"leg_{side}_upper": q_upper, f"leg_{side}_lower": q_lower,
                        f"leg_{side}_foot": q_foot}
            for name, rotation in standing.items():
                local[name] = rotation.slerp(tucked[name], pose.limp) if pose.limp else rotation
        return local, pose.location.copy()

    def apply(self, local, hip):
        for name, value in local.items():
            rotation, scale = value if isinstance(value, tuple) else (value, None)
            self.joints[name].rotation_quaternion = rotation
            if scale is not None:
                self.joints[name].scale = (scale, 1, 1)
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
        if speed and motion in ("walk", "run"):
            def tips():
                return {s: self.joints[f"leg_{s}_foot"].matrix_world.translation.copy() for s in SIDES}
            slip = measure_slip(self, poses, tips, speed * period / count)
        if not loop:
            period = period * count / max(1, count - 1)
        return {"poses": poses, "ground": 0.0, "chest": chest, "duration": period, "speed": speed,
                "slip": slip, "floor_error": 0.0, "max_hip_drop": 0.0, "stance": 0.0}

    # ----- helpers -------------------------------------------------------------
    def peck_angle(self):
        """The neck angle that puts the beak tip on the ground, found by halving on the
        built joints."""
        pose = Pose(self.body)
        pose.feet = {s: self.home(s) for s in SIDES}
        pose.pitch = math.radians(28)
        tip = self.joints["beak_tip"]
        floor = self.body["beak_radius"] * 0.5

        def height(angle):
            pose.neck = Euler((angle, 0, 0))
            pose.head = Euler((math.radians(30), 0, 0))
            self.apply(*self.solve(pose))
            return tip.matrix_world.translation.z
        low, high = 0.0, math.radians(130)
        if height(high) > floor:
            return high
        for _ in range(24):
            mid = (low + high) / 2
            low, high = (mid, high) if height(mid) > floor else (low, mid)
        return (low + high) / 2

    def gait(self, period, stride, duty, lift, bob, run):
        speed = stride / (duty * period)
        waddle = math.radians(self.body.get("waddle_deg", 0))
        offsets = {"l": 0.0, "r": 0.5}

        def make(phase):
            pose = Pose(self.body)
            pose.location.z += bob * math.cos(4 * math.pi * phase) - (0.06 * self.legs if run else 0)
            pose.roll = waddle * math.sin(2 * math.pi * phase)
            pose.pitch = math.radians(14 if run else 0)  # positive tips the head end down
            for side in SIDES:
                local = (phase - offsets[side]) % 1.0
                home = self.home(side)
                if local < duty:
                    y = home.y - stride / 2 + stride * local / duty
                    pose.feet[side] = Vector((home.x, y, home.z))
                else:
                    s = (local - duty) / (1 - duty)
                    y = home.y + stride / 2 - stride * smooth(s)
                    pose.feet[side] = Vector((home.x, y, home.z + lift * math.sin(math.pi * s) ** 0.5))  # quick off the ground
            # The head jerks forward with each step and holds still between.
            jerk = smooth((2 * phase) % 1.0 / 0.35)
            pose.neck = Euler((math.radians(10 * jerk - 5 + (18 if run else 0)), 0, 0))
            pose.head = Euler((math.radians(-10 * jerk + 5 - (12 if run else 0)), 0, 0))
            pose.tail = Euler((math.radians(4 * math.sin(4 * math.pi * phase)), 0, 0))
            if run:  # wings half open, beating fast
                pose.open = 0.55
                pose.flap = 20 + 35 * math.sin(4 * math.pi * phase)
                pose.bend = -15 * math.cos(4 * math.pi * phase)
            return pose
        return period, speed, make

    def flight(self, pose, phase, beats=1):
        """Wing beats: a strong downstroke, a folding upstroke."""
        wave = math.sin(2 * math.pi * phase * beats)
        pose.open = 1.0
        pose.flap = 15 + 45 * wave
        pose.bend = -20 * math.cos(2 * math.pi * phase * beats)

    # ----- motions -------------------------------------------------------------
    def motion_idle(self):
        def make(phase):
            pose = Pose(self.body)
            wave = math.sin(2 * math.pi * phase)
            pose.location.z += 0.004 * self.legs / 0.2 * wave
            pose.feet = {s: self.home(s) for s in SIDES}
            glance = math.radians(35) * (smooth((phase - 0.15) / 0.06) - smooth((phase - 0.45) / 0.06)
                                         - smooth((phase - 0.6) / 0.06) + smooth((phase - 0.85) / 0.06))
            pose.head = Euler((0, 0, glance))
            pose.neck = Euler((math.radians(2 * wave), 0, 0))
            pose.tail = Euler((math.radians(8) * bump(phase, 0.5, 0.55, 0.62), 0, 0))
            return pose
        return 2.4, 0.0, make

    def motion_walk(self):
        k = self.legs
        return self.gait(0.6 * math.sqrt(k / 0.2), 0.55 * k, 0.6, 0.22 * k, 0.03 * k, False)

    def motion_run(self):
        k = self.legs
        return self.gait(0.38 * math.sqrt(k / 0.2), 0.75 * k, 0.42, 0.3 * k, 0.05 * k, True)

    def motion_peck(self):
        down = self.peck_angle()

        def make(t):
            pose = Pose(self.body)
            pose.feet = {s: self.home(s) for s in SIDES}
            reach = smooth(t / 0.25) * (1 - smooth((t - 0.8) / 0.2))
            jab = bump(t, 0.25, 0.35, 0.45) + bump(t, 0.5, 0.6, 0.7)
            hover = 0.7 + 0.3 * jab
            pose.pitch = math.radians(28) * reach
            pose.neck = Euler((down * reach * hover, 0, 0))
            pose.head = Euler((math.radians(30) * reach, 0, 0))
            pose.tail = Euler((math.radians(10) * reach, 0, 0))
            return pose
        return 1.0, 0.0, make

    def motion_take_off(self):
        height = self.body["fly_height"]

        def make(t):
            pose = Pose(self.body)
            crouch = bump(t, 0.0, 0.15, 0.25)
            rise = smooth((t - 0.18) / 0.82)
            pose.location.z += -0.25 * self.legs * crouch + height * rise
            pose.open = smooth((t - 0.05) / 0.15)
            self.flight(pose, t, beats=3)
            pose.flap = pose.flap * pose.open + 60 * (1 - pose.open) * smooth(t / 0.1)
            pose.pitch = math.radians(-10 * smooth((t - 0.15) / 0.2) * (1 - rise))
            pose.feet = {s: (self.home(s) if rise < 0.05 else None) for s in SIDES}
            pose.limp = smooth((t - 0.3) / 0.3)
            pose.neck = Euler((math.radians(-10 * crouch), 0, 0))
            return pose
        return 0.9, 0.0, make

    def motion_fly(self):
        height = self.body["fly_height"]
        speed = self.body["fly_speed"]

        def make(phase):
            pose = Pose(self.body)
            self.flight(pose, phase, beats=2)
            pose.location.z += height + 0.03 * self.legs / 0.2 * math.sin(4 * math.pi * phase - 1)
            pose.feet = {s: None for s in SIDES}
            pose.neck = Euler((math.radians(25), 0, 0))  # stretched forward
            pose.head = Euler((math.radians(-25), 0, 0))
            return pose
        return 0.6, speed, make

    def motion_land(self):
        height = self.body["fly_height"]

        def make(t):
            pose = Pose(self.body)
            down = smooth(t / 0.7)
            pose.location.z += height * (1 - down) - 0.2 * self.legs * bump(t, 0.62, 0.72, 0.9)
            flare = bump(t, 0.3, 0.6, 0.85)
            pose.pitch = math.radians(-18 * flare)
            self.flight(pose, t, beats=2)
            pose.flap = pose.flap * (1 - flare) + 55 * flare
            pose.open = 1 - smooth((t - 0.75) / 0.25)
            touched = t >= 0.68
            pose.feet = {s: (self.home(s) if touched else None) for s in SIDES}
            if not touched:
                pose.limp = 1 - smooth((t - 0.35) / 0.3)
                pose.feet = {s: None for s in SIDES}
            return pose
        return 0.9, 0.0, make

    def motion_flinch(self):
        def make(t):
            pose = Pose(self.body)
            hit = bump(t, 0.0, 0.25, 1.0)
            pose.location += Vector((0, 0.15 * self.legs * hit, 0.08 * self.legs * hit))
            pose.feet = {s: self.home(s) for s in SIDES}
            pose.open = 0.6 * hit
            pose.flap = 40 * math.sin(6 * math.pi * t) * hit
            pose.neck = Euler((math.radians(-20 * hit), 0, 0))
            pose.tail = Euler((math.radians(20 * hit), 0, 0))
            return pose
        return 0.45, 0.0, make

    def down_on_side(self, pose, fall):
        m = self.body
        pose.roll = math.radians(80) * fall
        lying = m["body_width"] * 0.95
        pose.location.z = pose.location.z * (1 - fall) + lying * fall
        pose.open = 0.35 * fall
        pose.flap = -10 * fall
        pose.neck = Euler((math.radians(50 * fall), 0, 0))
        pose.head = Euler((math.radians(20 * fall), 0, 0))
        pose.limp = fall

    def motion_collapse(self):
        def make(t):
            pose = Pose(self.body)
            buckle = smooth(t / 0.3)
            fall = smooth((t - 0.15) / 0.5)
            pose.location.z -= 0.3 * self.legs * buckle
            flutter = bump(t, 0.0, 0.15, 0.45)
            pose.feet = {s: self.home(s) for s in SIDES} if fall < 0.5 else {s: None for s in SIDES}
            self.down_on_side(pose, fall)
            pose.open = max(pose.open, 0.7 * flutter)
            pose.flap = pose.flap + 50 * flutter * math.sin(8 * math.pi * t)
            return pose
        return 1.2, 0.0, make

    def motion_fall(self):
        height = self.body["fly_height"]

        def make(t):
            pose = Pose(self.body)
            drop = smooth(t / 0.6) ** 1.5
            pose.location.z += height * (1 - drop)
            tumble = 1 - smooth((t - 0.5) / 0.2)
            pose.feet = {s: None for s in SIDES}
            fall = smooth((t - 0.45) / 0.35)
            self.down_on_side(pose, fall)
            pose.pitch = math.radians(30) * tumble * smooth(t / 0.3)
            pose.open = max(pose.open, 0.9 * tumble)
            pose.flap = pose.flap + 60 * tumble * math.sin(5 * math.pi * t)
            return pose
        return 1.2, 0.0, make

    def motion_swim(self):
        """Floating and paddling: the body rides level with a slow bob, the feet kick back in
        turn below it, the neck is upright and the tail lifted. Moves at swim_speed."""
        k = self.legs
        speed = self.body.get("swim_speed", 0.45)

        def make(phase):
            pose = Pose(self.body)
            pose.location.z += 0.01 * k / 0.2 * math.sin(2 * math.pi * phase)
            for side in SIDES:
                home = self.home(side)
                a = 2 * math.pi * phase + (0 if side == "l" else math.pi)
                pose.feet[side] = Vector((home.x, home.y + 0.25 * k * math.sin(a),
                                          home.z + 0.35 * k + 0.12 * k * math.cos(a)))
            pose.neck = Euler((math.radians(-6 + 3 * math.sin(4 * math.pi * phase)), 0, 0))
            pose.tail = Euler((math.radians(12), 0, 0))
            return pose
        return 1.0, speed, make


    # ----- bats and wyverns --------------------------------------------------------
    def reach(self):
        """A size for the air motions: the body's length."""
        return self.body["body_length"] * 2

    def aloft(self, pose, phase, beats=2):
        """At flying height with the legs tucked, beating."""
        self.flight(pose, phase, beats)
        pose.location.z += self.body["fly_height"]
        pose.feet = {s: None for s in SIDES}

    def motion_hover(self):
        """Wing beats in place, bobbing, with a little erratic lurch."""
        L = self.reach()

        def make(phase):
            pose = Pose(self.body)
            self.aloft(pose, phase, beats=3)
            w = 2 * math.pi * phase
            pose.location += Vector((0.35 * L * math.sin(w) * math.sin(2 * w), 0.2 * L * math.sin(w + 1),
                                     0.3 * L * math.sin(3 * w)))
            pose.roll = math.radians(10) * math.sin(w)
            pose.pitch = math.radians(-32)  # hanging in the air nearly upright
            pose.tail_wave = math.radians(20) * math.sin(w)
            return pose
        return 0.75, 0.0, make

    def motion_bite_air(self):
        L = self.reach()

        def make(t):
            pose = Pose(self.body)
            self.aloft(pose, t, beats=2)
            lunge = bump(t, 0.15, 0.5, 0.9)
            pose.location += Vector((0, -1.4 * L * lunge, -0.4 * L * lunge))
            pose.pitch = math.radians(20 * lunge - 10)
            pose.neck = Euler((math.radians(30 * lunge), 0, 0))
            pose.head = Euler((math.radians(-15 * lunge), 0, 0))
            pose.flap = pose.flap * (1 - 0.5 * lunge) + 40 * lunge
            return pose
        return 0.55, 0.0, make

    def motion_flinch_air(self):
        L = self.reach()

        def make(t):
            pose = Pose(self.body)
            self.aloft(pose, t, beats=3)
            hit = bump(t, 0.0, 0.2, 1.0)
            pose.location += Vector((0, 0.9 * L * hit, 0.4 * L * hit))
            pose.roll = math.radians(30) * hit * math.sin(9 * t)
            pose.pitch = math.radians(-30 * hit)
            pose.flap = pose.flap + 30 * hit * math.sin(14 * t)
            pose.neck = Euler((math.radians(-25 * hit), 0, 0))
            return pose
        return 0.45, 0.0, make

    def motion_bite(self):
        """On the ground: draw the neck back and up, then strike forward and down."""
        k = self.legs

        def make(t):
            pose = Pose(self.body)
            pose.feet = {s: self.home(s) for s in SIDES}
            draw = bump(t, 0.0, 0.3, 0.45)
            strike = bump(t, 0.35, 0.5, 0.9)
            pose.location += Vector((0, 0.08 * k * draw - 0.22 * k * strike, -0.06 * k * strike))
            pose.pitch = math.radians(-12 * draw + 14 * strike)
            pose.neck = Euler((math.radians(-28 * draw + 42 * strike), 0, 0))
            pose.head = Euler((math.radians(10 * draw - 18 * strike), 0, 0))
            pose.tail_curl = math.radians(-3 + 3 * strike)
            pose.open = 0.25 * (draw + strike)
            pose.flap = 30
            return pose
        return 0.9, 0.0, make

    def motion_sting(self):
        """On the ground: brace, swing the whip tail round one side, and lash it forward with
        the sting arching over at the end."""
        k = self.legs
        n = max(1, self.tail_n)

        def make(t):
            pose = Pose(self.body)
            pose.feet = {s: self.home(s) for s in SIDES}
            wind = bump(t, 0.0, 0.25, 0.4)
            lash = bump(t, 0.3, 0.52, 0.92)
            pose.yaw = math.radians(-10 * wind + 18 * lash)
            pose.tail_swing = math.radians(-6 * wind + 150 / n * lash)
            pose.tail_curl = math.radians(-3 + (40 / n) * lash)
            pose.location += Vector((0, 0.05 * k * lash, -0.08 * k * (wind + lash)))
            pose.neck = Euler((math.radians(-15 * lash), 0, math.radians(-20 * lash)))
            pose.open = 0.3 * lash
            pose.flap = 35
            return pose
        return 1.0, 0.0, make

    def motion_swoop(self):
        """From flying height: dive with the talons thrown forward, rake, and climb back."""
        height = self.body["fly_height"]
        k = self.legs

        def make(t):
            pose = Pose(self.body)
            self.flight(pose, t, beats=1)
            dive = bump(t, 0.05, 0.5, 0.95)
            pose.location.z += height * (1 - 0.8 * dive)
            pose.pitch = math.radians(25 * bump(t, 0.05, 0.3, 0.5) - 25 * bump(t, 0.4, 0.6, 0.85))
            pose.flap = pose.flap * (1 - dive) + 50 * dive
            pose.bend = pose.bend * (1 - dive) - 25 * dive
            talons = bump(t, 0.2, 0.5, 0.75)
            if talons > 0.05:
                pose.feet = {s: pose.location + Vector((hip_offset(self.body, s).x, -0.8 * k * talons,
                                                        -(0.95 - 0.25 * talons) * k)) for s in SIDES}
            else:
                pose.feet = {s: None for s in SIDES}
            pose.neck = Euler((math.radians(15), 0, 0))
            pose.tail_curl = math.radians(-3 + 4 * dive)
            pose.tail_wave = math.radians(20) * math.sin(2 * math.pi * t)
            return pose
        return 1.2, 0.0, make
