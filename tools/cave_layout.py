#!/usr/bin/env python3
"""Lays out caves, mines and sewers (maps/MAPMAKING.md, Caves and dungeons).

    python3 tools/cave_layout.py write int_greyfells_west     # lay it out, into the map file
    python3 tools/cave_layout.py write int_x --seed 12        # with another seed (kept in the file)
    python3 tools/cave_layout.py seeds int_x 40               # the best of 40 seeds, by the longest way
    python3 tools/cave_layout.py check [int_x ...]            # every laid-out map (or those named)

The input is the map's own [layout] table:

    [layout]
    style = "cave"            # cave: winding tunnels and round caverns; mine: straight drifts and
                              # square chambers; sewer: a grid of 3 m passages, rooms off them
    seed = 3
    rooms = 6                 # small rooms; in a sewer each behind a doorway
    caverns = 2               # big ones (a sewer's vaulted chambers)
    way_in = [80, 40]         # on the map's near edge (a [[door]]) or anywhere (a ladder)
    way_down = true           # the tool puts it as far off as it can; or a point; or leave out
                              # (ladders and stairs get a landing 6 m wide: stand the prop at its
                              # back, a metre or so toward -x or -y of the spot, clear of where a
                              # passage comes in, and `start` before it)
    points = { well = [30, 60] }   # other places that must be joined to the rest
    # bends = 12              # cave: how many places tunnels turn or end at (default by size)
    # loops = 2               # ways round (default by style); each leaves a pillar of rock
    # spacing = 14            # mine, sewer: metres between drifts or passages
    # door = "prp_246"        # sewer: the door placed in each room's doorway, shut

    [[layout.chamber]]        # a chamber drawn by hand, joined to the rest
    outline = [[1, 2], [9, 2], [9, 8]]

The output is written into a marked section of the map that nobody hand-edits: the floor
`outline`, its [[hole]]s, and a [[spot]] in each place (room_1, cavern_1, dead_end_1..., numbered
by how far they are to walk from the way in), to copy into spawns and chests.

`write` and `check` fail when a spot can't be reached from the way in by ways 1.6 m wide, and
print the walk to each. Standard library only.
"""
import heapq
import math
import random
import re
import sys
import tomllib
from pathlib import Path

MAPS = Path(__file__).resolve().parent.parent / "maps"
BEGIN = "# ---- cave_layout: written by tools/cave_layout.py; change [layout], not this ----"
END = "# ---- end of cave_layout ----"
CELL = 0.5            # metres a cell of the floor's grid
NARROWEST = 1.6       # metres: every way must be at least this wide
MARGIN = 5.0          # rock kept between the floor and the map's edges
ROCK = 4.0            # rock kept between two ways: a wall 3.2 m high hides what is just behind it
STYLES = ("cave", "mine", "sewer")
TRIES = 60            # layouts tried for a seed; the best is kept


# ------------------------------------------------------------------ geometry

def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    q = dx * dx + dy * dy
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / q)) if q else 0.0
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def inside(x, y, poly):
    hit = False
    for (xi, yi), (xj, yj) in zip(poly, poly[1:] + poly[:1]):
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
    return hit


def area(poly):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(poly, poly[1:] + poly[:1])) / 2


