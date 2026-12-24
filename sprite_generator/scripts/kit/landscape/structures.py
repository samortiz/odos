"""Structures: buildings from the timber, masonry and roof kits; mountains and outcrops from
the rock kit; the interior kit (wall sections, furniture); and village pieces (fences, a field
gate with states, a well).

Kit parts never reach the game alone: a building is assembled in 3D and rendered whole, so
lighting, shadows and overlap inside it come for free. The game cuts it into depth slices.

Coordinates: ground level is z = 0 and the asset's ground point (the origin) is the centre
of its footprint. A building's front faces +x, which is south-east on screen at yaw 0 (a yaw
of 270 turns the front to the south-west). Walls are named as seen from outside, facing the
front: "front" (+x), "back" (-x), "left" (-y) and "right" (+y).

Door points go to model.meta["doors"] as (x, y, in_x, in_y): where a body stands to use the
door, just outside it, and the direction that walks in (render coordinates; the export turns
them into the game's). A building also records its solid parts as boxes (x0, y0, x1, y1) in
model.meta["boxes"]: its walls on their plinth, and a boat on the stocks (a timber stack or
crates are low enough to stand behind, and may lie outside the footprint, where the town's
layout doesn't look for them). A design whose [structure] sets
collide = "parts" blocks with those instead of its whole footprint, so a yard in front of
its door can be walked.

Roles
  building      wall, frame, stone, roof, door, window, wood, mortar, masonry, chimney
                (and optional *_alt roles; see building())
  mountain      rock (rock and snow slots), scree, cave
  wall_section  wall, frame
  furniture     wood, cloth, stone, metal, fire
  gate, fence   timber
  well          stone, timber, roof, metal
"""
import math

from mathutils import Matrix, Vector

from kit.landscape import generator

WALLS = {
    # outward normal, direction along the wall (left to right seen from outside)
    "front": (Vector((1, 0, 0)), Vector((0, 1, 0))),
    "back": (Vector((-1, 0, 0)), Vector((0, -1, 0))),
    "left": (Vector((0, -1, 0)), Vector((1, 0, 0))),
    "right": (Vector((0, 1, 0)), Vector((-1, 0, 0))),
}


# How far a roof's underside sits above the top of the walls, so wall corners never show
# through the slope.
SEAT = 0.3


def turned(verts, quarter):
    """Vertices turned a quarter turn about z (so a roof built along x runs along y)."""
    if not quarter:
        return verts
    return [Vector((-v[1], v[0], v[2])) for v in verts]


# ---------------------------------------------------------------------------------- building

UP = Vector((0, 0, 1))


def rot(axis, degrees):
    return Matrix.Rotation(math.radians(degrees), 3, axis)


class Shell:
    """The building's walls: one entry per wall and storey, for openings and framing."""

    def __init__(self, width, depth, plinth, storey, storeys, jetty):
        self.width, self.depth = width, depth
        self.plinth, self.storey, self.storeys, self.jetty = plinth, storey, storeys, jetty

    def plane(self, wall, k):
        """Centre of a wall's outer face at the bottom of storey k, and its length."""
        n, t = WALLS[wall]
        jet = self.jetty * k
        if wall in ("front", "back"):
            centre = n * (self.width / 2 + jet)
            length = self.depth
        else:
            centre = n * (self.depth / 2)
            length = self.width + 2 * jet
        return centre + Vector((0, 0, self.plinth + k * self.storey)), length


def wall_box(model, role, shell, wall, k, inset=0.0, thick=0.28):
    n, t = WALLS[wall]
    base, length = shell.plane(wall, k)
    centre = base - n * (inset + thick / 2) + Vector((0, 0, shell.storey / 2))
    model.box(role, centre, (length + (thick if wall in ("left", "right") else -0.01), thick, shell.storey),
              ux=t, uy=-n)


# --------------------------------------------------------------------- surface detail
#
# Walls and roofs are covered in their real pieces (stones, bricks, boards, shingles, slates,
# thatch courses) over a core, so the toon bands, grain and outline show each piece: every
# piece is tilted a few degrees, so its face falls in a neighbouring band now and then, the
# gaps between pieces show the core (mortar, or the roof's underlayer), and about a quarter
# of the pieces take the role's "_alt" slot (a design maps e.g. masonry_alt; without one the
# alt slot uses the role's own material).

def free_spans(lo, hi, blocked):
    """[lo, hi] minus the blocked (a, b) spans."""
    spans = [(lo, hi)]
    for a, b in blocked:
        out = []
        for x0, x1 in spans:
            if b <= x0 or a >= x1:
                out.append((x0, x1))
                continue
            if a > x0:
                out.append((x0, a))
            if b < x1:
                out.append((b, x1))
        spans = out
    return [(a, b) for a, b in spans if b - a > 0.05]


def pieces(rng, a, b, length, first=None, least=0.08):
    """Lengths along [a, b]: a list of (start, end) laid end to end, no slivers at the end."""
    out = []
    x = a
    while x < b - 1e-6:
        size = first if first is not None else length()
        first = None
        end = min(x + size, b)
        if b - end < least:
            end = b
        out.append((x, end))
        x = end
    return out


MASONRY = {
    # course height, piece length, joint, how far a piece stands proud, tilt (degrees),
    # how much shorter than its course a piece may be, share of alt pieces, piece depth
    "rubble": dict(course=(0.17, 0.3), length=(0.2, 0.52), gap=0.035, proud=(0.015, 0.05),
                   tilt=5.0, shrink=0.05, alt=0.3, depth=0.1),
    "ashlar": dict(course=(0.27, 0.31), length=(0.4, 0.68), gap=0.022, proud=(0.012, 0.022),
                   tilt=1.5, shrink=0.0, alt=0.2, depth=0.1),
    "brick": dict(course=(0.09, 0.09), length=(0.23, 0.23), gap=0.024, proud=(0.01, 0.018),
                  tilt=1.2, shrink=0.0, alt=0.28, depth=0.06),
}


def masonry_face(model, role, origin, n, length, height, style, rng, holes=(), half_at=None):
    """Lay stones or bricks in courses over a wall face. origin is the bottom centre of the
    face, n its outward normal; holes are (x0, x1, z0, z1) spans to leave clear (openings,
    measured along the face and up from origin); half_at(z) narrows the face upward (a
    gable). Returns nothing; the joints show whatever is behind (the wall's mortar core)."""
    s = MASONRY[style]
    t = UP.cross(n).normalized()
    z, row = 0.0, 0
    while z < height - 0.03:
        h = rng.uniform(*s["course"])
        if height - z - h < 0.07:
            h = height - z
        half = length / 2 if half_at is None else half_at(z + h)
        if half < 0.06:
            break
        blocked = [(a, b) for a, b, lo, hi in holes if lo < z + h and hi > z]
        for a, b in free_spans(-half, half, blocked):
            if style == "brick":  # running bond: each course starts half a brick along
                first = 0.115 if row % 2 else 0.23
            else:
                first = rng.uniform(*s["length"]) * rng.uniform(0.3, 1.0)
            for pa, pb in pieces(rng, a, b, lambda: rng.uniform(*s["length"]), first):
                gap = s["gap"]
                ph = h - gap - rng.uniform(0, s["shrink"])
                zc = z + gap / 2 + ph / 2 + rng.uniform(-1, 1) * s["shrink"] * 0.3
                proud = rng.uniform(*s["proud"])
                tilt = s["tilt"]
                r = (rot(n, rng.uniform(-0.5, 0.5) * tilt) @ rot(t, rng.uniform(-1, 1) * tilt)
                     @ rot(UP, rng.uniform(-1, 1) * tilt))
                centre = origin + t * ((pa + pb) / 2) + UP * zc + n * (proud - s["depth"] / 2)
                model.box(role, centre, (pb - pa - gap, s["depth"], ph), ux=r @ t, uy=r @ (-n),
                          material=1 if rng.random() < s["alt"] else 0)
        z += h
        row += 1


def boards_face(model, role, origin, n, length, height, rng, holes=(), top_at=None):
    """Vertical boards over a wall face (a barn's cladding), each turned a few degrees about
    its length so neighbouring boards catch the light differently. top_at(|x|) is the top
    of the face at a distance from its centre (a gable); boards stop under openings."""
    t = UP.cross(n).normalized()
    for a, b in pieces(rng, -length / 2, length / 2, lambda: rng.uniform(0.2, 0.3), least=0.1):
        top = height if top_at is None else top_at(max(abs(a), abs(b)))
        if top < 0.05:
            continue
        blocked = [(lo, hi) for x0, x1, lo, hi in holes if x0 < b and x1 > a]
        twist = rng.uniform(-4, 4)
        alt = 1 if rng.random() < 0.3 else 0
        r = rot(UP, twist) @ rot(n, rng.uniform(-0.4, 0.4))
        for lo, hi in free_spans(0.0, top, blocked):
            centre = origin + t * ((a + b) / 2) + UP * ((lo + hi) / 2) + n * 0.03
            model.box(role, centre, (b - a - 0.018, 0.06, hi - lo), ux=r @ t, uy=r @ (-n), material=alt)


def timber_frame(model, shell, wall, k, openings, rng):
    _, length = shell.plane(wall, k)
    h = shell.storey
    half = length / 2
    frame_member(model, shell, wall, k, (-half, 0.08), (half, 0.08))           # sill
    frame_member(model, shell, wall, k, (-half, h - 0.08), (half, h - 0.08))   # head
    posts = max(2, round(length / 1.35) + 1)
    for i in range(posts):
        x = -half + 0.08 + (length - 0.16) * i / (posts - 1)
        if any(abs(x - o[0]) < o[1] / 2 + 0.1 for o in openings):
            continue
        frame_member(model, shell, wall, k, (x, 0.05), (x, h - 0.05), width=rng.uniform(0.14, 0.18))
    # A mid rail and corner braces.
    for x0, x1 in ((-half, -half + 1.2), (half - 1.2, half)):
        if not any(min(x0, x1) - 0.3 < o[0] < max(x0, x1) + 0.3 for o in openings):
            lo, hi = (x0, 0.15), (x1, h * 0.62)
            if x0 > 0:
                lo, hi = (x1, 0.15), (x0, h * 0.62)
            frame_member(model, shell, wall, k, lo, hi, width=0.12)
    if rng.random() < 0.8:
        frame_member(model, shell, wall, k, (-half, h * 0.5), (half, h * 0.5), width=0.11)


def frame_member(model, shell, wall, k, a, b, width=0.15, proud=0.05):
    """A timber member on a wall's outer face from a to b, each (along, up) in metres from the
    wall's centre at the bottom of storey k. Old oak is never quite straight: each member is
    turned a little about its length, so long beams change band along the wall."""
    n, t = WALLS[wall]
    base, _ = shell.plane(wall, k)
    p = base + t * a[0] + Vector((0, 0, a[1]))
    q = base + t * b[0] + Vector((0, 0, b[1]))
    axis = q - p
    ux = axis.normalized()
    r = rot(ux, model.rng.uniform(-6, 6))
    model.box("frame", (p + q) / 2 + n * (proud / 2 - 0.03),
              (axis.length + width * 0.6, proud + 0.06, width), ux=ux, uy=r @ n)


def quoins(model, shell, k):
    """Dressed corner stones, alternately long and short, standing a little proud."""
    rng = model.rng
    for sx in (-1, 1):
        for sy in (-1, 1):
            corner = Vector((sx * shell.width / 2, sy * shell.depth / 2, 0))
            for i in range(int(shell.storey / 0.3)):
                z = shell.plinth + k * shell.storey + 0.15 + i * 0.3
                long_x = i % 2 == 0
                size = (0.62 if long_x else 0.34, 0.34 if long_x else 0.62, 0.27)
                centre = corner + Vector((-sx * size[0] / 2 + sx * 0.03, -sy * size[1] / 2 + sy * 0.03, z))
                r = rot(UP, rng.uniform(-1.5, 1.5))
                model.box("stone", centre, size, ux=r @ Vector((1, 0, 0)), uy=r @ Vector((0, 1, 0)),
                          material=1 if rng.random() < 0.25 else 0)


