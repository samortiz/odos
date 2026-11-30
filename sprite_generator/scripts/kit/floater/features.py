"""Floater parts: a trail of fading motes."""
from kit import part


@part("trail")
def part_trail(wisp, spec):
    """Motes trailing behind and below, smaller as they go, as if shed by the light."""
    b, r = wisp.b, wisp.body["core_radius"]
    material = spec.get("material", "mote" if "mote" in b.colors else "skin")
    for i in range(spec.get("count", 3)):
        k = 0.36 - 0.09 * i
        b.ball(wisp.joints["body"], (r * 0.15 * (-1) ** i, r * (1.5 + 0.9 * i), -r * (0.5 + 0.45 * i)),
               (r * k,) * 3, material)