class Floor:
    """Which cells are floor: carved by circles, tunnels, boxes and polygons."""

    def __init__(self, size):
        self.size = size
        self.n = round(size / CELL)
        self.open = bytearray(self.n * self.n)

    def cells(self, x0, y0, x1, y1):
        n = self.n
        for j in range(max(0, math.floor(y0 / CELL)), min(n, math.ceil(y1 / CELL))):
            for i in range(max(0, math.floor(x0 / CELL)), min(n, math.ceil(x1 / CELL))):
                yield j * n + i, (i + 0.5) * CELL, (j + 0.5) * CELL

    def disc(self, x, y, r, wobble=None):
        reach = r * 1.35
        for k, cx, cy in self.cells(x - reach, y - reach, x + reach, y + reach):
            d = math.hypot(cx - x, cy - y)
            if d < (r * wobble(math.atan2(cy - y, cx - x)) if wobble else r):
                self.open[k] = 1

    def tunnel(self, pts, radii):
        for (a, ra), (b, rb) in zip(zip(pts, radii), zip(pts[1:], radii[1:])):
            r = max(ra, rb)
            for k, cx, cy in self.cells(min(a[0], b[0]) - r, min(a[1], b[1]) - r, max(a[0], b[0]) + r, max(a[1], b[1]) + r):
                if seg_dist(cx, cy, *a, *b) < (ra + rb) / 2:
                    self.open[k] = 1

    def box(self, x0, y0, x1, y1):
        for k, cx, cy in self.cells(x0, y0, x1, y1):
            if x0 < cx < x1 and y0 < cy < y1:
                self.open[k] = 1

    def polygon(self, poly):
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        for k, cx, cy in self.cells(min(xs), min(ys), max(xs), max(ys)):
            if inside(cx, cy, poly):
                self.open[k] = 1

    def tidy(self, least=40):
        """Fills pillars too small to be worth a wall (under `least` cells), and corners where
        floor touches floor only by a point."""
        n = self.n
        seen = bytearray(n * n)
        for s in range(n * n):
            if self.open[s] or seen[s]:
                continue
            seen[s] = 1
            patch, edge = [s], False
            for k in patch:
                i, j = k % n, k // n
                for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                    if not (0 <= a < n and 0 <= b < n):
                        edge = True
                    elif not self.open[b * n + a] and not seen[b * n + a]:
                        seen[b * n + a] = 1
                        patch.append(b * n + a)
            if not edge and len(patch) < least:
                for k in patch:
                    self.open[k] = 1
        again = True
        while again:
            again = False
            for j in range(n - 1):
                for i in range(n - 1):
                    k = j * n + i
                    a, b, c, d = self.open[k], self.open[k + 1], self.open[k + n], self.open[k + n + 1]
                    if a == d and b == c and a != b:
                        self.open[k] = self.open[k + 1] = 1
                        again = True

    def rings(self):
        """The boundaries of the floor, floor on the left: the outer one and one round each
        pillar, as grid points in metres, turning only at corners."""
        n = self.n
        is_open = lambda i, j: 0 <= i < n and 0 <= j < n and self.open[j * n + i]
        nxt = {}
        for j in range(n):
            for i in range(n):
                if not self.open[j * n + i]:
                    continue
                if not is_open(i, j - 1):
                    nxt[(i, j)] = (i + 1, j)
                if not is_open(i + 1, j):
                    nxt[(i + 1, j)] = (i + 1, j + 1)
                if not is_open(i, j + 1):
                    nxt[(i + 1, j + 1)] = (i, j + 1)
                if not is_open(i - 1, j):
                    nxt[(i, j + 1)] = (i, j)
        out = []
        while nxt:
            start = at = next(iter(nxt))
            ring = []
            while at in nxt:
                ring.append((at[0] * CELL, at[1] * CELL))
                at = nxt.pop(at)
            assert at == start, "a boundary of the floor does not close"
            out.append(ring)
        return out


def corners(ring):
    """A ring without the points along its straight runs."""
    n = len(ring)
    return [ring[i] for i in range(n)
            if (ring[i][0] - ring[i - 1][0]) * (ring[(i + 1) % n][1] - ring[i][1])
            != (ring[i][1] - ring[i - 1][1]) * (ring[(i + 1) % n][0] - ring[i][0])]


def simplify(pts, tol):
    """Douglas-Peucker on an open line."""
    if len(pts) < 3:
        return pts
    far, at = max((seg_dist(*p, *pts[0], *pts[-1]), i) for i, p in enumerate(pts[1:-1], 1))
    if far <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[:at + 1], tol)[:-1] + simplify(pts[at:], tol)


def rounded(ring, size):
    """A cave's wall: the grid's steps smoothed away, in stretches a metre or so long. What lies
    on the map's edge (the way out) stays exactly on it."""
    n = len(ring)
    edge = lambda p: p[0] in (0, size) or p[1] in (0, size)
    soft = []
    for i, p in enumerate(ring):
        if edge(p):
            soft.append(p)
            continue
        near = [ring[(i + d) % n] for d in range(-3, 4)]
        soft.append((sum(q[0] for q in near) / 7, sum(q[1] for q in near) / 7))
    # Cut at the corners of the way out, or at two points far apart.
    cuts = [i for i in range(n) if edge(ring[i]) and not (edge(ring[i - 1]) and edge(ring[(i + 1) % n]))]
    if len(cuts) < 2:
        far = max(range(n), key=lambda i: math.dist(soft[0], soft[i]))
        cuts = [0, far]
    out = []
    for a, b in zip(cuts, cuts[1:] + [cuts[0] + n]):
        out += simplify([soft[i % n] for i in range(a, b + 1)], 0.22)[:-1]
    # Walls are laid along stretches of half a metre and more: join the shorter ones.
    k = 0
    while k < len(out) and len(out) > 4:
        if math.dist(out[k], out[(k + 1) % len(out)]) < 0.8:
            drop = k if edge(out[(k + 1) % len(out)]) else (k + 1) % len(out)
            if not edge(out[drop]):
                out.pop(drop)
                continue
        k += 1
    return out


# ------------------------------------------------------------------ plans

