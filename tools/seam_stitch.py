#!/usr/bin/env python3
"""Make neighbouring maps' shapes agree where they meet.

A lake, swamp or ground area that crosses a shared edge is drawn in both maps' TOML, each with
its own points, so the shores and area edges meet a metre or two apart and the seam shows (the
compiler's seam check reports them: docs/design/continuous_world.md, 11.2). This tool pairs
each such shape with its counterpart across the edge (lakes and swamps by name, areas by
ground and impassable) and splices them: each map keeps its own outline on its own
side, and takes its neighbour's over a strip STRIP metres deep past the edge. Both maps then
draw the same points either side of the seam, so their fields agree there.

Then, for shapes with no counterpart:
  - a ground area that reaches into a neighbour whose ground there is its plain default ground
    is trimmed back from the edge (TRIM metres, TRIM_RANGE for an impassable range, so the
    painter's ragged edge noise does not carry it to the seam either);
  - a hill whose relief reaches past an edge is drawn in the neighbour too.

Only the `outline = [...]` line of each shape is rewritten, and hills are added as new
[[hill]] blocks; comments and everything else stay. Anything left over is listed, to be fixed
by hand.

Needs shapely (pip install shapely). Run from the repository root:
    python tools/seam_stitch.py            # report what would change
    python tools/seam_stitch.py --write    # rewrite maps/*.toml
Then `npm run maps` and look at output/maps/seams/.
"""

import re
import sys
import tomllib
from pathlib import Path

from shapely.geometry import MultiPolygon, Polygon, box
from shapely.ops import unary_union
from shapely.validation import make_valid

MAPS = Path(__file__).resolve().parent.parent / "maps"
# How far past the edge a map takes its neighbour's outline, metres: more than any field
# reaches across (water distance, depth, area noise), so the seam sees the same shapes.
STRIP = 40
KINDS = ("lake", "swamp", "area")
# How far past the edge an area takes its neighbour's ground, metres. An area's field covers
# only its map, so all that its outline past the edge decides is the samples on the edge line
# (where the painter's ragged-edge lookups stop): a little past it is enough.
AREA_STRIP = 3
# How far an unmatched area is trimmed back from a neighbour's edge, metres.
TRIM = 8
TRIM_RANGE = 16


def load():
    world = tomllib.loads((MAPS / "world.toml").read_text())
    maps = {}
    for mid, w in world["maps"].items():
        path = MAPS / f"{mid}.toml"
        src = tomllib.loads(path.read_text())
        maps[mid] = {"id": mid, "path": path, "text": path.read_text(), "origin": tuple(w["origin"]), "size": src["size"], "src": src}
    return maps


def square(m, grow=0.0):
    ox, oy = m["origin"]
    return box(ox - grow, oy - grow, ox + m["size"] + grow, oy + m["size"] + grow)


def key(kind, f):
    # Areas pair by what they paint and block, not by what grows in them: a pine wood may run
    # on as a mixed wood, and each map scatters only on its own ground anyway.
    if kind == "area":
        return (kind, f.get("ground"), bool(f.get("impassable")), f.get("scatter"))
    return (kind, f.get("name"))


def same(a, b):
    """Do two shapes pair across a seam (areas by ground and impassable alone)?"""
    return a["key"][:3] == b["key"][:3] if a["kind"] == "area" else a["key"] == b["key"]


def shapes(m):
    """Every lake, swamp and ground area of a map, as world polygons."""
    out = []
    ox, oy = m["origin"]
    for kind in KINDS:
        for i, f in enumerate(m["src"].get(kind, [])):
            if kind == "area" and not (f.get("ground") or f.get("impassable")):
                continue
            poly = make_valid(Polygon([(x + ox, y + oy) for x, y in f["outline"]]))
            out.append({"kind": kind, "index": i, "key": key(kind, f), "poly": poly, "was": poly, "depth": f.get("depth"), "changed": False})
    return out


