"""Procedural motion for snakes (imported inside Blender).

Every pose is a curve for the spine: a dense polyline of (x, y, h) from the back of the head
to the tail, in the body's frame (forward is -Y), where h is the height of the spine above
lying on the ground (0 for a body flat on the earth). The curve is resampled by arc length,
so the body never stretches, and each spine pivot is placed on it with its +Y along the
curve and its top turned up (or rolled over, in death). The head sits on the first pivot,
levelled as much as the pose asks.

Motions:
  idle      coiled in a flat spiral, the head resting on the coils, breathing, the tongue
            flicking twice
  slither   a lateral sine wave travelling down the body; every point of it follows the
            same track over the ground, so nothing slides (it moves at the wave's speed)
  strike    from the coil: rear the front third up into an S, then lunge, jaws wide, and
            draw back into the coil
  flinch    the head and neck jerk back and up from a blow
  collapse  writhe out of the coil onto the ground and roll belly up; terminal

Every distance is a share of the body's own length or radius, so one set of motions suits
an adder or a great serpent.
"""
import math

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

from kit.motion import bump, smooth
from kit.serpent.body import (head_length, radius_at, rest_front, segment_count, segment_s,
                              spine_length)

UP = np.array((0.0, 0.0, 1.0))


def catmull_rom(points, per_span=12):
    """A smooth polyline through the control points (each (x, y, h))."""
    p = np.asarray(points, dtype=np.float64)
    if len(p) < 2:
        return p
    padded = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(padded) - 2):
        p0, p1, p2, p3 = padded[i - 1], padded[i], padded[i + 1], padded[i + 2]
        for k in range(per_span):
            t = k / per_span
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(p[-1])
    return np.array(out)


def resample(poly, stations):
    """Points along the polyline at these arc lengths from its start; past its end the
    curve runs straight on."""
    poly = np.asarray(poly, dtype=np.float64)
    steps = np.linalg.norm(np.diff(poly, axis=0), axis=1)
    lengths = np.concatenate([[0.0], np.cumsum(steps)])
    out = []
    for s in stations:
        if s >= lengths[-1]:
            tail = poly[-1] - poly[-2]
            out.append(poly[-1] + tail / max(np.linalg.norm(tail), 1e-9) * (s - lengths[-1]))
            continue
        i = max(0, min(len(poly) - 2, int(np.searchsorted(lengths, s, side="right")) - 1))
        k = (s - lengths[i]) / max(lengths[i + 1] - lengths[i], 1e-12)
        out.append(poly[i] + (poly[i + 1] - poly[i]) * k)
    return np.array(out)


class Pose:
    def __init__(self, poly):
        self.poly = poly       # the spine's curve, (x, y, h), from the head back
        self.roll = 0.0        # roll about the spine, radians (death); or one per pivot
        self.jaw = 0.0         # jaw opening, radians
        self.tongue = 0.0      # 0 in the mouth, 1 fully out
        self.level = 0.8       # how far the head is turned level, 0 to 1
        self.head_pitch = 0.0  # radians, nose up when positive