class Plan:
    """A layout being made: its places (name, point, size) and the floor carved for them."""

    def __init__(self, size):
        self.floor = Floor(size)
        self.places = []      # (kind, x, y): kind room, cavern, dead_end, or a name of its own
        self.doors = []       # (x, y, yaw) of doorways, by the room after it


def joined(n, edges):
    group = list(range(n))

    def root(a):
        while group[a] != a:
            a = group[a]
        return a
    for a, b in edges:
        group[root(a)] = root(b)
    return len({root(a) for a in range(n)}) == 1


def tree_of(n, edges, rng):
    """A random spanning tree of the graph, as a set of its edges, or None if it is in parts."""
    group = list(range(n))

    def root(a):
        while group[a] != a:
            group[a] = group[group[a]]
            a = group[a]
        return a
    out = set()
    for a, b in rng.sample(edges, len(edges)):
        ra, rb = root(a), root(b)
        if ra != rb:
            group[ra] = rb
            out.add((a, b))
    return out if len(out) == n - 1 else None


def walk(n, edges, length, start):
    """How far each node is from `start` along the edges."""
    near = [[] for _ in range(n)]
    for e in edges:
        near[e[0]].append((e[1], length[e]))
        near[e[1]].append((e[0], length[e]))
    far = [math.inf] * n
    far[start] = 0
    heap = [(0, start)]
    while heap:
        d, a = heapq.heappop(heap)
        if d > far[a]:
            continue
        for b, l in near[a]:
            if d + l < far[b]:
                far[b] = d + l
                heapq.heappush(heap, (d + l, b))
    return far


def with_loops(n, tree, spare, length, start, goal, loops, rng):
    """The tree with `loops` more ways added: those that shorten the walk to the goal least and
    go furthest round."""
    edges = set(tree)
    whole = walk(n, edges, length, start)
    for _ in range(loops):
        best = None
        for e in rng.sample(spare, min(len(spare), 24)):
            if e in edges:
                continue
            round_ = walk(n, edges, length, e[0])[e[1]]
            if round_ < 30:
                continue
            after = walk(n, edges | {e}, length, start)
            kept = after[goal] / whole[goal] if goal is not None and whole[goal] else 1
            score = kept * 100 + min(round_, 90) * 0.2
            if kept > 0.7 and (best is None or score > best[0]):
                best = (score, e)
        if not best:
            break
        edges.add(best[1])
    return edges


def landed(p, size):
    """Whether a way in or down stands on the floor (a ladder, a stair), not in the map's edge."""
    return not {0, size} & set(p)


