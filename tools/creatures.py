"""Creatures in the world: places the spawns listed in maps/creatures.toml in their maps.

    python3 tools/creatures.py check [map ...]   # list problems (tiers, no ground for a habitat)
    python3 tools/creatures.py write [map ...]   # rewrite the maps' spawns

For each map listed there it finds a spot for every spawn: exactly `at`, or the open ground of
its habitat (`in` an area or swamp, `near` water, the sea or a road), and writes the spawns
as the map's last section, "# ---- Creatures ...". It replaces every [[spawn]] in the map that
is not a person (people's spawns, and maps not listed, are left alone). The ground is read
from the compiled maps (public/assets/maps/<id>.json, from npm run maps): water, mountains,
roads and solid props; habitats come from the map files' [[area]] comments and swamp names.
Places are picked from a seed per map, so a rewrite puts things back where they were unless
the plan or the map changed. Run npm run maps afterwards and look for spawn warnings.
"""
import json, math, os, random, re, sys, tomllib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLAN = tomllib.load(open(f"{ROOT}/maps/creatures.toml", "rb"))
ORDER = ["safe", "moderate", "hard", "hardest"]
TIER = {k: t for t in ORDER for k in PLAN["tiers"][t]}
HEADER = "# ---- Creatures (written by tools/creatures.py from maps/creatures.toml) "
EDGE = 8.0            # keep this far inside the map
WATER_GAP = 2.5       # dry ground at least this far from water
MASSIF_GAP = 3.0      # and from mountains
PROP_GAP = 0.6        # beyond a solid prop's radius (trunks, rocks)
HOSTILE_ROAD = 5.0    # monsters keep this far off roads unless they want them
HOSTILE_HOUSE = 35.0  # and this far from buildings
HOSTILE_START = 30.0  # and from the map's start


def landscape_solids():
    """Solid asset ids: (radius, is_building)."""
    idx = json.load(open(f"{ROOT}/public/assets/landscape/index.json"))
    out = {}
    for atlas in idx["atlases"]:
        for aid, a in json.load(open(f"{ROOT}/public/assets/landscape/{atlas}"))["assets"].items():
            if a.get("decor") or a.get("deck"):
                continue
            st = a.get("structure")
            if st:
                fx, fy = st["footprint"]
                out[aid] = (math.hypot(fx, fy) / 2, not st.get("circles"))
            elif a.get("collision_box"):
                bx, by = a["collision_box"]
                out[aid] = (math.hypot(bx, by) / 2, False)
            elif a.get("collision_radius"):
                out[aid] = (a["collision_radius"], False)
    return out


SOLIDS = None


def inside(px, py, poly):
    c = False
    n = len(poly)
    for i in range(n):
        (ax, ay), (bx, by) = poly[i], poly[(i + 1) % n]
        if (ay > py) != (by > py) and px < ax + (bx - ax) * (py - ay) / (by - ay):
            c = not c
    return c


def seg_dist(px, py, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0.0, min(1.0, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy or 1)))
    return math.hypot(px - a[0] - t * dx, py - a[1] - t * dy)


def line_dist(px, py, pts, closed=False):
    pairs = list(zip(pts, pts[1:])) + ([(pts[-1], pts[0])] if closed else [])
    return min((seg_dist(px, py, a, b) for a, b in pairs), default=1e9)


def fill(poly, n):
    """The cells (index y * n + x) whose centres lie inside a polygon, by scanlines."""
    out = []
    m = len(poly)
    for y in range(n):
        cy = y + 0.5
        xs = []
        for i in range(m):
            (ax, ay), (bx, by) = poly[i], poly[(i + 1) % m]
            if (ay > cy) != (by > cy):
                xs.append(ax + (bx - ax) * (cy - ay) / (by - ay))
        xs.sort()
        for a, b in zip(xs[::2], xs[1::2]):
            for x in range(max(0, math.ceil(a - 0.5)), min(n, math.floor(b - 0.5) + 1)):
                out.append(y * n + x)
    return out


