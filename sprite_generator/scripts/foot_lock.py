"""Foot locking for looping, in-place clips (imported by render_rigged.py).

Sprites walk in place while the game moves them, so a "locked" foot must travel
backward at exactly the character's speed. For each foot this finds the stance
phase, replaces it with a flat constant-speed path on the ground, blends the swing
phase to match, and solves the leg with two-bone IK.
"""
import math

from mathutils import Quaternion, Vector

SOLE = [Vector((x, y, -0.097)) for x in (-0.07, 0.07) for y in (-0.19, 0.0, 0.1)]
THIGH, SHIN = 0.38, 0.33
REACH = THIGH + SHIN - 0.002
FINE = 96
ROLL_SHARE = 0.18  # share of stance at each end that keeps heel-strike and toe-off roll


def configure(thigh, shin, sole):
    """Use another body's leg lengths and sole shape."""
    global THIGH, SHIN, REACH, SOLE
    THIGH, SHIN, SOLE = thigh, shin, sole
    REACH = THIGH + SHIN - 0.002


def smooth(value):
    value = max(0.0, min(1.0, value))
    return value * value * (3 - 2 * value)


def sole_drop(rotation):
    """Height of the ankle above the ground when the sole's lowest point touches it."""
    return -min((rotation @ point).z for point in SOLE)


def flatten(rotation):
    facing = rotation @ Vector((0, -1, 0))
    return Quaternion((0, 0, 1), math.atan2(facing.x, -facing.y))


def measure(retarget, joints, poses):
    tracks = {"l": [], "r": []}
    for local, hip in poses:
        retarget.apply(local, hip)
        for key, track in tracks.items():
            matrix = joints[f"ankle_{key}"].matrix_world
            rotation = matrix.to_quaternion()
            track.append((matrix.translation.copy(), rotation,
                          matrix.translation.z - sole_drop(rotation)))
    return tracks


