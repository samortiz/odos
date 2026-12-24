# Making maps for Odos

The rules and patterns every map follows, so a new map area can be made quickly and fit the
rest of the island. `docs/maps.md` is the reference for the file format and the compiler; this
guide is about how we use it: what goes where, what things are called, and how to check the result.

**Keep this guide current.** When map work settles a new rule, a new pattern, a new named
place, plant, building or label, add it here in the same change. When a rule here turns out
wrong, fix it here. The tables below are the catalogue to reuse from.

---

## 1. Making a new map area: the checklist

1. **Place it on the plan.** Find its cell on `output/plan/world_plan.png`. Outdoor maps are
   160 m squares on the brick grid (section 2). Add `[maps.<id>]` with its `origin` to
   `maps/world.toml`.
2. **Agree with the neighbours.** Read the maps across each edge. Every area outline, range,
   wood, swamp, lake, coast and road that crosses an edge must continue across it in the same
   place (section 3).
3. **Shape the land** (section 3): default ground and scatter, areas, water, hills, ranges.
4. **Grow it** (section 4): every area names a scatter rule. If the place is named, give it its
   own rule with a plant found nowhere else.
5. **Name it** (section 5): the map's `name`, its places, and any `[[label]]` for the map
   view (M).
6. **Build it** (section 6): towns are laid out along streets with fronts to the street.
7. **People it** (section 7): creatures and animals with `[[spawn]]`, people in `src/people/`.
8. **Quests** (section 8, and `docs/quests.md`) give directions from labelled features.
9. **Check it** (section 10): `npm run maps`, look at the overview and close-ups, take an
   in-game screenshot.
10. **Update this guide** with anything new.

---

## 2. The world grid

- **Size:** outdoor maps are 160 m squares (at most 512 m). One tile is 1 m.
- **Brick layout:** odd columns of maps (x from 160·i, odd i) are shifted half a map toward
  -y, so no more than three maps meet at a point. Keep it that way.
- **Coordinates:** game x runs down-right on screen (se), y down-left (sw). A map's `origin`
  in `world.toml` is the world position of its (0, 0) corner.
- **Edges are named by where they appear on screen:** x = 0 is `nw`, x = size is `se`,
  y = 0 is `ne`, y = size is `sw`. On screen north is up: the corner between the `nw` and
  `ne` edges.
- **Open edges:** every stretch of edge shared with another map is open all the way along.
  The world is continuous: the maps around the player are placed beside each other, so walking
  over an edge goes straight on into the map across with no load, and everything near a seam
  is seen from both sides. Only the rim of the world keeps a `border`
  (`forest`, `rocks`, `mountains`, `sea`), and the compiler lays a wall of solid props there.
- **The sea at the rim:** keep the sea at least about 25 m deep over every rim stretch. A
  coast must cross into the neighbouring map well away from the rim corner, and both maps' sea
  outlines must agree there.
- **Seams:** an area, lake or swamp that reaches an edge must go on in the neighbour with the
  same shape there: the same ground, the same name and depth for water. A hill belongs to the
  map that holds its centre; if it reaches over the edge, draw it in the neighbour too
  (comment `# drawn here too: it reaches over from <map>`). Noise and scatter are seeded by
  the world, so they agree by themselves. `tools/seam_stitch.py` (needs shapely; dry run
  first, then `--write`, until it changes nothing) splices outlines across every seam and
  lists what it cannot match.
- **The plan:** `tools/world_plan.py` draws `output/plan/world_plan.png`.
  `tools/world_build.py` scaffolded the first maps from it. Don't rerun it over tuned maps.
- **Roads and rivers** that cross maps are drawn once, in world metres, in `world.toml`. Every
  map gets its part. A road crossing an edge is a way people walk between maps.
- **Interiors** (`int_*.toml`, `interior = true`) are outside the world, reached through doors,
  and not placed in `world.toml`.

---

## 3. Shapes: land, water and shores

**Areas.** A map has a `default_ground` and a `scatter` rule for its open ground. `[[area]]`
outlines lay other ground and scatter on top. Where areas overlap, the last one wins. An area
that sets no `scatter` keeps the rule under it, so always set one. Comment each area with what
it is (`# Saltwood`, `# a copse`, `# Hillcrest: the square`). Place rules (section 4) and some
tools find areas by those comments.

**Shapes look natural.** Woods, swamps, downs and coasts are irregular polygons that wander.
Small copses and stands break up open ground. Towns are the only straight-edged things.

**Agreeing across edges.** An area or range that reaches an edge is drawn in every map it
covers, and the outlines must meet at the edge. The same goes for coasts, lakes, swamps and
mountain ranges.

**Ground materials:** `grass`, `forest_floor`, `dirt`, `sand`, `mud`, `cobbles`, `thicket`,
`scree` (see `GROUND_SWATCHES` in `src/mapdata.ts`).