# The compiler's world noise (src/noise.ts), for the sea strip along a sea rim.
WORLD_SEED = 7331  # src/mapdata.ts
EDGE_ORDER = ["ne", "se", "sw", "nw"]  # EDGES in src/mapdata.ts
BAND = 16


def _imul(a, b):
    r = (a * b) & 0xFFFFFFFF
    return r - (1 << 32) if r >= 1 << 31 else r


def hash2(x, y, seed):
    h = (_imul(x, 374761393) + _imul(y, 668265263) + _imul(seed, -2048144777)) & 0xFFFFFFFF
    h = _imul(h ^ (h >> 13), 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFFFFFF) / 4294967296


def value_noise(x, y, seed):
    import math

    xi, yi = math.floor(x), math.floor(y)
    sm = lambda t: t * t * (3 - 2 * t)
    tx, ty = sm(x - xi), sm(y - yi)
    a, b = hash2(xi, yi, seed), hash2(xi + 1, yi, seed)
    c, d = hash2(xi, yi + 1, seed), hash2(xi + 1, yi + 1, seed)
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty


def from_edge(edge, inward, along, size):
    return {"nw": (inward, along), "se": (size - inward, along), "ne": (along, inward), "sw": (along, size - inward)}[edge]


def rim_sea(m):
    """The strip of sea the compiler lays along a map's rim edges with border = "sea"
    (seaStrip in tools/compile.ts, the same world noise), as world polygons. It is part of that
    map's sea, though no outline in its TOML draws it."""
    n = m["size"]
    ox, oy = m["origin"]
    out = []
    for edge, e in (m["src"].get("edges") or {}).items():
        if e.get("border") != "sea":
            continue
        shore = []
        for along in range(-20, n + 21, 4):
            world = along + (ox if edge in ("ne", "sw") else oy)
            depth = BAND * 0.75 + (value_noise(world / 14, EDGE_ORDER.index(edge) * 7, WORLD_SEED + 90) - 0.5) * 8
            shore.append(from_edge(edge, depth, along, n))
        ring = shore + [from_edge(edge, -30, n + 20, n), from_edge(edge, -30, -20, n)]
        out.append(make_valid(Polygon([(x + ox, y + oy) for x, y in ring])))
    return out


def shared(a, b):
    """The stretch of edge two maps share, as a line, or None."""
    inter = square(a).intersection(square(b))
    return inter if inter.length > 1 and inter.area < 1e-6 else None


def largest(g):
    if isinstance(g, Polygon):
        return g
    if isinstance(g, MultiPolygon):
        return max(g.geoms, key=lambda p: p.area)
    polys = [p for p in getattr(g, "geoms", []) if isinstance(p, Polygon)]
    return max(polys, key=lambda p: p.area) if polys else None


def clean(poly):
    """A polygon without the spikes and slivers that splicing along a line can leave (closed by
    5 cm and opened again), simplified, and valid; or None."""
    g = make_valid(poly).buffer(0.05, join_style="mitre").buffer(-0.05, join_style="mitre")
    p = largest(make_valid(g))
    if p is None:
        return None
    # Rounded here as the TOML will hold it, so what is compared is what is written; rounding
    # can fold a sliver over, so it is made valid again until it holds.
    for _ in range(4):
        p = Polygon([(round(x, 1), round(y, 1)) for x, y in Polygon(p.exterior).simplify(0.05).exterior.coords])
        if p.is_valid and not p.is_empty:
            return p
        p = largest(make_valid(p))
        if p is None:
            return None
    return None


def splice(own, other, theirs):
    """`own` with `other`'s outline over `theirs` (the neighbour's strip)."""
    merged = make_valid(own.difference(theirs).union(other.intersection(theirs)))
    poly = largest(merged)
    if poly is None:
        return None, "nothing left"
    lost = merged.area - poly.area
    if lost > 1:
        return None, f"splits into pieces ({lost:.0f} m² apart)"
    poly = clean(poly)
    return (poly, None) if poly is not None else (None, "nothing left")