def plank_leaf(model, role, at, t, n, w, h, rng, boards, ledges=True):
    """A door or shutter of vertical boards on ledges with a brace, its bottom centre at
    at, facing n."""
    model.box("window", at + n * 0.0 + UP * (h / 2), (w, 0.04, h), ux=t, uy=-n)  # dark behind the joints
    bw = w / boards
    for i in range(boards):
        x = -w / 2 + bw * (i + 0.5)
        r = rot(UP, rng.uniform(-3, 3))
        model.box(role, at + t * x + n * 0.03 + UP * (h / 2), (bw - 0.02, 0.04, h - rng.uniform(0, 0.03)),
                  ux=r @ t, uy=r @ (-n), material=1 if rng.random() < 0.3 else 0)
    if ledges:
        for z in (h * 0.18, h * 0.82):
            model.box(role, at + n * 0.065 + UP * z, (w - 0.08, 0.03, 0.1), ux=t, uy=-n)
        a = at - t * (w / 2 - 0.08) + UP * (h * 0.2)
        b = at + t * (w / 2 - 0.08) + UP * (h * 0.8)
        axis = b - a
        model.box(role, (a + b) / 2 + n * 0.065, (axis.length, 0.03, 0.09), ux=axis.normalized(), uy=n)


def door(model, shell, wall, offset, rng, width=1.0):
    n, t = WALLS[wall]
    base, _ = shell.plane(wall, 0)
    w, h = width, 1.95
    at = base + t * offset
    plank_leaf(model, "door", at + n * 0.0, t, n, w, h, rng, boards=max(4, round(w / 0.2)))
    for side in (-1, 1):  # jambs
        model.box("frame", at + t * side * (w / 2 + 0.07) + n * 0.04 + Vector((0, 0, h / 2 + 0.05)),
                  (0.16, 0.14, h + 0.1), ux=t, uy=-n)
    model.box("frame", at + n * 0.05 + Vector((0, 0, h + 0.12)), (w + 0.4, 0.16, 0.2), ux=t, uy=-n)
    # The doorstep: on the ground, up to the threshold (at is at floor level, the plinth's top).
    step = shell.plinth
    ground = Vector((at.x, at.y, 0))
    model.box("stone", ground + n * 0.3 + Vector((0, 0, step / 2)), (w + 0.3, 0.6, step), ux=t, uy=-n)
    stand = at + n * 0.55
    model.meta.setdefault("doors", []).append((stand.x, stand.y, -n.x, -n.y))
    return (offset - w / 2 - 0.2, offset + w / 2 + 0.2, -0.1, h + 0.25)


WINDOW = (0.62, 0.72)


def window_sill(k):
    return 1.05 if k == 0 else 0.9


def window(model, shell, wall, k, offset, shutters, rng):
    n, t = WALLS[wall]
    base, _ = shell.plane(wall, k)
    at = base + t * offset + Vector((0, 0, window_sill(k)))
    w, h = WINDOW
    model.box("window", at + n * 0.0 + Vector((0, 0, h / 2)), (w, 0.06, h), ux=t, uy=-n)
    model.box("frame", at + n * 0.05 + Vector((0, 0, -0.04)), (w + 0.24, 0.16, 0.1), ux=t, uy=-n)
    model.box("frame", at + n * 0.05 + Vector((0, 0, h + 0.05)), (w + 0.24, 0.14, 0.12), ux=t, uy=-n)
    for side in (-1, 1):  # the reveal's posts
        model.box("frame", at + t * side * (w / 2 + 0.03) + n * 0.04 + Vector((0, 0, h / 2)),
                  (0.07, 0.1, h + 0.04), ux=t, uy=-n)
    # A mullion and a transom: unglazed openings, barred and boarded.
    model.box("frame", at + n * 0.03 + Vector((0, 0, h / 2)), (0.06, 0.07, h), ux=t, uy=-n)
    model.box("frame", at + n * 0.03 + Vector((0, 0, h * 0.62)), (w, 0.06, 0.05), ux=t, uy=-n)
    if shutters:
        for side in (-1, 1):
            leaf = at + t * side * (w / 2 + 0.2) + n * 0.04
            plank_leaf(model, "door", leaf, t, n, 0.36, h, rng, boards=2, ledges=False)
            for z in (h * 0.2, h * 0.8):
                model.box("door", leaf + n * 0.055 + UP * z, (0.3, 0.02, 0.07), ux=t, uy=-n)
    reach = w / 2 + (0.4 if shutters else 0.15)
    return (offset - reach, offset + reach, window_sill(k) - 0.12, window_sill(k) + h + 0.14)


# ------------------------------------------------------------------------------ roofs

ROOF = {
    # piece width, exposure (how much of each course shows), piece length, thickness, lift
    # (degrees the butt stands off the slope), share of alt pieces
    "shingle": dict(width=(0.16, 0.3), exposure=0.19, length=0.45, thick=0.03, lift=6.0, alt=0.2),
    "slate": dict(width=(0.24, 0.4), exposure=0.16, length=0.42, thick=0.024, lift=4.0, alt=0.22),
}


def slope_axes(eave_mid, down_run, rise):
    """A roof slope: eave_mid is the middle of its eave on the top surface, down_run the
    horizontal vector from the ridge line out to the eave, rise the height from eave to
    ridge. Returns (origin, u along the eave, v up the slope, n out of it, slope length)."""
    v = Vector((-down_run.x, -down_run.y, rise))
    length = v.length
    v.normalize()
    out = down_run.normalized()
    n = (out * rise + UP * down_run.length).normalized()
    u = v.cross(n).normalized()
    return eave_mid, u, v, n, length


def tile_slope(model, kind, slope, half_at, rng):
    """Shingles or slates in courses up one slope, from the eave to the ridge. half_at(s)
    is the half-width of the slope a distance s up it (a hip narrows it)."""
    o, u, v, n, L = slope
    spec = ROOF[kind]
    e, tl, tt = spec["exposure"], spec["length"], spec["thick"]
    s, row = 0.0, 0
    while s < L - e * 0.4:
        length = min(tl, L - s + 0.04)
        half = half_at(min(L, s + length))   # clipped at the course's top: never past a hip
        if half > 0.05:
            w0 = rng.uniform(*spec["width"])
            first = w0 * (0.5 if row % 2 else 1.0) * rng.uniform(0.8, 1.2)
            for a, b in pieces(rng, -half, half, lambda: rng.uniform(*spec["width"]), first, least=0.07):
                lift = spec["lift"] + rng.uniform(-2.0, 2.0)
                r = rot(n, rng.uniform(-2.5, 2.5)) @ rot(u, -lift)
                vv, nn = r @ v, r @ n
                butt = o + u * ((a + b) / 2) + v * s + n * (length * math.sin(math.radians(lift)))
                centre = butt + vv * (length / 2) + nn * (tt / 2)
                model.box("roof", centre, (b - a - 0.012, length, tt), ux=r @ u, uy=vv,
                          material=1 if rng.random() < spec["alt"] else 0)
                if row:  # the shadow under its butt, lying on the course below
                    under = (spec["length"] - e) * math.sin(math.radians(spec["lift"])) + tt + 0.004
                    model.box("roof", o + u * ((a + b) / 2) + v * (s - 0.022) + n * under,
                              (b - a + 0.01, 0.045, 0.006), ux=u, uy=v, material=2)
        s += e * rng.uniform(0.94, 1.06)
        row += 1


def thatch_slope(model, slope, half_at, rng, ridge_band=0.0):
    """Thatch laid in courses up one slope: each course a ragged strip whose butt stands off
    the course below, the butts wandering with noise, with a shadow line (roof_line slot)
    on the course below each butt. Now and then a whole course is older straw (the alt
    slot), where it was patched. ridge_band leaves that much below the ridge for the
    ridge's own band."""
    o, u, v, n, L = slope
    e = 0.3
    s = 0.0
    top = L - ridge_band
    first = True
    while s < top - 0.08:
        length = min(e * 1.7, L - s)
        half = half_at(min(L, s + length))
        if half <= 0.1:
            break
        segs = max(2, int(2 * half / 0.1))
        verts, faces, mats = [], [], []
        line_verts, line_faces = [], []
        patch = 1 if rng.random() < 0.15 else 0
        for i in range(segs + 1):
            x = -half + 2 * half * i / segs
            p = o + u * x + v * s
            ragged = 0.05 * model.noise(p, 4.0) + rng.uniform(-0.02, 0.02)
            lift = 0.05 + 0.02 * model.noise(p, 2.5)
            butt = p + v * ragged + n * lift
            verts += [butt - n * lift * 0.9, butt, o + u * x + v * (s + length) + n * 0.005]
            # The line: just below the butt, on the course underneath.
            line_verts += [p + v * (ragged - 0.06 - rng.uniform(0, 0.02)) + n * 0.035,
                           p + v * (ragged + 0.01) + n * 0.035]
        for i in range(segs):
            a, b = 3 * i, 3 * (i + 1)
            faces += [(a + 1, b + 1, b + 2, a + 2), (a, b, b + 1, a + 1)]
            mats += [patch, patch]
            c, d = 2 * i, 2 * (i + 1)
            line_faces.append((c, d, d + 1, c + 1))
        model.add("roof", verts, faces, smooth=False, material=mats)
        if not first:
            model.add("roof", line_verts, line_faces, smooth=False, material=2)
        first = False
        s += e * rng.uniform(0.92, 1.08)


def thatch_ridge(model, a, b, sides, rng, depth=0.6):
    """A block-cut ridge: a raised band of straw over the ridge, its lower edge cut in
    points, pinned with hazel liggers (frame role) along each side. a and b are the ends of
    the ridge on the thatch's top; sides is [(n, v)] for each slope (out, up the slope)."""
    axis = b - a
    length = axis.length
    u = axis.normalized()
    for n, v in sides:
        segs = max(2, int(length / 0.2))
        verts, faces = [], []
        for i in range(segs + 1):
            x = length * i / segs
            point = 0.18 if i % 2 else 0.0   # the cut points along the bottom edge
            low = a + u * x - v * (depth + point) + n * 0.02
            high = a + u * x + n * 0.1
            verts += [low - n * 0.08, low + n * 0.08, high]
        for i in range(segs):
            p, q = 3 * i, 3 * (i + 1)
            faces += [(p + 1, q + 1, q + 2, p + 2), (p, q, q + 1, p + 1)]
        if u.cross(v).dot(n) < 0:
            faces = [tuple(reversed(f)) for f in faces]
        model.add("roof", verts, faces, smooth=False)
        for d in (0.22, 0.45):  # liggers
            p = a - v * d + n * 0.11
            model.segment("frame", p + u * 0.1, p + axis - u * 0.1, 0.022, 0.022, sides=4, smooth=False)


def roll(model, a, b, r):
    model.segment("roof", a, b, r, r, sides=8)


