"""Town layouts: streets, and buildings in rows along them with their fronts (and doors) to the
street, so every door faces the camera. See maps/MAPMAKING.md (Towns).

    python3 tools/town_layout.py check [town]    # list conflicts (roads, rivers, water, overlaps)
    python3 tools/town_layout.py write <town>    # rewrite that town's buildings, yards and town roads

write replaces, in maps/<town>.toml: every [[place]] of a building (str_) or a loose barrel or
crate without an id, the yard and square areas, and the roads marked "# town:"; then it writes
the plan below in their place under the town's "# ---- <Town> ----" header. Wells, docks,
spots and everything else stay. Hand edits to those blocks are lost on a write, so make them
here. Then run npm run maps and look at output/maps/<town>_overview.png.
"""
import re, sys, math, tomllib
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = tomllib.load(open(f"{ROOT}/maps/world.toml", "rb"))

def fp(asset):
    d = tomllib.load(open(f"{ROOT}/sprite_generator/data/landscape/designs/{asset}.toml", "rb"))
    return d["structure"]["footprint"]

# Buildings that belong at the water's edge (a mill): kept out of a river, not back from its bank.
WATERSIDE = ("str_043",)

class Town:
    def __init__(self, mid):
        self.mid = mid
        self.places, self.roads, self.areas, self.boxes, self.errors = [], [], [], [], []
        ox, oy = W["maps"][mid]["origin"]
        self.wroads = [([(x - ox, y - oy) for x, y in r["points"]], r["width"]) for r in W["road"]]
        self.rivers = [([(x - ox, y - oy) for x, y in r["points"]], max(r["width"]) if isinstance(r["width"], list) else r["width"]) for r in W.get("river", [])]
        src = tomllib.load(open(f"{ROOT}/maps/{mid}.toml", "rb"))
        self.lakes = [l["outline"] for l in src.get("lake", [])]
        self.docks = [(d["from"], d["to"]) for d in src.get("dock", [])]

    def road(self, pts, width, ground="dirt", note=""):
        self.roads.append((pts, width, ground, note))

    def place(self, asset, x0, y0, facing, note="", variant=0, id=None):
        """A building; with an id, its door leads to the interior int_<id> (a lived-in house)."""
        f0, f1 = fp(asset)
        sx, sy = (f0, f1) if facing == "se" else (f1, f0)
        self.places.append((asset, x0, y0, facing, note, variant, id))
        self.boxes.append((x0, y0, x0 + sx, y0 + sy, f"{asset} {note} at {x0:.1f},{y0:.1f}"))

    def row_sw(self, road_y, road_w, x, items, gap=1.2, setback=0.8):
        """Buildings on the north (-y) side of an east-west road, fronts facing it (sw). An item
        is an asset, (asset, note), or (asset, note, id) for a lived-in house."""
        for it in items:
            if isinstance(it, (int, float)):
                x += it; continue
            asset, note, hid = (it + (None,))[:3] if isinstance(it, tuple) else (it, "", None)
            f0, f1 = fp(asset)
            self.place(asset, x, road_y - road_w / 2 - setback - f0, "sw", note, id=hid)
            x += f1 + gap
        return x

    def row_se(self, road_x, road_w, y, items, gap=1.2, setback=0.8):
        """Buildings on the west (-x) side of a north-south road, fronts facing it (se)."""
        for it in items:
            if isinstance(it, (int, float)):
                y += it; continue
            asset, note, hid = (it + (None,))[:3] if isinstance(it, tuple) else (it, "", None)
            f0, f1 = fp(asset)
            self.place(asset, road_x - road_w / 2 - setback - f0, y, "se", note, id=hid)
            y += f1 + gap
        return y

    def check(self, size=160):
        B = self.boxes
        for i, a in enumerate(B):
            if a[0] < 3 or a[1] < 3 or a[2] > size - 3 or a[3] > size - 3:
                self.errors.append(f"off the map: {a[4]}")
            for b in B[i + 1:]:
                if a[0] < b[2] + 0.5 and b[0] < a[2] + 0.5 and a[1] < b[3] + 0.5 and b[1] < a[3] + 0.5:
                    self.errors.append(f"overlap: {a[4]} / {b[4]}")
            for pts, w, *_ in [(p, w) for p, w in self.wroads] + [(p, w) for p, w, g, n in self.roads]:
                if seg_box(pts, a, w / 2 + 0.3):
                    self.errors.append(f"on a road: {a[4]}")
                    break
            for pts, w in self.rivers:
                if seg_box(pts, a, w / 2 + (0.3 if a[4].startswith(WATERSIDE) else 2.5)):
                    self.errors.append(f"in the river: {a[4]}")
                    break
            for poly in self.lakes:
                if box_in_poly(a, poly) or seg_box(poly + [poly[0]], a, 3.0):
                    self.errors.append(f"in the water: {a[4]}")
                    break
            for d0, d1 in self.docks:
                if seg_box([d0, d1], a, 2.0):
                    self.errors.append(f"on a dock: {a[4]}")
        return self.errors

    def toml(self):
        out = []
        for pts, w, g, note in self.roads:
            out += [f"[[road]]                        # town: {note}",
                    "points = [" + ", ".join(f"[{x:g}, {y:g}]" for x, y in pts) + "]", f"width = {w}", f'ground = "{g}"', ""]
        for outline, ground, scatter, note in self.areas:
            out += [f"[[area]]                        # {note}",
                    "outline = [" + ", ".join(f"[{x:g}, {y:g}]" for x, y in outline) + "]", f'ground = "{ground}"']
            if scatter: out.append(f'scatter = "{scatter}"')
            out.append("")
        for asset, x0, y0, facing, note, variant, hid in self.places:
            lock = f', needs = "bought_{hid}", shut = "{FOR_SALE[hid]}"' if hid in FOR_SALE else ""
            out += [f"[[place]]{'                       # ' + note if note else ''}"]
            if hid: out.append(f'id = "{hid}"')
            out += [f'asset = "{asset}"', f"at = [{x0:.1f}, {y0:.1f}]", f'facing = "{facing}"']
            if variant: out.append(f"variant = {variant}")
            if hid: out.append(f'door = {{ to = "int_{hid}"{lock} }}')
            out.append("")
        return "\n".join(out)

