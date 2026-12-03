#!/usr/bin/env python3
"""Scaffold the island's maps from the world plan (output/plan/world_plan.json).

A one-off generator: it writes maps/<id>.toml for every new 160 m cell of the plan and
maps/world.toml (origins, roads, rivers, bridges), and prints the edge settings the three
existing maps need. After that the TOML files are the source, tuned by hand like any map;
running this again overwrites the generated maps (never vale_01..03).

Needs shapely (pip install shapely). Run:  python tools/world_build.py
"""
import json
import math
import random
from pathlib import Path

from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import split, unary_union

ROOT = Path(__file__).resolve().parent.parent
PLAN = json.loads((ROOT / "output/plan/world_plan.json").read_text())
CELL = 160
EXISTING = {(0, 0): "vale_01", (1, 0): "vale_02", (0, 1): "vale_03"}   # vale_02 at (160, -80)
EDGE_KEEP = 26          # structures keep this far from a map's edges (the border band is 16-20 m)
# Names for maps where the plan's own (the largest named feature) reads badly.
NAME_FIX = {
    (0, -5): ("hillcrest_downs_north", "Hillcrest Downs, north"), (-1, -4): ("hillcrest_downs_west", "Hillcrest Downs, west"),
    (1, -4): ("hillcrest_coast", "The coast below Hillcrest"), (-2, -4): ("north_coast", "The north coast"),
    (-1, -3): ("crowns_east", "The Crowns, east"), (0, -3): ("hollin_wood", "Hollin Wood"),
    (-1, -2): ("greyspine_north", "The Greyspine, north"), (-1, -1): ("greyspine", "The Greyspine"),
    (1, -1): ("wend_valley", "The Wend valley"), (3, 1): ("gullhaven_downs_east", "Gullhaven Downs, east"),
    (3, 2): ("gullhaven_downs_south", "Gullhaven Downs, south"), (4, 1): ("east_coast", "The east coast"),
    (4, 2): ("gull_point", "Gull Point"), (-1, 0): ("grey_lake", "Grey Lake"), (-1, 1): ("greyfells", "The Greyfells"),
    (-1, 2): ("greyfells_coast", "The coast below the Greyfells"), (0, 2): ("saltwood_west", "Saltwood, west"),
    (1, 2): ("saltwood", "Saltwood"), (2, 2): ("saltwood_east", "Saltwood, east"), (1, 3): ("saltwood_south", "Saltwood, south"),
    (2, 3): ("saltwood_coast", "The coast by Saltwood"),
}
# Shared edges left closed whatever lies either side: Millbrook's mountain wall.
NO_GAP = {((0, 1), "nw")}


# ------------------------------------------------------------------ geometry helpers
def catmull(pts, closed=False, n=6):
    p = list(pts)
    if len(p) < 3:
        return p
    ext = [p[-1]] + p + [p[0], p[1]] if closed else [p[0]] + p + [p[-1]]
    out = []
    segs = len(p) if closed else len(p) - 1
    for i in range(segs):
        p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    if not closed:
        out.append(tuple(p[-1]))
    return out


def poly(pts):
    return Polygon(catmull(pts, closed=True)).buffer(0)


def line(pts):
    return LineString(catmull(pts, n=10))


def parts(g):
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [x for x in getattr(g, "geoms", []) if isinstance(x, Polygon)]


def no_holes(p):
    """A polygon with holes cut into pieces without (a TOML outline is one ring)."""
    if not p.interiors:
        return [p]
    c = Polygon(p.interiors[0]).centroid
    minx, miny, maxx, maxy = p.bounds
    pieces = split(p, LineString([(c.x, miny - 1), (c.x, maxy + 1)]))
    out = []
    for q in pieces.geoms:
        out += no_holes(q)
    return out


def ring(p, origin, tol=0.8):
    p = p.simplify(tol)
    pts = list(p.exterior.coords)[:-1]
    return [[round(x - origin[0], 1), round(y - origin[1], 1)] for x, y in pts]


def fmt_pts(pts):
    return "[" + ", ".join(f"[{fmt(x)}, {fmt(y)}]" for x, y in pts) + "]"


def fmt(v):
    v = round(v, 1)
    return str(int(v)) if v == int(v) else str(v)


# ------------------------------------------------------------------ the plan in shapely
island = poly(PLAN["coast"])
for cv in PLAN.get("coves", []):
    island = island.difference(poly(cv))
REG = []
for r in PLAN["regions"]:
    REG.append((r["kind"], r["name"], poly(r["outline"])))
LAKES = {l["name"]: poly(l["outline"]) for l in PLAN["lakes"]}
LAKE_DEPTH = {"Glasswater": 3, "Cold Tarn": 3, "Wend Lake": 1.8, "Grey Lake": 3.5}
mountains = unary_union([g for k, _, g in REG if k == "mountain"])
water = unary_union(list(LAKES.values()))
sea = box(-1200, -1200, 1200, 1200).difference(island)