def gable_roof(model, shell, along_y, pitch, overhang, thick, kind, dress, rng):
    w = shell.width + 2 * shell.jetty * (shell.storeys - 1)
    span = shell.depth if not along_y else w          # across the ridge
    length = w if not along_y else shell.depth       # along the ridge
    eave = shell.plinth + shell.storeys * shell.storey
    rise = span / 2 * math.tan(pitch)
    o = overhang
    eave += SEAT
    edge = eave - o * math.tan(pitch)
    half_s, half_l = span / 2 + o, length / 2 + o
    top = eave + rise + thick * 0.5
    # A shell, not a solid wedge, so the gable wall shows under each verge.
    under = top - thick / math.cos(pitch)
    outline = [(-half_s, edge - thick), (0.0, under), (half_s, edge - thick), (half_s, edge),
               (0.0, top), (-half_s, edge)]
    verts = [Vector((-half_l, y, z)) for y, z in outline] + [Vector((half_l, y, z)) for y, z in outline]
    n = len(outline)
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    model.solid("roof", turned(verts, along_y), faces)

    def T(vec):
        return turned([vec], along_y)[0]

    # The gable ends: wall up into the roof at each end, dressed like the walls. Its top
    # edges run just under the roof's top surface, inside the roof's thickness, so no gap
    # shows between wall and roof.
    base = eave - SEAT - 0.02
    shoulder = eave - 0.03 - base         # height of the wall where it meets the slope
    height = top - 0.06 - base            # at the apex
    gable = [(-span / 2, base), (span / 2, base), (span / 2, base + shoulder), (0.0, base + height),
             (-span / 2, base + shoulder)]
    m = len(gable)
    for x0, x1, sx in ((-length / 2, -length / 2 + 0.28, -1), (length / 2 - 0.28, length / 2, 1)):
        verts = [Vector((x0, y, z)) for y, z in gable] + [Vector((x1, y, z)) for y, z in gable]
        faces = [tuple(reversed(range(m))), tuple(range(m, 2 * m))]
        faces += [(k, (k + 1) % m, m + (k + 1) % m, m + k) for k in range(m)]
        dress.gable(T(Vector((sx * length / 2, 0, base))), T(Vector((sx, 0, 0))), span, shoulder, height,
                    verts=turned(verts, along_y), faces=faces)

    slopes = []
    for side in (-1, 1):
        slopes.append(slope_axes(T(Vector((0, side * half_s, edge))), T(Vector((0, side * half_s, 0))),
                                 top - edge))
    ridge_a, ridge_b = T(Vector((-half_l + 0.15, 0, top))), T(Vector((half_l - 0.15, 0, top)))
    if kind == "thatch":
        for slope in slopes:
            thatch_slope(model, slope, lambda s: half_l - 0.05, rng, ridge_band=0.35)
        thatch_ridge(model, ridge_a, ridge_b, [(sl[3], sl[2]) for sl in slopes], rng)
        roll(model, ridge_a + UP * 0.1, ridge_b + UP * 0.1, thick * 0.4)
        # The verges: a rolled edge down each gable end.
        for x in (-half_l + 0.12, half_l - 0.12):
            for side in (-1, 1):
                roll(model, T(Vector((x, side * (half_s - 0.1), edge + 0.02))),
                     T(Vector((x, 0, top))), 0.11)
    else:
        for slope in slopes:
            tile_slope(model, kind, slope, lambda s: half_l, rng)
        # A ridge board (shingle) or ridge tiles (slate), above the top courses.
        lift = 0.06
        model.segment("frame", ridge_a + UP * lift - T(Vector((0.15, 0, 0))),
                      ridge_b + UP * lift + T(Vector((0.15, 0, 0))), 0.1, 0.1, sides=4, smooth=False)
    return eave + rise


def hip_roof(model, shell, along_y, pitch, overhang, thick, kind, rng):
    w = shell.width + 2 * shell.jetty * (shell.storeys - 1)
    span = shell.depth if not along_y else w
    length = w if not along_y else shell.depth
    eave = shell.plinth + shell.storeys * shell.storey
    rise = span / 2 * math.tan(pitch)
    o = overhang
    eave += SEAT
    edge = eave - o * math.tan(pitch)
    A, B = length / 2 + o, span / 2 + o
    ridge = max(0.0, A - B)
    top = eave + rise + thick * 0.5
    verts = [Vector(v) for v in (
        (-A, -B, edge), (A, -B, edge), (A, B, edge), (-A, B, edge),
        (-ridge, 0, top), (ridge, 0, top),
        (-A, -B, edge - thick), (A, -B, edge - thick), (A, B, edge - thick), (-A, B, edge - thick))]
    faces = [(9, 8, 7, 6), (6, 7, 1, 0), (7, 8, 2, 1), (8, 9, 3, 2), (9, 6, 0, 3),
             (0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)]
    model.solid("roof", turned(verts, along_y), faces)

    def T(vec):
        return turned([vec], along_y)[0]

    h = top - edge
    faces = []
    for side in (-1, 1):   # the long slopes
        slope = slope_axes(T(Vector((0, side * B, edge))), T(Vector((0, side * B, 0))), h)
        faces.append((slope, lambda s, L=slope[4]: max(0.0, A - B * s / L)))
    for side in (-1, 1):   # the hipped ends
        slope = slope_axes(T(Vector((side * A, 0, edge))), T(Vector((side * B, 0, 0))), h)
        faces.append((slope, lambda s, L=slope[4]: max(0.0, B * (1 - s / L))))
    for slope, half_at in faces:
        if kind == "thatch":
            thatch_slope(model, slope, half_at, rng, ridge_band=0.3)
        else:
            tile_slope(model, kind, slope, half_at, rng)
    # Hips and ridge: a roll of straw, or a capping of ridge tiles.
    r = 0.13 if kind == "thatch" else 0.08
    lift = 0.08 if kind == "thatch" else 0.05
    for sx in (-1, 1):
        for sy in (-1, 1):
            a = T(Vector((sx * A, sy * B, edge + lift)))
            b = T(Vector((sx * ridge, 0, top + lift)))
            model.segment("roof", a, b, r, r, sides=6, smooth=kind == "thatch")
    if ridge > 0:
        model.segment("roof", T(Vector((-ridge, 0, top + lift))), T(Vector((ridge, 0, top + lift))), r, r,
                      sides=6, smooth=kind == "thatch")
    return eave + rise


def chimney(model, shell, along_y, end, top, style, rng):
    length = (shell.width + 2 * shell.jetty * (shell.storeys - 1)) if not along_y else shell.depth
    at = turned([Vector((end * (length / 2 - 0.55), 0, 0))], along_y)[0]
    height = top + 0.7
    size = (0.75, 0.9)
    model.box("mortar", at + Vector((0, 0, height / 2)), (size[0], size[1], height))
    # Coursed over the part that shows, from the eaves up.
    start = shell.plinth + shell.storeys * shell.storey
    for n, across in ((Vector((1, 0, 0)), size[1]), (Vector((-1, 0, 0)), size[1]),
                      (Vector((0, 1, 0)), size[0]), (Vector((0, -1, 0)), size[0])):
        half = (size[0] if n.x else size[1]) / 2
        masonry_face(model, "chimney", at + n * half + UP * start, n, across + 0.04, height - start,
                     style, rng)
    # The cap: an oversailing course, and the dark flue.
    model.box("chimney", at + Vector((0, 0, height + 0.07)), (size[0] + 0.16, size[1] + 0.16, 0.14))
    model.box("window", at + Vector((0, 0, height + 0.12)), (size[0] - 0.3, size[1] - 0.35, 0.06))
    flue = at + Vector((0, 0, height + 0.15))
    model.meta.setdefault("chimneys", []).append((flue.x, flue.y, flue.z))


def firewood(model, shell, wall, offset, rng):
    n, t = WALLS[wall]
    base, _ = shell.plane(wall, 0)
    at = base + t * offset + n * 0.3
    at.z = 0
    for row in range(4):
        for i in range(5 - row % 2):
            p = at + t * ((i - 2) * 0.24 + (row % 2) * 0.12) + Vector((0, 0, 0.12 + row * 0.21))
            model.segment("wood", p - n * 0.25, p + n * 0.25, 0.11, 0.11, sides=7)


def barrel(model, at, rng, role="wood", hoop="frame"):
    r = 0.3
    model.segment(role, at, at + Vector((0, 0, 0.42)), r * 0.88, r, sides=12)
    model.segment(role, at + Vector((0, 0, 0.42)), at + Vector((0, 0, 0.84)), r, r * 0.88, sides=12)
    for z in (0.12, 0.72):
        model.segment(hoop, at + Vector((0, 0, z)), at + Vector((0, 0, z + 0.05)), r * 0.95 + 0.015,
                      r * 0.95 + 0.015, sides=12, smooth=False)


# ------------------------------------------------------------------------------ shop fronts
#
# A shop shows its trade from the street: a sign hung from an iron bracket (a painted board
# with the trade's emblem standing proud on both faces), a counter (a wide opening whose lower
# shutter folds down as a shelf for the wares and whose upper one is propped up as a canopy),
# a striped awning, and its yard dressing (crates, sacks, an anvil, a barber's pole).

def flat(model, role, pts, origin, u, v, thick, material=0):
    """A flat shape: pts (a, b) laid out along u and v from origin, thick across u x v."""
    pts = list(pts)
    area = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1]
               for i in range(len(pts)))
    if area < 0:
        pts.reverse()
    n = len(pts)
    w = u.cross(v).normalized()
    verts = [origin + u * a + v * b - w * thick / 2 for a, b in pts]
    verts += [origin + u * a + v * b + w * thick / 2 for a, b in pts]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    model.solid(role, verts, faces, material=material)


def arc(cx, cy, rx, ry, a0, a1, steps):
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / steps)),
             cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / steps))) for i in range(steps + 1)]


def star(r0, r1, points=5, cy=0.0):
    return [((r0 if i % 2 == 0 else r1) * math.cos(math.pi / 2 + i * math.pi / points),
             cy + (r0 if i % 2 == 0 else r1) * math.sin(math.pi / 2 + i * math.pi / points))
            for i in range(points * 2)]


