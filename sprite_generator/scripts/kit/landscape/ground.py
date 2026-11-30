"""Ground swatches: one lattice cell of ground, built to tile (see Model.at and Model.waves).

Everything is placed with model.at(u, v), so things that cross the cell's edge continue in
the neighbouring copies. Densities are per square metre.

Roles: grass_ground uses grass; forest_floor uses moss, litter, and twig;
dirt_ground uses dirt and pebble; sand_ground uses sand and pebble; cobble_ground uses
mortar and stone.
"""
import math

from mathutils import Vector

from kit.landscape import generator


def vary(rng, value, spread=0.35):
    return value * rng.uniform(1 - spread, 1 + spread)


def scatter(model, count):
    """Random points in the lattice cell."""
    rng = model.rng
    return [(rng.random(), rng.random()) for _ in range(count)]


def pebbles(model, role, per_square_metre, size, height):
    rng = model.rng
    for u, v in scatter(model, model.count(per_square_metre)):
        r = vary(rng, size)
        model.blob(role, model.at(u, v, height(u, v) + r * 0.15), r,
                   scale=(1.0, rng.uniform(0.7, 1.0), rng.uniform(0.45, 0.7)), rough=0.25,
                   subdivisions=1, smooth=False)


@generator("grass_ground")
def grass_ground(model, p):
    """Turf: low rounded clumps over a grass-coloured ground, with taller blades.

    The ground itself is grass, so the gaps read as shaded turf rather than bare soil.
    """
    rng = model.rng
    height = model.waves(p["undulation"])
    model.ground("grass", height)
    for u, v in scatter(model, model.count(p["tufts"])):
        r = vary(rng, p["tuft_size"])
        model.blob("grass", model.at(u, v, height(u, v) - r * 0.05), r,
                   scale=(1.0, rng.uniform(0.75, 1.0), rng.uniform(0.3, 0.42)), rough=0.25,
                   subdivisions=2)
    for u, v in scatter(model, model.count(p["blades"])):
        base = model.at(u, v, height(u, v) - 0.01)
        tall = vary(rng, p["blade_height"])
        lean = model.direction(rng.uniform(0, math.tau), math.radians(rng.uniform(55, 80)))
        model.segment("grass", base, base + lean * tall, 0.014, 0.003, sides=3, smooth=False)


@generator("forest_floor")
def forest_floor(model, p):
    """Moss in low mounds under fallen leaves and the odd twig."""
    rng = model.rng
    height = model.waves(p["undulation"])
    model.ground("moss", height)
    for u, v in scatter(model, model.count(p["mounds"])):
        r = vary(rng, p["mound_size"])
        model.blob("moss", model.at(u, v, height(u, v) - r * 0.25), r,
                   scale=(1.0, rng.uniform(0.7, 1.0), 0.45), rough=0.3, subdivisions=2)
    for u, v in scatter(model, model.count(p["leaves"])):
        r = vary(rng, p["leaf_size"])
        centre = model.at(u, v, height(u, v) + 0.012)
        tilt = model.direction(rng.uniform(0, math.tau), math.radians(rng.uniform(55, 90)))
        model.segment("litter", centre - tilt * 0.003, centre + tilt * 0.003, r, r * 0.7,
                      sides=6, smooth=False)
    for u, v in scatter(model, model.count(p["twigs"])):
        start = model.at(u, v, height(u, v) + 0.015)
        way = model.direction(rng.uniform(0, math.tau), math.radians(rng.uniform(-4, 6)))
        model.segment("twig", start, start + way * rng.uniform(0.2, 0.5), 0.013, 0.008,
                      sides=5)


@generator("dirt_ground")
def dirt_ground(model, p):
    """Lumpy packed earth with clods and pebbles."""
    rng = model.rng
    height = model.waves(p["undulation"])
    model.ground("dirt", height)
    for u, v in scatter(model, model.count(p["lumps"])):
        r = vary(rng, p["lump_size"])
        model.blob("dirt", model.at(u, v, height(u, v)), r,
                   scale=(1.0, rng.uniform(0.7, 1.0), rng.uniform(0.35, 0.55)), rough=0.35,
                   subdivisions=1, smooth=False)
    pebbles(model, "pebble", p["pebbles"], p["pebble_size"], height)


