# Making maps for Odos

The rules and patterns every map follows, so a new map area can be made quickly and fit the
rest of the island. `README.md` (Maps) is the reference for the file format; this guide is
about how we use it: what goes where, what things are called, and how to check the result.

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
8. **Quests** (section 8) give directions from labelled features.
9. **Check it** (section 9): `npm run maps`, look at the overview and close-ups, take an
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
  Walking off it loads the map across. Only the rim of the world keeps a `border`
  (`forest`, `rocks`, `mountains`, `sea`), and the compiler lays a wall of solid props there.
- **The sea at the rim:** keep the sea at least about 25 m deep over every rim stretch. A
  coast must cross into the neighbouring map well away from the rim corner, and both maps' sea
  outlines must agree there.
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

**Mountains.** A range is an area with `impassable = true` and `scatter = "mountains"`. Roads
through a range are its passes (a strip along them stays open). The foot of a range is the
walkable ground just outside it: an area with `scatter = "rocky_foot"`. The `mountains_edge`
rule lines the inside of the range's wall and can't be reached, so nothing to forage goes
there.

**Hills** (`[[hill]]`) raise the ground; Hillcrest sits on them.

**Rivers** are listed in flow order, source first. Water runs down from the high ground to the
lakes and out of them to the sea. Width grows downstream. Give every river a `name` ("the Ash").
Rivers 2 m wide or narrower are fordable creeks. A river's banks take the `river_bank` edge
rule.

**Lakes** take `lake_bank` and have a `name`. The sea is a lake named "the sea" with
`fish = "sea"` and `scatter = "shore"`. A sea border strip uses `shore` too.

**Shores:**