def stamp(mask, pts, r, n, closed=False):
    """Marks the cells within r of a polyline."""
    pairs = list(zip(pts, pts[1:])) + ([(pts[-1], pts[0])] if closed and len(pts) > 2 else [])
    for a, b in pairs:
        x0, x1 = max(0, int(min(a[0], b[0]) - r)), min(n - 1, int(max(a[0], b[0]) + r) + 1)
        y0, y1 = max(0, int(min(a[1], b[1]) - r)), min(n - 1, int(max(a[1], b[1]) + r) + 1)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if not mask[y * n + x] and seg_dist(x + 0.5, y + 0.5, a, b) <= r:
                    mask[y * n + x] = 1


class Ground:
    """What a map's ground is like, for placing things on it: masks on a 1 m grid."""

    def __init__(self, mid):
        global SOLIDS
        SOLIDS = SOLIDS or landscape_solids()
        self.mid = mid
        d = json.load(open(f"{ROOT}/public/assets/maps/{mid}.json"))
        n = self.n = self.size = d["size"]
        self.start = d["start"]
        new = lambda: bytearray(n * n)
        # Water: in it, within the gap of it, and within reach of it (for "near water").
        wet, gap, reach, sea_gap, sea_reach = new(), new(), new(), new(), new()
        for lake in d["lakes"]:
            poly = lake["outline"]
            is_sea = any(px < -5 or py < -5 or px > n + 5 or py > n + 5 for px, py in poly)
            for k in fill(poly, n):
                wet[k] = 1
            stamp(gap, poly, WATER_GAP, n, True)
            stamp(reach, poly, 8, n, True)
            if is_sea:
                stamp(sea_gap, poly, WATER_GAP, n, True)
                stamp(sea_reach, poly, 10, n, True)
        for r in d["rivers"]:
            w = max(r["widths"]) / 2
            stamp(wet, r["points"], w, n)
            stamp(gap, r["points"], w + WATER_GAP, n)
            stamp(reach, r["points"], w + 8, n)
        self.swamp = new()
        for sw in d["swamps"]:
            for k in fill(sw["outline"], n):
                self.swamp[k] = 1
        blocked = new()
        for a in d["areas"]:
            if a.get("impassable"):
                for k in fill(a["outline"], n):
                    blocked[k] = 1
                stamp(blocked, a["outline"], MASSIF_GAP, n, True)
        # A rockfall: its core (up to about 1.7 times half its width either side of its line)
        # and the gap beyond it.
        for f in d.get("rockfalls", []):
            stamp(blocked, f["points"], f["width"] * 0.85 + MASSIF_GAP, n)
        self.houses = []
        assets, p = d["propAssets"], d["props"]
        for i in range(0, len(p), 4):
            sol = SOLIDS.get(assets[p[i]])
            if not sol:
                continue
            x, y, r = p[i + 2], p[i + 3], sol[0] + PROP_GAP
            if sol[1]:
                self.houses.append((x, y))
            for cy in range(max(0, int(y - r)), min(n, int(y + r) + 1)):
                for cx in range(max(0, int(x - r)), min(n, int(x + r) + 1)):
                    if math.hypot(cx + 0.5 - x, cy + 0.5 - y) <= r:
                        blocked[cy * n + cx] = 1
        self.road_near, self.road_close, self.road_hostile = new(), new(), new()
        for r in d["roads"]:
            stamp(self.road_near, r["points"], r["width"] / 2 + 14, n)
            stamp(self.road_close, r["points"], r["width"] / 2 + 4, n)
            stamp(self.road_hostile, r["points"], r["width"] / 2 + HOSTILE_ROAD, n)
        e = int(EDGE)
        self.dry = new()
        for y in range(e, n - e):
            for x in range(e, n - e):
                k = y * n + x
                if not (wet[k] or gap[k] or blocked[k]):
                    self.dry[k] = 1
        self.near_water = bytearray(1 if reach[k] and not gap[k] and not wet[k] else 0 for k in range(n * n))
        self.near_sea = bytearray(1 if sea_reach[k] and not sea_gap[k] and not wet[k] else 0 for k in range(n * n))
        # Habitats by name, from the map file: areas by their comment, swamps by their name.
        text = open(f"{ROOT}/maps/{mid}.toml").read()
        self.habitats = []   # (label, outline, is_swamp)
        for block in re.split(r"\n(?=\[\[)", text):
            head = block.split("\n", 1)[0]
            if head.startswith("[[area]]") or head.startswith("[[swamp]]"):
                swamp = head.startswith("[[swamp]]")
                src = tomllib.loads(block.replace(head, "[x]", 1))
                body = src["x"]
                label = (head.split("#", 1)[1].strip() if "#" in head else "") + " " + body.get("name", "")
                self.habitats.append((label.lower(), body["outline"], swamp))
        self._habitat = {}

    def habitat(self, name):
        """Cells inside the areas or swamps whose label contains the name, and whether any is
        a swamp (None if there are none)."""
        if name not in self._habitat:
            found = [(poly, sw) for label, poly, sw in self.habitats if name.lower() in label]
            if not found:
                self._habitat[name] = None
            else:
                mask = bytearray(self.n * self.n)
                for poly, _ in found:
                    for k in fill(poly, self.n):
                        mask[k] = 1
                self._habitat[name] = (mask, any(sw for _, sw in found))
        return self._habitat[name]