def dist_seg(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy or 1)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)

def seg_box(pts, box, r):
    x0, y0, x1, y1 = box[:4]
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        for k in range(21):  # sample the segment
            t = k / 20
            px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            cx, cy = min(max(px, x0), x1), min(max(py, y0), y1)
            if math.hypot(px - cx, py - cy) < r:
                return True
    return False

def inside(px, py, poly):
    c = False
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        if (ay > py) != (by > py) and px < ax + (bx - ax) * (py - ay) / (by - ay):
            c = not c
    return c

def box_in_poly(box, poly):
    x0, y0, x1, y1 = box[:4]
    return any(inside(x, y, poly) for x, y in ((x0, y0), (x1, y0), (x0, y1), (x1, y1), ((x0 + x1) / 2, (y0 + y1) / 2)))

def rewrite(t, header, blocks_note):
    """Replace a town's buildings, yard areas and town roads in its map file with t's."""
    path = f"{ROOT}/maps/{t.mid}.toml"
    text = open(path).read()
    parts = re.split(r"\n(?=\[\[|\[edges\]|# ----)", text)
    keep = []
    for b in parts:
        head = b.split("\n", 1)[0]
        # The town's own buildings: those without an id, and its houses (ids "<town prefix>_...").
        own = re.search(r'^id = "([a-z]+)_', b, re.M)
        if head.startswith("[[place]]") and re.search(r'^asset = "(str_|prp_023|prp_024)', b, re.M) and (
                "id =" not in b or (own and own.group(1) == PREFIX.get(t.mid))):
            continue
        if head.startswith("[[area]]") and ("trodden ground" in head or "the square" in head or "yards" in head):
            continue
        if head.startswith("[[road]]") and "# town:" in head:
            continue
        if re.match(rf"# ---- {re.escape(header)} -", head):  # its own header, not "<Town>'s ..."
            b = f"# ---- {header} " + "-" * (88 - len(header) - 7) + "\n" + blocks_note + "\n\n" + t.toml().rstrip() + "\n"
        keep.append(b.rstrip("\n") + "\n")
    open(path, "w").write("\n".join(keep))


# ---------------------------------------------------------------- the towns

# Each town's houses have ids starting with its prefix ("ash_inn"); their interiors are int_<id>.
# Empty buildings the player can buy (src/data/company.ts): what a door says until then.
FOR_SALE = {
    "ash_lodge": "The door is locked. The masons' lodge stands empty; Brand built it",
    "hill_woolhouse": "The door is locked. The wool house stands empty; it belongs to the town",
    "ald_heron": "The door is locked. Heron House stands empty; Dame Isabel has the key",
}
PREFIX = {"ashford": "ash", "hillcrest": "hill", "aldermouth": "ald", "gullhaven": "gull"}