**Mountains.** A range is an area with `impassable = true` and `scatter = "mountains"`; how the
compiler walls it is in `docs/maps.md`. The rules: what stops the player must be rocks they can
see, never bare blocked scree; roads through a range are its passes; the foot of a range is the
walkable ground just outside it, an area with `scatter = "rocky_foot"`; the `mountains` rule grows
roseroot on the open scree, and nothing to forage goes behind the wall (`mountains_edge`,
`mountains_massif`), which can't be reached. A range narrower than about 25 m is open scree all
through, with no wall: make it wider, or use a rockfall, if it must block. A range is drawn in
every map it covers, so its outline must agree across shared edges (the compiler reads the
neighbours' outlines too, so a range running across an edge is walled as one range, with its wall
heaped like a rockfall's).

**Open fells.** Mountains the player may walk into are an area with `scatter = "fells"` and no
`impassable`: peaks with scree between and boulders heaped in patches, thick enough in places
that the way across winds between them. No wall stands in them. Where the scatter leaves a straight open stretch of 30 m or more, break
it with a boulder or an outcrop placed by hand (`# Rocks across the longest open stretches`), and
check that no way through is closed. The Greyfells are open fells,
from the coast north of the Grey River round the north of Grey Lake and up to the Pass and
Glasswater (`wealds`, `grey_lake`, `greyfells`, `greyfells_east`, the south of `greyspine`, and
the corner of `rushmere_fen_west` south of the Pass); the Greyspine north of Glasswater and the
Pass (`greyspine`'s north, `greyspine_north`, `rushmere_fen_west`), the Crowns and Cold Tarn's arms
are walled ranges.

**A basin inside a range** (the heart of the Crowns: `crowns`, `crowns_east`, `greyspine_north`): an area
of open fells (`# the basin in the Crowns`, `crowns_fells`) cut out of the range's impassable outline in every
map it reaches, 28 m or more from the outside all round, so rock 12 m deep stands on both sides of the
range's core (measure to the shoreline too, where the range runs into the sea). Its one way in is the
gap in the Crowns, a gorge from the shore at the range's north-west corner (spot `gorge_mouth`): a slot a
metre wide in the outline, with a `scree` road without ruts down it and a rockfall 9 m to each side of the
road, whose cores the road cuts back to a way about 10 m wide. A slot alone would leave 25 m of
open foot between the walls. Structures can't cross a seam, so boulders crowd along one in the `fells`
rule: where maps meet inside the basin, a run of open scree (`rocky_foot`) breaks up the line.

**Lines of rock.** Where rock must stop the player along a line (in the mountains above all), use
a rockfall (`[[rockfall]]` in `world.toml`, format in `docs/maps.md`), never a thin range or a row of
placed boulders: a thick heap of big and small rock, thinning out slowly on both sides, so it
reads as a pile nobody can find a way through, not a line. Let its line wander, give it a width
of 7 to 9 m, start and end it well inside deep water or a walled range so nothing slips round
its ends, and cross map edges squarely, away from corners where three maps meet. Look at it in
the overview and a close-up `[[view]]`. A range's open foot against a river is a way along the
bank, so where a range meets a river and must stop walkers, close the bank with a rockfall from
the water into the range's core. A rockfall laid across a road narrows the way to the road
itself: its core is cut back from the road (`ROCKFALL_ROAD_CUT` past `PASS_CLEAR`), its chain
lines both faces of the cut, and its rocks lie scattered in the grass on both sides down to the
road's edge. The six there are:

- **Grey Lake to Glasswater**: from Grey Lake's north-east corner (right at the shore, in
  `vale_01`) up through the Greyfells to Glasswater's south-east shore. With Grey Lake, the Grey
  River, Glasswater and the Alder River above it, it parts the Greyfells in two: walkers between
  Ashford Vale and Aldermouth go up the Pass, take the path north and cross the Alder by its
  timber bridge. Keep every other way across closed (the Alder and Grey River unfordable and
  unbridged there).
- **The dragon's valley**: from the Alder (starting on its west bank) round the south of the
  block behind the dragon's gate and along the valley's south side to the clearing at the top of
  the Pass, so the valley is reached only from the clearing.
- **The valley's west end**: from the Alder's westward bend into the core of the range north of
  the valley, so the range's foot along the river is no way round the clearing to the bridge.
- **The Pass's mouths**: one across the path north below the Alder bridge, from the range west
  of it into the range east of it, and one across the Pass where the range's arm south of Cold
  Tarn ends, from inside the arm out into the fells. Each leaves the way in no wider than the
  road and its verges, so the Pass's foes are not easily run round.
- **West of Cold Tarn**: across the neck where the range's arm south of the tarn leaves the range,
  core to core. The neck is too thin to hold a wall right across, and without the rockfall the tarn's
  shore is a way into the clearing round the Pass's north mouth.

**Pockets in a range** (`greyspine_north`: `# the mine's valley ...` north of the Alder River,
`# the wolves' valley ...` south of it): a short valley off a river's bank, made by cutting a notch in the range's
outline from the bank and laying an area of `scree` with `greyspine_foot` in it. The wall follows the notch, so it
needs no rockfall as long as the range keeps its 25 m behind it. After cutting one, walk the ways
round it in the game: neither may open into the clearing or past the Pass's mouths.

**Hills** (`[[hill]]`) raise the ground; Hillcrest sits on them.

**Rivers** are listed in flow order, source first. Water runs down from the high ground to the
lakes and out of them to the sea. Width grows downstream. Give every river a `name` ("Ash River").
Rivers 2 m wide or narrower are fordable creeks. A river's banks take the `river_bank` edge
rule.

**Lakes** take `lake_bank` and have a `name`. The sea is a lake named "the sea" with
`fish = "sea"` and `scatter = "shore"`. A sea border strip uses `shore` too. The sea's sand bank
is 2.2 m everywhere (one width per lake); a wider beach is a sand `[[area]]` (`# a wide beach`,
`scatter = "beach"`) hugging a stretch of coast, about 9 m deep and tapering to nothing where the
coast reaches the map's edge, so the neighbours still agree. Gull Point, the east coast, the
Saltwood coast and the north coast have one.

**A tarn in the mountains** (Cold Tarn, `rushmere_fen_west`): the lake sits in a stony basin
(`rocky_foot`) under the range, with two arms of the range drawn round it (each at least 25 m
across, so the compiler walls them), and placed crags and a fell closing the open side down to
one gap about 12 m wide. Its river leaves by a gorge of its own. The kraken lies in it, and needs
its shape kept: open water at least 1 m deep, about 16 by 11 m of it, with the wadeable shallows
(1.4 m wide, which every lake's shelving bed gives) unbroken all round, for that is where it drags people.

**Shores:**

| Water | Edge scatter rule | Bank ground |
|---|---|---|
| River | `river_bank`: reeds, rushes, flags, meadowsweet | mud |
| Lake | `lake_bank`: reed beds, cattails, lilies | sand |
| Sea (its sand shows the tide's strand lines along the shore, painted by the game: `STRAND` in `src/paint.ts`) | `shore`: barnacled rocks and sea boulders from the shallows up the sand, mussel and clam beds and wrack at the tide line, samphire, sea kale, sea beet and sea holly above it | sand |
| Swamp | the `swamp` rule (or the place's own) | mud |

**Crossings.** Bridges (`[[bridge]]` in `world.toml` for world rivers) go where roads cross
rivers; give them a comment ("the Salt Road over the Wend River"). Lay a bridge along its road,
centred on the crossing, long enough that both ends are on land (the river's width and about
4 m either side; more when the road crosses at a slant). The compiler turns it to the nearest
15 degrees and routes the road straight over it, so the road meets both ends. Stone
(`kind = "stone"`) for towns, old roads and the lane over the Ash River; timber for tracks, passes
and footpaths. Keep buildings a few metres clear of a bridge's ends. Docks go at fishing
places and harbours.

---

## 4. Plants: scatter rules and foraging

What grows where is `maps/scatter.toml`, but **what has grown is pinned** (`maps/plants/`): a change to a rule
does nothing until its kinds are grown again, a few at a time ([docs/maps.md](../docs/maps.md), Pinned plants). A foraged plant is a landscape prop whose name is
in `PLANTS` in `src/data/plants.ts`. **Every biome rule and every named place grows at least one
foraged plant found nowhere else**, so each place has something only it gives.

**Biome rules and their own plants:**

| Rule | Used for | Plant found only here |
|---|---|---|
| `meadow` | open grassland (most maps' default) | Crab Apple |
| `clearing` | grassy clearings in woods, islands in swamps | Wild Strawberries |
| `oak_wood` | lowland broadleaf wood | Ramsons |
| `mixed_wood` | small copses, everything together | Box Shrub |
| `pine_wood` | pine forest | Chanterelles |
| `birch_wood` | light birch copses on poor ground | Lily of the Valley (also Birch Clump, Birch Log) |
| `parkland` | the Wealds: meadow with trees in ones and twos | Cowslips, Medlar |
| `downs` | open chalk downs | Wild Thyme |
| `crops` | sown fields | Corncockle |
| `furrows` | ploughed fields | Fat Hen |
| `rocky` | stony open ground | Stonecrop |
| `rocky_foot` | the walkable foot of a mountain range | Harebells (roseroot also on the open scree, `mountains`) |
| `rocky_foot`, `fells`, `mountains` | every range's stone, foot and scree | Roseroot, Lichened Stones (crottle), Mountain Avens, Purple Saxifrage, Moss Campion; not on `mountains`: Mossy Boulder (rock moss), Alpine Lady's Mantle |
| `river_bank` (edge) | river banks | Meadowsweet |
| `lake_bank` (edge) | lake shores | White Water Lily, Yellow Pond Lily |
| `swamp` | swamps (default for `[[swamp]]`) | Sundew |
| `shore` (edge) | the sea's edge | Sea Kale, Samphire, Sea Beet, Sea Holly; shellfish and weed: Mussel Bed, Clam Bed, Bladderwrack, Barnacled Rock (mussels, periwinkles) |
| `beach` | wide sand above the tide (`# a wide beach` areas) | (none of its own: marram tussocks, sea boulders, wrack and sea holly) |
| `town` | town yards and squares: weeds and grass, no trees or bushes | (none) |

**Named places** each have a rule that is their biome (`base = "<rule>"`) plus a plant found
nowhere else on the island:

| Place | Rule (base) | Plant | Where it's used |
|---|---|---|---|
| Gullhaven Downs (the salt downs) | `gullhaven_downs` (downs) | Sea Pinks | areas `# Gullhaven Downs` |
| Hillcrest Downs | `hillcrest_downs` (downs) | Pasqueflower | areas `# Hillcrest Downs` |
| Saltwood | `saltwood` (pine_wood) | Saltcap | areas `# Saltwood` |
| Hollin Wood | `hollin_wood` (pine_wood) | Herb Paris, plus holly under the pines | areas `# Hollin Wood` |
| the Eastwold | `eastwold` (pine_wood) | Deadly Nightshade | areas `# the Eastwold…` |
| Rushmere Fen | `rushmere_fen` (swamp) | Marsh Orchid | swamps named Rushmere Fen |
| Pine Marsh | `pine_marsh` (swamp) | Cloudberry | swamps named Pine Marsh |
| the Sallows | `sallows` (swamp) | Valerian | swamps named the Sallows |
| the Crowns | `crowns_fells` (fells) | Snow Gentian, a handful | the basin inside the range (`# the basin in the Crowns`); its foot is plain `rocky_foot` |
| the Greyspine | `greyspine_foot` (rocky_foot), `greyspine_fells` (fells) | Iceland Moss, and Salt Crags | its foot, and the basin round Cold Tarn; its open fells |
| the Greyfells | `greyfells_foot` (rocky_foot), `greyfells_fells` (fells) | Mountain Pansy, and Coal Seams | its foot; its open fells |
| the dragon's valley | placed by hand (`greyspine`) | Brimstone Crusts | round the dragon's gate; also by hand in the lower deeps (`int_dragon_deeps_2`, `_3`) |

The mountain rules carry `seed = "<their base>"`: the base's things stand exactly where the base
alone would put them, so naming a range's ground didn't move its rock or close the ways through it.
Use `seed` whenever ground whose layout is settled gets a rule of its own. A range's `impassable` areas keep
the plain `mountains` rule, whose `_edge` and `_massif` rules the compiler looks up by name.

Unclaimed named places that could get a plant of their own: Greystone Pines, the Wealds,
Grey Lake, Wend Lake, Aldermouth Fields.

**Adding a plant:**

1. Write a design and a `data/landscape.toml` entry in `sprite_generator/` (atlas `plants`,
   small plants `decor = true`). Use the small-plant generators in `kit/landscape/plants.py`.
   Build it and look at the review sheet.
2. Copy `output/landscape/final/*` to `public/assets/landscape/`.
3. Add its goods to `GOODS` in `src/data/forage.ts` under the right habitat (wayside, field, water,
   hedge, tree, deadwood, rock), and the plant to `PLANTS`
   (`src/data/plants.ts`).
4. In `src/attributes.ts`: if a good is poisonous, add it to `POISON`; if it isn't food, to
   `INEDIBLE`; if its kind isn't its sort's (a leaf, petals, a fruit), to `LEAVES`, `PETALS`,
   `FRUIT` or `KIND`. An edible good needs a dish that names it (`src/dishes.ts`).
5. Add it to the rule in `scatter.toml`, at the end of the rule's items.
6. Grow it: `npm run maps -- --grow prp_NNN` (with `--only` for some maps), then `npm run maps`, and count
   where it was placed. Aim for dozens to a few hundred placed
   plants; rare finds can be fewer.

**Goods' attributes follow from their data** (`src/attributes.ts`, [cooking.md](../docs/cooking.md)).
- **Colour** comes from the good's tint (`hueOf`). Pick a tint whose colour word matches the
  thing: a white root, a dark berry (or set it in `COLOUR`).
- **Kind** comes from its sort, with the tables in `attributes.ts` for leaves, petals and fruit.
- **Habitat** comes from where it is listed in `GOODS`. A good has one home: if a part grows on
  dead wood, it is `deadwood` everywhere.
- **Hours** come from the part's `hours` (dawn, day, dusk, night).
- **Scarcity** comes from how many of its plants the maps place: `npm run maps` writes the counts
  to `src/data/plant_counts.ts`. So where a plant grows, and how thickly, is how scarce its goods are.
- **Prices** follow the maps too: `npm run maps` measures the roads between the towns (dearer where monsters
  spawn near them) and where each wild good is found, into `src/data/trade_routes.ts`, and each town prices
  a thing by how far it is from where it comes from ([docs/people.md](../docs/people.md), Shops). A new
  road, a lair beside one, or a plant's new home changes prices.

**Densities.**
- Decor plants: about 0.3 to 5 per 100 m², with `patch` for clumps.
- Swamp plants on dry ground: `water = [0.3, 10]`.
- Solid things among the fells' boulders (a coal seam, a mossy boulder): a `spacing` of about 1.5,
  or there is no room and none is placed.
- Shore plants: `water = [-0.2, 1]` at the tide line, `[2, 6]` above it.
- Grow only the kinds that changed, never a whole map that has been approved.
- **Roads stay clear.** Scatter keeps every prop off the roads (`src/scatter.ts`): a tree,
  boulder or log stands its collision radius (a log's half-width, all along it) plus 0.8 m from
  the road's edge, and a standing tree or bush also keeps its whole spread (half its picture's width) off it,
  so a path through a wood is a clear ride rather than a line under the trunks. Smaller plants
  keep 0.3 m. Only an item with `on_roads = true` may grow on a road. Props placed by hand
  (`[[place]]`) are not moved: keep trees and rocks placed there off the road yourself.
- **Keep paths direct.** A path or road between places runs as straight as the ground lets it.
  Bend it only for something in the way (water, a hill, a wood's edge, a building), not to
  wander.

**Features: no ground the same for long.** Open grass, wood and fen each need something of their own every
30 m or so, or they look alike however good their scatter is. A feature is a small area 8 to 26 m across with a
scatter rule of its own (the "features" part of `maps/scatter.toml`), its outline uneven, and `feature = "<rule>"`,
so that `--features` can grow it and leave the approved ground round it as it is (`docs/maps.md`, Pinned plants).
- **On grass**: a copse of one rare tree, a brake of one shrub, a flower or grass patch, a knot of
  boulders, stony or bare ground, an old orchard, a wet hollow.
- **In woods**: a glade, a stand of another tree, windthrow, felled ground, dead trees, a boulder knot, ferns.
- **In fens** (`over = true`, so the swamp treats it as an island): alder carr, willow holt, moss heath, flag beds.
  Pools keep back from an island some way off, so one within about 10 m of an edge goes in the `islands` of the fen across it too,
  even where it lies wholly over there (`wend_valley`).
- **Water**: a brook under 2 m wide can be waded anywhere; it runs from a pond (too deep to wade) or a spring to a
  river, a lake or the sea. Where it crosses a world road, put a `[[bridge]]` in `world.toml`.
- **Faint paths**: a road about 1 m wide with `fade` (`docs/maps.md`), which gives out in the grass.
- Not two of a kind within sight of each other, and none on a road, a spawn, a spot, a doorway or a seam.

---

## 5. Naming

**Style.** English country names with an old ring. Land features usually take "the": the
Greyspine, the Sallows, the Wealds, the Eastwold. Settlements and some woods don't: Aldermouth,
Gullhaven, Saltwood, Hollin Wood, Crownwood. Waters are named without "the", with a kind word:
rivers "Ash River", creeks "Millbrook Creek", lakes "Grey Lake" (not "mere"); lines may still say
"the Ash River" or "the lake". No modern words, and nothing undead (see section 7).

**Map ids and names.** Ids are snake case after the place, plus a direction when a place spans
maps: `saltwood_east`, `gullhaven_downs_north`. The `name` reads like the label:
"Saltwood, east", "The coast by Saltwood".

**The map view (M) shows only `[[label]]` entries in `world.toml`.** Label every major feature
people will be sent to. The labels are how players find places.

| Kind | Style | Labels |
|---|---|---|
| `town` | bold | Aldermouth, Hillcrest, Ashford, Millbrook, Gullhaven |
| `feature` (default) | italic | the Crowns, the Greyspine, the Greyfells, the Pass, Rushmere Fen, the Eastwold, Saltwood, Hollin Wood, Crownwood, Greystone Pines, Pine Marsh, the Sallows, the Wealds, Hillcrest Downs, Gullhaven Downs, Aldermouth Fields, Gull Point |
| `water` | blue italic; rivers set `angle` to run along them | Grey Lake, Wend Lake, Millbrook Lake, Glasswater, Cold Tarn, Ash River, Millbrook Creek, Alder River, Wend River, Grey River |

**Placing labels.**
- Put a label at the middle of its area across all the maps it covers.
- Put a river's label on a straight stretch, with `angle` in screen degrees along it. A
  river's screen direction is `(dx - dy, (dx + dy) / 2)` for a world step (dx, dy).
- Label a long river more than once: on each stretch between lakes, and twice on a stretch
  long enough to need it (the Wend above Ashford).
- Label a range parted in two once on each part: the Greyfells west of the rockfall from Grey
  Lake to Glasswater, and again on the block south and south-east of Glasswater.
- Labels must not overlap. Check with a screenshot of the map view.
- Don't label small things (a bridge, a cave, a clearing): give directions to them from labels
  instead.

- The gap in the Crowns is not labelled either: nobody on land knows of it. Directions say "the gap in the
  Crowns" (its spot's label, so the quest log links it), on the shore where the Crowns meet the sea, at
  their north-west end.

**Signposts** (`prp_156`, a fingerpost with three arms) stand where roads part, beside the
road, with an `id` and a `sign`: what clicking it says ("Millbrook: south, over the bridge ·
Ashford: north, by the Old Road · Grey Lake: back up the path"). Its arm 0 points along +x at
yaw 0, and a yaw Y turns it to the game angle -Y (yaw 270 points arm 0 along +y); arm 1 is
opposite, arm 2 at 225 degrees, so it fits a path joining a road. One stands at the fork of
the shore path and the Millbrook lane (`vale_01`, `fork_sign`).

**The rock rings** (`[[ring]]`, `docs/maps.md`; what they do: `docs/magic.md`) are on open ground, clear of roads, water, features
and spawns, and are not labelled. Directions say "the rock ring west of Millbrook" (the spot's label, so the quest log links it):

| Ring | Map | From its town |
|---|---|---|
| `millbrook_ring` | `vale_03` | west, a little south |
| `ashford_ring` | `eastwold_south` | east, a little north |
| `hillcrest_ring` | `hillcrest_downs_west` | north |
| `gullhaven_ring` | `gullhaven_downs_south` | north, a little east |
| `aldermouth_ring` | `aldermouth` (its Wealds corner) | south, a little east |

**Places named in the world:** the roads (the North Road, the Salt Road, the Old Road, the
Hill Road, the Pass, the path north, the dragon path, the shore path), the bridges, the clearing at
the top of the Pass (see section 7), the gap in the Crowns and Orm's Hold behind it, the Sea Burrows and the Giant's Larder in the Greyfells, the Old Mine and the Wolves' Cave in the Greyspine (section 9), and the spots people's days use
(`[[spot]]` with a `label` for the almanac: "the square in Ashford").

---

## 6. Towns and buildings

**The one rule: doors face the camera.**
- **Facings:** buildings render with their front facing `se`, `sw` or `s`, so every front is a
  near face.
- **Rows:** a street's buildings stand on its **far side** (smaller x or y), fronts to the
  street.
  - Along an east–west street (along x, a "\" on screen), the row stands on its north (-y) side
    with `facing = "sw"`.
  - Along a north–south street (along y, a "/" on screen), the row stands on its west (-x)
    side with `facing = "se"`.
- **Blocks:** buildings on a street's near side show their backs to it. They face the next
  street over. So a town is parallel streets: shops face the main street, and houses face the
  back lanes behind them.
- **Footprints:** `facing = "se"` puts the footprint's `[x, y]` along x and y; `"sw"` swaps
  them. A `[[place]]`'s `at` is the footprint's smallest corner.
- **Setback:** leave 0.8 m between a front and the road's edge, 1.2 m for shops (awnings and
  counters stand out about 1.25 m). Leave 1 to 1.5 m between neighbours in a row.
- **Avoid `facing = "s"`** in streets. It turns the footprint 45 degrees and doesn't line up.
- **Streets are narrow.** A main street of shops is 2.5 m wide, a lane 2 m, an alley or quay
  1.6 m. Space parallel streets so the next block's backs stand about 2 m from the street's
  near edge: what reads as a street's width is the open ground between the fronts on one side
  and the backs on the other, not the road. (Back Lane runs 11 m behind the High Street in
  Aldermouth. Hillcrest's High Street is a little wider, 3.5 m, with Back Lane 20 m behind it,
  as its shops are deeper. Ashford's Market Street is 3.5 m too, with Ford Lane 19 m behind it:
  houses too close in front of a row of shops hide the shop fronts from the camera.)
- **Keep big buildings clear.** An inn or hall stands a little south and east of the houses
  behind it, so it doesn't hide them (Hillcrest's inn, out on its square).
- **Keep workplaces in view.** Where someone works or trades outdoors, no building stands just
  south of it on the map view (toward +x and +y), or they can't be seen or clicked. Osric's
  forge yard is east of his house for this: on its near side the barn hid it.
- **Rows are short.** Five or six buildings to a row; a town grows by another street, not a
  longer one.

**The pattern for a town.**
- A square (cobbles) where the world roads meet, with the inn on it and a well (`prp_028`).
  The square and the world roads keep their width; only the town's own streets are narrow.
- A cobbled main street of shops leading off it.
- Dirt back lanes of houses behind, and a cross lane or two.
- Small houses toward the edges: shacks by the shore, cottages down the roads out.
- A tower where it can be seen: by the harbour, on the crest.
- Yards and squares use `ground = "dirt"` (or `cobbles`) and `scatter = "town"`.
- Town roads are map `[[road]]`s marked `# town: <name>`.

**What a town needs** is in `src/data/towns.ts`: its map and the kinds of shop it must have
(`SHOP_KINDS` in `src/data/shops.ts`). `npm run maps` prints every town's census; once a town's
`census` is on, it fails a house without an interior, a bed nobody sleeps in, a missing kind
of shop, or a ware every town must sell to anyone (`TOWN_WARES`: plain arrows, the first spells) that nobody there
sells. It is on for every town (Millbrook, Ashford, Hillcrest, Gullhaven, Aldermouth); turn it
on for a new town once its people are written. Barns need no interior.

**`tools/town_layout.py`** lays out the towns. Each town is a plan of streets and rows
(`row_sw`, `row_se`, `along` for a curving road). `check` lists buildings that touch roads,
rivers, water, docks or each other; `write` puts the plan into the map. Aldermouth, Ashford and
Hillcrest are laid out there. A lived-in building gets an `id` with the town's prefix (`ash_`,
`hill_`, `ald_`, `gull_`; `PREFIX` in the tool): give a row item as `(asset, note, id)` and the
tool writes its `id` and its `door = { to = "int_<id>" }`. Its interior is `maps/int_<id>.toml`
(a shop: `int_ash_store`; the inn's chambers `int_ash_inn_chambers`). Aldermouth has one row north of the Alder River (the square, then
Quay Street's houses with the Mage's Tower at the end) and a short block south of it: six
shops on the High Street (general store, apothecary, clothier, bakery, weaponsmith,
armourer), six on Back Lane (butcher, tanner, healer, bowyer, herbalist, a house), five houses on Mill
Lane, the mill (`ald_mill`, str_043) by itself on the river's south bank east of the shops, four fishers' shacks west of Bridge Street, and the bank (str_038) beside the Anchor on
the square, the harbour watch, the fishmonger and Eustace's boatyard (str_039) by the harbour.
Every building is lived in; its 60 people (with the two farms) are in `src/people/aldermouth/`. Ashford is a small
market town: the Ford House inn and the moot hall on the square, six shops on Market
Street (general store, bakery, apothecary, armourer, weaponsmith, butcher), a fishmonger on the
lake road, and twelve houses about 2 m apart; its 34 people are in `src/people/ashford/`.
Hillcrest's houses stand 3 m apart: the Shepherd's Rest on the square, six shops up the High
Street (general store, weaponsmith, armourer, clothier, apothecary, butcher), the bakery and the
mayor's by the square, the watchtower, a drover, the bowyer, the beekeeper and a shepherd on
Back Lane, and four houses down the south road; its 35 people are in `src/people/hillcrest/`.
Gullhaven, a fishing village, is placed by hand in its map: a
mix of stone, rose-washed, ochre and thatched cottages, with fishers' shacks toward the
harbour; vary a village's houses rather than repeating one. Its houses have ids (`gull_`) and
interiors (`int_gull_*`) like a laid-out town's; the Gull tavern (str_037) and Osmund's boatyard
(str_039) stand by the harbour.
- **Lone dwellings** stand by a road or path out in the country, each with an `id`, a door and its
  own interior (`int_<id>`): the cottage on the shore of Grey Lake (`vale_01`, `player_home`,
  str_001, once Thurkil the fisher's; one of the buildings the player can
  buy, below; the
  chest by its bed holds Thurkil's recipes, `CHEST_CONTENTS` in `src/data/chests.ts`), the charcoal hut
  (`vale_02`, str_012), the Holly Bush wayside inn (`hollin_wood`, str_024, on the Hill Road),
  the hermit's cell and Saint Brannoc's well (`gull_point`), the swineherd's cottage
  (`saltwood`), the herb-gatherer's hut (`greyfells`, `herb_hut`, str_012, on the grass under the
  Greyfells above Millbrook). Keep them clear of creature lairs: check the overview for spawns nearby.
  Five more stand **empty**, each at the end of a path that fades, with a chest, and someone in the
  nearest town who tells whose it was (`docs/world.md`, The empty huts): `fowler_hut` (`saltwood_west`),
  `peat_hut` (`wend_valley`), `trapper_hut` (`crowns_east`), `silver_hut` (`greyspine`), `beacon_hut` (`east_coast`).
- **Buildings the player can buy** (`docs/company.md`): the cottage, and an empty one in every town:
  `mill_weighhouse` (str_015, the lane south), `gull_loft` (str_013, by Hugh's shack), `ash_lodge`
  (str_020, the end of Ford Lane), `hill_woolhouse` (str_017, the top of Back Lane) and `ald_heron`
  (str_019, the end of the High Street). Nobody's day may use them; their doors are locked until
  bought.
- **Farms** stand among their fields, out of town: a cottage (str_001 or str_014) and maybe a
  barn (str_004), with a 1.2 m dirt track (`ruts = false`) down to the nearest road. Two are in
  `aldermouth_fields_east`, by the North Road. Change them there, not in the map file, then
`python3 tools/town_layout.py write <town>` and `npm run maps`.

**Buildings** (`sprite_generator/data/landscape/designs/str_*.toml`; atlases `village` and
`town`). Footprints are `[front to back, along the front]` in metres:

| Id | Building | Footprint | Use |
|---|---|---|---|
| str_001 | Cottage (whitewash, thatch) | 5 × 6 | village house |
| str_002 | Townhouse (stone and jettied timber) | 5 × 7 | town house |
| str_003 | Stone Hall (rubble, slate hip roof) | 8 × 10 | hall, alehouse, moot hall |
| str_004 | Barn | 6 × 9 | farm |
| str_012 | Shack (plank) | 4 × 5 | poor house, edge of town |
| str_013 | Fisher's Shack (grey boards, slate) | 4 × 5 | by the shore |
| str_014 | Ochre Cottage (thatch) | 5 × 7 | house |
| str_015 | Stone Cottage (rubble, slate) | 6 × 7 | house; hill and coast towns |
| str_016 | Rose Cottage (rose wash, tile) | 5 × 6 | house |
| str_017 | Brick House (two storeys, tile) | 6 × 7 | town house |
| str_018 | Tall Townhouse (three storeys, jettied) | 6 × 6 | town house, fills between shops |
| str_019 | Merchant's House (ashlar, slate hip roof) | 7 × 8 | rich house, on squares |
| str_020 | Ochre Townhouse (two storeys, tile) | 6 × 7 | town house |
| str_021 | Watchtower (stone, four storeys) | 5 × 5 | harbour, crest, town edge |
| str_022 | Mage's Tower (pale stone, star sign) | 5 × 5 | magic shop |
| str_023 | Inn (two storeys, tankard sign) | 8 × 11 | a town's inn, on the square |
| str_024 | Wayside Inn (thatch, tankard sign) | 7 × 10 | inn by a road into town |
| str_025 | General Store (sack sign, red awning) | 7 × 8 | shop |
| str_026 | Blacksmith (stone, anvil outside) | 6 × 8 | smithy |
| str_027 | Clothier (shirt sign, blue awning) | 6 × 8 | shop |
| str_028 | Apothecary (bottle sign, green awning) | 6 × 7 | potions |
| str_029 | Healer (basin sign, barber's pole) | 6 × 7 | healing |
| str_030 | Bakery (loaf sign, yellow awning) | 6 × 8 | shop |
| str_031 | Fishmonger (fish sign, blue awning) | 5 × 7 | by a harbour or dock |
| str_032 | Armourer (shield sign, crates of mail) | 6 × 8 | armour |
| str_033 | Weaponsmith (stone forge, crossed-swords sign, anvil) | 6 × 8 | weapons |
| str_034 | Butcher (cleaver sign, meat counter, red awning) | 6 × 7 | buys meat |
| str_035 | Herbalist (thatch, sprig sign, herb counter, green awning) | 5 × 7 | herbs, buys forage |
| str_036 | Bowyer (bow sign, staves on the counter) | 5 × 7 | bows |
| str_037 | Tavern (long, low, stone and thatch, tankard sign) | 7 × 10 | a village's inn |
| str_038 | Bank (ashlar, slate hip roof, gilt coin sign) | 7 × 8 | a city's bank |
| str_039 | Boatyard (plank shed, a boat on the stocks, timber) | 10 × 9 | by a harbour |
| str_040 | Tanner (boarded shed, hide sign, drying frame) | 7 × 7 | hides; edge of town |
| str_041 | Smith's furnace (hooded stone hearth, bellows; no door; smokes, and lights the dark; burns while a smith works by it, else banked) | 2 × 3 | a smith's open yard or workshop, with the anvil (`prp_175`) |
| str_043 | Mill (stone tower, four sails over the door, a water wheel on its sw side) | 6 × 6 | by a river, facing `se` (its only way), with a millrace under the wheel: a narrow `[[river]]` with `meander = 0`, its middle on the footprint's sw edge |

**A new shop or house** is a design using the building generator's shop-front options:
`signs` with an `emblem` from `EMBLEMS` in `kit/landscape/structures.py`, `counters` with
`wares`, `awnings`, and `dressing`. Pick wall washes and roof colours from the palette's town
section; `sprite_generator/docs/landscape.md` (structure generators) lists them. Build with
`yaws = [0, 270, 315]`, look at the review sheet (signs and doors must read), copy the
atlases, and add it to the table above. A new trade emblem is a flat outline added to
`EMBLEMS`.

**Doors and interiors.** A building's `door = { to = "int_…" }` leads into an interior map,
which must exist. A building that is locked until something happens (bought, say) gives its `door`
a world flag too (`needs`, `shut`: `docs/maps.md`) and still has its interior. The interior's `[[door]]` names the `place` it comes out at. **The room is
left the way the building is entered:** a building facing `se` has its room's door on the se
side (`x = size`), one facing `sw` on the sw side (`y = size`); one facing `s` may use either.
`npm run maps` fails a room whose door is on the wrong side. To fix one, move its door, or
mirror the whole room across its diagonal (swap every x and y, turn yaws 0 and 90 into each
other, but 0 and 270 for beds, chests and hearths; swap facings se/sw, ne/nw and e/w): its walls stay on the far sides and its furniture
keeps its place by the door. Every building's door must be reachable: `npm run maps` warns
when the ground straight out in front of a door is blocked (a prop, water, or the building's
own dressing). A building whose design dresses a yard in front of its door (the boatyard,
`str_039`) blocks only its walls and the boat (`collide = "parts"` in its design), so the yard
can be crossed to the door. Every lived-in
building has its interior (`int_<id>`), in the towns and out in the country; a house added
later needs one too, or the census fails it. Interiors outside a town (`int_holly_bush`,
`int_player_home`) come out at their place in the country map just the same.

**Interiors: the checklist.** Every house is enterable, every one is laid out by hand, and
**no two are alike**: each differs from the rest in where its furniture stands, in the style of it
(the table below), and in its colours (`paint`, `wall_paint`, the floor). `npm run maps` fails a
room with more than 60% of its furniture where another room has the same kind of thing.
Copy `int_cottage.toml` for the shape of the file. For each:
- **Size from the footprint.** The room is about the footprint's size: 6 or 7 for a cottage or
  shack (5 × 6, 4 × 5), 8 for a townhouse or shop (6 × 7, 6 × 8), 9 to 10 for a merchant's
  house or the bank, 12 to 16 for an inn's taproom. A one-storey house is one room, beds and
  all; a building of two storeys or more sleeps upstairs, in a second interior reached by a
  `prp_124` stair below (its door point just past the stair's foot) and a `prp_125` stairhead
  above, by the upper room's door: an inn's chambers (the Millbrook Arms, the Ford House), and
  every shop in a two-storey building (str_025, 027, 028, 032, 034, 036, 038 and the Mage's
  Tower), whose upper room is `int_<id>_upper` with the beds and chests, the shop below.
  Moving a bed moves its sleeper's `day` stop in `src/people/`.
- **Walls** on the far (north-west and north-east) sides only, so the near sides never hide the
  room, to suit the building outside: plaster, stone, brick, wainscot (a good house) or bare
  boards (a shack). `wall_paint` gives the limewash and the timber. Floor: boards (`floorboards`,
  `_pale`, `_grey`, `_walnut`, `_red`) in houses, flags (`flagstones`, `_sand`, `_slate`,
  `_brick`) in stone halls, smithies, kitchens and fish shops.
- **Colours that belong together.** Pick one wood, perhaps a painted trim, and two cloths for a
  room and keep to them: `paint` the pieces with those, so beds, rugs and cushions match. Rich
  houses have walnut, cherry, gilt and paint; poor ones grey, pine or limed wood and undyed linen.
- **A hearth** (any in the table) against a far wall in every home and inn; none in a bank's counting
  room or a shed.
- **Which way furniture faces.** A bed (head), hearth (fire) and chest (lock) take yaw 0
  against the north-west wall (x ≈ 0) or yaw 270 against the north-east wall (y ≈ 0), never
  90 (that faces the wall). A shelf, cupboard, rack or loom stands back to a wall the same way
  (but `prp_022` and `prp_155` take 90, not 270, on the north-east wall). A chair, armchair or
  settle has a back: at yaw 0 its sitter faces `se`, 90 `ne`, 180 `nw`, 270 `sw`, and a spot on it
  must have that `face`. A counter's front is to its customers: yaw 90 when they stand to the
  south-west, 180 to the south-east. A bed or hearth stands back to its wall: its box from about 0
  (bed at x or y 1.0 to 1.15, hearth 0.85). Every chest has an `id`, so it opens.
- **What hangs on a wall** (window, tapestry, antlers, herbs, tools) goes at exactly x = 0, yaw 0,
  or y = 0, yaw 270, blocks nothing, and needs the wall behind it clear of tall furniture; a bed,
  table or chest below it is fine. Tall pieces stand only against the two far walls, never on the
  near sides, where they would hide the room.
- **Room to walk.** The path grid is 1 m cells, and a cell within 0.45 m of a box is shut,
  so an aisle needs a whole clear cell: furniture boxes at least about 1.9 m apart across a
  cell, and two pieces 1.35 m apart may still shut the way. Tables may stand
  anywhere that leaves a way round; keep every bed's side, seat, counter spot and door reachable.
- **A bed for each member** (each with an `id`: `<name>_bed`), head to a wall; a
  couple shares nothing (the census allows one sleeper a bed); children's beds too, the householder's
  the best of them. An inn's
  spare beds are let (`lets`). The census fails a bed nobody sleeps in. Each inn also keeps five
  beds (`guest_bed_a` to `_e`) and five seats (`guest_a` to `_e`) for people for hire (`INNS` in
  `src/data/hirelings.ts`; the last two for those who answer the player's notices): put nobody else in them.
- **The furniture of the household:** a table with a seat for each, a chest by each
  bed, a shelf or cupboard, barrels, sacks and crates for stores, and something of their own (a
  spinning wheel, a sword, a plant, a fleece). A poor house has less; a merchant's more.
- **The trade:** a shop has its counter, front toward the door, with a
  `[[spot]]` behind it where the keeper stands; a smith or armourer a furnace
  (`str_041`, against a far wall behind the counter, within 4 m of the spot he works at: it burns only
  while someone whose stop `acts` include `work` is there) with an anvil (`prp_175`), and a weapon rack (`prp_155`)
  against a far wall; a workshop its bench and stores.
- **Spots** for everything the household's days use: `<name>_bed` places, a `home` spot by the
  hearth, the work spot, a seat at the table; each with a `label` ("at her loom") when it is
  what the almanac should say.
- **The way out** on the near edge, `start` just inside it, and a `[[view]]` of the room.
- **`npm run maps` checks the room:** it fails furniture standing in a wall or out of the room,
  two pieces in each other, a bed, chest or hearth at yaw 90, and a chest with no `id`, something hung off its wall, a seat facing
  away from its chair's front, and a room too like another; it
  warns when a bed or hearth stands more than 0.3 m out from its wall, and when a spot or door
  cannot be walked to from the room's `start`.

**Furniture**, by kind. The game goes by the kind (`furniture` in the design: which piece is a
seat, a bed, a fire, a chest), so any of a kind will do wherever one is wanted. The sizes are in
metres at yaw 0; `variant` picks what is laid out on a table or pictured on a tapestry.

| Kind | Pieces |
|---|---|
| tables | `prp_017` plank 1.6 × 0.85, `prp_176` round 1.1, `prp_177` trestle 1.8 × 0.85, `prp_178` small square 0.8, `prp_179` draped 1.65 × 0.95 |
| desks | `prp_180` writing desk 0.65 × 1.3 (its sitter at +x), `prp_181` lectern, `prp_182` workbench 0.7 × 1.7 |
| seats | `prp_018` bench, `prp_188` cushioned bench, `prp_025` stool, `prp_186` log stool, `prp_187` cushioned stool, `prp_183` ladder-back chair, `prp_184` armchair, `prp_185` settle 0.5 × 1.55 |
| set up by the player, never placed by a map | `prp_267` gem-cutting table 0.72 × 1.3, `prp_268` enchanting table 1.2 round, `prp_269` house furnace 1.2 × 1.5 ([company.md](../docs/company.md), Things to work at) |
| hearths | `prp_021` plain stone, `prp_189` brick, `prp_190` great hearth 1.2 × 2.5 (inns, halls), `prp_191` plaster hood, `prp_192` fieldstone, `prp_193` bread oven (bakers), `prp_194` tiled stove (the rich) |
| beds | `prp_019` plain, `prp_195` cot (children, servants, the poor), `prp_196` posted (the rich), `prp_197` panelled |
| chests | `prp_020` iron-bound, `prp_198` sea chest, `prp_199` painted coffer |
| shelves | `prp_022` pots, `prp_200` books, `prp_201` dresser, `prp_202` cupboard, `prp_203` larder, `prp_204` remedies, `prp_205` casks, `prp_206` cloth |
| counters | `prp_154` plain, `prp_233` panelled, `prp_234` plank on barrels |
| rugs | `prp_207` braided, `prp_208` woven, `prp_209` fleece (walked over) |
| hung on a wall | `prp_210` tapestry, `prp_211` antlers, `prp_212` crossed swords, `prp_213` herbs, `prp_214` window, `prp_215` meat rail, `prp_216` tools |
| trades | `prp_270` millstones 1.5 × 1.3, `prp_155` weapon rack, `prp_226` armour stand, `prp_230` bows, `prp_219` spinning wheel, `prp_220` loom, `prp_227` cauldron, `prp_231` kneading trough, `prp_232` fish board, `prp_229` nets, `prp_225` churn, `prp_228` armillary sphere |
| stores and odds | `prp_023` barrel, `prp_024` crate, `prp_221` sacks, `prp_222` wash tub, `prp_223` log pile, `prp_224` basket, `prp_217` candle stand (gives light), `prp_218` potted plant |
| walls | `prp_014` plaster, `prp_015` stone, `prp_235` wainscot, `prp_236` brick, `prp_237` boards |

---

## 7. Characters

**Art direction** (`sprite_generator/README.md`): lived-in high fantasy, about 1400s
technology. No undead or necromancy anywhere: creatures, spells, items or lines.

**Creatures and animals** are `[[spawn]]` entries (`kind` from `src/data/creatures.ts`, `count`, `at`,
`spread`, and `pack` to group them):
- **Don't hand-write a map's spawns.** They come from `maps/creatures.toml`, written in by
  `python3 tools/creatures.py write [map]` (then `npm run maps`); it rewrites the map's
  "Creatures" section and replaces any other spawn that isn't a person.
- **Danger by region.** Each creature kind has a tier, and so does each map; a kind may live
  only in maps of its tier or above (`exception` says why not, as for Millbrook's lone wolf).
  - Safe (`vale_03` Millbrook, `vale_01` Ashford Vale, `saltwood_west`): farm stock, deer,
    hares, foxes, badgers, birds, ducks, otters, herons, adders, boar; rats only by Millbrook's paddock, a pair at the midden north-east of it and a pair south-east (out
    only at night) and in the cave.
  - Moderate: the road to Ashford (`vale_02`), Ashford and the east (`wend_valley`,
    `wend_lake`, `sallows`, the Eastwold and `rushmere_fen_east` along the Hill Road,
    `hollin_wood`), the south (the Saltwood, Pine Marsh, the Gullhaven downs, Gullhaven, Gull
    Point, the east coast) and Hillcrest with its downs and coast. Wolves, goblin bands,
    brigands, spiders, cougars, mire toads, wisps, giant leeches.
  - **Every mountain is dangerous**, whatever its map's tier: the open fells, and the foot of every
    range. Each mountain map has most of: brown bears (one, or a pair at most, by a rock den, `bear_den`),
    cougars (singly, among the crags), a wolf pack of three or four, adders by a rock den
    (`adder_den`), and here and there hobgoblins or a goblin band camped in a hollow. They stand on
    the clearest ground among the rocks (a spawn keeps 5 m round it clear of boulders), 20 m or more
    from the roads (adders and a cougar may be nearer), and 40 m from houses. `aldermouth_fields_east`'s foot of the Crowns has
    wolves and a cougar but no bear there: the quest `fields_bear` marks every bear on that map.
  - Hard (the Greyfells and `greyfells_east`, Grey Lake, the Wealds, `rushmere_fen_west`, the
    deep Eastwold): goblin chiefs, hobgoblins, the wolf chief, bears, scorpions, brigand
    crossbowmen, the brood mother, bog lurkers (six in Rushmere Fen, three in each map, one
    to each of its biggest pools at the pool's deepest spot, Rushmere Fen east's fen being a
    hard zone; one deep in the Sallows; Pine Marsh is a safe marsh, with none).
  - Hardest (the Greyspine, the Crowns, the north coast, `hillcrest_downs_west`): ogres, ettins, the
    stone golem, the wyvern, the troll, the dragon, and the kraken (one, in the deepest of Cold Tarn, then off `greyfells_coast` once that one is dead, a
    `hardest` zone; a creature with `deep` is put exactly at its `at`, which must be in deep water).
  - **Ettins** live only in mountain pockets that are hard to reach, one to a pocket, fixed
    with `at` in a `hardest` zone or map: two south of the Grey River (`greyfells`, one above the sea,
    one by Grey Lake), one where the rockfall to Glasswater meets the high fells (`grey_lake`),
    one in the fells south of the Pass (`greyspine`), and one at the far end of the basin in the Crowns
    (`greyspine_north`). The boss, `ettin_elder`, is only in the
    Giant's Larder (section 9). An ettin's leash is 24 m and it throws
    16 m, so keep one at least 45 m from any road.
  - The Aldermouth farmland and the city are moderate, but the woods beside the fields are
    hard: `aldermouth_fields_east`'s pines at the mountains' foot are a hard zone, and so is the stony
    ground under the Crowns.
- **Zones.** A map's `zones` in `maps/creatures.toml` raise its tier in some of its areas (by
  their comment): a spawn `in` a zone may be of the zone's tier. Use them for a dangerous wood
  beside safer farmland or a town.
- **What stands stays.** Every spawn is pinned with `at`, often beside the `in`, `near` or `anywhere` it was
  placed by, and `write` never moves one. Tune a place by changing its `at`. For a new spawn with no `at`, or to
  spread a kind or two afresh, `python3 tools/creatures.py place <map> [kind ...]` (`--seed 2` for another draw)
  finds places and pins them, all else staying; a spawn with only `at` was placed by hand, and it leaves those.
  Never place again what the user has approved unless they ask.
- **Before a cave**, a few of what lives in it: two goblins and an archer at the old mine's head, two wolves
  before the wolves' cave.
- **Lairs** follow the plan's red stars: the Crown bandits' toll gate and the goblin warren on
  the path north (`greyspine_north`, D1, D2), the troll on its bridge over the Alder River (D3: on the deck itself, with a goblin band of
  the warren, two archers in each, watching from each bank),
  the dragon's gate at the end of the dragon path (`greyspine`, D4), the wolf pack at the Wend River
  spring (`greyfells_east`, D5), the brigands raiding the Hill Road (`rushmere_fen_east`, D6),
  and the giant spiders' den deep in the Eastwold (`eastwold_east`, D7).
- **Spread wildlife by habitat**, so no map has the whole list: deer and hares on downs and in
  woods, boar and badgers in woods, pheasants in woods, field margins and downs, ducks and
  otters on water, herons wading on mere and brook banks, toads, wisps, bats and
  giant rats on the mud of every fen (ones and twos in a safe one, packs of four to six in a
  hard one), and in the Pine Marsh (`pine_marsh`, a gentle fen though its tier is moderate)
  every toad, wisp, bat and rat is a spawn of one, never a `count` or `pack`, so they come at
  the player singly, giant leeches in fens (in nearly every pool of 15 m² or more: one to a pool in a moderate
  swamp, two or three in a hard one; spawns are put in a pool's deepest spot, found from the
  game's own water fields), bog lurkers in the deepest of them, gulls on the coast, goats and scorpions on
  stony ground. About twenty to thirty animals a wild map (farm stock counts in towns), and a
  group or two of monsters at most outside lairs. Where a shore is all mountain (Grey Lake),
  `near = "water"` finds nothing: place the water birds by hand with `at`.
- Neutral animals keep hours. Burrowing ones need a `den` (a burrow `[[place]]` id). Dens are
  small and camouflaged, one for each ground: `prp_118` forest den (leaf litter and moss, under a
  root), `prp_119` grass den (an overgrown hummock), `prp_164` rock den (a gap under boulders: also
  the adder holes and the bear's den). Use the one that matches the ground round it. Beyond the
  placed ones, the scatter rules put a few in meadows, downs, parkland, woods and rocky ground,
  and frightened animals bolt into any with room (docs/combat.md).
- Giant spiders outdoors get a lair (a rock den) and three ground webs round each spawn group from
  the game, not the map: keep their spawns on open ground with room about them (`spins` in
  `src/data/creatures.ts`).
- A monster spawn can keep its own hours: `active` (day, night, twilight, always) over its
  kind's, and `vanishes = true` to be gone out of them rather than resting (it finishes a
  fight first). Millbrook's midden rats are out only at night.
- An animal roams a few metres about its place; `wander` (metres) on its line in `creatures.toml` gives it the run of more:
  Millbrook's dog and barn cat go all over the village. Keep rats and the like well away from houses.
- A spawn with `after = "<world flag>"` is not there until the flag is set (a quest's end sets
  one): the rats and bats move into the cave under the Greyfells only once its spiders are
  cleared (`cave_cleared`), so a new character's first fight is the four cave spiders spread about
  the chamber, with a hunting spider (bigger, `hunting_spider`) at the back by the old camp.
- **A place people call safe stays safe.** When a kill quest ends and people say so ("the Pass is open", "the Hill Road's
  clear"), its quarry has `until = "<quest>"` (or `"<quest>.<step>"`, once past that step): once that is settled it
  comes no more. What is left of the kind comes back somewhere else on the map, usually fewer, as another spawn with `after = "<quest>"`:
  off the roads and 40 m or more from the old place. A cave gets something else instead (rats and spiders in the Sea
  Burrows, an ogre in the elder's hall), so that it is never empty. The stone golem and Aldous's wolf are gone for good.
  The kraken comes back in the sea off `greyfells_coast`, where nobody lives or fishes.
  The dragon alone returns to its own place, after 60 days (`awayDays`). A new kill quest needs the same.
- Monsters keep off roads (unless they waylay them), 30 m from the start and 35 m from
  buildings; the tool sees to it.
- **The clearing at the top of the Pass** (`greyspine`, about [133, 22]): dirt and gravel in the
  middle of the Greyspine, where three ways meet: the Pass up from the south-east, the path north
  over the Alder River to the North Road and Aldermouth, and the dragon path west down a valley
  the range (north), the Alder and two rockfalls (west and south) close round, ending at the dragon's gate (`dragon_gate`,
  the only way in: a block of the range seals the valley's west end behind it). Three dead-end cave mouths (`str_006`, places
  `ambush_cave_1..3`) stand round its far side, and a spot `clearing_middle` marks its middle: the
  goblin ambush uses them: `[[ambush]] pass_clearing` posts a goblin sentry in the middle; once he
  sees you (or is struck), three goblins, two swordsmen, an archer, a hobgoblin and two trolls come
  out of the caves in turn and close in from every side (docs/combat.md; format in docs/maps.md). Once the Pass is
  open (`until`) they are gone for good, and a hobgoblin's company (`pass_company`, `after`) camps out of the way, on the
  dragon path west of the clearing.

**People.** Each named person is a file in `src/people/`:
- `looks`, and `ties` (family, neighbours).
- A `day` of stops at `"<map>/<spot>"`, with `wander` and `acts` to keep them in place. They
  walk between home, work and the inn, and sleep in their beds.
- Or a `round` of days (`Stop[][]`) for travellers and visitors: one day after another, then
  over again (day _n_ of the game is day _n_ mod its length). A traveller needs a bed of their
  own in every inn they sleep at (`hick_bed` in each inn's chambers); a visitor a bed in the
  house they visit (`elgiva_bed` at her daughter's). Write a repeated day once as a const
  (`HOME`) and list it as often as it comes round.
- **One seat, one sitter.** Two people with `sit: true` on the same spot sit in each other's
  laps; the check doesn't catch it. Before seating someone at an inn, search the people for
  the spot (`grep -r '"int_ash_inn/fire_b"' src/people`); the inns' seats are mostly taken, so a
  newcomer stands (`wander`) at `corner`, `stair_foot` or the like.
- `gifts`, and a `shop` if they sell. A shop opens from an answer with `shop: true`.
- Nameless folk are in `townsfolk.ts`.
- Spots they use are `[[spot]]`s or `[[place]]` ids (beds) in the maps.
- Names are plain English or Old English: Aldous, Bram, Hedda, Wystan, Osric, Maud, Godric.
  Every id is unique across the island (about 175 people): check `src/people/index.ts` first.

**Writing a household.** Each house in a town has a family (or a lone soul, or lodgers), every
member a file in `src/people/<town>/` written like Millbrook's (`src/people/millbrook/`). For each household, decide first, then
write:
- **Who lives there.** Names, ages (a child is `village_child`, an old one `village_elder`),
  and what each does: the trade the house is for, a servant, a lodger. Each takes `looks`: a
  sheet (`farmer`, `labourer` (hooded), `townsman` (felt hat and cloak), `lad`, `goodwife` (coif
  and apron), `market_woman` (open hood and bodice), `blacksmith`, `village_elder`, `village_maid`,
  `village_child`) and one of its colour variants (about ten each: `russet_fair`, `sky_red`, `grey_black`...;
  `variants` in the sheet's JSON). No two people in a town look the same.
- **Ties.** Family in the house (`is: "wife"`, `"son"`), and outside it: neighbours, rivals,
  a brother in another town, a debt, a courtship. Ties to other towns make the world one
  place. Each person's lines mention some of them.
- **A day for each.** Work by day (the shop, the field, the dock, the market), dinner at home
  at noon, the inn of an evening for most grown folk (`acts: ["talk"]` there; the inn is where
  the town gathers), home, and bed. Vary the hours so the town isn't all moving at once.
- **Shop** (if they keep one): `kinds` (SHOP_KINDS in `src/data/shops.ts`: what the census counts),
  wares (some kept for friends, `opinion`), what they buy, and what they say. An innkeeper
  uses `innOptions` and `innNodes` (`src/people/inn.ts`) and `lets` a bed; someone must be up to
  let it all night (`docs/people.md`, Inns). Recipes for sale are
  `recipe_<dish or potion>` items, read like scrolls.
- **Gifts:** `love`, `like`, `dislike` and `refuse`, with a `hint`; something in their lines
  tells the player one of them (`tastes`).
- **Lines:** a first meeting, a hub that changes with the hour and `at` (what their day has
  them doing), what they think of their neighbours, the news (world flags: quests done,
  beasts killed), and gossip about other towns. Someone in most households has a small
  job or quest; some have none.
- **Then the map:** their interior (the checklist above), their spots, and their town's
  census, until `npm run maps` passes it.

---

## 8. Quests

How to write quests (directions from labelled features, compass directions as on the map view,
danger and level, the beast living where the text says, `lairsIn`) is in `docs/quests.md`; each
town's quests are in `docs/world.md`. The rule that belongs to the maps:

- **The first road leads to Millbrook.** A new game starts by Edwin's hut (`start` in `vale_01`),
  with no quest, in sight of the Millbrook lane above the stone bridge, so the first road a new
  player follows goes to the starting town, not up the Old Road to Ashford. The shore path from
  the cottage on Grey Lake joins the lane there too; keep both so if `vale_01` changes.

---

## 9. Caves and dungeons

`tools/cave_layout.py` draws a cave's floor from a `[layout]` table in its map (every field is in
the tool's own help, at the top of the file), into a marked section nobody hand-edits:

```bash
python3 tools/cave_layout.py seeds int_x 20        # the best seeds of 20, by the walk to the way down
python3 tools/cave_layout.py write int_x --seed 4  # lay it out
npm run maps -- --only int_x                       # look at output/maps/int_x_overview.png
python3 tools/cave_layout.py check                 # every laid-out map: all reachable, ways 1.6 m wide or more
```

Then place chests, foes and props by hand at the spots it names (`room_1`, `cavern_1`, `dead_end_1`...,
numbered outward from the way in). Writing it again with another seed moves the spots, so settle the
seed first. A part to be kept as it is goes in a `[[layout.chamber]]` (the old camp in `int_cave`).

| Style | Ways | Good sizes | Floor, walls |
|---|---|---|---|
| `cave` | winding tunnels 2.5–4 m, round caverns | 30 m for a side cave; 90 m for 6 rooms, 3 caverns; 160 m for 14 and 6 | `cave_floor`, `prp_016` |
| `mine` | straight drifts, square chambers | 60–90 m a level | `cave_floor`, `prp_016` |

**The dungeon kit** (atlas `dungeon`). Ways up and down come in pairs, each with its door point in front:

| Way down | Way up |
|---|---|
| `prp_238` rope ladder over the edge of a hole | `prp_239` rope ladder down a pillar of rock |
| `prp_241` mine shaft head with a windlass | `prp_239`, or `prp_240` hatch ladder |
| `prp_243` rock stair down | `prp_242` rock stair up |
| `prp_244` sewer grate, flush with a street | `prp_245` sewer ladder (the wells of the sewers) |

- They face +x at `yaw = 0` and +y at `yaw = 270`. Stand one at the back of its landing, a metre or
  so toward −x (or −y) of its spot, clear of where a passage comes in, with the floor open in front;
  `start` goes in front of the way in.
- Doors: `prp_246` (boards) and `prp_247` (bars) fill a passage 2 m wide, `yaw = 0` along x, 90 along y;
  give an `id` and `state = "shut"`.
- Dressing: `prp_260` pit props over a drift 3 m wide (`yaw = 0` for a drift along x, 90 along y; they stop nobody,
  and fade), `prp_261` spoil heap outside a mine, `prp_262` miner's locker (a chest, `yaw` 0 or 270), `prp_263` cairn
  (give it a `sign`). Stand things against a room's far walls (toward −x or −y), away from the stub of wall beside
  a passage, which hides what is behind it.
- **Swarms** (`[[swarm]]`, [docs/maps.md](../docs/maps.md)): creatures that come only when the player sets them off. A few, where the way seems
  clear: water that must be waded, a room passed before, the last room before a way down. Have them come from round a
  corner, and leave a way to run. In use: the Sea Burrows, the Old Mine's third level, the Giant's Larder.
- **Flooded workings**: a `[[lake]]` with a `depth` of 0.4–0.45 is waded, not swum. Leave `foul` for the sewers.
- **Boulders are mined** (`prp_003`): the game makes each one a kind of rock by the country its map belongs to (`GROUND`,
  `src/data/rocks.ts`; docs/skills.md, Mining), so a map never says which. Add a new mountain map or cave to a `GROUND` entry, or
  it counts as lowland. In a mine, stand them singly or in twos and threes against the far walls of rooms, where the miner can get at them and
  nothing hides them, more on each level down (10 to 18 in the Old Mine), with a `variant` so neighbours differ. No moss is drawn on them underground.
  Boulders added or taken away on a released map shift the prop indexes that saves use.
- **Hiding a mouth**: `str_042` Cave Cleft is a low way in between boulders. Stand it facing `se` or
  `sw` with a mountain on its camera side: from the approach only the mountain shows, and it fades
  once the player is behind it. The mountain's middle goes this far from the cleft's middle toward both
  +x and +y (its `at` is its corner, so take off half its footprint): `str_005` 6–7 m, `str_009` 8 m, `str_008`
  9–11 m, `str_011` 11–13 m; nearer blocks the way in, further lets the mouth show over the top. `str_010`
  is too low to hide one. Two placed structures' whole footprints may not overlap, so for a placed cleft use `str_008`, 9 m off (as
  Orm's Hold has), unless the mountain's is clear of the cleft's. Look at it with `tools/screenshot.mjs` from the approach, from the gap and from
  behind. `str_006` is a mouth meant to be seen.

**Difficulty.** Foes by the band's tiers in `maps/creatures.toml`, treasure by its `loot` tier
(`CHEST_LOOT`, `src/data/chests.ts`):

| Cave | Band | Grows harder | `loot` |
|---|---|---|---|
| under the Greyfells (`int_cave`) | early | – | `early` |
| the Shore Cave (`int_shore_cave`, from `saltwood_south`) | early | – | `early` |
| the Downs Cave (`gullhaven_downs_west`), the Root Cave (`eastwold_south`), the Chalk Cave (`hillcrest_downs_west`) | mid | toward the back | `early_mid`, `mid` |
| Greyfells west; Greyspine, south of the river | mid | toward the back | `early_mid`, `mid` |
| the abandoned mine | mid → late | level by level | `early_mid`, `mid`, `mid_late`, `late` |
| Greyfells east; Orm's Hold in the Crowns (`int_crowns_cave_1`, `_2`) | late | toward the back | `mid_late`, `late`; Orm's strongbox `late_hardest` |
| the dragon's deeps (`int_dragon_deeps_1` to `_3`) | hardest | level by level | `late`, `late_hardest`, `hardest` |

Chests: at least one a level, about one to every four rooms, the best at the back or the bottom;
dead ends should be worth the walk. Give each an `id` of its own. In a narrow dead end a chest on the
spot itself can block it (`no way from the door to spot`): move it a metre along. Keep anything solid (coal,
salt, crates, lockers) out of the mouths of passages, against a room's walls: leave a metre clear to walk by.
A slot of a few centimetres passes the checks, since a path can be found through it, but nobody steering by
hand will get through, and `npm run cavestats` counts no props.

Add a new cave to `CAVES` (`src/data/caves.ts`) with its band, then run `npm run cavestats` and clear its warnings. A
level's chests together should be worth about one to three times what its foes carry (a boss with a hoard of
its own aside). Most caves have one chest with a recipe found nowhere else (`CHEST_CONTENTS`): never one that
someone teaches or sells.

**Orm's Hold**: the cave of Black Orm's outlaws, wreckers of fifty years ago, held now by hobgoblins. Its mouth
(`crowns`, `crowns_cleft`) is in the south of the basin behind a crag. Goblins and hobgoblins at the front, the
brood mother and an ogre in side caverns, a stone golem before the stair; below, ogres, a troll by a pool and more
golems. Two chests hold quest things first (`CHEST_CONTENTS`): `hold_wreck_chest`, `hold_strongbox`.

**The two caves of the Greyfells**, south of the Grey River (`greyfells`), each behind a crag and reached only by
winding through the fells. Directions to them use two labelled spots, "the sea crags of the Greyfells" (`sea_fells`)
and "the lake crags of the Greyfells" (`lake_fells`).
- **The Sea Burrows** (`west_cleft`, `int_greyfells_west`): a goblin band, fourteen with their two hobgoblins, over
  rats and spiders. Mildrith's herbal is in `burrows_basket_chest`.
- **The Giant's Larder** (`east_cleft`, `int_greyfells_east_1`, `_2`): hobgoblins and a shaman's band who keep the
  ettin elder fed, a troll before the stair; below, an ogre, another troll, and at the end of the longest passage the
  elder's hall, a `[[layout.chamber]]` wide enough to dodge in, with coal seams to get behind. The nook past it holds
  `giants_hoard` (the Twelfth Man's Shield). To put a hand-drawn hall at the very end, try many seeds and measure the
  walk to it: the tool doesn't list chambers.

**The two places above the Alder River** (`greyspine_north`), each in its pocket of the Greyspine (section 3).
Directions use the river, its bridge, Cold Tarn and two labelled spots, "the head of the old mine above the Alder"
(`mine_valley`) and "the wolves' valley above the Alder" (`wolf_valley`).
- **The Wolves' Cave** (`wolf_cleft`, `int_greyspine_cave`), south of the river: seven wolves denned in the first
  passages, then rats and spiders, and goblins with a hobgoblin at the back.
- **The Old Mine** (`mine_head`, `int_old_mine_1` to `_4`), north of the river, past a cairn on the bank and a dead
  prospector's camp (`prospector_chest`): rats, bats and hunting spiders, with goblin lookouts by the shaft; a goblin chief's band; flooded workings with spiders and a
  brood mother; and at the bottom, dwarf pillars older than the mine, and three stone golems. The mine's last ledger
  is in `mine_ledger_chest`, at the far end of the lowest level.

**The dragon's deeps**, behind `dragon_gate` (`greyspine`), each level over 300 m to walk:
- **The Dwarf Road** (`int_dragon_deeps_1`): goblin scavengers by the gate, hobgoblin bands in the guard rooms, an ogre
  and a troll, and one stone golem before the stair.
- **The Dwarf Works** (`_2`): the great hall (a `[[layout.chamber]]` on the only way through) and the workshops, stone
  golems on guard; fallen galleries, brimstone.
- **The Scorched Deep** (`_3`): caverns with wyverns in three of them, a brood mother in another, trolls and ogres.
- **The Burnt Hall** (`int_dragon_lair`): 40 m by 20, two rows of pillars, the hoard at the back and the stair at the
  other end. The breath's `length` (`src/data/creatures.ts`) is the hall's: change them together.
  Keep its chest's id (`chest`): saves know it by that.

**The sewers under Aldermouth** have no map files. The game makes each floor as it is gone down to
(`src/sewers.ts`; how is in `docs/architecture.md`, The sewers), from the lists in `src/data/sewers.ts`, so
nothing there is placed by hand. What there is to tune is that file:
- **The way in** is the one placed piece: `ald_grate` in `maps/aldermouth.toml`, `prp_244` with
  `door = { to = "sewers" }`, on the river front.
- **Themes** (`THEMES`, eight of them): the levels each is commonest on, floor and wall, light, water, which passages and
  spaces it favours, what grows and lies about, and its foes. Walls and water are painted from the palette. A
  theme needs something that lives on dry floor on every level it is drawn on.
- **Foes**: `levels = [first, commonest, gone]`; `wet` ones are put in water, so only a theme with water has them. No
  outdoor map spawns the sewers' own kinds, so they are not in `maps/creatures.toml`.
- **Treasure**: tiers `sewer_1` to `sewer_10`, five levels to each and the last for all below; dead ends and
  bosses hold one tier better. Each also draws from a list of `supplies`.
- **For a quest**: an item kept on a level goes in `FIXED`, in a chest or on a standing stone. The quest's step
  asks for it with `bring`, says "level N" in its text and has `where: ["sewers/grate"]`.

After a change run `npm run sewers` (about a minute and a half), clear its errors and warnings, look at
`output/sewers/sheet_*.png`, then go down with F10 on the dev server.

A flying creature keeps over the floor indoors, so wyverns need a cavern to fight in.

A mouth's crag must stand well clear of the boulder patches of the `fells` rule: heed `the door of ... is blocked`,
and move the pair a few metres. Check on foot that the way there winds: the shortest walk from the foot of the
range to each of these is over 100 m.

Look for: a walk to the way down several times the straight line; no foe on a landing; no chest
hidden behind a wall that never fades; and in the game, the doors, the ways both up and down, and
the map view from the bottom level.

---

## 10. Checking a map

```bash
npm run maps                                    # compile; fix every error it prints
                                                # (a quick look at a few: -- --only vale_03,int_cave)
# look at output/maps/<id>_overview.png and output/maps/<id>_<view>.png
npm run dev                                     # then, for the game's own view:
node tools/screenshot.mjs out.png <map> <x> <y> [zoom]   # stand somewhere (zoom 2 for streets; a whole number)
node tools/screenshot.mjs out.png overworld             # the map view (M), labels
python3 tools/town_layout.py check              # town buildings clear of roads and water
python3 tools/cave_layout.py check              # caves: every spot reachable
```

Look for:
- Edges agreeing with the neighbouring maps: the `WARNING seam` lines (`tools/seams.ts`:
  ground, road and water that differ across the line, a hill reaching the edge on one side
  only, solid props whose blockers cross it, a strip of props much denser on one side on the same kind of ground, a door
  or spot within a metre of it), and the seam previews in `output/maps/seams/`. In the game (and `tools/screenshot.mjs`), the maps around the
  player are drawn too, so a seam shows as it will be played.
- Doors facing their streets and nothing hiding them.
- Plants placed where intended; count them per map from the compiled JSON if unsure.
- Labels not overlapping.
- No console errors in the screenshot output.

---

## 11. Known gaps

- Nobody has played the towns' quests or the travellers' rounds through yet.