WETLAND = {"mire_toad", "wisp", "cave_bat", "duck", "river_otter", "heron", "beaver", "giant_leech", "bog_lurker"}


def place(g, sp, rng, placed, hostile):
    """A spot for a spawn: (x, y) or an error."""
    want_in, near = sp.get("in"), sp.get("near")
    hab = g.habitat(want_in) if want_in else None
    if want_in and hab is None:
        return None, f"no area or swamp called {want_in!r}"
    mask = hab[0] if hab else None
    swampy = sp["kind"] in WETLAND or bool(hab and hab[1])
    n = g.n
    cells = []
    for k in range(n * n):
        if not g.dry[k] or (mask is not None and not mask[k]):
            continue
        if g.swamp[k] and not swampy:
            continue
        if near == "water" and not g.near_water[k]:
            continue
        if near == "sea" and not g.near_sea[k]:
            continue
        if near == "road" and not (g.road_near[k] and not g.road_close[k]):
            continue
        if hostile and near != "road" and g.road_hostile[k]:
            continue
        x, y = k % n + 0.5, k // n + 0.5
        if hostile:
            if math.hypot(x - g.start[0], y - g.start[1]) < HOSTILE_START:
                continue
            if any(abs(x - hx) < HOSTILE_HOUSE and math.hypot(x - hx, y - hy) < HOSTILE_HOUSE for hx, hy in g.houses):
                continue
        cells.append((x, y))
    if not cells:
        return None, f"no clear ground for {sp['kind']}" + (f" in {want_in!r}" if want_in else "") + (f" near {near}" if near else "")
    cands = rng.sample(cells, min(160, len(cells)))
    # Spread out: the candidate farthest from what is already placed, give or take.
    def score(c):
        return min((math.hypot(c[0] - p[0], c[1] - p[1]) for p in placed), default=100) + rng.uniform(0, 6)
    best = max(cands, key=score)
    return (round(best[0] + rng.uniform(-0.4, 0.4), 1), round(best[1] + rng.uniform(-0.4, 0.4), 1)), None