def along(t, road, x, items, gap=1.4, setback=0.8, width=3.0):
    """Buildings on the north side of a road that runs roughly east (its y read off the road),
    fronts facing it (sw)."""
    def y_at(xx):
        for (ax, ay), (bx, by) in zip(road, road[1:]):
            if ax <= xx <= bx:
                return ay + (by - ay) * (xx - ax) / (bx - ax)
        return road[-1][1]
    for it in items:
        asset, note, hid = (it + (None,))[:3] if isinstance(it, tuple) else (it, "", None)
        f0, f1 = fp(asset)
        front = min(y_at(x), y_at(x + f1)) - width / 2 - setback
        t.place(asset, x, front - f0, "sw", note, id=hid)
        x += f1 + gap
def aldermouth():
    t = Town("aldermouth")
    # Streets. The North Road comes down into the square; Bridge Street crosses the Alder River
    # south of it into the lower town, where the High Street of shops runs east. Every
    # building is lived or worked in: its id names its interior (int_<id>).
    t.road([(64, 102), (65, 114)], 2, "dirt", "Bridge Street, on south past the High Street")
    t.areas.append(([(41, 46), (69, 46), (69, 64), (41, 64)], "cobbles", "town", "Aldermouth: the square"))
    # The square: the Anchor and the bank on its north side; the fishmonger and the harbour
    # watchtower by the docks on its west.
    t.row_sw(46, 0, 53.0, [("str_023", "the Anchor, Aldermouth's inn", "ald_inn"), ("str_038", "Gervase's bank", "ald_bank")], gap=1.0)
    # North of the river, one row: Quay Street's houses along the water from the square, and the
    # Mage's Tower at its end, a little apart.
    x = t.row_sw(47.5, 1.6, 74.0, [("str_018", "the mayor's house", "ald_mayor"), ("str_020", "Hugo the wine-merchant's", "ald_vintner"),
                                   ("str_017", "Aldwin the scrivener's", "ald_scrivener"), ("str_018", "Dame Isabel's", "ald_isabel")], gap=1.0)
    x = t.row_sw(47.5, 1.6, x + 0.4, [("str_022", "the Mage's Tower", "ald_tower")])
    t.road([(69, 47.5), (x + 1, 47.5)], 1.6, "cobbles", "Quay Street, on from the square along the river")
    t.place("str_031", 35.0, 49.0, "se", "Bertrade the fishwife's, by the harbour", id="ald_fishmonger")
    t.place("str_021", 29.0, 38.5, "se", "the harbour watchtower", id="ald_watch")
    t.place("str_039", 42.0, 80.0, "se", "Eustace's boatyard, on the shore below the river mouth", id="ald_boatyard")
    # South of the river, a short block of three streets. The High Street: six shops.
    x = t.row_sw(88, 2.5, 63.0, [("str_025", "Herlewin's, the general store", "ald_store"), ("str_028", "Master Aelred the apothecary's", "ald_apothecary"),
                                 ("str_027", "Amice the clothier's", "ald_clothier"), ("str_030", "Walter's bakery", "ald_bakery"),
                                 ("str_033", "Roland the swordsmith's", "ald_weaponsmith"), ("str_032", "Bartholomew the armourer's", "ald_armourer"),
                                 ("str_019", "Heron House, empty: the player can buy it", "ald_heron")],
                 gap=1.4, setback=1.2)
    t.road([(60, 88), (x + 1, 88)], 2.5, "cobbles", "the High Street: the shops")
    # West of Bridge Street, toward the shore: fishers' shacks and cottages.
    t.place("str_015", 52.5, 91.5, "se", "Gerard the fisherman's", id="ald_gerard"); t.place("str_013", 56.5, 100.0, "se", "Tostig the net-mender's", id="ald_tostig")
    t.place("str_013", 57.0, 106.5, "se", "Leofgar the eel-man's", id="ald_leofgar"); t.place("str_012", 57.5, 113.0, "se", "Dodda the ratcatcher's", id="ald_dodda")
    # Back Lane: the trades that want room or smell, and a house. Mill Lane behind it: houses.
    x = t.row_sw(99, 2, 67.5, [("str_034", "Herbert the butcher's", "ald_butcher"), ("str_040", "Drogo the tanner's", "ald_tanner"),
                               ("str_029", "Ermengarde the barber-surgeon's", "ald_healer"), ("str_036", "Hamon the bowyer's", "ald_bowyer"),
                               ("str_035", "Godgifu the herbalist's", "ald_herbalist"), ("str_016", "Wace the lamplighter's", "ald_wace")], gap=1.4)
    t.road([(64, 99), (x + 1, 99)], 2, "dirt", "Back Lane")
    x = t.row_sw(110, 2, 68.8, [("str_012", "Margery the washerwoman's", "ald_margery"), ("str_014", "Hubert the carpenter's", "ald_carpenter"),
                                ("str_015", "Ansel the miller's", "ald_miller"), ("str_001", "Warin the rope-maker's", "ald_ropemaker"),
                                ("str_016", "Muriel the seamstress's", "ald_muriel")], gap=1.6)
    t.road([(65, 110), (x + 1, 110)], 2, "dirt", "Mill Lane")
    # The mill, by itself on the river's south bank above the town, between the Alder and the millrace cut from it
    # (the map's own [[river]] and footbridge, under Features), and the path to it from the High Street's end. Any
    # further west and its cap hides the door of the Mage's Tower across the river.
    t.place("str_043", 118.0, 55.0, "se", "Ansel's mill, its wheel in the millrace", id="ald_mill")
    t.road([(129.8, 88), (128, 77), (128.8, 67), (133.5, 61), (133.5, 57), (126, 57)], 1.4, "dirt", "the path to the mill")
    return t
