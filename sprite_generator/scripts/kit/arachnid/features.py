"""Eight-legged parts: eyes, fangs, abdomen markings, leg bands, and bristles."""
import math

from kit import part
from kit.arachnid.body import LEGS, leg_sizes
from kit.shapes import cone


@part("spider_eyes")
def part_spider_eyes(spider, spec):
    """Two large front eyes and a row of smaller ones above them."""
    b, tr = spider.b, spider.body["thorax_radius"]
    spine, material = spider.joints["body"], spec.get("material", "eye")
    for side in (-1, 1):
        b.ball(spine, (side * tr * 0.17, -tr * 1.08, tr * 0.32), (tr * 0.13,) * 3, material)
        b.ball(spine, (side * tr * 0.42, -tr * 0.98, tr * 0.38), (tr * 0.09,) * 3, material)
        b.ball(spine, (side * tr * 0.3, -tr * 0.88, tr * 0.58), (tr * 0.08,) * 3, material)
        b.ball(spine, (side * tr * 0.52, -tr * 0.78, tr * 0.5), (tr * 0.065,) * 3, material)



@part("fangs")
def part_fangs(spider, spec):
    """Curved fang tips on the chelicerae."""
    b, tr = spider.b, spider.body["thorax_radius"]
    for key in "lr":
        cone(b, spider.joints[f"fang_{key}"], (0, -0.02, -tr * 0.6), tr * 0.08, 0.002, tr * 0.32,
             spec.get("material", "fang"), (math.radians(160), 0, 0))



@part("abdomen_pattern")
def part_abdomen_pattern(spider, spec):
    """Markings on the abdomen: chevrons down the back, spots, or an hourglass underneath."""
    b, ar = spider.b, spider.body["abdomen_radius"]
    abdomen, material = spider.joints["abdomen"], spec.get("material", "skin")
    style = spec.get("style", "chevrons")
    centre_y, centre_z = ar * 0.95, ar * 0.25
    if style == "chevrons":
        for index in range(4):
            y = centre_y - ar * 0.6 + index * ar * 0.4
            width = ar * (0.3 - 0.04 * index)
            for side in (-1, 1):
                x = side * width * 0.55
                surface = centre_z + ar * 0.85 * math.sqrt(max(
                    0.0, 1 - (x / (ar * 0.88)) ** 2 - ((y - centre_y) / (ar * 1.15)) ** 2))
                b.ball(abdomen, (x, y, surface), (width * 0.62, ar * 0.075, 0.035), material,
                       (0, side * math.radians(12), side * math.radians(-32)))
    elif style == "spots":
        for x, y in ((-0.35, -0.3), (0.35, -0.3), (-0.4, 0.2), (0.4, 0.2), (0, 0.55), (0, -0.05)):
            b.ball(abdomen, (x * ar, centre_y + y * ar, centre_z + ar * 0.72), (ar * 0.16,) * 3, material)
    else:  # hourglass
        for dy in (-0.18, 0.18):
            cone(b, abdomen, (0, centre_y + dy * ar, centre_z - ar * 0.8), ar * 0.22, ar * 0.04,
                 ar * 0.3, material, (math.radians(90 if dy > 0 else -90), 0, 0), (1, 1, 1))



@part("leg_bands")
def part_leg_bands(spider, spec):
    """Pale rings at each leg joint, as on a tarantula."""
    b, r = spider.b, spider.body["leg_radius"]
    material = spec.get("material", "skin")
    for leg in LEGS:
        femur, tibia, _ = leg_sizes(spider.body, leg)
        b.cyl(spider.joints[f"{leg}_lower"], (0, 0, -0.01), (r * 1.25, r * 1.25, 0.03), material)
        b.cyl(spider.joints[f"{leg}_tarsus"], (0, 0, -0.008), (r * 0.9, r * 0.9, 0.025), material)



@part("bristles")
def part_bristles(spider, spec):
    """Coarse hairs on the abdomen and femurs that roughen the silhouette."""
    b, m = spider.b, spider.body
    material, ar = spec.get("material", "skin"), m["abdomen_radius"]
    abdomen = spider.joints["abdomen"]
    for index in range(9):
        angle = math.radians(-60 + index * 15)
        y = ar * 0.95 + math.sin(angle) * ar * 1.05
        z = ar * 0.25 + math.cos(angle) * ar * 0.8
        cone(b, abdomen, (0, y, z + 0.02), 0.02, 0.002, 0.07, material, (angle, 0, 0))
    for leg in LEGS:
        femur, _, _ = leg_sizes(m, leg)
        for t in (0.35, 0.7):
            cone(b, spider.joints[f"{leg}_upper"], (0, 0.02, -femur * t), 0.012, 0.001, 0.05,
                 material, (math.radians(-90), 0, 0))



@part("pincers", materials=["claw"])
def part_pincers(spider, spec):
    """A scorpion's pincers on the pedipalps: a forearm reaching forward from each palp and
    a heavy claw, its fixed finger and moving finger a little apart."""
    b, m = spider.b, spider.body
    size = spec.get("size", 1.0)
    r = m["leg_radius"] * 1.6 * size
    reach = m["femur"] * 0.55 * size
    material, claw = spec.get("material", "skin"), spec.get("claw", spec.get("material", "skin"))
    palp_length = m["femur"] * 0.38
    for side, key in ((-1, "l"), (1, "r")):
        palp = spider.joints[f"palp_{key}"]
        fore = b.pivot(f"pincer_{key}", palp, (0, 0, -palp_length))
        fore.rotation_euler = (math.radians(-105), side * math.radians(-15), 0)
        b.limb(fore, reach, r * 0.8, r, material)
        hand = (0, 0, -reach - r * 1.2)
        b.ball(fore, hand, (r * 1.25, r * 1.0, r * 1.7), claw)
        for finger, spread in ((-1, 8), (1, -14)):
            cone(b, fore, (finger * r * 0.55, 0, hand[2] - r * 2.1), r * 0.55, 0.002, r * 2.2, claw,
                 (0, math.radians(180 + spread * finger), 0))


@part("stinger_tail", materials=["sting"])
def part_stinger_tail(spider, spec):
    """A scorpion's tail: six segments arching up from the end of the abdomen and forward over
    the back, ending in a bulb and a curved black sting. It hangs on a joint of its own
    (`stinger`), which the sting motion swings forward."""
    b, m = spider.b, spider.body
    ar = m["abdomen_radius"]
    size = spec.get("size", 1.0)
    base = spider.b.pivot("stinger", spider.joints["abdomen"], (0, ar * 2.75, ar * 0.1))
    spider.joints["stinger"] = base
    radius = ar * 0.85 * size  # of the arch
    material = spec.get("material", "skin")
    count = 6
    for i in range(count + 1):
        phi = math.radians(10 + 200 * i / count)
        y, z = radius * math.sin(phi), radius * (1 - math.cos(phi))
        seg = ar * (0.3 - 0.12 * i / count) * size
        b.ball(base, (0, y, z), (seg, seg * 1.05, seg), material)
    phi = math.radians(225)
    y, z = radius * math.sin(phi), radius * (1 - math.cos(phi))
    b.ball(base, (0, y, z), (ar * 0.2 * size,) * 3, material)  # the venom bulb
    cone(b, base, (0, y - ar * 0.14 * size, z - ar * 0.12 * size), ar * 0.08 * size, 0.002, ar * 0.32 * size,
         spec.get("sting", "ink"), (math.radians(-130), 0, 0))