# Each emblem: shapes as (role, outline), in metres on a board about 0.7 x 0.55, centred.
EMBLEMS = {
    "tankard": [  # an inn or alehouse
        ("emblem", [(-0.13, -0.17), (0.07, -0.17), (0.07, 0.12), (-0.13, 0.12)]),
        ("emblem", [(0.07, 0.08), (0.16, 0.08), (0.19, 0.03), (0.19, -0.08), (0.16, -0.13), (0.07, -0.13),
                    (0.07, -0.08), (0.13, -0.08), (0.14, -0.04), (0.14, 0.02), (0.13, 0.04), (0.07, 0.04)]),
        ("emblem_alt", arc(-0.03, 0.12, 0.13, 0.07, 0, 180, 8)),
    ],
    "anvil": [  # a smithy
        ("emblem", [(0.2, 0.12), (-0.12, 0.12), (-0.27, 0.09), (-0.12, 0.03), (-0.04, 0.02), (-0.06, -0.1),
                    (-0.14, -0.17), (0.16, -0.17), (0.08, -0.1), (0.06, 0.02), (0.2, 0.04)]),
    ],
    "sack": [  # a general store
        ("emblem", [(0.0, 0.17), (0.04, 0.13), (0.03, 0.1), (0.12, 0.05), (0.17, -0.04), (0.15, -0.13),
                    (0.06, -0.18), (-0.06, -0.18), (-0.15, -0.13), (-0.17, -0.04), (-0.12, 0.05),
                    (-0.03, 0.1), (-0.04, 0.13)]),
        ("emblem_alt", [(-0.05, 0.09), (0.05, 0.09), (0.05, 0.12), (-0.05, 0.12)]),
    ],
    "shirt": [  # a clothier
        ("emblem", [(-0.06, 0.16), (0.06, 0.16), (0.11, 0.14), (0.24, 0.06), (0.19, -0.03), (0.11, 0.02),
                    (0.11, -0.18), (-0.11, -0.18), (-0.11, 0.02), (-0.19, -0.03), (-0.24, 0.06), (-0.11, 0.14)]),
        ("emblem_alt", [(-0.05, 0.16), (0.05, 0.16), (0.0, 0.09)]),
    ],
    "bottle": [  # potions
        ("emblem", [(0.035, 0.08)] + arc(0.0, -0.06, 0.15, 0.14, 76, -256, 20) + [(-0.035, 0.08)]),
        ("emblem", [(-0.035, 0.07), (0.035, 0.07), (0.035, 0.15), (-0.035, 0.15)]),
        ("emblem_alt", [(-0.045, 0.15), (0.045, 0.15), (0.04, 0.2), (-0.04, 0.2)]),
    ],
    "star": [  # magic
        ("emblem", star(0.2, 0.085, cy=-0.01)),
    ],
    "basin": [  # a barber-surgeon: the brass basin, notched for the neck
        ("emblem", [(-0.24, 0.05), (-0.06, 0.05)] + arc(0.0, 0.05, 0.06, 0.05, 180, 360, 8)[1:-1]
         + [(0.06, 0.05), (0.24, 0.05)] + arc(0.0, 0.05, 0.22, 0.17, 0, -180, 14)[1:-1]),
    ],
    "loaf": [  # a bakery
        ("emblem", arc(0.0, -0.02, 0.24, 0.13, 0, 360, 24)[:-1]),
        ("emblem_alt", [(-0.13, 0.02), (-0.09, 0.1), (-0.07, 0.09), (-0.11, 0.01)]),
        ("emblem_alt", [(-0.02, 0.03), (0.02, 0.11), (0.04, 0.1), (0.0, 0.02)]),
        ("emblem_alt", [(0.09, 0.02), (0.13, 0.09), (0.15, 0.08), (0.11, 0.01)]),
    ],
    "fish": [  # a fishmonger
        ("emblem", arc(-0.03, 0.0, 0.17, 0.09, 0, 360, 20)[:-1]),
        ("emblem", [(0.12, 0.0), (0.25, 0.1), (0.22, 0.0), (0.25, -0.1)]),
        ("emblem_alt", arc(-0.13, 0.02, 0.02, 0.02, 0, 360, 8)[:-1]),
    ],
    "shield": [  # an armourer: a heater shield with a cross
        ("emblem", [(-0.16, 0.17), (0.16, 0.17), (0.16, 0.0)] + arc(0.0, 0.0, 0.16, 0.2, 0, -90, 8)[1:]
         + arc(0.0, 0.0, 0.16, 0.2, -90, -180, 8)[1:] + [(-0.16, 0.0)]),
        ("emblem_alt", [(-0.025, 0.15), (0.025, 0.15), (0.025, -0.17), (-0.025, -0.17)]),
        ("emblem_alt", [(-0.14, 0.06), (0.14, 0.06), (0.14, 0.01), (-0.14, 0.01)]),
    ],
    "swords": [  # a weaponsmith: two swords crossed, points up
        ("emblem", [(-0.2, -0.17), (-0.17, -0.2), (0.17, 0.14), (0.19, 0.2), (0.13, 0.18)]),
        ("emblem", [(0.2, -0.17), (0.17, -0.2), (-0.17, 0.14), (-0.19, 0.2), (-0.13, 0.18)]),
        ("emblem_alt", [(-0.2, -0.08), (-0.08, -0.2), (-0.06, -0.18), (-0.18, -0.06)]),
        ("emblem_alt", [(0.2, -0.08), (0.08, -0.2), (0.06, -0.18), (0.18, -0.06)]),
    ],
    "cleaver": [  # a butcher: a cleaver, blade down
        ("emblem", [(-0.22, 0.1), (0.1, 0.1), (0.1, -0.14), (-0.2, -0.14), (-0.24, -0.08)]),
        ("emblem_alt", [(0.1, 0.06), (0.26, 0.07), (0.26, 0.0), (0.1, 0.0)]),
    ],
    "herb": [  # a herbalist: a sprig of three leaves on a stem
        ("emblem_alt", [(-0.015, -0.2), (0.015, -0.2), (0.015, 0.12), (-0.015, 0.12)]),
        ("emblem", arc(0.0, 0.14, 0.06, 0.07, 0, 360, 12)[:-1]),
        ("emblem", [(p[0] * 0.8 - 0.09, p[1] * 0.6 + 0.0) for p in arc(0.0, 0.0, 0.09, 0.06, 0, 360, 12)[:-1]]),
        ("emblem", [(p[0] * 0.8 + 0.09, p[1] * 0.6 - 0.07) for p in arc(0.0, 0.0, 0.09, 0.06, 0, 360, 12)[:-1]]),
    ],
    "bow": [  # a bowyer: a strung bow with an arrow nocked
        ("emblem", arc(0.06, 0.0, 0.2, 0.22, 90, 270, 14) + arc(0.06, 0.0, 0.16, 0.18, 270, 90, 14)),
        ("emblem_alt", [(0.05, 0.21), (0.07, 0.21), (0.07, -0.21), (0.05, -0.21)]),
        ("emblem_alt", [(-0.22, 0.015), (0.2, 0.015), (0.2, -0.015), (-0.22, -0.015)]),
        ("emblem", [(-0.26, 0.0), (-0.2, 0.05), (-0.2, -0.05)]),
    ],
    "coin": [  # a bank or moneychanger: a gold coin
        ("emblem", arc(0.0, 0.0, 0.2, 0.2, 0, 360, 24)[:-1]),
        ("emblem_alt", star(0.1, 0.04, points=4)),
    ],
    "boat": [  # a boatyard: a hull with a mast
        ("emblem", [(-0.24, 0.0), (0.24, 0.0), (0.16, -0.12), (-0.16, -0.12)]),
        ("emblem_alt", [(-0.012, 0.0), (0.012, 0.0), (0.012, 0.22), (-0.012, 0.22)]),
        ("emblem", [(0.02, 0.2), (0.17, 0.04), (0.02, 0.04)]),
    ],
    "hide": [  # a tanner: a hide stretched out
        ("emblem", [(-0.06, 0.18), (0.06, 0.18), (0.09, 0.12), (0.2, 0.15), (0.16, 0.04), (0.14, -0.08),
                    (0.2, -0.16), (0.08, -0.13), (0.0, -0.2), (-0.08, -0.13), (-0.2, -0.16), (-0.14, -0.08),
                    (-0.16, 0.04), (-0.2, 0.15), (-0.09, 0.12)]),
    ],
}


def sign(model, shell, wall, offset, emblem, rng):
    """A trade sign hung flat in front of the wall from two short iron arms, just under the
    ground floor's eaves, so it reads face-on like the wall itself: a framed board with the
    emblem standing proud of it."""
    n, t = WALLS[wall]
    base, _ = shell.plane(wall, 0)
    z = min(shell.storey - 0.1, 2.6)
    root = base + t * offset + UP * z
    out = 0.32
    for side in (-1, 1):
        arm = root + t * side * 0.42
        model.box("metal", arm + n * (out / 2), (out + 0.04, 0.05, 0.05), ux=n, uy=t)
        model.segment("metal", arm + n * out, arm + n * out - UP * 0.16, 0.012, 0.012, sides=4, smooth=False)
    S = 1.4
    centre = root + n * out - UP * (0.16 + 0.27 * S)
    tilt = rot(t, rng.uniform(4, 8))       # hangs a little out at the foot
    u, v = t, tilt @ UP
    board = [(-0.36 * S, -0.27 * S), (0.36 * S, -0.27 * S), (0.36 * S, 0.27 * S), (-0.36 * S, 0.27 * S)]
    flat(model, "frame", board, centre, u, v, 0.05)
    flat(model, "sign", [(a * 0.9, b * 0.86) for a, b in board], centre + v.cross(u).normalized() * 0.0, u, v, 0.07)
    for role, shape in EMBLEMS[emblem]:
        flat(model, role, [(a * S, b * S) for a, b in shape], centre, u, v, 0.11)


def counter(model, shell, wall, offset, width, wares, rng):
    """A shop window: the lower shutter let down on brackets as a shelf for the wares, the
    upper one propped out above as a canopy. Returns the hole it leaves in the wall."""
    n, t = WALLS[wall]
    base, _ = shell.plane(wall, 0)
    sill, h = 0.85, 1.05
    at = base + t * offset
    model.box("window", at + UP * (sill + h / 2) - n * 0.05, (width, 0.1, h), ux=t, uy=-n)  # the dark inside
    for side in (-1, 1):
        model.box("frame", at + t * side * (width / 2 + 0.06) + UP * (sill + h / 2) + n * 0.04,
                  (0.14, 0.14, h + 0.1), ux=t, uy=-n)
    model.box("frame", at + UP * (sill + h + 0.07) + n * 0.05, (width + 0.36, 0.16, 0.16), ux=t, uy=-n)
    # The counter: the lower shutter laid flat, on two brackets.
    shelf = at + UP * sill + n * 0.3
    model.box("door", shelf, (width, 0.6, 0.06), ux=t, uy=-n)
    for side in (-1, 1):
        a = at + t * side * (width / 2 - 0.12) + UP * (sill - 0.4) + n * 0.03
        b = at + t * side * (width / 2 - 0.12) + UP * (sill - 0.03) + n * 0.5
        axis = b - a
        model.box("frame", (a + b) / 2, (axis.length, 0.06, 0.06), ux=axis.normalized(), uy=t)
    # The upper shutter, propped out at an angle.
    up = (rot(t, -55) @ UP).normalized()
    if up.dot(n) < 0:
        up = (rot(t, 55) @ UP).normalized()
    hinge = at + UP * (sill + h + 0.12) + n * 0.08
    model.box("door", hinge + up * 0.5, (width + 0.1, 1.0, 0.05), ux=t, uy=up)
    # Wares along the shelf.
    count = max(2, int(width / 0.24))
    for i in range(count):
        x = -width / 2 + 0.14 + (width - 0.28) * i / (count - 1)
        p = shelf + t * x + n * rng.uniform(-0.12, 0.12) + UP * 0.03
        role, alt = "goods", 1 if rng.random() < 0.4 else 0
        start = len(model.part(role).material)
        kind = wares if wares != "mixed" else rng.choice(["jar", "bundle", "box"])
        if kind == "bottle":
            model.segment(role, p, p + UP * 0.16, 0.05, 0.05, sides=6, smooth=False)
            model.segment(role, p + UP * 0.16, p + UP * 0.24, 0.02, 0.02, sides=5, smooth=False)
        elif kind == "bolt":  # rolled cloth
            model.segment(role, p + UP * 0.07 - n * 0.2, p + UP * 0.07 + n * 0.2, 0.07, 0.07, sides=8, smooth=False)
        elif kind == "loaf":
            model.blob(role, p + UP * 0.06, 0.09, scale=(1.4, 1.0, 0.65), rough=0.1, subdivisions=2, smooth=False)
        elif kind == "fish":
            model.blob(role, p + UP * 0.04, 0.08, scale=(1.8, 0.7, 0.45), rough=0.05, subdivisions=2, smooth=False)
        elif kind == "meat":  # joints and a hanging ham's worth of cuts
            model.blob(role, p + UP * 0.06, 0.08, scale=(1.4, 1.0, 0.75), rough=0.2, subdivisions=2, smooth=False)
        elif kind == "herbs":  # tied bundles of green
            model.blob(role, p + UP * 0.06, 0.07, scale=(1.6, 0.8, 0.7), rough=0.45, subdivisions=1, smooth=False)
        elif kind == "jar":
            model.segment(role, p, p + UP * 0.18, 0.07, 0.06, sides=8, smooth=False)
        elif kind == "bundle":
            model.blob(role, p + UP * 0.07, 0.09, scale=(1.0, 1.0, 0.8), rough=0.3, subdivisions=1, smooth=False)
        else:  # box
            model.box(role, p + UP * 0.07, (0.18, 0.16, 0.14), ux=rot(UP, rng.uniform(-20, 20)) @ t, uy=-n)
        part = model.parts[role]
        part.material[start:] = [alt] * (len(part.material) - start)
    return (offset - width / 2 - 0.15, offset + width / 2 + 0.15, sill - 0.12, sill + h + 0.2)


def awning(model, shell, wall, offset, width, rng):
    """A striped cloth awning from the wall over the street, on two poles."""
    n, t = WALLS[wall]
    base, _ = shell.plane(wall, 0)
    top = base + t * offset + UP * min(shell.storey - 0.05, 2.5)
    out, drop = 1.25, 0.45
    slope = (n * out - UP * drop)
    run = slope.length
    down = slope.normalized()
    stripes = max(3, round(width / 0.28))
    sw = width / stripes
    for i in range(stripes):
        x = -width / 2 + sw * (i + 0.5)
        model.box("cloth", top + t * x + down * (run / 2), (sw + 0.002, run, 0.03), ux=t, uy=down,
                  material=i % 2)
        model.box("cloth", top + t * x + slope + n * 0.01 - UP * 0.1, (sw + 0.002, 0.03, 0.2), ux=t, uy=-n,
                  material=i % 2)  # the valance
    for side in (-1, 1):
        foot = base + t * (offset + side * (width / 2 - 0.05)) + n * (out - 0.02)
        foot.z = 0
        model.segment("frame", foot, top + t * side * (width / 2 - 0.05) + slope, 0.035, 0.03, sides=6, smooth=False)


def crates(model, at, t, n, rng):
    for i, (dx, dz) in enumerate(((0.0, 0.0), (0.55, 0.0), (0.25, 0.48))):
        p = at + t * (dx - 0.27) + UP * (0.24 + dz)
        r = rot(UP, rng.uniform(-8, 8))
        model.box("wood", p, (0.48, 0.48, 0.46), ux=r @ t, uy=r @ n, material=i % 2)
        model.box("frame", p, (0.5, 0.5, 0.06), ux=r @ t, uy=r @ n)


def sacks(model, at, t, n, rng):
    for i in range(3):
        p = at + t * ((i - 1) * 0.38) + n * rng.uniform(-0.08, 0.08)
        model.blob("sack", p + UP * 0.22, 0.2, scale=(1.0, 0.85, 1.15), rough=0.15, subdivisions=2, smooth=False)
        model.segment("sack", p + UP * 0.42, p + UP * 0.52, 0.05, 0.07, sides=6, smooth=False)