# Rivers for world.toml: the plan's control points; widths from source to mouth. A river that
# reaches the sea runs on 18 m past its last point, so it ends in the water.
RIVERS = []
for r in PLAN["rivers"]:
    pts = [tuple(p) for p in r["points"]]
    if sea.distance(Point(pts[-1])) < 25:
        (ax, ay), (bx, by) = pts[-2], pts[-1]
        L = math.hypot(bx - ax, by - ay)
        pts.append((bx + (bx - ax) / L * 18, by + (by - ay) / L * 18))
    n = len(pts)
    w0, w1 = r["width"]
    RIVERS.append({"name": r["name"], "points": pts, "widths": [round(w0 + (w1 - w0) * i / (n - 1), 1) for i in range(n)]})
river_geom = unary_union([line(r["points"]).buffer(max(r["widths"]) / 2 + 1) for r in RIVERS])

# Roads for world.toml. The plan's new roads, and the old road and lane through the built maps
# rebuilt: the old road from the clearing on to Ashford, bending south into the lane at the
# Ash bridge (no crossroads), and the west end down to the shore of Grey Lake now a footpath.
plan_roads = {r["name"]: r for r in PLAN["roads"] if not r["change"] and r["name"]}
ROADS = [
    {"name": "the North Road", "points": plan_roads["the North Road"]["points"], "width": 4, "milestones": 80},
    {"name": "the Hill Road", "points": plan_roads["the Hill Road"]["points"], "width": 3.5, "milestones": 80},
    {"name": "the Pass", "points": plan_roads["the Pass"]["points"], "width": 2.5},
    {"name": "the Salt Road", "points": plan_roads["the Salt Road"]["points"], "width": 3, "milestones": 80},
    {"name": "Bridge Street", "points": plan_roads["Bridge Street"]["points"], "width": 3, "ground": "cobbles", "ruts": False},
    {"name": "the Old Road", "points": plan_roads["the Old Road"]["points"], "width": 3.5, "milestones": 60},
    {"name": "the lane to Millbrook", "points": [[97, 84], [99, 100], [100, 116], [100, 129], [98, 141], [95, 158], [93, 176],
                                                 [92, 188], [91, 196], [92, 216], [76, 220], [58, 226], [40, 232], [33, 232]],
     "width": 2.2, "milestones": 80},
]
for p in PLAN["paths"]:
    pts = p["points"]
    if p["name"] == "the shore path":
        pts = [[110, 59], [95, 53], [70, 52], [46, 57], [31, 60]]
    ROADS.append({"name": p["name"], "points": pts, "width": 1.2, "ruts": False})
road_lines = [(r, line(r["points"])) for r in ROADS]
road_geom = unary_union([g.buffer(r["width"] / 2 + 1.5) for r, g in road_lines])

# Bridges: where a road crosses a river, a deck along the road, centred on the crossing (the
# map compiler turns it to the nearest 15 degrees and routes the road straight through it).
BRIDGES = []
for r, rl in road_lines:
    for rv in RIVERS:
        x = rl.intersection(line(rv["points"]))
        for pt in getattr(x, "geoms", [x]):
            if pt.is_empty:
                continue
            d = rl.project(pt)
            a, b = rl.interpolate(max(0, d - 3)), rl.interpolate(d + 3)
            rvl = line(rv["points"])
            t = rvl.project(pt) / rvl.length
            w = rv["widths"][0] + (rv["widths"][-1] - rv["widths"][0]) * t
            half = round((w + 9) / 2)
            run = math.hypot(b.x - a.x, b.y - a.y) or 1
            ux, uy = (b.x - a.x) / run * half, (b.y - a.y) / run * half
            BRIDGES.append({"from": [round(pt.x - ux, 1), round(pt.y - uy, 1)], "to": [round(pt.x + ux, 1), round(pt.y + uy, 1)],
                            "road": r["name"], "river": rv["name"]})


# ------------------------------------------------------------------ the cells
cells = {}
for c in PLAN["cells"]:
    i, j = c["cell"]
    cells[(i, j)] = EXISTING.get((i, j))