| Water | Edge scatter rule | Bank ground |
|---|---|---|
| River | `river_bank`: reeds, rushes, flags, meadowsweet | mud |
| Lake | `lake_bank`: reed beds, cattails, lilies | sand |
| Sea | `shore`: samphire at the tide line, sea kale on the shingle | sand |
| Swamp | the `swamp` rule (or the place's own) | mud |

**Crossings.** Bridges (`[[bridge]]` in `world.toml` for world rivers) go where roads cross
rivers; give them a comment ("the Salt Road over the Wend"). Lay a bridge along its road,
centred on the crossing, long enough that both ends are on land (the river's width and about
4 m either side; more when the road crosses at a slant). The compiler turns it to the nearest
15 degrees and routes the road straight over it, so the road meets both ends. Stone
(`kind = "stone"`) for towns, old roads and the lane over the Ash; timber for tracks, passes
and footpaths. Keep buildings a few metres clear of a bridge's ends. Docks go at fishing
places and harbours.

---

## 4. Plants: scatter rules and foraging

What grows where is `maps/scatter.toml`. A foraged plant is a landscape prop whose name is
in `PLANTS` in `src/forage.ts`. **Every biome rule and every named place grows at least one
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
| `parkland` | the Wealds: meadow with trees in ones and twos | Cowslips |
| `downs` | open chalk downs | Wild Thyme |
| `crops` | sown fields | Corncockle |
| `furrows` | ploughed fields | Fat Hen |
| `rocky` | stony open ground | Stonecrop |
| `rocky_foot` | the walkable foot of a mountain range | Harebells, Roseroot |
| `river_bank` (edge) | river banks | Meadowsweet |
| `lake_bank` (edge) | lake shores | White Water Lily, Yellow Pond Lily |
| `swamp` | swamps (default for `[[swamp]]`) | Sundew |
| `shore` (edge) | the sea's edge | Sea Kale, Samphire |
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

Unclaimed named places that could get a plant of their own: Greystone Pines, the Wealds, the
Greyfells, the Crowns, the Greyspine, Grey Mere, the Reedmere, Aldermouth Fields.

**Adding a plant:**

1. Write a design and a `data/landscape.toml` entry in `sprite_generator/` (atlas `plants`,
   small plants `decor = true`). Use the small-plant generators in `kit/landscape/plants.py`.
   Build it and look at the review sheet.
2. Copy `output/landscape/final/*` to `public/assets/landscape/`.
3. Add its goods to `GOODS` in `src/forage.ts` under the right habitat (wayside, water, hedge,
   tree, deadwood), and the plant to `PLANTS`.
4. If a good is poisonous, add it to `TOXIC` in `src/recipes.ts`; if it isn't food, add it to
   `FARE` there.
5. Add it to the rule in `scatter.toml`, at the end of the rule's items.
6. Run `npm run maps`, then count where it was placed. Aim for dozens to a few hundred placed
   plants; rare finds can be fewer.

**Goods' signs follow from their data.**
- **Colour** comes from the good's tint (`hueOf` in `recipes.ts`). Pick a tint whose colour
  word matches the thing: a white root, a dark berry.
- **Sort** comes from the good's icon.
- **Home** comes from its habitat. A good has one home: if a part grows on dead wood, it is
  `deadwood` everywhere.
- **Gathering hours** sign the good as found by night or at dawn.

**Densities.**
- Decor plants: about 0.3 to 5 per 100 m², with `patch` for clumps.
- Swamp plants on dry ground: `water = [0.3, 10]`.
- Shore plants: `water = [-0.2, 1]` at the tide line, `[2, 6]` above it.
- Adding items to a rule reshuffles that rule's later placements on every map. That's fine;
  roads and placed things don't move.

---

## 5. Naming

**Style.** English country names with an old ring. Features usually take "the": the Ash, the
Greyspine, the Sallows, the Wealds, the Eastwold. Settlements and some woods don't: Aldermouth,
Gullhaven, Saltwood, Hollin Wood. No modern words, and nothing undead (see section 7).

**Map ids and names.** Ids are snake case after the place, plus a direction when a place spans
maps: `saltwood_east`, `gullhaven_downs_north`. The `name` reads like the label:
"Saltwood, east", "The coast by Saltwood".

**The map view (M) shows only `[[label]]` entries in `world.toml`.** Label every major feature
people will be sent to. The labels are how players find places.

| Kind | Style | Labels |
|---|---|---|
| `town` | bold | Aldermouth, Hillcrest, Ashford, Millbrook, Gullhaven, Meresend |
| `feature` (default) | italic | the Crowns, the Greyspine, the Greyfells, the Pass, Rushmere Fen, the Eastwold, Saltwood, Hollin Wood, Greystone Pines, Pine Marsh, the Sallows, the Wealds, Hillcrest Downs, Gullhaven Downs, Aldermouth Fields, Gull Point |
| `water` | blue italic; rivers set `angle` to run along them | Grey Mere, the Reedmere, Glasswater, Cold Tarn, the Ash, the Mill Brook, the Alder, the Wend, the Grey |

**Placing labels.**
- Put a label at the middle of its area across all the maps it covers.
- Put a river's label on a straight stretch, with `angle` in screen degrees along it. A
  river's screen direction is `(dx - dy, (dx + dy) / 2)` for a world step (dx, dy).
- Labels must not overlap. Check with a screenshot of the map view.
- Don't label small things (a bridge, a cave): give directions to them from labels instead.

**Signposts** (`prp_156`, a fingerpost with three arms) stand where roads part, beside the
road, with an `id` and a `sign`: what clicking it says ("Millbrook: south, over the bridge ·
Ashford: north, by the Old Road · Meresend: back up the path"). Its arm 0 points along +x at
yaw 0, and a yaw Y turns it to the game angle -Y (yaw 270 points arm 0 along +y); arm 1 is
opposite, arm 2 at 225 degrees, so it fits a path joining a road. One stands at the fork of
the Meresend path and the Millbrook lane (`vale_01`, `fork_sign`).

**Places named in the world:** the roads (the North Road, the Salt Road, the Old Road, the
Hill Road, the Pass, the Meresend path), the bridges, and the spots people's days use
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

**What a town needs** is in `src/towns.ts`: its map and the kinds of shop it must have
(`SHOP_KINDS` in `src/shop.ts`). `npm run maps` prints every town's census; once a town's
`census` is on, it fails a house without an interior, a bed nobody sleeps in, or a missing kind
of shop. It is on for every town (Millbrook, Ashford, Hillcrest, Gullhaven, Aldermouth); turn it
on for a new town once its people are written. Barns need no interior.

**`tools/town_layout.py`** lays out the towns. Each town is a plan of streets and rows
(`row_sw`, `row_se`, `along` for a curving road). `check` lists buildings that touch roads,
rivers, water, docks or each other; `write` puts the plan into the map. Aldermouth, Ashford and
Hillcrest are laid out there. A lived-in building gets an `id` with the town's prefix (`ash_`,
`hill_`, `ald_`, `gull_`; `PREFIX` in the tool): give a row item as `(asset, note, id)` and the
tool writes its `id` and its `door = { to = "int_<id>" }`. Its interior is `maps/int_<id>.toml`
(a shop: `int_ash_store`; the inn's chambers `int_ash_inn_chambers`). Aldermouth has one row north of the Alder (the square, then
Quay Street's houses with the Mage's Tower at the end) and a short block south of it: six
shops on the High Street (general store, apothecary, clothier, bakery, weaponsmith,
armourer), six on Back Lane (butcher, tanner, healer, bowyer, herbalist, a house), five houses on Mill
Lane, four fishers' shacks west of Bridge Street, and the bank (str_038) beside the Anchor on
the square, the harbour watch, the fishmonger and Eustace's boatyard (str_039) by the harbour.
Every building is lived in; its 60 people (with the two farms) are in `src/people/aldermouth/`. Ashford is a small
market town: the Ford House inn and the moot hall on the square, six shops on Market
Street (general store, bakery, apothecary, armourer, weaponsmith, butcher), a fishmonger on the
lake road, and twelve houses about 2 m apart; its 34 people are in `src/people/ashford/`.
Hillcrest's houses stand 3 m apart: the Shepherd's Rest on the square, six shops up the High
Street (general store, weaponsmith, armourer, clothier, apothecary, butcher), the bakery and the
reeve's by the square, the watchtower, a drover, the bowyer, the beekeeper and a shepherd on
Back Lane, and four houses down the south road; its 35 people are in `src/people/hillcrest/`.
Gullhaven, a fishing village, is placed by hand in its map: a
mix of stone, rose-washed, ochre and thatched cottages, with fishers' shacks toward the
harbour; vary a village's houses rather than repeating one. Its houses have ids (`gull_`) and
interiors (`int_gull_*`) like a laid-out town's; the Gull tavern (str_037) and Osmund's boatyard
(str_039) stand by the harbour.
- **Lone dwellings** stand by a road or path out in the country, each with an `id`, a door and its
  own interior (`int_<id>`): the player's own cottage at Meresend (`vale_01`, `meresend_home`,
  str_001, once Thurkil the fisher's; the game starts at its door: a bed nobody owns and two empty
  chests), the charcoal hut
  (`vale_02`, str_012), the Holly Bush wayside inn (`hollin_wood`, str_024, on the Hill Road),
  the hermit's cell and Saint Brannoc's well (`gull_point`), the swineherd's cottage
  (`saltwood`). Keep them clear of creature lairs: check the overview for spawns nearby.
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