def anvil(model, at, t, n, rng):
    model.segment("wood", at, at + UP * 0.5, 0.26, 0.24, sides=9, smooth=False)  # the stump
    top = at + UP * 0.5
    model.box("metal", top + UP * 0.08, (0.22, 0.3, 0.16), ux=t, uy=n)
    model.box("metal", top + UP * 0.22, (0.62, 0.26, 0.12), ux=t, uy=n)
    model.segment("metal", top + UP * 0.22 + t * 0.3, top + UP * 0.24 + t * 0.5, 0.07, 0.02, sides=6, smooth=False)


def hull(model, at, t, n, rng):
    """A boat on the stocks: a clinker hull of planks, keel up from the ground on trestles, its
    bow toward t. About 4.6 m long."""
    length, beam, depth = 4.6, 1.5, 0.75
    lift = 0.45
    for side in (-1, 1):  # trestles
        for along in (-1.2, 1.2):
            foot = at + t * along
            model.box("wood", foot + UP * (lift / 2), (0.12, beam * 0.9, lift), ux=t, uy=n)
    strakes = 5
    for k in range(strakes):
        f = (k + 0.5) / strakes            # 0 at the keel, 1 at the gunwale
        for side in (-1, 1):
            pts = []
            for i in range(9):
                u = i / 8 * 2 - 1              # -1 stern to 1 bow
                half = beam / 2 * math.sqrt(max(0.0, 1 - abs(u) ** 2.2)) * f ** 0.6
                z = lift + 0.12 + depth * f + 0.18 * abs(u) ** 2
                pts.append(at + t * (u * length / 2) + n * (side * half) + UP * z)
            for a, b in zip(pts, pts[1:]):
                model.segment("wood", a, b, 0.05, 0.05, sides=4, smooth=False)
    keel = [at + t * (u * length / 2) + UP * (lift + 0.06 + 0.2 * abs(u) ** 2) for u in (-1, 0, 1)]
    for a, b in zip(keel, keel[1:]):
        model.segment("frame", a, b, 0.07, 0.07, sides=4, smooth=False)
    model.segment("frame", keel[-1], keel[-1] + UP * 0.9 + t * 0.15, 0.06, 0.05, sides=4, smooth=False)  # stem
    model.segment("frame", keel[0], keel[0] + UP * 0.8 - t * 0.05, 0.06, 0.05, sides=4, smooth=False)    # stern post


def mill_sails(model, at, t, n, length, turn_deg):
    """A windmill's four sails on their shaft: `at` is the wall's face at the hub's height. Each is a stock
    with a lattice on its trailing side and cloth spread over all but its foot. Roles sail (its cloth),
    wood and frame."""
    hub = at + n * 0.75
    model.segment("frame", at - n * 0.3, hub + n * 0.12, 0.17, 0.15, sides=8, smooth=False)
    model.box("frame", hub, (0.42, 0.42, 0.2), ux=t, uy=UP)
    for k in range(4):
        a = math.radians(turn_deg + 90 * k)
        out = t * math.cos(a) + UP * math.sin(a)
        side = n.cross(out).normalized()
        model.box("frame", hub + out * (length / 2), (length, 0.13, 0.1), ux=out, uy=side)
        first, last, wide = 0.75, length - 0.08, 0.95
        middle = hub + out * ((first + last) / 2)
        model.box("wood", middle + side * wide, (last - first, 0.06, 0.06), ux=out, uy=side)
        bars = 8
        for i in range(bars + 1):
            model.box("wood", hub + out * (first + (last - first) * i / bars) + side * (wide / 2), (0.055, wide, 0.055), ux=out, uy=side)
        # The cloth, laced on behind the bars, its foot rolled up.
        foot = first + (last - first) / bars * 1.5
        model.box("sail", hub + out * ((foot + last) / 2) + side * (wide / 2) - n * 0.05, (last - foot - 0.04, wide - 0.08, 0.03), ux=out, uy=side)
        model.segment("sail", hub + out * foot + side * 0.06, hub + out * foot + side * (wide - 0.04), 0.07, 0.07, sides=6)


def mill_wheel(model, at, t, n, radius, rng):
    """A water wheel turning against a wall: two rims, spokes and paddles on a shaft. `at` is its hub, on the
    wall's face. Roles wood and frame."""
    wide, near = 0.62, 0.22
    model.segment("frame", at - n * 0.2, at + n * (near + wide + 0.22), 0.13, 0.12, sides=8, smooth=False)
    spokes, paddles = 8, 16
    def spot(a, r, out):
        return at + n * out + t * (r * math.cos(a)) + UP * (r * math.sin(a))
    for out in (near, near + wide):
        for k in range(paddles):
            a, b = math.tau * k / paddles, math.tau * (k + 1) / paddles
            model.segment("wood", spot(a, radius - 0.12, out), spot(b, radius - 0.12, out), 0.085, 0.085, sides=5, smooth=False)
        for k in range(spokes):
            model.segment("frame", spot(math.tau * (k + 0.5) / spokes, 0.1, out), spot(math.tau * (k + 0.5) / spokes, radius - 0.14, out), 0.055, 0.05, sides=5, smooth=False)
    for k in range(paddles):
        a = math.tau * k / paddles
        out = t * math.cos(a) + UP * math.sin(a)
        model.box("wood", spot(a, radius - 0.12, near + wide / 2), (0.36, wide + 0.08, 0.05), ux=out, uy=n, material=k % 2)


def timber_stack(model, at, t, n, rng):
    """Sawn planks and baulks stacked on bearers, to season."""
    for layer in range(4):
        z = 0.12 + layer * 0.14
        for i in range(4):
            p = at + n * ((i - 1.5) * 0.3) + UP * z
            model.box("wood", p, (2.2 + rng.uniform(-0.2, 0.2), 0.26, 0.1), ux=t, uy=n, material=(layer + i) % 2)
        model.box("frame", at + UP * (z - 0.07), (0.1, 1.3, 0.05), ux=t, uy=n)


def hide_frame(model, at, t, n, rng):
    """A tanner's frame: two posts and rails, with hides laced out to dry."""
    w, h = 1.8, 1.7
    for side in (-1, 1):
        model.segment("frame", at + t * (side * w / 2), at + t * (side * w / 2) + UP * h, 0.05, 0.045, sides=5, smooth=False)
    for z in (0.35, h - 0.1):
        model.segment("frame", at + t * (-w / 2) + UP * z, at + t * (w / 2) + UP * z, 0.035, 0.035, sides=4, smooth=False)
    for i, dx in enumerate((-0.45, 0.45)):
        c = at + t * dx + UP * (0.95 + rng.uniform(-0.05, 0.05))
        model.box("sack", c, (0.75, 0.04, 1.05), ux=rot(n, rng.uniform(-6, 6)) @ t, uy=n, material=i % 2)


def barber_pole(model, at, rng):
    """A barber-surgeon's pole: red and white bands round a staff, a brass ball on top."""
    bands = 10
    for i in range(bands):
        a = at + UP * (0.3 + i * 0.2)
        start = len(model.part("pole").material)
        model.segment("pole", a, a + UP * 0.2, 0.06, 0.06, sides=8, smooth=False)
        model.parts["pole"].material[start:] = [i % 2] * (len(model.parts["pole"].material) - start)
    model.blob("metal", at + UP * (0.3 + bands * 0.2 + 0.07), 0.08, rough=0.0, subdivisions=2)
    model.segment("frame", at, at + UP * 0.3, 0.05, 0.05, sides=6, smooth=False)


def bench(model, at, t, n):
    model.box("wood", at + UP * 0.45, (1.4, 0.32, 0.06), ux=t, uy=n)
    for side in (-1, 1):
        model.box("wood", at + t * side * 0.55 + UP * 0.22, (0.06, 0.28, 0.44), ux=t, uy=n)


class Dressing:
    """How a building's walls are finished: masonry coursed over a mortar core, boards over
    the wall, or plaster between timbers. gable() dresses a gable end the same way."""

    def __init__(self, model, p, rng):
        self.model, self.rng = model, rng
        self.kit = p.get("kit", "timber")
        self.style = p.get("masonry", "rubble")
        self.cladding = p.get("cladding", "daub")

    def gable(self, origin, n, span, shoulder, height, verts, faces):
        """A gable end: origin is the bottom centre of its outer face; it is span wide,
        shoulder high at its sides and height high at the apex."""
        model = self.model
        stone = self.kit == "masonry"
        rest = height - shoulder

        def half_at(z):
            return span / 2 if z <= shoulder else span / 2 * max(0.0, height - z) / rest

        def top_at(x):
            return shoulder + rest * (1 - x / (span / 2))
        if stone:
            model.solid("mortar", verts, faces)
            masonry_face(model, "masonry", origin, n, span, height, self.style, self.rng, half_at=half_at)
        elif self.cladding == "boards":
            model.solid("wall", verts, faces)
            boards_face(model, "wall", origin - n * 0.06, n, span, height, self.rng, top_at=top_at)
        else:
            model.solid("wall", verts, faces)
            # Timbers in the gable: a tie beam at the eaves, a king post and two struts.
            t = UP.cross(n).normalized()

            def beam(a, b, width):
                p = origin + t * a[0] + UP * a[1]
                q = origin + t * b[0] + UP * b[1]
                axis = q - p
                model.box("frame", (p + q) / 2 + n * 0.02, (axis.length + width * 0.6, 0.11, width),
                          ux=axis.normalized(), uy=n)
            beam((-span / 2, 0.08), (span / 2, 0.08), 0.16)
            beam((0, 0.1), (0, height - 0.25), 0.14)
            for side in (-1, 1):
                beam((side * span * 0.36, 0.12), (side * 0.06, shoulder + rest * 0.55), 0.11)