def ground_at(m, feats, x, y):
    """The ground at a world point by a map's areas alone (the last area over it wins)."""
    from shapely.geometry import Point

    pt = Point(x, y)
    for f in reversed(feats):
        if f["kind"] == "area" and f["key"][1] and f["poly"].contains(pt):
            return f["key"][1], f
    return m["src"].get("default_ground", "grass"), None


def hill_blocks(m):
    """Every hill of a map, world centre and its TOML numbers."""
    ox, oy = m["origin"]
    out = []
    for h in m["src"].get("hill", []):
        r = h["radius"]
        rx, ry = (r, r) if isinstance(r, (int, float)) else r
        out.append({"x": h["center"][0] + ox, "y": h["center"][1] + oy, "rx": rx, "ry": ry, "radius": r, "height": h["height"]})
    return out


def add_hills(text, hills, origin):
    """The TOML with [[hill]] blocks added: after its last hill, or before its creatures."""
    ox, oy = origin
    blocks = ""
    for h in hills:
        r = h["radius"]
        radius = fmt(r) if isinstance(r, (int, float)) else f"[{fmt(r[0])}, {fmt(r[1])}]"
        blocks += (f"[[hill]]                        # drawn here too: it reaches over from {h['from']}\n"
                   f"center = [{fmt(h['x'] - ox)}, {fmt(h['y'] - oy)}]\nradius = {radius}\nheight = {fmt(h['height'])}\n\n")
    heads = list(re.finditer(r"^\[\[hill\]\]", text, re.M))
    if heads:
        nxt = re.compile(r"^\[", re.M).search(text, heads[-1].start() + 1)
        at = nxt.start() if nxt else len(text)
        if not text[:at].endswith("\n\n"):
            blocks = "\n" + blocks
        return text[:at] + blocks + text[at:]
    mark = text.find("# ---- Creatures")
    at = mark if mark >= 0 else len(text)
    return text[:at] + blocks + text[at:]


def remove_block(text, kind, index):
    """The TOML without its index-th [[kind]] block (and the blank line after it)."""
    heads = [m.start() for m in re.finditer(rf"^\[\[{kind}\]\]", text, re.M)]
    start = heads[index]
    nxt = re.compile(r"^(\[|# ----)", re.M).search(text, start + 1)
    end = nxt.start() if nxt else len(text)
    return text[:start] + text[end:]


def outline_text(poly, origin):
    ox, oy = origin
    pts = list(poly.exterior.coords)[:-1]
    return "[" + ", ".join(f"[{fmt(x - ox)}, {fmt(y - oy)}]" for x, y in pts) + "]"


def fmt(v):
    v = round(v, 1)
    return str(int(v)) if v == int(v) else str(v)


def rewrite(text, kind, index, outline):
    """The TOML with the outline of the index-th [[kind]] replaced."""
    heads = [m.start() for m in re.finditer(rf"^\[\[{kind}\]\]", text, re.M)]
    start = heads[index]
    nxt = re.compile(r"^\[", re.M).search(text, start + 1)
    end = nxt.start() if nxt else len(text)
    block = text[start:end]
    line = re.search(r"^outline = \[.*\]\s*$", block, re.M)
    if not line:
        raise ValueError(f"no one-line outline in [[{kind}]] #{index}")
    block = block[: line.start()] + f"outline = {outline}" + block[line.end():]
    return text[:start] + block + text[end:]


def label(m, f):
    """What an area paints and blocks: its ground (the map's default if it sets none), impassable."""
    src = m["src"][f["kind"]][f["index"]]
    if f["kind"] == "swamp":
        return (src.get("ground", "mud"), False)
    return (src.get("ground") or m["src"].get("default_ground", "grass"), bool(src.get("impassable")))


