"""Four-legged kit body (imported inside Blender).

The spine runs along the facing direction (-Y). Each leg has four joints: upper (shoulder or
hip), lower (elbow or knee), meta (pastern or hock), and paw. Motion is in motions.py; parts
in this folder add to the body.
"""
import math

import bmesh
import bpy
from mathutils import Vector

from kit.shapes import Builder, cone

LEGS = ("front_l", "front_r", "rear_l", "rear_r")
# How far up the neck (as a share of its length) its skin has handed over from the chest to
# the neck joint (Beast.bind_neck).
NECK_BEND = 0.5


def neck_tilt(body):
    """How far the neck leans forward from upright, radians (48 degrees unless the body sets
    neck_tilt_deg: lower for a deer's upright neck, higher for a cow's level one)."""
    return math.radians(body.get("neck_tilt_deg", 48))


def rounded(c, s, square=2.0):
    """A point round a unit ring at angle (cos c, sin s): an ellipse for square = 2, more
    and more a rounded rectangle above it (a superellipse), as a cow's square barrel."""
    if square == 2.0:
        return c, s
    p = 2.0 / square
    return math.copysign(abs(c) ** p, c), math.copysign(abs(s) ** p, s)


class Surface:
    """A lofted shape that parts lie on (patches, a blaze, a pale muzzle): section(t) gives
    (y, z, side radius, up radius) in the joint's frame for t across span, and square is how
    squared its sections are (see rounded). Angles round it run from the top (0) through the
    +X side (pi/2) to the bottom (pi)."""

    def __init__(self, joint, section, span, square=2.0):
        self.joint, self.section, self.span, self.square = joint, section, span, square

    def point(self, t, angle, lift=1.0):
        y, z, rx, rz = self.section(t)
        c, s = rounded(math.cos(angle), math.sin(angle), self.square)
        return Vector((s * rx * lift, y, z + c * rz * lift))


def loft(b, parent, rings, material, sides=24, cap=0.8, square=2.0):
    """One smooth closed surface through a list of elliptical rings, each (centre, side axis,
    up axis, side radius, up radius), with rounded ends. A body made of one surface shades
    and outlines smoothly; overlapping balls leave a depth step, and so a line, at each
    join."""
    def ring(centre, side, up, rx, rz):
        points = []
        for a in (math.tau * k / sides for k in range(sides)):
            c, s = rounded(math.cos(a), math.sin(a), square)
            points.append(centre + side * c * rx + up * s * rz)
        return points
    first, last = rings[0], rings[-1]
    start_dir = (first[0] - rings[1][0]).normalized()
    end_dir = (last[0] - rings[-2][0]).normalized()
    loops = []
    for angle in (80, 60, 35):  # a quarter-round cap ahead of the first ring
        a = math.radians(angle)
        c, side, up, rx, rz = first
        reach = min(rx, rz) * cap
        loops.append(ring(c + start_dir * reach * math.sin(a), side, up, rx * math.cos(a), rz * math.cos(a)))
    loops += [ring(*r) for r in rings]
    for angle in (35, 60, 80):
        a = math.radians(angle)
        c, side, up, rx, rz = last
        reach = min(rx, rz) * cap
        loops.append(ring(c + end_dir * reach * math.sin(a), side, up, rx * math.cos(a), rz * math.cos(a)))
    poles = (first[0] + start_dir * min(first[3], first[4]) * cap,
             last[0] + end_dir * min(last[3], last[4]) * cap)

    mesh = bmesh.new()
    verts = [[mesh.verts.new(tuple(v)) for v in loop] for loop in loops]
    for a, c in zip(verts, verts[1:]):
        for k in range(sides):
            mesh.faces.new((a[k], a[(k + 1) % sides], c[(k + 1) % sides], c[k]))
    for pole, loop in ((poles[0], verts[0]), (poles[1], verts[-1])):
        tip = mesh.verts.new(tuple(pole))
        for k in range(sides):
            mesh.faces.new((loop[k], loop[(k + 1) % sides], tip))
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
    data = bpy.data.meshes.new("loft")
    mesh.to_mesh(data)
    mesh.free()
    obj = bpy.data.objects.new("loft", data)
    bpy.context.scene.collection.objects.link(obj)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    return b._finish(obj, parent, (0, 0, 0), (1, 1, 1), (0, 0, 0), material)