@generator("building")
def building(model, p):
    """A house, hall or barn: plinth, walls (timber framed, boarded, or stone or brick), openings,
    a gable or hip roof of thatch, shingle or slate, an optional chimney, and dressing.

    params: width (along x, the front's depth into the building), depth (along y, the front's
    length), storeys, storey_height, plinth, jetty, roof_pitch_deg, overhang, windows (per wall
    and storey, on walls without a door), door_width.
    options: kit ("timber", "masonry", or "mixed": stone below, timber above), masonry
    ("rubble", "ashlar", "brick": how stone storeys are coursed), cladding ("daub" between
    the timbers, or "boards"), roof ("gable" or "hip"), roof_kind ("thatch", "shingle",
    "slate"), ridge ("x" or "y"; default the longer side), chimney ("left", "right", "none"),
    chimney_style ("rubble", "ashlar", "brick"), plinth_style (as masonry; default ashlar),
    doors (list of {wall, offset}), dressing (list of {type, wall, offset, out}: "firewood",
    "barrel", "crates", "sacks", "anvil", "pole" (a barber's), "bench", "hull" (a boat on the
    stocks: wood and frame roles), "timber" (a stack of planks), "hides" (a tanner's drying
    frame: frame and sack roles), "sails" (a windmill's, their hub `height` up, `length` long, turned
    `turn_deg`: sail, wood and frame roles), "wheel" (a water wheel of `radius`, its hub `height` up)).
    Shop fronts: signs (list of {wall, offset, emblem}: an emblem of EMBLEMS on a board hung
    from a bracket), counters (list of {wall, offset, width, wares}: "bottle", "bolt", "loaf",
    "fish", "meat", "herbs", "jar", "bundle", "box" or "mixed"), awnings (list of {wall,
    offset, width}).

    Roles: wall, frame, stone, roof, door, window, wood, and for shops sign, emblem,
    emblem_alt, metal, cloth (+ cloth_alt stripes), goods (+ goods_alt), sack, pole (+ pole_alt).
    For the finish: mortar (joints
    and cores behind masonry), masonry (wall stones or bricks), chimney (its stones or
    bricks). Each of masonry, chimney, stone, roof, wall and door has an optional "_alt"
    role for a quarter or so of its pieces, and roof_line colours the shadow line under each
    course of shingles or slates. Chimney tops go to model.meta["chimneys"] as
    (x, y, z), where the game starts its smoke.
    """
    rng = model.rng
    for role in ("masonry", "chimney", "stone", "wall", "door", "cloth", "goods", "pole", "wood"):
        model.part(role, [role, f"{role}_alt"])
    model.part("roof", ["roof", "roof_alt", "roof_line"])
    dress = Dressing(model, p, rng)
    kit = dress.kit
    storeys = int(p["storeys"])
    shell = Shell(p["width"], p["depth"], p["plinth"], p["storey_height"], storeys,
                  p.get("jetty", 0.0) if kit != "masonry" else 0.0)
    roof_kind = p.get("roof_kind", "thatch")
    # Plinth: a mortar core the footprint's size, faced with one course of stones.
    pw, pd = shell.width + 0.16, shell.depth + 0.16
    model.box("mortar", (0, 0, shell.plinth / 2 - 0.1), (pw - 0.04, pd - 0.04, shell.plinth + 0.2))
    plinth_style = p.get("plinth_style", "ashlar")
    for wall in WALLS:
        n, _ = WALLS[wall]
        half, length = (pw / 2, pd) if wall in ("front", "back") else (pd / 2, pw)
        masonry_face(model, "stone", n * (half - 0.02) + UP * -0.02, n, length + 0.04, shell.plinth + 0.02,
                     plinth_style, rng)

    doors = [(d["wall"], d.get("offset", 0.0)) for d in p.get("doors", [{"wall": "front"}])]
    door_w = p.get("door_width", 1.0)
    counters = p.get("counters", [])
    for k in range(storeys):
        stone = kit == "masonry" or (kit == "mixed" and k == 0)
        for wall in WALLS:
            n, t = WALLS[wall]
            base, length = shell.plane(wall, k)
            openings = [(off, door_w + 0.4) for w, off in doors if w == wall and k == 0]
            shops = [(c.get("offset", 0.0), c.get("width", 1.6)) for c in counters
                     if c.get("wall", "front") == wall and k == 0]
            count = int(p.get("windows", 1)) if not (openings or shops) or length > 5 else 0
            spots = []
            for i in range(count):
                x = -length / 2 + length * (i + 1) / (count + 1)
                if (all(abs(x - o[0]) > 1.3 for o in openings) and all(abs(x - o[0]) > o[1] / 2 + 0.75 for o in shops)
                        and abs(x) < length / 2 - 0.8):
                    spots.append(x)
            holes = []
            for x in spots:
                holes.append(window(model, shell, wall, k, x, not stone or rng.random() < 0.5, rng))
            holes += [(o - w / 2, o + w / 2, -0.1, 2.25) for o, w in openings]
            for c in counters:
                if c.get("wall", "front") == wall and k == 0:
                    holes.append(counter(model, shell, wall, c.get("offset", 0.0), c.get("width", 1.6),
                                         c.get("wares", "mixed"), rng))
            openings = openings + [(o, w + 0.3) for o, w in shops]
            if stone:
                wall_box(model, "mortar", shell, wall, k, inset=0.0)
                masonry_face(model, "masonry", base, n, length, shell.storey, dress.style, rng, holes=holes)
            elif dress.cladding == "boards":
                wall_box(model, "wall", shell, wall, k, inset=0.06)
                boards_face(model, "wall", base - n * 0.06, n, length, shell.storey, rng, holes=holes)
                for side in (-1, 1):  # corner posts and a sill beam
                    frame_member(model, shell, wall, k, (side * (length / 2 - 0.08), 0.05),
                                 (side * (length / 2 - 0.08), shell.storey - 0.05), width=0.2)
                frame_member(model, shell, wall, k, (-length / 2, 0.08), (length / 2, 0.08), width=0.16)
            else:
                wall_box(model, "wall", shell, wall, k, inset=0.03)
                timber_frame(model, shell, wall, k, openings + [(x, 1.0) for x in spots], rng)
        if stone and dress.style != "brick":
            quoins(model, shell, k)
        if k > 0 and shell.jetty > 0:  # the floor beams carrying the jetty
            for wall in ("front", "back"):
                n, t = WALLS[wall]
                base, length = shell.plane(wall, k)
                model.box("frame", base - n * 0.1 + Vector((0, 0, -0.08)), (length + 0.3, 0.32, 0.18), ux=t, uy=-n)
    for wall, offset in doors:
        door(model, shell, wall, offset, rng, door_w)

    along_y = p.get("ridge", "y" if shell.depth >= shell.width else "x") == "y"
    pitch = math.radians(p["roof_pitch_deg"])
    thick = {"thatch": 0.38, "shingle": 0.12, "slate": 0.1}.get(roof_kind, 0.2)
    if p.get("roof", "gable") == "hip":
        top = hip_roof(model, shell, along_y, pitch, p["overhang"], thick, roof_kind, rng)
    else:
        top = gable_roof(model, shell, along_y, pitch, p["overhang"], thick, roof_kind, dress, rng)
    side = p.get("chimney", "none")
    if side != "none":
        chimney(model, shell, along_y, -1 if side == "left" else 1, top, p.get("chimney_style", "rubble"), rng)
    for item in p.get("signs", []):
        sign(model, shell, item.get("wall", "front"), item.get("offset", 0.0), item["emblem"], rng)
    for item in p.get("awnings", []):
        awning(model, shell, item.get("wall", "front"), item.get("offset", 0.0), item.get("width", 2.0), rng)
    # The solid parts, for a design that blocks with them (collide = "parts").
    boxes = model.meta.setdefault("boxes", [])
    boxes.append((-pw / 2, -pd / 2, pw / 2, pd / 2))
    def part(at, t, n, along, across):
        a = t * along + n * across
        b = t * along - n * across
        hx, hy = max(abs(a.x), abs(b.x)), max(abs(a.y), abs(b.y))
        boxes.append((at.x - hx, at.y - hy, at.x + hx, at.y + hy))
    for item in p.get("dressing", []):
        n, t = WALLS[item["wall"]]
        base, _ = shell.plane(item["wall"], 0)
        spot = base + t * item.get("offset", 0.0) + n * item.get("out", 0.55)
        spot.z = 0
        if item["type"] == "hull":
            part(spot, t, n, 2.45, 0.8)     # 4.6 m long and its stem, 1.5 m in the beam
        if item["type"] == "crates":
            crates(model, spot, t, n, rng)
        elif item["type"] == "sacks":
            sacks(model, spot, t, n, rng)
        elif item["type"] == "anvil":
            anvil(model, spot, t, n, rng)
        elif item["type"] == "pole":
            barber_pole(model, spot, rng)
        elif item["type"] == "bench":
            bench(model, spot, t, n)
        elif item["type"] == "hull":
            hull(model, spot, t, n, rng)
        elif item["type"] == "timber":
            timber_stack(model, spot, t, n, rng)
        elif item["type"] == "hides":
            hide_frame(model, spot, t, n, rng)
        elif item["type"] == "sails":
            mill_sails(model, base + t * item.get("offset", 0.0) + UP * (item["height"] - base.z), t, n, item["length"], item.get("turn_deg", 0.0))
        elif item["type"] == "wheel":
            mill_wheel(model, base + t * item.get("offset", 0.0) + UP * (item["height"] - base.z), t, n, item["radius"], rng)
        if item["type"] == "firewood":
            firewood(model, shell, item["wall"], item.get("offset", 0.0), rng)
        elif item["type"] == "barrel":
            n, t = WALLS[item["wall"]]
            base, _ = shell.plane(item["wall"], 0)
            at = base + t * item.get("offset", 0.0) + n * 0.45
            at.z = 0
            barrel(model, at, rng)


# ---------------------------------------------------------------------------------- rock kit

def peak(model, centre, radius, height, p):
    """One craggy peak: an icosphere remapped to a rough cone (the sphere's height becomes the
    peak's height and its slopes narrow toward the top), pushed about by ridged noise.
    Returns its vertices and faces; mountain() adds them."""
    verts, faces = model.icosphere(3, Matrix.Identity(4))
    rough = p["roughness"]
    out = []
    for v in verts:
        t = (v.z + 1) / 2                     # 0 at the bottom pole, 1 at the top
        flat = Vector((v.x, v.y, 0))
        way = flat.normalized() if flat.length > 1e-6 else Vector((1, 0, 0))
        reach = radius * (1 - t) ** 0.85 * (1 if t > 0.08 else t / 0.08 * 0.15 + 0.85)
        q = centre + way * reach + Vector((0, 0, t * height))
        # Ridged noise: sharp creases rather than soft lumps, stronger toward the base.
        n = 1 - 2 * abs(model.noise(q, 1.3 / radius))
        q += way * radius * rough * n * (0.6 + 0.6 * (1 - t))
        q.z += height * 0.06 * model.noise(q, 0.9 / radius) * t
        q.z = max(q.z, -0.3)
        out.append(q)
    return out, faces


def add_peak(model, verts, faces, p):
    """Adds a peak; faces on gentle upper slopes take snow."""
    snow_from = p["snow_line"] * p["height"]
    slots = []
    for face in faces:
        a, b, c = (verts[i] for i in face[:3])
        normal = (b - a).cross(c - a).normalized()
        mid = (a + b + c) / 3
        wobble = model.noise(mid, 0.9) * 0.08 * p["height"]
        slots.append(1 if mid.z + wobble > snow_from and normal.z > 0.42 else 0)
    model.add("rock", verts, faces, smooth=False, material=slots, slots=["rock", "snow"])


@generator("mountain")
def mountain(model, p):
    """A mountain or rock outcrop set piece: a ridge of craggy peaks inside the footprint, a
    scree apron, snow above the snow line, and optionally a cave mouth on the front (+x)
    with a door point.

    params: width, depth (metres, inside the footprint), height, peaks, roughness, snow_line
    (share of the height; above 1 for none), scree (stones around the foot).
    options: cave (true for a cave mouth).
    """
    rng = model.rng
    w, d, h = p["width"], p["depth"], p["height"]
    long_x = w >= d
    length, span = (w, d) if long_x else (d, w)
    count = max(1, int(p["peaks"]))
    peaks = []
    for i in range(count):
        t = (i + 0.5) / count - 0.5 if count > 1 else 0.0
        along = t * length * 0.55 + rng.uniform(-0.04, 0.04) * length
        across = rng.uniform(-0.1, 0.1) * span
        tall = h if i == count // 2 else h * rng.uniform(0.5, 0.8)
        radius = min(span / 2 * rng.uniform(0.85, 0.98), length / count * 0.8 + span * 0.2)
        centre = Vector((along, across, 0)) if long_x else Vector((across, along, 0))
        peaks.append(peak(model, centre, radius, tall, p))
    # Squeeze the whole ridge to fit its footprint, so the game's collision box matches.
    reach_x = max(abs(v.x) for verts, _ in peaks for v in verts)
    reach_y = max(abs(v.y) for verts, _ in peaks for v in verts)
    sx, sy = min(1.0, w / 2 / reach_x), min(1.0, d / 2 / reach_y)
    for verts, _ in peaks:
        for v in verts:
            v.x *= sx
            v.y *= sy
    cut = None
    if p.get("cave"):
        # The cave's face: where the foot of the mountain reaches furthest forward (+x) near
        # y = 0, cut back a little into a wide, flat face for the mouth to sit in.
        def reach_of(verts):
            return max((v.x for v in verts if abs(v.y) < 2.5 and v.z < 1.5), default=-1e9)
        lead = max(range(len(peaks)), key=lambda i: reach_of(peaks[i][0]))
        front = reach_of(peaks[lead][0]) - 0.5
        cut = (front, 3.4, 3.2)
        for i, (verts, _) in enumerate(peaks):
            # Only the front-most peak forms the face; the others stay a little behind it,
            # or their flattened faces would lie on the same plane and flicker.
            plane = front if i == lead else front - 0.5
            for v in verts:
                if v.x > plane and abs(v.y) < cut[1] and v.z < cut[2]:
                    # Flatten, easing back toward the sides and top so the face blends in.
                    # A smooth ease (no step where it starts), or the sides of the face
                    # crease into hard vertical lines.
                    e = min(1.0, max(abs(v.y) / cut[1], v.z / cut[2]))
                    ease = e * e * (3 - 2 * e)
                    v.x = plane + (v.x - plane) * ease
    for verts, faces in peaks:
        add_peak(model, verts, faces, p)
    # Each peak's foot as a circle, for the game: it blocks with them and sorts the mountain
    # by their front edges, so its collision and drawing follow the rock, not the footprint's
    # corners. A little inside the rock, so a body stands against the slope; clear of a door.
    # The foot of each peak is irregular, so one circle cannot follow it: a core circle,
    # plus a small circle in each 30-degree sector set just inside the furthest point of the
    # rock there, so bodies stop at the rock you see, not short of it or inside it.
    circles = []
    sectors = 12
    ring = 1.0
    for verts, _ in peaks:
        foot = [v for v in verts if v.z < 0.6]
        if not foot:
            continue
        cx = sum(v.x for v in foot) / len(foot)
        cy = sum(v.y for v in foot) / len(foot)
        furthest = [0.0] * sectors
        for v in foot:
            a = math.atan2(v.y - cy, v.x - cx) % math.tau
            j = min(sectors - 1, int(a / math.tau * sectors))
            furthest[j] = max(furthest[j], math.hypot(v.x - cx, v.y - cy))
        reached = [d for d in furthest if d > 0]
        if not reached:
            continue
        circles.append([cx, cy, min(reached) * 0.8])
        for j, d in enumerate(furthest):
            if d <= ring * 1.5:
                continue
            a = (j + 0.5) / sectors * math.tau
            at = d - ring - 0.1
            circles.append([cx + math.cos(a) * at, cy + math.sin(a) * at, ring])
    model.meta["circles"] = circles
    for _ in range(int(p["scree"])):
        angle = rng.uniform(0, math.tau)
        rx, ry = w / 2 * rng.uniform(0.82, 0.98), d / 2 * rng.uniform(0.82, 0.98)
        at = Vector((math.cos(angle) * rx, math.sin(angle) * ry, 0))
        if cut and at.x > 0 and abs(at.y) < 2.6:
            continue  # keep the way into the cave clear
        r = rng.uniform(0.18, 0.45)
        model.blob("scree", at + Vector((0, 0, r * 0.2)), r, scale=(1, rng.uniform(0.7, 1), 0.6),
                   rough=0.3, subdivisions=1, smooth=False)
    if cut:
        front = cut[0]
        mouth = []
        arch = 14
        for k in range(arch + 1):
            a = math.pi * k / arch
            mouth.append(Vector((front + 0.04, math.cos(a) * 1.15, max(0.0, math.sin(a) * 1.8))))
        verts = [Vector((front + 0.04, 0, 0))] + mouth
        faces = [(0, k + 1, k + 2) for k in range(arch)]
        model.add("cave", verts, faces, smooth=False)
        for k in range(0, arch + 1):  # rock framing the arch and its sides
            a = math.pi * k / arch
            at = Vector((front + 0.12, math.cos(a) * 1.45, math.sin(a) * 2.05))
            model.blob("rock", at, rng.uniform(0.35, 0.55), rough=0.3, subdivisions=1, smooth=False,
                       scale=(0.8, 1, 1))
        model.meta["doors"] = [(front + 0.8, 0.0, -1.0, 0.0)]
        for c in model.meta["circles"]:  # the way in stays open
            c[2] = min(c[2], math.hypot(front + 0.8 - c[0], c[1]) - 0.6)