def origin_of(c):
    """Maps are laid like bricks: odd columns sit half a map toward -y."""
    i, j = c
    return (i * CELL, j * CELL - (CELL // 2 if i % 2 else 0))


def cell_box(i, j, grow=0):
    ox, oy = origin_of((i, j))
    return box(ox - grow, oy - grow, ox + CELL + grow, oy + CELL + grow)


def cell_of(x, y):
    i = math.floor(x / CELL)
    return (i, math.floor((y + (CELL // 2 if i % 2 else 0)) / CELL))


def passable(x, y):
    p = Point(x, y)
    return island.contains(p) and not water.contains(p) and not mountains.contains(p) and not river_geom.contains(p)


# Hills, in world metres, so relief carries across map edges: rolling downs round Hillcrest,
# a rise under the town, and a broad swell under each mountain range.
rng = random.Random(1209)
HILLS = []
for kind, name, g in REG:
    minx, miny, maxx, maxy = g.bounds
    if kind == "hills":
        for _ in range(400):
            x, y = rng.uniform(minx, maxx), rng.uniform(miny, maxy)
            if g.contains(Point(x, y)) and all(math.hypot(x - h[0], y - h[1]) > 34 for h in HILLS):
                HILLS.append((x, y, rng.uniform(18, 30), rng.uniform(5, 10)))
    if kind == "mountain":
        for x in range(int(minx), int(maxx), 44):
            for y in range(int(miny), int(maxy), 44):
                if g.contains(Point(x + 22, y + 22)):
                    HILLS.append((x + 22, y + 22, 34, rng.uniform(10, 16)))
t = PLAN["towns"]["Hillcrest"]["at"]
HILLS.append((t[0], t[1], 46, 7))

# Field strips round Aldermouth: furrowed and sown in turn, lanes between.
FIELDS = []
farm = [g for k, n, g in REG if k == "farm"][0]
for x in range(-560, -100, 26):
    for y in range(-560, -100, 34):
        f = box(x, y, x + 22, y + 30)
        if farm.contains(f) and not f.intersects(road_geom.buffer(3)) and island.buffer(-10).contains(f):
            FIELDS.append((f, "crops" if (x // 26 + y // 34) % 2 else "furrows"))

# ------------------------------------------------------------------ towns
FOOT = {"str_001": (5, 6), "str_002": (5, 7), "str_003": (8, 10), "str_004": (6, 9)}


def footprint(asset, at, facing):
    w, h = FOOT[asset]
    if facing == "sw":
        w, h = h, w
    return box(at[0], at[1], at[0] + w, at[1] + h)


def town(name, kind, centre, rng):
    """Structures round a centre: a square, houses facing it or the nearest road, a well."""
    cx, cy = centre
    inner = cell_box(*cell_of(cx, cy)).buffer(-EDGE_KEEP)
    sq = {"city": 14, "town": 10, "harbour": 8}[kind]
    square = box(cx - sq, cy - sq, cx + sq, cy + sq)
    blocked = [road_geom.buffer(1), river_geom.buffer(3), water.buffer(4), sea.buffer(6), mountains.buffer(4), square.buffer(1.5)]
    taken = []
    placed = []
    plan = {"city": [("str_003", 4), ("str_002", 26), ("str_001", 8), ("str_004", 1)],
            "town": [("str_003", 1), ("str_002", 4), ("str_001", 8), ("str_004", 1)],
            "harbour": [("str_001", 7), ("str_004", 1)]}[kind]
    queue = [a for a, n in plan for _ in range(n)]
    reach = {"city": 70, "town": 50, "harbour": 40}[kind]
    cands = []
    for dx in range(-reach, reach + 1, 3):
        for dy in range(-reach, reach + 1, 3):
            d = math.hypot(dx, dy)
            if d <= reach:
                cands.append((d + rng.uniform(0, 4), cx + dx, cy + dy))
    cands.sort()
    for asset in queue:
        for _, x, y in cands:
            # face the square, else the nearest road
            vx, vy = cx - x, cy - y
            nearest = None
            for r, rl in road_lines:
                q = rl.interpolate(rl.project(Point(x, y)))
                dd = q.distance(Point(x, y))
                if nearest is None or dd < nearest[0]:
                    nearest = (dd, q.x - x, q.y - y)
            if nearest and nearest[0] < 14:
                vx, vy = nearest[1], nearest[2]
            if vx > 0 and vx >= vy:
                facing = "se"
            elif vy > 0:
                facing = "sw"
            else:
                facing = "s"
            fw, fh = FOOT[asset]
            if facing == "sw":
                fw, fh = fh, fw
            if facing == "s":
                side = (fw + fh) / math.sqrt(2)
                fp = box(x - side / 2, y - side / 2, x + side / 2, y + side / 2)
            else:
                fp = box(x - fw / 2, y - fh / 2, x + fw / 2, y + fh / 2)
            if not inner.contains(fp) or not island.buffer(-6).contains(fp):
                continue
            if any(b.intersects(fp) for b in blocked) or any(t.intersects(fp.buffer(2.5)) for t in taken):
                continue
            taken.append(fp)
            minx, miny = fp.bounds[0], fp.bounds[1]
            placed.append({"asset": asset, "at": [round(minx, 1), round(miny, 1)], "facing": facing})
            break
    props = [{"asset": "prp_028", "at": [cx, cy]}]                     # the well
    for k, p in enumerate(placed[:12]):
        b = footprint(p["asset"], p["at"], "se" if p["facing"] != "sw" else "sw") if p["facing"] != "s" else None
        if b is None:
            continue
        x0, y0, x1, y1 = b.bounds
        spot = (x1 + 1.2, y0 + 1) if k % 2 else (x0 + 1, y1 + 1.2)
        if not road_geom.contains(Point(spot)) and not any(t.contains(Point(spot)) for t in taken):
            props.append({"asset": "prp_023" if k % 3 else "prp_024", "at": [round(spot[0], 1), round(spot[1], 1)]})
    ground = unary_union([t.buffer(5) for t in taken] + [square.buffer(4)]).buffer(3).buffer(-2)
    ground = ground.intersection(inner.buffer(EDGE_KEEP - 18)).difference(water).difference(sea.buffer(2))
    return {"name": name, "square": square, "ground": ground, "places": placed, "props": props, "taken": taken}


def find_docks(centre, into, count, rng, reach=60):
    """Docks from the shore out into `into` (water), along x or y, near a centre."""
    out = []
    cx, cy = centre
    for r in range(4, reach, 2):
        for k in range(24):
            a = 2 * math.pi * k / 24
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            if not island.contains(Point(x, y)) or into.contains(Point(x, y)):
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                tip = (x + dx * 12, y + dy * 12)
                mid = (x + dx * 6, y + dy * 6)
                if not cell_box(*cell_of(cx, cy)).buffer(-EDGE_KEEP + 6).contains(Point(tip)):
                    continue
                if into.buffer(-2).contains(Point(tip)) and into.contains(Point(mid)) and not into.contains(Point(x + dx * 1.5, y + dy * 1.5)):
                    seg = LineString([(x, y), tip]).buffer(3)
                    if any(seg.intersects(LineString([d[0], d[1]]).buffer(6)) for d in out):
                        continue
                    if road_geom.intersects(seg):
                        continue
                    out.append(((round(x), round(y)), (round(tip[0]), round(tip[1]))))
                    if len(out) >= count:
                        return out
                    break
    return out


trng = random.Random(77)
TOWNS = {}
for name, t in PLAN["towns"].items():
    TOWNS[name] = town(name, t["kind"], t["at"], trng)
TOWNS["Aldermouth"]["docks"] = find_docks(PLAN["towns"]["Aldermouth"]["at"], sea, 2, trng, 80)
TOWNS["Gullhaven"]["docks"] = find_docks(PLAN["towns"]["Gullhaven"]["at"], sea, 3, trng, 60)
TOWNS["Ashford"]["docks"] = find_docks(PLAN["towns"]["Ashford"]["at"], LAKES["Wend Lake"], 1, trng, 90)
town_zone = unary_union([t["ground"].buffer(2) for t in TOWNS.values()])

# ------------------------------------------------------------------ names and ids
NAMED = [(n, g) for k, n, g in REG if n] + list(LAKES.items())


def name_for(i, j):
    cb = cell_box(i, j)
    for n, t in TOWNS.items():
        if cb.contains(Point(PLAN["towns"][n]["at"])):
            return n
    best = None
    for n, g in NAMED:
        a = g.intersection(cb).intersection(island).area
        if a > 1200 and (best is None or a > best[0]):
            best = (a, n)
    if best:
        return best[1]
    c = cb.centroid
    land = cb.intersection(island).area
    if land < 0.45 * CELL * CELL:
        near = min(NAMED, key=lambda ng: ng[1].distance(c))[0]
        return f"the coast by {near}"
    return min(NAMED, key=lambda ng: ng[1].distance(c))[0]


groups = {}
for (i, j), ex in cells.items():
    if ex:
        continue
    groups.setdefault(name_for(i, j), []).append((i, j))
IDS = {}
NAMES = {}
for n, members in groups.items():
    base = n.lower().replace("the ", "").replace("'", "").replace(" by ", "_").replace(" ", "_")
    if len(members) == 1:
        IDS[members[0]] = base
        NAMES[members[0]] = n[0].upper() + n[1:]
        continue
    # several maps share a name: tell them apart by where they lie on screen
    sx = {m: (m[0] - m[1]) for m in members}
    sy = {m: (m[0] + m[1]) for m in members}
    mx = sum(sx.values()) / len(members)
    my = sum(sy.values()) / len(members)
    used = {}
    for m in members:
        dx, dy = sx[m] - mx, sy[m] - my
        if abs(dx) >= abs(dy):
            d = "east" if dx > 0 else "west"
        else:
            d = "south" if dy > 0 else "north"
        used.setdefault(d, []).append(m)
    for d, ms in used.items():
        for k, m in enumerate(sorted(ms)):
            tag = d if len(ms) == 1 else f"{d}_{k + 1}"
            IDS[m] = f"{base}_{tag}"
            NAMES[m] = (n[0].upper() + n[1:]) + f", {tag.replace('_', ' ')}"


for c, (i_, n_) in NAME_FIX.items():
    IDS[c], NAMES[c] = i_, n_


def map_id(c):
    return cells[c] or IDS[c]


# ------------------------------------------------------------------ edges
EDGE_DIRS = {"nw": (-1, 0), "se": (1, 0), "ne": (0, -1), "sw": (0, 1)}
OPP = {"nw": "se", "se": "nw", "ne": "sw", "sw": "ne"}
END_KEEP = 26           # gaps and crossings keep this far from the ends of a shared stretch


def edge_line(c, edge):
    x0, y0, x1, y1 = cell_box(*c).bounds
    return {"nw": ((x0, y0), (x0, y1)), "se": ((x1, y0), (x1, y1)), "ne": ((x0, y0), (x1, y0)), "sw": ((x0, y1), (x1, y1))}[edge]


def along_of(c, edge, x, y):
    ox, oy = origin_of(c)
    return (y - oy) if edge in ("nw", "se") else (x - ox)


def shared(c, edge):
    """The neighbours across an edge, each with the shared stretch in world metres."""
    out = []
    (ax, ay), (bx, by) = edge_line(c, edge)
    for nb in cells:
        if nb == c:
            continue
        (cx_, cy_), (dx_, dy_) = edge_line(nb, OPP[edge])
        if edge in ("nw", "se"):
            if abs(cx_ - ax) > 1e-6:
                continue
            lo, hi = max(ay, cy_), min(by, dy_)
            if hi - lo > 1:
                out.append((nb, ((ax, lo), (ax, hi))))
        else:
            if abs(cy_ - ay) > 1e-6:
                continue
            lo, hi = max(ax, cx_), min(bx, dx_)
            if hi - lo > 1:
                out.append((nb, ((lo, ay), (hi, ay))))
    return out


def crosses(seg):
    s_ = LineString(seg)
    return any(rl.intersects(s_) for _, rl in road_lines)


def stretch_gap(c, edge, seg, depths=(-22, -10, 0, 10, 22), least=24):
    """A natural opening in a shared stretch: the middle of its longest passable run, in
    world metres along the stretch, or None."""
    (ax, ay), (bx, by) = seg
    L = math.hypot(bx - ax, by - ay)
    ux, uy = (bx - ax) / L, (by - ay) / L
    nx, ny = -uy, ux
    run, best = [], []
    for k in range(END_KEEP, int(L) - END_KEEP + 1):
        px, py = ax + ux * k, ay + uy * k
        ok = all(passable(px + nx * d, py + ny * d) for d in depths)
        if ok:
            run.append(k)
        else:
            best = run if len(run) > len(best) else best
            run = []
    best = run if len(run) > len(best) else best
    if len(best) < least:
        return None
    mid = (best[0] + best[-1]) / 2
    half = min(len(best) - 8, 34) / 2
    return [(ax + ux * (mid - half), ay + uy * (mid - half)), (ax + ux * (mid + half), ay + uy * (mid + half))]


OPEN = {}               # (cell, edge) -> gaps in that map's own metres along the edge
for c in cells:
    for edge in EDGE_DIRS:
        for nb, seg in shared(c, edge):
            if (c, edge, nb) in OPEN or crosses(seg):
                continue
            if (c, edge) in NO_GAP or (nb, OPP[edge]) in NO_GAP:
                continue
            g = stretch_gap(c, edge, seg)
            if not g:
                continue
            (p0, p1) = g
            OPEN.setdefault((c, edge), []).append(sorted([round(along_of(c, edge, *p0)), round(along_of(c, edge, *p1))]))
            OPEN.setdefault((nb, OPP[edge]), []).append(sorted([round(along_of(nb, OPP[edge], *p0)), round(along_of(nb, OPP[edge], *p1))]))
            OPEN[(nb, OPP[edge], c)] = True


def land_ok(x, y):
    p = Point(x, y)
    return island.contains(p) and not water.contains(p) and not river_geom.contains(p)


def reach_all():
    """Every map reachable from the start: a map no road or natural opening reaches gets one
    onto a reachable neighbour, over any dry land (mountain ground too)."""
    def links(c):
        out = set()
        for edge in EDGE_DIRS:
            for nb, seg in shared(c, edge):
                if crosses(seg) or (c, edge, nb) in OPEN or (nb, OPP[edge], c) in OPEN:
                    out.add(nb)
        return out
    while True:
        seen = {(0, 0)}
        todo = [(0, 0)]
        while todo:
            c = todo.pop()
            for nb in links(c):
                if nb not in seen:
                    seen.add(nb)
                    todo.append(nb)
        lost = [c for c in cells if c not in seen]
        if not lost:
            return
        done = False
        for c in lost:
            for edge in EDGE_DIRS:
                for nb, seg in shared(c, edge):
                    if nb not in seen or (c, edge) in NO_GAP or (nb, OPP[edge]) in NO_GAP:
                        continue
                    global passable
                    keep = passable
                    passable = land_ok
                    g = stretch_gap(c, edge, seg, (-10, 0, 10), 14)
                    passable = keep
                    if not g:
                        continue
                    p0, p1 = g
                    OPEN.setdefault((c, edge), []).append(sorted([round(along_of(c, edge, *p0)), round(along_of(c, edge, *p1))]))
                    OPEN.setdefault((nb, OPP[edge]), []).append(sorted([round(along_of(nb, OPP[edge], *p0)), round(along_of(nb, OPP[edge], *p1))]))
                    OPEN[(c, edge, nb)] = True
                    done = True
                    break
                if done:
                    break
            if done:
                break
        if not done:
            print("cannot reach:", lost)
            return


reach_all()


def gaps_for(c, edge):
    return [g for g in OPEN.get((c, edge), []) if isinstance(g, list)]


def edge_border(i, j, edge, has_neighbour):
    (ax, ay), (bx, by) = edge_line((i, j), edge)
    inx, iny = {"nw": (4, 0), "se": (-4, 0), "ne": (0, 4), "sw": (0, -4)}[edge]
    samples = [(ax + (bx - ax) * t / 40 + inx, ay + (by - ay) * t / 40 + iny) for t in range(1, 40)]
    seafrac = sum(1 for p in samples if not island.contains(Point(p))) / len(samples)
    mountfrac = sum(1 for p in samples if mountains.contains(Point(p))) / len(samples)
    if has_neighbour:
        return "rocks" if mountfrac > 0.4 else "forest"
    if seafrac >= 0.5:
        return "sea"
    if mountfrac > 0.4:
        return "mountains" if edge in ("nw", "ne") else "rocks"
    return "forest"


# ------------------------------------------------------------------ writing a map
AREA_STYLE = {
    "pine": ("forest_floor", "pine_wood"),
    "oak": ("forest_floor", "oak_wood"),
    "oakdark": ("forest_floor", "mixed_wood"),
    "weald": ("grass", "parkland"),
    "farm": ("grass", "meadow"),
    "meadow": ("grass", "downs"),
    "hills": ("grass", "downs"),
}


def start_for(i, j):
    c = cell_box(i, j).centroid
    best = None
    for r, rl in road_lines:
        seg = rl.intersection(cell_box(i, j).buffer(-34))
        if seg.is_empty:
            continue
        q = seg.interpolate(seg.project(c))
        if not river_geom.buffer(2).contains(q) and not water.contains(q):
            d = q.distance(c)
            if best is None or d < best[0]:
                best = (d, q.x, q.y)
    if best:
        return best[1], best[2]
    for r in range(0, 60, 3):
        for k in range(16):
            a = 2 * math.pi * k / 16
            x, y = c.x + r * math.cos(a), c.y + r * math.sin(a)
            if passable(x, y) and not town_zone.contains(Point(x, y)):
                return x, y
    return c.x, c.y


def write_map(i, j):
    mid = IDS[(i, j)]
    origin = origin_of((i, j))
    cb = cell_box(i, j)
    ext = cell_box(i, j, 16)
    L = []
    w = L.append
    nm = NAMES[(i, j)]
    w(f"# {nm}: generated from the world plan (tools/world_build.py), cell {i},{j}; origin {origin[0]}, {origin[1]}")
    w("# in world.toml. Tune by hand from here.")
    w(f'name = "{nm}"')
    w(f"size = {CELL}")
    w(f"seed = {7000 + (i + 8) * 37 + (j + 8)}")
    w('default_ground = "grass"')
    w('scatter = "meadow"')
    sx, sy = start_for(i, j)
    w(f"start = [{fmt(sx - origin[0])}, {fmt(sy - origin[1])}]")
    w("")
    w("[edges]")
    for edge in EDGE_DIRS:
        nbs = shared((i, j), edge)
        border = edge_border(i, j, edge, bool(nbs))
        gaps = gaps_for((i, j), edge)
        extra = f", open = {fmt_pts(gaps)}" if gaps else ""
        note = f"      # across: {', '.join(map_id(nb) for nb, _ in nbs)}" if nbs else ""
        w(f'{edge} = {{ border = "{border}"{extra} }}{note}')
    w("")

    def area(p, ground, scatter, note=None):
        if note:
            w(f"[[area]]                        # {note}")
        else:
            w("[[area]]")
        w(f"outline = {fmt_pts(ring(p, origin))}")
        if ground:
            w(f'ground = "{ground}"')
        if scatter:
            w(f'scatter = "{scatter}"')
        w("")

    # open country first, then woods and fields, then the mountains' feet, then the mountains
    for kind, name, g in REG:
        if kind in AREA_STYLE:
            for p in parts(g.intersection(ext).intersection(island).difference(town_zone)):
                for q in no_holes(p):
                    if q.area > 60:
                        area(q, *AREA_STYLE[kind], note=name)
    for f, kind in FIELDS:
        if f.intersects(cb):
            for q in parts(f.intersection(ext)):
                if q.area > 60:
                    area(q, "dirt" if kind == "furrows" else "grass", kind, note="a field" if kind == "crops" else "a ploughed field")
    for kind, name, g in REG:
        if kind != "mountain":
            continue
        foot = g.buffer(12).difference(g).intersection(ext).intersection(island).difference(water).difference(town_zone)
        for p in parts(foot):
            for q in no_holes(p):
                if q.area > 60:
                    area(q, "dirt", "rocky_foot", note=f"stony ground at the foot of {name}")
        hard = g.intersection(ext).difference(road_geom.buffer(5)).difference(river_geom.buffer(3)).difference(water.buffer(3))
        for p in parts(hard):
            for q in no_holes(p):
                if q.area > 60:
                    area(q, "scree", "border_mountains", note=name)
    # towns
    for t in TOWNS.values():
        if not t["ground"].intersects(cb):
            continue
        for p in parts(t["ground"].intersection(ext)):
            for q in no_holes(p):
                area(q, "dirt", "clearing", note=f"{t['name']}: trodden ground about the houses")
        area(t["square"], "cobbles", None, note=f"{t['name']}: the square")

    # water
    for kind, name, g in REG:
        if kind != "marsh":
            continue
        for p in parts(g.intersection(ext).intersection(island)):
            for q in no_holes(p):
                if q.area > 80:
                    w(f"[[swamp]]")
                    w(f'name = "{name}"')
                    w(f"outline = {fmt_pts(ring(q, origin))}")
                    w("water = 0.4")
                    w("")
    for name, g in LAKES.items():
        for p in parts(g.intersection(ext)):
            for q in no_holes(p):
                if q.area > 40:
                    w("[[lake]]")
                    w(f'name = "{name}"')
                    w(f"outline = {fmt_pts(ring(q, origin))}")
                    w(f"depth = {LAKE_DEPTH[name]}")
                    w("")
    for p in parts(sea.intersection(ext)):
        for q in no_holes(p):
            if q.area > 40:
                w("[[lake]]                        # the sea")
                w('name = "the sea"')
                w('fish = "sea"')
                w(f"outline = {fmt_pts(ring(q, origin, 1.2))}")
                w("depth = 4")
                w('bank_width = 2.2')
                w('scatter = "none"')
                w("edge_jitter = 1.5")
                w("")

    for t in TOWNS.values():
        for d in t.get("docks", []):
            if cb.contains(Point(d[0])) and cb.contains(Point(d[1])):
                w(f"[[dock]]                        # {t['name']}")
                w(f"from = [{fmt(d[0][0] - origin[0])}, {fmt(d[0][1] - origin[1])}]")
                w(f"to = [{fmt(d[1][0] - origin[0])}, {fmt(d[1][1] - origin[1])}]")
                w("")

    for x, y, r, h in HILLS:
        if cb.buffer(r).contains(Point(x, y)):
            w("[[hill]]")
            w(f"center = [{fmt(x - origin[0])}, {fmt(y - origin[1])}]")
            w(f"radius = {fmt(r)}")
            w(f"height = {fmt(h)}")
            w("")

    for t in TOWNS.values():
        if not cb.contains(Point(PLAN["towns"][t["name"]]["at"])):
            continue
        w(f"# ---- {t['name']} " + "-" * (84 - len(t["name"])))
        w("")
        for p in t["places"]:
            w("[[place]]")
            w(f'asset = "{p["asset"]}"')
            w(f"at = [{fmt(p['at'][0] - origin[0])}, {fmt(p['at'][1] - origin[1])}]")
            w(f'facing = "{p["facing"]}"')
            w("")
        for p in t["props"]:
            w("[[place]]")
            w(f'asset = "{p["asset"]}"')
            w(f"at = [{fmt(p['at'][0] - origin[0])}, {fmt(p['at'][1] - origin[1])}]")
            w("")
        c = PLAN["towns"][t["name"]]["at"]
        w("[[view]]")
        w('name = "town"')
        w(f"at = [{fmt(c[0] - origin[0])}, {fmt(c[1] - origin[1])}]")
        w("")
        w("[[spot]]")
        w('name = "square"')
        w(f"at = [{fmt(c[0] - origin[0] + 3)}, {fmt(c[1] - origin[1] + 3)}]")
        w(f'label = "the square in {t["name"]}"')
        w("")

    w("[[view]]")
    w('name = "start"')
    w(f"at = [{fmt(sx - origin[0])}, {fmt(sy - origin[1])}]")
    (ROOT / "maps" / f"{mid}.toml").write_text("\n".join(L) + "\n")


def write_world():
    L = []
    w = L.append
    w("# THE WORLD: where each outdoor map sits, and the features that cross between maps.")
    w("#")
    w("# Coordinates are world metres. Game x runs down-right on screen (se) and y down-left (sw).")
    w("# A map's origin is the world position of its (0, 0) corner; maps that touch edge to edge")
    w("# are neighbours, and walking off the shared edge (through a gap) loads the other map.")
    w("# Roads and rivers here are drawn once in world coordinates and every map gets its part, so")
    w("# they continue across map edges. A road that crosses a shared edge opens a gap in the")
    w("# border band there.")
    w("#")
    w("# The island was laid out from a hand-drawn map: output/plan/world_plan.png shows the plan")
    w("# (tools/world_plan.py), and tools/world_build.py scaffolded the maps from it.")
    w("#")
    w("# Compile with: npm run maps")
    w("")
    w('start = { map = "vale_01" }')
    w("")
    w("# The maps are laid like bricks: every other column of maps is shifted half a map toward")
    w("# -y (up-right on screen), so no more than three maps meet at any point.")
    w("")
    for c in sorted(cells, key=lambda c: (c[1], c[0])):
        ox, oy = origin_of(c)
        w(f"[maps.{map_id(c)}]")
        w(f"origin = [{ox}, {oy}]")
        w("")
    w("# Interiors (cottages, halls, caves) are maps too, but outside the world: they set")
    w("# interior = true and are reached through doors, so they are not placed here.")
    w("")
    for r in ROADS:
        w(f"# {r['name']}")
        w("[[road]]")
        w(f"points = {fmt_pts(r['points'])}")
        w(f"width = {fmt(r['width'])}")
        w(f'ground = "{r.get("ground", "dirt")}"')
        if r.get("ruts") is False:
            w("ruts = false")
        if r.get("milestones"):
            w(f"milestones = {r['milestones']}")
        w("")
    w("# Rivers are listed in flow order, from source to mouth: water runs down from the high")
    w("# ground to the lakes, and out of them to the sea.")
    w("")
    w("# The Ash comes down out of Pine Marsh, north-west through the pines, and west into the lake")
    w("# in Ashford Vale.")
    w("[[river]]")
    w('name = "Ash River"')
    w("points = [[212, 175], [204, 151], [190, 139], [170, 131], [150, 129], [130, 126], [110, 121], [90, 124], [66, 120]]")
    w("width = [3.5, 4, 4, 4.5, 4.5, 4.5, 4.5, 4.5, 5]")
    w("")
    w("# Millbrook Creek rises under the mountains above Millbrook, runs across the meadow's north")
    w("# corner, and down through the wood into the lake. Narrow enough to ford.")
    w("[[river]]")
    w('name = "Millbrook Creek"')
    w("points = [[4, 196], [16, 194], [28, 190], [38, 182], [44, 172], [47, 160], [51, 150], [54, 140], [56, 129]]")
    w("width = [0.8, 0.9, 1.0, 1.1, 1.2, 1.4, 1.5, 1.6, 1.8]")
    w("")
    for r in RIVERS:
        w("[[river]]")
        w(f'name = "{r["name"]}"')
        w(f"points = {fmt_pts([(round(x), round(y)) for x, y in r['points']])}")
        w(f"width = [{', '.join(fmt(v) for v in r['widths'])}]")
        w("")
    for b in BRIDGES:
        w(f"[[bridge]]                      # {b['road']} over {b['river']}")
        w(f"from = {fmt_pts([b['from']])[1:-1]}")
        w(f"to = {fmt_pts([b['to']])[1:-1]}")
        w("")
    (ROOT / "maps" / "world.toml").write_text("\n".join(L))


if __name__ == "__main__":
    # clear out maps this script wrote before that are no longer in the plan
    keep = {f"{IDS[c]}.toml" for c, ex in cells.items() if not ex}
    for f in (ROOT / "maps").glob("*.toml"):
        if f.name not in keep and "generated from the world plan" in f.read_text().split("\n", 1)[0]:
            f.unlink()
    for c, ex in sorted(cells.items()):
        if not ex:
            write_map(*c)
    write_world()
    print(f"{sum(1 for e in cells.values() if not e)} maps written")
    for c in sorted(cells, key=lambda c: (c[1], c[0])):
        print(c, map_id(c), "|", NAMES.get(c, "(existing)"))
    print("\nexisting maps' edges:")
    for c, ex in cells.items():
        if not ex:
            continue
        for edge in EDGE_DIRS:
            for nb, seg in shared(c, edge):
                print(f"  {ex} {edge} -> {map_id(nb)}  stretch {[round(along_of(c, edge, *p)) for p in seg]}  open {gaps_for(c, edge)}  road {crosses(seg)}")
    print("\nbridges:", [(b['road'], b['river'], b['from'], b['to']) for b in BRIDGES])
    for n, t in TOWNS.items():
        print(n, len(t["places"]), "buildings, docks", t.get("docks"))
    print("\nroads and rivers crossing a shared stretch near its ends (want 26 m or more), and other trouble:")
    seen = set()
    for c in cells:
        for edge in ("se", "sw"):
            for nb, seg in shared(c, edge):
                sl = LineString(seg)
                for what, items in (("road", [(r["name"], rl) for r, rl in road_lines]), ("river", [(r["name"], line(r["points"])) for r in RIVERS])):
                    for nm, g in items:
                        x = g.intersection(sl)
                        for pt in getattr(x, "geoms", [x]):
                            if pt.is_empty:
                                continue
                            k = sl.project(pt)
                            if k < END_KEEP or k > sl.length - END_KEEP:
                                print(f"  {what} {nm}: {map_id(c)} {edge} / {map_id(nb)} at {k:.0f} of {sl.length:.0f}")
    for r, rl in road_lines:
        for c in cells:
            band = cell_box(*c).difference(cell_box(*c).buffer(-18))
            inside = rl.intersection(band).length
            if inside > 40:
                print(f"  road {r['name']} runs {inside:.0f} m along the edge band of {map_id(c)}")
    for rv in RIVERS:
        for c in cells:
            band = cell_box(*c).difference(cell_box(*c).buffer(-18))
            inside = line(rv["points"]).intersection(band).length
            if inside > 40:
                print(f"  river {rv['name']} runs {inside:.0f} m along the edge band of {map_id(c)}")
    for b in BRIDGES:
        c = cell_of(*b["from"])
        if not cell_box(*c).buffer(-20).contains(LineString([b["from"], b["to"]])):
            print(f"  bridge {b['road']} over {b['river']} is near the edge of {map_id(c)}")
    for n, t in PLAN["towns"].items():
        c = cell_of(*t["at"])
        d = Point(t["at"]).distance(cell_box(*c).exterior)
        if d < 50:
            print(f"  town {n} is {d:.0f} m from the edge of {map_id(c)}")
