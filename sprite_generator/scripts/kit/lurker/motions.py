"""Procedural motion for the bog lurker (imported inside Blender).

Each tentacle's pose is a heading along its length: a pitch (up from the ground) and a yaw
(round from the way it leaves the body) at every share u of it, from root to tip. The curve is
traced from its root by those headings, a step at a time, so it never stretches; it is kept
on or above the ground; and its pivots are set along it with +Y down the tentacle and the top
turned up, as the serpent's spine is. The mound itself breathes, squats and rears by its
pivot's scale and position, and its maw gapes by the mouth pivot's.

Motions:
  idle      the tentacles lying spread on the ground, stirring, the arms' tips raised and
            tasting the air; the mound breathing
  creep     dragging itself along: waves rolling down every tentacle, the arms reaching
            ahead, the mound heaving
  lash      the two arms rear up and back over the mound, then slam down on the ground ahead,
            the maw gaping (its attack)
  grab      one arm drawn back, then flung straight out ahead along the ground and its tip
            curled round what it caught, then drawn back in (its pull; the game draws the reach
            beyond the cell)
  lurk      sunk in the bog: the other tentacles coiled tight under the mound, only the two
            arms reared up out of it and swaying, their tips curling (the game draws it sunk
            below the waterline, so only the arms show)
  flinch    every tentacle snatched up and curled in, the mound squashed
  collapse  the tentacles writhe and then lie limp and splayed, the mound sinking; terminal

And for one in deep water (a body with a waterline, the kraken: height 0 is the surface, and what
is under it is cut away):
  swell        surfaced: the head riding the water, the arms reared up out of it and swaying, the
               other tentacles looping up and back under
  submerged    sunk: the crown of the head just awash (the game draws only its ripple)
  surface      up out of the water with its tentacles thrown up round it
  sink         back down
  peck         drawn up and back with the beak wide, then lunging forward and snapping it shut
  fling        the arms and the front tentacles coiled back over the head, then flung out low
               ahead and held there (the game draws the long reach), then drawn in
  recoil       struck: the head jerked back, the tentacles snatched in
  founder      a last thrash, then it rolls on its side and lies half awash; terminal
"""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

from kit.lurker.body import (radius_at, segment_count, stations, tentacle_angle, tentacle_base,
                             tentacle_count, tentacle_length)
from kit.motion import bump, smooth

STEPS = 48


def resample(poly, at):
    """Points along the polyline at these arc lengths; past its end it runs straight on."""
    poly = np.asarray(poly, dtype=np.float64)
    steps = np.linalg.norm(np.diff(poly, axis=0), axis=1)
    lengths = np.concatenate([[0.0], np.cumsum(steps)])
    out = []
    for s in at:
        if s >= lengths[-1]:
            tail = poly[-1] - poly[-2]
            out.append(poly[-1] + tail / max(np.linalg.norm(tail), 1e-9) * (s - lengths[-1]))
            continue
        i = max(0, min(len(poly) - 2, int(np.searchsorted(lengths, s, side="right")) - 1))
        k = (s - lengths[i]) / max(lengths[i + 1] - lengths[i], 1e-12)
        out.append(poly[i] + (poly[i + 1] - poly[i]) * k)
    return np.array(out)


class Pose:
    def __init__(self, n):
        self.pitch = [lambda u: 0.0] * n   # per tentacle: radians up from level at share u
        self.yaw = [lambda u: 0.0] * n     # per tentacle: radians round from its own way out
        self.offset = Vector((0, 0, 0))    # the mound's shift (forward is -Y)
        self.scale = (1.0, 1.0, 1.0)       # the mound's
        self.mouth = 0.0                   # 0 shut, 1 gaping
        self.tilt = 0.0                    # the head's nod, radians (forward is positive)
        self.roll = 0.0                    # and its roll to one side