class FootPlan:
    def __init__(self, track):
        count = len(track)
        ys = [p.y for p, _, _ in track]
        lows = [low for _, _, low in track]
        self.fixed = max(ys) - min(ys) < 0.03
        if self.fixed:
            self.start, self.duration = 0.0, 1.0
            self.x = sum(p.x for p, _, _ in track) / count
            self.y0 = self.y1 = sum(ys) / count
            self.flat = flatten(track[0][1])
            return

        # Stance is the backward sweep while the sole is in the lower 40% of its lift.
        limit = min(lows) + 0.4 * (max(lows) - min(lows))
        contact = [ys[(i + 1) % count] > ys[i] and lows[i] < limit for i in range(count)]
        best_length, best_start = 0, 0
        for i in range(count):
            if contact[i] and not contact[i - 1]:
                length = 0
                while length < count and contact[(i + length) % count]:
                    length += 1
                if length > best_length:
                    best_length, best_start = length, i
        if best_length < count * 0.1:
            raise SystemExit("could not find a stance phase in this clip")

        self.start = best_start / count
        self.duration = best_length / count
        window = [track[(best_start + i) % count] for i in range(best_length + 1)]
        self.x = sum(p.x for p, _, _ in window) / len(window)
        self.y0, self.y1 = window[0][0].y, window[-1][0].y
        middle = window[len(window) // 2][1]
        self.flat = flatten(middle)
        self.first, self.last = window[0], window[-1]

    def finish(self, speed, period, floor):
        self.speed, self.period, self.floor = speed, period, floor
        self.mid = (self.y0 + self.y1) / 2
        if self.fixed:
            return
        self.c_start = self._stance(0.0, self.first[1])[0] - self.first[0]
        self.c_end = self._stance(self.duration, self.last[1])[0] - self.last[0]

    def _stance(self, offset, original):
        edge = min(offset, self.duration - offset) / (self.duration * ROLL_SHARE)
        rotation = original.slerp(self.flat, smooth(edge))
        y = self.mid + self.speed * self.period * (offset - self.duration / 2)
        return Vector((self.x, y, self.floor + sole_drop(rotation))), rotation

    def target(self, phase, position, rotation):
        if self.fixed:
            return Vector((self.x, self.mid, self.floor + sole_drop(self.flat))), self.flat
        offset = (phase - self.start) % 1.0
        if offset <= self.duration:
            return self._stance(offset, rotation)
        blend = smooth((offset - self.duration) / (1.0 - self.duration))
        moved = position + self.c_end.lerp(self.c_start, blend)
        moved.z = max(moved.z, self.floor + sole_drop(rotation))
        return moved, rotation

    def locked(self, phase):
        """Offset within the stance if the foot is fully flat at this phase, else None."""
        offset = (phase - self.start) % 1.0
        if self.fixed:
            return 0.0
        margin = self.duration * ROLL_SHARE
        return offset if margin <= offset <= self.duration - margin else None


def solve_leg(joints, key, target, foot_rotation, local):
    hip, knee, ankle = (joints[f"{part}_{key}"] for part in ("hip", "knee", "ankle"))
    parent = joints["hips"].matrix_world.to_quaternion()
    h, k0, a0 = (o.matrix_world.translation.copy() for o in (hip, knee, ankle))
    q_thigh, q_shin = hip.matrix_world.to_quaternion(), knee.matrix_world.to_quaternion()

    reach = target - h
    distance = max(abs(THIGH - SHIN) + 0.01, min(REACH, reach.length))
    axis = reach.normalized()
    along = (THIGH ** 2 - SHIN ** 2 + distance ** 2) / (2 * distance)
    height = math.sqrt(max(THIGH ** 2 - along ** 2, 0))
    bend = (k0 - h) - axis * (k0 - h).dot(axis)
    if bend.length < 1e-5:
        bend = q_thigh @ Vector((0, -1, 0))
        bend -= axis * bend.dot(axis)
    bend.normalize()
    k1 = h + axis * along + bend * height
    a1 = h + axis * distance

    new_thigh = (k0 - h).rotation_difference(k1 - h) @ q_thigh
    new_shin = (a0 - k0).rotation_difference(a1 - k1) @ q_shin
    local[f"hip_{key}"] = parent.inverted() @ new_thigh
    local[f"knee_{key}"] = new_thigh.inverted() @ new_shin
    local[f"ankle_{key}"] = new_shin.inverted() @ foot_rotation


def solve(retarget, joints, plans, local, hip, phase, drop):
    retarget.apply(local, hip)
    goals = {}
    for key, plan in plans.items():
        matrix = joints[f"ankle_{key}"].matrix_world
        goals[key] = plan.target(phase, matrix.translation.copy(), matrix.to_quaternion())
    lowered = hip.copy()
    lowered.z -= drop
    retarget.apply(local, lowered)
    solved = dict(local)
    for key, (target, rotation) in goals.items():
        solve_leg(joints, key, target, rotation, solved)
    retarget.apply(solved, lowered)
    return solved, lowered


def reach_drops(retarget, joints, plans, poses):
    """How far the hips must lower at each phase so both legs can reach their targets."""
    drops = []
    for index, (local, hip) in enumerate(poses):
        retarget.apply(local, hip)
        need = 0.0
        for key, plan in plans.items():
            matrix = joints[f"ankle_{key}"].matrix_world
            target, _ = plan.target(index / FINE, matrix.translation.copy(), matrix.to_quaternion())
            origin = joints[f"hip_{key}"].matrix_world.translation
            need = max(need, (target - origin).length - REACH)
        drops.append(need * 1.15)
    for _ in range(3):
        drops = [max(d, (drops[i - 1] + 2 * d + drops[(i + 1) % FINE]) / 4)
                 for i, d in enumerate(drops)]
    return drops


LIMBS = tuple(f"{part}_{key}" for part in ("hip", "knee", "ankle", "shoulder", "elbow") for key in "lr")


def shorten(poses, share):
    """A function that draws a pose's limbs in toward their mean over the cycle, to this share
    of their swing."""
    mean = {}
    for name in LIMBS:
        total = Quaternion((0, 0, 0, 0))
        for local, _ in poses:
            q = local[name]
            total += q if q.dot(poses[0][0][name]) >= 0 else -q
        mean[name] = total.normalized()
    return lambda local: {n: mean[n].slerp(q, share) if n in mean else q for n, q in local.items()}


def sample_clip(retarget, joints, action, count, source_fps, span=(0.0, 1.0), stride=1.0):
    """Sample a looping clip with locked feet; returns poses and quality measurements.
    `span` is the share of the library clip to loop, as [from, to] (all of it by default):
    the kneeling middle of Fixing_Kneeling, without its getting down and up again.
    `stride` below 1 shortens the limbs' swing, and with it the step and the speed."""
    retarget.set_action(action)
    first, last = action.frame_range
    start = first + (last - first) * span[0]
    length = (last - first) * (span[1] - span[0])
    period = length / source_fps
    raw = [retarget.read(start + length * i / FINE) for i in range(FINE)]
    ease = shorten(raw, stride) if stride != 1.0 else lambda local: local
    raw = [(ease(local), hip) for local, hip in raw]
    centre = Vector((sum(h.x for _, h in raw) / FINE, sum(h.y for _, h in raw) / FINE, 0))
    fine = [(local, hip - centre) for local, hip in raw]
    joints["root"].rotation_euler.z = 0
    joints["root"].location = (0, 0, 0)

    tracks = measure(retarget, joints, fine)
    floor = min(low for track in tracks.values() for _, _, low in track)
    plans = {key: FootPlan(track) for key, track in tracks.items()}
    moving = [p for p in plans.values() if not p.fixed]
    speed = (sum((p.y1 - p.y0) / (p.duration * period) for p in moving) / len(moving)
             if moving else 0.0)
    for plan in plans.values():
        plan.finish(speed, period, floor)
    drops = reach_drops(retarget, joints, plans, fine)

    poses, chest = [], []
    for i in range(count):
        phase = i / count
        local, hip = retarget.read(start + length * phase)
        solved, lowered = solve(retarget, joints, plans, ease(local), hip - centre, phase,
                                drops[round(phase * FINE) % FINE])
        poses.append((solved, lowered))
        chest.append(joints["chest"].matrix_world.translation.z)

    # Measure the result: a locked foot's path minus the body speed should not move.
    drift = {key: [] for key in plans}
    lowest = math.inf
    for i, (local, hip) in enumerate(fine):
        solved, lowered = solve(retarget, joints, plans, local, hip, i / FINE, drops[i])
        for key, plan in plans.items():
            matrix = joints[f"ankle_{key}"].matrix_world
            lowest = min(lowest, matrix.translation.z - sole_drop(matrix.to_quaternion()))
            offset = plan.locked(i / FINE)
            if offset is not None:
                drift[key].append((matrix.translation.x,
                                   matrix.translation.y - speed * period * offset,
                                   matrix.translation.z - sole_drop(matrix.to_quaternion())))
    slip = 0.0
    for values in drift.values():
        for axis in range(3):
            series = [v[axis] for v in values]
            slip = max(slip, max(series) - min(series))
    return {
        "poses": poses, "ground": -floor, "chest": chest, "duration": period, "speed": speed,
        "centre": centre,
        "slip": slip, "floor_error": floor - lowest, "max_hip_drop": max(drops),
        "stance": sum(p.duration for p in plans.values()) / 2,
    }