def ashford():
    t = Town("ashford")
    east = [(58, 83), (75, 85), (100, 88), (125, 93), (150, 99)]
    # A small market town: six shops on Market Street, and houses with room about them. Every
    # building is lived in or worked in: its id names its interior (int_<id>).
    t.areas.append(([(55, 36), (71, 36), (71, 52), (55, 52)], "cobbles", "town", "Ashford: the square"))
    t.place("str_023", 59.0, 27.2, "sw", "the Ford House, Ashford's inn, on the square", id="ash_inn")
    t.place("str_003", 44.5, 35.5, "se", "the moot hall, on the square", id="ash_moot")
    x = t.row_sw(44, 3.5, 73.0, [("str_025", "Thurstan's, the general store", "ash_store"), ("str_030", "Mildred's bakery", "ash_bakery"),
                                 ("str_028", "Elfric the apothecary's", "ash_apothecary"), ("str_032", "Godwin the armourer's", "ash_armourer"),
                                 ("str_033", "Sigeric the weaponsmith's", "ash_weaponsmith"), ("str_034", "Hamo the butcher's", "ash_butcher")],
                 gap=1.6, setback=1.2)
    t.road([(71, 44), (x + 1, 44)], 3.5, "cobbles", "Market Street: the shops")
    # Ford Lane stands well back (19 m), so its houses don't hide the shop fronts from the camera.
    t.row_se(55.8, 3.5, 10.0, [("str_014", "Ealdred the mayor's house", "ash_mayor"), ("str_016", "Oswy the carter's", "ash_carter")], gap=2.0)
    x = t.row_sw(63, 2, 73.0, [("str_002", "Wulfstan the toll-keeper's", "ash_toll"), ("str_016", "Hilda the spinner's", "ash_hilda"),
                               ("str_017", "Brand the mason's", "ash_mason"), ("str_001", "Cola the shepherd's", "ash_shepherd"),
                               ("str_015", "old Ebba's", "ash_ebba"), ("str_020", "the masons' lodge, empty: the player can buy it", "ash_lodge")], gap=2.0)
    t.road([(52, 63), (x + 1, 63)], 2, "dirt", "Ford Lane")
    along(t, east, 60.0, [("str_031", "Gytha's, the fishmonger, by the dock", "ash_fishmonger"), ("str_013", "Leof the eel-catcher's shack", "ash_eel"),
                          ("str_001", "Ordric the thatcher's", "ash_thatcher"), ("str_016", "Dunstan's", "ash_dunstan"),
                          ("str_014", "Hereward the boatman's", "ash_boatman")], gap=2.0)
    return t
