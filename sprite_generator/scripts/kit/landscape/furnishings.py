"""The furnishing kit: the many shapes of table, chair, desk, bed, hearth, chest and cupboard
that make one room differ from the next, with the rugs, hangings and trade gear that go round
them (the plain pieces are `furniture` in structures.py).

One generator, `furnishing`; options.kind names the piece, a function below tagged @piece.
Every piece that has a front faces +x at yaw 0 with its back toward -x (a bed's head is at -x),
so yaw 0 stands against a room's north-west wall and yaw 270 against its north-east one.
A seed changes what lies on a thing (a loaf, a jug, a candle), never its shape.

Colours are roles, and the game repaints them room by room (`paint` on a map's [[place]],
docs/maps.md): `wood` the piece's timber, `trim` its darker or painted parts, `cloth` and
`cloth_alt` its stuff, the rest what they say. Give two roles of one design different palette
materials, or painting one would paint both.
Each piece's docstring lists its roles.
"""
import math

from kit.landscape import generator
from mathutils import Vector

PIECES = {}


def piece(function):
    PIECES[function.__name__] = function
    return function


@generator("furnishing")
def furnishing(model, p):
    """A piece of furniture or decoration: options.kind names it (the @piece functions here)."""
    PIECES[p["kind"]](model, p)


# ------------------------------------------------------------------------------- small things

def jug(model, x, y, z, role="clay", s=1.0):
    model.segment(role, (x, y, z), (x, y, z + 0.1 * s), 0.05 * s, 0.075 * s, sides=8)
    model.segment(role, (x, y, z + 0.1 * s), (x, y, z + 0.2 * s), 0.075 * s, 0.045 * s, sides=8)


def bowl(model, x, y, z, role="clay", r=0.09):
    model.segment(role, (x, y, z), (x, y, z + 0.055), r * 0.6, r, sides=9)


def cup(model, x, y, z, role="pewter"):
    model.segment(role, (x, y, z), (x, y, z + 0.1), 0.038, 0.045, sides=7)


def candle(model, x, y, z, tall=0.16, stick=True):
    if stick:
        model.segment("metal", (x, y, z), (x, y, z + 0.02), 0.06, 0.06, sides=8)
        model.segment("metal", (x, y, z + 0.02), (x, y, z + 0.08), 0.018, 0.018, sides=5)
        z += 0.08
    model.segment("candle", (x, y, z), (x, y, z + tall), 0.025, 0.022, sides=6)
    model.segment("fire", (x, y, z + tall), (x, y, z + tall + 0.08), 0.024, 0.004, sides=5)


def loaf(model, x, y, z):
    model.blob("bread", (x, y, z + 0.05), 0.11, scale=(1.3, 0.9, 0.65), rough=0.08, subdivisions=2)


def book(model, x, y, z, role, turn=0.0, thick=0.05):
    c, s = math.cos(turn), math.sin(turn)
    model.box(role, (x, y, z + thick / 2), (0.24, 0.18, thick), ux=(c, s, 0), uy=(-s, c, 0))


def dressing(model, z, which, span=0.3):
    """What lies on a table top: one of a few settings, by the seed's pick."""
    if which == 0:
        jug(model, 0.1, -span * 0.4, z)
        cup(model, -0.12, span * 0.5, z)
        cup(model, 0.16, span * 0.6, z)
    elif which == 1:
        loaf(model, -0.05, span * 0.4, z)
        bowl(model, 0.1, -span * 0.6, z)
        candle(model, -0.12, -span * 0.3, z, 0.12)
    else:
        bowl(model, 0.0, span * 0.2, z, r=0.14)
        for k in range(4):
            a = k * 1.6
            model.blob("fruit", (math.cos(a) * 0.06, span * 0.2 + math.sin(a) * 0.06, z + 0.07), 0.05,
                       rough=0.05, subdivisions=1)
        cup(model, 0.14, -span * 0.7, z)


def turned(model, role, x, y, z0, z1, r=0.045):
    """A turned leg or post: swelling and waisted rather than square."""
    h = z1 - z0
    at = [(0.0, 0.8), (0.12, 1.25), (0.22, 0.7), (0.55, 1.15), (0.8, 0.7), (0.9, 1.2), (1.0, 1.0)]
    for (a, ra), (b, rb) in zip(at, at[1:]):
        model.segment(role, (x, y, z0 + h * a), (x, y, z0 + h * b), r * ra, r * rb, sides=7)


# ------------------------------------------------------------------------------------- tables

@piece
def round_table(model, p):
    """A round table on a turned pedestal with three feet. roles: wood, trim, clay, pewter,
    candle, metal, fire, bread, fruit."""
    r = 0.55
    model.segment("wood", (0, 0, 0.7), (0, 0, 0.77), r, r, sides=20, smooth=False)
    model.segment("trim", (0, 0, 0.66), (0, 0, 0.7), r * 0.86, r * 0.86, sides=20, smooth=False)
    turned(model, "trim", 0, 0, 0.08, 0.66, 0.085)
    for k in range(3):
        a = k * math.tau / 3 + 0.4
        u = Vector((math.cos(a), math.sin(a), 0))
        model.segment("trim", Vector((0, 0, 0.2)), u * 0.36 + Vector((0, 0, 0.03)), 0.045, 0.04, sides=6)
    dressing(model, 0.77, int(p.get("set", 0)))


@piece
def trestle_table(model, p):
    """A long board on two X-trestles with a stretcher. roles: as round_table."""
    for y in (-0.26, 0, 0.26):
        model.box("wood", (0, y, 0.755 + (0.004 if y else 0)), (1.8, 0.25, 0.05))
    for x in (-0.62, 0.62):
        for s in (-1, 1):
            a, b = Vector((x, -0.34 * s, 0)), Vector((x, 0.3 * s, 0.73))
            model.box("trim", (a + b) / 2, ((b - a).length, 0.08, 0.06), ux=(b - a), uy=(1, 0, 0))
    model.box("trim", (0, 0, 0.36), (1.3, 0.05, 0.08))
    n = int(p.get("set", 0))
    if n == 0:
        loaf(model, -0.45, 0.1, 0.78)
        jug(model, 0.1, 0.05, 0.78)
        for x, y in ((-0.1, -0.2), (0.4, 0.2), (0.6, -0.15)):
            cup(model, x, y, 0.78)
    else:
        candle(model, 0.0, 0.0, 0.78, 0.14)
        for x, y in ((-0.55, -0.18), (0.5, 0.18), (0.45, -0.2)):
            bowl(model, x, y, 0.78)


@piece
def small_table(model, p):
    """A small square table on turned legs with a drawer. roles: as round_table."""
    model.box("wood", (0, 0, 0.74), (0.82, 0.82, 0.06))
    model.box("trim", (0, 0, 0.65), (0.7, 0.7, 0.13))
    for sx in (-0.32, 0.32):
        for sy in (-0.32, 0.32):
            turned(model, "trim", sx, sy, 0, 0.6, 0.04)
    model.segment("metal", (0.35, 0, 0.65), (0.39, 0, 0.65), 0.025, 0.025, sides=6)
    dressing(model, 0.77, int(p.get("set", 0)), 0.22)


@piece
def draped_table(model, p):
    """A table under a cloth that hangs down its sides, a runner across it, pewter and a pair
    of candles. roles: cloth, cloth_alt, trim, pewter, candle, metal, fire, fruit, clay, bread."""
    model.box("cloth", (0, 0, 0.76), (1.62, 0.92, 0.04))
    for k in range(9):      # the cloth's hang, in folds
        x = -0.72 + k * 0.18
        out = 0.012 if k % 2 else -0.004
        for s in (-1, 1):
            model.box("cloth", (x, s * (0.45 + out), 0.57), (0.185, 0.03, 0.38))
    for k in range(5):
        y = -0.36 + k * 0.18
        out = 0.012 if k % 2 else -0.004
        for s in (-1, 1):
            model.box("cloth", (s * (0.8 + out), y, 0.57), (0.03, 0.185, 0.38))
    for s in (-1, 1):
        model.box("cloth_alt", (0, s * 0.472, 0.43), (1.6, 0.02, 0.05))
        model.box("cloth_alt", (s * 0.822, 0, 0.43), (0.02, 0.9, 0.05))
    model.box("cloth_alt", (0, 0, 0.785), (0.36, 0.93, 0.012))
    for sx in (-0.68, 0.68):
        for sy in (-0.34, 0.34):
            model.box("trim", (sx, sy, 0.2), (0.07, 0.07, 0.4))
    if int(p.get("set", 0)) == 0:
        candle(model, -0.12, 0, 0.79, 0.18)
        candle(model, 0.12, 0, 0.79, 0.14)
        for x in (-0.5, 0.5):
            model.segment("pewter", (x, 0.1, 0.78), (x, 0.1, 0.795), 0.12, 0.13, sides=12)
            cup(model, x + 0.17, -0.15, 0.78)
    else:
        model.segment("pewter", (0, 0, 0.79), (0, 0, 0.84), 0.06, 0.18, sides=12)
        for k in range(5):
            a = k * 1.3
            model.blob("fruit", (math.cos(a) * 0.08, math.sin(a) * 0.08, 0.87), 0.055, rough=0.05, subdivisions=1)
        jug(model, 0.5, 0.1, 0.78, "pewter")
        candle(model, -0.5, -0.1, 0.78, 0.15)


# -------------------------------------------------------------------------------------- desks

@piece
def writing_desk(model, p):
    """A clerk's desk, its back to -x and its sitter at +x: a sloped writing board, a bank of
    pigeonholes, papers, a quill and a candle. roles: wood, trim, paper, ink, candle, metal,
    fire, cave."""
    model.box("wood", (0, 0, 0.73), (0.65, 1.3, 0.05))
    for y in (-0.46, 0.46):     # two pedestals of drawers
        model.box("trim", (0, y, 0.35), (0.56, 0.34, 0.7))
        for z in (0.15, 0.36, 0.57):
            model.box("wood", (0.285, y, z), (0.02, 0.28, 0.17))
            model.segment("metal", (0.29, y, z), (0.32, y, z), 0.018, 0.018, sides=5)
    model.box("wood", (-0.22, 0, 0.92), (0.2, 1.24, 0.34))      # pigeonholes along the back
    for k in range(5):
        model.box("cave", (-0.115, -0.49 + k * 0.245, 0.92), (0.015, 0.2, 0.24))
        if k % 2 == 0:
            model.segment("paper", (-0.2, -0.52 + k * 0.245, 0.86), (-0.08, -0.52 + k * 0.245, 0.86), 0.03, 0.03, sides=6)
            model.segment("paper", (-0.2, -0.45 + k * 0.245, 0.85), (-0.08, -0.45 + k * 0.245, 0.85), 0.03, 0.03, sides=6)
    model.box("trim", (0.12, 0.05, 0.79), (0.34, 0.5, 0.03), ux=(1, 0, -0.18))
    model.box("paper", (0.12, 0.05, 0.812), (0.26, 0.36, 0.012), ux=(1, 0, -0.18))
    for k in range(4):
        model.box("ink", (0.02 + k * 0.055, 0.03, 0.84 - k * 0.01), (0.012, 0.26, 0.004), ux=(1, 0, -0.18))
    model.segment("ink", (0.12, -0.36, 0.755), (0.12, -0.36, 0.82), 0.035, 0.03, sides=7)
    model.segment("paper", (0.12, -0.36, 0.82), (0.05, -0.42, 1.04), 0.008, 0.022, sides=4)
    candle(model, 0.08, 0.5, 0.755, 0.14)


