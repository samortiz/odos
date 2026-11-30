"""Four-legged coat and body parts: ruff, saddle, underbelly, tail, and claws."""
import math

from mathutils import Vector

from kit import part
from kit.quadruped.body import LEGS
from kit.shapes import cone


@part("ruff")
def part_ruff(beast, spec):
    """A thick collar of fur around the neck and chest, which widens the silhouette."""
    b, m = beast.b, beast.body
    neck, r = beast.joints["neck"], m["neck_radius"]
    material = spec.get("material", "skin")
    size = spec.get("size", 1.0)
    b.ball(neck, (0, 0.01, 0.03), (r * 1.75 * size, r * 1.5 * size, r * 1.75 * size), material)
    for index in range(7):  # tufts that break the outline
        angle = math.radians(-90 + index * 30)
        x, z = math.cos(angle) * r * 1.6 * size, math.sin(angle) * r * 1.6 * size + 0.02
        cone(b, neck, (x, 0.05, z), r * 0.4, 0.004, r * 0.9 * size, material,
             (math.radians(-100), 0, 0), (1, 0.5, 1))



@part("saddle")
def part_saddle(beast, spec):
    """A darker patch along the back."""
    b, m = beast.b, beast.body
    spine, half = beast.joints["body"], m["body_half_length"]
    material = spec.get("material", "skin")
    b.ball(spine, (0, -half * 0.25, m["waist_radius"] * 0.55), (m["chest_radius"] * 0.8, half * 1.05,
                                                               m["waist_radius"] * 0.62), material)



@part("underbelly")
def part_underbelly(beast, spec):
    """Paler fur on the chest and belly. On a smooth barrel it lies on the barrel's surface:
    a band along the belly that widens into a bib up the front of the chest."""
    b, m = beast.b, beast.body
    spine, half = beast.joints["body"], m["body_half_length"]
    material, cr = spec.get("material", "skin"), m["chest_radius"]
    if getattr(beast, "torso", None):
        from kit.quadruped.features import flush_shell
        t0, t1 = beast.torso.span

        def inside(t, ang, *_):
            if t > t1 * 0.72:  # not up under the tail
                return False
            bib = max(0.0, min(1.0, (t0 * 0.55 - t) / (t0 * 0.55 - t0 * 0.95)))  # 0 behind the chest, 1 at its front
            return abs(ang) > math.pi - (0.7 + 0.9 * bib)
        flush_shell(b, beast.torso, material, inside)
        return
    b.ball(spine, (0, -half * 0.82, -cr * 0.45), (cr * 0.78, cr * 0.9, cr * 1.0), material)
    b.ball(spine, (0, -half * 0.1, -m["waist_radius"] * 0.5), (m["waist_radius"] * 0.75, half * 0.7,
                                                              m["waist_radius"] * 0.65), material)



@part("beast_tail", materials=['tip', 'rings'])
def part_beast_tail(beast, spec):
    """A tail from the rump, bushy by default, with an optional tip colour. curl_deg bends it
    along its length (upward when positive, as a cat carries its tail), and rings bands it."""
    b = beast.b
    base = beast.joints["tail_base"]
    length = spec.get("length", 0.45)
    thick = spec.get("thickness", 0.075 if spec.get("style", "bushy") == "bushy" else 0.025)
    droop = math.radians(spec.get("droop_deg", 35))
    axis = Vector((0, math.cos(droop), -math.sin(droop)))
    material = spec.get("material", "skin")
    if beast.body.get("torso") == "smooth" and spec.get("style", "bushy") == "thin":
        # The tail's root: a short dock of coat that runs from the rump into a thin tail, so
        # it does not look stuck on. (A bushy tail's hair covers its own root.)
        root = max(thick * 1.6, 0.035)
        b.ball(base, tuple(axis * root * 0.5), (root, root * 1.6, root * 1.1), "skin", (-droop * 0.6, 0, 0))
    if spec.get("curl_deg"):
        return _curled_tail(beast, spec, base, length, thick, droop, material)
    b.ball(base, tuple(axis * length * 0.5), (thick, length * 0.52, thick * 1.1), material, (-droop, 0, 0))
    if spec.get("tip"):
        b.ball(base, tuple(axis * length * 0.86), (thick * 0.8, length * 0.2, thick * 0.85), spec["tip"],
               (-droop, 0, 0))



def _curled_tail(beast, spec, base, length, thick, droop, material):
    """A tail that bends steadily along its length, built as a chain of tapering segments
    with a ball at each joint, so it reads as one curved, flexible tail rather than a stick."""
    from kit.quadruped.head import segment
    b = beast.b
    curl = math.radians(spec["curl_deg"])
    count = 8
    step = length / count
    rings, tip = spec.get("rings"), spec.get("tip")
    point, angle = Vector((0, 0, 0)), -droop  # angle above the horizontal, pointing back (+y)
    for i in range(count):
        a = angle + curl * (i + 0.5) / count
        nxt = point + Vector((0, math.cos(a), math.sin(a))) * step
        r0 = thick * (1 - 0.45 * i / count)
        r1 = thick * (1 - 0.45 * (i + 1) / count)
        mat = material
        if tip and i >= count - 2:
            mat = tip
        elif rings and i % 2 == 1:
            mat = rings
        segment(b, base, tuple(point), tuple(nxt), r0, r1, mat)
        b.ball(base, tuple(nxt), (r1, r1, r1), mat)
        point = nxt
    b.ball(base, (0, 0, 0), (thick * 1.1, thick * 1.1, thick * 1.1), material)


@part("claws")
def part_claws(beast, spec):
    b, p = beast.b, beast.body["paw_radius"]
    for leg in LEGS:
        paw = beast.joints[f"{leg}_paw"]
        for x in (-0.5, 0.0, 0.5):
            cone(b, paw, (x * p * 0.9, -p * 1.65, -p * 0.55), p * 0.16, 0.002, p * 0.4,
                 spec.get("material", "claw"), (math.radians(105), 0, 0))
