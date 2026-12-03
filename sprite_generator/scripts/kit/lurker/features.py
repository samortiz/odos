"""Bog lurker parts: eyes, the maw, warts over the mound, and suckers under the tentacles."""
import math
import random

from kit import part
from kit.lurker.body import tentacle_count

UNDER = -math.pi / 2


@part("lurker_eyes", materials=["eye", "pupil"])
def part_lurker_eyes(lurker, spec):
    """Bulging eyes on the front of the mound, above the maw, each with a slot of a pupil;
    count 2 or 4 (a smaller pair outside the first)."""
    b, m = lurker.b, lurker.body
    R, H = m["dome_radius"], m["dome_height"]
    body = lurker.joints["body"]
    eye, pupil = spec.get("eye", "eye"), spec.get("pupil", "ink")
    size = R * 0.13 * spec.get("size", 1.0)
    rows = [(0.32, 1.0)] + ([(0.62, 0.7)] if spec.get("count", 2) >= 4 else [])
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
