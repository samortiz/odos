"""Sword animation sampling: guard, swing, and a built draw (imported by render_rigged.py).

The library has guard and swing clips. The draw is built here: the right hand crosses
the body to the hilt on the left hip, pulls the blade clear, and settles into the guard.
Our "l" joints are on the character's right side, matching the rig's .R bones.
"""
import math

from mathutils import Quaternion, Vector

import foot_lock
from foot_lock import flatten, smooth, sole_drop, solve_leg
from render_guides import FACING
from render_toon import HELD_ANGLE

UPPER_ARM, FOREARM = 0.27, 0.275
ELBOW_HINT = Vector((-0.7, 0.55, -0.45))
LIFT_BLEND = 0.06          # foot height where the library's foot angle fully returns
REACH_END, GRAB, PULL = 0.28, 0.35, 0.44   # phases of the draw
BLADE_CLEAR = 0.33         # share of the draw spent sliding the blade out
BODY_SETTLE = 0.8
DRAW_APEX = Vector((-0.05, -0.45, 1.35))
MIN_BLADE = 0.1
BLADE_TIP = Vector((0, 0, 0.57))   # blade tip in the blade pivot's space
EDGE_MARGIN_PX = 3         # keep the outlined tip this far inside the sprite cell
ARM_SWING = 0.18           # how much of the walk's arm swing remains while holding the sword


def solve_arm(joints, target, hand_rotation, local, upper=UPPER_ARM, forearm=FOREARM):
    """Two-bone IK for the sword arm. Returns how far the hand ends up from the target."""
    shoulder, elbow, grip = joints["shoulder_l"], joints["elbow_l"], joints["grip"]
    parent = joints["chest"].matrix_world.to_quaternion()
    h, k0, a0 = (o.matrix_world.translation.copy() for o in (shoulder, elbow, grip))
    q_upper, q_fore = shoulder.matrix_world.to_quaternion(), elbow.matrix_world.to_quaternion()

    reach = target - h
    limit = upper + forearm - 0.002
    distance = max(abs(upper - forearm) + 0.01, min(limit, reach.length))
    axis = reach.normalized()
    along = (upper ** 2 - forearm ** 2 + distance ** 2) / (2 * distance)
    height = math.sqrt(max(upper ** 2 - along ** 2, 0))
    bend = (ELBOW_HINT - axis * ELBOW_HINT.dot(axis)).normalized()
    k1 = h + axis * along + bend * height
    a1 = h + axis * distance

    new_upper = (k0 - h).rotation_difference(k1 - h) @ q_upper
    new_fore = (a0 - k0).rotation_difference(a1 - k1) @ q_fore
    local["shoulder_l"] = parent.inverted() @ new_upper
    local["elbow_l"] = new_upper.inverted() @ new_fore
    local["grip"] = new_fore.inverted() @ hand_rotation
    return (target - a1).length


OFF_ELBOW_HINT = Vector((0.7, 0.55, -0.45))  # the off arm's elbow points out and back


def solve_off_arm(joints, target, local, upper=UPPER_ARM, forearm=FOREARM):
    """Two-bone IK for the off (left, our "r") arm, which has no grip joint: the hand is the
    end of the forearm. Returns how far the hand ends up from the target."""
    shoulder, elbow = joints["shoulder_r"], joints["elbow_r"]
    parent = joints["chest"].matrix_world.to_quaternion()
    h, k0 = shoulder.matrix_world.translation.copy(), elbow.matrix_world.translation.copy()
    a0 = elbow.matrix_world @ Vector((0, 0, -forearm))
    q_upper, q_fore = shoulder.matrix_world.to_quaternion(), elbow.matrix_world.to_quaternion()
    reach = target - h
    distance = max(abs(upper - forearm) + 0.01, min(upper + forearm - 0.002, reach.length))
    axis = reach.normalized()
    along = (upper ** 2 - forearm ** 2 + distance ** 2) / (2 * distance)
    height = math.sqrt(max(upper ** 2 - along ** 2, 0))
    bend = (OFF_ELBOW_HINT - axis * OFF_ELBOW_HINT.dot(axis)).normalized()
    k1 = h + axis * along + bend * height
    a1 = h + axis * distance
    new_upper = (k0 - h).rotation_difference(k1 - h) @ q_upper
    new_fore = (a0 - k0).rotation_difference(a1 - k1) @ q_fore
    local["shoulder_r"] = parent.inverted() @ new_upper
    local["elbow_r"] = new_upper.inverted() @ new_fore
    return (target - a1).length


