"""Procedural motion for four-legged bodies (imported inside Blender).

The body is built from primitives like the biped kit, with the spine along the facing
direction (-Y). Each leg has four joints: upper (shoulder or hip), lower (elbow or knee),
meta (pastern or hock), and paw. Motion is generated here instead of retargeted from the
humanoid library:

  idle      breathing, a slow look around, and a lazy tail
  walk      four-beat walk with locked feet
  trot      two-beat diagonal trot with locked feet
  gallop    bounding gallop: hind legs together, then fore legs together
  bound     a hare's leaping run: a long, high flight between each push and landing
  swim      paddling at the surface, head up (the game sinks the sprite to its waterline)
  graze     head down to the grass, nibbling, with a swishing tail
  bite      crouch, leap well forward, and snap the jaw, then step back
  butt      lower the head, lunge a short way forward, and toss the head up (horned animals)
  rear      rear up on the hind legs roaring, then crash down swiping both forepaws (a bear)
  pounce    a cat's spring: crouch, a long high leap with the fore paws reaching, land biting
  charge    a gallop with the head carried low, horns or tusks first (a boar)
  tongue    a toad's: rear the front up, gape wide and hold it (the game draws the tongue)
  flinch    recoil from a hit
  collapse  fall onto one side and stay down

A dragon's (bodies with dragon_wings and a whip_tail, kit/quadruped/dragon.py):
  breathe   rear the head back, then gape and sweep the jaws from side to side (the game
            draws the fire)
  spin      crouch and coil for half the clip, then turn full circle with the tail flung out
  slam      rear up on the hind legs with the wings half open, then slam the forepaws down
  swipe     lunge behind a raised forepaw, claws out ahead of the body, raking down and across
  take_off  crouch, open the wings, and beat up to fly_height (plays in place)
  fly       wing beats at fly_height with the legs drawn up; moves at fly_speed
  land      come down from fly_height with the wings braking, and fold them
  strafe    in flight, the head down and the jaws gaping: a pass of fire over the ground
  fall      killed in the air: drop and roll onto one side

Distances (strides, lifts, the leap) are the wolf's, scaled by the body's leg length
(Animator.size, 1.0 for the wolf), and gait periods by its square root, so small animals take
short quick steps. A body can set motion_scale in bodies.toml to override it.

Locked feet travel backward at exactly the clip's speed by construction, so the sprite's
paws stay planted when the game moves it. Legs are solved with two-bone IK to an ankle
point above the paw; the meta segment then reaches the paw, which stays flat.
"""
import math

import bpy
from mathutils import Euler, Quaternion, Vector

from kit.avian.body import wing_rotations
from kit.motion import aim, bump, measure_slip, smooth
from kit.quadruped.body import (
    HEAD_PROFILES, LEGS, ankle_lift, forearm_set_back, head_surface, leg_offset, leg_sizes, neck_tilt,
)


# Grazing: the face points this far below straight ahead (90 is straight down), at the grass
# rather than hanging off the end of a lowered neck; and the neck turns down at most this far
# (a horse's neck is too short to reach the ground from standing).
GRAZE_AIM_DEG = 100
GRAZE_NECK_MOST_DEG = 80


class Pose:
    """One frame: the spine's place and tilt, the paws' targets, and the loose joints."""

    def __init__(self, body):
        self.location = Vector((0, 0, body["spine_height"]))
        self.pitch = self.roll = self.yaw = 0.0          # radians; pitch > 0 lowers the head end
        # A resting slope of the back (a hare's rump sits above its shoulders); motions add to it.
        self.pitch = math.radians(body.get("spine_pitch_deg", 0.0))
        self.paws = {}                                   # leg -> paw centre, or None for limp
        self.curl = {leg: 0.0 for leg in LEGS}           # paw flex during a swing
        self.neck = Euler((0, 0, 0))
        self.head = Euler((0, 0, 0))
        self.jaw = 0.0
        self.tail = Euler((0, 0, 0))
        self.limp = 0.0                                  # 0 = standing legs, 1 = relaxed
        self.wing_open = 0.0                             # dragon wings: 0 folded, 1 spread
        self.flap = 0.0                                  # degrees, up positive
        self.bend = 0.0                                  # extra hand flap, degrees
        self.tail_curl = 0.0                             # jointed tail: pitch at each joint, up positive
        self.tail_swing = 0.0                            # jointed tail: yaw at each joint
        self.tail_wave = 0.0                             # jointed tail: a wave down it, radians