def flatten(m, feats):
    """A map's ground as the compiler stacks it (areas, then swamps and their islands; the last
    over a point wins), as one world region per label, over the map's own square: what it
    paints (its field covers no more), and what no neighbour's splicing changes."""
    whole = square(m)
    out = {(m["src"].get("default_ground", "grass"), False): whole}
    stack = [(label(m, f), f["poly"]) for f in feats if f["kind"] == "area"]
    for f in feats:
        if f["kind"] == "swamp":
            stack.append((label(m, f), f["poly"]))
            ox, oy = m["origin"]
            for isl in m["src"]["swamp"][f["index"]].get("islands", []):
                stack.append((("grass", False), make_valid(Polygon([(x + ox, y + oy) for x, y in isl]))))
    # On a 1 cm grid, so nearly touching edges overlay cleanly; only the areas of each result
    # are kept (an overlay can leave stray lines and points).
    g = 0.01
    for lab, poly in stack:
        poly = areal(make_valid(poly).intersection(whole, grid_size=g))
        for k in list(out):
            if k != lab:
                out[k] = areal(out[k].difference(poly, grid_size=g))
        out[lab] = areal(out[lab].union(poly, grid_size=g)) if lab in out else poly
    return out


def areal(g):
    """The polygons of a geometry, as one (Multi)Polygon."""
    if isinstance(g, (Polygon, MultiPolygon)):
        return g
    return MultiPolygon([p for p in getattr(g, "geoms", []) if isinstance(p, Polygon)] +
                        [q for p in getattr(g, "geoms", []) if isinstance(p, MultiPolygon) for q in p.geoms])