def keyed(keys, t):
    """Values interpolated between (phase, value, ...) keys at phase t, held past the ends."""
    if t <= keys[0][0]:
        return keys[0][1:]
    if t >= keys[-1][0]:
        return keys[-1][1:]
    for k0, k1 in zip(keys, keys[1:]):
        if k0[0] <= t <= k1[0]:
            blend = smooth((t - k0[0]) / (k1[0] - k0[0]))
            return tuple(a.lerp(b, blend) for a, b in zip(k0[1:], k1[1:]))


def fade(keys, t, hold):
    """How much the keys take over from the clip's own arm: all of it when held, else
    easing in up to the first key and back out over 0.3 after the last."""
    if hold:
        return 1.0
    return smooth(t / max(keys[0][0], 1e-3)) * (1 - smooth((t - keys[-1][0]) / 0.3))


class Combat:
    """Samples sword clips from the idle stance so all animations share the same feet."""

    def __init__(self, retarget, joints, props, idle_action, idle_data, source_fps, cam, cfg):
        self.retarget, self.joints, self.props = retarget, joints, props
        self.idle, self.source_fps = idle_data, source_fps
        self.to_camera = cam.matrix_world.inverted()
        body = cfg.get("body", {})
        self.arm_lengths = (body.get("upper_arm", UPPER_ARM), body.get("forearm", FOREARM))
        self.directions = cfg["sprite"]["directions"]
        ortho, size = cfg["camera"]["ortho_scale"], cfg["sprite"]["size"]
        self.half_frame = ortho / 2 - EDGE_MARGIN_PX * ortho / size
        self.centre = idle_data["centre"]
        self.floor = -idle_data["ground"]
        joints["root"].rotation_euler.z = 0
        joints["root"].location = (0, 0, 0)
        retarget.set_action(idle_action)
        retarget.read(idle_action.frame_range[0])
        self.rig_ref = self.rig_feet()
        retarget.apply(*idle_data["poses"][0])
        self.ankle_ref = {k: joints[f"ankle_{k}"].matrix_world.translation.copy() for k in "lr"}
        self.foot_ref = {k: flatten(joints[f"ankle_{k}"].matrix_world.to_quaternion()) for k in "lr"}

    def rig_feet(self):
        bones = self.retarget.armature.pose.bones
        return {"l": bones["DEF-foot.R"].head.copy(), "r": bones["DEF-foot.L"].head.copy()}

    def pose(self, time, travel=1.0):
        """Read the active clip and fit the library's foot motion to our leg lengths.

        travel scales how far the body moves across the floor, keeping big falls in frame.
        """
        local, hip = self.retarget.read(time)
        hip = hip - self.centre
        hip.x *= travel
        hip.y *= travel
        rig = self.rig_feet()
        self.retarget.apply(local, hip)
        goals, need = {}, 0.0
        for key in "lr":
            matrix = self.joints[f"ankle_{key}"].matrix_world
            rotation = matrix.to_quaternion()
            offset = (rig[key] - self.rig_ref[key]) * self.retarget.scale
            offset.x *= travel
            offset.y *= travel
            final = flatten(rotation).slerp(rotation, smooth(max(0.0, offset.z) / LIFT_BLEND))
            target = self.ankle_ref[key] + offset
            target.z = max(target.z, self.floor + sole_drop(final))
            goals[key] = target, final
            origin = self.joints[f"hip_{key}"].matrix_world.translation
            need = max(need, (target - origin).length - foot_lock.REACH)
        lowered = hip.copy()
        lowered.z -= max(0.0, need) * 1.1
        self.retarget.apply(local, lowered)
        solved = dict(local)
        for key, (target, rotation) in goals.items():
            solve_leg(self.joints, key, target, rotation, solved)
        self.retarget.apply(solved, lowered)
        return solved, lowered

    def fit_blade(self, ground=None):
        """For each direction, the longest blade share that keeps the tip inside the cell."""
        blade = self.props["blade"].matrix_world
        base, tip = blade.translation.copy(), blade @ self.props.get("tip", BLADE_TIP)
        lift = Vector((0, 0, self.idle["ground"] if ground is None else ground))
        fits = {}
        for direction in self.directions:
            facing = Quaternion((0, 0, 1), math.radians(FACING[direction]))
            near = self.to_camera @ (facing @ base + lift)
            far = self.to_camera @ (facing @ tip + lift)
            fit = 1.0
            for axis in (0, 1):
                if abs(far[axis]) > self.half_frame:
                    edge = math.copysign(self.half_frame, far[axis])
                    fit = min(fit, (edge - near[axis]) / (far[axis] - near[axis]))
            fits[direction] = max(MIN_BLADE, fit)
        return fits

    def result(self, poses, chest, sword, duration, reach_error=0.0):
        return {"poses": poses, "chest": chest, "sword": sword, "duration": duration,
                "ground": self.idle["ground"], "speed": 0.0, "stance": 0.0, "slip": 0.0,
                "floor_error": 0.0, "max_hip_drop": 0.0, "reach_error": reach_error}

    def clip(self, action, count, loop, travel=1.0, held=True, fit=False):
        """A library clip with fitted feet. held=False keeps a scabbarded weapon sheathed.

        fit=True slides the body, as it goes, so the last pose ends up centred over the
        character's ground point; a tall body falling flat then stays inside the frame.
        """
        self.retarget.set_action(action)
        start, end = action.frame_range
        length = end - start
        steps = count if loop else count - 1
        self.props["blade"].scale.z = 1.0
        poses = [self.pose(start + length * i / steps, travel) for i in range(count)]
        if fit:
            self.retarget.apply(*poses[-1])
            spots = [j.matrix_world.translation for name, j in self.joints.items() if name != "root"]
            centre = Vector(((min(p.x for p in spots) + max(p.x for p in spots)) / 2,
                             (min(p.y for p in spots) + max(p.y for p in spots)) / 2, 0))
            poses = [(local, hip - centre * smooth(i / steps)) for i, (local, hip) in enumerate(poses)]
        chest, sword = [], []
        for pose in poses:
            self.retarget.apply(*pose)
            chest.append(self.joints["chest"].matrix_world.translation.z)
            sword.append((held, self.fit_blade()))
        return self.result(poses, chest, sword, length / self.source_fps * count / steps)

    def smash(self, action, count):
        """An overhead blow: the body comes from a library clip (feet fitted as for any
        attack), and the weapon arm raises the weapon up and back over the head, slams it
        down in front, and follows through low before handing back to the clip's own arm."""
        self.retarget.set_action(action)
        start, end = action.frame_range
        length = end - start
        self.props["blade"].scale.z = 1.0
        reach = sum(self.arm_lengths)
        # (phase, hand offset from the shoulder in arm lengths, weapon direction); the
        # character faces -Y and its weapon side is -X.
        keys = [(0.28, Vector((-0.25, 0.2, 0.85)), Vector((0, 0.6, 0.8))),
                (0.42, Vector((-0.2, -0.1, 0.9)), Vector((0, -0.25, 1.0))),
                (0.52, Vector((-0.15, -0.8, 0.05)), Vector((0, -0.95, -0.3))),
                (0.62, Vector((-0.1, -0.55, -0.45)), Vector((0, -0.5, -0.85)))]
        held_axis = Quaternion((1, 0, 0), HELD_ANGLE) @ Vector((0, 0, 1))
        poses, chest, sword, worst = [], [], [], 0.0
        for index in range(count):
            t = index / (count - 1)
            local, hip = self.pose(start + length * t)
            weight = smooth(t / keys[0][0]) * (1 - smooth((t - keys[-1][0]) / 0.3))
            if weight > 0:
                if t <= keys[0][0]:
                    offset, aim_dir = keys[0][1], keys[0][2]
                elif t >= keys[-1][0]:
                    offset, aim_dir = keys[-1][1], keys[-1][2]
                else:
                    for (t0, o0, d0), (t1, o1, d1) in zip(keys, keys[1:]):
                        if t0 <= t <= t1:
                            blend = smooth((t - t0) / (t1 - t0))
                            offset, aim_dir = o0.lerp(o1, blend), d0.lerp(d1, blend)
                            break
                shoulder = self.joints["shoulder_l"].matrix_world.translation
                target = shoulder + offset * reach
                reference = self.joints["chest"].matrix_world.to_quaternion()
                rotation = (reference @ held_axis).rotation_difference(aim_dir.normalized()) @ reference
                solved = dict(local)
                miss = solve_arm(self.joints, target, rotation, solved, *self.arm_lengths)
                worst = max(worst, miss)
                for name in ("shoulder_l", "elbow_l", "grip"):
                    local[name] = local[name].slerp(solved[name], weight)
                self.retarget.apply(local, hip)
            poses.append((local, hip))
            chest.append(self.joints["chest"].matrix_world.translation.z)
            sword.append((True, self.fit_blade()))
        return self.result(poses, chest, sword, length / self.source_fps * count / (count - 1), worst)

    def strike(self, action, count, clip):
        """An attack or stance for one kind of weapon: the body from a library clip (feet
        fitted as for any attack), the weapon hand moved by IK through `keys` and the off
        hand through `off_keys`, both in arm lengths from their shoulder, the character
        facing -Y with its weapon side at -X. A key is [phase, hand offset, weapon direction]
        for the weapon hand and [phase, hand offset] for the off hand. hold = true keeps
        them for the whole clip; otherwise they ease in from and back out to the clip's own
        arms. together = true measures both hands from midway between the shoulders, so they
        stay side by side however the body twists (a two-fisted blow). two_hands = d puts the off hand on the weapon d metres below the grip (a staff).
        """
        self.retarget.set_action(action)
        start, end = action.frame_range
        length = end - start
        loop = clip.get("loop", True)
        steps = count if loop else count - 1
        self.props["blade"].scale.z = 1.0
        reach = sum(self.arm_lengths)
        keys = [(k[0], Vector(k[1]), Vector(k[2])) for k in clip.get("keys", [])]
        off = [(k[0], Vector(k[1])) for k in clip.get("off_keys", [])]
        hold, two = clip.get("hold", False), clip.get("two_hands")
        held_axis = Quaternion((1, 0, 0), HELD_ANGLE) @ Vector((0, 0, 1))
        grip_pivot = self.props["blade"].parent  # the held pivot every weapon hangs from
        poses, chest, sword, worst = [], [], [], 0.0
        for index in range(count):
            t = index / steps
            local, hip = self.pose(start + length * t)
            origin = {k: self.joints[f"shoulder_{k}"].matrix_world.translation.copy() for k in "lr"}
            if clip.get("together"):
                origin["l"] = origin["r"] = (origin["l"] + origin["r"]) / 2
            if keys:
                weight = fade(keys, t, hold)
                offset, aim_dir = keyed(keys, t)
                target = origin["l"] + offset * reach
                reference = self.joints["chest"].matrix_world.to_quaternion()
                rotation = (reference @ held_axis).rotation_difference(aim_dir.normalized()) @ reference
                solved = dict(local)
                worst = max(worst, solve_arm(self.joints, target, rotation, solved, *self.arm_lengths) * weight)
                for name in ("shoulder_l", "elbow_l", "grip"):
                    local[name] = local[name].slerp(solved[name], weight)
                self.retarget.apply(local, hip)
            if off:
                weight = fade(off, t, hold)
                (offset,) = keyed(off, t)
                target = origin["r"] + offset * reach
                solved = dict(local)
                worst = max(worst, solve_off_arm(self.joints, target, solved, *self.arm_lengths) * weight)
                for name in ("shoulder_r", "elbow_r"):
                    local[name] = local[name].slerp(solved[name], weight)
                self.retarget.apply(local, hip)
            if two:
                target = grip_pivot.matrix_world @ Vector((0, 0, -two))
                worst = max(worst, solve_off_arm(self.joints, target, local, *self.arm_lengths))
                self.retarget.apply(local, hip)
            poses.append((local, hip))
            chest.append(self.joints["chest"].matrix_world.translation.z)
            sword.append((True, self.fit_blade()))
        duration = clip.get("duration", length / self.source_fps * count / steps)
        return self.result(poses, chest, sword, duration, worst)

    def ride(self, action, count, clip):
        """Seated on a horse: the upper body from a library clip (its breathing), the hips
        set on the saddle (`seat`, metres: x, y, height) and bobbing `bob` metres `bobs`
        times a loop, the body leaning forward `lean_deg` (the head kept up), the feet held
        in the stirrups (`feet`: out from the centre, forward, height; they do not bob, so
        the knees take it), and both hands on the reins (`hands`: out, forward, up from the
        hips, metres). The weapon stays sheathed. The horse is drawn by the game under the
        rider sheet; a stand-in hides what it would (kit/biped/riding.py)."""
        self.retarget.set_action(action)
        start, end = action.frame_range
        length = end - start
        seat, feet, hands = (Vector(clip[k]) for k in ("seat", "feet", "hands"))
        lean = math.radians(clip.get("lean_deg", 0.0))
        bob, bobs = clip.get("bob", 0.0), clip.get("bobs", 1)
        self.props["blade"].scale.z = 1.0
        poses, chest, sword, worst = [], [], [], 0.0
        for index in range(count):
            t = index / count
            local, _ = self.retarget.read(start + length * t)
            rise = bob * (0.5 - 0.5 * math.cos(2 * math.pi * bobs * t))
            hip = Vector((seat.x, seat.y, seat.z + rise - self.retarget.hip_height))
            local["waist"] = Quaternion((1, 0, 0), lean) @ local["waist"]
            local["head"] = Quaternion((1, 0, 0), -lean * 0.8) @ local["head"]
            self.retarget.apply(local, hip)
            base = self.joints["hips"].matrix_world.translation.copy()
            for key, side in (("l", -1), ("r", 1)):
                rotation = flatten(self.joints[f"ankle_{key}"].matrix_world.to_quaternion())
                target = Vector((side * feet.x, seat.y + feet.y, feet.z))
                solve_leg(self.joints, key, target, rotation, local)
            self.retarget.apply(local, hip)
            grip = self.joints["grip"].matrix_world.to_quaternion()
            worst = max(worst, solve_arm(self.joints, base + Vector((-hands.x, hands.y, hands.z)), grip, local,
                                         *self.arm_lengths))
            worst = max(worst, solve_off_arm(self.joints, base + Vector((hands.x, hands.y, hands.z)), local,
                                             *self.arm_lengths))
            self.retarget.apply(local, hip)
            poses.append((local, hip))
            chest.append(self.joints["chest"].matrix_world.translation.z)
            sword.append((False, self.fit_blade()))
        duration = clip.get("duration", length / self.source_fps)
        return self.result(poses, chest, sword, duration, worst)

    def lie(self, action, count, clip):
        """Lying flat on the back, asleep: the library clip's first pose (arms hanging at the
        sides, legs straight) tipped back onto the floor, so the face looks up and the head
        lies behind the facing. The body is placed with the head `head` metres behind the
        ground point, on the centre line, and the lowest of the spine's joints `height`
        metres above the floor. It holds still: every frame is the same. The weapon stays
        sheathed."""
        self.retarget.set_action(action)
        local, _ = self.retarget.read(action.frame_range[0])
        local["hips"] = Quaternion((1, 0, 0), math.radians(-90)) @ local["hips"]
        self.retarget.apply(local, Vector((0, 0, 0)))
        head = self.joints["head"].matrix_world.translation.copy()
        low = min(self.joints[name].matrix_world.translation.z for name in ("hips", "waist", "chest", "head"))
        hip = Vector((-head.x, clip.get("head", 0.7) - head.y, self.floor + clip.get("height", 0.1) - low))
        self.retarget.apply(local, hip)
        self.props["blade"].scale.z = 1.0
        chest = self.joints["chest"].matrix_world.translation.z
        return self.result([(local, hip)] * count, [chest] * count, [(False, self.fit_blade())] * count,
                           clip.get("duration", 1.0))

    def draw(self, guard_action, count, duration):
        joints, retarget = self.joints, self.retarget
        retarget.set_action(guard_action)
        guard_local, guard_hip = self.pose(guard_action.frame_range[0])
        guard_pos = joints["grip"].matrix_world.translation.copy()
        guard_rot = joints["grip"].matrix_world.to_quaternion()
        idle_local, idle_hip = self.idle["poses"][0]
        retarget.apply(idle_local, idle_hip)
        start_pos = joints["grip"].matrix_world.translation.copy()
        start_rot = joints["grip"].matrix_world.to_quaternion()
        to_held = Quaternion((1, 0, 0), math.pi - HELD_ANGLE)

        poses, chest, sword, worst = [], [], [], 0.0
        for index in range(count):
            t = index / (count - 1)
            body = smooth(t / BODY_SETTLE)
            local = {k: idle_local[k].slerp(guard_local[k], body) for k in idle_local}
            hip = idle_hip.lerp(guard_hip, body)
            # Turn the shoulders toward the hilt so the right hand can reach across.
            turn = smooth(t / REACH_END) * (1 - smooth((t - PULL) / (BODY_SETTLE - PULL)))
            local["chest"] = local["chest"] @ self.turn(turn)
            local["waist"] = local["waist"] @ self.turn(turn * 0.5)
            # Keep the eyes on the enemy while the shoulders turn.
            local["head"] = local["head"] @ self.turn(turn * 1.2).inverted()
            retarget.apply(local, hip)
            for key in "lr":
                solve_leg(joints, key, self.ankle_ref[key], self.foot_ref[key], local)
            retarget.apply(local, hip)

            hilt = self.props["sheath_grip"].matrix_world.translation.copy()
            grab_rot = self.props["sheath"].matrix_world.to_quaternion() @ to_held
            if t < REACH_END:
                blend = smooth(t / REACH_END)
                target, rotation = start_pos.lerp(hilt, blend), start_rot.slerp(grab_rot, blend)
            elif t < PULL:
                target, rotation = hilt, grab_rot
            else:
                blend = smooth((t - PULL) / (1 - PULL))
                near = hilt.lerp(DRAW_APEX, blend)
                far = DRAW_APEX.lerp(guard_pos, blend)
                target, rotation = near.lerp(far, blend), grab_rot.slerp(guard_rot, blend)
            miss = solve_arm(joints, target, rotation, local)
            if t <= PULL:
                worst = max(worst, miss if t >= REACH_END else 0.0)
            retarget.apply(local, hip)

            held = t >= GRAB
            out = smooth((t - PULL) / BLADE_CLEAR)
            sword.append((held, {d: max(MIN_BLADE, out) for d in self.directions}))
            poses.append((local, hip))
            chest.append(joints["chest"].matrix_world.translation.z)
        return self.result(poses, chest, sword, duration, worst)

    def sheathe(self, guard_action, count, duration):
        """The draw played backward: guard, blade back into the scabbard, relaxed idle."""
        data = self.draw(guard_action, count, duration)
        for key in ("poses", "chest", "sword"):
            data[key] = data[key][::-1]
        return data

    def arm(self, data, guard_action):
        """Give a locked-feet walk or run the guard's sword arm."""
        self.retarget.set_action(guard_action)
        guard, _ = self.pose(guard_action.frame_range[0])
        self.props["blade"].scale.z = 1.0
        poses, sword = [], []
        for local, hip in data["poses"]:
            armed = dict(local)
            armed["shoulder_l"] = guard["shoulder_l"].slerp(local["shoulder_l"], ARM_SWING)
            armed["elbow_l"] = guard["elbow_l"]
            armed["grip"] = guard["grip"]
            self.retarget.apply(armed, hip)
            sword.append((True, self.fit_blade(data["ground"])))
            poses.append((armed, hip))
        return {**data, "poses": poses, "sword": sword}

    @staticmethod
    def turn(amount):
        """Twist toward the left hip with a slight forward and sideways lean."""
        return (Quaternion((0, 0, 1), math.radians(24 * amount))
                @ Quaternion((1, 0, 0), math.radians(12 * amount))
                @ Quaternion((0, 1, 0), math.radians(10 * amount)))