**A new shop or house** is a design using the building generator's shop-front options:
`signs` with an `emblem` from `EMBLEMS` in `kit/landscape/structures.py`, `counters` with
`wares`, `awnings`, and `dressing`. Pick wall washes and roof colours from the palette's town
section. The sprite README's building section lists them. Build with
`yaws = [0, 270, 315]`, look at the review sheet (signs and doors must read), copy the
atlases, and add it to the table above. A new trade emblem is a flat outline added to
`EMBLEMS`.

**Doors and interiors.** A building's `door = { to = "int_…" }` leads into an interior map,
which must exist; the interior's `[[door]]` names the `place` it comes out at. Every lived-in
building has its interior (`int_<id>`), in the towns and out in the country; a house added
later needs one too, or the census fails it. Interiors outside a town (`int_holly_bush`,
`int_meresend_home`) come out at their place in the country map just the same.

**Interiors: the checklist.** Every house is enterable and every one is laid out by hand.
Copy `int_cottage.toml` for the shape of the file. For each:
- **Size from the footprint.** The room is about the footprint's size: 6 or 7 for a cottage or
  shack (5 × 6, 4 × 5), 8 for a townhouse or shop (6 × 7, 6 × 8), 9 to 10 for a merchant's
  house or the bank, 12 to 16 for an inn's taproom. Most houses are one room, beds and all;
  an inn has its chambers upstairs as a second interior, reached by a `prp_124` stair below and
  a `prp_125` stairhead above (as at the Millbrook Arms and the Ford House).
- **Walls** on the far (north-west and north-east) sides only, so the near sides never hide the
  room: `prp_014` plaster for houses, `prp_015` stone for stone buildings and cellars. Floor
  `floorboards` (houses), `flagstones` (stone halls, shops with a stone floor).
- **A hearth** (`prp_021`) against a far wall in every home and inn; none in a bank's counting
  room or a shed.
- **A bed for each member** (`prp_019`, each with an `id`: `<name>_bed`), head to a wall; a
  couple shares nothing (the census allows one sleeper a bed); children's beds too. An inn's
  spare beds are let (`lets`). The census fails a bed nobody sleeps in.
