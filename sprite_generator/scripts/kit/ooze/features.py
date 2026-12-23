"""Ooze parts: what a slime has swallowed."""
import math

from kit import part
from kit.crawler.body import rod


@part("swallowed")
def part_swallowed(ooze, spec):
    """Bits it has taken in, showing at its sides: a bone, a coin or two, a pebble."""
    b, m, core = ooze.b, ooze.body, ooze.joints["body"]
    r, h = m["radius"], m["height"]
    bone = spec.get("material", "bone")
    for a, z in ((-1.0, 0.5), (1.9, 0.46)):
        at = (r * 0.74 * math.cos(a), r * 0.74 * math.sin(a), h * z)
        end = (at[0] + r * 0.22, at[1] + r * 0.1, at[2] + h * 0.34)
        rod(b, core, at, end, r * 0.055, r * 0.055, bone)
        b.ball(core, end, (r * 0.085,) * 3, bone)
    for a in (-2.2, 0.4, 3.0):
        b.ball(core, (r * 0.68 * math.cos(a), r * 0.68 * math.sin(a), h * 0.48), (r * 0.08, r * 0.08, r * 0.08), spec.get("coin", bone))
