#!/usr/bin/env python3
"""The world plan: the island from the hand-drawn sketch, laid around the three maps that
exist, drawn in the game's overworld view (2:1 isometric, x down-right, y down-left).

This is a planning picture, not game data. Each feature is written either in sketch pixels
(`sk`, the photo shown at 2000 x 1500) or in world metres (`wd`); both become screen units
(sx = x - y, sy = (x + y) / 2). The existing maps are pasted in from overworld.png, and
the 160 m map grid is drawn over everything, so each grid cell is a map to build.

    python3 tools/world_plan.py      ->  output/plan/world_plan.png and world_plan.json
"""
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "output" / "plan"
SKETCH = Path("/home/sortiz/.claude/uploads/c0ad2e10-ed33-485f-b607-38f8468baff9/ad677af2-image.jpg")
CELL = 160
# The maps are laid like bricks: every other column (odd i) is shifted half a map toward -y,
# so no more than three maps meet at any point.
def cell_origin(i, j):
    return (i * CELL, j * CELL - (CELL // 2 if i % 2 else 0))

# Where world (0, 0) falls on the sketch, and sketch pixels per screen unit. Chosen so the
# existing L of maps fills the sketch's lower left: Millbrook, the river loop and the woods.
SK_O = (692, 666)
SK_S = 1.336


def sk(pts):
    return [((px - SK_O[0]) / SK_S, (py - SK_O[1]) / SK_S) for px, py in pts]


def wd(pts):
    return [(x - y, (x + y) / 2) for x, y in pts]


def to_world(p):
    sx, sy = p
    return (sy + sx / 2, sy - sx / 2)


def ellipse(c, rx, ry, n=20):
    return [(c[0] + rx * math.cos(2 * math.pi * i / n), c[1] + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]


# ------------------------------------------------------------------ the land
COAST = sk([(470, 375), (478, 290), (490, 225), (545, 190), (650, 175), (760, 195), (860, 240), (960, 268),
            (1060, 268), (1110, 245), (1125, 190), (1170, 140), (1270, 118), (1400, 115), (1520, 140),
            (1630, 205), (1705, 300), (1760, 420), (1790, 560), (1775, 740), (1705, 870), (1600, 965),
            (1505, 1065), (1430, 1150), (1350, 1250), (1250, 1330), (1150, 1372), (1000, 1388),
            (870, 1380), (740, 1340), (600, 1290), (450, 1210), (330, 1130), (255, 1045), (228, 960),
            (232, 860), (262, 760), (300, 650), (340, 545), (395, 450), (440, 400)])

PINE_MARSH = wd([(198, 62), (222, 52), (250, 58), (268, 95), (276, 138), (302, 172), (316, 212), (302, 244), (270, 256), (236, 264),
                 (200, 256), (176, 232), (170, 196), (184, 150), (194, 120)])

# Coves: the sea let into the shore (none at present).
COVES = []

# Terrain regions: (kind, name or None, outline). Drawn in order; glyphs fill them.
REGIONS = [
    ("farm", "Aldermouth fields", sk([(500, 215), (570, 195), (700, 198), (770, 245), (750, 315), (640, 335), (560, 330), (498, 290)])),
    ("weald", "the Wealds", sk([(335, 570), (380, 470), (440, 405), (560, 425), (700, 455), (770, 500), (760, 560), (600, 585), (420, 600)])),
    ("mountain", "the Greyfells", sk([(285, 745), (300, 650), (380, 610), (520, 597), (700, 587), (800, 577), (860, 590), (905, 640), (890, 705), (820, 725), (700, 735), (560, 748), (420, 762), (330, 772)])),
    ("mountain", "the Crowns", sk([(840, 340), (845, 280), (890, 248), (1000, 248), (1065, 268), (1080, 330), (1000, 342), (900, 345)])),
    ("mountain", "the Greyspine", sk([(765, 560), (780, 480), (840, 420), (905, 412), (1000, 410), (1070, 418), (1072, 470), (1045, 505), (1010, 550), (985, 620), (960, 700), (905, 705), (870, 640), (825, 585)])),
    ("pine", None, sk([(1120, 330), (1130, 290), (1310, 290), (1320, 332)])),
    ("pine", "Hollin Wood", sk([(1175, 460), (1185, 372), (1340, 368), (1350, 455)])),
    ("oak", None, sk([(1075, 710), (1095, 560), (1125, 452), (1172, 448), (1162, 560), (1135, 725)])),
    ("marsh", "Rushmere Fen", sk([(1160, 470), (1360, 458), (1445, 472), (1440, 600), (1390, 690), (1260, 722), (1150, 710), (1140, 600)])),
    ("hills", "Hillcrest Downs", sk([(1300, 205), (1540, 178), (1650, 300), (1590, 395), (1500, 300), (1420, 300), (1330, 300)])),
    ("pine", "the Eastwold", sk([(1495, 520), (1600, 495), (1720, 505), (1742, 620), (1712, 735), (1580, 748), (1490, 662)])),
    ("pine", None, sk([(930, 730), (1010, 720), (1060, 765), (1070, 860), (1040, 935), (960, 940), (930, 850)])),
    ("oakdark", None, sk([(625, 800), (700, 730), (850, 740), (890, 820), (870, 900), (760, 930), (660, 900)])),
    ("pine", "Saltwood", sk([(530, 1010), (640, 990), (760, 1012), (775, 1120), (742, 1268), (640, 1290), (560, 1232), (515, 1120)])),
    ("marsh", "Pine Marsh", PINE_MARSH),
    ("meadow", "Gullhaven Downs", sk([(800, 1060), (1000, 1050), (1150, 1035), (1320, 1070), (1335, 1225), (1250, 1320), (1170, 1335), (1000, 1310), (880, 1300), (795, 1200)])),
    ("marsh", "the Sallows", sk([(1228, 1008), (1290, 1022), (1345, 1016), (1385, 1040), (1376, 1088), (1312, 1104),
                                  (1250, 1090), (1218, 1052)])),
]

# Lakes: (name, outline)
GREY_LAKE = wd([(10, 14), (-10, 6), (-34, 8), (-56, 22), (-72, 52), (-74, 92), (-60, 124), (-34, 142), (-8, 146),
                (8, 138), (11, 110), (9, 80), (12, 48)])   # reaches into Ashford Vale, where the sea was
LAKES = [
    ("Glasswater", wd(ellipse((-90, -150), 22, 18))),
    ("Cold Tarn", wd(ellipse((78, -262), 20, 15))),
    ("Wend Lake", wd([(370, -62), (412, -64), (460, -55), (509, -36), (541, 8), (523, 35), (480, 30), (445, 10), (425, -18),
                     (392, -42)])),
    ("Grey Lake", GREY_LAKE),
]

# Rivers in flow order: (name, points, widths in metres at source and mouth)
RIVERS = [
    # the Alder River: out of Cold Tarn, north-west into the Greyspine, under the Pass (the troll's
    # bridge), down a gorge into Glasswater, and west through Aldermouth to the sea
    ("Alder River", wd([(62, -266), (40, -275), (15, -280), (0, -282), (-25, -282), (-55, -275), (-80, -266),
                      (-100, -255), (-110, -240), (-108, -220), (-100, -195), (-94, -168)]), (1.6, 3.5)),
    ("Alder River", wd([(-110, -146), (-135, -135), (-160, -125), (-190, -115), (-220, -105), (-245, -95), (-270, -88),
                      (-295, -86), (-310, -88)]), (4.5, 6)),
    # the Wend River: a spring under the Greyfells, east past Rushmere Fen, by Ashford into Wend Lake,
    # and out of it to the sea
    ("Wend River", wd([(125, -128), (140, -124), (160, -120), (200, -125), (250, -126), (290, -122), (320, -120),
                     (340, -112), (352, -95), (366, -78), (384, -60)]), (1.2, 4)),
    ("Wend River", wd([(502, -28), (520, -48), (540, -70), (556, -92), (570, -112)]), (5, 6)),
    ("Grey River", wd([(-62, 60), (-90, 70), (-112, 92), (-135, 108), (-160, 118), (-185, 130)]), (5, 6)),
]

# Roads: (name, points, width m, dashed = a change inside an existing map or optional)
# Ashford is the hub: the Old Road (over the Wend River), the Pass, the Hill Road and the Salt Road
# all meet in the town. Written in world metres, fitted to the 160 m map grid so no road
# crosses a map edge near a corner.
ROADS = [
    ("the North Road", wd([(-265, -100), (-275, -126), (-284, -152), (-282, -183), (-250, -212), (-215, -240),
                           (-185, -268), (-160, -282), (-140, -292), (-120, -300), (-90, -320), (-45, -345), (0, -360),
                           (30, -390), (50, -430), (60, -480), (62, -510), (60, -540)]), 4, False),
    ("the Hill Road", wd([(60, -540), (80, -510), (100, -480), (125, -430), (145, -385), (160, -362), (200, -335),
                          (240, -310), (280, -292), (320, -280), (345, -262), (365, -225), (377, -185), (378, -160), (376, -135), (375, -115)]), 3.5, False),
    ("the Pass", wd([(-120, -300), (-85, -292), (-60, -275), (-45, -255), (-40, -240), (-30, -225), (-10, -212), (0, -205),
                     (22, -196), (42, -182), (58, -162), (72, -142), (98, -128), (118, -100), (140, -70), (160, -45), (185, -25),
                     (205, -12), (225, -4)]), 2.5, False),
    ("the Old Road", wd([(97, 84), (99, 72), (108, 62), (124, 58), (140, 48), (160, 36), (180, 20), (202, 6), (225, -4),
                         (255, -14), (290, -28), (320, -40), (340, -48), (352, -70), (362, -92), (372, -110)]), 3.5, False),
    ("Bridge Street", wd([(-262, -100), (-260, -80), (-256, -58)]), 3, False),      # Aldermouth, over the Alder River
    ("the Salt Road", wd([(375, -113), (369, -103), (367.5, -93), (370, -82), (378, -77), (395, -75), (420, -72), (445, -67), (470, -61), (496, -56), (510, -56), (519, -56), (533, -56), (545, -50), (558, -34), (570, -12), (582, 15), (592, 45), (597, 80), (597, 120), (593, 170), (586, 230), (571, 290), (547, 345), (517, 390), (493, 422), (480, 440), (510, 446), (550, 445)]), 3, False),      # east of Wend Lake and the Sallows
]

# Footpaths (drawn dotted): Millbrook to Gullhaven, under Pine Marsh and through the Saltwood
PATHS = [
    ("the Saltwood path", wd([(88, 203), (105, 220), (125, 245), (145, 265), (160, 280), (186, 300), (214, 320),
                              (250, 340), (300, 352), (320, 360), (345, 370), (390, 375), (437, 355)]), 1.2),
    ("the shore path", wd([(114, 56), (95, 51), (70, 52), (46, 57), (31, 60)]), 1.2),
    ("the dragon path", wd([(-26, -212), (-40, -200), (-55, -214), (-68, -200), (-80, -210), (-90, -205), (-116, -205),
                            (-122, -205)]), 1.2),
]
INSIDE_PATHS = {"the Saltwood path", "the shore path"}   # these start inside existing maps

TOWNS = [  # (name, world point, kind): each well inside one 160 m map
    ("Aldermouth", (-265, -100), "city"),
    ("Hillcrest", (60, -540), "town"),
    ("Ashford", (375, -115), "town"),
    ("Gullhaven", (550, 445), "harbour"),
]
DANGER = [  # sketch's red stars: (sketch point, suggestion)
    ((1070, 345), "toll gate of the Crown bandits"),
    ((1000, 488), "goblin warren; they waylay the Pass"),
    ((938, 516), "troll under the Alder bridge"),
    ((806, 449), "the dragon's gate, the Burnt Hall's own way out"),
    ((995, 645), "wolf pack at the Wend spring"),
    ((1548, 578), "brigands' camp; they raid the Hill Road"),
    ((1612, 628), "giant spiders' den, deep in the Eastwold"),
]
EXISTING = {"vale_01": ("Ashford Vale", (0, 0)), "vale_02": ("Greystone Pines", (160, -80)), "vale_03": ("Millbrook", (0, 160))}

# ------------------------------------------------------------------ drawing
K = 4                      # pixels per screen unit while drawing (halved at the end)
MARGIN = 70
PANEL = 560 * K            # legend panel on the right, at drawing scale


def smooth(pts, closed=False, n=8):
    if len(pts) < 3:
        return list(pts)
    p = list(pts)
    if closed:
        ext = [p[-1]] + p + [p[0], p[1]]
    else:
        ext = [p[0]] + p + [p[-1]]
    out = []
    segs = len(p) if closed else len(p) - 1
    for i in range(segs):
        p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                                    + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    if not closed:
        out.append(p[-1])
    return out


allpts = COAST
MINX = min(p[0] for p in allpts) - 20
MINY = min(p[1] for p in allpts) - 20
MAXX = max(p[0] for p in allpts) + 20
MAXY = max(p[1] for p in allpts) + 20
MAPW = int((MAXX - MINX) * K + 2 * MARGIN * 2)
H = int((MAXY - MINY) * K + 2 * MARGIN * 2)
W = MAPW + PANEL


def P(p):
    return ((p[0] - MINX) * K + MARGIN * 2, (p[1] - MINY) * K + MARGIN * 2)


def PL(pts):
    return [P(p) for p in pts]


FONT_DIR = "/usr/share/fonts/truetype/"


def font(name, size):
    return ImageFont.truetype(FONT_DIR + name, size)


SERIF_B = "dejavu/DejaVuSerif-Bold.ttf"
SERIF_I = "noto/NotoSerif-Italic.ttf"
SERIF = "noto/NotoSerif-Regular.ttf"
SANS = "dejavu/DejaVuSans.ttf"
SANS_B = "dejavu/DejaVuSans-Bold.ttf"

C = {
    "sea": (36, 72, 96), "shallow": (58, 112, 138), "sand": (214, 196, 140), "grass": (118, 160, 78),
    "meadow": (150, 186, 92), "weald": (128, 168, 82), "farm": (170, 176, 96), "pine": (70, 112, 62),
    "oak": (96, 140, 66), "oakdark": (66, 104, 56), "marsh": (104, 134, 92), "hills": (136, 166, 86),
    "mountain": (136, 130, 118), "water": (60, 118, 160), "water_rim": (120, 170, 196), "road": (150, 112, 70),
    "road_edge": (96, 70, 44), "danger": (176, 34, 30), "ink": (34, 30, 26), "paper": (238, 230, 212),
}

img = Image.new("RGB", (W, H), C["sea"])
d = ImageDraw.Draw(img)
coast = smooth(COAST, closed=True)

# sea shading: shallows and beach as thick outlines of the coast
d.line(PL(coast + coast[:1]), fill=C["shallow"], width=int(26 * K), joint="curve")
d.polygon(PL(coast), fill=C["shallow"])
d.line(PL(coast + coast[:1]), fill=C["sand"], width=int(5 * K), joint="curve")
d.polygon(PL(coast), fill=C["grass"])
for cv in COVES:
    d.polygon(PL(smooth(cv, closed=True)), fill=C["shallow"])

# masks: land, and where glyphs may not go (water, roads, the existing maps)
land = Image.new("L", (W, H), 0)
ImageDraw.Draw(land).polygon(PL(coast), fill=255)
block = Image.new("L", (W, H), 0)
bd = ImageDraw.Draw(block)
for org in [org for _, org in EXISTING.values()]:
    bd.polygon(PL(wd([org, (org[0] + CELL, org[1]), (org[0] + CELL, org[1] + CELL), (org[0], org[1] + CELL)])), fill=255)

region_masks = []
for kind, name, outline in REGIONS:
    sm = smooth(outline, closed=True)
    d.polygon(PL(sm), fill=C[kind])
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon(PL(sm), fill=255)
    region_masks.append(m)

# farmland: iso field strips in world-aligned rectangles
rng = random.Random(7)
farm_mask = region_masks[0]
for i in range(-460, -120, 22):
    for j in range(-420, -40, 30):
        cx, cy = i + rng.uniform(-3, 3), j + rng.uniform(-3, 3)
        quad = wd([(cx, cy), (cx + 20, cy), (cx + 20, cy + 28), (cx, cy + 28)])
        q = PL(quad)
        mx, my = sum(x for x, _ in q) / 4, sum(y for _, y in q) / 4
        if 0 <= mx < W and 0 <= my < H and farm_mask.getpixel((int(mx), int(my))) and land.getpixel((int(mx), int(my))):
            shade = rng.choice([(184, 172, 92), (160, 178, 88), (196, 182, 110), (146, 164, 80), (176, 150, 92)])
            d.polygon(q, fill=shade, outline=(130, 130, 70))


def thick_path(draw, pts, w0, w1, fill, scale=K):
    sm = smooth(pts, n=10)
    n = len(sm)
    for i in range(n - 1):
        t = i / max(1, n - 2)
        wdt = (w0 + (w1 - w0) * t) * scale
        a, b = P(sm[i]), P(sm[i + 1])
        draw.line([a, b], fill=fill, width=max(2, int(wdt)))
        r = wdt / 2
        draw.ellipse([b[0] - r, b[1] - r, b[0] + r, b[1] + r], fill=fill)
    return sm


# water
RIVER_EXAG = 1.6
for name, pts, (w0, w1) in RIVERS:
    thick_path(d, pts, w0 * RIVER_EXAG + 2, w1 * RIVER_EXAG + 2, C["water_rim"])
    thick_path(d, pts, w0 * RIVER_EXAG, w1 * RIVER_EXAG, C["water"])
    thick_path(bd, pts, w0 * RIVER_EXAG + 8, w1 * RIVER_EXAG + 8, 255)
for name, outline in LAKES:
    sm = smooth(outline, closed=True)
    d.polygon(PL(sm), fill=C["water"], outline=C["water_rim"], width=2 * K)
    grown = [(x, y) for x, y in sm]
    bd.polygon(PL(grown), fill=255)
    bd.line(PL(grown + grown[:1]), fill=255, width=12 * K)
# reeds in Wend Lake (the sketch hatched it)
reed = smooth(LAKES[2][1], closed=True)
rm = Image.new("L", (W, H), 0)
ImageDraw.Draw(rm).polygon(PL(reed), fill=255)
for _ in range(260):
    x, y = rng.uniform(380, 520), rng.uniform(120, 260)
    q = P((x, y))
    if rm.getpixel((int(q[0]), int(q[1]))):
        d.line([q, (q[0], q[1] - 6 * K)], fill=(90, 130, 80), width=K)

# roads
for name, pts, width, dashed in ROADS:
    sm = smooth(pts, n=10)
    q = PL(sm)
    thick_path(bd, pts, width + 8, width + 8, 255)
    if dashed:
        acc = 0
        for i in range(len(q) - 1):
            seg = math.dist(q[i], q[i + 1])
            if (acc // (14 * K)) % 2 == 0:
                d.line([q[i], q[i + 1]], fill=(250, 236, 190), width=int(3.4 * K))
            acc += seg
        continue
    thick_path(d, pts, width * 1.5 + 1.2, width * 1.5 + 1.2, C["road_edge"])
    thick_path(d, pts, width * 1.5, width * 1.5, C["road"])

def dotted(pts, col, wdt, step):
    sm = smooth(pts, n=12)
    q = []
    for a, b in zip(sm, sm[1:]):
        n = max(1, int(math.dist(a, b)))
        q += [P((a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n)) for t in range(n)]
    q.append(P(sm[-1]))
    acc = 0
    for i in range(len(q) - 1):
        if (acc // (step * K)) % 2 == 0:
            d.line([q[i], q[i + 1]], fill=col, width=int(wdt * K))
        acc += math.dist(q[i], q[i + 1])


for name, pts, width in PATHS:
    thick_path(bd, pts, width + 8, width + 8, 255)
    dotted(pts, (110, 78, 44), 3.6, 4)
    dotted(pts, (214, 180, 120), 2.2, 4)


# bridges where a road meets a river
def seg_x(a, b, c, e):
    d1 = (b[0] - a[0], b[1] - a[1])
    d2 = (e[0] - c[0], e[1] - c[1])
    den = d1[0] * d2[1] - d1[1] * d2[0]
    if abs(den) < 1e-9:
        return None
    t = ((c[0] - a[0]) * d2[1] - (c[1] - a[1]) * d2[0]) / den
    u = ((c[0] - a[0]) * d1[1] - (c[1] - a[1]) * d1[0]) / den
    if 0 <= t <= 1 and 0 <= u <= 1:
        return (a[0] + t * d1[0], a[1] + t * d1[1]), d1
    return None


bridges = []
for rname, rpts, _ in RIVERS:
    rs = smooth(rpts, n=10)
    for name, pts, width, dashed in ROADS:
        if dashed:
            continue
        ps = smooth(pts, n=10)
        for i in range(len(ps) - 1):
            for j in range(len(rs) - 1):
                hit = seg_x(ps[i], ps[i + 1], rs[j], rs[j + 1])
                if hit and not any(math.dist(hit[0], b[0]) < 15 for b in bridges):
                    bridges.append((hit[0], hit[1], rname, name))
for p, dirv, rname, name in bridges:
    q = P(p)
    ln = math.hypot(*dirv)
    ux, uy = dirv[0] / ln, dirv[1] / ln
    a = (q[0] - ux * 9 * K, q[1] - uy * 9 * K)
    b = (q[0] + ux * 9 * K, q[1] + uy * 9 * K)
    d.line([a, b], fill=(70, 50, 34), width=int(9 * K))
    d.line([a, b], fill=(186, 150, 104), width=int(6 * K))

# ------------------------------------------------------------------ glyphs
glyphs = []
DENS = {"pine": 1 / 70, "oak": 1 / 90, "oakdark": 1 / 70, "weald": 1 / 260, "mountain": 1 / 260, "marsh": 1 / 120,
        "hills": 1 / 420, "meadow": 1 / 900, "farm": 0}


def poly_area(pts):
    return abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts)))) / 2


for (kind, name, outline), m in zip(REGIONS, region_masks):
    sm = smooth(outline, closed=True)
    n = int(poly_area(sm) * DENS.get(kind, 0))
    xs = [p[0] for p in sm]
    ys = [p[1] for p in sm]
    placed = 0
    tries = 0
    while placed < n and tries < n * 30:
        tries += 1
        p = (rng.uniform(min(xs), max(xs)), rng.uniform(min(ys), max(ys)))
        q = P(p)
        qi = (int(q[0]), int(q[1]))
        if not (0 <= qi[0] < W and 0 <= qi[1] < H):
            continue
        if not m.getpixel(qi) or block.getpixel(qi) or not land.getpixel(qi):
            continue
        g = kind
        if kind == "weald":
            g = rng.choice(["pine", "oak", "oak", "tuft"])
        if kind == "meadow":
            g = "tuft"
        glyphs.append((q[1], g, q, rng.random()))
        placed += 1
# scattered trees on open grass
for _ in range(700):
    p = (rng.uniform(MINX, MAXX), rng.uniform(MINY, MAXY))
    q = P(p)
    qi = (int(q[0]), int(q[1]))
    if not (0 <= qi[0] < W and 0 <= qi[1] < H) or not land.getpixel(qi) or block.getpixel(qi):
        continue
    if any(m.getpixel(qi) for m in region_masks):
        continue
    glyphs.append((q[1], rng.choice(["oak", "tuft", "tuft", "tuft"]), q, rng.random()))

glyphs.sort()
for _, g, (x, y), r in glyphs:
    s = K
    if g == "pine":
        h = (9 + 5 * r) * s
        w = (4.2 + 1.5 * r) * s
        d.ellipse([x - w, y - 1.2 * s, x + w, y + 1.6 * s], fill=(40, 60, 36))
        d.line([x, y, x, y - 2 * s], fill=(80, 56, 34), width=s)
        col = (34 + int(20 * r), 82 + int(20 * r), 50)
        d.polygon([(x - w, y - 1.5 * s), (x + w, y - 1.5 * s), (x, y - h)], fill=col, outline=(22, 50, 30))
        d.polygon([(x - w * 0.75, y - h * 0.45), (x + w * 0.75, y - h * 0.45), (x, y - h * 1.12)], fill=col, outline=(22, 50, 30))
    elif g in ("oak", "oakdark"):
        rr = (3.8 + 1.8 * r) * s
        col = (62, 112, 52) if g == "oak" else (46, 88, 44)
        d.line([x, y, x, y - 3 * s], fill=(84, 60, 36), width=s)
        d.ellipse([x - rr, y - 3 * s - 2 * rr, x + rr, y - 3 * s + 0.2 * rr], fill=col, outline=(30, 60, 30))
        d.ellipse([x - rr * 0.5, y - 3 * s - 1.8 * rr, x, y - 3 * s - 1.2 * rr], fill=(110, 160, 80))
    elif g == "tuft":
        for k in (-1.5, 0, 1.5):
            d.line([x, y, x + k * s, y - 2.5 * s], fill=(84, 124, 56), width=max(1, s // 2))
    elif g == "marsh":
        if r < 0.45:
            d.ellipse([x - 5 * s, y - 1.5 * s, x + 5 * s, y + 1.5 * s], fill=(84, 128, 150))
        else:
            for k in (-1.6, -0.5, 0.6, 1.6):
                d.line([x + k * s, y, x + k * 1.6 * s, y - 4.5 * s], fill=(70, 100, 60), width=s)
    elif g == "hills":
        w = (14 + 8 * r) * s
        hgt = (6 + 3 * r) * s
        d.chord([x - w, y - hgt, x + w, y + hgt], 180, 360, fill=(150, 178, 98), outline=(96, 122, 62), width=s)
    elif g == "mountain":
        w = (14 + 8 * r) * s
        hgt = (20 + 12 * r) * s
        top = (x + (r - 0.5) * 4 * s, y - hgt)
        d.polygon([(x - w, y), top, (x + w, y)], fill=(150, 144, 132), outline=(70, 66, 60))
        d.polygon([top, (x + w, y), (x + w * 0.15, y)], fill=(112, 106, 98))
        cap = 0.32
        d.polygon([top, (top[0] - w * cap, top[1] + hgt * cap), (top[0] - w * 0.1, top[1] + hgt * 0.25),
                   (top[0] + w * 0.1, top[1] + hgt * 0.36), (top[0] + w * cap, top[1] + hgt * cap)], fill=(244, 244, 248))

for name, pts, width in PATHS:
    dotted(pts, (110, 78, 44), 3.6, 4)
    dotted(pts, (214, 180, 120), 2.2, 4)

# ------------------------------------------------------------------ existing maps
ow = Image.open(ROOT / "public/assets/maps/overworld.png").convert("RGB")
OWJ = json.loads((ROOT / "public/assets/maps/world.json").read_text())["overworld"]
OW_S = 54.468 * math.sqrt(2) / 2 / OWJ["step"]      # overworld.png pixels per screen unit
f = K / OW_S
ow = ow.resize((int(ow.width * f), int(ow.height * f)), Image.LANCZOS)
# only the maps that exist are pasted in (the overworld may hold others built from this plan)
owm = Image.new("L", ow.size, 0)
om = ImageDraw.Draw(owm)
for key, (_, org) in EXISTING.items():
    q = wd([org, (org[0] + CELL, org[1]), (org[0] + CELL, org[1] + CELL), (org[0], org[1] + CELL)])
    om.polygon([((x * OW_S + OWJ["originX"]) * f, (y * OW_S + OWJ["originY"]) * f) for x, y in q], fill=255)
o = P((0, 0))
img.paste(ow, (int(o[0] - OWJ["originX"] * f), int(o[1] - OWJ["originY"] * f)), owm)
d = ImageDraw.Draw(img)

# re-draw the planned changes that fall inside the existing maps (dashed)
for name, pts, width, dashed in ROADS:
    if not dashed:
        continue
    q = PL(smooth(pts, n=10))
    acc = 0
    for i in range(len(q) - 1):
        if (acc // (14 * K)) % 2 == 0:
            d.line([q[i], q[i + 1]], fill=(255, 240, 190), width=int(3.4 * K))
        acc += math.dist(q[i], q[i + 1])

# the path inside Millbrook (a change to vale_03)
for name, pts, width in PATHS:
    if name in INSIDE_PATHS:
        dotted(pts[:5], (255, 240, 190), 2.4, 4)

# the swamp's planned extent, over Greystone Pines too
q = PL(smooth(PINE_MARSH, closed=True))
q = q + q[:1]
acc = 0
for i in range(len(q) - 1):
    if (acc // (10 * K)) % 2 == 0:
        d.line([q[i], q[i + 1]], fill=(190, 240, 255), width=int(2.4 * K))
    acc += math.dist(q[i], q[i + 1])

# ------------------------------------------------------------------ the grid
grid = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(grid)
cells = []
for i in range(-5, 6):
    for j in range(-6, 5):
        ox, oy = cell_origin(i, j)
        quad = wd([(ox, oy), (ox + CELL, oy), (ox + CELL, oy + CELL), (ox, oy + CELL)])
        q = PL(quad)
        cm = Image.new("L", (W, H), 0)
        ImageDraw.Draw(cm).polygon(q, fill=255)
        bbox = cm.getbbox()
        if not bbox:
            continue
        tot = sum(cm.crop(bbox).histogram()[255:])
        both = Image.new("L", (W, H), 0)
        both.paste(land, mask=cm)
        landfrac = sum(both.crop(bbox).histogram()[255:]) / max(1, tot)
        if landfrac < 0.08:
            continue
        exist = next((k for k, (_, org) in EXISTING.items() if org == (ox, oy)), None)
        cells.append({"cell": [i, j], "origin": [ox, oy], "land": round(landfrac, 2), "existing": exist, "q": q})

for c in cells:
    q = c["q"]
    col = (255, 214, 102, 255) if c["existing"] else (255, 255, 255, 120)
    gd.line(q + q[:1], fill=col, width=K * (2 if c["existing"] else 1))
img.paste(grid, (0, 0), grid)
d = ImageDraw.Draw(img)

f_cell = font(SANS, 11 * K)
f_cell_b = font(SANS_B, 13 * K)
for c in cells:
    q = c["q"]
    cx = sum(x for x, _ in q) / 4
    cy = sum(y for _, y in q) / 4
    if c["existing"]:
        nm, _ = EXISTING[c["existing"]]
        d.text((cx, cy - 26 * K), f"{c['existing']}", font=f_cell_b, fill=(255, 226, 140), anchor="mm",
               stroke_width=K, stroke_fill=(30, 24, 10))
    else:
        d.text((cx, cy), f"{c['cell'][0]},{c['cell'][1]}", font=f_cell, fill=(255, 255, 255), anchor="mm",
               stroke_width=K, stroke_fill=(40, 50, 40))

# ------------------------------------------------------------------ places and names


def label(text, p, fnt, fill=(255, 250, 235), stroke=(40, 30, 20), sw=None, anchor="mm"):
    d.text(p, text, font=fnt, fill=fill, anchor=anchor, stroke_width=sw or int(1.5 * K), stroke_fill=stroke)


def house(x, y, s, roof=(160, 64, 44)):
    w, h = 7 * s, 5 * s
    d.rectangle([x - w / 2, y - h, x + w / 2, y], fill=(226, 212, 180), outline=(60, 44, 30), width=max(1, s // 2))
    d.polygon([(x - w / 2 - s, y - h), (x, y - h - 5 * s), (x + w / 2 + s, y - h)], fill=roof, outline=(60, 30, 20))


for name, spt, kind in TOWNS:
    c = P(wd([spt])[0])
    tr = random.Random(name)
    if kind == "city":
        rr = 46 * K
        d.ellipse([c[0] - rr, c[1] - rr * 0.55, c[0] + rr, c[1] + rr * 0.55], fill=(176, 166, 146), outline=(90, 84, 74), width=3 * K)
        spots = [(c[0] + tr.uniform(-0.8, 0.8) * rr, c[1] + tr.uniform(-0.45, 0.45) * rr) for _ in range(46)]
        spots = [p for p in spots if ((p[0] - c[0]) / rr) ** 2 + ((p[1] - c[1]) / (rr * 0.55)) ** 2 < 0.8]
        for p in sorted(spots, key=lambda p: p[1]):
            house(p[0], p[1], int(K * 0.9), roof=tr.choice([(160, 64, 44), (96, 90, 110), (130, 74, 50)]))
        # keep and towers
        d.rectangle([c[0] - 6 * K, c[1] - 26 * K, c[0] + 6 * K, c[1] - 2 * K], fill=(170, 164, 150), outline=(60, 56, 50), width=K)
        d.polygon([(c[0] - 8 * K, c[1] - 26 * K), (c[0], c[1] - 38 * K), (c[0] + 8 * K, c[1] - 26 * K)], fill=(80, 80, 110))
        label(name, (c[0], c[1] + 36 * K), font(SERIF_B, 30 * K))
        label("the city, on the Alder's mouth", (c[0], c[1] + 62 * K), font(SERIF_I, 16 * K))
    else:
        n = 9 if kind == "town" else 7
        pts = sorted([(c[0] + tr.uniform(-22, 22) * K, c[1] + tr.uniform(-11, 11) * K) for _ in range(n)], key=lambda p: p[1])
        d.ellipse([c[0] - 28 * K, c[1] - 15 * K, c[0] + 28 * K, c[1] + 15 * K], fill=(160, 150, 128))
        for p in pts:
            house(p[0], p[1], K)
        if kind == "harbour":
            d.line([(c[0] + 6 * K, c[1] + 10 * K), (c[0] + 20 * K, c[1] + 40 * K)], fill=(110, 80, 50), width=4 * K)
            d.line([(c[0] - 14 * K, c[1] + 12 * K), (c[0] - 22 * K, c[1] + 38 * K)], fill=(110, 80, 50), width=4 * K)
        label(name, (c[0], c[1] + 30 * K), font(SERIF_B, 24 * K))
        sub = {"Hillcrest": "hill town", "Ashford": "market town at the Wend ford", "Gullhaven": "fishing village"}[name]
        label(sub, (c[0], c[1] + 52 * K), font(SERIF_I, 14 * K))

# the hamlet on Grey Lake's shore in Ashford Vale (a change to vale_01): one house and a jetty
HAMLET = [(24, 46)]
j0, j1 = P(wd([(13, 61)])[0]), P(wd([(1, 61)])[0])
d.line([j0, j1], fill=(70, 50, 34), width=int(4 * K))
d.line([j0, j1], fill=(186, 150, 104), width=int(2.6 * K))
for hx, hy in sorted(HAMLET, key=lambda p: p[0] + p[1]):
    q = P(wd([(hx, hy)])[0])
    house(q[0], q[1], int(1.3 * K))
hq = P(wd([(22, 62)])[0])
label("Grey Lake shore", (hq[0] - 52 * K, hq[1] + 20 * K), font(SERIF_B, 17 * K))

# existing towns
mb = P(wd([(88, 203)])[0])
label("Millbrook", (mb[0], mb[1] + 26 * K), font(SERIF_B, 24 * K))
gc = P(wd([(226, 78)])[0])
label("Greystone clearing", (gc[0], gc[1] + 18 * K), font(SERIF_I, 13 * K))

# danger
f_d = font(SANS_B, 13 * K)
for n, (spt, sug) in enumerate(DANGER, 1):
    c = P(sk([spt])[0])
    r = 9 * K
    d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=(250, 236, 220), outline=C["danger"], width=2 * K)
    for a in range(4):
        ang = a * math.pi / 4
        d.line([(c[0] - math.cos(ang) * r * 0.7, c[1] - math.sin(ang) * r * 0.7),
                (c[0] + math.cos(ang) * r * 0.7, c[1] + math.sin(ang) * r * 0.7)], fill=C["danger"], width=int(1.6 * K))
    label(f"D{n}", (c[0] + 16 * K, c[1] - 10 * K), f_d, fill=(255, 220, 210), stroke=(90, 10, 10), anchor="lm")

def arrow(a, b, col):
    a, b = P(sk([a])[0]), P(sk([b])[0])
    n = int(math.dist(a, b) / (6 * K))
    for i in range(0, n, 2):
        t0, t1 = i / n, min(1, (i + 1) / n)
        d.line([(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0),
                (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)], fill=col, width=int(2.4 * K))
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    hs = 9 * K
    d.polygon([b, (b[0] - hs * math.cos(ang - 0.45), b[1] - hs * math.sin(ang - 0.45)),
               (b[0] - hs * math.cos(ang + 0.45), b[1] - hs * math.sin(ang + 0.45))], fill=col)


for tgt in [(1478, 520), (1466, 585), (1430, 645)]:
    arrow((1538, 580), tgt, (210, 40, 34))
for tgt in [(948, 508), (972, 552), (1002, 600)]:
    arrow((994, 494), tgt, (210, 40, 34))
label("ambush", P(sk([(1470, 672)])[0]), font(SERIF_I, 13 * K), fill=(255, 210, 200), stroke=(90, 10, 10))
label("the dragon path", P(wd([(-75, -225)])[0]), font(SERIF_I, 12 * K), fill=(255, 236, 200), stroke=(70, 44, 20))

# region, water and road names
f_reg = font(SERIF_I, 18 * K)
f_reg_big = font(SERIF_I, 22 * K)
for kind, name, outline in REGIONS:
    if not name:
        continue
    cx = sum(p[0] for p in outline) / len(outline)
    cy = sum(p[1] for p in outline) / len(outline)
    off = {"the Greyfells": (0, -16), "the Greyspine": (-10, -75), "the Eastwold": (0, 60), "Rushmere Fen": (6, 24), "Hillcrest Downs": (40, -16),
           "Gullhaven Downs": (60, 10), "Aldermouth fields": (12, -12), "the Wealds": (0, -8), "Pine Marsh": (10, 22)}.get(name, (0, 0))
    label(name, P((cx + off[0], cy + off[1])), f_reg_big if kind == "mountain" else f_reg,
          fill=(255, 248, 225), stroke=(50, 44, 30))
f_w = font(SERIF_I, 16 * K)
for name, outline in LAKES:
    cx = sum(p[0] for p in outline) / len(outline)
    cy = sum(p[1] for p in outline) / len(outline)
    off = {"Grey Lake": (-60, -14), "Cold Tarn": (38, 14), "Glasswater": (0, -30), "Wend Lake": (34, 50)}[name]
    label(name, P((cx + off[0], cy + off[1])), f_w, fill=(214, 238, 255), stroke=(20, 50, 80))
for name, pos in [("Alder River", (650, 465)), ("Wend River", (1440, 1050)), ("Wend River", (1060, 750)), ("Grey River", (330, 625))]:
    label(name, P(sk([pos])[0]), f_w, fill=(214, 238, 255), stroke=(20, 50, 80))
f_r = font(SERIF_I, 13 * K)
for name, pos in [("the North Road", (650, 340)), ("the Hill Road", (1520, 470)), ("the Pass", (965, 530)),
                  ("the Old Road", (1090, 835)), ("the Saltwood path", (930, 1250)), ("the Salt Road", (1110, 1150))]:
    label(name, P(sk([pos])[0]), f_r, fill=(255, 236, 200), stroke=(70, 44, 20))
label("the Sea", P(sk([(250, 300)])[0]), font(SERIF_I, 30 * K), fill=(170, 200, 220), stroke=(20, 40, 60))
label("the Sea", P(sk([(1780, 1200)])[0]), font(SERIF_I, 30 * K), fill=(170, 200, 220), stroke=(20, 40, 60))

# notes on the existing maps
f_note = font(SANS, 12 * K)
notes = [
    (wd([(-20, 70)])[0], (-150, -30), "1"),
    (wd([(4, 196)])[0], (-150, 40), "2"),
    (wd([(60, 55)])[0], (60, -70), "3"),
    (wd([(250, 30)])[0], (40, 40), "4"),
    (wd([(225, 125)])[0], (110, 20), "5"),
    (wd([(130, 233)])[0], (-30, 60), "6"),
    (wd([(28, 56)])[0], (-75, -22), "7"),
]
for p, off, t in notes:
    a = P(p)
    b = (a[0] + off[0] * K, a[1] + off[1] * K)
    d.line([a, b], fill=(255, 226, 140), width=int(1.5 * K))
    r = 11 * K
    d.ellipse([b[0] - r, b[1] - r, b[0] + r, b[1] + r], fill=(255, 226, 140), outline=(60, 40, 10), width=K)
    d.text(b, t, font=font(SANS_B, 14 * K), fill=(40, 30, 10), anchor="mm")

# ------------------------------------------------------------------ legend panel
x0 = MAPW
d.rectangle([x0, 0, W, H], fill=C["paper"])
d.line([x0, 0, x0, H], fill=(120, 100, 70), width=3 * K)
y = 40 * K
X = x0 + 30 * K


def ptext(t, fnt, fill=C["ink"], dy=None):
    global y
    d.text((X, y), t, font=fnt, fill=fill)
    bb = d.textbbox((X, y), t, font=fnt)
    y += dy if dy is not None else (bb[3] - bb[1]) + 8 * K


ptext("Odos — world plan", font(SERIF_B, 30 * K))
ptext("draft from the hand-drawn map", font(SERIF_I, 16 * K), dy=30 * K)

# inset sketch
sk_img = Image.open(SKETCH).convert("RGB")
iw = int(PANEL * 0.3)
sk_img = sk_img.resize((iw, int(iw * sk_img.height / sk_img.width)), Image.LANCZOS)
img.paste(sk_img, (int(X), int(y)))
d.rectangle([X, y, X + sk_img.width, y + sk_img.height], outline=(120, 100, 70), width=K)
y += sk_img.height + 12 * K
ptext("the sketch, same orientation", font(SERIF_I, 13 * K), dy=30 * K)

f_h = font(SERIF_B, 17 * K)
f_t = font(SANS, 12 * K)
ptext("Reading the plan", f_h)
for t in [
    "Drawn like the in-game overworld (M): up-left is the maps'",
    "nw edge, up-right ne, down-right se, down-left sw.",
    "Each diamond is one 160 m x 160 m map. 'i,j' is its cell;",
    "laid like bricks (odd columns half a map up-right). Gold exist.",
    "Dashed roads are changes inside existing maps; dotted are paths.",
]:
    ptext(t, f_t)
y += 14 * K
new_cells = [c for c in cells if not c["existing"]]
ptext(f"{len(new_cells)} new maps to build (cells with land)", f_h)
y += 6 * K

ptext("Places", f_h)
for t in [
    "Aldermouth: the city, a walled port where the Alder River meets the sea",
    "Hillcrest: a hill town on the downs, end of the North Road",
    "Ashford: market town by Wend Lake, where the roads meet at the ford",
    "Gullhaven: fishing village in a cove at the end of the Salt Road",
    "Millbrook (built), Greystone clearing (built, village site)",
]:
    ptext(t, f_t)
y += 14 * K
ptext("Red stars (D1-D7): lairs and trouble, suggestions", f_h)
for n, (_, sug) in enumerate(DANGER, 1):
    ptext(f"D{n}  {sug}", f_t)
y += 14 * K
ptext("Changes to the existing maps", f_h)
for t in [
    "1  Ashford Vale's sea coast becomes the shore of Grey Lake, a lake",
    "    under the Greyfells that drains west to the sea by the Grey River.",
    "2  Millbrook: the sketch has a pond at the head of Millbrook Creek.",
    "3  Ashford Vale: coming from the east the road bends south at",
    "    the bridge into the lane to Millbrook (no crossroads). Its",
    "    west end narrows to a footpath down to the shore of Grey Lake.",
    "4  Greystone Pines: the old road runs on from the clearing over",
    "    the ne edge to Ashford, where the Salt Road turns south.",
    "5  Greystone Pines: Pine Marsh grows south out of the map into a",
    "    wide swamp (dashed). The road keeps north of it.",
    "6  Millbrook: a footpath leaves the square south-east, under",
    "    Pine Marsh and through the Saltwood to Gullhaven.",
    "7  Ashford Vale: a cottage on Grey Lake's shore, with a jetty:",
    "    a fisher family, a shipwright and a fish smoker.",
]:
    ptext(t, f_t)
y += 14 * K

img = img.resize((W // 2, H // 2), Image.LANCZOS)
OUT.mkdir(parents=True, exist_ok=True)
img.save(OUT / "world_plan.png")

# ------------------------------------------------------------------ data for building the maps


def wround(pts):
    return [[round(v) for v in to_world(p)] for p in pts]


data = {
    "cell_size": CELL,
    "cells": [{k: v for k, v in c.items() if k != "q"} for c in cells],
    "towns": {n: {"at": list(p), "kind": k} for n, p, k in TOWNS},
    "paths": [{"name": n, "points": wround(p), "width": w} for n, p, w in PATHS],
    "hamlet": {"name": "the shore of Grey Lake", "houses": HAMLET, "jetty": [[13, 61], [1, 61]]},
    "danger": [{"id": f"D{n}", "at": wround(sk([p]))[0], "idea": s} for n, (p, s) in enumerate(DANGER, 1)],
    "regions": [{"kind": k, "name": n, "outline": wround(o)} for k, n, o in REGIONS],
    "lakes": [{"name": n, "outline": wround(o)} for n, o in LAKES],
    "rivers": [{"name": n, "points": [[round(v, 1) for v in to_world(q)] for q in p], "width": list(wdt)} for n, p, wdt in RIVERS],
    "roads": [{"name": n, "points": wround(p), "width": w, "change": dsh} for n, p, w, dsh in ROADS],
    "bridges": [{"at": wround([p])[0], "river": r, "road": n} for p, _, r, n in bridges],
    "coast": wround(COAST),
    "coves": [wround(cv) for cv in COVES],
}
(OUT / "world_plan.json").write_text(json.dumps(data, indent=1))
print(f"{len(cells)} cells, {len(new_cells)} new; towns {data['towns']}")
for c in cells:
    print(c["cell"], c["origin"], c["land"], c["existing"] or "")