def hillcrest():
    t = Town("hillcrest")
    t.road([(60, 90), (60, 34)], 3.5, "cobbles", "the High Street: the shops")
    t.road([(80, 25), (80, 100), (68, 100)], 2, "dirt", "Back Lane")
    t.areas.append(([(52, 88), (70, 88), (70, 104), (52, 104)], "cobbles", "town", "Hillcrest: the square"))
    # Six shops up the High Street; every building is lived or worked in (its id names int_<id>).
    t.row_se(60, 3.5, 35.0, [("str_025", "Rowena's, the general store", "hill_store"), ("str_033", "Baldric the weaponsmith's", "hill_weaponsmith"),
                             ("str_032", "Tancred the armourer's", "hill_armourer"), ("str_027", "Wulfrun the clothier's", "hill_clothier"),
                             ("str_028", "Gisela the apothecary's", "hill_apothecary"), ("str_034", "Roger the butcher's", "hill_butcher")],
             gap=0.8, setback=1.2)
    # The Inn stands out on the square, south and east of the Back Lane houses so it hides none.
    t.place("str_023", 66.0, 83.5, "sw", "the Shepherd's Rest, Hillcrest's inn, on the square", id="hill_inn")
    t.row_se(80, 2, 26.0, [("str_017", "the wool house, empty: the player can buy it", "hill_woolhouse"), ("str_021", "the watchtower on the crest: the town watch", "hill_tower"), ("str_017", "Cuthred the drover's", "hill_drover"),
                           ("str_036", "Ailward the bowyer's", "hill_bowyer"), ("str_020", "Mother Elgiva's, the beekeeper", "hill_elgiva"),
                           ("str_002", "Leofwine the shepherd's", "hill_shepherd")], gap=3.0)
    t.row_se(52, 0, 89.0, [("str_030", "Bennet's bakery", "hill_bakery"), ("str_016", "Ranulf the mayor's", "hill_mayor")], gap=3.0)
    t.row_se(60.2, 4, 106.5, [("str_014", "Merewyn the dairywoman's", "hill_dairy"), ("str_001", "Wybert the forester's", "hill_forester"),
                              ("str_016", "old Tilda's", "hill_tilda"), ("str_012", "Gamel the hedger's shack", "hill_gamel")], gap=3.0)
    return t

TOWNS = {
    "aldermouth": (aldermouth, "Aldermouth",
                   [([(36, 30), (115, 30), (115, 46), (36, 46)], "Aldermouth: the upper town's yards"),
                    ([(52, 77), (128, 77), (128, 92), (114, 95), (114, 114), (64, 115), (54, 112)], "Aldermouth: the lower town's yards")],
                   "# Streets run along the map's axes and every building stands on the far side of its street,\n"
                   "# its front (and door) to the street: the High Street's shops south of the Alder River, a row of\n"
                   "# houses on each of Back Lane and Mill Lane behind them, and one row along Quay Street north\n"
                   "# of the river, the Mage's Tower at its end. town: roads are\n"
                   "# the town's own; the North Road and Bridge Street come from world.toml.\n"
                   "# Laid out by tools/town_layout.py: change it there, then write."),
    "ashford": (ashford, "Ashford",
                [([(40, 6), (62, 6), (62, 24), (118, 24), (128, 54), (128, 68), (118, 93), (58, 89), (42, 62)], "Ashford: the yards about the houses")],
                "# A small market town. Market Street's five shops run east from the square; houses face\n"
                "# Ford Lane and the lake road, with room about them.\n"
                "# Every front faces its street from the far side, so the doors show.\n"
                "# Laid out by tools/town_layout.py: change it there, then write."),
    "hillcrest": (hillcrest, "Hillcrest",
                  [([(44, 32), (70, 32), (70, 24), (86, 24), (86, 104), (72, 106), (68, 140), (48, 140), (44, 104)], "Hillcrest: the yards about the houses")],
                  "# The High Street's shops run north up the crest from the square, houses on Back Lane\n"
                  "# behind them and down the south road. Fronts face their streets from the far side.\n"
                  "# Laid out by tools/town_layout.py: change it there, then write."),
}

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "check"
    names = sys.argv[2:] or list(TOWNS)
    for name in names:
        plan, header, yards, note = TOWNS[name]
        t = plan()
        errs = t.check()
        print(f"{name}: {len(t.places)} buildings" + ("" if not errs else ", " + str(len(errs)) + " problems"))
        for e in errs:
            print("  ", e)
        if cmd == "write":
            if errs:
                print("   not written: fix the problems first")
                continue
            for k, (outline, label) in enumerate(yards):
                t.areas.insert(k, (outline, "dirt", "town", label))
            rewrite(t, header, note)