# ------------------------------------------------------------------------------ interior kit

@generator("wall_section")
def wall_section(model, p):
    """One metre of interior wall along x, for the far (north-west and north-east) sides of
    an interior. options: kind "plaster" (whitewash between timber posts), "stone", "rock"."""
    rng = model.rng
    h, t = p["height"], p["thickness"]
    kind = p.get("kind", "plaster")
    if kind == "rock":
        for i in range(3):
            at = Vector((-0.4 + i * 0.4 + rng.uniform(-0.08, 0.08), 0, rng.uniform(0.6, 1.2) * h * 0.45))
            model.blob("wall", at, rng.uniform(0.55, 0.8), scale=(0.8, 0.6, rng.uniform(1.3, 1.9)),
                       rough=0.3, subdivisions=2, smooth=False)
        return
    model.box("wall", (0, 0, h / 2), (1.02, t, h))
    if kind == "plaster":
        model.box("frame", (-0.45, -t / 2 - 0.02, h / 2), (0.14, 0.08, h))
        model.box("frame", (0, -t / 2 - 0.02, h - 0.1), (1.02, 0.1, 0.18))
        model.box("frame", (0, -t / 2 - 0.02, 0.08), (1.02, 0.06, 0.16))
    else:
        for row in range(int(h / 0.32)):
            z = 0.16 + row * 0.32
            shift = 0.25 if row % 2 else 0.0
            for x in (-0.5 + shift, shift):
                model.box("frame", (x + 0.25, -t / 2 - 0.01, z), (0.46, 0.04, 0.27))


@generator("furniture")
def furniture(model, p):
    """Furniture for interiors (and a few things for outdoors). options: kind = table, bench,
    bed, chest, hearth, shelf, barrel, crate, stool, counter (a shop counter, its customer
    side at -x), rack (blades and spears in a frame), stair (a flight up to the floor above),
    stairhead (the top of a flight coming up through the floor, railed round)."""
    rng = model.rng
    kind = p.get("kind", "table")
    if kind == "table":
        model.box("wood", (0, 0, 0.74), (1.6, 0.85, 0.07))
        for sx in (-0.7, 0.7):
            for sy in (-0.33, 0.33):
                model.box("wood", (sx, sy, 0.36), (0.08, 0.08, 0.72))
        model.segment("metal", (0.2, 0.1, 0.78), (0.2, 0.1, 0.9), 0.06, 0.05, sides=8)
    elif kind == "bench":
        model.box("wood", (0, 0, 0.44), (1.5, 0.32, 0.06))
        for sx in (-0.6, 0.6):
            model.box("wood", (sx, 0, 0.21), (0.06, 0.28, 0.42))
    elif kind == "stool":
        model.segment("wood", (0, 0, 0.42), (0, 0, 0.47), 0.2, 0.2, sides=10)
        for a in range(3):
            ang = a * math.tau / 3
            model.segment("wood", (math.cos(ang) * 0.13, math.sin(ang) * 0.13, 0), (0, 0, 0.43), 0.025, 0.025, sides=5)
    elif kind == "bed":
        model.box("wood", (0, 0, 0.22), (2.0, 1.0, 0.24))
        model.box("cloth", (0.1, 0, 0.42), (1.8, 0.94, 0.16))
        model.box("cloth", (-0.78, 0, 0.53), (0.36, 0.7, 0.12))
        model.box("wood", (-1.0, 0, 0.45), (0.08, 1.0, 0.9))
    elif kind == "chest":
        chest(model, p.get("lid_deg", 0))
    elif kind == "hearth":
        model.box("stone", (0, 0, 0.3), (1.5, 0.9, 0.6))
        model.box("stone", (-0.25, 0, 1.4), (0.9, 1.3, 1.6))
        model.box("cave", (0.26, 0, 0.75), (0.08, 0.8, 0.55))
        for i in range(3):
            model.segment("wood", (0.15, -0.25 + i * 0.25, 0.62), (0.35, -0.2 + i * 0.2, 0.66), 0.05, 0.05, sides=6)
        model.blob("fire", (0.3, 0, 0.76), 0.18, scale=(0.8, 1.2, 1.3), rough=0.4, subdivisions=1, smooth=False)
    elif kind == "shelf":
        for z in (0.0, 0.55, 1.1, 1.65):
            model.box("wood", (0, 0, z + 0.03), (0.4, 1.4, 0.05))
        for y in (-0.68, 0.68):
            model.box("wood", (0, y, 0.85), (0.4, 0.05, 1.7))
        for z in (0.06, 0.61, 1.16):
            for i in range(rng.randint(2, 4)):
                y = rng.uniform(-0.5, 0.5)
                model.segment("metal", (0, y, z), (0, y, z + rng.uniform(0.15, 0.3)), 0.08, 0.06, sides=7)
    elif kind == "stair":
        stair(model, p)
    elif kind == "stairhead":
        stairhead(model, p)
    elif kind == "barrel":
        barrel(model, Vector((0, 0, 0)), rng, role="wood", hoop="metal")
    elif kind == "counter":
        # A shop counter: boarded front (toward -x, where the customers stand), a top, and
        # wares on it: jars, a bolt or two, and a pair of scales.
        model.box("wood", (0, 0, 0.92), (0.7, 2.2, 0.07))
        model.box("wood", (-0.3, 0, 0.45), (0.06, 2.2, 0.9))
        for y in (-1.05, 1.05):
            model.box("wood", (0.0, y, 0.45), (0.6, 0.06, 0.9))
        for i in range(rng.randint(3, 5)):
            y = rng.uniform(-0.9, 0.5)
            model.segment("metal", (0.05, y, 0.95), (0.05, y, 0.95 + rng.uniform(0.12, 0.22)), 0.07, 0.06, sides=7)
        model.segment("metal", (0.1, 0.8, 0.95), (0.1, 0.8, 1.3), 0.02, 0.02, sides=5)       # scales: the post
        model.segment("metal", (0.1, 0.55, 1.28), (0.1, 1.05, 1.28), 0.012, 0.012, sides=4)  # the beam
        for y in (0.58, 1.02):
            model.segment("metal", (0.1, y, 1.1), (0.1, y, 1.13), 0.07, 0.07, sides=8)       # the pans
    elif kind == "rack":
        # A weapon rack against a wall: a frame, and blades and spears standing in it.
        for y in (-0.8, 0.8):
            model.box("wood", (0, y, 0.75), (0.08, 0.08, 1.5))
        for z in (0.25, 1.2):
            model.box("wood", (0, 0, z), (0.1, 1.68, 0.06))
        for i in range(5):
            y = -0.6 + i * 0.3 + rng.uniform(-0.04, 0.04)
            if i % 2:  # a spear: a shaft, and a broad leaf head at the top
                model.segment("wood", (0.05, y, 0.05), (0.02, y, 1.75), 0.022, 0.022, sides=5)
                model.box("metal", (0.02, y, 1.85), (0.03, 0.09, 0.24))
            else:      # a sword, point down: a broad blade, a guard, a grip and a pommel
                model.box("metal", (0.04, y, 0.55), (0.03, 0.07, 0.95))
                model.box("wood", (0.04, y, 1.06), (0.06, 0.24, 0.05))
                model.segment("wood", (0.04, y, 1.08), (0.04, y, 1.26), 0.02, 0.02, sides=5)
                model.segment("metal", (0.04, y, 1.26), (0.04, y, 1.31), 0.035, 0.035, sides=6)
    elif kind == "crate":
        s = rng.uniform(0.6, 0.75)
        model.box("wood", (0, 0, s / 2), (s, s, s))
        for z in (0.06, s - 0.06):
            model.box("metal", (0, 0, z), (s + 0.03, s + 0.03, 0.05))
        if rng.random() < 0.5:
            t = s * 0.7
            model.box("wood", (0.05, 0.04, s + t / 2), (t, t, t), ux=(0.94, 0.34, 0), uy=(-0.34, 0.94, 0))


def stair(model, p):
    """A closed wooden flight against a wall: it rises along +x from its foot (at -x) to a
    landing at the top, the wall side at +y, a handrail on newel posts along the open side
    (-y), and boards closing the space under it. params: run, width, height, steps."""
    model.meta["doors"] = [(-p.get("run", 3.4) / 2 - 0.45, 0.0, 1.0, 0.0)]
    run, width, height = p.get("run", 3.4), p.get("width", 1.0), p.get("height", 2.6)
    steps = int(p.get("steps", 12))
    landing = 0.8
    flight = run - landing
    tread, rise = flight / steps, height / steps
    x0 = -run / 2
    for i in range(steps):
        x = x0 + (i + 0.5) * tread
        z = (i + 1) * rise
        model.box("wood", (x + 0.02, 0, z - 0.025), (tread + 0.05, width, 0.05))      # the tread, nosed
        model.box("cloth", (x - tread / 2 + 0.01, 0, z - rise / 2), (0.03, width - 0.06, rise - 0.05))  # riser
    model.box("wood", (run / 2 - landing / 2, 0, height - 0.025), (landing, width, 0.05))  # landing
    # The stringers along both sides, and the boarded side under the flight.
    slope = Vector((flight, 0, height)).normalized()
    for y in (-width / 2 + 0.03, width / 2 - 0.03):
        model.box("wood", (x0 + flight / 2, y, height / 2 - 0.12), (Vector((flight, 0, height)).length, 0.06, 0.22),
                  ux=slope, uy=(0, 1, 0))
    n = 8
    for k in range(n):  # upright boards under the open side, cut to the stringer's line
        x = x0 + (k + 0.5) * flight / n
        h = (k + 0.5) * height / n
        model.box("stone", (x, -width / 2 + 0.03, h / 2), (flight / n - 0.02, 0.04, h))
    model.box("stone", (run / 2 - landing / 2, -width / 2 + 0.03, height / 2), (landing, 0.04, height))
    # Newel posts and the handrail on the open side, round the landing too.
    rail = 0.9
    foot = Vector((x0 + 0.05, -width / 2 + 0.03, 0))
    top = Vector((x0 + flight, -width / 2 + 0.03, height))
    end = Vector((run / 2 - 0.04, -width / 2 + 0.03, height))
    model.box("wood", foot + Vector((0, 0, (rail + 0.2) / 2)), (0.1, 0.1, rail + 0.2))
    model.box("wood", top + Vector((0, 0, rail / 2)), (0.09, 0.09, rail + 0.1))
    model.box("wood", end + Vector((0, 0, rail / 2)), (0.09, 0.09, rail + 0.1))
    a = foot + Vector((0, 0, rail + 0.15))
    b = top + Vector((0, 0, rail))
    model.segment("wood", a, b, 0.035, 0.035, sides=6)
    model.segment("wood", b, end + Vector((0, 0, rail)), 0.035, 0.035, sides=6)
    for k in range(1, 6):  # balusters
        t = k / 6
        q = foot.lerp(top, t)
        model.segment("wood", q, q + Vector((0, 0, rail * 0.95 + 0.15 * (1 - t))), 0.018, 0.018, sides=4)


