"""Crawler parts: spines down the back, a brood of eggs, a crest."""
import math

from kit import part
from kit.crawler.body import plate_count, plate_width
from kit.shapes import cone


@part("back_spines")
def part_back_spines(beast, spec):
    """A pair of short spines on each plate (every other one with `every = 2`)."""
    b, m = beast.b, beast.body
    for i in range(0, plate_count(m), spec.get("every", 1)):
        w = plate_width(m, i)
        long = w * spec.get("length", 0.6)
        for side in (-1, 1):
            cone(b, beast.joints[f"seg_{i}"], (side * w * 0.55, 0, w * m.get("thick", 0.5) * 0.75 + long * 0.3), w * 0.13, w * 0.01, long,
                 spec.get("material", "fang"), (math.radians(-18), math.radians(side * 28), 0))


@part("eggs")
def part_eggs(beast, spec):
    """A clutch of pale eggs carried on the plates from `first` on, two or three abreast."""
    b, m = beast.b, beast.body
    first = spec.get("first", plate_count(m) // 2)
    for i in range(first, min(plate_count(m) - 2, first + spec.get("plates", 4))):
        w = plate_width(m, i)
        r = w * spec.get("size", 0.3)
        for k, side in enumerate((-0.62, 0.04, 0.6)):
            b.ball(beast.joints[f"seg_{i}"], (side * w, (k % 2 - 0.5) * r * 0.8, w * m.get("thick", 0.5) * 0.92), (r, r * 1.15, r), spec.get("material", "egg"))