def main():
    write = "--write" in sys.argv
    maps = load()
    ids = sorted(maps)
    feats = {mid: shapes(maps[mid]) for mid in ids}
    unmatched = []
    trimmed = 0
    for ai, a_id in enumerate(ids):
        for b_id in ids[ai + 1:]:
            a, b = maps[a_id], maps[b_id]
            line = shared(a, b)
            if line is None:
                continue
            band = line.buffer(STRIP)
            strip_a = square(a).intersection(square(b, STRIP))  # a's own ground by the seam
            strip_b = square(b).intersection(square(a, STRIP))
            crossing = lambda fs, there: [f for f in fs if f["kind"] != "area" and f["poly"].intersection(there).intersection(band).area > 1]
            # Lakes and swamps, paired by name: each takes the other's over its strip.
            for fa in crossing(feats[a_id], strip_b):
                cands = [fb for fb in crossing(feats[b_id], strip_a) if same(fa, fb)]
                near = fa["poly"].intersection(band)
                cands = [fb for fb in cands if fb["poly"].intersection(band).intersection(near).area > 0.2 * min(near.area, fb["poly"].intersection(band).area)]
                if not cands:
                    unmatched.append(f"{a_id} {fa['kind']} #{fa['index']} {fa['key'][1:]} reaches into {b_id}, which has nothing to match it")
                    continue
                for fb in cands:
                    if fa["kind"] == "lake" and fa["depth"] != fb["depth"]:
                        unmatched.append(f"{a_id}/{b_id}: {fa['key'][1]} is {fa['depth']} m deep in one and {fb['depth']} m in the other")
                # a takes every matching piece of b's over b's strip, and each of those every
                # matching piece of a's (so a shape paired with two is not cut to one). The sea
                # strip the compiler lays along a sea rim counts as that map's sea.
                sea = fa["kind"] == "lake" and fa["key"][1] == "the sea"
                # A sea rim's strip and the map's own sea overlap as two shapes, and the field
                # reads each one's shore: by the seam, the strip is folded into the sea's outline
                # on each side, so the open water there reads as open water on both.
                if sea:
                    for m_, f_ in ((a, fa), *((b, fb) for fb in cands)):
                        rim = [r.intersection(band).intersection(square(m_)) for r in rim_sea(m_)]
                        rim = [r for r in rim if r.intersection(f_["poly"]).area > 1]
                        if rim:
                            joined = clean(make_valid(unary_union([f_["poly"], *rim])))
                            if joined is not None:
                                f_["poly"] = joined
                                f_["changed"] = True
                theirs = make_valid(unary_union([fb["poly"] for fb in cands] + (rim_sea(b) if sea else [])))
                ours = make_valid(unary_union([g["poly"] for g in feats[a_id] if same(g, fa) and g["poly"].intersection(strip_a).intersection(band).area > 1]
                                              + (rim_sea(a) if sea else [])))
                new_a, why_a = splice(fa["poly"], theirs, strip_b)
                news = [splice(fb["poly"], ours, strip_a) for fb in cands]
                why = why_a or next((w for _, w in news if w), None)
                if why:
                    unmatched.append(f"{a_id}/{b_id} {fa['kind']} {fa['key'][1:]}: not spliced ({why})")
                    continue
                fa["poly"] = new_a
                fa["changed"] = True
                for fb, (new_b, _) in zip(cands, news):
                    fb["poly"] = new_b
                    fb["changed"] = True
            for fb in crossing(feats[b_id], strip_a):
                if not any(same(fa, fb) and fa["poly"].intersection(band).intersection(fb["poly"]).area > 1 for fa in feats[a_id]):
                    unmatched.append(f"{b_id} {fb['kind']} #{fb['index']} {fb['key'][1:]} reaches into {a_id}, which has nothing to match it")
            # Areas, by the ground each side really has: in the other's strip, each area takes
            # exactly the other's region of its own ground (after the other's stacking), so the
            # strip holds no two grounds over each other and the order no longer matters there.
            flat = {a_id: flatten(a, feats[a_id]), b_id: flatten(b, feats[b_id])}
            for (m_id, m, o_id, o, theirs_strip) in ((a_id, a, b_id, b, strip_b), (b_id, b, a_id, a, strip_a)):
                shallow = square(o).intersection(square(m, AREA_STRIP))
                own_default = m["src"].get("default_ground", "grass")
                other_default = o["src"].get("default_ground", "grass")
                for f in feats[m_id]:
                    if f["kind"] != "area" or f["poly"].intersection(band).area <= 1:
                        continue
                    lab = label(m, f)
                    there = flat[o_id].get(lab)
                    target = there.intersection(shallow) if there is not None else Polygon()
                    # Plain ground on plain ground (both maps' default): the default fills the
                    # strip anyway, so the area only leaves it.
                    if lab == (own_default, False) and own_default == other_default:
                        target = Polygon()
                    kept_own = f["poly"].difference(theirs_strip)
                    # Gaps under a decimetre (rounding at the line) closed, so the other's ground
                    # joins this area's own rather than being left over as a separate piece.
                    merged = make_valid(make_valid(kept_own.union(target)).buffer(0.08, join_style="mitre").buffer(-0.08, join_style="mitre"))
                    pieces = list(merged.geoms) if hasattr(merged, "geoms") else [merged]
                    pieces = [g for g in pieces if isinstance(g, Polygon) and g.area > 0.01]
                    if not pieces:
                        continue
                    # The piece that is this area's own (most of what it kept), and what of the
                    # other's ground that leaves out (reported if no other area of ours has it).
                    main_piece = max(pieces, key=lambda g: g.intersection(kept_own).area if not kept_own.is_empty else g.area)
                    poly = clean(main_piece)
                    if poly is None:
                        continue
                    # Over plain ground across the seam (the other's default, ours alike), an area
                    # that the other does not continue is drawn back from the edge, so its ragged
                    # edge noise does not reach the seam either.
                    if own_default == other_default and lab[0] != other_default:
                        meets = poly.intersection(square(m)).intersection(line.buffer(0.5))
                        plain = flat[o_id][(other_default, False)].intersection(shallow)
                        if meets.area > 1 and plain.intersection(meets.buffer(1)).area > 1:
                            gap = TRIM_RANGE if lab[1] else TRIM
                            cut = square(o).buffer(gap).difference(target.buffer(gap))
                            cut_poly = clean(largest(make_valid(poly.difference(cut))) or Polygon()) if not poly.difference(cut).is_empty else None
                            if cut_poly is None or cut_poly.area < 4:
                                unmatched.append(f"{m_id} area #{f['index']} {lab} meets {o_id}'s plain ground and would vanish drawn back")
                            else:
                                if cut_poly.hausdorff_distance(poly) > 0.05:
                                    trimmed += 1
                                poly = cut_poly
                    if poly.hausdorff_distance(f["poly"]) > 0.05:
                        f["poly"] = poly
                        f["changed"] = True
            # Whatever ground still differs along the seam: reported.
            fa_flat, fb_flat = flatten(a, feats[a_id]), flatten(b, feats[b_id])
            for lab in set(fa_flat) | set(fb_flat):
                la = fa_flat.get(lab, Polygon()).intersection(line)
                lb = fb_flat.get(lab, Polygon()).intersection(line)
                diff = la.symmetric_difference(lb).length
                if diff > 2:
                    unmatched.append(f"{a_id}/{b_id}: {lab[0]}{' (impassable)' if lab[1] else ''} differs along the seam over {diff:.0f} m")
    # Hills: a hill is the map's its centre is in. One centred in a map and reaching over an
    # edge is drawn in the neighbour too; one centred in a neighbour that does not draw it is
    # dropped.
    from shapely.geometry import Point

    hills = {mid: hill_blocks(maps[mid]) for mid in ids}
    new_hills = {mid: [] for mid in ids}
    drop = {mid: [] for mid in ids}
    for a_id in ids:
        for i, h in enumerate(hills[a_id]):
            centre = Point(h["x"], h["y"])
            if square(maps[a_id]).contains(centre):
                continue
            owner = next((b for b in ids if b != a_id and square(maps[b]).contains(centre)), None)
            if owner and not any(abs(g["x"] - h["x"]) < 1 and abs(g["y"] - h["y"]) < 1 for g in hills[owner]):
                drop[a_id].append(i)
    for a_id in ids:
        for b_id in ids:
            if a_id == b_id or shared(maps[a_id], maps[b_id]) is None:
                continue
            for i, h in enumerate(hills[a_id]):
                if i in drop[a_id] or not square(maps[a_id]).contains(Point(h["x"], h["y"])):
                    continue
                reach = box(h["x"] - h["rx"], h["y"] - h["ry"], h["x"] + h["rx"], h["y"] + h["ry"])
                if reach.intersection(square(maps[b_id])).area <= 1:
                    continue
                if any(abs(g["x"] - h["x"]) < 1 and abs(g["y"] - h["y"]) < 1 for g in hills[b_id] + new_hills[b_id]):
                    continue
                new_hills[b_id].append({**h, "from": a_id})
    changed = 0
    for mid in ids:
        m = maps[mid]
        text = m["text"]
        for f in feats[mid]:
            # Rewritten only if the shape is really different (so a second run changes nothing).
            # An area matters only over its map and just past it (its field stops at the edge
            # line), and the splice wobbles there by a few centimetres from pass to pass: only a
            # real change is written. Lakes and swamps reach further.
            moved = (f["poly"].intersection(square(m, AREA_STRIP)).hausdorff_distance(f["was"].intersection(square(m, AREA_STRIP))) > 0.7
                     if f["kind"] == "area" else f["poly"].hausdorff_distance(f["was"]) > 0.2)
            if f["changed"] and moved:
                if not write:
                    print(f"  would rewrite {mid} {f['kind']} #{f['index']} (moves up to {f['poly'].hausdorff_distance(f['was']):.1f} m)")
                text = rewrite(text, f["kind"], f["index"], outline_text(f["poly"], m["origin"]))
                changed += 1
        for i in sorted(drop[mid], reverse=True):
            text = remove_block(text, "hill", i)
        if new_hills[mid]:
            text = add_hills(text, new_hills[mid], m["origin"])
        if write and text != m["text"]:
            m["path"].write_text(text)
    print(f"{changed} outlines rewritten ({trimmed} trimmed back), {sum(map(len, new_hills.values()))} hills added, "
          f"{sum(map(len, drop.values()))} dropped"
          f"{'' if write else ' (dry run; --write to save)'}")
    for u in sorted(set(unmatched)):
        print("  unmatched:", u)


if __name__ == "__main__":
    main()
