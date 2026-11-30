"""Biped cloth garments that bend with the body: tunic, robe, skirt, cloak, and apron.

They are skinned meshes from kit/cloth.py rather than rigid shapes; see that file.
"""
import math

import numpy as np

from kit import cloth, part


def add_cloth(kit, name, frame, rings, color, weigh):
    piece = cloth.Cloth(name, rings, color)
    kit.b.meshes.append((piece.obj, color))
    kit.cloth.append((piece, frame, weigh))
    return piece


def skirt_rings(kit, length, flare, grow=1.0, start=0.0, count=None):
    """Rings for a skirt in hip space: snug at the waist, over the hips, then flaring."""
    m = kit.body
    width, depth = m["torso_half_width"], m["torso_half_depth"]
    top, ratio = width * 0.32, depth / width * 1.12
    count = count or max(8, int(length / 0.03))
    rings = []
    for i in range(count):
        t = start + (1 - start) * i / (count - 1)
        if t < 0.22:
            rx = width * (0.95 + 0.2 * math.sin(t / 0.22 * math.pi / 2))
        else:
            rx = width * (1.15 + (1.3 * flare - 1.15) * (t - 0.22) / 0.78)
        rx *= grow
        rings.append((top - length * t, 0, 0, rx, rx * ratio, 0.0))
    return rings


def skirt_weights(kit, knee_share):
    """Skin a skirt to the hips above the legs and to each thigh and knee below."""
    m = kit.body

    def weigh(points):
        start = np.array(kit.joints["hip_l"].matrix_world.translation)[2] + m["thigh_radius"] * 0.5
        legs, leg = cloth.leg_weights(points, kit.joints, m, start, 0.92, knee_share)
        free = leg > 0.02
        return {"hips": 1 - leg, **legs}, free, cloth.leg_colliders(m, 0.018)
    return weigh


def skirt(kit, spec, length, flare, knee_share):
    """A skirt skinned to the hips and legs, with an optional hem band."""
    hips, material = kit.joints["hips"], spec.get("material", "cloth")
    weigh = skirt_weights(kit, knee_share)
    add_cloth(kit, "skirt", hips, skirt_rings(kit, length, flare), material, weigh)
    if spec.get("hem"):
        band = 0.035 / length
        add_cloth(kit, "hem", hips, skirt_rings(kit, length, flare, 1.025, 1 - band, 3), spec["hem"], weigh)


def garment(kit, spec, length, flare, knee_share):
    """Body of a tunic or robe: a torso shell and a skirt that bends with the legs."""
    b, m = kit.b, kit.body
    chest, waist = kit.joints["chest"], kit.joints["waist"]
    width, depth, material = m["torso_half_width"], m["torso_half_depth"], spec.get("material", "cloth")
    b.ball(chest, (0, 0, m["shoulder_up"] * 0.42), (width * 1.04, depth * 1.05, m["shoulder_up"] * 0.97), material)
    b.ball(waist, (0, 0, m["chest_up"] * 0.42), (width * 0.98, depth * 1.03, m["chest_up"] * 1.08), material)
    skirt(kit, spec, length, flare, knee_share)


@part("tunic", materials=['hem'])
def part_tunic(kit, spec):
    """Belted-length tunic with a short flared skirt; length is in world units below the waist."""
    garment(kit, spec, spec.get("length", kit.body["thigh"] * 0.85), spec.get("flare", 1.0), 0.0)



@part("robe", materials=['hem'])
def part_robe(kit, spec):
    """Long robe that falls to just above the feet."""
    m = kit.body
    reach = m["hip_height"] - m["ankle"] * 1.6 + m["torso_half_width"] * 0.32
    garment(kit, spec, spec.get("length", reach), spec.get("flare", 1.22), 0.35)