class Animator:
    """Same apply(local, hip) call as the humanoid Retargeter."""

    def __init__(self, joints, body):
        self.joints, self.body = joints, body
        self.length = spine_length(body)
        self.stations = segment_s(body)
        self.n = segment_count(body)
        self.r = body["radius"]
        self.size = body.get("motion_scale", body["length"] / 0.7)  # the adder the motions were tuned on
        for i in range(self.n):
            joints[f"seg_{i}"].rotation_mode = "QUATERNION"
        joints["head"].rotation_mode = "QUATERNION"

    # ----- the curve to pivots ---------------------------------------------------
    def solve(self, pose):
        m = self.body
        pts = resample(pose.poly, self.stations)
        z = np.array([radius_at(m, s / self.length) for s in self.stations]) + pts[:, 2]
        centres = np.c_[pts[:, 0], pts[:, 1], z]
        rolls = pose.roll if isinstance(pose.roll, (list, tuple, np.ndarray)) else [pose.roll] * self.n
        segs = []
        for i in range(self.n):
            a, b = centres[max(0, i - 1)], centres[min(self.n - 1, i + 1)]
            tangent = (b - a) / max(np.linalg.norm(b - a), 1e-9)
            segs.append((Vector(centres[i]), self.frame(tangent, rolls[i])))
        # The head: on the first pivot, pointing back up the curve, turned toward level.
        t0 = Vector(segs[0][1] @ Vector((0, 1, 0)))
        ahead = -t0
        flat = Vector((ahead.x, ahead.y, 0))
        if flat.length > 1e-6:
            ahead = ahead.lerp(flat.normalized(), pose.level).normalized()
        ahead = (Matrix.Rotation(pose.head_pitch, 3, ahead.cross(Vector((0, 0, 1))).normalized()
                                 if abs(ahead.z) < 0.999 else Vector((1, 0, 0))) @ ahead).normalized()
        head = self.frame(np.array(-ahead), rolls[0])
        local = {"segs": segs, "head": (segs[0][0].copy(), head), "jaw": pose.jaw,
                 "tongue": pose.tongue}
        return local, Vector((0, 0, 0))

    @staticmethod
    def frame(tangent, roll):
        """The rotation turning +Y along the tangent with the top as near up as it goes."""
        y = Vector(tangent).normalized()
        up = Vector((0, 0, 1))
        if abs(y.dot(up)) > 0.995:
            up = Vector((0, -1, 0))
        z = (up - y * up.dot(y)).normalized()
        x = y.cross(z)
        if roll:
            rot = Matrix.Rotation(roll, 3, y)
            x, z = rot @ x, rot @ z
        return Matrix((x, y, z)).transposed().to_quaternion()

    def apply(self, local, hip):
        j = self.joints
        for i, (loc, rot) in enumerate(local["segs"]):
            j[f"seg_{i}"].location = loc
            j[f"seg_{i}"].rotation_quaternion = rot
        loc, rot = local["head"]
        j["head"].location = loc
        j["head"].rotation_quaternion = rot
        j["jaw"].rotation_euler = Euler((local["jaw"], 0, 0))
        out = max(0.0, min(1.0, local["tongue"]))
        j["tongue"].scale = (max(out, 0.02),) * 3
        j["tongue"].location.y = -self.body["head_radius"] * (1.9 + 0.2 * out)
        bpy.context.view_layer.update()

    def clip(self, motion, count, loop):
        period, speed, make = getattr(self, f"motion_{motion}")()
        poses, chest = [], []
        for index in range(count):
            phase = index / count if loop else index / max(1, count - 1)
            pose = make(phase)
            poses.append(self.solve(pose))
            chest.append(0.0)
        if not loop:
            period = period * count / max(1, count - 1)
        return {"poses": poses, "ground": 0.0, "chest": chest, "duration": period,
                "speed": speed, "slip": 0.0, "floor_error": 0.0, "max_hip_drop": 0.0,
                "stance": 0.0}

    # ----- shapes ------------------------------------------------------------------
    def coil_shape(self):
        """The resting coil: where its spiral sits and how big it is."""
        m, r = self.body, self.r
        spacing = 2.15 * r
        inner = m.get("coil_radius", 0.05)
        front = self.length * 0.3  # the neck and head lie over the coils
        outer = math.sqrt((self.length - front) * spacing / math.pi + inner * inner)
        centre = np.array((0.0, outer * 0.22, 0.0))
        return centre, outer, inner, spacing

    def spiral(self, centre, outer, inner, spacing):
        """The coil from its outer end (on the right side) winding inward, as (x, y, h)."""
        out, phi = [], 0.0
        step = 0.12
        radius = outer
        while radius > inner * 0.6 and phi < 40:
            radius = max(inner, outer - spacing * phi / (2 * math.pi))
            out.append((centre[0] + radius * math.cos(phi), centre[1] + radius * math.sin(phi), 0.0))
            phi += step
            if radius <= inner:
                break
        return out

    def coil_front(self, centre, outer, key):
        """Control points for the neck and head over the coil: key 'rest', 'cock', 'lunge'
        or 'recoil' (the head flung back and up from a blow)."""
        r, length = self.r, self.length
        top = 2.0 * r  # lying on top of the coils
        cy = centre[1]
        if key == "rest":
            return [(0.0, cy - outer * 0.72, top * 1.15), (outer * 0.38, cy - outer * 0.55, top),
                    (outer * 0.82, cy - outer * 0.3, top * 0.55)]
        if key == "cock":  # the front third reared up into an S, head drawn back
            return [(0.0, cy - outer * 0.42, top + length * 0.2),
                    (outer * 0.12, cy - outer * 0.3 + length * 0.05, top + length * 0.09),
                    (outer * 0.55, cy - outer * 0.5, top * 0.9)]
        if key == "lunge":  # flung forward past the front of the coil, low
            return [(0.0, cy - outer - length * 0.36, r * 0.4),
                    (outer * 0.1, cy - outer - length * 0.13, r * 0.9),
                    (outer * 0.6, cy - outer * 0.62, top * 0.6)]
        # recoil
        return [(outer * 0.05, cy - outer * 0.45, top + length * 0.12),
                (outer * 0.3, cy - outer * 0.42, top * 1.2),
                (outer * 0.82, cy - outer * 0.3, top * 0.55)]

    def coil_poly(self, weights, breathe=0.0, sway=0.0):
        """The coiled body with its front a blend of the keyed neck shapes."""
        centre, outer, inner, spacing = self.coil_shape()
        outer *= 1 + breathe
        front = np.zeros((3, 3))
        total = 0.0
        for key, w in weights.items():
            front += np.array(self.coil_front(centre, outer, key)) * w
            total += w
        front /= max(total, 1e-9)
        front[0, 0] += sway
        front[1, 0] += sway * 0.4
        coil = self.spiral(centre, outer, inner, spacing)
        return catmull_rom(list(front) + coil[::2], 10)

    def wave_poly(self, phase, amplitude, wavelength, lift=0.0):
        """A lateral sine wave down the body, travelling back at one wavelength per cycle."""
        length = self.length
        head_y = -length * 0.5 + head_length(self.body) * 0.5
        out = []
        steps = 90
        for k in range(steps + 1):
            sigma = length * 1.25 * k / steps
            env = 0.45 + 0.55 * smooth(sigma / (length * 0.3))
            x = amplitude * env * math.sin(2 * math.pi * (phase - sigma / wavelength))
            h = lift * max(0.0, 1 - sigma / (length * 0.12))
            out.append((x, head_y + sigma, h))
        return np.array(out)

    def blend(self, a, b, k):
        """A curve between two others, matched point for point by arc length."""
        stations = np.linspace(0, self.length * 1.05, 120)
        pa, pb = resample(a, stations), resample(b, stations)
        return pa + (pb - pa) * k

    # ----- motions -----------------------------------------------------------------
    def flicks(self, phase, times):
        """The tongue: out and back quickly at each of these phases."""
        return max(bump(phase, t - 0.06, t, t + 0.08) for t in times)

    def motion_idle(self):
        def make(phase):
            wave = math.sin(2 * math.pi * phase)
            pose = Pose(self.coil_poly({"rest": 1.0}, breathe=0.012 * wave,
                                       sway=self.r * 0.35 * math.sin(2 * math.pi * phase + 0.6)))
            pose.tongue = self.flicks(phase, (0.25, 0.4))
            pose.jaw = math.radians(4) * pose.tongue
            pose.level = 0.9
            return pose
        return 2.6 * math.sqrt(self.size), 0.0, make

    def motion_slither(self):
        k = self.size
        wavelength = self.length * 0.62
        period = 0.8 * math.sqrt(k)
        amplitude = self.length * 0.085

        def make(phase):
            pose = Pose(self.wave_poly(phase, amplitude, wavelength, lift=self.r * 0.6))
            pose.tongue = self.flicks(phase, (0.55,))
            pose.level = 1.0
            return pose
        return period, wavelength / period, make

    def motion_strike(self):
        def make(t):
            cock = bump(t, 0.0, 0.3, 0.46)
            lunge = bump(t, 0.36, 0.5, 0.86)
            rest = max(0.0, 1 - cock - lunge)
            pose = Pose(self.coil_poly({"rest": rest + 1e-6, "cock": cock, "lunge": lunge}))
            pose.jaw = math.radians(70) * bump(t, 0.3, 0.46, 0.62)
            pose.level = 0.85
            pose.head_pitch = math.radians(10) * cock - math.radians(8) * lunge
            pose.tongue = self.flicks(t, (0.15,)) * (1 - cock)
            return pose
        return 0.75 * math.sqrt(self.size), 0.0, make

    def motion_flinch(self):
        def make(t):
            hit = bump(t, 0.0, 0.22, 1.0)
            pose = Pose(self.coil_poly({"rest": 1 - hit + 1e-6, "recoil": hit}))
            pose.jaw = math.radians(35) * hit
            pose.head_pitch = math.radians(20) * hit
            return pose
        return 0.45 * math.sqrt(self.size), 0.0, make

    def motion_collapse(self):
        limp = self.wave_poly(0.3, self.length * 0.12, self.length * 0.9)

        def make(t):
            writhe = smooth(t / 0.55)
            coil = self.coil_poly({"rest": 1.0 - 0.6 * bump(t, 0.0, 0.2, 0.5) + 1e-6,
                                   "recoil": 0.6 * bump(t, 0.0, 0.2, 0.5)})
            pose = Pose(self.blend(coil, limp, writhe))
            over = smooth((t - 0.35) / 0.55)
            # Rolling belly up from the tail forward, the head last and least.
            pose.roll = [math.radians(150) * over * (0.35 + 0.65 * i / (self.n - 1)) for i in range(self.n)]
            pose.jaw = math.radians(25) * smooth((t - 0.2) / 0.5)
            pose.level = 1.0
            return pose
        return 1.1 * math.sqrt(self.size), 0.0, make