@generator("sand_ground")
def sand_ground(model, p):
    """Sand in shallow ripples that run across the swatch, with a few pebbles."""
    rng = model.rng
    swell = model.waves(p["undulation"], terms=4, top=2)
    ripples = int(p["ripples"])
    skew = rng.choice([-1, 1])
    phase = rng.uniform(0, math.tau)

    def height(u, v):
        # Whole-number frequencies along both lattice axes keep the ripples seamless. The
        # ripple is skewed (steep on one side) like wind-blown sand.
        bend = 1.6 * math.sin(math.tau * (2 * u + v) + phase) + 0.9 * math.sin(math.tau * (u - 3 * v))
        angle = math.tau * (ripples * u + skew * (ripples // 3) * v) + phase + bend
        wave = math.sin(angle) + 0.35 * math.sin(2 * angle)
        wave *= 0.55 + 0.45 * math.sin(math.tau * (u + 2 * v) + phase * 2)  # ripples fade in and out
        return swell(u, v) + p["ripple_height"] * wave

    model.ground("sand", height, cells=220)
    pebbles(model, "pebble", p["pebbles"], p["pebble_size"], height)


@generator("cobble_ground")
def cobble_ground(model, p):
    """Rounded stones packed close into earth, their tops worn flat.

    Stones sit on a jittered grid, so they pack evenly with thin earth joints between them.
    """
    rng = model.rng
    height = model.waves(p["undulation"])
    model.ground("mortar", height)
    side = max(1, round(math.sqrt(model.count(p["stones"]))))
    for i in range(side):
        for j in range(side):
            u = (i + 0.5 + rng.uniform(-0.3, 0.3)) / side
            v = (j + 0.5 + rng.uniform(-0.3, 0.3)) / side
            r = vary(rng, p["stone_size"], 0.25)
            model.blob("stone", model.at(u, v, height(u, v)), r,
                       scale=(1.0, rng.uniform(0.75, 1.0), 0.35), rough=0.12, subdivisions=2)


def courses(model, rows_per_period, pieces):
    """Rows along world x that repeat exactly with the swatch: each lattice vector moves y by a
    whole number of rows and x by a whole period, so row r and row r + rows_per_period carry
    the same pieces. pieces(pattern) gives [(x_start, x_end, extra), ...] within one period
    of x. Yields (x0, x1, y0, y1, extra) for every piece over the cell and a margin around it
    (copies of the cell lie exactly on each other)."""
    a, b = model.lattice
    period_y = abs(a.y)
    period_x = abs(a.x)
    row = period_y / rows_per_period
    corners = [Vector((0, 0, 0)), a, b, a + b]
    x_lo, x_hi = min(c.x for c in corners) - 1, max(c.x for c in corners) + 1
    y_lo, y_hi = min(c.y for c in corners) - 1, max(c.y for c in corners) + 1
    patterns = [pieces(k) for k in range(rows_per_period)]
    for r in range(math.floor(y_lo / row), math.ceil(y_hi / row) + 1):
        pattern = patterns[r % rows_per_period]
        for repeat in range(math.floor(x_lo / period_x) - 1, math.ceil(x_hi / period_x) + 1):
            for x0, x1, extra in pattern:
                gx0 = x0 + repeat * period_x
                if gx0 > x_hi or gx0 + (x1 - x0) < x_lo:
                    continue
                yield gx0, gx0 + (x1 - x0), r * row, (r + 1) * row, extra


def partition(rng, period, low, high):
    """Cut [0, period) into pieces between low and high long."""
    cuts = [0.0]
    while period - cuts[-1] > high:
        cuts.append(cuts[-1] + rng.uniform(low, high))
    if period - cuts[-1] < low and len(cuts) > 1:
        cuts.pop()
    cuts.append(period)
    return list(zip(cuts[:-1], cuts[1:]))


@generator("plank_floor")
def plank_floor(model, p):
    """Floorboards running along world x, a dark joint between them; each board sits at its
    own slight height and some are a band darker (slot 1)."""
    rng = model.rng
    model.ground("joint", lambda u, v: -0.03, cells=8)
    rows = int(p["boards_per_period"])
    period_x = abs(model.lattice[0].x)
    cache = {}

    def pieces(k):
        if k not in cache:
            cache[k] = [(x0, x1, (rng.uniform(-0.008, 0.008), 1 if rng.random() < p["dark_share"] else 0))
                        for x0, x1 in partition(rng, period_x, p["board_min"], p["board_max"])]
        return cache[k]

    gap = p["gap"]
    for x0, x1, y0, y1, (lift, slot) in courses(model, rows, pieces):
        model.box("board", ((x0 + x1) / 2, (y0 + y1) / 2, -0.02 + lift),
                  (x1 - x0 - gap, y1 - y0 - gap, 0.04), material=slot, slots=["board", "board_dark"])


@generator("flag_floor")
def flag_floor(model, p):
    """Flagstones in courses along world x with mortar joints, each slab slightly tilted."""
    rng = model.rng
    model.ground("joint", lambda u, v: -0.04, cells=8)
    rows = int(p["courses_per_period"])
    period_x = abs(model.lattice[0].x)
    cache = {}

    def pieces(k):
        if k not in cache:
            cache[k] = [(x0, x1, (rng.uniform(-0.03, 0.03), rng.uniform(-0.03, 0.03), rng.uniform(-0.01, 0.01)))
                        for x0, x1 in partition(rng, period_x, p["slab_min"], p["slab_max"])]
        return cache[k]

    gap = p["gap"]
    for x0, x1, y0, y1, (tx, ty, lift) in courses(model, rows, pieces):
        model.box("slab", ((x0 + x1) / 2, (y0 + y1) / 2, -0.03 + lift),
                  (x1 - x0 - gap, y1 - y0 - gap, 0.06), ux=(1, 0, tx), uy=(0, 1, ty))