# Grazers' heads (head_style), each a list of sections from the back of the skull (t = 0) to
# the lips (t = 1): [t, half width, half depth, height of the centre], in head radii. The
# head runs from 0.95 head radii behind its joint to 0.55 head radii plus snout_length ahead.
# A body may give its own as head_profile. head_square squares the sections (2 is round).
HEAD_PROFILES = {
    # A horse's: deepest at the round cheek, tapering straight down the face to the muzzle,
    # which swells a little at the nostrils; flat-sided.
    "equine": ([[0.0, 0.62, 0.55, 0.35], [0.12, 0.8, 0.85, 0.05], [0.28, 0.78, 0.92, -0.08],
                [0.45, 0.6, 0.68, 0.0], [0.65, 0.5, 0.54, -0.01], [0.84, 0.45, 0.46, -0.03],
                [0.94, 0.48, 0.47, -0.05], [1.0, 0.4, 0.38, -0.07]], 2.6),
    # A cow's: a broad poll and forehead, a short face, a wide square muzzle.
    "bovine": ([[0.0, 0.8, 0.6, 0.35], [0.15, 0.95, 0.8, 0.1], [0.35, 0.85, 0.78, 0.02],
                [0.55, 0.66, 0.6, -0.02], [0.78, 0.6, 0.5, -0.05], [0.92, 0.66, 0.5, -0.08],
                [1.0, 0.58, 0.42, -0.1]], 3.0),
    # A deer's: fine, tapering to a narrow, pointed muzzle.
    "cervine": ([[0.0, 0.6, 0.55, 0.3], [0.15, 0.78, 0.8, 0.08], [0.35, 0.7, 0.7, 0.0],
                 [0.55, 0.48, 0.5, -0.02], [0.78, 0.32, 0.36, -0.05], [0.93, 0.25, 0.28, -0.07],
                 [1.0, 0.17, 0.2, -0.08]], 2.2),
}


def head_surface(joint, body):
    """A grazer's head as a Surface on its head joint, from its profile (HEAD_PROFILES)."""
    hr, snout = body["head_radius"], body["snout_length"]
    keys, square = HEAD_PROFILES[body["head_style"]]
    keys = body.get("head_profile", keys)
    square = body.get("head_square", square)
    back, front = hr * 0.95, -(hr * 0.55 + snout)

    def section(t):
        for k0, k1 in zip(keys, keys[1:]):
            if t <= k1[0]:
                u = max(0.0, (t - k0[0]) / (k1[0] - k0[0]))
                u = u * u * (3 - 2 * u)
                w, d, z = (a + (c - a) * u for a, c in zip(k0[1:], k1[1:]))
                break
        else:
            w, d, z = keys[-1][1:]
        return back + (front - back) * t, z * hr, w * hr, d * hr
    return Surface(joint, section, (0.0, 1.0), square)


def neck_depth(body, t):
    """Half the neck's depth (front to back) at a share t of its length, 0 at the chest."""
    r = body["neck_radius"]
    if body.get("neck_style") != "tapered":
        return r * 1.2
    base = r * body.get("neck_base", 1.7)
    return base + (r * 0.92 - base) * (max(0.0, t) ** 0.8)


def leg_side(leg):
    return -1 if leg.endswith("_l") else 1  # "l" is the character's right, at -X


def leg_sizes(body, leg):
    end = "front" if leg.startswith("front") else "rear"
    return body[f"{end}_upper"], body[f"{end}_lower"], body[f"{end}_meta"]


def leg_offset(body, leg):
    """Where the leg's top joint sits in the spine's frame."""
    sign = -1 if leg.startswith("front") else 1
    return Vector((leg_side(leg) * body["leg_spread"], sign * body["body_half_length"],
                   -body["leg_drop"]))


def ankle_lift(body, leg):
    """The ankle (top of the meta segment) relative to the paw centre at rest."""
    _, _, meta = leg_sizes(body, leg)
    if leg.startswith("front"):
        return Vector((0, -0.01, meta))
    # The hock sits up and behind the paw; hock_back (0.35, as a share of the meta) sets how
    # far, so a horse's hind cannon can stand almost upright.
    back = body.get("hock_back", 0.35)
    return Vector((0, meta * back, meta * math.sqrt(max(0.0, 1 - back * back))))