def stairhead(model, p):
    """The head of a flight coming up through the floor: a dark well along x, open at -x
    (where the flight comes up), the top two treads showing, and a rail round its other three
    sides. params: run, width."""
    run, width = p.get("run", 2.4), p.get("width", 1.0)
    model.meta["doors"] = [(-run / 2 + 0.35, 0.0, 1.0, 0.0)]
    model.box("cave", (0, 0, 0.005), (run, width, 0.01))
    for i in range(2):  # the top treads, at the open end, before the flight drops into the dark
        model.box("wood", (-run / 2 + 0.16 + i * 0.3, 0, 0.012), (0.24, width - 0.1, 0.01))
    rail = 0.9
    corners = [(-run / 2 + 0.05, -width / 2 - 0.05), (run / 2 + 0.05, -width / 2 - 0.05),
               (run / 2 + 0.05, width / 2 + 0.05), (-run / 2 + 0.05, width / 2 + 0.05)]
    for x, y in corners:
        model.box("wood", (x, y, (rail + 0.1) / 2), (0.1, 0.1, rail + 0.1))
    for (ax, ay), (bx, by) in zip(corners, corners[1:]):
        model.segment("wood", (ax, ay, rail), (bx, by, rail), 0.035, 0.035, sides=6)
        model.segment("wood", (ax, ay, rail * 0.45), (bx, by, rail * 0.45), 0.025, 0.025, sides=6)


def chest(model, lid_deg):
    """An iron-bound chest, the lock at the front (+x) and the lid hinged along the back.
    lid_deg (a state parameter) swings the lid up and back: 0 is shut; open, it shows the
    dark inside with a bundle of cloth and a glint of iron."""
    length, width, body, lid = 0.9, 0.55, 0.42, 0.14
    wall = 0.05
    if lid_deg <= 0:
        model.box("wood", (0, 0, body / 2), (length, width, body))
    else:
        for y in (-1, 1):  # the sides, ends, and a floor: a box open at the top
            model.box("wood", (0, y * (width - wall) / 2, body / 2), (length, wall, body))
        for x in (-1, 1):
            model.box("wood", (x * (length - wall) / 2, 0, body / 2), (wall, width - 2 * wall, body))
        model.box("cave", (0, 0, body - 0.1), (length - 2 * wall, width - 2 * wall, 0.02))
        model.blob("cloth", (-0.12, 0.04, body - 0.06), 0.13, scale=(1.3, 1.0, 0.55), rough=0.25,
                   subdivisions=1, smooth=False)
        model.segment("metal", (0.1, -0.1, body - 0.07), (0.26, -0.05, body - 0.02), 0.04, 0.035, sides=6)
    for x in (-0.3, 0.3):  # iron bands round the body
        model.box("metal", (x, 0, body / 2), (0.05, width + 0.02, body + 0.01))
    # The lid, turned about the back edge's hinge.
    a = math.radians(lid_deg)
    ux = Vector((math.cos(a), 0, math.sin(a)))
    uz = Vector((-math.sin(a), 0, math.cos(a)))
    hinge = Vector((-length / 2, 0, body))
    model.box("wood", hinge + ux * (length / 2) + uz * (lid / 2), (length, width, lid), ux=ux, uy=(0, 1, 0))
    for x in (0.2, 0.8):  # its bands, matching the body's when shut
        model.box("metal", hinge + ux * (length * x) + uz * (lid / 2), (0.05, width + 0.02, lid + 0.02),
                  ux=ux, uy=(0, 1, 0))
    model.box("metal", hinge + ux * (length + 0.01) + uz * (lid * 0.2), (0.04, 0.14, 0.14),
              ux=ux, uy=(0, 1, 0))  # the hasp, on the lid's front edge


# ------------------------------------------------------------------------- village pieces

def post(model, x, y, height, r=0.07):
    model.box("timber", (x, y, height / 2 - 0.05), (r * 2, r * 2, height + 0.1))
    model.box("timber", (x, y, height + 0.02), (r * 2.3, r * 2.3, 0.06))


@generator("fence")
def fence(model, p):
    """Two metres of post-and-rail fence along x, posts at both ends."""
    rng = model.rng
    length, height = p["length"], p["height"]
    for x in (-length / 2, length / 2):
        post(model, x, 0, height + rng.uniform(-0.05, 0.05))
    for z in (height * 0.45, height * 0.85):
        model.box("timber", (0, 0, z + rng.uniform(-0.04, 0.02)), (length + 0.1, 0.06, 0.09),
                  ux=(1, 0, rng.uniform(-0.02, 0.02)))


@generator("gate")
def gate(model, p):
    """A field gate along x between two posts; open_deg swings the leaf about the left post
    (a state parameter: shut at 0, open near 90)."""
    width, height = p["width"], p["height"]
    hinge = Vector((-width / 2, 0, 0))
    post(model, -width / 2 - 0.08, 0, height + 0.25, 0.09)
    post(model, width / 2 + 0.08, 0, height + 0.25, 0.09)
    turn = Matrix.Rotation(math.radians(p["open_deg"]), 3, "Z")
    leaf = width - 0.1

    def bar(a, b, size=0.07):
        a = hinge + turn @ Vector(a)
        b = hinge + turn @ Vector(b)
        axis = b - a
        side = turn @ Vector((0, 1, 0))
        model.box("timber", (a + b) / 2, (axis.length + size * 0.5, size, size),
                  ux=axis.normalized(), uy=side)

    for z in (0.25, 0.55, 0.85, height):
        bar((0.05, 0, z), (leaf, 0, z))
    bar((0.05, 0, 0.2), (0.05, 0, height + 0.05), 0.09)
    bar((leaf, 0, 0.2), (leaf, 0, height + 0.05), 0.09)
    bar((0.1, 0, 0.25), (leaf - 0.05, 0, height - 0.02), 0.07)


@generator("well")
def well(model, p):
    """A village well: a round stone wall, two posts, a winch beam and a little gable roof."""
    r = p["radius"]
    for i in range(16):
        a = i * math.tau / 16
        at = Vector((math.cos(a) * r, math.sin(a) * r, 0.42))
        model.box("stone", at, (0.36, 0.5, 0.84), ux=(-math.sin(a), math.cos(a), 0),
                  uy=(-math.cos(a), -math.sin(a), 0))
    model.segment("metal", (0, 0, -0.2), (0, 0, 0.3), r * 0.75, r * 0.75, sides=14)
    for y in (-r - 0.05, r + 0.05):
        post(model, 0, y, 2.0, 0.08)
    model.segment("timber", (0, -r - 0.1, 1.55), (0, r + 0.1, 1.55), 0.07, 0.07, sides=8)
    model.segment("metal", (0, 0, 1.5), (0, 0, 1.0), 0.015, 0.015, sides=4)
    model.segment("timber", (0, 0, 0.85), (0, 0, 1.05), 0.13, 0.11, sides=8)
    half = r + 0.4
    outline = [(-0.75, 1.95), (0.75, 1.95), (0.75, 2.02), (0.0, 2.55), (-0.75, 2.02)]
    n = len(outline)
    verts = [Vector((y, -half, z)) for y, z in outline] + [Vector((y, half, z)) for y, z in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    faces += [(n + k, n + (k + 1) % n, (k + 1) % n, k) for k in range(n)]
    model.solid("roof", verts, faces)


@generator("milestone")
def milestone(model, p):
    """A roadside milestone: a squared stone post with a rounded top, two carved bands on
    its +x face (toward the road), and moss at its foot."""
    rng = model.rng
    h, w = p["height"], p["width"]
    lean = rng.uniform(-0.04, 0.04)
    model.box("stone", (0, 0, h * 0.4 - 0.1), (w * 0.72, w, h * 0.8 + 0.2), ux=(1, 0, lean))
    model.blob("stone", (lean * h * 0.8, 0, h * 0.8), w * 0.5, scale=(0.72, 1.0, 0.55), rough=0.08,
               subdivisions=2)
    for z, width in ((0.62, 0.62), (0.5, 0.42)):
        model.box("carve", (w * 0.36 + 0.004 + lean * h * z, 0, h * z), (0.02, w * width, 0.045))
    for _ in range(3):
        angle = rng.uniform(0, math.tau)
        model.blob("moss", (math.cos(angle) * w * 0.4, math.sin(angle) * w * 0.5, 0.03), rng.uniform(0.06, 0.1),
                   scale=(1, 1, 0.5), rough=0.3, subdivisions=1, smooth=False)


@generator("signpost")
def signpost(model, p):
    """A fingerpost where roads part: a squared timber post on a few stones, with a pointed
    arm board for each way, at the heights going down the post.

    Parameters: height, arms (how many), arm_<k> (degrees about the post from +x, for each
    arm k from 0), arm_length. The arm at 0 degrees points along +x at yaw 0, so a map turns
    the whole post (its yaw) to aim it. Roles: timber (post), board (arms), stone, carve."""
    rng = model.rng
    h = p["height"]
    model.box("timber", (0, 0, h / 2 - 0.15), (0.12, 0.12, h + 0.3))
    model.box("timber", (0, 0, h + 0.02), (0.16, 0.16, 0.05))      # a little cap
    for k in range(4):
        a = k * math.tau / 4 + rng.uniform(-0.3, 0.3)
        model.blob("stone", (math.cos(a) * 0.14, math.sin(a) * 0.14, 0.03), rng.uniform(0.07, 0.1),
                   scale=(1, 1, 0.6), rough=0.2, subdivisions=1, smooth=False)
    length = p["arm_length"]
    tall, thick = 0.13, 0.035
    for k in range(int(p["arms"])):
        a = math.radians(p[f"arm_{k}"])
        u = Vector((math.cos(a), math.sin(a), 0))        # along the arm, out to its point
        n = Vector((-math.sin(a), math.cos(a), 0))       # the board's face
        z = h - 0.18 - k * 0.2
        # The board's outline in (along, up): square at the post, pointed at the end.
        outline = [(0.04, -tall / 2), (length - 0.1, -tall / 2), (length, 0), (length - 0.1, tall / 2), (0.04, tall / 2)]
        verts = []
        for side in (-thick / 2, thick / 2):
            for s, t in outline:
                verts.append(tuple(u * s + n * side + Vector((0, 0, z + t))))
        m = len(outline)
        # The outline runs counter-clockwise seen from the -n face; faces wind outward.
        faces = [tuple(range(m)), tuple(reversed(range(m, 2 * m)))]
        faces += [(m + i, m + (i + 1) % m, (i + 1) % m, i) for i in range(m)]
        model.solid("board", verts, faces)
        # Carved letters, as a dark band along both faces (too small to read: the game names
        # the ways when the post is looked at).
        for side in (-1, 1):
            model.box("carve", u * (length * 0.45) + n * side * (thick / 2 + 0.003) + Vector((0, 0, z)),
                      (length * 0.55, 0.006, 0.035), ux=tuple(u), uy=tuple(n))
