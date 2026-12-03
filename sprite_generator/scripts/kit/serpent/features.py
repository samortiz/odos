"""Snake parts: the face, the tongue, markings down the back, the belly, a rattle, a hood."""
import math

from kit import part
from kit.serpent.body import radius_at, segment_count
from kit.shapes import cone

TOP = math.pi / 2
UNDER = -math.pi / 2


@part("serpent_face", materials=["eye", "pupil"])
def part_serpent_face(snake, spec):
    """Eyes set high on the sides of the head, under a jutting brow scale, each with a slit
    pupil."""
    b, hr, head = snake.b, snake.body["head_radius"], snake.joints["head"]
    eye = spec.get("eye", "eye")
    pupil = spec.get("pupil", "ink")
    brow = spec.get("material", "head" if "head" in b.colors else "skin")
    for side in (-1, 1):
        b.ball(head, (side * hr * 0.6, -hr * 1.02, hr * 0.26), (hr * 0.25, hr * 0.27, hr * 0.25), eye)
        b.ball(head, (side * hr * 0.8, -hr * 1.06, hr * 0.26), (hr * 0.05, hr * 0.07, hr * 0.2), pupil)
        b.ball(head, (side * hr * 0.55, -hr * 1.0, hr * 0.48), (hr * 0.28, hr * 0.36, hr * 0.1), brow,
               (0, side * math.radians(-18), 0))


@part("tongue")
def part_tongue(snake, spec):
    """A forked tongue, flicked out by the motions (its pivot is scaled from nothing)."""
    b, hr, tongue = snake.b, snake.body["head_radius"], snake.joints["tongue"]
    material = spec.get("material", "tongue")
    length = hr * spec.get("length", 1.8)
    cone(b, tongue, (0, -length * 0.3, 0), hr * 0.09, hr * 0.07, length * 0.6, material,
         (math.radians(90), 0, 0))
    for side in (-1, 1):
        cone(b, tongue, (side * hr * 0.1, -length * 0.78, 0), hr * 0.06, hr * 0.015, length * 0.42,
             material, (math.radians(90), 0, side * math.radians(-28)))


def triangle(x):
    """A triangle wave between -1 and 1 with period 1."""
    x = x % 1.0
    return 4 * x - 1 if x < 0.5 else 3 - 4 * x


@part("back_pattern", materials=["head_mark"])
def part_back_pattern(snake, spec):
    """Markings down the back: a bold zigzag, bands round the body, or a row of blotches.
    A zigzag adds a dark V on the crown of the head (head_mark, its own material if given;
    head_v = false leaves it off)."""
    style = spec.get("style", "zigzag")
    material = spec.get("material", "pattern")
    m = snake.body
    if style == "zigzag":
        waves = spec.get("waves", 9)
        swing = math.radians(spec.get("swing_deg", 38))
        half = math.radians(spec.get("width_deg", 30))
        start, end = 0.06, 0.94

        def arc(u):
            centre = TOP + swing * triangle((u - start) * waves)
            fade = min(1.0, (end - u) / 0.12)  # the zigzag narrows toward the tail
            return centre - half * fade, centre + half * fade
        snake.loft("pattern_zigzag", start, end, arc, 1.035, material, rings=int(waves * 12) + 2)
        if spec.get("head_v", True):
            b, hr, head = snake.b, m["head_radius"], snake.joints["head"]
            mark = spec.get("head_mark", material)
            for side in (-1, 1):
                b.ball(head, (side * hr * 0.24, -hr * 0.6, hr * 0.62), (hr * 0.13, hr * 0.5, hr * 0.06), mark,
                       (math.radians(-6), 0, side * math.radians(-28)))
    elif style == "bands":
        count = spec.get("count", 12)
        width = spec.get("width", 0.025)
        for i in range(count):
            u = 0.08 + 0.86 * (i + 0.5) / count
            snake.loft(f"pattern_band_{i}", u - width, u + width, lambda u: (-0.35, math.pi + 0.35),
                       1.035, material, rings=4)
    elif style == "stripes":
        # Two (or `count`) lines running the length of the back, `apart_deg` either side of
        # the spine's top, each `width_deg` across (a leech's).
        count = spec.get("count", 2)
        apart = math.radians(spec.get("apart_deg", 34))
        half = math.radians(spec.get("width_deg", 9))
        for i in range(count):
            c = TOP + apart * (2 * i / max(1, count - 1) - 1) if count > 1 else TOP
            snake.loft(f"pattern_stripe_{i}", 0.02, 0.97, lambda u, c=c: (c - half, c + half), 1.035, material)
    else:  # blotches
        count = spec.get("count", 10)
        for i in range(count):
            u = 0.07 + 0.84 * (i + 0.5) / count
            side = 0.35 if i % 2 else -0.35
            snake.loft(f"pattern_blotch_{i}", u - 0.022, u + 0.022,
                       lambda u, c=TOP + side: (c - 0.45, c + 0.45), 1.035, material, rings=4)


@part("belly")
def part_belly(snake, spec):
    """Pale belly scales along the underside, showing up the lower flanks."""
    half = math.radians(spec.get("width_deg", 72))
    snake.loft("belly", 0.0, 0.985, lambda u: (UNDER - half, UNDER + half), 1.03,
               spec.get("material", "belly"))


@part("rattle")
def part_rattle(snake, spec):
    """A rattle of horny rings at the tail tip."""
    b, m = snake.b, snake.body
    last = snake.joints[f"seg_{segment_count(m) - 1}"]
    r = m["radius"] * spec.get("size", 0.42)
    for i in range(spec.get("rings", 4)):
        k = 1 - i * 0.14
        b.ball(last, (0, r * (0.4 + 1.3 * i), 0), (r * k, r * 0.75, r * k * 0.85), spec.get("material", "rattle"))


@part("hood")
def part_hood(snake, spec):
    """A cobra's hood: a broad flap spread from either side of the neck behind the head."""
    b, m = snake.b, snake.body
    size = spec.get("size", 1.0)
    width = m["head_radius"] * 2.4 * size
    for i in (1, 2):
        seg = snake.joints[f"seg_{i}"]
        r = radius_at(m, i / (segment_count(m) - 1))
        b.ball(seg, (0, 0, r * 0.1), (width * (1.15 - 0.25 * i), r * 1.7, r * 0.42), spec.get("material", "skin"))


@part("sucker", materials=["mouth"])
def part_sucker(snake, spec):
    """A leech's: a fleshy ring of a sucker round a dark round mouth at the front of the head,
    and a broad disc of a sucker under the tail end. No eyes to speak of."""
    from kit.shapes import torus
    b, m = snake.b, snake.body
    hr, head = m["head_radius"], snake.joints["head"]
    material = spec.get("material", "sucker")
    mouth = spec.get("mouth", "ink")
    size = spec.get("size", 1.0)
    # The front sucker faces forward and down a little.
    torus(b, head, (0, -hr * 1.7, -hr * 0.05), hr * 0.5 * size, hr * 0.2 * size, material,
          (math.radians(80), 0, 0))
    b.ball(head, (0, -hr * 1.72, -hr * 0.05), (hr * 0.4 * size, hr * 0.12, hr * 0.4 * size), mouth)
    last = snake.joints[f"seg_{segment_count(m) - 1}"]
    r = m["radius"] * 0.9 * size
    b.ball(last, (0, r * 0.2, -m["radius"] * 0.15), (r, r * 0.9, r * 0.32), material)