def forearm_set_back(body, leg):
    """How far behind its shoulder joint a front paw stands at rest. 0 unless the body sets
    leg_style = "horse": then the upper arm slopes back to an elbow at the belly and the
    forearm, knee, and cannon stand straight up under it, as on a horse, instead of the paw
    standing under the shoulder with the leg kinked between."""
    if body.get("leg_style") != "horse" or not leg.startswith("front"):
        return 0.0
    upper, lower, meta = leg_sizes(body, leg)
    height = body["spine_height"] - body["leg_drop"] - body["paw_radius"] - meta - lower
    drop = max(-1.0, min(1.0, height / upper))
    return upper * math.sqrt(1 - drop * drop)


class Beast:
    def __init__(self, design, body, ramps):
        self.design, self.body = design, body
        self.b = Builder(ramps)
        self.joints = {}
        # Optional coat colours: "head" for the head and snout, "legs" for the legs below the
        # elbow and knee. Both fall back to the main coat, skin.
        colours = design.get("materials", {})
        self.head_material = "head" if "head" in colours else "skin"
        self.leg_material = "legs" if "legs" in colours else "skin"
        self.hooves = next((p for p in design.get("parts", []) if p["type"] == "hooves"), None)
        self.face = None   # a grazer's head (HEAD_PROFILES) as a Surface, for parts on it
        self.torso = None  # a smooth barrel as a Surface

    def build(self):
        b, m, j = self.b, self.body, self.joints
        root = b.pivot("root", None, (0, 0, 0))
        spine = b.pivot("body", root, (0, 0, m["spine_height"]))
        j.update(root=root, body=spine)
        for name in ("pack", "tail", "sway"):  # driven by the render loop; unused here
            j[name] = b.pivot(name, spine, (0, 0, 0))
        half, skin = m["body_half_length"], "skin"
        cr, wr, rr = m["chest_radius"], m["waist_radius"], m["rump_radius"]
        if m.get("torso") == "smooth":
            self.smooth_torso(spine)
        else:  # chest, waist, and rump: fine for lean hunters, lumpy on big grazers
            b.ball(spine, (0, -half * 0.7, -0.01), (cr, cr * 1.35, cr * 1.3), skin)
            b.ball(spine, (0, 0, 0.0), (wr, half * 0.8, wr * 1.08), skin)
            b.ball(spine, (0, half * 0.75, 0.0), (rr, rr * 1.25, rr * 1.1), skin)
        for leg in LEGS:
            self.build_leg(spine, leg)
        self.build_head(spine)
        if m.get("torso") == "smooth":
            # High on the rounded end of the barrel, where a horse's or cow's tail is set.
            end_y, end_z, end_rx, end_rz = self.torso.section(self.torso.span[1])
            reach = min(end_rx, end_rz) * 0.8
            a = math.radians(48)
            j["tail_base"] = b.pivot("tail_base", spine, (0, end_y + reach * math.sin(a) - 0.01,
                                                          end_z + end_rz * math.cos(a) * 0.95))
        else:
            j["tail_base"] = b.pivot("tail_base", spine, (0, half + rr * 0.75, 0.05))

    def smooth_torso(self, spine):
        """A barrel: a close chain of ovals whose size eases from chest to waist to rump, so
        the outline runs smooth instead of three bulges. torso_width (0.8) makes it narrower
        than it is deep, as a horse or cow is; torso_depth (1.15) sets the depth.

        For a cow's boxy frame: torso_square (2, an oval) squares the sections toward a
        rounded rectangle; torso_level = true keeps the back a straight level line, with only
        the belly following the radius; rump_end (0.62) is how full the rump stays at the
        tail end and torso_cap (0.8) how round the ends are, lower for a square-cut rump."""
        b, m = self.b, self.body
        half = m["body_half_length"]
        cr, wr, rr = m["chest_radius"], m["waist_radius"], m["rump_radius"]
        width, depth = m.get("torso_width", 0.8), m.get("torso_depth", 1.15)
        self.torso_square = m.get("torso_square", 2.0)
        level = m.get("torso_level", False)
        keys = [(-1.12, cr * 0.6), (-0.68, cr), (0.0, wr), (0.7, rr), (1.1, rr * m.get("rump_end", 0.62))]

        def radius(t):
            for (t0, r0), (t1, r1) in zip(keys, keys[1:]):
                if t <= t1:
                    u = max(0.0, (t - t0) / (t1 - t0))
                    return r0 + (r1 - r0) * u * u * (3 - 2 * u)
            return keys[-1][1]
        count = 24
        span = keys[-1][0] - keys[0][0]
        side, up = Vector((1, 0, 0)), Vector((0, 0, 1))

        def section(t):
            """(y, z, side radius, up radius) of the barrel at t, in body-lengths from the middle."""
            r = radius(t)
            if level:  # the top of every section on one line, the waist's
                return t * half, (wr - r) * depth, r * width, r * depth
            # The chest hangs a little lower than the loins, as the brisket does.
            return t * half, -0.06 * cr * max(0.0, -t), r * width, r * depth
        rings = []
        for i in range(count):
            y, z, rx, rz = section(keys[0][0] + span * i / (count - 1))
            rings.append((Vector((0, y, z)), side, up, rx, rz))
        loft(b, spine, rings, "skin", cap=m.get("torso_cap", 0.8), square=self.torso_square)
        # For parts that lie on the barrel's surface (patches, underbelly) and the tail's root.
        self.torso = Surface(spine, section, (keys[0][0], keys[-1][0]), self.torso_square)

    def build_leg(self, spine, leg):
        b, m = self.b, self.body
        upper_len, lower_len, meta_len = leg_sizes(m, leg)
        front = leg.startswith("front")
        r, thigh = m["leg_radius"], m["thigh_radius"]
        upper = b.pivot(f"{leg}_upper", spine, leg_offset(m, leg))
        shin = self.leg_material
        lower = b.pivot(f"{leg}_lower", upper, (0, 0, -upper_len))
        meta = b.pivot(f"{leg}_meta", lower, (0, 0, -lower_len))
        if m.get("leg_style") == "horse":
            # No round shoulder or haunch ball (it bulged out under the barrel and at the
            # chest): the upper arm or thigh tapers from deep in the body to the elbow or
            # stifle, then a muscled forearm or gaskin narrows to a slim knee or hock and a
            # clean cannon.
            b.limb(upper, upper_len, thigh * (0.85 if front else 1.0), r * 1.4, "skin")
            b.limb(lower, lower_len, r * (1.4 if front else 1.3), r * 0.92, shin)
            b.limb(meta, meta_len, r * 0.88, r * 0.78, shin)
        else:
            top = thigh * (0.9 if front else 1.15)
            # On a smooth (narrower) barrel the shoulder and haunch stay inside its outline.
            wide = 0.58 if m.get("torso") == "smooth" else 0.8
            b.ball(upper, (0, 0, -upper_len * 0.35), (top * wide, top * 1.1, upper_len * 0.55), "skin")
            b.limb(upper, upper_len, r * 1.25, r * 1.05, "skin")
            b.limb(lower, lower_len, r * 1.05, r * 0.8, shin)
            b.limb(meta, meta_len, r * 0.8, r * 0.72, shin)
        paw = b.pivot(f"{leg}_paw", meta, (0, 0, -meta_len))
        p = m["paw_radius"]
        if self.hooves:  # a flared hoof instead of a padded paw (the hooves part)
            hoof = self.hooves.get("material", "hoof")
            cone(b, paw, (0, -p * 0.1, -p * 0.3), p * 1.08, p * 0.78, p * 1.4, hoof)
            b.box(paw, (0, -p * 0.1, -p + 0.009), (p * 2.0, p * 2.0, 0.018), "ink")  # sole
        else:
            b.ball(paw, (0, -p * 0.35, -p * 0.25), (p * 0.95, p * 1.4, p * 0.75), shin)
            b.box(paw, (0, -p * 0.3, -p + 0.009), (p * 2.15, p * 2.9, 0.018), "ink")  # sole
        self.joints.update({f"{leg}_upper": upper, f"{leg}_lower": lower,
                            f"{leg}_meta": meta, f"{leg}_paw": paw})

    def build_head(self, spine):
        b, m = self.b, self.body
        half, length, r = m["body_half_length"], m["neck_length"], m["neck_radius"]
        # neck_lift (0.05 m) raises where the neck leaves the chest. A horse's neck sets on
        # high, so its crest runs straight into the withers; set too low, the top of the
        # barrel stands above the crest as a hump.
        neck = b.pivot("neck", spine, (0, -half * 1.02, m.get("neck_lift", 0.05)))
        tilt = neck_tilt(m)  # the neck rises forward
        reach = Vector((0, -math.sin(tilt), math.cos(tilt))) * length
        if m.get("neck_style") == "tapered":
            # Deep where it leaves the chest, narrowing to the head, and flatter side to
            # side than front to back, as a horse's or deer's neck is.
            width = m.get("neck_width", 0.66)
            back = Vector((0, math.cos(tilt), math.sin(tilt)))  # across the neck, up its crest
            rings = []
            count = 12
            for i in range(count):
                t = -0.15 + 1.12 * i / (count - 1)
                rad = neck_depth(m, t)
                rings.append((reach * t, Vector((1, 0, 0)), back, rad * width, rad))
            # Skinned once the body is built (bind_neck): its base stays with the chest.
            self.neck_loft = (loft(b, neck, rings, "skin"), reach)
        else:
            for t in (0.0, 0.45, 0.9):
                b.ball(neck, tuple(reach * t), (r * (1.15 - 0.2 * t), r * 1.2, r * (1.25 - 0.2 * t)), "skin")
        head = b.pivot("head", neck, tuple(reach))
        # head_width / head_depth broaden the whole head and everything on it (eyes, ears,
        # muzzle, tack) without moving it: a cow's or draft horse's broad face.
        head.scale = (m.get("head_width", 1.0), 1.0, m.get("head_depth", 1.0))
        hr, snout, face = m["head_radius"], m["snout_length"], self.head_material
        if m.get("head_style") in HEAD_PROFILES:
            # A grazer's head: one lofted surface traced through the profile's sections,
            # deep at the cheek and tapering to the muzzle, with only the lower lip and chin
            # on the jaw (they move as it nibbles).
            self.face = head_surface(head, m)
            span = self.face.span
            rings = []
            count = 18
            for i in range(count):
                y, z, rx, rz = self.face.section(span[0] + (span[1] - span[0]) * i / (count - 1))
                rings.append((Vector((0, y, z)), Vector((1, 0, 0)), Vector((0, 0, 1)), rx, rz))
            loft(b, head, rings, face, cap=0.55, square=self.face.square)
            y, z, rx, rz = self.face.section(0.86)
            jaw = b.pivot("jaw", head, (0, y, z - rz * 0.62))
            ly, _, lrx, lrz = self.face.section(0.97)
            b.ball(jaw, (0, (ly - y) * 0.5, 0.0), (lrx * 0.72, abs(ly - y) * 0.75 + hr * 0.08, lrz * 0.42), face)
            self.joints.update(neck=neck, head=head, jaw=jaw)
            end_y, end_z, _, end_rz = self.face.section(1.0)
            self.snout_tip = Vector((0, end_y - min(rx, end_rz) * 0.3, end_z))
            return
        else:
            b.ball(head, (0, 0, 0.02), (hr * 0.95, hr * 1.05, hr * 0.88), face)
            cone(b, head, (0, -hr * 0.55 - snout / 2, -0.015), hr * 0.55, hr * 0.3, snout, face,
                 (math.radians(90), 0, 0), (1, 0.8, 1))
            jaw = b.pivot("jaw", head, (0, -hr * 0.45, -hr * 0.38))
            cone(b, jaw, (0, -snout * 0.42, 0), hr * 0.38, hr * 0.2, snout * 0.85, face,
                 (math.radians(90), 0, 0), (1, 0.45, 1))
        self.joints.update(neck=neck, head=head, jaw=jaw)
        self.snout_tip = Vector((0, -hr * 0.55 - snout, -0.015))

    def bind_neck(self):
        """Skin the lofted neck: its base to the chest, easing to the neck joint by halfway
        up, so the neck bends where it leaves the body as the head goes down."""
        import numpy as np
        from kit.cloth import Skin
        loft_obj, reach = getattr(self, "neck_loft", (None, None))
        if loft_obj is None:
            return []
        count = len(loft_obj.data.vertices)
        local = np.empty(count * 3)
        loft_obj.data.vertices.foreach_get("co", local)
        along = local.reshape(-1, 3) @ np.array(reach.normalized()) / reach.length
        u = np.clip((along - 0.02) / (NECK_BEND - 0.02), 0.0, 1.0)
        follow = u * u * (3 - 2 * u)
        return [Skin(loft_obj, self.joints, {"body": 1 - follow, "neck": follow})]

    def build_parts(self):
        for spec in self.design.get("parts", []):
            self.parts[spec["type"]](self, spec)


def build_character(design, body, ramps, parts):
    """Build the body, then the design's parts. parts maps each part name to its function."""
    beast = Beast(design, body, ramps)
    beast.parts = parts
    beast.build()
    beast.build_parts()
    blade = beast.b.pivot("blade", beast.joints["root"], (0, 0, 0))  # no held weapon
    bpy.context.view_layer.update()
    props = {"held": [], "sheathed": [], "blade": blade, "tip": Vector((0, 0, 0)),
             "always_held": False, "cloth": beast.bind_neck()}
    return beast.joints, beast.b.meshes, props
