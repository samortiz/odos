"""The seashore: wave-worn rocks (bare, or crusted with barnacles and hung with mussels), beds of
shellfish on the wet sand, and wrack (seaweed) cast up along the tide line.

Generators and their roles (optional roles appear only when the parameter that makes them is
above zero):

  sea_rock    stone (slots stone, crust); shell (mussels > 0): a faceted boulder worn rounder
              than an inland one, partly sunk; crust (0 to 1) is the share of its lower and middle
              faces crusted with barnacles, in patches (0 leaves it bare); mussels clump round
              its foot
  shell_bed   shell; stone (stones > 0); frond (weeds > 0): shells lying in and on the sand,
              mussels (long, dark, clumped), or clams (round, ribbed, half sunk) if clam = 1
  wrack       frond; bladder (bladders > 0): a low heap of branching ribbon fronds lying flat,
              swollen with air bladders, as bladderwrack on the strand line
"""
import math

from mathutils import Matrix, Vector

from kit.landscape import generator
from kit.landscape.plants import leaf, scatter_point
from kit.landscape.rocks import relax

TAU = math.tau


def _rock(model, center_xy, size, p):
    """One sea-worn stone; returns (vertices, top height) so shells can be set round it."""
    rng = model.rng
    radius = size / 2
    shape = (Matrix.Rotation(rng.uniform(0, TAU), 4, "Z")
             @ Matrix.Diagonal(Vector((1.0, rng.uniform(0.7, 1.0), p["squash"]))).to_4x4()
             @ Matrix.Scale(radius, 4))
    verts, faces = model.icosphere(int(p["facets"]), shape)
    for vert in verts:
        vert += vert.normalized() * radius * p["roughness"] * model.noise(vert, 1.4 / radius) * 2
    relax(verts, faces, int(p.get("relax", 1)))
    low = min(v.z for v in verts)
    high = max(v.z for v in verts)
    shift = Vector((center_xy[0], center_xy[1], -low - p["sink"] * (high - low)))
    verts = [v + shift for v in verts]
    top = high - low - p["sink"] * (high - low)
    crust = p.get("crust", 0.0)
    material = []
    smooth = []
    for face in faces:
        centre = sum((verts[i] for i in face), Vector()) / len(face)
        # Barnacles crust the faces the tide covers: thickest low down, thinning toward the top.
        patch = (model.noise(centre * 1.0 + Vector((3.1, 9.7, 2.2)), 3.0 / radius) + 1) / 2
        height = max(0.0, centre.z) / max(top, 1e-3)
        material.append(1 if crust and patch < crust * (1.15 - 0.8 * height) else 0)
        worn = (model.noise(centre + Vector((7.1, 3.3, 1.7)), 1.6 / radius) + 1) / 2
        smooth.append(worn < p.get("smooth_share", 0.6))
    model.add("stone", verts, faces, smooth=smooth, material=material, slots=["stone", "crust"])
    return verts, top


def _mussel(model, at, azimuth, size, tilt=0.35):
    """A mussel shell: a long, narrow, pointed blob lying on its side."""
    shape = (Matrix.Translation(at) @ Matrix.Rotation(azimuth, 4, "Z") @ Matrix.Rotation(tilt, 4, "Y")
             @ Matrix.Diagonal(Vector((1.0, 0.48, 0.34))).to_4x4() @ Matrix.Scale(size / 2, 4))
    verts, faces = model.icosphere(1, shape)
    # Taper the hinge end to a point.
    axis = Vector((math.cos(azimuth), math.sin(azimuth), 0))
    for v in verts:
        along = (v - at).dot(axis) / (size / 2)
        if along < 0:
            side = (v - at) - axis * (v - at).dot(axis)
            v -= side * (-along) * 0.45
    model.add("shell", verts, faces, smooth=False)


def _clam(model, at, azimuth, size, sink):
    """A clam: a rounded, flattened shell half sunk in the sand, ribbed along its growth."""
    shape = (Matrix.Translation(at) @ Matrix.Rotation(azimuth, 4, "Z")
             @ Matrix.Rotation(model.rng.uniform(-0.5, 0.5), 4, "X")
             @ Matrix.Diagonal(Vector((1.0, 0.86, 0.42))).to_4x4() @ Matrix.Scale(size / 2, 4))
    verts, faces = model.icosphere(2, shape)
    for v in verts:
        r = (v - at).length / (size / 2)
        v += (v - at).normalized() * size * 0.025 * math.sin(r * 16)   # growth rings
    low = min(v.z for v in verts)
    high = max(v.z for v in verts)
    drop = sink * (high - low)
    verts = [v - Vector((0, 0, drop)) for v in verts]
    model.add("shell", verts, faces, smooth=False)