class Animator:
    """Same apply(local, hip) call as the humanoid Retargeter."""

    def __init__(self, joints, body):
        self.joints, self.body = joints, body
        self.n = tentacle_count(body)
        self.segs = segment_count(body)
        self.size = body.get("motion_scale", body["arm_length"] / 1.5)
        for i in range(self.n):
            for k in range(self.segs):
                joints[f"t{i}_{k}"].rotation_mode = "QUATERNION"

    # ----- headings to pivots ----------------------------------------------------
    def trace(self, i, pose, hip):
        """Tentacle i's curve, (x, y, h) from its root, traced by the pose's headings."""
        m = self.body
        length = tentacle_length(m, i)
        a = tentacle_angle(m, i)
        bx, by = tentacle_base(m, i)
        p = np.array((bx + hip.x, by + hip.y, hip.z if m.get("waterline") else 0.0))
        out = [p.copy()]
        step = length * 1.08 / STEPS
        for k in range(STEPS):
            u = min(1.0, (k + 0.5) / STEPS)
            pitch, yaw = pose.pitch[i](u), pose.yaw[i](u)
            h = a + yaw
            d = np.array((math.cos(pitch) * math.sin(h), -math.cos(pitch) * math.cos(h), math.sin(pitch)))
            p = p + d * step
            if not m.get("waterline"):
                p[2] = max(0.0, p[2])
            out.append(p.copy())
        return np.array(out)

    def solve(self, pose):
        m = self.body
        hip = pose.offset
        tentacles = []
        for i in range(self.n):
            st = stations(m, i)
            length = tentacle_length(m, i)
            pts = resample(self.trace(i, pose, hip), st)
            z = np.array([radius_at(m, i, s / length) for s in st]) + pts[:, 2]
            centres = np.c_[pts[:, 0], pts[:, 1], z]
            segs = []
            for k in range(self.segs):
                lo, hi = centres[max(0, k - 1)], centres[min(self.segs - 1, k + 1)]
                tangent = (hi - lo) / max(np.linalg.norm(hi - lo), 1e-9)
                segs.append((Vector(centres[k]), self.frame(tangent)))
            tentacles.append(segs)
        return {"tentacles": tentacles, "scale": pose.scale, "mouth": pose.mouth,
                "tilt": pose.tilt, "roll": pose.roll}, hip.copy()

    @staticmethod
    def frame(tangent):
        """The rotation turning +Y along the tangent with the top as near up as it goes."""
        y = Vector(tangent).normalized()
        up = Vector((0, 0, 1))
        if abs(y.dot(up)) > 0.995:
            up = Vector((0, -1, 0))
        z = (up - y * up.dot(y)).normalized()
        x = y.cross(z)
        return Matrix((x, y, z)).transposed().to_quaternion()

    def apply(self, local, hip):
        j = self.joints
        j["body"].location = hip
        j["body"].scale = local["scale"]
        gape = max(0.0, min(1.0, local["mouth"]))
        j["mouth"].scale = (1.0, 1.0, 1.0 + 2.4 * gape)
        j["body"].rotation_euler = (local["tilt"], local["roll"], 0.0)
        j["jaw"].rotation_euler.x = 0.75 * gape
        for i, segs in enumerate(local["tentacles"]):
            for k, (loc, rot) in enumerate(segs):
                j[f"t{i}_{k}"].location = loc
                j[f"t{i}_{k}"].rotation_quaternion = rot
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

    # ----- shared shapes -------------------------------------------------------------
    def lying(self, i, t, stir=1.0):
        """A tentacle at rest on the ground: arched up off the mantle, then lying along the
        ground with a slow sway, the arms' tips lifted. Returns (pitch, yaw) functions."""
        w = 2 * math.pi * (t + 0.37 * i)
        arm = i < 2
        lift = (0.5 if arm else 0.14) * (0.65 + 0.35 * math.sin(w))

        def pitch(u):
            arch = 0.45 * (1 - smooth(u / 0.18)) - 0.5 * bump(u, 0.08, 0.2, 0.36)
            return arch + lift * stir * smooth((u - 0.62) / 0.38)

        curl = (0.9 if i % 2 else -0.9) * (0.7 if arm else 1.0)  # each tip curled aside

        def yaw(u):
            return stir * (0.3 * math.sin(w - 2.6 * u) * u + curl * smooth((u - 0.5) / 0.5) ** 1.5)
        return pitch, yaw

    def toward_front(self, i, share):
        """Yaw turning tentacle i a share of the way to point straight ahead."""
        return -tentacle_angle(self.body, i) * share

    # ----- motions -----------------------------------------------------------------
    def motion_idle(self):
        def make(t):
            pose = Pose(self.n)
            for i in range(self.n):
                pose.pitch[i], pose.yaw[i] = self.lying(i, t)
            b = math.sin(2 * math.pi * t)
            pose.scale = (1 + 0.025 * b, 1 + 0.025 * b, 1 - 0.035 * b)
            pose.mouth = 0.08 + 0.06 * max(0.0, b)
            return pose
        return 3.0 * math.sqrt(self.size), 0.0, make

    def motion_creep(self):
        period = 1.8 * math.sqrt(self.size)
        speed = 0.42 * self.size / period * 1.8

        def make(t):
            pose = Pose(self.n)
            w = 2 * math.pi * t
            for i in range(self.n):
                base_p, _ = self.lying(i, t, 0.5)
                ph = w + 0.9 * i
                fore = self.toward_front(i, 0.25) if i < 2 else 0.0

                def yaw(u, ph=ph, fore=fore):
                    return fore + 0.38 * math.sin(ph - 4.0 * u) * (0.3 + 0.7 * u)

                def pitch(u, ph=ph, base_p=base_p, arm=i < 2):
                    reach = (0.35 if arm else 0.12) * max(0.0, math.sin(ph - 3.0 * u)) * u
                    return base_p(u) + reach
                pose.pitch[i], pose.yaw[i] = pitch, yaw
            heave = math.sin(2 * w)
            pose.offset = Vector((0, -0.02 * math.sin(w), 0.012 * max(0.0, heave)))
            pose.scale = (1 - 0.03 * heave, 1 + 0.05 * heave, 1 + 0.04 * heave)
            pose.mouth = 0.1
            return pose
        return period, speed, make

    def motion_lash(self):
        def make(t):
            pose = Pose(self.n)
            raise_ = bump(t, 0.0, 0.34, 0.5)
            slam = bump(t, 0.38, 0.52, 0.9)
            rest = max(0.0, 1 - raise_ - slam)
            for i in range(self.n):
                rp, ry = self.lying(i, 0.0)
                if i < 2:
                    fr, fs = self.toward_front(i, 0.55), self.toward_front(i, 0.85)

                    def pitch(u, rp=rp):
                        up = 1.25 + 1.5 * u            # reared up and curling back over the mound
                        down = 0.95 - 2.5 * u          # arched over and down onto the ground ahead
                        return rp(u) * rest + up * raise_ + down * slam

                    def yaw(u, ry=ry, fr=fr, fs=fs):
                        return ry(u) * rest + fr * raise_ + fs * slam
                else:
                    brace = raise_ + slam

                    def pitch(u, rp=rp, brace=brace):
                        return rp(u) + 0.35 * brace * (1 - u)
                    yaw = ry
                pose.pitch[i], pose.yaw[i] = pitch, yaw
            pose.offset = Vector((0, 0.05 * raise_ - 0.07 * slam, 0.02 * raise_))
            pose.scale = (1.0 - 0.03 * raise_, 1.0, 1.0 + 0.1 * raise_ - 0.08 * slam)
            pose.mouth = 0.15 + 0.85 * bump(t, 0.25, 0.5, 0.8)
            return pose
        return 1.1 * math.sqrt(self.size), 0.0, make

    def motion_grab(self):
        def make(t):
            pose = Pose(self.n)
            # Matches the game's drawn reach: out from 0.3 to 0.45, held to 0.6, back by 0.72.
            cock = bump(t, 0.0, 0.22, 0.34)
            out = smooth((t - 0.28) / 0.17) * (1 - smooth((t - 0.6) / 0.14))
            grip = bump(t, 0.42, 0.55, 0.7)
            for i in range(self.n):
                rp, ry = self.lying(i, t * 0.3)
                if i == 0:
                    ahead = self.toward_front(i, 1.0)

                    def pitch(u, rp=rp):
                        drawn = 1.1 + 2.2 * u       # coiled up and back, ready to throw
                        flung = 0.22 - 0.5 * u      # straight out ahead, low along the ground
                        curl = 3.6 * smooth((u - 0.72) / 0.28) * grip  # the tip wrapped round
                        rest = max(0.0, 1 - cock - out)
                        return rp(u) * rest + drawn * cock + (flung + curl) * out

                    def yaw(u, ry=ry, ahead=ahead):
                        rest = max(0.0, 1 - cock - out)
                        return ry(u) * rest + ahead * 0.5 * cock + ahead * out
                elif i == 1:
                    def pitch(u, rp=rp):
                        return rp(u) + 0.5 * (cock + out) * smooth((u - 0.3) / 0.7)
                    yaw = ry
                else:
                    pitch, yaw = rp, ry
                pose.pitch[i], pose.yaw[i] = pitch, yaw
            pose.offset = Vector((0, 0.04 * cock - 0.05 * out, 0))
            pose.scale = (1.0, 1.0, 1.0 + 0.06 * cock)
            pose.mouth = 0.1 + 0.6 * out
            return pose
        return 1.0 * math.sqrt(self.size), 0.0, make

    def motion_lurk(self):
        def make(t):
            pose = Pose(self.n)
            w = 2 * math.pi * t
            for i in range(self.n):
                if i < 2:
                    side = 1 if i == 0 else -1
                    ph = w + 1.7 * i

                    def pitch(u, ph=ph):
                        # nearly upright, bowing a little and nodding at the tip
                        return 1.38 - 0.35 * u + 0.12 * math.sin(ph - 2.0 * u) * u

                    def yaw(u, ph=ph, side=side, i=i):
                        lean = self.toward_front(i, 0.4)
                        return lean + 0.25 * math.sin(ph - 1.5 * u) * u + side * 1.6 * smooth((u - 0.6) / 0.4)
                else:
                    turn = 1 if i % 2 else -1

                    def pitch(u):
                        return -0.2 * (1 - smooth(u / 0.2))

                    def yaw(u, turn=turn):
                        return turn * (1.6 + 3.2 * u)   # wound in a tight coil beside the mound
                pose.pitch[i], pose.yaw[i] = pitch, yaw
            b = math.sin(w)
            pose.scale = (1.0, 1.0, 0.9 - 0.03 * b)
            pose.mouth = 0.0
            return pose
        return 4.0 * math.sqrt(self.size), 0.0, make

    def motion_flinch(self):
        def make(t):
            pose = Pose(self.n)
            hit = bump(t, 0.0, 0.22, 1.0)
            for i in range(self.n):
                rp, ry = self.lying(i, 0.0)

                def pitch(u, rp=rp):
                    return rp(u) * (1 - hit) + (0.8 + 2.0 * u) * hit
                pose.pitch[i], pose.yaw[i] = pitch, ry
            pose.offset = Vector((0, 0.05 * hit, 0))
            pose.scale = (1 + 0.08 * hit, 1 + 0.08 * hit, 1 - 0.16 * hit)
            pose.mouth = 0.6 * hit
            return pose
        return 0.5 * math.sqrt(self.size), 0.0, make

    def motion_collapse(self):
        def make(t):
            pose = Pose(self.n)
            writhe = bump(t, 0.0, 0.18, 0.6)
            settle = smooth((t - 0.3) / 0.6)
            for i in range(self.n):
                w = 2 * math.pi * (t * 3 + 0.37 * i)
                splay = 0.3 * math.sin(i * 1.7 + 0.4)
                rp, ry = self.lying(i, 0.0)

                def pitch(u, rp=rp, w=w):
                    return rp(u) * (1 - settle) + (0.6 + 1.2 * u) * writhe * max(0.0, math.sin(w)) \
                        - 0.1 * settle * (1 - u)

                def yaw(u, w=w, splay=splay, ry=ry):
                    return ry(u) + 0.55 * writhe * math.sin(w - 3 * u) * u + splay * settle * u
                pose.pitch[i], pose.yaw[i] = pitch, yaw
            pose.scale = (1 + 0.12 * settle, 1 + 0.12 * settle, 1 - 0.45 * settle)
            pose.offset = Vector((0, 0, 0))
            pose.mouth = 0.5 * writhe + 0.35 * settle
            return pose
        return 1.4 * math.sqrt(self.size), 0.0, make

    # ----- in deep water (the kraken) ------------------------------------------------
    RIDE = -0.3    # how low the head rides, surfaced, as a share of its height
    UNDER = -1.6   # and sunk: only its crown breaks the water

    def risen(self, i, t, up=1.0):
        """A tentacle out of the water: the arms (and every third) rear up and curl at the tip,
        the others loop up and dive back under. `up` 0 hangs it down out of sight."""
        w = 2 * math.pi * (t + 0.31 * i)
        rears = i < 2 or i % 3 == 0
        side = 1 if tentacle_angle(self.body, i) > 0 else -1

        def pitch(u):
            if rears:
                high = 1.15 + 0.25 * math.sin(w) * u - 0.9 * smooth((u - 0.55) / 0.45)
            else:
                high = 1.2 - 2.7 * smooth((u - 0.12) / 0.7) + 0.16 * math.sin(w - 2 * u)
            return high * up - 1.1 * (1 - up)

        def yaw(u):
            curl = side * (1.9 if rears else 0.7) * smooth((u - 0.5) / 0.5)
            return curl * up + 0.22 * math.sin(w - 2.4 * u) * u
        return pitch, yaw

    def deep(self, t, height, up, mouth=0.0):
        """A pose with the head at `height` (0 riding the water, 1 sunk) and the tentacles `up`."""
        pose = Pose(self.n)
        for i in range(self.n):
            pose.pitch[i], pose.yaw[i] = self.risen(i, t, up)
        H = self.body["dome_height"]
        pose.offset = Vector((0, 0, H * (self.RIDE + (self.UNDER - self.RIDE) * height)))
        pose.mouth = mouth
        return pose

    def motion_swell(self):
        def make(t):
            b = math.sin(2 * math.pi * t)
            pose = self.deep(t, 0.035 + 0.035 * b, 1.0, 0.12 + 0.1 * max(0.0, -b))
            pose.scale = (1 + 0.02 * b, 1 + 0.02 * b, 1 - 0.02 * b)
            pose.tilt = 0.05 * math.sin(2 * math.pi * t + 1.2)
            return pose
        return 2.6, 0.0, make

    def motion_submerged(self):
        def make(t):
            return self.deep(t, 1.0 + 0.03 * math.sin(2 * math.pi * t), 0.0)
        return 2.4, 0.0, make

    def motion_surface(self):
        def make(t):
            rise = smooth(t / 0.62)
            over = bump(t, 0.4, 0.62, 0.95)      # up past where it will ride, then settling
            pose = self.deep(0.0, 1.0 - rise - 0.16 * over, smooth((t - 0.12) / 0.6), 0.9 * bump(t, 0.35, 0.65, 1.0) + 0.12 * rise)
            pose.tilt = -0.3 * over
            return pose
        return 1.0, 0.0, make

    def motion_sink(self):
        def make(t):
            pose = self.deep(0.0, smooth((t - 0.1) / 0.9), 1 - smooth(t / 0.75), 0.12 * (1 - t))
            pose.tilt = -0.18 * bump(t, 0.0, 0.4, 1.0)
            return pose
        return 1.1, 0.0, make

    def motion_peck(self):
        def make(t):
            back, fore = bump(t, 0.0, 0.32, 0.5), bump(t, 0.36, 0.52, 1.0)
            pose = self.deep(0.0, 0.05 * back + 0.14 * fore, 1.0, max(0.12, bump(t, 0.05, 0.38, 0.56)))
            R = self.body["dome_radius"]
            pose.offset = pose.offset + Vector((0, 0.3 * R * back - 0.75 * R * fore, 0))
            pose.tilt = -0.34 * back + 0.24 * fore
            return pose
        return 1.05, 0.0, make

    def motion_fling(self):
        def make(t):
            cock = bump(t, 0.0, 0.3, 0.44)
            out = smooth((t - 0.32) / 0.12) * (1 - smooth((t - 0.76) / 0.24))
            pose = self.deep(0.0, -0.1 * cock + 0.06 * out, 1.0, 0.2 + 0.6 * max(cock, out))
            rest = max(0.0, 1 - cock - out)
            for i in range(self.n):
                if i >= 4:
                    continue
                rp, ry = pose.pitch[i], pose.yaw[i]
                ahead = self.toward_front(i, 0.8)

                def pitch(u, rp=rp):
                    return rp(u) * rest + (1.2 + 1.3 * u) * cock + (0.85 - 1.0 * u) * out

                def yaw(u, ry=ry, ahead=ahead):
                    return ry(u) * rest + ahead * 0.3 * cock + ahead * out
                pose.pitch[i], pose.yaw[i] = pitch, yaw
            R = self.body["dome_radius"]
            pose.offset = pose.offset + Vector((0, 0.14 * R * cock - 0.18 * R * out, 0))
            pose.tilt = -0.2 * cock + 0.16 * out
            return pose
        return 1.7, 0.0, make

    def motion_recoil(self):
        def make(t):
            hit = bump(t, 0.0, 0.25, 1.0)
            pose = self.deep(0.0, 0.1 * hit, 1.0, 0.12 + 0.8 * hit)
            for i in range(self.n):
                rp = pose.pitch[i]
                pose.pitch[i] = lambda u, rp=rp: rp(u) + 0.7 * hit * (1 - 0.5 * u)
            pose.offset = pose.offset + Vector((0, 0.16 * self.body["dome_radius"] * hit, 0))
            pose.tilt = -0.25 * hit
            return pose
        return 0.5, 0.0, make

    def motion_founder(self):
        def make(t):
            thrash = bump(t, 0.0, 0.2, 0.6)
            limp = smooth((t - 0.3) / 0.6)
            pose = self.deep(2.0 * t * (1 - limp), 0.24 * limp - 0.12 * thrash, 1.0, 0.8 * thrash + 0.55 * limp)
            for i in range(self.n):
                rp, ry = pose.pitch[i], pose.yaw[i]
                lift = -self.RIDE * self.body["dome_height"] + 0.24 * limp * (self.RIDE - self.UNDER) * self.body["dome_height"]
                length = tentacle_length(self.body, i)
                splay = 0.5 * math.sin(i * 1.7 + 0.4)

                def pitch(u, rp=rp, lift=lift, length=length):
                    # up to the surface, then lying along it, a little awash
                    flat = 1.2 * (1 - smooth(u / max(0.2, 1.7 * lift / length))) - 0.03
                    return rp(u) * (1 - limp) + flat * limp + 0.5 * thrash * math.sin(9 * t + i)

                def yaw(u, ry=ry, splay=splay):
                    return ry(u) * (1 - 0.6 * limp) + splay * limp * u
                pose.pitch[i], pose.yaw[i] = pitch, yaw
            pose.roll = 0.7 * limp
            pose.tilt = -0.2 * thrash
            return pose
        return 2.0, 0.0, make