def cave(cfg, size, rng):
    """Winding tunnels between round caverns, rooms, and the bends where tunnels turn."""
    nodes = []     # [kind, x, y, r, polygon or None]
    fixed = [("way_in", cfg["way_in"])] + ([("way_down", cfg["way_down"])] if isinstance(cfg.get("way_down"), list) else []) + list(cfg.get("points", {}).items())
    for ch in cfg.get("chamber", []):
        poly = [tuple(p) for p in ch["outline"]]
        cx, cy = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)
        nodes.append(["chamber", cx, cy, max(math.dist((cx, cy), p) for p in poly), poly])
    chambers = len(nodes)
    held = {}      # nodes that stand in a chamber: joined to it alone
    for name, (x, y) in fixed:
        for c in range(chambers):
            poly = nodes[c][4]
            if inside(x, y, poly) or min(seg_dist(x, y, *a, *b) for a, b in zip(poly, poly[1:] + poly[:1])) < 1:
                held[len(nodes)] = c
        # A ladder or a stair needs a landing round it, a door in the edge only the tunnel.
        nodes.append([name, x, y, 3.0 if name in ("way_in", "way_down") and landed((x, y), size) else 2.0, None])
    bends = cfg.get("bends", round((size / 13) ** 2 * 0.5))
    wanted = [("cavern", 5.0, 7.5)] * cfg.get("caverns", 0) + [("room", 2.8, 3.8)] * cfg.get("rooms", 0) + [("bend", 1.6, 1.9)] * bends
    if cfg.get("way_down") is True:
        wanted.insert(cfg.get("caverns", 0), ("way_down", 3.0, 3.4))
    for kind, lo, hi in wanted:
        r = rng.uniform(lo, hi)
        pad = MARGIN + r
        if size <= 2 * pad:
            return None
        for _ in range(400):
            x, y = rng.uniform(pad, size - pad), rng.uniform(pad, size - pad)
            if all((math.dist((x, y), o[1:3]) > r + o[3] + ROCK + 1) if not o[4] else
                   not inside(x, y, o[4]) and min(seg_dist(x, y, *a, *b) for a, b in zip(o[4], o[4][1:] + o[4][:1])) > r + ROCK
                   for o in nodes):
                nodes.append([kind, x, y, r, None])
                break
        else:
            if kind != "bend":
                return None
    n = len(nodes)
    at = [(o[1], o[2]) for o in nodes]
    # Ways that pass no third place too close (so none cross, and rock stands between them).
    edges = []
    for a in range(n):
        for b in range(a + 1, n):
            if a in held or b in held:
                if held.get(a) == b or held.get(b) == a:
                    edges.append((a, b))
                continue
            mid, half = ((at[a][0] + at[b][0]) / 2, (at[a][1] + at[b][1]) / 2), math.dist(at[a], at[b]) / 2
            if any(c not in (a, b, *held) and (math.dist(at[c], mid) < half or seg_dist(*at[c], *at[a], *at[b]) < nodes[c][3] + ROCK * 0.8) for c in range(n)):
                continue
            edges.append((a, b))
    length = {e: math.dist(at[e[0]], at[e[1]]) * 1.12 for e in edges}
    start = chambers
    goal = next((i for i, o in enumerate(nodes) if o[0] == "way_down"), None)
    best = None
    for _ in range(150):
        t = tree_of(n, edges, rng)
        if t is None:
            return None
        far = walk(n, t, length, start)
        ends = [0] * n
        for a, b in t:
            ends[a] += 1
            ends[b] += 1
        # Long ways, rooms at the ends of theirs, and no two ways leaving a place side by side.
        tight = 0
        for i in range(n):
            turns = sorted(math.atan2(at[b if a == i else a][1] - at[i][1], at[b if a == i else a][0] - at[i][0]) for a, b in t if i in (a, b))
            tight += sum(1 for u, v in zip(turns, turns[1:] + [turns[0] + math.tau]) if len(turns) > 1 and v - u < math.radians(42))
        score = (far[goal] if goal is not None else max(far)) + 5 * sum(1 for i in range(n) if ends[i] == 1 and nodes[i][0] in ("room", "cavern")) - 25 * tight
        if best is None or score > best[0]:
            best = (score, t)
    ways = with_loops(n, best[1], [e for e in edges if e not in best[1]], length, start, goal, cfg.get("loops", max(1, round(n / 12))), rng)

    plan = Plan(size)
    lines = {}
    for a, b in sorted(ways):
        L = math.dist(at[a], at[b])
        steps = max(3, round(L / 2.5))
        ux, uy = (at[b][0] - at[a][0]) / L, (at[b][1] - at[a][1]) / L
        swing, phase, turns = min(2.2, L * 0.11) * rng.choice((-1, 1)), rng.uniform(-0.5, 0.5), rng.choice((1, 1, 2))
        pts = []
        for k in range(steps + 1):
            t = k / steps
            off = swing * math.sin(math.pi * t) * math.cos(turns * math.pi * t + phase) * 1.3 if 0 < k < steps else 0
            pts.append((at[a][0] + ux * L * t - uy * off, at[a][1] + uy * L * t + ux * off))
        lines[(a, b)] = pts
        plan.floor.tunnel(pts, [rng.uniform(1.4, 1.9) for _ in pts])
    # Two ways that share no place keep rock between them.
    for e, p in lines.items():
        for f, q in lines.items():
            if e < f and not set(e) & set(f) and min(math.dist(u, v) for u in p for v in q) < 4.6:
                return None
    ends = [sum(i in e for e in ways) for i in range(n)]
    for i, (kind, x, y, r, poly) in enumerate(nodes):
        if poly:
            plan.floor.polygon(poly)
            continue
        waves = [(k, rng.uniform(0, math.tau), rng.uniform(0.04, 0.1)) for k in (2, 3, 5)]
        plan.floor.disc(x, y, r, lambda a, w=waves: 1 + sum(m * math.sin(k * a + ph) for k, ph, m in w))
        if kind == "bend":
            if ends[i] == 1:
                plan.places.append(("dead_end", x, y))
        elif kind not in ("way_in",):
            plan.places.append((kind, x, y))
    mouth(plan.floor, cfg["way_in"], 2.0)
    return plan


def mouth(floor, at, half):
    """A way in on the map's edge: open right out to it, square, a few metres deep."""
    x, y = at
    size = floor.size
    if x in (0, size):
        floor.box(min(x, abs(x - 3)), y - half, max(x, abs(x - 3)), y + half)
    elif y in (0, size):
        floor.box(x - half, min(y, abs(y - 3)), x + half, max(y, abs(y - 3)))