@generator("sea_rock")
def sea_rock(model, p):
    rng = model.rng
    pieces = max(1, int(round(p.get("pieces", 1))))
    _rock(model, (0.0, 0.0), p["size"], p)
    for _ in range(pieces - 1):
        size = p["size"] * rng.uniform(0.35, 0.6)
        angle = rng.uniform(0, TAU)
        reach = (p["size"] + size) * 0.42
        _rock(model, (math.cos(angle) * reach, math.sin(angle) * reach), size, p)
    # Mussels in clumps on the foot of the rock, where the water stands longest.
    n = int(p.get("mussels", 0))
    clumps = max(1, n // 5) if n else 0
    for _ in range(clumps):
        around = rng.uniform(0, TAU)
        reach = p["size"] * rng.uniform(0.4, 0.5)
        centre = Vector((math.cos(around) * reach, math.sin(around) * reach, 0.04))
        for _ in range(max(1, n // clumps)):
            off, _ = scatter_point(rng, p["size"] * 0.18)
            at = centre + off + Vector((0, 0, rng.uniform(0.0, 0.2) * p["size"]))
            _mussel(model, at, around + rng.uniform(-1.2, 1.2), p["mussel_size"] * rng.uniform(0.8, 1.15),
                    tilt=rng.uniform(-0.9, 0.9))


@generator("shell_bed")
def shell_bed(model, p):
    rng = model.rng
    r = p["radius"]
    kind = "clam" if p.get("clam", 0) >= 0.5 else "mussel"
    for _ in range(int(p.get("stones", 0))):
        at, _ = scatter_point(rng, r * 0.8, z=0.0)
        size = p["stone_size"] * rng.uniform(0.6, 1.2)
        model.blob("stone", at, size / 2, scale=(1, rng.uniform(0.7, 1.0), 0.5), rough=0.25,
                   subdivisions=1, smooth=False)
    n = int(p["shells"])
    if kind == "mussel":
        # Mussels hold to each other in clumps, byssus to byssus.
        clumps = max(1, int(p.get("clumps", 3)))
        centres = [scatter_point(rng, r * 0.7)[0] for _ in range(clumps)]
        for k in range(n):
            centre = centres[k % clumps]
            off, _ = scatter_point(rng, r * 0.32)
            at = centre + off
            at.z = 0.02 + rng.uniform(0, 0.05)
            _mussel(model, at, rng.uniform(0, TAU), p["shell_size"] * rng.uniform(0.75, 1.15),
                    tilt=rng.uniform(-0.6, 0.6))
    else:
        for _ in range(n):
            at, _ = scatter_point(rng, r)
            _clam(model, at, rng.uniform(0, TAU), p["shell_size"] * rng.uniform(0.7, 1.2), p.get("sink", 0.45))
    for _ in range(int(p.get("weeds", 0))):
        at, around = scatter_point(rng, r * 0.6, z=0.01)
        leaf(model, "frond", at, around, math.radians(rng.uniform(4, 12)), p["weed_length"] * rng.uniform(0.6, 1.1),
             p.get("weed_width", 0.03), droop=0.02)


@generator("wrack")
def wrack(model, p):
    rng = model.rng
    r = p["radius"]
    n = int(p["fronds"])
    for _ in range(n):
        base, around = scatter_point(rng, r * 0.55, z=0.012)
        length = p["frond_length"] * rng.uniform(0.6, 1.1)
        width = p["frond_width"] * rng.uniform(0.8, 1.2)
        rise = math.radians(rng.uniform(3, p.get("rise_deg", 14)))
        leaf(model, "frond", base, around, rise, length, width, droop=length * 0.15)
        # A fork or two near the tip, as the wrack branches.
        for _ in range(rng.randint(0, 2)):
            fork = base + model.direction(around, rise) * length * rng.uniform(0.45, 0.7)
            fork.z = max(fork.z, 0.015)
            leaf(model, "frond", fork, around + rng.uniform(-0.7, 0.7), rise * 0.6,
                 length * rng.uniform(0.35, 0.55), width * 0.85, droop=0.01)
        for _ in range(int(p.get("bladders", 0))):
            t = rng.uniform(0.2, 0.9)
            at = base + model.direction(around, rise) * length * t
            at += Vector((-math.sin(around), math.cos(around), 0)) * rng.uniform(-1, 1) * width * 0.35
            at.z = max(at.z, 0.02) + 0.01
            model.blob("bladder", at, p["bladder_size"] * rng.uniform(0.7, 1.2), scale=(1.3, 0.9, 0.7),
                       rough=0.15, subdivisions=1, smooth=True)