class Animator:
    """Turns Pose objects into joint rotations. Has the same apply(local, hip) call as the
    humanoid Retargeter, so render_rigged.py can render either."""

    WOLF_LEGS = 1.2  # the wolf's front and rear leg lengths added together

    def __init__(self, joints, body):
        self.joints, self.body = joints, body
        legs = sum(body[f"{end}_{part}"] for end in ("front", "rear") for part in ("upper", "lower", "meta"))
        self.size = body.get("motion_scale", legs / self.WOLF_LEGS)
        animated = ["body", "neck", "head", "jaw", "tail_base"]
        animated += [f"{leg}_{part}" for leg in LEGS for part in ("upper", "lower", "meta", "paw")]
        self.wings = [s for s in "lr" if f"wing_{s}" in joints]
        animated += [f"wing_{s}{p}" for s in self.wings for p in ("", "_hand")]
        self.tail_joints = [f"tail_{i}" for i in range(1, 64) if f"tail_{i}" in joints]
        animated += self.tail_joints
        self.droop = joints["tail_1"].get("droop", 0.0) if self.tail_joints else 0.0
        # A tail that trails on the ground (beast_tail drag): it swishes, but is never lifted.
        self.drag = bool(joints["tail_base"].get("drag", 0))
        # A beaver's flat paddle: held out behind, and level however the body rocks.
        self.still = bool(joints["tail_base"].get("still", 0))
        for name in animated:  # the root keeps Euler rotation for the facing direction
            joints[name].rotation_mode = "QUATERNION"

    def home(self, leg):
        """Paw centre when standing, in the root frame."""
        top = leg_offset(self.body, leg)
        lift = ankle_lift(self.body, leg)
        back = forearm_set_back(self.body, leg)
        return Vector((top.x, top.y + lift.y * 0.5 + back, self.body["paw_radius"]))

    def tail_turn(self, pose):
        """The tail's root against the body: as the motion has it, but for the two kinds that
        are not waved about. (A sideways sweep seen from the side reads as up and down.)"""
        if self.still:
            return Euler((math.radians(self.body.get("spine_pitch_deg", 0.0)) - pose.pitch, 0, 0))
        return Euler((0, 0, pose.tail.z)) if self.drag else pose.tail

    def solve(self, pose):
        m = self.body
        spine = Euler((pose.pitch, pose.roll, pose.yaw), "XYZ").to_quaternion()
        local = {"body": spine,
                 "neck": pose.neck.to_quaternion(),
                 # head_pitch_deg: a horse or deer carries its long head nose-down at rest.
                 "head": Quaternion((1, 0, 0), math.radians(m.get("head_pitch_deg", 0)))
                 @ pose.head.to_quaternion(),
                 "jaw": Quaternion((1, 0, 0), pose.jaw),
                 "tail_base": self.tail_turn(pose).to_quaternion()}
        for side in self.wings:
            local[f"wing_{side}"], local[f"wing_{side}_hand"] = wing_rotations(side, pose.wing_open, pose.flap, pose.bend)
        n = len(self.tail_joints)
        for i, name in enumerate(self.tail_joints):
            k = (i + 1) / max(1, n)
            curl = pose.tail_curl - (self.droop if i == 0 else 0.0)
            swing = pose.tail_swing + pose.tail_wave * math.sin(math.pi * k * 1.5) * 0.5
            local[name] = Euler((curl, 0, swing)).to_quaternion()
        flat = Euler((0, 0, pose.yaw)).to_quaternion()
        for leg in LEGS:
            upper_len, lower_len, meta_len = leg_sizes(m, leg)
            front = leg.startswith("front")
            target = pose.paws.get(leg)
            relaxed = self.relaxed(leg)
            if target is None:
                local.update(relaxed)
                continue
            top = pose.location + spine @ leg_offset(m, leg)
            ankle = target + flat @ ankle_lift(m, leg)
            span = ankle - top
            reach = upper_len + lower_len - 1e-4
            distance = min(span.length, reach)
            span = span.normalized()
            cos_upper = (upper_len ** 2 + distance ** 2 - lower_len ** 2) / (2 * upper_len * distance)
            bend = math.acos(max(-1.0, min(1.0, cos_upper)))
            side_axis = spine @ Vector((1, 0, 0))
            # Front elbows point back (+Y); rear knees point forward.
            upper_dir = Quaternion(side_axis, bend if front else -bend) @ span
            knee = top + upper_dir * upper_len
            ankle = top + span * distance
            lower_dir = (ankle - knee).normalized()
            meta_dir = (target - ankle).normalized()
            q_upper = aim(spine.inverted() @ upper_dir)
            world_upper = spine @ q_upper
            q_lower = aim(world_upper.inverted() @ lower_dir)
            world_lower = world_upper @ q_lower
            q_meta = aim(world_lower.inverted() @ meta_dir)
            world_meta = world_lower @ q_meta
            paw_world = flat @ Quaternion((1, 0, 0), pose.curl[leg])
            q_paw = world_meta.inverted() @ paw_world
            standing = {f"{leg}_upper": q_upper, f"{leg}_lower": q_lower,
                        f"{leg}_meta": q_meta, f"{leg}_paw": q_paw}
            for name, rotation in standing.items():
                local[name] = rotation.slerp(relaxed[name], pose.limp) if pose.limp else rotation
        return local, pose.location.copy()

    def relaxed(self, leg):
        """A loose, slightly folded leg for lying down."""
        front = leg.startswith("front")
        sign = 1 if front else -1
        return {f"{leg}_upper": Quaternion((1, 0, 0), math.radians(-45 * sign)),
                f"{leg}_lower": Quaternion((1, 0, 0), math.radians(75 * sign)),
                f"{leg}_meta": Quaternion((1, 0, 0), math.radians(-45 * sign)),
                f"{leg}_paw": Quaternion((1, 0, 0), math.radians(-50))}

    def apply(self, local, hip):
        for name, value in local.items():
            rotation, scale = value if isinstance(value, tuple) else (value, None)
            self.joints[name].rotation_quaternion = rotation
            if scale is not None:  # a folded wing's hand is scaled short
                self.joints[name].scale = (scale, 1, 1)
        self.joints["body"].location = hip
        bpy.context.view_layer.update()

    # ----- motions -----------------------------------------------------------
    def clip(self, motion, count, loop):
        maker = getattr(self, f"motion_{motion}")
        period, speed, make = maker()
        poses, chest = [], []
        for index in range(count):
            phase = index / count if loop else index / max(1, count - 1)
            pose = make(phase)
            poses.append(self.solve(pose))
            chest.append(pose.location.z)
        slip = 0.0
        if speed and motion not in ("swim", "fly"):  # a swimmer paddles, a flyer is aloft: no paw is planted
            def tips():
                return {leg: self.joints[f"{leg}_paw"].matrix_world.translation.copy() for leg in LEGS}
            slip = measure_slip(self, poses, tips, speed * period / count)
        if not loop:  # one-shots spend the whole duration across the frames shown
            period = period * count / max(1, count - 1)
        return {"poses": poses, "ground": 0.0, "chest": chest, "duration": period,
                "speed": speed, "slip": slip, "floor_error": 0.0, "max_hip_drop": 0.0,
                "stance": 0.0}

    def reach(self, pose):
        """How far the most stretched planted leg reaches, as a share of its length (1.0 is
        straight: any further and the IK clamps, so the paw slides)."""
        m = self.body
        spine = Euler((pose.pitch, pose.roll, pose.yaw), "XYZ").to_quaternion()
        flat = Euler((0, 0, pose.yaw)).to_quaternion()
        worst = 0.0
        for leg, target in pose.paws.items():
            if target is None:
                continue
            upper_len, lower_len, _ = leg_sizes(m, leg)
            top = pose.location + spine @ leg_offset(m, leg)
            ankle = target + flat @ ankle_lift(m, leg)
            worst = max(worst, (ankle - top).length / (upper_len + lower_len))
        return worst

    def fit_stride(self, build, stride):
        """Shorten a gait's stride until no planted leg is stretched past straight. Long
        straight-legged bodies (horses, cattle) need this; the wolf's stride is unchanged."""
        for _ in range(40):
            speed, make = build(stride)
            if max(self.reach(make(i / 64)) for i in range(64)) <= 0.999:
                break
            stride *= 0.96
        return speed, make

    def gait(self, period, stride, duty, offsets, lift, bob, sway):
        """A looping gait. offsets: the phase at which each paw lands."""
        k = self.size
        period, stride, lift, bob = period * math.sqrt(k), stride * k, lift * k, bob * k

        def build(stride):
            speed = stride / (duty * period)

            def make(phase):
                pose = Pose(self.body)
                pose.location.z += bob * math.cos(4 * math.pi * phase)
                pose.pitch += math.radians(1.2) * math.sin(2 * math.pi * phase)
                for leg in LEGS:
                    local = (phase - offsets[leg]) % 1.0
                    home = self.home(leg)
                    if local < duty:  # planted: slides back at exactly the body speed
                        y = home.y - stride / 2 + stride * local / duty
                        pose.paws[leg] = Vector((home.x, y, home.z))
                    else:
                        s = (local - duty) / (1 - duty)
                        y = home.y + stride / 2 - stride * smooth(s)
                        z = home.z + lift * math.sin(math.pi * s)
                        pose.paws[leg] = Vector((home.x, y, z))
                        pose.curl[leg] = math.radians(35) * math.sin(math.pi * s)
                pose.neck = Euler((math.radians(-3 + 3 * math.cos(4 * math.pi * phase)), 0, 0))
                pose.tail = Euler((math.radians(4), 0, math.radians(sway) * math.sin(2 * math.pi * phase)))
                return pose
            return speed, make

        speed, make = self.fit_stride(build, stride)
        return period, speed, make

    def motion_walk(self):
        offsets = {"rear_l": 0.0, "front_l": 0.25, "rear_r": 0.5, "front_r": 0.75}
        return self.gait(1.0, 0.36, 0.64, offsets, 0.07, 0.008, 10)

    def motion_trot(self):
        offsets = {"rear_l": 0.0, "front_r": 0.0, "rear_r": 0.5, "front_l": 0.5}
        return self.gait(0.56, 0.42, 0.46, offsets, 0.1, 0.018, 16)

    def motion_idle(self):
        def make(phase):
            pose = Pose(self.body)
            wave = math.sin(2 * math.pi * phase)
            pose.location.z += 0.006 * self.size * wave
            pose.paws = {leg: self.home(leg) for leg in LEGS}
            pose.neck = Euler((math.radians(2 * wave), 0, 0))
            pose.head = Euler((0, 0, math.radians(14) * math.sin(2 * math.pi * phase + 0.6)))
            pose.tail = Euler((math.radians(-6), 0, math.radians(9) * math.sin(2 * math.pi * phase)))
            return pose
        return 2.4, 0.0, make

    def motion_gallop(self):
        """A bounding gallop: both hind paws strike together and push the body forward
        through the air, both fore paws catch it together, and the legs gather under it for
        the next push. The spine rocks nose-up as the hind legs drive, nose-down as the fore
        legs land. A body with gallop = "rotary" (a horse) gallops instead."""
        if self.body.get("gallop") == "rotary":
            return self.rotary_gallop()
        k = self.size
        period, stride, duty = 0.5 * math.sqrt(k), 0.4 * k, 0.28
        # The spine's rock lifts the shoulders by about half_length * pitch, so a long body on
        # short legs rocks less (1.0 for the wolf).
        rock = min(1.0, k * 0.34 / self.body["body_half_length"])

        def build(stride):
            speed = stride / (duty * period)
            lands = {"rear_l": 0.0, "rear_r": 0.0, "front_l": 0.42, "front_r": 0.42}

            def make(phase):
                pose = Pose(self.body)
                pose.location.z += k * (-0.03 - 0.025 * math.cos(4 * math.pi * (phase - 0.14)))
                pose.pitch += math.radians(7) * rock * math.cos(2 * math.pi * (phase - 0.18))
                for leg in LEGS:
                    front = leg.startswith("front")
                    local = (phase - lands[leg]) % 1.0
                    home = self.home(leg)
                    if local < duty:  # planted: slides back at exactly the body speed
                        y = home.y - stride / 2 + stride * local / duty
                        pose.paws[leg] = Vector((home.x, y, home.z))
                        continue
                    s = (local - duty) / (1 - duty)
                    # Fore legs swing forward early and reach; hind legs tuck up under the belly.
                    swing = smooth(min(1.0, s * 1.4)) if front else smooth(s)
                    y = home.y + stride / 2 - stride * swing
                    z = home.z + k * (0.14 if front else 0.12) * math.sin(math.pi * s)
                    pose.paws[leg] = Vector((home.x, y, z))
                    pose.curl[leg] = math.radians(50 if front else 40) * math.sin(math.pi * s)
                stretch = math.cos(2 * math.pi * (phase - 0.35))  # reaching out in the long flight
                pose.neck = Euler((math.radians(-8 - 6 * stretch), 0, 0))
                pose.head = Euler((math.radians(4 * stretch), 0, 0))
                pose.tail = Euler((math.radians(8 + 8 * math.sin(2 * math.pi * phase)), 0, 0))
                return pose
            return speed, make

        speed, make = self.fit_stride(build, stride)
        return period, speed, make

    def rotary_gallop(self):
        """A horse's gallop: four beats, each hoof landing on its own (hind, hind, fore, fore,
        about a seventh of the stride apart: more than one frame of eight), and one moment
        of flight a stride (centred on phase 0.5, where the rider sheet's `bob` peaks). The
        back stays nearly level: it rises once a stride and rocks only a few degrees, so a
        rider sits it. The period is the bounding gallop's, but the body sinks lower and each
        paw is down for less of the stride, so straight horse legs can reach far fore and aft:
        long strides, about twice the bounding gallop's ground a stride."""
        k = self.size
        period, stride, duty = 0.5 * math.sqrt(k), 0.45 * k, 0.24
        lands = {"rear_l": 0.64, "rear_r": 0.78, "front_l": 0.94, "front_r": 0.08}

        def build(stride):
            speed = stride / (duty * period)

            def make(phase):
                pose = Pose(self.body)
                pose.location.z += k * (-0.07 + 0.012 * math.cos(2 * math.pi * (phase - 0.5)))
                # Nose up as the hind legs drive, down as the fore legs take the weight.
                pose.pitch += math.radians(2.5) * math.cos(2 * math.pi * (phase - 0.85))
                for leg in LEGS:
                    front = leg.startswith("front")
                    local = (phase - lands[leg]) % 1.0
                    home = self.home(leg)
                    if local < duty:  # planted: slides back at exactly the body speed
                        y = home.y - stride / 2 + stride * local / duty
                        pose.paws[leg] = Vector((home.x, y, home.z))
                        continue
                    s = (local - duty) / (1 - duty)
                    swing = smooth(min(1.0, s * 1.3)) if front else smooth(s)
                    y = home.y + stride / 2 - stride * swing
                    # Reach: a fore leg stretches out ahead before it lands, a hind leg kicks
                    # out behind after it pushes off.
                    arc = math.sin(math.pi * s)
                    y += -0.18 * k * arc * s if front else 0.18 * k * arc * (1 - s)
                    z = home.z + k * (0.15 if front else 0.12) * arc
                    pose.paws[leg] = Vector((home.x, y, z))
                    pose.curl[leg] = math.radians(50 if front else 40) * math.sin(math.pi * s)
                # The head and neck nod with the stride, against the rock, as a horse balances.
                nod = math.cos(2 * math.pi * (phase - 0.35))
                pose.neck = Euler((math.radians(-8 - 3 * nod), 0, 0))
                pose.head = Euler((math.radians(2 * nod), 0, 0))
                pose.tail = Euler((math.radians(10 + 4 * math.sin(2 * math.pi * phase)), 0, 0))
                return pose
            return speed, make

        speed, make = self.fit_stride(build, stride)
        return period, speed, make

    def motion_bite(self):
        """Crouch, leap forward with both fore paws reaching out, snap at the end of the leap,
        then step back to the start, since an attack plays in place."""
        k = self.size
        reach = 0.42 * k  # how far the body travels forward

        def make(t):
            pose = Pose(self.body)
            crouch = bump(t, 0.0, 0.22, 0.34)
            leap = smooth((t - 0.22) / 0.2) * (1 - smooth((t - 0.62) / 0.33))
            air = bump(t, 0.24, 0.33, 0.44)
            strike = bump(t, 0.34, 0.47, 0.7)
            pose.location += Vector((0, 0.07 * k * crouch - reach * leap,
                                     k * (-0.09 * crouch + 0.09 * air - 0.03 * leap * (1 - air))))
            pose.pitch += math.radians(-8 * crouch + 10 * air - 6 * strike)
            back = smooth((t - 0.62) / 0.3)
            for leg in LEGS:
                home = self.home(leg)
                if leg.startswith("front"):  # leap out and land well ahead
                    out = smooth((t - 0.26) / 0.16)
                    lift = 0.16 * k * math.sin(math.pi * min(1.0, max(0.0, (t - 0.26) / 0.16)))
                    ahead = reach + 0.05 * k
                else:  # push off, then hop after the body
                    out = smooth((t - 0.32) / 0.16)
                    lift = 0.08 * k * math.sin(math.pi * min(1.0, max(0.0, (t - 0.32) / 0.16)))
                    ahead = reach * 0.8
                lift += 0.05 * k * math.sin(math.pi * back)
                pose.paws[leg] = Vector((home.x, home.y - ahead * out * (1 - back), home.z + lift))
                pose.curl[leg] = math.radians(40) * (lift > 0.01 * k)
            pose.neck = Euler((math.radians(-18 * strike + 8 * crouch), 0, 0))
            pose.head = Euler((math.radians(-10 * strike), 0, 0))
            pose.jaw = math.radians(38) * bump(t, 0.3, 0.44, 0.58)
            pose.tail = Euler((math.radians(15 * air + 8 * leap), 0, 0))
            return pose
        return 1.1, 0.0, make

    def motion_rear(self):
        """Rear up on the hind legs with the forepaws raised and the jaws open, then crash
        down, swiping both forepaws to the ground ahead, and settle back. The hind paws stay
        planted: the body pivots about the hips."""
        k, m = self.size, self.body
        half = m["body_half_length"]

        def make(t):
            pose = Pose(m)
            up = smooth(t / 0.36) * (1 - smooth((t - 0.48) / 0.14))
            slam = bump(t, 0.5, 0.62, 0.9)
            theta = math.radians(58) * up
            pose.pitch += -theta + math.radians(7) * slam
            pose.location += Vector((0, half * (1 - math.cos(theta)), half * math.sin(theta) - 0.04 * k * slam))
            shoulder = Vector((0, pose.location.y - half * math.cos(theta), pose.location.z + half * math.sin(theta)))
            reach = 0.32 * k * slam
            for leg in LEGS:
                home = self.home(leg)
                if leg.startswith("front"):
                    planted = Vector((home.x, home.y - reach, home.z))
                    raised = Vector((home.x * 1.3, shoulder.y - 0.22 * k, max(home.z, shoulder.z - 0.32 * k)))
                    pose.paws[leg] = planted.lerp(raised, up)
                    pose.curl[leg] = math.radians(50) * up
                else:
                    pose.paws[leg] = home
            pose.neck = Euler((math.radians(-22 * up + 14 * slam), 0, 0))
            pose.head = Euler((math.radians(-12 * up + 8 * slam), 0, 0))
            pose.jaw = math.radians(40) * bump(t, 0.15, 0.32, 0.55)
            pose.tail = Euler((math.radians(-10 * up), 0, 0))
            return pose
        return 1.4 * math.sqrt(k), 0.0, make

    def motion_pounce(self):
        """A cat's pounce: sink low with the hind feet treading, spring up and out with the
        fore paws reaching far ahead and the hind legs trailing, come down on the fore paws
        with the jaws open, then gather. The clip plays in place; the game carries the body
        along its aim while it is in the air (from about 0.28 of the clip until it lands)."""
        k, m = self.size, self.body
        height = 0.32 * k  # how high the spine rises at the top of the leap

        def make(t):
            pose = Pose(m)
            crouch = bump(t, 0.0, 0.24, 0.33)
            air = bump(t, 0.28, 0.45, 0.64)
            stretch = bump(t, 0.3, 0.42, 0.6)        # legs flung fore and aft
            land = bump(t, 0.58, 0.66, 0.86)         # the impact and the bite
            tread = math.sin(2 * math.pi * t * 10) * bump(t, 0.06, 0.16, 0.26)
            pose.location += Vector((0, 0.06 * k * crouch,
                                     k * (-0.12 * crouch - 0.07 * land) + height * air))
            pose.pitch += math.radians(4 * crouch - 12 * bump(t, 0.26, 0.34, 0.44) + 10 * bump(t, 0.44, 0.56, 0.7))
            for leg in LEGS:
                home = self.home(leg)
                front = leg.startswith("front")
                if front:
                    ahead = 0.34 * k * stretch + 0.1 * k * land
                    lift = height * air * 0.75 + 0.08 * k * stretch
                    pose.paws[leg] = Vector((home.x * (1 + 0.4 * stretch), home.y - ahead, home.z + lift))
                    pose.curl[leg] = math.radians(-20) * stretch
                else:
                    behind = 0.3 * k * stretch
                    lift = height * air * 0.55
                    side = 1 if leg.endswith("l") else -1
                    pose.paws[leg] = Vector((home.x, home.y + behind, home.z + lift + 0.012 * k * tread * side))
                    pose.curl[leg] = math.radians(60) * stretch
            pose.neck = Euler((math.radians(10 * crouch - 10 * air - 14 * land), 0, 0))
            pose.head = Euler((math.radians(-6 * crouch - 12 * land), 0, 0))
            pose.jaw = math.radians(42) * bump(t, 0.42, 0.6, 0.78)
            pose.tail = Euler((math.radians(-10 * crouch + 14 * air), 0, math.radians(18) * tread))
            return pose
        return 1.3 * math.sqrt(k), 0.0, make

    def motion_charge(self):
        """A charge: the gallop with the head carried low and forward, horns or tusks first,
        and the tail up. A loop; the game drives it straight along its line at a run."""
        period, speed, gallop = self.motion_gallop()
        down = min(math.radians(40), self.nose_drop(10, self.body["spine_height"] * 0.6))

        def make(phase):
            pose = gallop(phase)
            pose.neck = Euler((down + pose.neck.x * 0.4, 0, 0))
            pose.head = Euler((math.radians(12), 0, 0))
            pose.tail = Euler((math.radians(30), 0, 0))
            return pose
        return period, speed, make

    def motion_tongue(self):
        """A toad's tongue: rise on the forelegs, throw the head up and forward and gape wide
        while the tongue is out (the game draws the tongue itself, from about 0.3 to 0.7 of the
        clip, since it reaches further than the cell), then snap shut and settle."""
        k, m = self.size, self.body

        def make(t):
            pose = Pose(m)
            rise = bump(t, 0.05, 0.28, 0.85)
            gape = bump(t, 0.2, 0.32, 0.74)
            snap = bump(t, 0.7, 0.76, 0.9)
            pose.location += Vector((0, -0.04 * k * rise, 0.05 * k * rise))
            pose.pitch += math.radians(-10 * rise + 4 * snap)
            pose.paws = {leg: self.home(leg) for leg in LEGS}
            pose.neck = Euler((math.radians(-8 * gape), 0, 0))
            pose.head = Euler((math.radians(-14 * gape + 6 * snap), 0, 0))
            pose.jaw = math.radians(55) * gape
            return pose
        return 1.0 * math.sqrt(k), 0.0, make

    def motion_flinch(self):
        def make(t):
            pose = Pose(self.body)
            hit = bump(t, 0.0, 0.25, 1.0)
            pose.location += Vector((0, 0.06 * hit, -0.035 * hit)) * self.size
            pose.roll = math.radians(5 * hit)
            pose.paws = {leg: self.home(leg) for leg in LEGS}
            pose.neck = Euler((math.radians(16 * hit), 0, math.radians(10 * hit)))
            pose.head = Euler((math.radians(10 * hit), 0, 0))
            pose.jaw = math.radians(14) * hit
            pose.tail = Euler((math.radians(-30 * hit), 0, 0))
            return pose
        return 0.45, 0.0, make

    def motion_collapse(self):
        m = self.body

        def make(t):
            pose = Pose(self.body)
            buckle = smooth(t / 0.35)
            fall = smooth((t - 0.2) / 0.55)
            pose.paws = {leg: self.home(leg) for leg in LEGS}
            pose.location.z = m["spine_height"] - 0.18 * self.size * buckle
            pose.pitch += math.radians(-8 * buckle * (1 - fall))
            # Roll onto the side: the spine ends at about the chest's width above the floor.
            pose.roll = math.radians(82) * fall
            lying = m["chest_radius"] * 1.2
            pose.location.z = pose.location.z * (1 - fall) + lying * fall
            pose.location.x = -0.06 * self.size * fall
            pose.limp = fall
            if fall > 0:
                pose.paws = {leg: (self.home(leg) if fall < 0.5 else None) for leg in LEGS}
                if fall >= 0.5:
                    pose.limp = 1.0
            pose.neck = Euler((math.radians(-25 * fall + 10 * buckle * (1 - fall)), 0, 0))
            pose.head = Euler((math.radians(-15 * fall), 0, 0))
            pose.jaw = math.radians(12) * fall
            pose.tail = Euler((math.radians(-20 * fall), 0, 0))
            return pose
        return 1.6, 0.0, make

    def nose_drop(self, head_deg, nose_z, aim_deg=None, most_deg=110):
        """The neck angle that brings the snout tip down to nose_z with the head tipped a
        further head_deg, found by halving (the neck rises 48 degrees from upright). With
        aim_deg the head instead points that far below straight ahead whatever the neck's
        angle (90 is straight down). most_deg caps the neck's turn, for a neck too short to
        reach."""
        m = self.body
        hr, snout = m["head_radius"], m["snout_length"]
        base_z = m["spine_height"] + m.get("neck_lift", 0.05)
        tilt, length = neck_tilt(m), m["neck_length"]
        tip_y, tip_z = -(hr * 0.55 + snout), -0.015
        if m.get("head_style") in HEAD_PROFILES:
            tip_y, tip_z, _, _ = head_surface(None, m).section(1.0)
        reach = Vector((0, -math.sin(tilt), math.cos(tilt))) * length

        def height(angle):  # positive angles turn the neck and head down
            head = Quaternion((1, 0, 0), angle) @ reach
            if aim_deg is None:
                turn = angle + math.radians(head_deg + m.get("head_pitch_deg", 0))
            else:
                turn = math.radians(aim_deg)
            return base_z + head.z + tip_y * math.sin(turn) + tip_z * math.cos(turn)
        low, high = 0.0, math.radians(most_deg)
        if height(high) > nose_z:
            return high
        for _ in range(30):
            mid = (low + high) / 2
            low, high = (mid, high) if height(mid) > nose_z else (low, mid)
        return (low + high) / 2

    def motion_graze(self):
        """Head down in the grass: a few nibbles with the jaw, the head shifting a little
        from side to side, and a lazy swishing tail."""
        m = self.body
        down = self.nose_drop(0, m["paw_radius"] * 0.8, aim_deg=GRAZE_AIM_DEG, most_deg=GRAZE_NECK_MOST_DEG)
        # Whatever the neck's angle, the face points at the grass.
        head = math.radians(GRAZE_AIM_DEG - m.get("head_pitch_deg", 0)) - down

        def make(phase):
            pose = Pose(self.body)
            wave = math.sin(2 * math.pi * phase)
            pose.location.z -= 0.01 * self.size
            pose.pitch += math.radians(-2)
            pose.paws = {leg: self.home(leg) for leg in LEGS}
            nibble = abs(math.sin(4 * math.pi * phase))
            pose.neck = Euler((down - math.radians(3) * nibble, 0, math.radians(6) * wave))
            pose.head = Euler((head, 0, math.radians(-4) * wave))
            pose.jaw = math.radians(14) * nibble
            pose.tail = Euler((math.radians(-4), 0, math.radians(18) * math.sin(2 * math.pi * phase + 1)))
            return pose
        return 2.4, 0.0, make

    def motion_butt(self):
        """Drop the head with the horns forward, lunge a short way, toss the head up at the
        end of the lunge, then step back, since an attack plays in place."""
        k = self.size
        reach = 0.28 * k
        down = min(math.radians(55), self.nose_drop(10, self.body["spine_height"] * 0.55))

        def make(t):
            pose = Pose(self.body)
            lower = smooth(t / 0.3) * (1 - smooth((t - 0.5) / 0.2))
            lunge = smooth((t - 0.25) / 0.2) * (1 - smooth((t - 0.6) / 0.35))
            toss = bump(t, 0.4, 0.5, 0.75)
            pose.location += Vector((0, 0.05 * k * lower * (1 - lunge) - reach * lunge, -0.04 * k * lower))
            pose.pitch += math.radians(-5 * lower + 6 * toss)
            back = smooth((t - 0.6) / 0.3)
            for leg in LEGS:
                home = self.home(leg)
                front = leg.startswith("front")
                start, ahead = (0.25, reach) if front else (0.33, reach * 0.9)
                out = smooth((t - start) / 0.15)
                lift = 0.06 * k * math.sin(math.pi * min(1.0, max(0.0, (t - start) / 0.15)))
                lift += 0.04 * k * math.sin(math.pi * back)
                pose.paws[leg] = Vector((home.x, home.y - ahead * out * (1 - back), home.z + lift))
                pose.curl[leg] = math.radians(35) * (lift > 0.01 * k)
            pose.neck = Euler((down * lower - math.radians(25) * toss, 0, 0))
            pose.head = Euler((math.radians(15) * lower - math.radians(20) * toss, 0, 0))
            pose.tail = Euler((math.radians(12 * lunge), 0, 0))
            return pose
        return 1.0, 0.0, make

    def motion_bound(self):
        """A hare's run: the long hind legs drive together and throw the body into a high,
        long flight; the fore paws land one after the other and the hind feet swing past
        them to land ahead, ready for the next leap. The back arches as the legs gather and
        stretches out in the air. Each leap covers several body lengths."""
        return self.leap(period=0.62, stride=0.5, duty=0.15, height=0.4, tilt=1.0)

    def motion_spring(self):
        """A deer's bounding run: the hind legs drive together and throw the body into a long,
        low flight, the fore paws catch it one after the other, and the hind legs swing
        through to push again. Fewer, longer strides than the gallop, so it covers ground
        without bouncing in place."""
        return self.leap(period=0.72, stride=0.6, duty=0.16, height=0.14, tilt=0.9, crouch=0.06)

    def motion_hop(self):
        """A hare's unhurried walk: small hops, the hind feet pushing together and the fore
        paws catching it, each covering about a body length."""
        return self.leap(period=0.9, stride=0.2, duty=0.2, height=0.12, tilt=0.5)

    def leap(self, period, stride, duty, height, tilt, crouch=0.0):
        """Leaping gait (bound, hop): hind paws push off together, the body flies with no paw
        on the ground, the fore paws land one after the other, then the hind paws swing past
        them. The body is only lifted while every paw is in the air, so no planted leg is
        stretched and the stride (and with it the distance per leap) stays long. crouch
        lowers the body throughout (in wolf-sized metres), giving long straight legs the slack
        to reach far fore and aft."""
        k = self.size
        period, stride = period * math.sqrt(k), stride * k
        rear_off, front_off = 0.0, 0.5
        lands = {"rear_l": rear_off, "rear_r": rear_off + 0.02,
                 "front_l": front_off, "front_r": front_off + 0.05}
        # In the air from the moment the second hind paw lifts to the first fore paw landing.
        up, down = rear_off + 0.02 + duty, front_off

        def build(stride):
            speed = stride / (duty * period)

            def make(phase):
                pose = Pose(self.body)
                flight = math.sin(math.pi * (phase - up) / (down - up)) if up < phase < down else 0.0
                gather = bump(phase, down + duty + 0.04, 0.88, 1.0)  # legs bunched under, back arched
                pose.location.z += k * (height * flight - 0.05 * tilt * gather - crouch)
                # Nose up as the hind legs push, nose down onto the fore paws.
                pose.pitch += math.radians(tilt * (-14 * bump(phase, 0.0, up, (up + down) / 2)
                                                   + 16 * bump(phase, (up + down) / 2, down, down + duty)))
                for leg in LEGS:
                    front = leg.startswith("front")
                    local = (phase - lands[leg]) % 1.0
                    home = self.home(leg)
                    if local < duty:
                        y = home.y - stride / 2 + stride * local / duty
                        pose.paws[leg] = Vector((home.x, y, home.z))
                        continue
                    s = (local - duty) / (1 - duty)
                    swing = smooth(min(1.0, s * (1.3 if front else 1.1)))
                    y = home.y + stride / 2 - stride * swing
                    # Paws tuck up under the body in flight (lifted with it), then reach down.
                    z = home.z + k * (0.12 if front else 0.24) * tilt * math.sin(math.pi * s)
                    pose.paws[leg] = Vector((home.x, y, z + k * height * flight * 0.8))
                    pose.curl[leg] = math.radians(55) * math.sin(math.pi * s)
                pose.neck = Euler((math.radians(-6 - 8 * flight * tilt + 6 * gather), 0, 0))
                pose.tail = Euler((math.radians(-20 * flight * tilt), 0, 0))
                return pose
            return speed, make

        speed, make = self.fit_stride(build, stride)
        return period, speed, make

    def motion_swim(self):
        """Paddling at the surface: the legs reach and pull in turn below the body, the head
        is held up and level, and the tail sweeps from side to side. The body stays at its
        standing height: the game draws a swimmer sunk to its waterline (float_depth), so
        the legs are under water. Moves at the body's swim_speed."""
        k = self.size
        speed = self.body.get("swim_speed", 0.6)
        offsets = {"front_l": 0.0, "rear_r": 0.25, "front_r": 0.5, "rear_l": 0.75}

        def make(phase):
            pose = Pose(self.body)
            pose.location.z += 0.008 * k * math.sin(4 * math.pi * phase)
            pose.pitch += math.radians(-4)
            for leg, off in offsets.items():
                home = self.home(leg)
                a = 2 * math.pi * (phase + off)
                reach = 0.16 * k
                pose.paws[leg] = Vector((home.x, home.y + reach * math.sin(a), home.z + 0.05 * k + 0.05 * k * math.cos(a)))
                pose.curl[leg] = math.radians(30) * max(0.0, math.cos(a))
            pose.neck = Euler((math.radians(-14), 0, 0))
            pose.head = Euler((math.radians(10), 0, 0))
            pose.tail = Euler((math.radians(-6), 0, math.radians(18) * math.sin(2 * math.pi * phase)))
            return pose
        return 0.9, speed, make


    # ----- a dragon's ---------------------------------------------------------------
    def beat(self, pose, phase, beats=1):
        """Wing beats: a strong downstroke, a folding upstroke."""
        wave = math.sin(2 * math.pi * phase * beats)
        pose.wing_open = 1.0
        pose.flap = 12 + 42 * wave
        pose.bend = -22 * math.cos(2 * math.pi * phase * beats)

    def aloft(self, pose, phase, height_share=1.0):
        """In the air: up at fly_height, legs drawn up, the tail streaming."""
        m, k = self.body, self.size
        pose.location.z += m["fly_height"] * height_share
        # The legs drawn up: forepaws tucked back under the chest, hind legs trailing.
        pose.paws = {}
        for leg in LEGS:
            upper, lower, meta = leg_sizes(m, leg)
            reach = upper + lower
            top = pose.location + leg_offset(m, leg)
            back, down = (0.45, 0.55) if leg.startswith("front") else (0.75, 0.3)
            pose.paws[leg] = top + Vector((0, reach * back, -reach * down - meta))
            pose.curl[leg] = math.radians(60)
        pose.limp = 0.0
        pose.neck = Euler((math.radians(22), 0, 0))
        pose.head = Euler((math.radians(-18), 0, 0))
        pose.tail_curl = math.radians(1.5)
        pose.tail_wave = math.radians(14) * math.sin(2 * math.pi * phase)

    def motion_fly(self):
        m, k = self.body, self.size

        def make(phase):
            pose = Pose(m)
            self.aloft(pose, phase)
            self.beat(pose, phase)
            pose.location.z += 0.05 * k * math.sin(2 * math.pi * phase - 1.2)
            pose.pitch += math.radians(-4)
            return pose
        return 1.1 * math.sqrt(k), m.get("fly_speed", 6.0), make

    def motion_take_off(self):
        m, k = self.body, self.size

        def make(t):
            pose = Pose(m)
            crouch = bump(t, 0.0, 0.16, 0.28)
            rise = smooth((t - 0.2) / 0.8)
            pose.location.z += -0.12 * k * crouch
            pose.wing_open = smooth((t - 0.04) / 0.18)
            self.beat(pose, t, beats=2)
            pose.wing_open = smooth((t - 0.04) / 0.18)
            pose.flap = pose.flap * pose.wing_open + 70 * (1 - pose.wing_open) * smooth(t / 0.1)
            if rise < 0.04:
                pose.paws = {leg: self.home(leg) for leg in LEGS}
            else:
                self.aloft(pose, t, rise)
            pose.pitch += math.radians(-12 * bump(t, 0.1, 0.35, 0.8))
            return pose
        return 1.4 * math.sqrt(k), 0.0, make

    def motion_land(self):
        m, k = self.body, self.size

        def make(t):
            pose = Pose(m)
            down = smooth(t / 0.72)
            flare = bump(t, 0.3, 0.6, 0.85)
            touched = t >= 0.7
            self.beat(pose, t, beats=2)
            pose.flap = pose.flap * (1 - flare) + 60 * flare
            pose.wing_open = 1 - smooth((t - 0.78) / 0.22)
            if touched:
                pose.paws = {leg: self.home(leg) for leg in LEGS}
                pose.location.z -= 0.1 * k * bump(t, 0.68, 0.76, 0.95)
            else:
                self.aloft(pose, t, 1 - down)
                self.beat(pose, t, beats=2)
                pose.flap = pose.flap * (1 - flare) + 60 * flare
            pose.pitch += math.radians(-16 * flare)
            return pose
        return 1.4 * math.sqrt(k), 0.0, make

    def motion_fall(self):
        m, k = self.body, self.size

        def make(t):
            pose = Pose(m)
            drop = smooth(t / 0.6) ** 1.4
            fall = smooth((t - 0.45) / 0.35)
            pose.location.z += m["fly_height"] * (1 - drop)
            pose.location.z -= (m["spine_height"] - m["chest_radius"] * 0.95) * fall
            pose.paws = {}
            pose.limp = 1.0
            pose.roll = math.radians(75) * fall
            tumble = 1 - smooth((t - 0.5) / 0.2)
            pose.wing_open = 0.4 + 0.5 * tumble
            pose.flap = 30 * math.sin(5 * math.pi * t) * tumble - 10 * fall
            pose.neck = Euler((math.radians(40 * fall), 0, 0))
            pose.tail_curl = math.radians(-2 * fall)
            pose.tail_wave = math.radians(20) * tumble * math.sin(4 * math.pi * t)
            return pose
        return 1.4 * math.sqrt(k), 0.0, make

    def gape_sweep(self, pose, u, sweep_deg=26):
        """The jaws open and swept from side to side over u (0 to 1), the fire's pass."""
        pose.jaw = math.radians(48) * bump(u, 0.0, 0.08, 1.0) ** 0.3 if 0 < u < 1 else 0.0
        pose.head = Euler((pose.head.x, 0, math.radians(sweep_deg) * math.sin(2 * math.pi * u)))
        pose.neck = Euler((pose.neck.x, 0, math.radians(sweep_deg * 0.6) * math.sin(2 * math.pi * u)))

    def motion_breathe(self):
        """Rear the head back (the ember glow shows), then gape and sweep the fire across."""
        m, k = self.body, self.size

        def make(t):
            pose = Pose(m)
            pose.paws = {leg: self.home(leg) for leg in LEGS}
            draw = bump(t, 0.0, 0.2, 0.3)
            breath = (t - 0.26) / 0.66
            pose.pitch += math.radians(-7 * draw + 4 * bump(t, 0.26, 0.4, 0.95))
            pose.neck = Euler((math.radians(-26 * draw + 14 * bump(t, 0.24, 0.34, 0.95)), 0, 0))
            pose.head = Euler((math.radians(-14 * draw + 6 * bump(t, 0.24, 0.34, 0.95)), 0, 0))
            pose.jaw = math.radians(8) * draw
            if 0 < breath < 1:
                self.gape_sweep(pose, breath)
            pose.wing_open = 0.12 * draw
            pose.tail_wave = math.radians(10) * math.sin(2 * math.pi * t)
            return pose
        return 3.0 * math.sqrt(k / 2.3), 0.0, make

    def motion_strafe(self):
        """A pass of fire from the air: the head thrust down, the jaws gaping, sweeping."""
        m, k = self.body, self.size

        def make(t):
            pose = Pose(m)
            self.aloft(pose, t, 0.85)
            self.beat(pose, t, beats=2)
            pose.flap = pose.flap * 0.6 + 12
            pose.neck = Euler((math.radians(22 + 24 * bump(t, 0.0, 0.15, 1.0)), 0, 0))
            pose.head = Euler((math.radians(-10), 0, 0))
            u = (t - 0.1) / 0.85
            if 0 < u < 1:
                self.gape_sweep(pose, u, 14)
            pose.pitch += math.radians(8)
            return pose
        return 2.4 * math.sqrt(k / 2.3), 0.0, make

    def motion_spin(self):
        """Crouch and coil for half the clip, the body wound back and the tail drawn round the
        flank; then turn full circle on the spot with the tail flung out level behind the turn,
        and settle. The feet step round with the body."""
        m, k = self.body, self.size
        n = max(1, len(self.tail_joints))
        wound = -30                                      # degrees the body winds back

        def make(t):
            pose = Pose(m)
            coil = smooth(t / 0.3) * (1 - smooth((t - 0.5) / 0.14))
            turn = smooth((t - 0.48) / 0.4)
            fling = bump(t, 0.5, 0.64, 0.98)
            feet = 360 * turn
            pose.yaw = math.radians(feet + wound * coil)
            round_ = Quaternion((0, 0, 1), math.radians(feet))
            stepping = math.sin(math.pi * turn)
            for i, leg in enumerate(LEGS):
                pose.paws[leg] = round_ @ self.home(leg)
                pose.paws[leg].z += 0.1 * k * stepping * max(0.0, math.sin(6 * math.pi * turn + math.pi * (i in (1, 2))))
            # Trembling with the strain while it is wound up.
            strain = coil * smooth((t - 0.22) / 0.1)
            pose.location.z -= k * (0.15 * coil + 0.05 * fling + 0.006 * strain * math.sin(40 * math.pi * t))
            pose.roll = math.radians(-7 * fling)
            pose.neck = Euler((math.radians(16 * coil + 8 * fling), 0, math.radians(-34 * coil + 14 * fling)))
            pose.head = Euler((math.radians(-10 * coil), 0, math.radians(-14 * coil)))
            pose.jaw = math.radians(14 * coil + 26 * fling)
            # Drawn round the flank, then trailing behind the turn, and out straight at the end.
            pose.tail_swing = math.radians((-125 * coil - 38 * fling) / n)
            pose.tail_curl = math.radians(0.6 * coil + 1.3 * fling)
            pose.wing_open = 0.12 * coil + 0.3 * fling
            pose.flap = 35 * fling
            return pose
        return 2.1 * math.sqrt(k / 2.4), 0.0, make

    def motion_slam(self):
        """Rear up on the hind legs with the wings half spread, then slam the forepaws down."""
        k, m = self.size, self.body
        half = m["body_half_length"]

        def make(t):
            pose = Pose(m)
            up = smooth(t / 0.38) * (1 - smooth((t - 0.48) / 0.12))
            slam = bump(t, 0.5, 0.6, 0.92)
            theta = math.radians(46) * up
            pose.pitch += -theta + math.radians(6) * slam
            pose.location += Vector((0, half * (1 - math.cos(theta)), half * math.sin(theta) - 0.05 * k * slam))
            shoulder = Vector((0, pose.location.y - half * math.cos(theta), pose.location.z + half * math.sin(theta)))
            for leg in LEGS:
                home = self.home(leg)
                if leg.startswith("front"):
                    planted = Vector((home.x * 1.15, home.y - 0.2 * k * slam, home.z))
                    raised = Vector((home.x * 1.3, shoulder.y - 0.2 * k, max(home.z, shoulder.z - 0.35 * k)))
                    pose.paws[leg] = planted.lerp(raised, up)
                    pose.curl[leg] = math.radians(45) * up
                else:
                    pose.paws[leg] = home
            pose.wing_open = 0.55 * up + 0.3 * slam
            pose.flap = 55 * up - 10 * slam
            pose.neck = Euler((math.radians(-20 * up + 16 * slam), 0, 0))
            pose.head = Euler((math.radians(-10 * up + 8 * slam), 0, 0))
            pose.jaw = math.radians(35) * bump(t, 0.2, 0.4, 0.62)
            pose.tail_curl = math.radians(-1.5 * up)
            return pose
        return 1.5 * math.sqrt(k / 2.3), 0.0, make

    def motion_swipe(self):
        """A lunge behind a raised forepaw: sink back with the paw drawn up beside the head, then
        throw the body forward and strike out ahead of it, claws first, raking down and across;
        and step back to the start, since an attack plays in place."""
        k, m = self.size, self.body
        reach = 0.3 * k                                  # how far the body is thrown forward

        def make(t):
            pose = Pose(m)
            raise_ = bump(t, 0.0, 0.3, 0.5)
            strike = bump(t, 0.36, 0.54, 0.74)
            rake = bump(t, 0.54, 0.7, 0.95)
            lunge = smooth((t - 0.32) / 0.2) * (1 - smooth((t - 0.7) / 0.28))
            pose.location += Vector((0, 0.1 * k * raise_ - reach * lunge, k * (-0.05 * raise_ - 0.05 * lunge)))
            for leg in LEGS:
                home = self.home(leg)
                share = 1.0 if leg == "front_l" else 0.55
                moving = math.sin(math.pi * min(1.0, max(0.0, (t - 0.34) / 0.16)))
                pose.paws[leg] = home + Vector((0, -reach * share * lunge, 0.07 * k * moving))
            home = self.home("front_r")
            lifted = home + Vector((0.2 * k, -0.2 * k, 0.62 * k))
            struck = home + Vector((-0.02 * k, -0.95 * k, 0.48 * k))
            raked = home + Vector((-0.42 * k, -0.72 * k, 0.06 * k))
            paw = home.lerp(lifted, raise_).lerp(struck, strike).lerp(raked, rake)
            pose.paws["front_r"] = paw
            pose.curl["front_r"] = math.radians(45 * raise_ - 35 * strike - 10 * rake)
            pose.pitch += math.radians(-9 * raise_ + 3 * strike + 6 * rake)
            pose.yaw = math.radians(-8 * raise_ + 9 * strike + 13 * rake)
            pose.roll = math.radians(-5 * raise_ + 4 * strike)
            pose.neck = Euler((math.radians(-12 * raise_ - 6 * strike + 8 * rake), 0, math.radians(10 * raise_ - 12 * rake)))
            pose.jaw = math.radians(24) * max(strike, rake)
            pose.wing_open = 0.14 * strike
            pose.tail_curl = math.radians(1.2 * lunge)
            return pose
        return 1.0 * math.sqrt(k / 2.3), 0.0, make