def grid(cfg, size, rng, style):
    """Straight ways on a lattice: a mine's drifts, a sewer's passages."""
    half = 1.5 if style == "sewer" else 1.25
    spacing = cfg.get("spacing", 15 if style == "sewer" else 14)
    # On the half metre, or for a mine's drifts, two and a half metres wide, between: their sides
    # then lie on the grid.
    snap = lambda v: round(v * 2) / 2
    centre = snap if style == "sewer" else lambda v: math.floor(v * 2) / 2 + 0.25
    count = int((size - 2 * (MARGIN + 4)) // spacing) + 1
    if count < 2:
        return None
    lead = (size - (count - 1) * spacing) / 2
    jog = 0 if style == "sewer" else 1.5
    xs = [centre(lead + i * spacing + rng.uniform(-jog, jog)) for i in range(count)]
    ys = [centre(lead + i * spacing + rng.uniform(-jog, jog)) for i in range(count)]
    keep = [(i, j) for j in range(count) for i in range(count)]
    # A crossing here and there left as solid rock, so it is no chessboard.
    for gone in rng.sample(keep, round(len(keep) * (0.08 if style == "sewer" else 0.16))):
        rest = [k for k in keep if k != gone]
        ids = {k: i for i, k in enumerate(rest)}
        if joined(len(rest), [(ids[k], ids[o]) for k in rest for o in ((k[0] + 1, k[1]), (k[0], k[1] + 1)) if o in ids]):
            keep = rest
    ids = {k: i for i, k in enumerate(keep)}
    at = [(xs[i], ys[j]) for i, j in keep]
    edges = [(ids[k], ids[o]) for k in keep for o in ((k[0] + 1, k[1]), (k[0], k[1] + 1)) if o in ids]
    length = {e: math.dist(at[e[0]], at[e[1]]) for e in edges}
    n = len(keep)
    nearest = lambda p: min(range(n), key=lambda i: math.dist(at[i], p))
    start = nearest(cfg["way_in"])
    down = cfg.get("way_down")
    goal = nearest(down) if isinstance(down, list) else None
    best = None
    for _ in range(150):
        t = tree_of(n, edges, rng)
        far = walk(n, t, length, start)
        end = goal if goal is not None else max(range(n), key=lambda i: far[i])
        score = far[end] + rng.uniform(0, 5)
        if best is None or score > best[0]:
            best = (score, t, end, far)
    _, tree, end, far = best
    if down is None:
        end = None
    loops = cfg.get("loops", round(n / 5) if style == "sewer" else max(1, round(n / 12)))
    ways = with_loops(n, tree, [e for e in edges if e not in tree], length, start, end, loops, rng)
    ends = [sum(i in e for e in ways) for i in range(n)]

    plan = Plan(size)
    fl = plan.floor
    for a, b in ways:
        (ax, ay), (bx, by) = at[a], at[b]
        fl.box(min(ax, bx) - half, min(ay, by) - half, max(ax, bx) + half, max(ay, by) + half)
    taken = {start}

    def join(p):
        """A point given, squared up to the nearest way."""
        x, y = (v if v in (0, size) else centre(v) for v in p)
        cx, cy = at[nearest(p)]
        # Straight in from the map's edge first, then along.
        bx, by = (x, cy) if y in (0, size) else (cx, y)
        fl.box(min(x, bx) - half, min(y, by) - half, max(x, bx) + half, max(y, by) + half)
        fl.box(min(bx, cx) - half, min(by, cy) - half, max(bx, cx) + half, max(by, cy) + half)
    def landing(p, h):
        """Room to stand round a ladder, a stair or a well, and to pass it."""
        fl.box(snap(p[0] - h), snap(p[1] - h), snap(p[0] + h), snap(p[1] + h))
    join(cfg["way_in"])
    if landed(cfg["way_in"], size):
        landing(cfg["way_in"], 3)
    mouth(fl, cfg["way_in"], half)
    for name, p in cfg.get("points", {}).items():
        join(p)
        landing(p, 2.5)
        taken.add(nearest(p))
        plan.places.append((name, *p))
    if isinstance(down, list):
        join(down)
        landing(down, 3)
        plan.places.append(("way_down", *down))
        taken.add(goal)
    elif down:
        fl.box(at[end][0] - 3, at[end][1] - 3, at[end][0] + 3, at[end][1] + 3)
        plan.places.append(("way_down", *at[end]))
        taken.add(end)
    for ch in cfg.get("chamber", []):
        poly = [tuple(p) for p in ch["outline"]]
        fl.polygon(poly)
        join((snap(sum(p[0] for p in poly) / len(poly)), snap(sum(p[1] for p in poly) / len(poly))))

    def chamber(kind, options, h):
        options = [i for i in options if i not in taken]
        if not options:
            return False
        i = options[0]
        taken.add(i)
        w, d = h * rng.uniform(0.9, 1.1), h * rng.uniform(0.9, 1.1)
        fl.box(snap(at[i][0] - w), snap(at[i][1] - d), snap(at[i][0] + w), snap(at[i][1] + d))
        plan.places.append((kind, *at[i]))
        return True
    mixed = rng.sample(range(n), n)
    for _ in range(cfg.get("caverns", 0)):
        # The big ones where ways meet, well apart.
        big = [(p[1], p[2]) for p in plan.places if p[0] == "cavern"]
        if not chamber("cavern", sorted(mixed, key=lambda i: (any(math.dist(at[i], b) < spacing * 1.5 for b in big), -ends[i])), 5.0 if style == "sewer" else 4.6):
            return None
    if style == "mine":
        for _ in range(cfg.get("rooms", 0)):
            # At the ends of drifts first.
            if not chamber("room", sorted(mixed, key=lambda i: ends[i] != 1), rng.uniform(2.6, 3.4)):
                return None
    else:
        cells = [(i, j) for i in range(count - 1) for j in range(count - 1)]
        big = [(p[1], p[2]) for p in plan.places if p[0] == "cavern"]
        given = [cfg["way_in"], *cfg.get("points", {}).values(), *([down] if isinstance(down, list) else [])]
        placed = 0
        for i, j in rng.sample(cells, len(cells)):
            if placed == cfg.get("rooms", 0):
                break
            x0, x1, y0, y1 = xs[i], xs[i + 1], ys[j], ys[j + 1]
            if any(x0 - 1 < bx < x1 + 1 and y0 - 1 < by < y1 + 1 for bx, by in [*big, *given]):
                continue
            sides = []
            for a, b, side in (((i, j), (i + 1, j), "n"), ((i, j + 1), (i + 1, j + 1), "s"), ((i, j), (i, j + 1), "w"), ((i + 1, j), (i + 1, j + 1), "e")):
                if a in ids and b in ids and (ids[a], ids[b]) in ways:
                    sides.append(side)
            if not sides:
                continue
            side = rng.choice(sides)
            w, d = snap(rng.uniform(4.5, 6)) / 2, snap(rng.uniform(4.5, 6)) / 2
            # In the middle of a metre, as paths are found from metre to metre.
            cx, cy = math.floor((x0 + x1) / 2) + 0.5, math.floor((y0 + y1) / 2) + 0.5
            fl.box(snap(cx - w), snap(cy - d), snap(cx + w), snap(cy + d))
            # A doorway two metres wide between them, and the door in the middle of it.
            if side in "ns":
                edge = y0 + half if side == "n" else y1 - half
                lip = snap(cy - d) if side == "n" else snap(cy + d)
                fl.box(cx - 1, min(edge, lip) - 0.01, cx + 1, max(edge, lip) + 0.01)
                plan.doors.append((cx, (edge + lip) / 2, 0))
            else:
                edge = x0 + half if side == "w" else x1 - half
                lip = snap(cx - w) if side == "w" else snap(cx + w)
                fl.box(min(edge, lip) - 0.01, cy - 1, max(edge, lip) + 0.01, cy + 1)
                plan.doors.append(((edge + lip) / 2, cy, 90))
            plan.places.append(("room", cx, cy))
            placed += 1
        if placed < cfg.get("rooms", 0):
            return None
    for i in range(n):
        if ends[i] == 1 and i not in taken:
            plan.places.append(("dead_end", *at[i]))
    return plan


# ------------------------------------------------------------------ checking

def walks(size, outline, holes, start, narrowest=NARROWEST):
    """How far it is to walk from `start` to every half metre of the floor by ways at least
    `narrowest` wide: a function of a point (None where it can't be reached)."""
    n = round(size / CELL) + 1
    rings = [outline, *holes]
    clear = bytearray(n * n)
    for j in range(n):
        y = j * CELL + 1e-6
        xs = sorted((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]
                    for ring in rings for a, b in zip(ring, ring[1:] + ring[:1]) if (a[1] > y) != (b[1] > y))
        for x0, x1 in zip(xs[::2], xs[1::2]):
            for i in range(max(0, math.ceil(x0 / CELL)), min(n, math.floor(x1 / CELL) + 1)):
                clear[j * n + i] = 1
    r = narrowest / 2 - 0.02
    for ring in rings:
        for a, b in zip(ring, ring[1:] + ring[:1]):
            if any(a[k] == b[k] and a[k] in (0, size) for k in (0, 1)):
                continue   # the way out: open
            for j in range(max(0, math.floor((min(a[1], b[1]) - r) / CELL)), min(n, math.ceil((max(a[1], b[1]) + r) / CELL) + 1)):
                for i in range(max(0, math.floor((min(a[0], b[0]) - r) / CELL)), min(n, math.ceil((max(a[0], b[0]) + r) / CELL) + 1)):
                    if clear[j * n + i] and seg_dist(i * CELL, j * CELL, *a, *b) < r:
                        clear[j * n + i] = 0

    def near(p, reach=1.5):
        best = None
        for j in range(max(0, math.floor((p[1] - reach) / CELL)), min(n, math.ceil((p[1] + reach) / CELL) + 1)):
            for i in range(max(0, math.floor((p[0] - reach) / CELL)), min(n, math.ceil((p[0] + reach) / CELL) + 1)):
                d = math.dist((i * CELL, j * CELL), p)
                if clear[j * n + i] and d <= reach and (best is None or d < best[0]):
                    best = (d, j * n + i)
        return best and best[1]
    s = near(start)
    far = {}
    if s is not None:
        far[s] = 0.0
        heap = [(0.0, s)]
        steps = [(dx, dy, math.hypot(dx, dy) * CELL) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
        while heap:
            d, k = heapq.heappop(heap)
            if d > far[k]:
                continue
            i, j = k % n, k // n
            for dx, dy, l in steps:
                a, b = i + dx, j + dy
                if 0 <= a < n and 0 <= b < n and clear[b * n + a] and d + l < far.get(b * n + a, math.inf):
                    far[b * n + a] = d + l
                    heapq.heappush(heap, (d + l, b * n + a))
    return lambda p: (lambda k: None if k is None else far.get(k))(near(p))


# ------------------------------------------------------------------ one map

def layout(cfg, size, seed):
    """The best of a few layouts: (score, outline, holes, places with their walk, doors)."""
    style = cfg.get("style", "cave")
    best = None
    made = 0
    for t in range(TRIES):
        rng = random.Random(f"{seed}:{t}")
        plan = cave(cfg, size, rng) if style == "cave" else grid(cfg, size, rng, style)
        if plan is None:
            continue
        plan.floor.tidy()
        rings = plan.floor.rings()
        rings.sort(key=lambda r: -abs(area(r)))
        shape = (lambda r: rounded(r, size)) if style == "cave" else corners
        outline, holes = shape(rings[0]), []
        parts = False
        for r in rings[1:]:
            if area(r) * area(rings[0]) > 0:
                parts = True       # a second piece of floor
            else:
                holes.append(shape(r))
        if parts:
            continue
        far = walks(size, outline, holes, cfg["way_in"])
        places = [(kind, x, y, far((x, y))) for kind, x, y in plan.places]
        if any(p[3] is None for p in places):
            continue
        down = next((p[3] for p in places if p[0] == "way_down"), None)
        score = (down if down is not None else max((p[3] for p in places), default=0)) + 6 * sum(p[0] == "dead_end" for p in places)
        if best is None or score > best[0]:
            best = (score, outline, holes, places, plan.doors)
        made += 1
        if made >= (8 if size > 60 else 14):
            break
    return best


def read(map_id):
    path = MAPS / f"{map_id}.toml"
    if not path.exists():
        sys.exit(f"no map {path}")
    text = path.read_text()
    return path, text, tomllib.loads(text)


def problems(map_id, src):
    cfg = src.get("layout")
    if not cfg:
        return [f"{map_id}: no [layout] table"]
    out = []
    known = {"style", "seed", "rooms", "caverns", "way_in", "way_down", "points", "bends", "loops", "spacing", "door", "chamber"}
    out += [f"{map_id}: [layout] has no {k!r}" for k in cfg if k not in known]
    if cfg.get("style", "cave") not in STYLES:
        out.append(f"{map_id}: style must be one of {', '.join(STYLES)}")
    if not isinstance(cfg.get("way_in"), list):
        out.append(f"{map_id}: [layout] needs way_in = [x, y]")
    if not src.get("interior"):
        out.append(f"{map_id}: not an interior")
    return out


def named(places):
    """The places with their names: numbered, nearest the way in first."""
    count = {}
    out = []
    for kind, x, y, far in sorted(places, key=lambda p: p[3]):
        if kind in ("room", "cavern", "dead_end"):
            count[kind] = count.get(kind, 0) + 1
            kind = f"{kind}_{count[kind]}"
        out.append((kind, x, y, far))
    return out


def num(v):
    return f"{round(v * 100) / 100:g}"


def section(cfg, made):
    _, outline, holes, places, doors = made
    ring = lambda r: "[" + ", ".join(f"[{num(x)}, {num(y)}]" for x, y in r) + "]"
    lines = [BEGIN, f"outline = {ring(outline)}"]
    for h in holes:
        lines += ["", "[[hole]]", f"outline = {ring(h)}"]
    for name, x, y, far in named(places):
        lines += ["", f"[[spot]]                        # {round(far)} m to walk from the way in", f'name = "{name}"', f"at = [{num(x)}, {num(y)}]"]
    if cfg.get("door"):
        for k, (x, y, yaw) in enumerate(doors, 1):
            lines += ["", "[[place]]", f'id = "door_{k}"', f'asset = "{cfg["door"]}"', f"at = [{num(x)}, {num(y)}]", f"yaw = {yaw}", 'state = "shut"']
    return "\n".join([*lines, END, ""])


def put(text, body):
    """The map's text with the section in it: in place of the last one, or before the first
    table (the outline is one of the map's own keys)."""
    if BEGIN in text:
        a, b = text.index(BEGIN), text.index(END) + len(END) + 1
        return text[:a] + body + text[b:]
    first = re.search(r"^\[", text, re.M)
    if not first:
        return text.rstrip("\n") + "\n\n" + body
    head = text[:first.start()]
    # The comments right above the first table stay with it.
    keep = re.search(r"(?:^#[^\n]*\n)*\Z", head, re.M).start()
    return text[:keep] + body + "\n" + text[keep:]


def report(map_id, src):
    """Checks a map as its file has it, and prints the walks. Returns its errors."""
    outline = [tuple(p) for p in src.get("outline", [])]
    if not outline:
        return [f"{map_id}: not laid out yet (write it)"]
    holes = [[tuple(p) for p in h["outline"]] for h in src.get("hole", [])]
    cfg = src["layout"]
    far = walks(src["size"], outline, holes, cfg["way_in"])
    errors, told = [], []
    spots = [(s["name"], s["at"]) for s in src.get("spot", [])]
    things = [(p.get("id", p["asset"]), p["at"]) for p in src.get("place", []) if p.get("loot") or p.get("door")]
    foes = [(f"spawn {s['kind']}", s["at"]) for s in src.get("spawn", [])]
    for name, at in spots + things + foes:
        d = far(at)
        if d is None:
            errors.append(f"{map_id}: {name} at {at} can't be reached from the way in by ways {NARROWEST} m wide")
        elif not name.startswith("spawn"):
            told.append(f"{name} {round(d)}")
    floor = abs(area(outline)) - sum(abs(area(h)) for h in holes)
    print(f"{map_id}: {src['size']} m, {round(floor)} m² of floor, {len(holes)} pillars; metres to walk from the way in: {', '.join(told)}")
    down = next((at for name, at in spots if name == "way_down"), None)
    if down and far(down):
        print(f"  the way down: {round(far(down))} m to walk, {round(math.dist(cfg['way_in'], down))} m as the crow flies")
    return errors


def main(args):
    if not args or args[0] not in ("write", "seeds", "check"):
        sys.exit(__doc__.split("\n\n")[1])
    mode, rest = args[0], args[1:]
    if mode == "check":
        ids = rest or [p.stem for p in sorted(MAPS.glob("int_*.toml")) if re.search(r"^\[layout\]", p.read_text(), re.M)]
        errors = []
        for i in ids:
            src = read(i)[2]
            errors += problems(i, src) or report(i, src)
    else:
        seed = None
        if "--seed" in rest:
            k = rest.index("--seed")
            seed = int(rest[k + 1])
            del rest[k:k + 2]
        if not rest:
            sys.exit("which map?")
        path, text, src = read(rest[0])
        errors = problems(rest[0], src)
        if errors:
            sys.exit("\n".join(errors))
        cfg, size = src["layout"], src["size"]
        if mode == "seeds":
            found = []
            for s in range(1, int(rest[1] if len(rest) > 1 else 20) + 1):
                made = layout(cfg, size, s)
                if made:
                    down = next((p[3] for p in made[3] if p[0] == "way_down"), None)
                    found.append((made[0], s, down, len(made[2]), sum(p[0] == "dead_end" for p in made[3])))
            for score, s, down, pillars, dead in sorted(found, reverse=True)[:8]:
                print(f"seed {s}: {f'{round(down)} m to the way down, ' if down else ''}{pillars} pillars, {dead} dead ends")
            return
        made = layout(cfg, size, seed if seed is not None else cfg.get("seed", 1))
        if not made:
            sys.exit(f"{rest[0]}: no layout fits: fewer rooms, caverns or bends, a bigger map, or another seed")
        if seed is not None:
            head, table = re.split(r"^\[layout\]", text, maxsplit=1, flags=re.M)  # not the marker's comment
            stop = re.search(r"^\[", table, re.M)
            body, tail = (table[:stop.start()], table[stop.start():]) if stop else (table, "")
            body = re.sub(r"^seed = \d+", f"seed = {seed}", body, flags=re.M) if re.search(r"^seed = ", body, re.M) else f"\nseed = {seed}" + body
            text = f"{head}[layout]{body}{tail}"
        path.write_text(put(text, section(cfg, made)))
        errors = report(rest[0], read(rest[0])[2])
    if errors:
        sys.exit("\n".join(errors))


if __name__ == "__main__":
    main(sys.argv[1:])
