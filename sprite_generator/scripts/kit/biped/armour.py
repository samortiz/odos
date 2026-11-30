"""Biped body armour worn over clothing: a mail hauberk and a plate breastplate.

Both sit a little outside the tunic's shells (garments.py), so worn over a tunic, and drawn
as a layer over the base sheet, they show in front of it.
"""
import math

from kit import part
from kit.biped.body import sides
from kit.biped.clothing import overlay_limb
from kit.biped.garments import add_cloth, skirt_rings, skirt_weights
from kit.shapes import torus


@part("hauberk", materials=["hem"])
def part_hauberk(kit, spec):
    """Mail shirt: over the chest and belly, a skirt to mid-thigh that bends with the legs,
    and sleeves to the elbow. length is world units below the waist, as for a tunic."""
    b, m = kit.b, kit.body
    chest, waist = kit.joints["chest"], kit.joints["waist"]
    width, depth = m["torso_half_width"], m["torso_half_depth"]
    material, grow = spec.get("material", "mail"), spec.get("fit", 1.1)
    b.ball(chest, (0, 0, m["shoulder_up"] * 0.42),
           (width * 1.04 * grow, depth * 1.05 * grow, m["shoulder_up"] * 0.99), material)
    b.ball(waist, (0, 0, m["chest_up"] * 0.42),
           (width * 0.98 * grow, depth * 1.03 * grow, m["chest_up"] * 1.1), material)
    length = spec.get("length", m["thigh"] * 0.95)
    weigh = skirt_weights(kit, 0.0)
    add_cloth(kit, "hauberk", kit.joints["hips"], skirt_rings(kit, length, spec.get("flare", 0.95), grow),
              material, weigh)
    if spec.get("hem"):  # a band of brass rings at the hem
        band = 0.03 / length
        add_cloth(kit, "hauberk_hem", kit.joints["hips"],
                  skirt_rings(kit, length, spec.get("flare", 0.95), grow * 1.025, 1 - band, 3), spec["hem"], weigh)
    r = m["arm_radius"]
    for side in sides(spec):
        key = "l" if side < 0 else "r"
        overlay_limb(kit, kit.joints[f"shoulder_{key}"], m["upper_arm"] * 0.95, r * 1.12, r * 0.95,
                     material, spec.get("sleeve_fit", 1.3))


@part("breastplate", materials=["trim", "rivet"])
def part_breastplate(kit, spec):
    """A plate cuirass over the chest and back with a fauld of `lames` (4) over the belly, a
    central ridge, a rolled neck edge, and rivets. Add pauldrons for the shoulders."""
    b, m = kit.b, kit.body
    chest, waist = kit.joints["chest"], kit.joints["waist"]
    width, depth, up = m["torso_half_width"], m["torso_half_depth"], m["shoulder_up"]
    material = spec.get("material", "iron")
    trim, rivet = spec.get("trim", material), spec.get("rivet", "brass")
    grow = spec.get("fit", 1.16)
    # The cuirass: one shell over chest and back, flattened a little at the sides.
    b.ball(chest, (0, -depth * 0.04, up * 0.4), (width * 1.04 * grow, depth * 1.1 * grow, up * 0.98), material)
    # A ridge down the front, which catches the light.
    b.ball(chest, (0, -depth * 1.1 * grow + 0.004, up * 0.36), (width * 0.12, 0.03, up * 0.72), material)
    # Fauld: overlapping lames over the belly, each a little wider than the one above.
    lames = spec.get("lames", 4)
    for index in range(lames):
        z = m["chest_up"] * (0.32 - index * 0.72 / lames)
        s = 1.0 + index * 0.04
        b.cyl(waist, (0, -depth * 0.05, z), (width * 1.04 * grow * s, depth * 1.1 * grow * s, 0.05), material)
        torus(b, waist, (0, -depth * 0.05, z - 0.024), width * 1.04 * grow * s, 0.009, trim,
              scale=(1, depth * 1.1 / (width * 1.04), 1))
    # Rolled edge at the neck and the arm holes.
    torus(b, chest, (0, -depth * 0.04, up * 1.06), width * 0.5, 0.016, trim, scale=(1, depth / width * 1.5, 1))
    for side in (-1, 1):
        b.ball(chest, (side * width * 0.97 * grow, -depth * 0.2, up * 0.72), (0.03, depth * 0.7, 0.06), trim)
    # Rivets along the top of the fauld.
    for index in range(7):
        angle = math.pi * (1.15 + 0.7 * index / 6)
        b.ball(waist, (width * 1.07 * grow * math.cos(angle), depth * 1.13 * grow * math.sin(angle) - depth * 0.05,
                       m["chest_up"] * 0.36), (0.011, 0.011, 0.011), rivet)


@part("leg_plates", materials=["trim", "rivet"])
def part_leg_plates(kit, spec):
    """Plate leg harness: cuisses over the thighs, round knee cops, and greaves over the shins
    (outside any boots)."""
    b, m = kit.b, kit.body
    material = spec.get("material", "iron")
    trim, rivet = spec.get("trim", material), spec.get("rivet", "brass")
    grow = spec.get("fit", 1.25)
    for key in "lr":
        hip, knee = kit.joints[f"hip_{key}"], kit.joints[f"knee_{key}"]
        thigh, shin = m["thigh_radius"], m["shin_radius"]
        b.limb(hip, m["thigh"] * 0.82, thigh * grow, shin * 1.12 * grow, material)
        b.ball(knee, (0, -shin * 0.35, 0.0), (shin * 1.45, shin * 1.35, shin * 1.25), material)
        torus(b, knee, (0, -shin * 0.35, 0.0), shin * 1.3, 0.008, trim, (math.radians(90), 0, 0))
        b.limb(knee, m["shin"] * 0.86, shin * 1.08 * grow * 1.12, shin * 0.86 * grow * 1.2, material)
        b.ball(knee, (0, -shin * 1.45, -shin * 0.05), (0.01, 0.01, 0.01), rivet)