@part("skirt", materials=['hem'])
def part_skirt(kit, spec):
    """A skirt or kilt on its own, from the waist to just below the knee by default."""
    m = kit.body
    reach = m["hip_height"] - m["pelvis_drop"] - m["thigh"] * 1.15 + m["torso_half_width"] * 0.32
    length = spec.get("length", reach)
    skirt(kit, spec, length, spec.get("flare", 1.1), 0.35 if length > reach * 0.9 else 0.0)



@part("cloak", materials=['clasp'])
def part_cloak(kit, spec):
    """Cloak from a shoulder mantle down the back. It bends at the hips, parts around the
    legs, and swings a little as they move."""
    b, m = kit.b, kit.body
    chest, material = kit.joints["chest"], spec.get("material", "cloth")
    width, depth, top = m["torso_half_width"], m["torso_half_depth"], m["shoulder_up"]
    length = spec.get("length", m["hip_height"] * 0.85)
    sweep = math.tan(math.radians(spec.get("sweep_deg", 10)))
    count = max(10, int(length / 0.03))
    rings = []
    for i in range(count):
        t = i / (count - 1)
        rx = m["shoulder_half"] * 1.05 + (width * 1.55 - m["shoulder_half"] * 1.05) * t
        rings.append((top - length * t, 0, depth * 1.08 + 0.02 + sweep * length * t, rx, 0.022,
                      depth * 0.55 * (1 - 0.5 * t)))

    def weigh(points):
        z = points[:, 2]
        chest_z = np.array(chest.matrix_world.translation)[2] + top * 0.5
        hips_z = np.array(kit.joints["hips"].matrix_world.translation)[2]
        upper = cloth.smoothstep(hips_z, chest_z, z)
        legs, leg = cloth.leg_weights(points, kit.joints, m, hips_z - m["thigh"] * 0.2, 0.45, 0.0)
        sway = (1 - upper) * 0.35
        rest = 1 - upper - sway
        weights = {"chest": upper, "sway": sway, "hips": rest * (1 - leg)}
        weights.update({k: v * rest for k, v in legs.items()})
        return weights, upper < 0.9, cloth.leg_colliders(m, 0.03)

    add_cloth(kit, "cloak", chest, rings, material, weigh)
    b.ball(chest, (0, depth * 0.12, top * 0.98), (m["shoulder_half"] * 1.18, depth * 1.28, top * 0.38), material)
    b.ball(chest, (0, -depth * 1.12, top * 1.02), (0.032, 0.02, 0.032), spec.get("clasp", "brass"))


@part("apron", materials=["tie"])
def part_apron(kit, spec):
    """Apron tied at the waist and hanging down the front (cloth), with an optional bib over
    the chest. length is below the waist (default to the knee), width is a share of the
    torso's width, and flare is how far its hem stands forward of the waist, as a share of
    the torso depth (raise it over a full robe or skirt so it hangs clear)."""
    b, m = kit.b, kit.body
    hips, material = kit.joints["hips"], spec.get("material", "linen")
    width, depth = m["torso_half_width"], m["torso_half_depth"]
    top = width * 0.32
    length = spec.get("length", m["hip_height"] - m["pelvis_drop"] - m["thigh"] * 0.9 + top)
    half = width * spec.get("width", 0.82)
    flare = spec.get("flare", 1.45)
    count = max(8, int(length / 0.03))
    rings = []
    for i in range(count):
        t = i / (count - 1)
        front = depth * (1.16 + (flare - 1.16) * t) + 0.012
        rx = half * (1.0 + 0.18 * t)
        rings.append((top - length * t, 0, -front, rx, 0.012, -depth * 0.45 * (1 - 0.4 * t)))
    add_cloth(kit, "apron", hips, rings, material, skirt_weights(kit, 0.25))
    if spec.get("tie"):
        b.cyl(hips, (0, 0, top - 0.01), (width * 1.02, depth * 1.2, 0.026), spec["tie"])
    if spec.get("bib"):
        chest, up = kit.joints["chest"], m["shoulder_up"]
        b.ball(chest, (0, -depth * 0.8, up * 0.36), (half * 0.78, depth * 0.42, up * 0.62), material)