def plan_map(mid):
    """The spawns for a map, placed, and any problems."""
    spec = PLAN["map"][mid]
    tier = spec["tier"]
    problems, out, packs, placed = [], [], {}, []
    rng = random.Random(f"creatures:{mid}")
    g = None
    for i, sp in enumerate(spec.get("spawn", [])):
        kind = sp["kind"]
        kt = TIER.get(kind)
        # A spawn in one of the map's zones (an area by its comment) may be of the zone's tier.
        allowed = tier
        for zone, zt in spec.get("zones", {}).items():
            if sp.get("in") and (zone.lower() in sp["in"].lower() or sp["in"].lower() in zone.lower()):
                allowed = max(allowed, zt, key=ORDER.index)
        if kt is None:
            problems.append(f"{mid}: {kind} has no tier in [tiers]")
        elif ORDER.index(kt) > ORDER.index(allowed) and not sp.get("exception"):
            where = f"{tier}" + (f", {allowed} in its zone" if allowed != tier else "")
            problems.append(f"{mid} ({where}): {kind} is {kt}; move it, or give an exception")
        hostile = kt not in (None, "safe")
        pack = sp.get("pack")
        if "at" in sp:
            at = tuple(sp["at"])
        elif pack and pack in packs:
            at = packs[pack]
        else:
            g = g or Ground(mid)
            at, err = place(g, sp, rng, placed, hostile)
            if err:
                problems.append(f"{mid}: spawn {i} ({kind}): {err}")
                continue
        if pack:
            packs.setdefault(pack, at)
        placed.append(at)
        out.append({**sp, "at": at})
    return out, problems


def fmt(v):
    return f"{v:g}" if isinstance(v, float) else str(v)


def spawn_toml(s):
    note = s.get("note")
    lines = ["[[spawn]]" + (" " * 23 + "# " + note if note else "")]
    lines.append(f'kind = "{s["kind"]}"')
    if s.get("count", 1) != 1:
        lines.append(f"count = {s['count']}")
    lines.append(f"at = [{fmt(s['at'][0])}, {fmt(s['at'][1])}]")
    lines.append(f"spread = {fmt(float(s.get('spread', 3 if s.get('count', 1) > 1 else 1)))}")
    if "wander" in s:
        lines.append(f"wander = {fmt(s['wander'])}")
    for key in ("pack", "den", "variant", "active"):
        if s.get(key):
            lines.append(f'{key} = "{s[key]}"')
    if s.get("vanishes"):
        lines.append("vanishes = true")
    return "\n".join(lines)


def rewrite(mid, spawns):
    path = f"{ROOT}/maps/{mid}.toml"
    text = open(path).read()
    if HEADER in text:
        text = text[: text.index(HEADER)].rstrip() + "\n"
    parts = re.split(r"\n(?=\[\[|\[edges\]|# ----)", text)
    keep = []
    for b in parts:
        if b.startswith("[[spawn]]") and not re.search(r"^person\s*=", b, re.M):
            # Keep comment lines that trail the block (they head what follows), dropping the
            # spawn's own lines and the old spawn section notes.
            tail = []
            for line in reversed(b.split("\n")):
                if line.startswith("#") or not line.strip():
                    tail.append(line)
                else:
                    break
            tail = [l for l in reversed(tail) if not re.match(r"# (-+ phase \d+ foes|Neutral animals|hurt\); see AnimalDef|The web hollow)", l)]
            if any(l.strip() for l in tail):
                keep.append("\n".join(tail).strip("\n") + "\n")
            continue
        keep.append(b.rstrip("\n") + "\n")
    body = "\n".join(keep).rstrip() + "\n"
    body = re.sub(r"\n{3,}", "\n\n", body)
    section = HEADER + "-" * max(4, 96 - len(HEADER)) + "\n"
    spec = PLAN["map"][mid]
    zones = "".join(f"; {t} in {z}" for z, t in spec.get("zones", {}).items())
    section += f"# What lives here, by danger (tier {spec['tier']}{zones}). Change maps/creatures.toml, not this.\n\n"
    section += "\n\n".join(spawn_toml(s) for s in spawns) + "\n"
    open(path, "w").write(body + "\n" + section)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "check"
    names = sys.argv[2:] or list(PLAN["map"])
    bad = 0
    for mid in names:
        if mid not in PLAN["map"]:
            print(f"{mid}: not in maps/creatures.toml")
            bad += 1
            continue
        spawns, problems = plan_map(mid)
        n = sum(s.get("count", 1) for s in spawns)
        print(f"{mid}: {len(spawns)} spawns, {n} creatures" + (f", {len(problems)} problems" if problems else ""))
        for p in problems:
            print("   ", p)
        bad += len(problems)
        if cmd == "write" and not problems:
            rewrite(mid, spawns)
    sys.exit(1 if bad else 0)