@piece
def lectern(model, p):
    """A reading stand: a sloped top on a post, an open book on it, its reader at +x.
    roles: wood, trim, paper, ink, cloth."""
    model.box("trim", (0, 0, 0.04), (0.5, 0.5, 0.08))
    turned(model, "wood", 0, 0, 0.08, 1.02, 0.06)
    up = Vector((-1, 0, 0.55)).normalized()
    n = Vector((0, 1, 0)).cross(up)
    n = n if n.z > 0 else -n
    top = Vector((0, 0, 1.1))
    model.box("wood", top, (0.46, 0.6, 0.04), ux=up, uy=(0, -1, 0))
    model.box("trim", top - up * 0.22 + n * 0.04, (0.03, 0.6, 0.06), ux=up, uy=(0, -1, 0))
    model.box("cloth", top + n * 0.03, (0.36, 0.52, 0.02), ux=up, uy=(0, -1, 0))
    for s in (-1, 1):
        model.box("paper", top + n * 0.05 + Vector((0, s * 0.12, 0)), (0.32, 0.22, 0.03), ux=up, uy=(0, -1, 0))
        for k in range(4):
            model.box("ink", top + n * 0.067 + Vector((0, s * 0.12, 0)) + up * (0.1 - k * 0.06), (0.014, 0.16, 0.004),
                      ux=up, uy=(0, -1, 0))


@piece
def workbench(model, p):
    """A craftsman's bench: a thick top on square legs, a vice, a saw, a mallet and shavings.
    roles: wood, trim, metal, shavings."""
    model.box("wood", (0, 0, 0.8), (0.68, 1.7, 0.1))
    for x in (-0.26, 0.26):
        for y in (-0.72, 0.72):
            model.box("trim", (x, y, 0.38), (0.12, 0.12, 0.76))
    model.box("trim", (0, 0, 0.2), (0.6, 1.5, 0.05))
    model.box("trim", (0.4, -0.6, 0.76), (0.1, 0.4, 0.18))                       # the vice
    model.segment("metal", (0.36, -0.6, 0.76), (0.54, -0.6, 0.76), 0.02, 0.02, sides=5)
    model.box("trim", (0.12, 0.3, 0.9), (0.12, 0.16, 0.1))                       # a mallet
    model.segment("wood", (0.12, 0.3, 0.9), (0.12, 0.0, 0.88), 0.018, 0.018, sides=5)
    model.box("metal", (-0.16, -0.2, 0.86), (0.16, 0.6, 0.012))                  # a saw
    model.box("trim", (-0.16, -0.56, 0.87), (0.12, 0.14, 0.03))
    for k in range(9):
        x, y = model.rng.uniform(-0.2, 0.45), model.rng.uniform(-0.75, 0.75)
        z = 0.86 if abs(x) < 0.3 else 0.02
        model.segment("shavings", (x, y, z), (x + 0.05, y + 0.03, z + 0.02), 0.03, 0.02, sides=5)
    model.box("shavings", (-0.1, 0.5, 0.26), (0.3, 0.5, 0.06))                   # boards on the shelf


@piece
def gem_table(model, p):
    """A gem-cutter's table: a treadle wheel let into the top, a lamp, small tools in a rack and stones
    on a cloth. roles: wood, trim, metal, wheel, cloth, paper, gem, gem_b, candle, fire."""
    model.box("wood", (0, 0, 0.8), (0.7, 1.3, 0.07))
    for x in (-0.28, 0.28):
        for y in (-0.56, 0.56):
            model.box("trim", (x, y, 0.38), (0.08, 0.08, 0.77))
    model.box("trim", (-0.28, 0, 0.66), (0.05, 1.05, 0.2))
    # The treadle and its big wheel under the top, and the lap it turns above.
    model.box("trim", (0.12, 0.26, 0.07), (0.5, 0.26, 0.04))
    model.segment("trim", (0.0, 0.235, 0.4), (0.0, 0.285, 0.4), 0.27, 0.27, sides=16, smooth=False)
    model.segment("cloth", (0.0, 0.225, 0.4), (0.0, 0.295, 0.4), 0.19, 0.19, sides=16, smooth=False)
    model.segment("metal", (0.0, 0.2, 0.4), (0.0, 0.32, 0.4), 0.03, 0.03, sides=6)
    model.segment("metal", (0.04, 0.26, 0.83), (0.04, 0.26, 0.9), 0.05, 0.05, sides=8)
    model.segment("wheel", (0.04, 0.26, 0.9), (0.04, 0.26, 0.945), 0.24, 0.24, sides=18, smooth=False)
    model.segment("metal", (0.04, 0.26, 0.945), (0.04, 0.26, 0.98), 0.035, 0.02, sides=6)
    model.segment("metal", (-0.24, 0.5, 0.83), (-0.24, 0.5, 1.22), 0.018, 0.018, sides=5)   # the arm that holds the stone
    model.segment("metal", (-0.24, 0.5, 1.2), (-0.02, 0.34, 0.99), 0.016, 0.012, sides=5)
    # A cloth with stones on it.
    model.box("cloth", (0.1, -0.32, 0.84), (0.36, 0.4, 0.015))
    for role, x, y, r in (("gem", 0.16, -0.4, 0.05), ("gem_b", 0.04, -0.26, 0.045), ("gem", 0.2, -0.22, 0.03),
                          ("gem_b", 0.02, -0.42, 0.03)):
        model.segment(role, (x, y, 0.85), (x, y, 0.85 + r * 0.8), r, r * 0.7, sides=6, smooth=False)
    # A rack of small tools at the back, and the lamp.
    model.box("trim", (-0.29, -0.2, 0.92), (0.05, 0.5, 0.05))
    for k in range(5):
        y = -0.4 + k * 0.1
        model.segment("metal", (-0.26, y, 0.86), (-0.29, y, 1.06), 0.01, 0.014, sides=5)
    candle(model, -0.2, 0.16, 0.835, tall=0.2)