- **The furniture of the household:** a table (`prp_017`) and a bench (`prp_018`) or stools
  (`prp_025`) for each, a chest (`prp_020`) by each bed, a shelf (`prp_022`), barrels
  (`prp_023`) and crates (`prp_024`) for stores. A poor house has less; a merchant's more.
- **The trade:** a shop has its counter (`prp_154`, its boarded front toward the door) with a
  `[[spot]]` behind it where the keeper stands; a smith or armourer a weapon rack (`prp_155`)
  against a far wall; a workshop its bench and stores.
- **Spots** for everything the household's days use: `<name>_bed` places, a `home` spot by the
  hearth, the work spot, a seat at the table; each with a `label` ("at her loom") when it is
  what the almanac should say.
- **The way out** on the near edge, `start` just inside it, and a `[[view]]` of the room.

---

## 7. Characters

**Art direction** (`sprite_generator/README.md`): lived-in high fantasy, about 1400s
technology. No undead or necromancy anywhere: creatures, spells, items or lines.

**Creatures and animals** are `[[spawn]]` entries (`kind` from `src/defs.ts`, `count`, `at`,
`spread`, and `pack` to group them):
- **Don't hand-write a map's spawns.** They come from `maps/creatures.toml`, placed by
  `python3 tools/creatures.py write [map]` (then `npm run maps`); it rewrites the map's
  "Creatures" section and replaces any other spawn that isn't a person.
- **Danger by region.** Each creature kind has a tier, and so does each map; a kind may live
  only in maps of its tier or above (`exception` says why not, as for Millbrook's lone wolf).
  - Safe (`vale_03` Millbrook, `vale_01` Ashford Vale, `saltwood_west`): farm stock, deer,
    hares, foxes, badgers, birds, ducks, otters, adders, boar; rats only at the midden (out
    only at night) and in the cave.
  - Moderate: the road to Ashford (`vale_02`), Ashford and the east (`wend_valley`,
    `reedmere`, `sallows`, the Eastwold and `rushmere_fen_east` along the Hill Road,
    `hollin_wood`), the south (the Saltwood, Pine Marsh, the Gullhaven downs, Gullhaven, Gull
    Point, the east coast) and Hillcrest with its downs and coast. Wolves, goblin bands,
    brigands, spiders, cougars, mire toads, wisps.
  - Hard (the Greyfells and `greyfells_east`, Grey Mere, the Wealds, `rushmere_fen_west`, the
    deep Eastwold): goblin chiefs, hobgoblins, the wolf chief, bears, scorpions, brigand
    crossbowmen, the brood mother.
  - Hardest (the Greyspine, the Crowns, the north coast, `hillcrest_downs_west`): ogres, the
    stone golem, the wyvern, the troll, the dragon.
  - The Aldermouth farmland and the city are moderate, but the woods beside the fields are
    hard: `aldermouth_fields_east`'s pines at the mountains' foot are a hard zone.
- **Zones.** A map's `zones` in `maps/creatures.toml` raise its tier in some of its areas (by
  their comment): a spawn `in` a zone may be of the zone's tier. Use them for a dangerous wood
  beside safer farmland or a town.
- **Lairs** follow the plan's red stars: the Crown bandits' toll gate and the goblin warren on
  the Pass (`greyspine_north`, D1, D2), the troll under the Pass's bridge over the Alder (D3),
  the dragon's gate at the end of the dragon path (`greyspine`, D4), the wolf pack at the Wend
  spring (`greyfells_east`, D5), the brigands raiding the Hill Road (`rushmere_fen_east`, D6),
  and the giant spiders' den deep in the Eastwold (`eastwold_east`, D7).
- **Spread wildlife by habitat**, so no map has the whole list: deer and hares on downs and in
  woods, boar and badgers in woods, ducks and otters on water, toads, wisps and bats in fens,
  gulls on the coast, goats and scorpions on stony ground. Ten to twenty animals a map, and a
  group or two of monsters at most outside lairs.
- Neutral animals keep hours. Burrowing ones need a `den` (a burrow `[[place]]` id).
- A monster spawn can keep its own hours: `active` (day, night, twilight, always) over its
  kind's, and `vanishes = true` to be gone out of them rather than resting (it finishes a
  fight first). Millbrook's midden rats are out only at night.
