"""Lurker parts: eyes, the maw, warts over the mound, suckers under the tentacles, and the
kraken's: a bulbous mantle, brows, and a hooked beak."""
import math
import random

from kit import part
from kit.lurker.body import tentacle_count

UNDER = -math.pi / 2


@part("lurker_eyes", materials=["eye", "pupil"])
def part_lurker_eyes(lurker, spec):
    """Bulging eyes on the front of the mound, above the maw, each with a slot of a pupil;
    count 2 or 4 (a smaller pair outside the first), `spread` how far round they stand."""
    b, m = lurker.b, lurker.body
    R, H = m["dome_radius"], m["dome_height"]
    body = lurker.joints["body"]
    eye, pupil = spec.get("eye", "eye"), spec.get("pupil", "ink")
    size = R * 0.13 * spec.get("size", 1.0)
    rows = [(spec.get("spread", 0.32), 1.0)] + ([(0.62, 0.7)] if spec.get("count", 2) >= 4 else [])
    for spread, k in rows:
        for side in (-1, 1):
            a = side * spread
            x, y = R * 0.86 * math.sin(a), -R * 0.86 * math.cos(a)
            z = H * (0.72 if k == 1.0 else 0.62)
            b.ball(body, (x, y, z), (size * k, size * k, size * k), eye)
            b.ball(body, (x * 1.08, y - size * k * 0.7, z), (size * k * 0.5, size * k * 0.2, size * k * 0.75), pupil)
            # a heavy lid over each eye
            b.ball(body, (x, y + size * 0.1, z + size * k * 0.55), (size * k * 1.2, size * k * 1.1, size * k * 0.45),
                   spec.get("material", "skin"))


@part("maw", materials=["teeth"])
def part_maw(lurker, spec):
    """A wide lipless slit of a mouth low on the front of the mound, on the mouth pivot (so
    it gapes as the motions scale it), with a row of pale hooked teeth along its upper edge."""
    b, m = lurker.b, lurker.body
    R = m["dome_radius"]
    mouth = lurker.joints["mouth"]
    b.ball(mouth, (0, 0, 0), (R * 0.42, R * 0.12, R * 0.1), spec.get("material", "ink"))
    teeth = spec.get("teeth")
    if teeth:
        from kit.shapes import cone
        count = spec.get("count", 7)
        for i in range(count):
            x = R * 0.36 * (2 * i / (count - 1) - 1)
            cone(b, mouth, (x, -R * 0.06, R * 0.06), R * 0.03, 0.002, R * 0.08, teeth, (math.pi, 0, 0))


@part("warts")
def part_warts(lurker, spec):
    """Warty lumps scattered over the mound."""
    b, m = lurker.b, lurker.body
    R, H = m["dome_radius"], m["dome_height"]
    body = lurker.joints["body"]
    rng = random.Random(spec.get("seed", 7))
    for _ in range(spec.get("count", 16)):
        a = rng.uniform(0, 2 * math.pi)
        up = rng.uniform(0.25, 1.2)
        # a point on the dome's surface
        x, y = R * math.sin(up) * math.cos(a), R * 1.05 * math.sin(up) * math.sin(a)
        z = H * 0.5 + H * 0.5 * math.cos(up)
        if y < -R * 0.55 and z < H * 0.85:
            continue  # keep the face clear
        r = R * rng.uniform(0.06, 0.12)
        b.ball(body, (x, y, z), (r, r, r * 0.7), spec.get("material", "skin"))


@part("suckers")
def part_suckers(lurker, spec):
    """A pale strip of suckers down the underside of every tentacle, showing at the edges,
    and wholly when a tentacle rears up or curls."""
    half = math.radians(spec.get("width_deg", 60))
    for i in range(tentacle_count(lurker.body)):
        lurker.loft(i, f"suckers_{i}", 0.12, 0.98, (UNDER - half, UNDER + half), 1.06,
                    spec.get("material", "sucker"))


@part("mantle", materials=["blotch"])
def part_mantle(lurker, spec):
    """A great smooth sac of a head swelling up behind the face and leaning back to a blunt
    point, with paler blotches over it."""
    b, m = lurker.b, lurker.body
    R, H = m["dome_radius"], m["dome_height"]
    body = lurker.joints["body"]
    material = spec.get("material", "skin")
    spine = []
    for k in range(15):
        t = k / 14
        a = 0.35 + 0.75 * t                      # leaning back further as it rises
        y, z = R * (-0.05 + 1.15 * t * math.sin(a)), H * 0.62 + H * 0.95 * t * math.cos(a * 0.7)
        r = R * (0.86 + 0.12 * math.sin(math.pi * min(1.0, t * 1.5))) * (1 - 0.62 * t ** 2.4)
        spine.append((y, z, r))
        b.ball(body, (0, y, z), (r, r, r * 0.8), material)
    if "blotch" in spec:
        rng = random.Random(spec.get("seed", 3))
        for _ in range(spec.get("count", 14)):
            y, z, r = spine[rng.randint(2, 12)]
            a, up = rng.uniform(0, 2 * math.pi), rng.uniform(0.1, 1.1)
            size = R * rng.uniform(0.07, 0.17)
            at = (r * math.cos(up) * math.sin(a), y + r * math.cos(up) * math.cos(a), z + r * 0.8 * math.sin(up))
            b.ball(body, at, (size, size, size * 0.6), spec["blotch"], (0, 0, a))


@part("brows")
def part_brows(lurker, spec):
    """A heavy ridge over each eye, slanting down to the beak: a scowl."""
    b, m = lurker.b, lurker.body
    R, H = m["dome_radius"], m["dome_height"]
    body = lurker.joints["body"]
    for side in (-1, 1):
        a = side * spec.get("spread", 0.5)
        at = (R * 0.98 * math.sin(a), -R * 0.98 * math.cos(a), H * 0.93)
        b.ball(body, at, (R * 0.34, R * 0.17, R * 0.13), spec.get("material", "skin"), (0, -side * 0.42, a))


@part("beak", materials=["lower", "gape"])
def part_beak(lurker, spec):
    """A parrot's beak on the front of the head: the upper half hooked down over the lower,
    which hangs on the jaw hinge and drops as the mouth opens on a dark gullet."""
    b, m = lurker.b, lurker.body
    R, H = m["dome_radius"], m["dome_height"]
    size = spec.get("size", 1.0) * R
    horn, lower = spec.get("material", "beak"), spec.get("lower", spec.get("material", "beak"))
    body, jaw = lurker.joints["body"], lurker.joints["jaw"]
    y0, z0 = -R * 0.8, H * m.get("jaw_height", 0.3) + size * 0.12
    b.ball(body, (0, y0 + size * 0.02, z0 - size * 0.12), (size * 0.27, size * 0.12, size * 0.26), spec.get("gape", "ink"))
    # Forward and down along a hook, thinning to its point.
    count = 11
    for k in range(count):
        t = k / (count - 1)
        a = 1.95 * t
        y = y0 - size * 0.4 * math.sin(a)
        z = z0 + size * (0.12 - 0.33 * (1 - math.cos(a)))
        r = size * (0.27 * (1 - t) ** 0.8 + 0.025)
        b.ball(body, (0, y, z), (r * 0.85, r, r), horn)
    # The lower half, from the hinge: shorter, its tip turned up behind the hook.
    dy = y0 + R * 0.72
    for k in range(8):
        t = k / 7
        b.ball(jaw, (0, dy - size * 0.32 * t, -size * (0.12 - 0.08 * t * t)), (size * (0.19 * (1 - t) + 0.03),) * 3, lower)
