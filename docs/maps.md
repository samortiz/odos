# Map format and compiler

Maps are TOML in `maps/`, written and tuned by Claude. This is the format and what the compiler
does with it; **the rules for making maps (what goes where, naming, towns, creatures, checking)
are in `maps/MAPMAKING.md`.** Each file's comments describe its fields; `vale_03.toml` and the
`int_` files are good examples.

- `world.toml`: each outdoor map's `origin`, the roads and rivers that cross maps (in world
  metres), world bridges, and the overworld's `[[label]]`s (the map view names nothing else).
- `scatter.toml`: scatter rules (what grows where); `base = "<rule>"` grows that rule's items then
  its own.
  (`seed = "<rule>"` places them just where that rule would, so settled ground doesn't shift)
- `plants/<id>.txt`: what grows on each outdoor map, pinned ([below](#pinned-plants)).
- `creatures.toml`: creature tiers, and every spawn and its place, for `tools/creatures.py`.
- `world.toml` also holds the `[[rockfall]]`s (below), in world metres like its roads.
- `<id>.toml`: one map: size, `default_ground`, `scatter`, `[[area]]`s, roads, rivers, lakes,
  swamps, bridges, docks, fences, `[[place]]`d props and structures, hills, `[[spawn]]`s (any
  character in `src/data/creatures.ts` but the explorer), edges, `[[spot]]`s, and preview `[[view]]`s.
- `int_<name>.toml`: interiors (`interior = true`), outside the world and not in `world.toml`.

## The compiler (`npm run maps`)

Checks every map (and the people, quests and recipes: see the other docs), puts in the pinned plants,
records where roads cross shared edges (people's ways between maps), and writes
`public/assets/maps/<id>.json`, `world.json` (every map's spots and its ways to other maps, for
walking people between them; quest lairs), `work/<id>.json` (what can be gathered, cut, fished and
hunted on each outdoor map, and its ground to find ways over: [company.md](company.md), Working
unseen), and `overworld.png` (the map view: each map painted on
the image's own pixel grid by `Terrain.overworldPiece`, transparent outside its diamond, so the
maps meet with no seam). Previews: `output/maps/<id>_overview.png` (whole map; exits, start,
spawns, spots in blue, views) and `output/maps/<id>_<view>.png` close-ups at game scale.

The maps are shared out between several headless Chromes (by cores and free memory; `ODOS_PARTS`
sets how many). While shaping a map, `npm run maps -- --only int_cave,vale_03` compiles just those
in seconds: previews only, nothing written for the game, and no checks between maps. Finish with
the whole run.

All noise (relief, swamp pools, shore jitter, ground patches) and new growth are seeded by the
world (`WORLD_SEED`, read at world metres; scatter on a world-aligned cell grid, each cell
filled by the map it falls in, solid props kept inside their map), so neighbouring maps are
one landscape. The compiler then checks every shared edge (`tools/seams.ts`): ground, road,
water and water kind along the line, hills reaching over, solid props crossing, prop density
near the seam, doors and spots on it. It warns, and draws each seam in
`output/maps/seams/<a>_<edge>_<b>.png`. `tools/seam_stitch.py` (shapely; `--write` to save)
makes outlines agree across seams.

`tools/compile.ts` runs in headless Chrome through Vite (`tools/maps.mjs`), so it uses the game's
own code and the previews match the game.

### Pinned plants

A build moves nothing. Every plant, tree and rock the scatter rules grew stands in
`maps/plants/<id>.txt`, under its asset, one to a line (`x y variant`), and a build only reads them; so
a change to `scatter.toml` or to a map's ground shows only where something is grown again. Creatures
are pinned the same way, by `at` in `creatures.toml` (`maps/MAPMAKING.md` §7). To change what grows:

- **By hand**: edit, add or delete lines in the file.
- **A kind or a few, again by their rules** (all else stays, and they keep clear of it):
  `npm run maps -- --grow prp_130,cowslips --only vale_01`. Without `--only`, on every map; `--near x,y,r`
  only in that circle of the one map; `--seed 2` for another draw of the same rules.
- **Everything**: `--grow all --only <id>` for a new map; with `--near` for ground that was redrawn.
  Without `--near` it throws away what was tuned by hand on that map.
- **Only inside features** (areas, swamps, rivers and lakes with a `feature` name; `MAPMAKING.md` §4):
  `--grow all --features all`, or `--features "aspen_copse,brook"`, on every map or with `--only`. What grew there is
  replaced; the ground round them stays as it was.
- **What is now in the way**: a build warns of pinned plants on a road, on a deck, in a building or in water
  after a map was changed; `npm run maps -- --clear --only <id>` drops them.

These write the file and drafts of the previews; then `npm run maps` puts them in the game. The walls
of bushes and rocks along borders, ranges and rockfalls are not pinned: the compiler lays them from the
map's edges, as they must close.

## The island and its edges

- Outdoor maps are 160 m squares (at most 512 m) laid like bricks: odd columns (x from 160·i, odd
  i) are shifted half a map toward −y, so a map's nw and se sides each meet two maps and no more
  than three maps meet at any point. Neighbours come from the origins in `world.toml`.
- Edges are named by where they appear on screen: x = 0 `nw`, x = size `se`, y = 0 `ne`, y = size
  `sw`.
- Every stretch of edge that meets another map is open all along: walking over it anywhere goes on
  into the map across, which is already placed beside it, with no load (ground not yet placed
  can't be walked on, so a player who outruns the streaming waits at the edge a moment).
  `EdgeInfo.neighbours` in `src/mapdata.ts` names the maps across. Road crossings are
  still recorded as the ways people walk between maps.
- Only the rim of the world keeps a `border` (`forest`, `rocks`, `mountains`, `sea`). There the
  compiler lays a wall: a continuous chain of solid props (bushes, brambles, young trees, boulders;
  boulders across streams) on a wandering line about 16 m in, turning out to the edge where an open
  stretch begins. Gaps are at most 0.2 m, and the compiler fails a map if a body from the start
  could get behind a wall (`wallLeak`). Behind it the band is thicket or scree filled by
  `border_<border>` and `border_<border>_edge`, blocked only as a backstop. Mountain borders may be
  only on the far edges (`nw`, `ne`), as on a near edge they would hide the play area.
- Nothing is drawn outside a map. The island was scaffolded from a hand-drawn plan
  (`tools/world_plan.py` → `output/plan/world_plan.png`, `world_plan.json`; `tools/world_build.py`,
  needs shapely, overwrites only maps it generated: don't rerun it over tuned maps).

## Water and crossings

```toml
[[river]]                 # centre line in flow order (source first), one width per point or one
points = [[86, 100], [76, 106], [66, 112]]
width = [0.9, 1.1, 1.3]
# fordable = true         # default: rivers 2 m wide or narrower can be waded
# meander = 3             # metres of S-bend either side (default from width; 0 = none)
# depth = 1.5             # centre-line depth (default from width)
# flow = 0.7              # current, m/s (moves the streak overlays)
# bank = "mud"            # ground along the bank ("none" to leave it), bank_width = 0.8
# scatter = "river_bank"  # edge scatter rule for its banks, or "none"
# name = "Ash River"        # shown when fishing it (default "the river")
# fish = "estuary"        # lake, river, brook, marsh, estuary, sea; default brook if fordable, else river
# foul = true             # murky, like a swamp's pools (a sewer's channel); lakes too

[[lake]]
outline = [[48, 106], [60, 102], [70, 108], [72, 120]]
depth = 2.5               # in the middle; deepens 0.35 m per metre from the shore
# edge_jitter = 1.2       # metres the shore wanders
# bank, bank_width, scatter = "lake_bank", name, fish = "lake" as for rivers (the sea: fish = "sea")

[[swamp]]                 # mud ground, shallow murky pools, scatter rule "swamp"
outline = [[44, 108], [68, 104], [88, 114]]
water = 0.4               # share under water
# islands = [[[56, 112], [62, 110], [64, 116], [58, 118]]]   # dry clearings
# name, fish = "marsh"

[[bridge]]                # both ends on land, at any angle (turned to the nearest 15°); a road
from = [100, 116]         # passing within 4 m of its middle is routed straight over it
to = [100, 129]
# kind = "stone"          # "wood" (default: planks, railings) or "stone" (flags, parapets, piers)
# over = "the millrace"   # the river it spans, when others run close by: those keep their bends (rivers ease off near bridges)

[[dock]]                  # pilings, from the shore out into the water, along x or y
from = [74, 116]
to = [63, 116]
```

Rivers meander on their own (easing off at their ends and near bridges); swamps and lakes get
irregular shores; meeting waters merge smoothly. Water under 0.5 m can be waded at about half
speed; deeper blocks (swimmers aside). Roads are faster and mud slower, and pathfinding prefers the
faster way. Decks are 3 m wide and walkable over any water (a bridge's deck is a rotated rectangle,
`Deck`). A bridge's sides (railings, parapets) are solid along its length (`GameMap.onRail`): it
is walked on and off only at its ends, though swimmers pass under it in deep water.

An `[[area]]` with `over = true` lies on top of any swamp it touches: the swamp goes round it, and the area's
own ground and scatter apply there. `feature = "name"` on an area, swamp, river or lake lets `--features` grow it alone.

## Roads, structures, props, doors

```toml
[[road]]                  # dirt roads get wheel ruts (ruts = false to leave them off)
points = [[22, 62], [45, 58], [70, 52]]
width = 3.5
ground = "dirt"
milestones = 60           # a milestone every 60 m
fade = [0, 14]            # gives out over its first and last so many metres: narrower, then in patches

[[fence]]                 # post-and-rail, 2 m sections along x or y
from = [118, 36.5]
to = [134, 36.5]

[[place]]                 # a structure: at is its footprint's north corner (smallest x, y)
id = "hall"               # ids name places for doors, spots and saved states
asset = "str_003"
at = [66, 37]
facing = "se"             # front (and door) faces se (+x), sw (+y) or s (turned 45°)
door = { to = "int_hall" }   # walking into the door loads this interior (arriving at its start)

[[place]]                 # a prop with states: click nearby to change it; saved per map
id = "paddock_gate"
asset = "prp_027"
at = [118, 45]
yaw = 90                  # props: which rendered turn (0 runs along x, 90 along y)
state = "shut"

[[spot]]                  # a named place people's days use
name = "forge"
at = [70, 44]
# face = ...              # for a seat
# label = "the forge"     # what the almanac says

[[ring]]                  # a rock ring (docs/magic.md): nine rocks round bare earth, 3.5 m out, a spot in its middle
name = "millbrook_ring"   # the spot; src/data/waystones.ts names it
at = [42, 118]
label = "the rock ring west of Millbrook"

[[ambush]]                # a sentry at a spot; foes from cave mouths once it is roused (docs/combat.md)
id = "pass_clearing"
sentry = "goblin"
at = "clearing_middle"    # a spot
until = "pass_open"       # a world flag: laid no more once it is set (optional)
from = ["ambush_cave_1", "ambush_cave_2"]   # placed structures with a door point (no door link needed)
foes = [{ kind = "goblin", count = 3 }, { kind = "troll" }]   # taken in turn from the caves
```

```toml
[[swarm]]                 # caves and other interiors: foes that come only once set off (docs/combat.md)
id = "mine_3_run"
when = "near"             # or "door", "water", "back"
at = [26.25, 25.25]       # where the player sets it off, within r metres (3.5)
r = 4
from = [[13, 25.2], [37, 25.2]]   # where they come out, in turn
foes = [{ kind = "cave_spider", count = 6 }]
every = 2.5               # seconds between one and the next; all at once without it
say = "Spiders, more and more of them!"
until = "some_quest"      # no more once it is done (optional)
```

A `[[spawn]]` may have `after` and `until`: a finished quest (`"open_pass"`), a step it is past (`"open_pass.troll"`) or a
world flag, before which it is not there, or once which it comes no more.

A `door` on a structure with a door point, or on a prop with one (`doors` in its sheet's JSON:
the stairs `prp_124` and `prp_125`, the ways of the dungeon kit), leads to an interior's `start`,
unless it names a `place` in the map it leads to, whose door is then where the player arrives:

```toml
[[place]]                 # a shaft in the middle of a cavern, down to the ladder on the next level
id = "shaft"
asset = "prp_241"
at = [27, 33.5]
yaw = 0
door = { to = "int_mine_2", place = "ladder" }   # and the ladder's: { to = "int_mine_1", place = "shaft" }

[[place]]                 # a chest with treasure (tiers: CHEST_LOOT, src/data/chests.ts)
id = "mine_chest"         # needs an id; CHEST_CONTENTS by that id, if any, goes in first
asset = "prp_020"
at = [16, 59]
loot = "mid"
```

With no `place`, a way between two interiors arrives at the one door leading back; when several
do, the compiler asks for a `place`. It also fails a way whose arrival is blocked, and an unknown tier.

`npm run maps` checks that a swarm's foes can walk to where it is set off, and an ambush's kinds are monsters and that the biggest of them can walk from
each cave mouth to its spot.

A `[[place]]` with an `id` is a spot too (beds). Ground transitions break into patches near their
edges, and ruts curve where roads meet.

**Interiors**: `interior = true`, a `floor` material, optional floor `outline`, `walls` (a wall
section asset laid along the far, nw and ne, sides so the near sides never hide the room),
optional `wall_paint`,
furniture as `[[place]]`s, and the way out:

```toml
[[door]]
at = [6, 12]              # on the near edge
to = "vale_03"
place = "hall"            # come out just outside this place's door

[[hole]]                  # rock left standing in the floor, for passages to go round: dark, and blocked
outline = [[20, 20], [26, 21], [24, 27]]
```

Walls stand along every edge between floor and dark whose dark side is away from the camera, round
holes too. An interior may be up to 160 m, and may have its own `[[river]]`, `[[lake]]` and plants. Caves
and mines are laid out by `tools/cave_layout.py`, which writes the outline, holes and spots:
`maps/MAPMAKING.md`, Caves and dungeons. The sewers have no map files: the game makes their floors
([architecture.md](architecture.md), The sewers); a door `to = "sewers"` is the grate down to them.

**Made larger**: `larger = "int_x"` on `int_x_larger` says that it takes the place of `int_x`, under its name, once the player has paid
for it ([company.md](company.md), Improving a building). No door names it: the compiler links its doors as `int_x`'s, and
`world.json` has its spots under `larger`.

**Paint.** A `[[place]]`'s `paint` and an interior's `wall_paint` recolour a piece: each names the
piece's roles and the palette material to use instead.

```toml
[[place]]
asset = "prp_196"
at = [1.1, 5.1]
yaw = 0
paint = { wood = "wood_walnut", cloth = "cloth_woad", cloth_alt = "linen" }
```

A piece's roles and what they are made of are its `materials` in
`public/assets/landscape/interior.json` and `furnishings.json`, the only atlases whose pieces can
be painted; the materials are the palette's (`sprite_generator/data/landscape/palette.toml`). An
unknown role or material fails the compile. The game makes the recoloured sprites as they are
asked for (`assetOf`, `src/landscape.ts`), so a new colour never needs a new sprite. Most used:
woods `door_wood`, `wood_pine`, `_honey`, `_walnut`, `_cherry`, `_grey`, `_limed`; paints
`paint_red`, `_green`, `_blue`, `_black`, `gilt`; cloths `linen`, `cloth_madder`, `_woad`, `_weld`,
`_moss`, `_russet`, `_plum`, `_slate`, `_teal`, `_rose`; walls `whitewash`, `limewash_ochre`, `_pink`,
`_blue`, `_green`, `_cream`; stone `sandstone`, `slate_stone`.

Two interiors link with a `[[door]]` on each naming the other and no `place` (the Arms' stair).

**Locked doors**: any door, a building's (`door = { to = "int_x", needs = "flag", shut = "The door is
locked" }`) or an interior's `[[door]]`, may need a world flag (`needs`): until a conversation's
`world` effect sets it, the player is told `shut` instead of going through, and the door neither
glows nor is lit at night.

## Mountain ranges

Areas with `impassable = true` (and `scatter = "mountains"`). Their scree is open for about
`RANGE_REACH` (12 m, wandering 2.5 m, and zigzagging a metre or two at a few metres' scale,
`rangeLine`) in from the open ground; there the compiler lays the range's wall (`layRangeWalls`,
the same chain of boulders as a rockfall's, `layChain`; `RANGE_WALL_ITEMS` is boulders only).
Behind it the range is blocked (`MASSIF` in the blocked field, from `rangeDepth`, a metre behind
the wall's line). Depth is measured from open ground past the map's edges too (`RANGE_MARGIN`, 18 m):
the compiler gives each map the impassable outlines of the maps round it that come that near
(`CompiledMap.ranges`), so a range across an edge is one range, and neighbouring maps agree on
where the wall stands with no strip of foot opening along their edge. A strip along every road
through a range stays open (`PASS_CLEAR`) and the wall breaks for it: a road through a range is
its pass. `npm run maps` warns where a body could get behind the wall (`rangeLeak`). The wall is
buried as a rockfall's chain is: the open foot grows the area's rule (massifs, ridges, mountains
and crags, `str_005`, `str_008`–`str_011`) with the `rockfall` overlay on top of it, full at the
wall and thinning to nothing before the open ground in front (`rangeFootThickness`); behind the
wall `mountains_edge` heaps outcrops and boulders among the chain's in the first 4 m and
`mountains_massif` fills the rest.

Mountains the player may walk into are not ranges but open fells: an area with `scatter = "fells"`
and no `impassable`, so no wall and no blocked ground, only the rock the rule scatters.

## Rockfalls

```toml
[[rockfall]]              # world.toml, world metres (a map's own [[rockfall]] is in its metres)
points = [[3, 24], [10, 11], [13, -2], [9, -15]]   # its line, smoothed
width = 9                 # the blocked core's mean width, metres (default 6)
```

A heap of fallen rock along a wandering line that nobody finds a way through (`Rockfall`,
`rockfallDepth` in `src/mapdata.ts`). Each side of its core wanders on its own, from about a third
of the width to three halves of it, read at world metres so maps agree across edges. The compiler
rings the core with a chain of boulders (`layRockfallWalls`, the same chain as a range's wall,
`layChain`, broken only for roads, deep water and buildings; a road through it cuts the core
back, `ROCKFALL_ROAD_CUT` past its clear strip, so the chain lines the cut) and blocks it behind (`MASSIF`); the
ground over it is scree, heaped a little higher (relief). The core grows `rockfall_massif`
(`rockfall_edge` next to open ground), with fells, crags and outcrops among the boulders; round it
the `rockfall` scatter rule, an overlay (`overlay = true`: it grows on top of the ground's own
rule), sets down crags, outcrops and boulders at a density that is full at the core's edge and
thins to nothing about `ROCKFALL_REACH` (18 m, wandering) out (`rockfallThickness`). `npm run maps`
warns where a body could get into a core past its chain, as for a range (`rangeLeak`), and
`tools/creatures.py` keeps spawns off it.