- Monsters keep off roads (unless they waylay them), 30 m from the start and 35 m from
  buildings; the tool sees to it.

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
member a file in `src/people/` written like Millbrook's. For each household, decide first, then
write:
- **Who lives there.** Names, ages (a child is `village_child`, an old one `village_elder`),
  and what each does: the trade the house is for, a servant, a lodger. Each takes `looks`: a
  sheet (`farmer`, `goodwife`, `blacksmith`, `village_elder`, `village_maid`, `village_child`)
  and one of its colour variants (about ten each: `russet_fair`, `sky_red`, `grey_black`...;
  `variants` in the sheet's JSON). No two people in a town look the same.
- **Ties.** Family in the house (`is: "wife"`, `"son"`), and outside it: neighbours, rivals,
  a brother in another town, a debt, a courtship. Ties to other towns make the world one
  place. Each person's lines mention some of them.
- **A day for each.** Work by day (the shop, the field, the dock, the market), dinner at home
  at noon, the inn of an evening for most grown folk (`acts: ["talk"]` there; the inn is where
  the town gathers), home, and bed. Vary the hours so the town isn't all moving at once.
- **Shop** (if they keep one): `kinds` (SHOP_KINDS in `src/shop.ts`: what the census counts),
  wares (some kept for friends, `opinion`), what they buy, and what they say. An innkeeper
  uses `innOptions` and `innNodes` (`src/people/inn.ts`) and `lets` a bed. Recipes for sale are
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

Quests are in `src/quests.ts`; conversations move them on with the `quest` effect.

- **The first quest leads to Millbrook.** A new game starts at the player's door at Meresend
  with "Down to Millbrook" (`millbrook`): the Meresend path runs south from the door straight
  to the Millbrook lane above the stone bridge, so the first road a new player follows goes to
  the starting town, not up the Old Road to Ashford. Keep that path's line if `vale_01` changes.
- **Directions use labelled features.** Every place a quest sends the player is either
  labelled on the map view or described from labels: "the bridge over the Ash, north-east of
  Millbrook on the way to Meresend"; "the cave under the Greyfells, west of Millbrook where the
  lane runs out". If a quest needs a place the map doesn't show, label the major feature it's
  near, or name it from one. Don't label the small place itself.
- **Compass directions are as on the map view:** north is up on screen. Measure them from the
  labelled place to the target with the screen projection, not from the world axes.
- **Keep the quest text and its people's lines saying the same thing.** If a quest's
  directions change, change the giver's lines too (Aldous, Bram, Hedda and so on).
- **Danger and level.** A quest sends the player no further than its giver's region's tier,
  or one past it: Millbrook's are starters in safe country; Ashford's, Gullhaven's and
  Hillcrest's mostly moderate, with one or two into hard country; Aldermouth's are the hardest.
  A quest into country harder than the player is ready for is offered only from a level (the
  `level` condition on the accepting answer, with a line telling them to come back), as
  Ealdred's Wend spring (4), Edric's Crown bandits (5) and Aldermouth's (5 to 9: the dragon).
- **The quest's beast must live where it says.** A `kill` step counts a kind (and its kin:
  goblins for `goblin`, the wolf chief for `wolf`): check `maps/creatures.toml` puts that kind
  in the map and area the text names, or fix it to a fixed point (`at`, as Aylmer's bear).
- **Quests by town** are listed in README.md (each town's section).

---

## 9. Checking a map

```bash
npm run maps                                    # compile; fix every error it prints
# look at output/maps/<id>_overview.png and output/maps/<id>_<view>.png
npm run dev                                     # then, for the game's own view:
node tools/screenshot.mjs out.png <map> <x> <y> [zoom]   # stand somewhere (zoom 2 for streets; a whole number)
node tools/screenshot.mjs out.png overworld             # the map view (M), labels
python3 tools/town_layout.py check              # town buildings clear of roads and water
```

Look for:
- Edges agreeing with the neighbouring maps.
- Doors facing their streets and nothing hiding them.
- Plants placed where intended; count them per map from the compiled JSON if unsure.
- Labels not overlapping.
- No console errors in the screenshot output.

---

## 10. Known gaps

- Fishing lines (Edwin, Wystan, Gilbert) still describe the old geography: "Ashford lake", and
  "the Ash mouth" where the river meets the sea. On the island the Ash ends in the small lake
  by Millbrook, and only the Grey reaches the sea.
- Nobody has played the towns' quests or the travellers' rounds through yet (TODO-odos.md).
