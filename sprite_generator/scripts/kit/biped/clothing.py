"""Biped clothing that follows the limbs: sleeves, hose, vest, loincloth, belt, boots, wraps."""
import math

from kit import part
from kit.biped.body import sides
from kit.shapes import cone


def overlay_limb(kit, parent, length, r_top, r_bottom, material, grow):
    """A slightly larger copy of a limb segment, for sleeves and hose."""
    kit.b.limb(parent, length, r_top * grow, r_bottom * grow, material)


@part("sleeves", materials=['cuff'])
def part_sleeves(kit, spec):
    """Cloth over the arms; length = "long" reaches the wrist, "short" stops at the elbow."""
    m, r = kit.body, kit.body["arm_radius"]
    grow, material = spec.get("fit", 1.14), spec.get("material", "cloth")
    for side in sides(spec):
        key = "l" if side < 0 else "r"
        overlay_limb(kit, kit.joints[f"shoulder_{key}"], m["upper_arm"], r * 1.12, r * 0.9, material, grow)
        if spec.get("length", "long") == "long":
            elbow = kit.joints[f"elbow_{key}"]
            overlay_limb(kit, elbow, m["forearm"] * 0.74, r * 0.94, r * 0.82, material, grow)
            if spec.get("cuff"):
                kit.b.cyl(elbow, (0, 0, -m["forearm"] * 0.74), (r * 1.08, r * 1.08, 0.03), spec["cuff"])



@part("hose")
def part_hose(kit, spec):
    """Cloth or leather over both legs, from the hip to the ankle."""
    m, material, grow = kit.body, spec.get("material", "cloth"), spec.get("fit", 1.1)
    for key in "lr":
        overlay_limb(kit, kit.joints[f"hip_{key}"], m["thigh"], m["thigh_radius"],
                     m["shin_radius"] * 1.12, material, grow)
        overlay_limb(kit, kit.joints[f"knee_{key}"], m["shin"] * 0.92, m["shin_radius"] * 1.08,
                     m["shin_radius"] * 0.86, material, grow)



@part("vest", materials=['lacing'])
def part_vest(kit, spec):
    b, m = kit.b, kit.body
    chest, waist = kit.joints["chest"], kit.joints["waist"]
    width, depth, material = m["torso_half_width"], m["torso_half_depth"], spec.get("material", "cloth")
    b.ball(chest, (0, 0, m["shoulder_up"] * 0.42), (width * 1.07, depth * 1.08, m["shoulder_up"] * 0.98), material)
    b.ball(waist, (0, 0, m["chest_up"] * 0.42), (width * 0.95, depth * 1.0, m["chest_up"] * 1.08), material)
    for index in range(12 if spec.get("ragged", True) else 0):   # a ragged hem; off for a bodice
        angle = 2 * math.pi * index / 12
        length = 0.045 if index % 2 else 0.07
        b.ball(waist, (width * 0.9 * math.cos(angle), depth * 0.94 * math.sin(angle), -0.015),
               (0.04, 0.035, length), material)
    if spec.get("lacing"):
        for z in (0.1, 0.17):
            b.box(chest, (0, -depth * 1.07, z), (0.09, 0.012, 0.014), spec["lacing"])



@part("loincloth")
def part_loincloth(kit, spec):
    b, m = kit.b, kit.body
    hips, material = kit.joints["hips"], spec.get("material", "cloth")
    width, depth = m["torso_half_width"], m["torso_half_depth"]
    length, spread = spec.get("length", 0.25), spec.get("width", 1.0)
    cone(b, hips, (0, 0, -length * 0.3), width * 1.2 * spread, width * 0.92, length * 0.72, material,
         scale=(1, depth / width * 1.08, 1))
    swing = kit.joints["pack"]
    for index in range(9):
        x = (index - 4) / 4 * width * 1.05 * spread
        drop = length * (0.68 if index % 2 else 0.84)
        b.ball(swing, (x, 0.0, 0.02 - drop), (width * 0.17, 0.02, length * 0.22), material)
    for index in range(7):
        angle = math.pi * (0.1 + index * 0.8 / 6)
        b.ball(hips, (width * 1.13 * spread * math.cos(angle), depth * 1.1 * math.sin(angle), -length * 0.68),
               (0.05, 0.035, length * 0.18), material)



@part("belt", materials=['buckle'])
def part_belt(kit, spec):
    b, m = kit.b, kit.body
    hips, width, depth = kit.joints["hips"], m["torso_half_width"], m["torso_half_depth"]
    z = spec.get("z", 0.045)
    b.cyl(hips, (0, 0, z), (width * 0.99, depth * 1.08, 0.05), spec.get("material", "leather"))
    b.box(hips, (0, -depth * 1.08, z), (0.075, 0.02, 0.065), spec.get("buckle", "iron"))
    b.box(hips, (0, -depth * 1.13, z), (0.034, 0.01, 0.028), spec.get("material", "leather"))



@part("boots", materials=['trim'])
def part_boots(kit, spec):
    """Tall soft boots from the ankle up the shin, with a turned cuff."""
    b, m = kit.b, kit.body
    for key in "lr":
        knee, r = kit.joints[f"knee_{key}"], m["shin_radius"]
        height = m["shin"] * spec.get("height", 0.55)
        b.cyl(knee, (0, 0, -m["shin"] + height / 2), (r * 1.3, r * 1.3, height), spec.get("material", "leather"))
        b.cyl(knee, (0, 0, -m["shin"] + height), (r * 1.42, r * 1.42, 0.03), spec.get("trim", "leather"))



@part("wraps")
def part_wraps(kit, spec):
    b, m = kit.b, kit.body
    for key in "lr":
        knee, r = kit.joints[f"knee_{key}"], m["shin_radius"]
        for index in range(spec.get("bands", 3)):
            z = -m["shin"] * (0.42 + index * 0.17)
            b.cyl(knee, (0, 0, z), (r * 1.08, r * 1.08, 0.022), spec.get("material", "cloth"))


@part("shoulder_cape", materials=["clasp", "gem"])
def part_shoulder_cape(kit, spec):
    """A short wool cape over the shoulders with a dagged edge, fastened by a clasp."""
    b, m = kit.b, kit.body
    chest = kit.joints["chest"]
    w, d = m["torso_half_width"] / 0.22, m["torso_half_depth"] / 0.155
    up, material = m["shoulder_up"], spec.get("material", "cloth")
    b.ball(chest, (0, 0.015 * d, up * 1.2), (0.285 * w, 0.215 * d, 0.1), material)
    for index in range(spec.get("dags", 16)):
        angle = 2 * math.pi * index / spec.get("dags", 16)
        b.ball(chest, (0.268 * w * math.cos(angle), (0.015 + 0.2 * math.sin(angle)) * d, up * 0.92),
               (0.036, 0.036, 0.04), material)
    b.ball(chest, (0, -0.2 * d, up * 1.17), (0.03, 0.016, 0.03), spec.get("clasp", "brass"))
    if spec.get("gem"):
        b.ball(chest, (0, -0.214 * d, up * 1.17), (0.015, 0.008, 0.015), spec["gem"])


@part("buttons")
def part_buttons(kit, spec):
    """A row of buttons down the front of the chest."""
    b, m = kit.b, kit.body
    count, up = spec.get("count", 3), m["shoulder_up"]
    for index in range(count):
        z = up * (-0.12 + 0.62 * index / max(1, count - 1))
        b.ball(kit.joints["chest"], (0, -m["torso_half_depth"] * 1.06, z), (0.014, 0.009, 0.014),
               spec.get("material", "brass"))