@piece
def millstones(model, p):
    """A pair of millstones in their wooden case on a stout frame, a hopper over the eye and a spout to a sack
    of meal. roles: wood, trim, stone, metal, grain, sack, meal."""
    for x in (-0.5, 0.5):
        for y in (-0.5, 0.5):
            model.box("trim", (x, y, 0.3), (0.15, 0.15, 0.6))
    for y in (-0.5, 0.5):
        model.box("trim", (0, y, 0.55), (1.2, 0.14, 0.14))
    model.box("wood", (0, 0, 0.65), (1.3, 1.3, 0.08))
    model.segment("stone", (0, 0, 0.69), (0, 0, 0.86), 0.6, 0.6, sides=22, smooth=False)      # the bed stone
    model.segment("trim", (0, 0, 0.86), (0, 0, 0.89), 0.54, 0.54, sides=22, smooth=False)     # the gap
    model.segment("stone", (0, 0, 0.89), (0, 0, 1.07), 0.58, 0.57, sides=22, smooth=False)    # the runner
    model.segment("metal", (0, 0, 1.0), (0, 0, 1.085), 0.13, 0.13, sides=10, smooth=False)
    # The horse that carries the hopper, and the hopper, full of grain.
    for y in (-0.42, 0.42):
        model.box("trim", (0, y, 1.3), (0.07, 0.07, 0.5))
    for x in (-0.2, 0.2):
        model.box("trim", (x, 0, 1.53), (0.06, 0.95, 0.06))
    low, high, z0, z1 = 0.1, 0.36, 1.24, 1.78
    verts = [(sx * r, sy * r, z) for z, r in ((z0, low), (z1, high)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    model.solid("wood", verts, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    model.box("grain", (0, 0, 1.79), (0.6, 0.6, 0.03))
    # The spout, and the sack under it.
    model.box("wood", (0.72, 0, 0.72), (0.34, 0.2, 0.05), ux=(1, 0, -0.5))
    model.blob("sack", (0.86, 0, 0.26), 0.25, scale=(0.9, 1.0, 1.1), rough=0.1)
    model.segment("meal", (0.86, 0, 0.42), (0.86, 0, 0.53), 0.15, 0.12, sides=10)


@piece
def enchanting_table(model, p):
    """A round table of dark wood with bright rings and signs let into its top, a stone in a claw at the
    middle, candles about the rim and an open book. roles: wood, trim, inlay, glow, paper, ink, candle, metal, fire."""
    model.segment("trim", (0, 0, 0), (0, 0, 0.07), 0.36, 0.3, sides=8, smooth=False)
    model.segment("wood", (0, 0, 0.07), (0, 0, 0.74), 0.13, 0.17, sides=8, smooth=False)
    for k in range(4):
        a = math.radians(45 + 90 * k)
        model.segment("trim", (0.14 * math.cos(a), 0.14 * math.sin(a), 0.5), (0.42 * math.cos(a), 0.42 * math.sin(a), 0.74), 0.045, 0.035, sides=6)
    model.segment("wood", (0, 0, 0.74), (0, 0, 0.82), 0.62, 0.64, sides=20, smooth=False)
    # Rings let into the top: bright, dark, bright.
    for z, role, r in ((0.822, "inlay", 0.56), (0.826, "wood", 0.51), (0.83, "inlay", 0.33), (0.834, "wood", 0.29)):
        model.segment(role, (0, 0, 0.8), (0, 0, z), r, r, sides=24, smooth=False)
    for k in range(8):
        a = math.tau * k / 8
        at = (0.42 * math.cos(a), 0.42 * math.sin(a), 0.832)
        ux, uy = (math.cos(a), math.sin(a), 0), (-math.sin(a), math.cos(a), 0)
        model.box("glow", at, (0.1, 0.025, 0.012), ux=ux, uy=uy)
        model.box("glow", (0.4 * math.cos(a), 0.4 * math.sin(a), 0.832), (0.022, 0.08, 0.012), ux=ux, uy=uy)
    # The stone, held up in a claw.
    model.segment("metal", (0, 0, 0.83), (0, 0, 0.9), 0.09, 0.05, sides=8)
    for k in range(4):
        a = math.tau * k / 4 + 0.4
        model.segment("metal", (0.05 * math.cos(a), 0.05 * math.sin(a), 0.89), (0.085 * math.cos(a), 0.085 * math.sin(a), 1.02), 0.012, 0.008, sides=5)
    model.segment("glow", (0, 0, 0.92), (0, 0, 1.03), 0.02, 0.075, sides=6, smooth=False)
    model.segment("glow", (0, 0, 1.03), (0, 0, 1.18), 0.075, 0.004, sides=6, smooth=False)
    for deg, tall in ((60, 0.2), (150, 0.14), (215, 0.24), (300, 0.12)):
        a = math.radians(deg)
        candle(model, 0.54 * math.cos(a), 0.54 * math.sin(a), 0.82, tall=tall, stick=False)
    # An open book toward the front.
    for s in (-1, 1):
        model.box("paper", (0.43, s * 0.085, 0.86), (0.22, 0.16, 0.03), ux=(1, 0, 0), uy=(0, 0.98, s * 0.17))
        for k in range(3):
            model.box("ink", (0.37 + k * 0.05, s * 0.085, 0.879), (0.012, 0.11, 0.004), ux=(1, 0, 0), uy=(0, 0.98, s * 0.17))


# ------------------------------------------------------------------------------------- chairs

@piece
def ladder_chair(model, p):
    """A ladder-back chair with a rush seat. roles: wood, rush."""
    for y in (-0.19, 0.19):
        model.segment("wood", (0.18, y, 0), (0.18, y, 0.47), 0.024, 0.024, sides=6)
        model.segment("wood", (-0.18, y, 0), (-0.24, y, 1.08), 0.027, 0.024, sides=6)
        model.segment("wood", (-0.18, y, 0.2), (0.18, y, 0.2), 0.016, 0.016, sides=5)
    model.box("rush", (0, 0, 0.45), (0.42, 0.44, 0.05))
    for k, z in enumerate((0.62, 0.78, 0.95)):
        model.box("wood", (-0.205 - k * 0.012, 0, z), (0.025, 0.36, 0.08))


@piece
def armchair(model, p):
    """A heavy joined armchair with a panelled back and a cushion. roles: wood, trim, cloth."""
    model.box("wood", (0, 0, 0.36), (0.52, 0.56, 0.14))
    for y in (-0.26, 0.26):
        model.box("trim", (0.22, y, 0.34), (0.07, 0.07, 0.68))
        model.box("trim", (-0.23, y, 0.6), (0.07, 0.07, 1.2))
        model.box("wood", (0, y, 0.69), (0.54, 0.09, 0.05))
    model.box("wood", (-0.24, 0, 0.82), (0.05, 0.48, 0.7))
    model.box("trim", (-0.21, 0, 0.82), (0.02, 0.28, 0.4))
    model.box("trim", (-0.24, 0, 1.2), (0.08, 0.62, 0.07))
    model.box("cloth", (0.02, 0, 0.46), (0.46, 0.46, 0.07))


@piece
def settle(model, p):
    """A high-backed settle for two, boarded to the floor, a long cushion on it.
    roles: wood, trim, cloth."""
    model.box("wood", (0.02, 0, 0.22), (0.4, 1.46, 0.42))
    for k in range(3):
        model.box("trim", (0.225, -0.46 + k * 0.46, 0.22), (0.015, 0.36, 0.26))
    for k in range(6):
        model.box("wood", (-0.22, -0.61 + k * 0.244, 0.76), (0.05, 0.236, 1.02))
    model.box("trim", (-0.22, 0, 1.28), (0.1, 1.54, 0.07))
    for y in (-0.74, 0.74):
        model.box("trim", (-0.1, y, 0.5), (0.34, 0.05, 1.0))
        model.box("trim", (0.08, y, 0.68), (0.34, 0.07, 0.05))
    model.box("cloth", (0.02, 0, 0.46), (0.36, 1.38, 0.06))


@piece
def log_stool(model, p):
    """A seat sawn from a log, its bark on. roles: bark, cut."""
    model.segment("bark", (0, 0, 0), (0, 0, 0.43), 0.24, 0.21, sides=11)
    model.segment("cut", (0, 0, 0.43), (0, 0, 0.46), 0.2, 0.2, sides=11, smooth=False)


@piece
def cushion_stool(model, p):
    """A joined stool on turned legs with a tasselled cushion. roles: wood, trim, cloth."""
    for x in (-0.15, 0.15):
        for y in (-0.15, 0.15):
            turned(model, "trim", x, y, 0, 0.38, 0.03)
    model.box("wood", (0, 0, 0.39), (0.42, 0.42, 0.06))
    model.blob("cloth", (0, 0, 0.45), 0.2, scale=(1.05, 1.05, 0.35), rough=0.04, subdivisions=2)


@piece
def panel_bench(model, p):
    """A bench with shaped board ends and a stuffed runner. roles: wood, trim, cloth."""
    model.box("wood", (0, 0, 0.41), (1.5, 0.34, 0.05))
    model.box("trim", (0, 0.12, 0.33), (1.4, 0.04, 0.12))
    model.box("trim", (0, -0.12, 0.33), (1.4, 0.04, 0.12))
    for x in (-0.62, 0.62):
        model.box("trim", (x, 0, 0.3), (0.07, 0.3, 0.2))
        for y in (-0.11, 0.11):
            model.box("trim", (x, y, 0.1), (0.07, 0.1, 0.2))
    model.box("cloth", (0, 0, 0.45), (1.3, 0.3, 0.04))


# ------------------------------------------------------------------------------------ hearths

def flames(model, x, z, wide=0.3, role="fire"):
    for i in range(3):
        y = -wide * 0.6 + i * wide * 0.6
        model.segment("log", (x - 0.14, y * 0.7, z), (x + 0.12, y, z + 0.04), 0.045, 0.045, sides=6)
    model.blob(role, (x, 0, z + 0.13), 0.17, scale=(0.8, wide * 4.2, 1.3), rough=0.4, subdivisions=1, smooth=False)


def pot(model, x, y, z, r=0.14, role="metal"):
    model.blob(role, (x, y, z), r, scale=(1, 1, 0.9), rough=0.02, subdivisions=2)
    model.segment(role, (x, y, z + r * 0.6), (x, y, z + r * 0.85), r * 0.72, r * 0.8, sides=10)


def courses(model, role, x, y0, y1, z0, z1, out, tall=0.11, long=0.26):
    """Bricks or blocks laid in courses over a face at x looking toward +x."""
    rng = model.rng
    row = 0
    z = z0
    while z < z1 - 0.02:
        y = y0 - (long / 2 if row % 2 else 0)
        while y < y1:
            a, b = max(y, y0), min(y + long, y1)
            if b - a > 0.05:
                r = f"{role}_alt" if rng.random() < 0.3 else role
                model.box(r, (x, (a + b) / 2, z + tall / 2), (out, b - a - 0.018, min(tall, z1 - z) - 0.018))
            y += long
        z += tall
        row += 1


def side_courses(model, role, x0, x1, y, z0, z1, out, tall=0.11, long=0.26):
    """The same over a face at y looking toward -y or +y (the box stands out both ways)."""
    rng = model.rng
    row = 0
    z = z0
    while z < z1 - 0.02:
        x = x0 - (long / 2 if row % 2 else 0)
        while x < x1:
            a, b = max(x, x0), min(x + long, x1)
            if b - a > 0.05:
                r = f"{role}_alt" if rng.random() < 0.3 else role
                model.box(r, ((a + b) / 2, y, z + tall / 2), (b - a - 0.018, out, min(tall, z1 - z) - 0.018))
            x += long
        z += tall
        row += 1


def hood(model, roles, z0, z1, n, deep0, deep1, half0, half1):
    """A smoke hood against the wall at x = -0.5, tapering as it climbs: from deep0 out and half0
    to either side at z0 to deep1 and half1 at z1, in n bands taking the roles in turn."""
    def ring(t):
        s = t ** 0.8
        x, w, z = -0.5 + deep0 + (deep1 - deep0) * s, half0 + (half1 - half0) * s, z0 + (z1 - z0) * t
        return [(-0.5, -w, z), (x, -w, z), (x, w, z), (-0.5, w, z)]
    for k in range(n):
        model.solid(roles[k % len(roles)], ring(k / n) + ring((k + 1) / n),
                    [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


@piece
def brick_fireplace(model, p):
    """A brick fireplace with an arched mouth and an oak mantel, jugs and a candle on it.
    roles: brick, brick_alt, mortar, wood, cave, fire, log, metal, clay, pewter, candle."""
    model.box("mortar", (0.0, 0, 0.05), (1.0, 1.7, 0.1))                       # the hearthstone
    for y in (-0.62, 0.62):
        model.box("mortar", (-0.1, y, 0.65), (0.7, 0.4, 1.1))
        courses(model, "brick", 0.26, y - 0.2, y + 0.2, 0.1, 1.2, 0.05)
    model.box("mortar", (-0.1, 0, 1.06), (0.7, 1.0, 0.3))
    courses(model, "brick", 0.26, -0.42, 0.42, 0.98, 1.2, 0.05)
    model.box("cave", (-0.2, 0, 0.5), (0.5, 0.86, 0.85))
    model.box("wood", (0.05, 0, 1.26), (0.72, 1.82, 0.1))                      # the mantel
    model.box("mortar", (-0.2, 0, 1.95), (0.5, 1.2, 1.3))                      # the breast
    courses(model, "brick", 0.06, -0.6, 0.6, 1.31, 2.6, 0.05)
    for y in (-0.6, 0.6):
        side_courses(model, "brick", -0.45, 0.05, y, 1.31, 2.6, 0.05)
    for y in (-0.82, 0.82):
        side_courses(model, "brick", -0.45, 0.25, y, 0.1, 1.2, 0.05)
    flames(model, 0.12, 0.14)
    jug(model, 0.25, -0.62, 1.31)
    cup(model, 0.27, -0.35, 1.31)
    candle(model, 0.27, 0.6, 1.31, 0.12)


@piece
def great_hearth(model, p):
    """An inn's great hearth: stone jambs under an oak bressummer, a sloped hood, a cauldron
    on a chain over the fire. roles: stone, stone_alt, mortar, wood, cave, fire, log, metal."""
    model.box("mortar", (0.05, 0, 0.06), (1.2, 2.4, 0.12))
    courses(model, "stone", 0.63, -1.18, 1.18, 0.0, 0.12, 0.06, 0.12, 0.4)
    for y in (-1.0, 1.0):
        model.box("mortar", (-0.05, y, 0.75), (0.95, 0.4, 1.3))
        courses(model, "stone", 0.42, y - 0.2, y + 0.2, 0.12, 1.4, 0.06, 0.21, 0.4)
        side_courses(model, "stone", -0.5, 0.42, y + math.copysign(0.2, y), 0.12, 1.4, 0.06, 0.21, 0.4)
    model.box("cave", (-0.3, 0, 0.7), (0.5, 1.6, 1.2))
    model.box("wood", (0.12, 0, 1.5), (0.72, 2.5, 0.22))                       # the bressummer
    hood(model, ("stone", "stone_alt"), 1.61, 2.8, 7, 0.95, 0.5, 1.12, 0.55)
    flames(model, 0.12, 0.16, 0.42)
    model.segment("metal", (0.12, 0, 0.95), (0.12, 0, 1.4), 0.014, 0.014, sides=4)
    pot(model, 0.12, 0, 0.78, 0.2)
    for y in (-0.5, 0.52):  # firedogs
        model.segment("metal", (0.38, y, 0.12), (0.38, y, 0.5), 0.022, 0.022, sides=5)
        model.blob("metal", (0.38, y, 0.52), 0.04, rough=0, subdivisions=1)


@piece
def plaster_hearth(model, p):
    """A raised stone hearth under a limewashed hood that tapers to the wall, a copper pan
    hung on it. roles: plaster, stone, stone_alt, mortar, wood, cave, fire, log, copper, metal."""
    model.box("mortar", (0, 0, 0.22), (1.08, 1.36, 0.42))
    courses(model, "stone", 0.54, -0.68, 0.68, 0.0, 0.42, 0.05, 0.14, 0.3)
    for y in (-0.68, 0.68):
        side_courses(model, "stone", -0.52, 0.54, y, 0.0, 0.42, 0.05, 0.14, 0.3)
    model.box("wood", (0, 0, 0.455), (1.12, 1.42, 0.05))
    model.box("cave", (-0.46, 0, 0.75), (0.1, 1.1, 0.56))
    for y in (-0.6, 0.6):
        model.box("plaster", (-0.2, y, 0.8), (0.6, 0.12, 0.66))
    hood(model, ("plaster",), 1.12, 2.62, 6, 0.92, 0.41, 0.7, 0.31)
    model.box("wood", (-0.03, 0, 1.12), (0.98, 1.46, 0.09))
    flames(model, 0.05, 0.5, 0.26)
    model.segment("copper", (0.47, 0.42, 1.0), (0.5, 0.42, 1.0), 0.13, 0.13, sides=12)
    model.segment("copper", (0.48, 0.42, 1.0), (0.48, 0.42, 1.18), 0.016, 0.016, sides=4)
    pot(model, 0.36, -0.46, 0.58, 0.11, "copper")


@piece
def cobble_hearth(model, p):
    """A cottager's hearth of field stones, a black pot on a tripod before it. roles: stone,
    stone_alt, cave, fire, log, metal."""
    rng = model.rng
    for k in range(5):
        w = 1.25 - 0.14 * k
        for j in range(5):
            for x in (-0.38, -0.02) if k < 3 else (-0.3,):
                y = -w / 2 + (j + 0.5) * w / 5
                if x > -0.1 and abs(y) < 0.3 and k < 3:
                    continue        # the mouth
                model.blob("stone_alt" if rng.random() < 0.35 else "stone", (x, y, 0.2 + k * 0.4), 0.25,
                           scale=(1.05, w / 1.7 + 0.1, 1), rough=0.18, subdivisions=2, smooth=False)
    model.box("stone", (-0.3, 0, 1.0), (0.4, 0.9, 1.9))
    model.box("stone_alt", (0.02, 0, 1.2), (0.46, 1.1, 0.14))                  # the lintel stone
    model.box("cave", (-0.12, 0, 0.6), (0.1, 0.62, 0.95))
    for a in range(9):      # a ring of stones round the fire
        t = -1.35 + a * 0.34
        model.blob("stone", (0.12 + math.cos(t) * 0.4, math.sin(t) * 0.5, 0.05), 0.1, rough=0.2, subdivisions=1, smooth=False)
    flames(model, 0.16, 0.05, 0.24)
    top = Vector((0.2, 0, 0.95))
    for k in range(3):
        a = k * math.tau / 3 + 0.5
        model.segment("metal", (0.2 + math.cos(a) * 0.3, math.sin(a) * 0.34, 0), top, 0.015, 0.015, sides=4)
    pot(model, 0.2, 0, 0.55, 0.15)


@piece
def bread_oven(model, p):
    """A baker's oven: a brick dome on a square base, its arched mouth glowing, a peel leant
    beside it, loaves cooling. roles: brick, brick_alt, mortar, plaster, cave, fire, log, wood, bread."""
    model.box("mortar", (0, 0, 0.4), (1.44, 1.44, 0.8))
    courses(model, "brick", 0.72, -0.72, 0.72, 0.0, 0.78, 0.05)
    for y in (-0.72, 0.72):
        side_courses(model, "brick", -0.7, 0.72, y, 0.0, 0.78, 0.05)
    model.box("wood", (0.72, 0, 0.82), (0.22, 1.5, 0.06))
    model.blob("plaster", (-0.08, 0, 0.82), 0.66, scale=(1, 1.04, 1.0), rough=0.03, subdivisions=3)
    model.box("mortar", (0.42, 0, 1.08), (0.34, 0.72, 0.5))
    courses(model, "brick", 0.6, -0.36, 0.36, 0.84, 1.36, 0.04, 0.1, 0.18)
    model.box("cave", (0.625, 0, 1.02), (0.02, 0.44, 0.34))
    model.blob("fire", (0.63, 0, 0.94), 0.12, scale=(0.25, 1.5, 0.9), rough=0.4, subdivisions=1, smooth=False)
    model.segment("mortar", (-0.35, 0, 1.3), (-0.35, 0, 2.5), 0.2, 0.17, sides=8)
    model.segment("wood", (0.76, 0.56, 0.0), (0.5, 0.7, 1.7), 0.02, 0.02, sides=5)     # the peel
    model.box("wood", (0.48, 0.71, 1.8), (0.03, 0.26, 0.34))
    for y in (-0.6, -0.38):
        loaf(model, 0.72, y, 0.85)


@piece
def tiled_stove(model, p):
    """A tall stove of glazed tiles on feet, its iron door ajar on the fire, a warm bench round
    its foot. roles: tile, tile_alt, stone, cave, fire, metal."""
    model.box("stone", (0, 0, 0.2), (0.98, 0.98, 0.12))
    for x in (-0.4, 0.4):
        for y in (-0.4, 0.4):
            model.box("stone", (x, y, 0.07), (0.12, 0.12, 0.14))

    def block(w, z0, z1, n):
        model.box("tile", (0, 0, (z0 + z1) / 2), (w, w, z1 - z0))
        rows = max(1, round((z1 - z0) / (w / n)))
        c, h = w / n, (z1 - z0) / rows
        for i in range(n):
            for j in range(rows):
                role = "tile_alt" if (i + j) % 2 else "tile"
                q, z = -w / 2 + (i + 0.5) * c, z0 + (j + 0.5) * h
                for s in (-1, 1):
                    model.box(role, (s * w / 2, q, z), (0.04, c - 0.03, h - 0.03))
                    model.box(role, (q, s * w / 2, z), (c - 0.03, 0.04, h - 0.03))
    block(0.84, 0.26, 1.06, 3)
    model.box("stone", (0, 0, 1.1), (0.92, 0.92, 0.08))
    block(0.62, 1.14, 1.92, 2)
    model.box("stone", (0, 0, 1.96), (0.7, 0.7, 0.08))
    model.segment("tile", (0, 0, 2.0), (0, 0, 2.2), 0.26, 0.1, sides=8)
    model.box("cave", (0.45, 0, 0.6), (0.02, 0.34, 0.36))
    model.blob("fire", (0.46, 0, 0.54), 0.1, scale=(0.25, 1.2, 1.1), rough=0.4, subdivisions=1, smooth=False)
    model.box("metal", (0.54, 0.24, 0.6), (0.2, 0.02, 0.36))


# --------------------------------------------------------------------------------------- beds
# Every mattress's top is at 0.5 m and its pillow at -x, where the game lays a sleeper's head.

@piece
def cot(model, p):
    """A narrow rope cot with a straw tick and a patched blanket. roles: wood, straw, cloth,
    cloth_alt, linen."""
    for y in (-0.38, 0.38):
        model.box("wood", (0, y, 0.3), (1.9, 0.07, 0.09))
        for x in (-0.9, 0.9):
            model.box("wood", (x, y, 0.28), (0.08, 0.08, 0.56))
    for x in (-0.9, 0.9):
        model.box("wood", (x, 0, 0.3), (0.07, 0.76, 0.09))
    model.box("straw", (0, 0, 0.41), (1.8, 0.72, 0.16))
    model.box("linen", (-0.7, 0, 0.53), (0.32, 0.54, 0.1))
    for i in range(4):      # the blanket's patches
        for j in range(3):
            model.box("cloth" if (i + j) % 2 else "cloth_alt", (-0.2 + i * 0.28, -0.25 + j * 0.25, 0.5), (0.285, 0.255, 0.04))
    for s in (-1, 1):
        model.box("cloth", (0.22, s * 0.385, 0.42), (1.12, 0.03, 0.16))


@piece
def posted_bed(model, p):
    """A fine bed: four turned posts, a carved headboard, a striped coverlet and two pillows.
    roles: wood, trim, cloth, cloth_alt, linen."""
    model.box("wood", (0, 0, 0.22), (2.04, 1.16, 0.22))
    model.box("linen", (0, 0, 0.41), (1.94, 1.08, 0.16))
    for y in (-0.55, 0.55):
        turned(model, "trim", -1.0, y, 0, 1.45, 0.05)
        turned(model, "trim", 1.0, y, 0, 0.95, 0.05)
        model.blob("trim", (-1.0, y, 1.49), 0.06, rough=0, subdivisions=1)
        model.blob("trim", (1.0, y, 0.99), 0.06, rough=0, subdivisions=1)
    model.box("wood", (-1.0, 0, 0.75), (0.06, 1.06, 0.7))
    model.box("trim", (-0.96, 0, 0.85), (0.02, 0.6, 0.34))
    model.box("wood", (1.0, 0, 0.5), (0.06, 1.06, 0.3))
    for y in (-0.26, 0.26):
        model.box("linen", (-0.75, y, 0.54), (0.34, 0.46, 0.12))
    model.box("cloth", (0.22, 0, 0.505), (1.44, 1.14, 0.05))
    for x in (-0.36, 0.1, 0.56):
        model.box("cloth_alt", (x, 0, 0.51), (0.12, 1.15, 0.05))
    for s in (-1, 1):
        model.box("cloth", (0.22, s * 0.575, 0.38), (1.44, 0.03, 0.26))


@piece
def panel_bed(model, p):
    """A boarded bed with a tall panelled head and low panelled sides, painted, a plain quilt
    with a wide hem. roles: wood, trim, cloth, cloth_alt, linen."""
    model.box("wood", (0, 0, 0.21), (2.0, 1.06, 0.38))
    for s in (-1, 1):
        for k in range(3):
            model.box("trim", (-0.62 + k * 0.62, s * 0.535, 0.22), (0.5, 0.015, 0.22))
    model.box("linen", (0.02, 0, 0.43), (1.84, 0.94, 0.12))
    model.box("wood", (-0.99, 0, 0.62), (0.07, 1.1, 1.24))
    for y in (-0.27, 0.27):
        model.box("trim", (-0.945, y, 0.85), (0.02, 0.42, 0.5))
    model.box("trim", (-0.99, 0, 1.27), (0.14, 1.2, 0.07))
    model.box("wood", (0.99, 0, 0.34), (0.07, 1.1, 0.68))
    model.box("trim", (1.03, 0, 0.36), (0.015, 0.86, 0.4))
    model.box("linen", (-0.74, 0, 0.54), (0.34, 0.8, 0.12))
    model.box("cloth", (0.2, 0, 0.5), (1.44, 0.98, 0.05))
    model.box("cloth_alt", (-0.44, 0, 0.505), (0.18, 0.98, 0.06))
    model.box("cloth_alt", (0.78, 0, 0.502), (0.12, 0.98, 0.06))


# ------------------------------------------------------------------------- chests and cupboards

def box_with_lid(model, depth, width, body, lid_deg, front):
    """A chest's body, its lock at +x, and the axes of its lid (hinged along the back):
    returns (hinge, ux, uz) for the piece to build the lid on."""
    wall = 0.05
    if lid_deg <= 0:
        model.box("wood", (0, 0, body / 2 + 0.03), (depth, width, body - 0.06))
    else:
        mid = body / 2 + 0.03
        for s in (-1, 1):
            model.box("wood", (0, s * (width - wall) / 2, mid), (depth, wall, body - 0.06))
            model.box("wood", (s * (depth - wall) / 2, 0, mid), (wall, width - 2 * wall, body - 0.06))
        model.box("cave", (0, 0, body - 0.12), (depth - 2 * wall, width - 2 * wall, 0.02))
        model.blob("linen", (0.02, -0.18, body - 0.06), 0.12, scale=(1, 1.4, 0.6), rough=0.25, subdivisions=1, smooth=False)
    a = math.radians(lid_deg)
    ux = Vector((math.cos(a), 0, math.sin(a)))
    uz = Vector((-math.sin(a), 0, math.cos(a)))
    return Vector((-depth / 2, 0, body)), ux, uz


@piece
def sea_chest(model, p):
    """A sailor's chest with a barrel lid, iron straps and rope beckets; `lid_deg` (a state)
    opens it. roles: wood, metal, rope, cave, linen."""
    d, w, body = 0.55, 0.95, 0.4
    hinge, ux, uz = box_with_lid(model, d, w, body, p.get("lid_deg", 0), 1)
    n = 6
    for y0, y1, r, role in [(-w / 2, w / 2, d / 2, "wood")] + [(y - 0.03, y + 0.03, d / 2 + 0.015, "metal") for y in (-0.32, 0, 0.32)]:
        ring = [(d / 2 - math.cos(math.pi * k / n) * r, math.sin(math.pi * k / n) * r * 0.75) for k in range(n + 1)]
        verts = [hinge + ux * a + uz * b + Vector((0, y, 0)) for y in (y0, y1) for a, b in ring]
        m = n + 1
        faces = [tuple(reversed(range(m))), tuple(range(m, 2 * m))]
        faces += [(k, (k + 1) % m, m + (k + 1) % m, m + k) for k in range(m)]
        model.solid(role, verts, faces)
    for y in (-0.32, 0.32):
        model.box("metal", (0, y, body / 2), (d + 0.02, 0.06, body))
    model.box("metal", (d / 2 + 0.012, 0, body - 0.08), (0.02, 0.13, 0.15))
    for s in (-1, 1):
        for k in range(4):
            a0, a1 = math.pi * k / 4, math.pi * (k + 1) / 4
            f = lambda a: (math.cos(a) * 0.1, s * (w / 2 + 0.03), 0.28 - math.sin(a) * 0.1)
            model.segment("rope", f(a0), f(a1), 0.018, 0.018, sides=5)


@piece
def coffer(model, p):
    """A panelled coffer on feet with painted panels; `lid_deg` (a state) opens it.
    roles: wood, trim, metal, cave, linen."""
    d, w, body = 0.55, 1.0, 0.48
    hinge, ux, uz = box_with_lid(model, d, w, body, p.get("lid_deg", 0), 1)
    for k in range(3):
        model.box("trim", (d / 2 + 0.006, -0.32 + k * 0.32, 0.26), (0.02, 0.24, 0.28))
        model.box("metal", (d / 2 + 0.018, -0.32 + k * 0.32, 0.26), (0.012, 0.08, 0.08), ux=(1, 0, 0), uy=(0, 1, 1))
    for s in (-1, 1):
        model.box("trim", (0, s * (w / 2 + 0.006), 0.26), (0.36, 0.02, 0.26))
        for x in (-0.2, 0.2):
            model.box("wood", (x, s * 0.42, 0.05), (0.12, 0.12, 0.1))
    model.box("wood", hinge + ux * (d / 2) + uz * 0.035, (d + 0.06, w + 0.06, 0.07), ux=ux, uy=(0, 1, 0))
    model.box("trim", hinge + ux * (d / 2) + uz * 0.075, (d - 0.12, w - 0.14, 0.02), ux=ux, uy=(0, 1, 0))


def carcass(model, d, w, h, shelves, back=True):
    for y in (-w / 2 + 0.03, w / 2 - 0.03):
        model.box("wood", (0, y, h / 2), (d, 0.06, h))
    if back:
        model.box("trim", (-d / 2 + 0.015, 0, h / 2), (0.03, w - 0.1, h - 0.04))
    for z in shelves:
        model.box("wood", (0, 0, z), (d, w - 0.06, 0.04))


@piece
def bookcase(model, p):
    """A bookcase: rows of bound books, scrolls on the top shelf, dust and all.
    roles: wood, trim, book_a, book_b, book_c, paper."""
    rng = model.rng
    carcass(model, 0.38, 1.3, 1.95, (0.08, 0.53, 0.98, 1.43, 1.93))
    for z in (0.1, 0.55, 1.0):
        y = -0.56
        while y < 0.5:
            t = rng.uniform(0.05, 0.09)
            h = rng.uniform(0.24, 0.36)
            if rng.random() < 0.12:
                y += 0.12
                continue
            model.box(rng.choice(("book_a", "book_b", "book_c")), (0.02, y + t / 2, z + h / 2), (0.26, t - 0.008, h))
            y += t
    for k in range(6):
        y = -0.48 + k * 0.17 + rng.uniform(-0.02, 0.02)
        model.segment("paper", (-0.1, y, 1.5 + (k % 2) * 0.07), (0.16, y, 1.5 + (k % 2) * 0.07), 0.04, 0.04, sides=7)


@piece
def dresser(model, p):
    """A kitchen dresser: a cupboard below, a rack of plates and hanging cups above.
    roles: wood, trim, pewter, clay, metal."""
    model.box("wood", (0, 0, 0.42), (0.48, 1.48, 0.84))
    model.box("wood", (0.02, 0, 0.87), (0.54, 1.56, 0.06))
    for y in (-0.37, 0.37):
        model.box("trim", (0.245, y, 0.42), (0.02, 0.6, 0.64))
        model.segment("metal", (0.25, y * 0.35, 0.5), (0.29, y * 0.35, 0.5), 0.02, 0.02, sides=5)
    for y in (-0.7, 0.7):
        model.box("wood", (-0.1, y, 1.4), (0.26, 0.06, 1.0))
    model.box("trim", (-0.21, 0, 1.4), (0.03, 1.38, 1.0))
    for z in (1.22, 1.58, 1.9):
        model.box("wood", (-0.1, 0, z), (0.26, 1.46, 0.04))
    for z in (0.91, 1.25, 1.61):
        for k in range(4):
            y = -0.5 + k * 0.33
            if z > 1.5 and k % 2:
                jug(model, -0.05, y, z, "clay", 0.9)
            else:
                model.segment("pewter" if (k + round(z * 3)) % 3 else "clay", (-0.13, y, z + 0.13), (-0.1, y, z + 0.13), 0.12, 0.13, sides=12)
    jug(model, 0.14, -0.5, 0.9)
    bowl(model, 0.12, 0.35, 0.9, r=0.13)


@piece
def press(model, p):
    """A tall cupboard with two panelled doors and a cornice. roles: wood, trim, metal."""
    model.box("wood", (0, 0, 0.92), (0.52, 1.08, 1.76))
    model.box("wood", (0.01, 0, 1.84), (0.62, 1.2, 0.1))
    model.box("wood", (0.01, 0, 0.06), (0.58, 1.14, 0.12))
    for y in (-0.255, 0.255):
        for z, h in ((0.52, 0.66), (1.3, 0.72)):
            model.box("trim", (0.262, y, z), (0.02, 0.4, h))
            model.box("wood", (0.275, y, z), (0.015, 0.22, h - 0.22))
        model.segment("metal", (0.27, y * 0.2, 0.95), (0.31, y * 0.2, 0.95), 0.022, 0.022, sides=5)


@piece
def larder(model, p):
    """Larder shelves: cheeses, crocks, loaves and a ham hung at the side. roles: wood, trim,
    cheese, clay, bread, meat, linen."""
    carcass(model, 0.42, 1.4, 1.7, (0.1, 0.62, 1.14, 1.68), back=False)
    for y, r in ((-0.42, 0.17), (0.0, 0.15), (0.38, 0.17)):
        model.segment("cheese", (0, y, 0.64), (0, y, 0.76), r, r, sides=12)
    model.segment("cheese", (0, -0.42, 0.76), (0, -0.42, 0.86), 0.14, 0.14, sides=12)
    for y in (-0.45, -0.15, 0.15):
        model.segment("clay", (0, y, 0.12), (0, y, 0.4), 0.1, 0.13, sides=9)
        model.segment("linen", (0, y, 0.4), (0, y, 0.43), 0.14, 0.14, sides=9)
    for y in (-0.4, -0.1):
        loaf(model, 0, y, 1.16)
    jug(model, 0, 0.25, 1.16)
    jug(model, 0, 0.45, 1.16, s=1.2)
    model.blob("meat", (0.1, 0.48, 0.34), 0.15, scale=(0.8, 0.8, 1.3), rough=0.1, subdivisions=2)


@piece
def remedy_shelf(model, p):
    """An apothecary's wall: drawers below, rows of coloured bottles and crocks above.
    roles: wood, trim, metal, glass, glass_alt, clay, paper."""
    rng = model.rng
    model.box("wood", (0, 0, 0.45), (0.42, 1.4, 0.9))
    for i in range(5):
        for j in range(3):
            y, z = -0.54 + i * 0.27, 0.18 + j * 0.28
            model.box("trim", (0.215, y, z), (0.02, 0.23, 0.23))
            model.segment("metal", (0.22, y, z), (0.25, y, z), 0.018, 0.018, sides=5)
    for y in (-0.67, 0.67):
        model.box("wood", (-0.05, y, 1.4), (0.3, 0.06, 1.0))
    model.box("trim", (-0.18, 0, 1.4), (0.03, 1.3, 1.0))
    for z in (1.28, 1.62, 1.92):
        model.box("wood", (-0.05, 0, z), (0.3, 1.34, 0.04))
    for z in (0.91, 1.3, 1.64):
        for k in range(7):
            y = -0.54 + k * 0.18 + rng.uniform(-0.02, 0.02)
            role = rng.choice(("glass", "glass", "glass_alt", "glass_alt", "clay", "paper"))
            h = rng.uniform(0.12, 0.19)
            model.segment(role, (0, y, z), (0, y, z + h), 0.055, 0.05, sides=7)
            if role.startswith("glass"):
                model.segment(role, (0, y, z + h), (0, y, z + h + 0.06), 0.02, 0.02, sides=5)


@piece
def cask_rack(model, p):
    """Casks lying in a cradle, two below and one above, tapped at the front, a jug under the
    tap. roles: wood, trim, metal, clay."""
    def lying(y, z, r=0.31):
        a, m, b = Vector((-0.4, y, z)), Vector((0, y, z)), Vector((0.4, y, z))
        model.segment("wood", a, m, r * 0.86, r, sides=14)
        model.segment("wood", m, b, r, r * 0.86, sides=14)
        for x in (-0.33, -0.14, 0.14, 0.33):
            rr = r * (1 - 0.14 * abs(x) / 0.4) + 0.012
            model.segment("metal", (x - 0.02, y, z), (x + 0.02, y, z), rr, rr, sides=14, smooth=False)
        model.segment("trim", (0.4, y, z), (0.405, y, z), r * 0.74, r * 0.74, sides=14, smooth=False)
        model.segment("trim", (0.4, y, z - 0.16), (0.52, y, z - 0.16), 0.025, 0.02, sides=6)
    for x in (-0.26, 0.26):
        model.box("trim", (x, 0, 0.09), (0.1, 1.44, 0.18))
    lying(-0.34, 0.46)
    lying(0.34, 0.46)
    lying(0.0, 1.0)
    jug(model, 0.5, 0.34, 0.0, "clay", 1.1)


@piece
def cloth_shelf(model, p):
    """A draper's shelves of rolled and folded cloth in many colours. roles: wood, trim,
    cloth, cloth_alt, linen, cloth_c."""
    rng = model.rng
    carcass(model, 0.46, 1.5, 1.8, (0.1, 0.66, 1.22, 1.78))
    dyes = ("cloth", "cloth_alt", "linen", "cloth_c")
    for z in (0.12, 0.68):
        for k in range(5):
            y = -0.56 + k * 0.28
            for j in range(rng.randint(2, 4)):
                model.box(rng.choice(dyes), (0.02, y, z + 0.05 + j * 0.095), (0.36, 0.25, 0.088))
    for k in range(6):
        y = -0.58 + k * 0.23
        model.segment(rng.choice(dyes), (-0.18, y, 1.34), (0.24, y, 1.34), 0.095, 0.095, sides=9)
        if k % 2:
            model.segment(rng.choice(dyes), (-0.18, y - 0.11, 1.5), (0.24, y - 0.11, 1.5), 0.09, 0.09, sides=9)


# --------------------------------------------------------------------------- floors and walls

@piece
def round_rug(model, p):
    """A braided round rug. roles: cloth, cloth_alt, linen."""
    for k, (r, role) in enumerate(((0.95, "cloth"), (0.8, "linen"), (0.7, "cloth_alt"), (0.48, "cloth"), (0.3, "linen"), (0.2, "cloth_alt"))):
        model.segment(role, (0, 0, 0), (0, 0, 0.006 + k * 0.003), r, r, sides=28, smooth=False)


@piece
def woven_rug(model, p):
    """A woven carpet, a border, a diamond row down the middle, fringed ends. Lies along x.
    roles: cloth, cloth_alt, linen."""
    model.box("cloth", (0, 0, 0.004), (2.2, 1.4, 0.008))
    model.box("linen", (0, 0, 0.008), (2.04, 1.24, 0.008))
    model.box("cloth_alt", (0, 0, 0.011), (1.94, 1.14, 0.008))
    model.box("cloth", (0, 0, 0.014), (1.7, 0.9, 0.008))
    for x in (-0.56, 0, 0.56):
        model.box("linen", (x, 0, 0.017), (0.42, 0.42, 0.008), ux=(1, 1, 0), uy=(-1, 1, 0))
        model.box("cloth_alt", (x, 0, 0.02), (0.28, 0.28, 0.008), ux=(1, 1, 0), uy=(-1, 1, 0))
    for s in (-1, 1):
        for k in range(14):
            model.box("linen", (s * 1.14, -0.65 + k * 0.1, 0.003), (0.1, 0.03, 0.006))


@piece
def hide_rug(model, p):
    """A fleece or hide thrown on the floor. roles: cloth, cloth_alt."""
    n = 22
    verts = [(0, 0, 0.03)]
    for k in range(n):
        a = k * math.tau / n
        r = 0.62 + 0.2 * abs(math.cos(a * 2)) ** 2 + 0.05 * math.sin(a * 7)
        verts.append((math.cos(a) * r * 1.15, math.sin(a) * r * 0.8, 0.004))
    model.add("cloth", verts, [(0, k + 1, (k + 1) % n + 1) for k in range(n)], smooth=True)
    model.box("cloth_alt", (0, 0, 0.034), (1.0, 0.16, 0.008))


# Hangings: the wall's face is at x = 0 and they hang a little out from it, so a map sets them
# at x = 0 (yaw 0) or y = 0 (yaw 270).

def on_wall(model, role, y, z, size, x=0.04, thick=0.03):
    model.box(role, (x, y, z), (thick, size[0], size[1]))


@piece
def tapestry(model, p):
    """A woven hanging on a pole: a border, a tree or a beast in the middle (`device` 0 a tree,
    1 a stag, 2 a lozenge field). roles: cloth, cloth_alt, linen, wood."""
    model.segment("wood", (0.07, -0.8, 2.3), (0.07, 0.8, 2.3), 0.03, 0.03, sides=6)
    on_wall(model, "cloth", 0, 1.55, (1.4, 1.46), 0.05)
    for y in (-0.62, 0.62):
        on_wall(model, "cloth_alt", y, 1.55, (0.08, 1.34), 0.07, 0.02)
    for z in (0.92, 2.18):
        on_wall(model, "cloth_alt", 0, z, (1.32, 0.08), 0.07, 0.02)
    for k in range(9):
        on_wall(model, "linen", -0.64 + k * 0.16, 0.79, (0.05, 0.08), 0.05, 0.02)
    device = int(p.get("device", 0))
    if device == 0:
        on_wall(model, "linen", 0, 1.25, (0.08, 0.5), 0.07, 0.02)
        for y, z, r in ((0, 1.78, 0.2), (-0.24, 1.6, 0.16), (0.24, 1.6, 0.16)):
            model.segment("linen", (0.06, y, z), (0.08, y, z), r, r, sides=10, smooth=False)
        for y, z in ((0, 1.8), (-0.24, 1.6), (0.26, 1.62), (0.1, 1.68)):
            model.segment("cloth_alt", (0.08, y, z), (0.09, y, z), 0.045, 0.045, sides=6, smooth=False)
    elif device == 1:
        on_wall(model, "linen", 0.02, 1.5, (0.5, 0.2), 0.07, 0.02)
        for y in (-0.18, -0.08, 0.14, 0.23):
            on_wall(model, "linen", y, 1.25, (0.05, 0.34), 0.07, 0.02)
        on_wall(model, "linen", 0.28, 1.68, (0.1, 0.3), 0.07, 0.02)
        on_wall(model, "linen", 0.34, 1.82, (0.2, 0.09), 0.07, 0.02)
        for s in (-1, 1):
            on_wall(model, "linen", 0.28 + s * 0.08, 1.96, (0.035, 0.2), 0.07, 0.02)
    else:
        for i in range(3):
            for j in range(3):
                model.box("linen" if (i + j) % 2 else "cloth_alt", (0.07, -0.36 + i * 0.36, 1.19 + j * 0.36),
                          (0.02, 0.22, 0.22), uy=(0, 1, 1))


@piece
def antlers(model, p):
    """A spread of antlers on a board. roles: wood, bone."""
    on_wall(model, "wood", 0, 1.85, (0.26, 0.34), 0.05, 0.05)
    model.blob("bone", (0.1, 0, 1.9), 0.07, rough=0.1, subdivisions=1)
    for s in (-1, 1):
        pts = [Vector((0.1, s * 0.04, 1.95)), Vector((0.16, s * 0.24, 2.08)), Vector((0.16, s * 0.42, 2.26)), Vector((0.12, s * 0.46, 2.5))]
        for a, b in zip(pts, pts[1:]):
            model.segment("bone", a, b, 0.028, 0.022, sides=5)
        for q, d in ((pts[1], (0.12, 0, 0.18)), (pts[2], (0.1, s * 0.14, 0.12)), (pts[2], (0.02, -s * 0.12, 0.2))):
            model.segment("bone", q, q + Vector(d), 0.02, 0.008, sides=5)


@piece
def wall_arms(model, p):
    """A painted shield over two crossed swords. roles: cloth, cloth_alt, metal, wood."""
    for s in (-1, 1):
        a, b = Vector((0.05, -s * 0.46, 1.3)), Vector((0.05, s * 0.4, 2.3))
        d = (b - a).normalized()
        model.box("metal", (a + b) / 2, ((b - a).length, 0.07, 0.025), ux=d, uy=Vector((1, 0, 0)).cross(d))
        q = a + d * 0.2
        model.box("wood", q, (0.05, 0.26, 0.05), ux=d, uy=Vector((1, 0, 0)).cross(d))
    out = [(-0.28, 2.12), (-0.28, 1.75), (-0.18, 1.5), (0, 1.36), (0.18, 1.5), (0.28, 1.75), (0.28, 2.12)]
    model.prism("metal", out, 0.07, 0.1)
    small = [(y * 0.86, 1.78 + (z - 1.78) * 0.88) for y, z in out]
    model.prism("cloth", small, 0.1, 0.115)
    model.prism("cloth_alt", [(-0.05, 2.06), (-0.05, 1.44), (0.05, 1.44), (0.05, 2.06)], 0.115, 0.125)
    model.prism("cloth_alt", [(-0.22, 1.86), (-0.22, 1.76), (0.22, 1.76), (0.22, 1.86)], 0.115, 0.125)


@piece
def hanging_herbs(model, p):
    """Bundles of herbs and flowers drying from a rail. roles: wood, green, green_alt, flower, rope."""
    rng = model.rng
    model.segment("wood", (0.12, -0.75, 2.2), (0.12, 0.75, 2.2), 0.025, 0.025, sides=5)
    for k in range(7):
        y = -0.63 + k * 0.21
        n = rng.uniform(0.34, 0.5)
        role = ("green", "green_alt", "flower")[(k * 2 + int(p.get("mix", 0))) % 3]
        model.segment("rope", (0.12, y, 2.2), (0.12, y, 2.1), 0.02, 0.03, sides=5)
        model.segment("green", (0.12, y, 2.1), (0.12, y, 2.1 - n * 0.5), 0.03, 0.06, sides=6)
        model.blob(role, (0.12, y, 2.1 - n * 0.75), 0.09, scale=(0.9, 0.95, n * 2.4), rough=0.35, subdivisions=1, smooth=False)


@piece
def window(model, p):
    """A casement with leaded panes and painted shutters folded back. roles: wood, trim, glass,
    metal."""
    on_wall(model, "wood", 0, 1.6, (0.86, 1.06), 0.03, 0.06)
    on_wall(model, "glass", 0, 1.6, (0.7, 0.9), 0.065, 0.02)
    on_wall(model, "wood", 0, 1.6, (0.05, 0.9), 0.08, 0.03)
    for y in (-0.25, 0.25, -0.12, 0.12):
        on_wall(model, "metal", y, 1.6, (0.015, 0.9), 0.078, 0.01)
    for z in (1.3, 1.45, 1.6, 1.75, 1.9):
        on_wall(model, "metal", 0, z, (0.7, 0.015), 0.078, 0.01)
    for s in (-1, 1):
        on_wall(model, "trim", s * 0.64, 1.6, (0.38, 1.0), 0.05, 0.05)
        for z in (1.3, 1.9):
            on_wall(model, "wood", s * 0.64, z, (0.38, 0.06), 0.08, 0.02)
    on_wall(model, "wood", 0, 1.05, (1.0, 0.07), 0.1, 0.2)


@piece
def meat_rail(model, p):
    """A butcher's rail: hams, a side of bacon and strings of sausage on hooks. roles: wood,
    metal, meat, fat, sausage."""
    model.box("wood", (0.1, 0, 2.1), (0.08, 1.5, 0.1))
    for k in range(5):
        model.segment("metal", (0.14, -0.6 + k * 0.3, 2.06), (0.14, -0.6 + k * 0.3, 1.92), 0.015, 0.015, sides=4)
    for y in (-0.6, 0.3):
        model.blob("meat", (0.16, y, 1.62), 0.16, scale=(0.75, 0.8, 1.5), rough=0.08, subdivisions=2)
        model.segment("fat", (0.16, y, 1.82), (0.16, y, 1.94), 0.05, 0.03, sides=6)
    model.box("meat", (0.14, 0, 1.6), (0.07, 0.26, 0.64))
    model.box("fat", (0.18, 0, 1.6), (0.02, 0.1, 0.62))
    for j, y in enumerate((-0.34, -0.26, 0.56, 0.64)):
        for i in range(4):
            z = 1.9 - i * 0.14
            model.segment("sausage", (0.15, y, z), (0.15, y + (0.03 if i % 2 else -0.03), z - 0.12), 0.034, 0.034, sides=6)


@piece
def tool_rack(model, p):
    """A board of tools on pegs: hammer, tongs, saw, shears, a coil of rope. roles: wood,
    trim, metal, rope."""
    on_wall(model, "wood", 0, 1.65, (1.5, 0.8), 0.03, 0.04)
    x = 0.08
    model.segment("trim", (x, -0.6, 1.4), (x, -0.6, 1.85), 0.02, 0.02, sides=5)
    model.box("metal", (x, -0.6, 1.88), (0.06, 0.2, 0.08))
    for s in (-1, 1):
        model.segment("metal", (x, -0.3 + s * 0.02, 1.35), (x, -0.3 + s * 0.05, 1.95), 0.014, 0.014, sides=4)
    model.prism("metal", [(-0.1, 1.5), (0.32, 1.62), (0.32, 1.74), (-0.1, 1.78)], x - 0.01, x + 0.01)
    model.box("trim", (x, -0.14, 1.64), (0.04, 0.1, 0.22))
    for k in range(10):
        a0, a1 = k * math.tau / 10, (k + 1) * math.tau / 10
        for r in (0.13, 0.17):
            model.segment("rope", (x, 0.54 + math.cos(a0) * r, 1.65 + math.sin(a0) * r),
                          (x, 0.54 + math.cos(a1) * r, 1.65 + math.sin(a1) * r), 0.022, 0.022, sides=4)


# --------------------------------------------------------------------------- standing oddments

@piece
def candle_stand(model, p):
    """A wrought-iron stand of three candles. roles: metal, candle, fire."""
    for k in range(3):
        a = k * math.tau / 3
        u = Vector((math.cos(a), math.sin(a), 0))
        model.segment("metal", Vector((0, 0, 0.2)), u * 0.2, 0.018, 0.018, sides=5)
        model.segment("metal", Vector((0, 0, 1.1)), u * 0.18 + Vector((0, 0, 1.22)), 0.014, 0.014, sides=5)
        top = u * 0.18 + Vector((0, 0, 1.22))
        model.segment("metal", top, top + Vector((0, 0, 0.02)), 0.05, 0.05, sides=7)
        candle(model, top.x, top.y, top.z + 0.02, 0.1 + 0.05 * k, stick=False)
    model.segment("metal", (0, 0, 0.2), (0, 0, 1.12), 0.02, 0.02, sides=6)


@piece
def potted_plant(model, p):
    """A bay tree in a glazed pot (`form` 0), or a trough of flowers (`form` 1). roles: pot,
    earth, bark, green, flower."""
    if int(p.get("form", 0)) == 0:
        model.segment("pot", (0, 0, 0), (0, 0, 0.32), 0.15, 0.21, sides=12)
        model.segment("pot", (0, 0, 0.3), (0, 0, 0.36), 0.23, 0.23, sides=12)
        model.segment("earth", (0, 0, 0.36), (0, 0, 0.365), 0.19, 0.19, sides=12)
        model.segment("bark", (0, 0, 0.36), (0, 0, 0.8), 0.025, 0.02, sides=5)
        model.blob("green", (0, 0, 1.0), 0.28, rough=0.25, subdivisions=2, smooth=False)
    else:
        model.segment("pot", (0, 0, 0), (0, 0, 0.26), 0.18, 0.24, sides=12)
        model.segment("earth", (0, 0, 0.26), (0, 0, 0.265), 0.21, 0.21, sides=12)
        for k in range(11):
            a = k * 2.4
            r = 0.05 + 0.016 * k
            q = Vector((math.cos(a) * r, math.sin(a) * r, 0.26))
            t = q + Vector((math.cos(a) * 0.08, math.sin(a) * 0.08, 0.2 + model.rng.uniform(0, 0.16)))
            model.segment("green", q, t, 0.016, 0.012, sides=4)
            model.blob("green", (q + t) / 2, 0.07, rough=0.3, subdivisions=1, smooth=False)
            model.blob("flower", t, 0.05, rough=0.2, subdivisions=1, smooth=False)


@piece
def spinning_wheel(model, p):
    """A great wheel with a hank of wool. Lies along y. roles: wood, trim, wool."""
    model.box("wood", (0, 0.05, 0.42), (0.18, 0.9, 0.06), uy=(0, 1, 0.12), ux=(1, 0, 0))
    for x, y in ((-0.07, -0.34), (0.07, -0.34), (0, 0.44)):
        model.segment("trim", (x, y, 0.42), (x * 2, y * 1.1, 0), 0.022, 0.022, sides=5)
    c, r, n = Vector((0, -0.18, 0.86)), 0.36, 16
    for k in range(n):
        a0, a1 = k * math.tau / n, (k + 1) * math.tau / n
        model.segment("wood", c + Vector((0, math.cos(a0) * r, math.sin(a0) * r)), c + Vector((0, math.cos(a1) * r, math.sin(a1) * r)), 0.026, 0.026, sides=5)
        if k % 2 == 0:
            model.segment("trim", c, c + Vector((0, math.cos(a0) * r, math.sin(a0) * r)), 0.012, 0.012, sides=4)
    for x in (-0.07, 0.07):
        model.segment("trim", (x, -0.18, 0.42), (x, -0.18, 0.9), 0.02, 0.02, sides=5)
    model.segment("trim", (0, 0.38, 0.5), (0, 0.38, 0.84), 0.02, 0.02, sides=5)
    model.blob("wool", (0, 0.38, 0.86), 0.1, scale=(0.9, 0.9, 1.4), rough=0.2, subdivisions=2)


@piece
def loom(model, p):
    """An upright loom, its weaver at +x: warp threads, a web half woven, a cloth beam.
    roles: wood, trim, cloth, cloth_alt, linen."""
    for y in (-0.72, 0.72):
        model.box("wood", (-0.25, y, 0.95), (0.1, 0.1, 1.9))
        model.box("wood", (0.25, y, 0.45), (0.1, 0.1, 0.9))
        model.box("wood", (0, y, 0.82), (0.6, 0.08, 0.1))
        model.box("wood", (0, y, 0.1), (0.6, 0.08, 0.1))
    model.box("wood", (-0.25, 0, 1.86), (0.12, 1.56, 0.12))
    model.segment("trim", (-0.18, -0.7, 1.7), (-0.18, 0.7, 1.7), 0.06, 0.06, sides=8)
    model.segment("cloth", (0.25, -0.56, 0.78), (0.25, 0.56, 0.78), 0.1, 0.1, sides=9)
    model.box("trim", (0.0, 0, 0.45), (0.06, 1.4, 0.06))
    top, low = Vector((-0.2, 0, 1.68)), Vector((0.22, 0, 0.86))
    d = (low - top).normalized()
    mid = top.lerp(low, 0.45)
    for k in range(14):
        y = -0.52 + k * 0.08
        model.box("linen", (top + mid) / 2 + Vector((0, y, 0)), ((mid - top).length, 0.025, 0.015), ux=d, uy=(0, 1, 0))
    for k in range(4):
        a, b = mid.lerp(low, k / 4), mid.lerp(low, (k + 1) / 4)
        model.box("cloth_alt" if k % 2 else "cloth", (a + b) / 2, ((b - a).length, 1.1, 0.03), ux=d, uy=(0, 1, 0))


@piece
def sacks(model, p):
    """A heap of tied sacks, one slumped open on its meal. roles: sack, sack_alt, rope, meal."""
    rng = model.rng
    for k, (x, y, s) in enumerate(((-0.16, -0.22, 1.0), (-0.14, 0.24, 0.94), (0.2, 0.02, 0.86))):
        r = 0.23 * s
        role = "sack_alt" if k == 1 else "sack"
        model.blob(role, (x, y, r * 1.05), r, scale=(1, 1.05, 1.25), rough=0.14, subdivisions=2)
        if k == 2:
            model.segment(role, (x, y, r * 1.9), (x, y, r * 2.3), r * 0.7, r * 0.85, sides=10)
            model.segment("meal", (x, y, r * 2.28), (x, y, r * 2.36), r * 0.74, r * 0.6, sides=10)
        else:
            model.segment("rope", (x, y, r * 2.15), (x, y, r * 2.3), r * 0.28, r * 0.26, sides=7)
            model.segment(role, (x, y, r * 2.3), (x, y, r * 2.6), r * 0.26, r * 0.5, sides=7)


@piece
def wash_tub(model, p):
    """A staved tub of water with a cloth over its rim, a bucket by it. roles: wood, metal,
    water, linen."""
    model.segment("wood", (-0.08, 0, 0), (-0.08, 0, 0.36), 0.3, 0.36, sides=14)
    for z in (0.08, 0.27):
        model.segment("metal", (-0.08, 0, z), (-0.08, 0, z + 0.035), 0.325 + z * 0.12, 0.33 + z * 0.12, sides=14, smooth=False)
    model.segment("water", (-0.08, 0, 0.36), (-0.08, 0, 0.363), 0.31, 0.31, sides=14, smooth=False)
    model.box("linen", (0.17, 0.18, 0.34), (0.2, 0.16, 0.04), ux=(1, 0.6, 0), uy=(-0.6, 1, 0))
    model.box("linen", (0.27, 0.26, 0.24), (0.03, 0.16, 0.2), ux=(1, 0.6, 0), uy=(-0.6, 1, 0))
    model.segment("wood", (0.3, -0.26, 0), (0.3, -0.26, 0.24), 0.1, 0.13, sides=9)
    model.segment("metal", (0.3, -0.26, 0.17), (0.3, -0.26, 0.2), 0.13, 0.133, sides=9, smooth=False)


@piece
def log_pile(model, p):
    """Split logs stacked between two posts, back to -x. roles: bark, cut, trim."""
    rng = model.rng
    for y in (-0.52, 0.52):
        model.box("trim", (0, y, 0.45), (0.3, 0.06, 0.9))
    for j in range(5):
        n = 6 - j % 2
        for k in range(n):
            y, z = (k - (n - 1) / 2) * 0.165, 0.085 + j * 0.15
            r = rng.uniform(0.07, 0.082)
            e = rng.uniform(0.19, 0.23)
            model.segment("bark", (-0.2, y, z), (e, y, z), r, r, sides=7)
            model.segment("cut", (e, y, z), (e + 0.008, y, z), r * 0.85, r * 0.85, sides=7, smooth=False)


@piece
def basket(model, p):
    """A wicker basket: of apples (`fill` 0), wool (1) or loaves (2). roles: wicker, fruit,
    wool, bread."""
    model.segment("wicker", (0, 0, 0), (0, 0, 0.26), 0.2, 0.27, sides=12)
    for z in (0.08, 0.17, 0.25):
        model.segment("wicker", (0, 0, z), (0, 0, z + 0.035), 0.235 + z * 0.17, 0.24 + z * 0.17, sides=12, smooth=False)
    fill = int(p.get("fill", 0))
    if fill == 2:
        for a in (0.3, 2.0, 4.1):
            model.blob("bread", (math.cos(a) * 0.1, math.sin(a) * 0.1, 0.3), 0.12, scale=(1.2, 0.8, 0.7), rough=0.06, subdivisions=2)
    else:
        for k in range(9):
            a, r = k * 2.4, 0.06 * math.sqrt(k)
            q = (math.cos(a) * r, math.sin(a) * r, 0.3 + (0.04 if k < 3 else 0))
            model.blob("wool" if fill else "fruit", q, 0.1 if fill else 0.065, rough=0.2 if fill else 0.04, subdivisions=1 if fill else 2)


@piece
def churn(model, p):
    """A tall butter churn with its dasher, and a milk pail. roles: wood, metal, milk."""
    model.segment("wood", (0, 0.08, 0), (0, 0.08, 0.7), 0.19, 0.13, sides=12)
    for z in (0.1, 0.34, 0.58):
        r = 0.19 - 0.06 * z / 0.7 + 0.012
        model.segment("metal", (0, 0.08, z), (0, 0.08, z + 0.04), r, r - 0.003, sides=12, smooth=False)
    model.segment("wood", (0, 0.08, 0.7), (0, 0.08, 0.74), 0.15, 0.15, sides=12)
    model.segment("wood", (0, 0.08, 0.74), (0, 0.08, 1.15), 0.018, 0.018, sides=5)
    model.segment("wood", (0.12, -0.24, 0), (0.12, -0.24, 0.24), 0.11, 0.14, sides=10)
    model.segment("milk", (0.12, -0.24, 0.24), (0.12, -0.24, 0.243), 0.12, 0.12, sides=10, smooth=False)
    model.segment("metal", (0.12, -0.24, 0.16), (0.12, -0.24, 0.19), 0.136, 0.139, sides=10, smooth=False)


@piece
def armour_stand(model, p):
    """A breastplate, pauldrons and helm on a wooden cross. Faces +x. roles: wood, steel,
    metal, cloth."""
    model.box("wood", (0, 0, 0.04), (0.42, 0.42, 0.08))
    model.segment("wood", (0, 0, 0.08), (0, 0, 1.6), 0.03, 0.03, sides=6)
    model.blob("steel", (0, 0, 1.15), 0.26, scale=(0.72, 0.92, 1.15), rough=0.02, subdivisions=3)
    model.segment("cloth", (0, 0, 0.94), (0, 0, 0.66), 0.17, 0.24, sides=12)
    model.segment("metal", (0, 0, 0.92), (0, 0, 0.97), 0.195, 0.195, sides=12, smooth=False)
    for s in (-1, 1):
        model.blob("steel", (0, s * 0.27, 1.32), 0.12, scale=(0.95, 1, 0.8), rough=0.02, subdivisions=2)
    model.blob("steel", (0, 0, 1.64), 0.135, scale=(1, 0.9, 1.15), rough=0.02, subdivisions=3)
    model.box("metal", (0.12, 0, 1.63), (0.03, 0.2, 0.03))
    model.segment("cloth", (-0.02, 0, 1.78), (-0.16, 0, 1.94), 0.03, 0.05, sides=5)


@piece
def cauldron(model, p):
    """A great iron cauldron on three feet, a ladle in it. roles: metal, brew, wood."""
    model.blob("metal", (0, 0, 0.38), 0.33, scale=(1, 1, 0.92), rough=0.01, subdivisions=3)
    model.segment("metal", (0, 0, 0.6), (0, 0, 0.68), 0.27, 0.31, sides=14)
    model.segment("brew", (0, 0, 0.68), (0, 0, 0.684), 0.27, 0.27, sides=14, smooth=False)
    for k in range(3):
        a = k * math.tau / 3 + 0.5
        model.segment("metal", (math.cos(a) * 0.2, math.sin(a) * 0.2, 0.16), (math.cos(a) * 0.27, math.sin(a) * 0.27, 0), 0.04, 0.03, sides=5)
    model.segment("wood", (0.08, 0.05, 0.6), (-0.22, -0.26, 1.02), 0.018, 0.018, sides=5)


@piece
def armillary(model, p):
    """A brass armillary sphere on a turned stand. roles: wood, gold, globe."""
    model.segment("wood", (0, 0, 0), (0, 0, 0.06), 0.2, 0.17, sides=10)
    turned(model, "wood", 0, 0, 0.06, 0.72, 0.045)
    c, r, n = Vector((0, 0, 1.04)), 0.28, 18
    for tilt, turn in ((0, 0), (math.pi / 2, 0.4), (math.pi / 2, 2.0), (0.42, 0.8)):
        u = Vector((math.cos(turn), math.sin(turn), 0))
        v = Vector((-math.sin(turn) * math.cos(tilt), math.cos(turn) * math.cos(tilt), math.sin(tilt)))
        for k in range(n):
            a0, a1 = k * math.tau / n, (k + 1) * math.tau / n
            model.segment("gold", c + (u * math.cos(a0) + v * math.sin(a0)) * r, c + (u * math.cos(a1) + v * math.sin(a1)) * r, 0.016, 0.016, sides=4)
    model.blob("globe", c, 0.1, rough=0.02, subdivisions=2)
    model.segment("gold", c - Vector((0, 0, 0.34)), c + Vector((0, 0, 0.34)), 0.012, 0.012, sides=4)


@piece
def net_rack(model, p):
    """Fishing nets drying on a frame, floats along the foot, back to -x. roles: wood, net, cork."""
    for y in (-0.75, 0.75):
        model.segment("wood", (-0.1, y, 0), (-0.02, y, 1.6), 0.035, 0.03, sides=6)
        model.segment("wood", (0.18, y, 0), (-0.02, y, 1.5), 0.03, 0.025, sides=6)
    model.segment("wood", (-0.02, -0.85, 1.55), (-0.02, 0.85, 1.55), 0.03, 0.03, sides=6)
    for k in range(13):
        y = -0.72 + k * 0.12
        model.segment("net", (0.0, y, 1.56), (0.13, y + 0.06 * math.sin(k * 1.7), 0.32 + 0.1 * math.cos(k * 1.1)), 0.012, 0.012, sides=4)
    for j in range(9):
        z = 1.42 - j * 0.12
        x = 0.02 + j * 0.013
        for k in range(8):
            y = -0.72 + k * 0.18
            model.segment("net", (x, y, z), (x, y + 0.18, z - 0.03 * (1 if k % 2 else -1)), 0.01, 0.01, sides=4)
    for k in range(6):
        model.blob("cork", (0.16, -0.65 + k * 0.26, 0.3 + 0.05 * math.sin(k * 2)), 0.05, rough=0.1, subdivisions=1)


@piece
def bow_rack(model, p):
    """A bowyer's rack: strung bows, staves in the rough and a tub of arrows, back to -x.
    roles: wood, trim, stave, string, fletch."""
    for y in (-0.7, 0.7):
        model.box("trim", (-0.06, y, 0.85), (0.1, 0.08, 1.7))
    for z in (0.35, 1.45):
        model.box("trim", (-0.02, 0, z), (0.1, 1.44, 0.07))
    for k in range(3):
        y = -0.52 + k * 0.26
        pts = [(0.1 + 0.16 * math.sin(math.pi * t), y, 0.12 + 1.66 * t) for t in (0, 0.2, 0.4, 0.6, 0.8, 1.0)]
        for a, b in zip(pts, pts[1:]):
            model.segment("stave", a, b, 0.024, 0.024, sides=5)
        model.segment("string", pts[0], pts[-1], 0.007, 0.007, sides=3)
    for k in range(3):
        y = 0.24 + k * 0.1
        model.segment("wood", (0.16, y, 0.02), (0.04, y, 1.82), 0.025, 0.022, sides=5)
    model.segment("trim", (0.14, 0.6, 0), (0.14, 0.6, 0.4), 0.11, 0.13, sides=9)
    for k in range(7):
        a = k * 0.9
        q = Vector((0.14 + math.cos(a) * 0.06, 0.6 + math.sin(a) * 0.06, 0.3))
        model.segment("stave", q, q + Vector((0, 0, 0.36)), 0.009, 0.009, sides=4)
        model.box("fletch", q + Vector((0, 0, 0.36)), (0.03, 0.03, 0.1))


@piece
def dough_trough(model, p):
    """A baker's kneading trough on legs, dough rising in it, a board of loaves. roles: wood,
    trim, dough, meal, bread."""
    for x in (-0.24, 0.24):
        for y in (-0.62, 0.62):
            model.box("trim", (x, y, 0.28), (0.07, 0.07, 0.56))
    model.box("wood", (0, 0, 0.56), (0.5, 1.5, 0.05))
    for s in (-1, 1):
        model.box("wood", (s * 0.3, 0, 0.68), (0.05, 1.56, 0.26), ux=(1, 0, -s * 0.35))
        model.box("wood", (0, s * 0.75, 0.68), (0.6, 0.05, 0.24))
    model.box("meal", (0, 0, 0.64), (0.5, 1.44, 0.08))
    for y in (-0.5, -0.14):
        model.blob("dough", (0, y, 0.72), 0.2, scale=(0.95, 0.9, 0.6), rough=0.08, subdivisions=2)
    model.box("trim", (0, 0.42, 0.82), (0.62, 0.5, 0.03))
    for x, y in ((-0.14, 0.3), (0.14, 0.3), (-0.14, 0.54), (0.14, 0.54)):
        model.blob("bread", (x, y, 0.87), 0.1, scale=(1, 1, 0.6), rough=0.06, subdivisions=2)


@piece
def fish_stall(model, p):
    """A fishmonger's sloped board of the day's catch on trestles, a crab at the end. Faces +x.
    roles: wood, trim, fish, fish_alt, weed, crab."""
    up = Vector((1, 0, -0.28)).normalized()
    c = Vector((0, 0, 0.8))
    n = up.cross(Vector((0, 1, 0)))
    n = n if n.z > 0 else -n
    model.box("wood", c, (0.8, 1.6, 0.05), ux=up, uy=(0, 1, 0))
    for s in (-1, 1):
        model.box("trim", c + Vector((0, s * 0.8, 0)) + n * 0.04, (0.8, 0.04, 0.12), ux=up, uy=(0, 1, 0))
        for x in (-0.28, 0.28):
            model.box("trim", (x, s * 0.66, 0.36), (0.08, 0.08, 0.76 - x * 0.5))
    model.box("trim", c + up * 0.4 + n * 0.04, (0.04, 1.62, 0.12), ux=up, uy=(0, 1, 0))
    model.box("weed", c + n * 0.03, (0.72, 1.5, 0.02), ux=up, uy=(0, 1, 0))
    for k in range(7):
        y = -0.66 + k * 0.17
        role = "fish_alt" if k % 3 == 2 else "fish"
        a, b = c + up * -0.24 + n * 0.08, c + up * 0.2 + n * 0.08
        off = Vector((0, y, 0))
        model.segment(role, a + off, a.lerp(b, 0.45) + off, 0.025, 0.058, sides=7)
        model.segment(role, a.lerp(b, 0.45) + off, b + off, 0.058, 0.02, sides=7)
        model.box(role, b + off + up * 0.04, (0.09, 0.11, 0.015), ux=up, uy=(0, 1, 0))
    q = c + n * 0.08 + Vector((0, 0.64, 0))
    model.blob("crab", q, 0.1, scale=(0.8, 1.1, 0.5), rough=0.1, subdivisions=2)
    for s in (-1, 1):
        for j in range(3):
            model.segment("crab", q, q + Vector((0.05 * (j - 1) * 2, s * 0.17, -0.02)), 0.018, 0.01, sides=4)


# --------------------------------------------------------------------------------- shop counters
# As prp_154: the customers stand at -x, the keeper at +x.

@piece
def panel_counter(model, p):
    """A joined counter with painted panels, a cloth over its end, a ledger and a coin dish.
    roles: wood, trim, cloth, paper, pewter, metal."""
    model.box("wood", (0.02, 0, 0.45), (0.56, 2.1, 0.9))
    model.box("wood", (0, 0, 0.93), (0.72, 2.24, 0.07))
    for k in range(4):
        y = -0.78 + k * 0.52
        model.box("trim", (-0.265, y, 0.46), (0.02, 0.42, 0.62))
        model.box("wood", (-0.28, y, 0.46), (0.02, 0.2, 0.36))
    model.box("wood", (-0.28, 0, 0.06), (0.06, 2.16, 0.12))
    model.box("cloth", (0, 0.78, 0.972), (0.74, 0.46, 0.015))
    model.box("cloth", (-0.37, 0.78, 0.8), (0.015, 0.46, 0.34))
    book(model, 0.06, -0.1, 0.965, "paper", 0.2, 0.05)
    model.segment("pewter", (0.02, -0.6, 0.965), (0.02, -0.6, 1.0), 0.07, 0.12, sides=10)
    jug(model, 0.08, 0.72, 0.98, "pewter")
    cup(model, 0.0, 0.92, 0.98)


@piece
def plank_counter(model, p):
    """Planks laid over two barrels, an apron of sacking tacked along the front. roles: wood,
    trim, metal, cloth, clay."""
    for y in (-0.72, 0.72):
        model.segment("trim", (0.02, y, 0), (0.02, y, 0.44), 0.26, 0.31, sides=12)
        model.segment("trim", (0.02, y, 0.44), (0.02, y, 0.88), 0.31, 0.26, sides=12)
        for z in (0.12, 0.7):
            model.segment("metal", (0.02, y, z), (0.02, y, z + 0.05), 0.305, 0.305, sides=12, smooth=False)
    for x in (-0.22, 0.0, 0.22):
        model.box("wood", (x, 0, 0.915 + (0.005 if x else 0)), (0.215, 2.2, 0.06))
    for k in range(6):
        model.box("cloth", (-0.335 + (0.012 if k % 2 else 0), -0.4 + k * 0.16, 0.74), (0.02, 0.165, 0.34))
    jug(model, 0.05, -0.5, 0.945, s=1.2)
    bowl(model, 0.0, 0.0, 0.945, r=0.13)
    jug(model, 0.1, 0.6, 0.945)


# ----------------------------------------------------------------------------------- room walls

@piece
def wainscot_wall(model, p):
    """One metre of wall, oak panelling to the waist and plaster above (laid like wall_section,
    its room side at -y). roles: wall, wood, trim."""
    h, t = 2.7, 0.24
    model.box("wall", (0, 0, h / 2), (1.02, t, h))
    f = -t / 2
    model.box("wood", (0, f - 0.02, 0.55), (1.02, 0.05, 1.1))
    for x in (-0.25, 0.25):
        model.box("trim", (x, f - 0.045, 0.6), (0.38, 0.02, 0.76))
    model.box("wood", (0, f - 0.05, 1.12), (1.02, 0.1, 0.07))
    model.box("wood", (0, f - 0.03, h - 0.1), (1.02, 0.08, 0.16))


@piece
def brick_wall(model, p):
    """One metre of brick wall with a stone sill course (laid like wall_section). roles: mortar,
    brick, brick_alt, stone."""
    rng = model.rng
    h, t = 2.7, 0.24
    model.box("mortar", (0, 0, h / 2), (1.02, t, h))
    f = -t / 2 - 0.01
    tall = 0.15
    for row in range(int(h / tall)):
        z = (row + 0.5) * tall
        shift = 0.0 if row % 2 else 0.125
        if row == 6:
            model.box("stone", (0, f - 0.01, z), (1.02, 0.06, tall - 0.01))
            continue
        for k in range(-1, 5):
            a, b = max(-0.51, -0.5 + k * 0.25 + shift), min(0.51, -0.5 + (k + 1) * 0.25 + shift)
            if b - a > 0.04:
                model.box("brick_alt" if rng.random() < 0.28 else "brick", ((a + b) / 2, f, z), (b - a - 0.02, 0.04, tall - 0.032))


@piece
def board_wall(model, p):
    """One metre of plain upright boards between two rails: a shed's or a shack's wall (laid
    like wall_section). roles: wood, wood_alt, trim."""
    rng = model.rng
    h, t = 2.7, 0.2
    model.box("wood", (0, 0, h / 2), (1.02, t - 0.06, h))
    for k in range(5):
        model.box("wood_alt" if rng.random() < 0.35 else "wood", (-0.4 + k * 0.2, -t / 2 + 0.01, h / 2), (0.188, 0.05, h))
    for z in (0.12, 1.4, h - 0.1):
        model.box("trim", (0, -t / 2 - 0.03, z), (1.02, 0.05, 0.12))
