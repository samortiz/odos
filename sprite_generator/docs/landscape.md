# Landscape assets

Back to [README](../README.md).

Landscape assets are the props the game places on its maps (trees, rocks, grass, waterside
plants, and the waterfront kit for docks and bridges) and the ground swatches it paints the
ground from (grass, forest floor, dirt, sand, cobbles, mud). Map
files in `../maps/` name ground materials, which the game maps to swatch ids in
`src/mapdata.ts` (`GROUND_SWATCHES`); a new ground swatch needs an entry there. They share the
characters' look (`data/look.toml`) and pixel scale (54.468 pixels per metre), but each is
built by a generator from parameters rather than from kit parts. Water itself is painted by the game from palette ramps (`shallow_water`, `water`,
`deep_water`, `foam`, `swamp_water`), not built into a swatch.

## Design decisions

Settled when the landscape was planned (November 2026) and still true:

- **Four kinds of asset, each made the way it is used.** Ground swatches (`gnd_`) must fill any
  shape, so the game paints them per pixel. Props (`prp_`) repeat in large numbers, so each
  design renders many seeded variants at several yaws. Structures (`str_`) are one-off
  compositions, assembled from kit parts in 3D and rendered whole, so lighting, shadows and
  overlap inside them come for free; the parts never reach the game, so they need not look right
  alone. Features (water, roads, fields, hill relief) are not built here at all: they are shapes
  in the map file that the game paints from distance fields (`src/mapdata.ts`,
  [maps.md](../../docs/maps.md)).
- **One flat plane.** All ground is at height 0: no terraces, cliffs or ramps to walk on. Hills
  are only shading (slopes toward the light move up a band, slopes away move down one);
  mountains are impassable set pieces.
- **A square 1 m grid, for gameplay only** (collision, walkability, water depth, movement cost).
  Squares, not hexes, because the camera looks along square world axes, the eight facings follow
  them, and buildings, roads and fields are rectangular. The art is not tied to the grid.
- **Fixed scale, frame from the asset.** Every sprite keeps 54.468 pixels per metre; the frame
  size comes from the model, and `ortho_scale` is computed from it, never tuned by hand.
- **No mirroring.** The light comes from one fixed side, so a flipped sprite is lit wrongly;
  variety comes from rendering other yaws instead.
- **Shadows are their own sprites**, painted into the ground through one mask, so they fall on
  grass, road or water alike and overlapping shadows darken only once.
- **Contrast between layers.** Ground has no outline and flatter, less saturated ramps; props and
  structures are outlined; characters stay the most saturated thing on screen.
- **Swatches store bands, not colours**, so one swatch takes many ramps (lush, dry or autumn
  grass; wet sand), hill shading just moves bands, and seasons can later be a palette swap plus
  seasonal foliage variants.
- **Buildings are exterior only:** one sealed sprite with door points. The map, not the sprite,
  says where each door leads, so one building serves many interiors, and an interior can be
  larger than its building.
- **Depth slices.** The game sorts by `x + y`, which fails for anything wider than a cell (a
  character beside a long hall is in front of one end and behind the other), so a structure is
  cut into one strip per diagonal of its footprint, each sorted at its own depth (`src/props.ts`).
- **State changes are permanent:** saved by map and instance id and applied again on every load.

**Not built yet:** door and shutter overlay sprites (a building's door is painted shut and does
not open; the gate and the dungeon doors are props with `shut` and `open` states), transition frames between states (they snap open), flow-streak sprites (streaks,
ripples and glints are drawn in code), parallax on the scenery beyond a map's edge, and seasons.

## Building

```text
design -> build -> done          (data/landscape.toml, as for characters)
```

```bash
.venv/bin/python scripts/landscape_pipeline.py status
.venv/bin/python scripts/landscape_pipeline.py run              # build what is in design/build
.venv/bin/python scripts/landscape_pipeline.py run --rebuild    # rebuild everything
.venv/bin/python scripts/build_landscape.py prp_004             # build one, outside the pipeline
.venv/bin/python scripts/landscape_data.py show prp_004         # the resolved config
cp output/landscape/final/* ../public/assets/landscape/         # give the game the atlases
```

**An entry** in `landscape.toml` has a `name`, `state`, `prompt`, `atlas` (the sheet it packs
into), and optionally `seeds` and `yaws` (defaults in `[defaults]`). IDs are `prp_` for props
and `gnd_` for ground swatches, with `str_` reserved for structures.

**A design** (`data/landscape/designs/<id>.toml`) names a `generator`, maps the generator's
material roles to palette materials, and sets parameters. A parameter is a number or a
`[low, high]` range that each seed picks from (whole-number ranges pick whole numbers):

```toml
generator = "broadleaf_tree"
collision_radius = 0.35   # metres that block movement; leave out for none
fade_behind = true        # see-through when a character is behind it

[materials]               # role = palette material
bark = "oak_bark"
leaves = "oak_leaves"

[params]
height = [5.8, 7.0]
crown_radius = [3.0, 3.5]
```

Other design fields: `collision_box = [x, y]` (metres at yaw 0) to block with a box instead
of a radius; `[structure]` with `footprint = [cells along x, cells along y]` (and `inset`,
how far inside it the collision box stops) for buildings and mountains, which the game
draws in depth slices, with door points recorded by the generator; a building's `[structure]`
may set `collide = "parts"` to block with its walls and its boat on the stocks (boxes the
`building` generator records, exported as `structure.boxes`) instead of its whole footprint,
so a yard in front of its door can be walked (the boatyard, str_039); `[options]` for text and
list settings a generator reads (which wall a door is on, the roof kind); `[states.<name>]`
tables of parameter overrides, each rendered as its own variant of every seed and yaw, with
`blocks_movement = false` for a state that lets bodies through and `default_state`;
`decor = true` for small things painted into the ground (no collision,
drawn under characters), `deck = true` for a dock or bridge floor (painted into the ground
under decoration, and walked on; the map compiler lays one per metre), `outline = false` to skip the outline (for one-pixel grass blades), or `"inside"` only the outer one (for blocks laid side by side as one thing),
and `outline_depth_m` to change the depth step that draws interior lines.

**Generators** (`scripts/kit/landscape/`): `grass_tuft` (role `blade`), `rock` (`stone`,
`moss`; fieldstones to boulders, with moss, lichen or a crust of salt on upward faces; `seam_width` puts a band of
another mineral, role `seam`, through the rock, as coal), `ore_rock` (the rocks a pickaxe works, `prp_264` plain,
`prp_265` streaked, `prp_266` studded: `stone`, `moss`, `scar`, and `vein`/`vein_b` or `crystal`/`_b`/`_c`; states `fresh`
and `mined`; the game paints the 20 kinds over them, `ROCKS` in its `src/data/rocks.ts`), `broadleaf_tree` (`bark`,
`leaves`), `conifer` (`bark`, `needles`; option `form`: `tiers`, the default, stacks drooping
tiers for spruce, fir and larch, with `fringe` hanging branchlets from each tier's edge,
`spikes_per_m` for how many boughs to a tier and `sway` to set the tiers a little off the
trunk; `pine` makes a Scots pine, a tall bare kinked trunk under crooked boughs that each end
in a flat pad of needles: `crown_from`, `boughs`, `pad_radius`, `lean`), `reeds` (`stem`, `head`; `heads > 0` adds cattail
heads), `lily_pads` (`pad`, `flower`), `snag` (`bark`; a dead tree), `bush` (`leaves`,
`bark`; bushes and low shrubs), `fern` (`frond`), `flowers` (`stem`, `head`), the woodland
kit in `woodland.py` (its docstring lists each generator's parameters and optional roles):
`tree` (`bark`, `leaves`, optional `mark` for birch bark and `fruit` for berries or blossom;
option `crown` round/cone/column/vase/spread/weeping/bare, `stems` for clumps and coppice;
weeping hangs `whips`, thin curved strands of leaves `whip_radius` thick, down to `hang_to`),
`dead_conifer`, `broken_trunk`, `stump` (`bark`, `cut`, `moss`), `sapling_clump` (several
young `tree`s or conifers), `log` (`bark`, `cut`, `moss`, `earth` for an uprooted root plate,
`leaves` for dead leaves; from a short log to a whole fallen tree with `taper`,
`branch_spread`, `branch_levels` and `leaf_clumps`; lies along x, so give it a `collision_box`;
the map scatter keeps other solid props clear along a box longer than 2.5 m), `deadfall` (fallen branches and sticks),
`canes` (bramble, wild rose) and `shrub` (option `form` mound/vase/spread), the small-plant
kit in `plants.py` (again, its docstring lists roles): `seed_grass`, `rosette` (flat leaves
with short flower heads or tall flower spikes), `leafy_stems`, `umbels`, `mat` (low leafy
carpets, on land or floating), `plume_reeds`, `iris`, `horsetail`, `arrowhead` and
`toadstools`, the seashore kit in `shore.py` (its docstring lists roles): `sea_rock` (a
wave-worn boulder, `stone` with a `crust` slot for barnacles low on it, `shell` for mussel
clumps at its foot), `shell_bed` (mussels clumped, or clams half sunk with `clam = 1`) and
`wrack` (seaweed ribbons with bladders); shellfish are drawn larger than life so they read
at game scale; the burrow kit in `burrows.py` (dens and webs; its docstring lists roles and
parameters): `burrow` (an earth in a bank; `cover` overgrows it with grass and `litter` drifts
dead leaves over it, so a den hides in its ground: `prp_118` forest den, `prp_119` grass den),
`rock_den` (a gap under boulders with a capstone, `prp_164`) and `ground_web` (a sheet web slung
low between grass stems, `prp_165`, state `torn`; drawn without an outline so its threads stay
light); and the waterfront kit:
`deck_section` (`plank`, `beam`), `railing` and `piling` (`timber`), and for stone bridges
`stone_deck` (`stone`, `stone_alt`, `mortar`, `trim`), `parapet` and `bridge_pier` (`stone`,
`stone_alt`, `trim`). Waterfront pieces are one metre long along x, centred on the ground
point. Dock pieces (prp_011 to prp_013) are rendered at yaws 0 (along the game's x) and 90
(along its y); bridge pieces (prp_149 to prp_153: timber deck and railing, stone deck,
parapet and end pier) every 15 degrees, so a bridge follows its road at any angle. The map
compiler picks the variant by yaw (a sheet's yaw turns the other way from a game angle).

**Foraged plants: the `picked` state.** Every shrub, tree, piece of dead wood and standing plant (dock,
nettles, foxglove, reeds: anything that is not ground decoration) the game lets the player
forage (`PLANTS` in the game's `src/data/plants.ts`) has two states,
`default_state = "grown"` and `[states.picked]`, which the game swaps in while it is picked
over. A state is the same seed with a few parameters changed, so the plant stays the same
plant and only the harvest goes. What the woodland kit (and `broadleaf_tree`, `conifer`,
`snag`) offers for it:

| Parameter | What it does | Picked |
|---|---|---|
| `fruit` | berries, blossom, catkins, keys or nuts on the crown (role `fruit`) | `fruit = 0` |
| `strip` | share of the leaf clumps picked off, 0 to 1 (`shrub`, `canes`) | 0.2 to 0.5 |
| `scars`, `scar_from`, `scar_to` | pale blazes where bark was peeled or a tap cut, round the trunk (role `scar`: `stripped_wood`, `resin_wood` on conifers, `birch_scar` on birches); `scar_band = 1` peels a band right round instead | `scars = 3` |
| `bare_tiers` | a conifer's lowest tiers stripped of needles | 1 or 2 |
| `fungi`, `fungus_size` | bracket fungi on dead wood, stacked shelves on a trunk's sides or a log's flanks (role `fungus`: `fungus_sulphur`, `_cream`, `_tan`, `_honey`) | `fungi = 0` |
| `drop_<role>` | any generator: leaves that role's parts out, all else where it was (`drop_head` takes flowers, seed heads or cattails; `drop_spike` a stalk's bells) | `drop_head = 1` |
| `strip` (`rosette`), `topped` (`leafy_stems`) | a share of a rosette's leaves picked off; a share cut off the top of each stem (nettle tops) | 0.3 to 0.45; 0.35 |

Scars, fungi and stripping draw from a random stream of their own (`side_rng`), so adding or
removing them moves nothing else in the model. The map compiler places only default-state
variants (`baseVariants` in `src/landscape.ts`); the build orders variants seed, yaw, state
with the default first, so giving an asset states does not reshuffle the maps. A new
forageable plant wants the same: a `[states.grown]`, a `[states.picked]` that takes away what
is gathered, and a sentence on it in its prompt.

The lair kit (`lair.py`, its docstring lists roles and parameters): `pillar` (a squared
column of block courses on a stepped base, whole or snapped off with fallen blocks, soot
climbing it), `hoard` (a low heap of coin with cups, plate, gems, a crown and chests sunk in
it) and `bones` (scattered livestock bones, some scorched: a horned skull, a rib cage, long
bones; animal bones only).

The forge kit (`forge.py`, its docstring lists roles and parameters): `furnace` (a smith's hooded
hearth of live coals with a bellows; a structure, `str_041`, so it smokes from its flue and faces
like a building), `house_furnace` (a round brick shaft small enough for a room, with a hand bellows, `prp_269`) and
`anvil` (on an iron-banded stump, `prp_175`). What gives light at night is
`FIRES` in the game's `src/game.ts`, by kind of furniture (`hearth`, `candles`) or asset name; the furnace's states, `lit` and `banked`, are
swapped by `tendFires` there as smiths come to work and leave, or while the player's own has something in it.

Structure and interior generators (`structures.py`): `building` (roles `wall`, `frame`,
`stone`, `roof`, `door`, `window`, `wood`, `mortar`, `masonry`, `chimney`; options `kit`
timber/masonry/mixed, `masonry` rubble/ashlar/brick, `cladding` daub/boards, `roof`
gable/hip, `roof_kind` thatch/shingle/slate, `ridge`, `chimney`, `chimney_style`,
`plinth_style`, `doors`, `dressing`; parameter `door_width`). Shop fronts: `signs` (a board
hung flat before the wall with a trade emblem: tankard, anvil, sack, shirt, bottle, star,
basin, loaf, fish, shield, swords, cleaver, herb, bow, coin, boat, hide; `EMBLEMS` in `structures.py`), `counters` (a window whose lower shutter
is let down as a shelf of `wares`, the upper propped out), `awnings` (striped, on poles), and
`dressing` types firewood, barrel, crates, sacks, anvil, pole (a barber's), bench, hull (a boat on
the stocks), timber (a seasoning stack), hides (a tanner's drying frame), sails and wheel (a mill's, `str_043`: role `sail`; the wall `left` faces sw at yaw 0); counter `wares` include
meat and herbs. Shops
map the roles `sign`, `emblem`, `emblem_alt`, `metal`, `cloth`/`cloth_alt`, `goods`/`goods_alt`,
`sack` and `pole`/`pole_alt`. A tower is a square masonry building of three or four storeys
under a hip roof. The town buildings (str_012 to str_040, and the mill str_043: shacks, cottages, townhouses,
towers, inns and shops) pack into the `town` atlas. Buildings are made of their real pieces, not
flat boxes: stones and bricks in courses over a mortar core, boards, plank doors and
shutters, shingles and slates in courses with a shadow line (`roof_line`) under each, and
thatch in ragged courses with a block-cut ridge. Each piece is tilted a little so the toon
bands break it up, and about a quarter take an optional `<role>_alt` material (masonry_alt,
roof_alt, ...), which falls back to the role's own material when a design leaves it out.
Chimney flues are recorded as `structure.chimneys` ([x, y, height] at yaw 0), where the game
draws its smoke;
`mountain` (`rock` with a snow slot, `scree`, `cave`; option `cave`; it records each peak's
foot as a circle, which the game blocks with and sorts by, since a cone is not a box), `wall_section`
(`wall`, `frame`; option `kind` plaster/stone/rock), `furniture` (`wood`, `cloth`, `stone`,
`metal`, `fire`, `cave`; option `kind` table/bench/stool/bed/chest/hearth/shelf/barrel/crate),
`furnishing` (`furnishings.py`: everything else in a room; option `kind` names one of its
`@piece` functions, and each design lists its roles),
`fence`, `gate` (parameter `open_deg`, set per state), `well`, `milestone` and `signpost` (a
fingerpost: `arms` pointed boards at `arm_<k>` degrees about the post; rendered every 15
degrees so a map's `yaw` aims it, prp_156), and the dungeon kit in `dungeon.py` (atlas `dungeon`):
`rope_shaft`, `way_up`, `shaft_head`, `rock_stair`, `street_grate`, `doorway` (its `open_deg` set per
state), `cleft`, a low cave mouth, `solid_wall` (the blocks the sewers' walls are of, `prp_271` to `prp_276`: `kind` brick, stone or rock, tall and low, their
edges made to meet), `drain_hole` (`prp_277`), and the mine's `pit_props`, `spoil_heap` and `cairn`. A prop that leads somewhere records its door points as
`model.meta["doors"]` (x, y and the way in, at yaw 0), written to its JSON as `doors`; a structure's go
in `structure.doors`. (Now and then a render comes out with a patch of speckles or a broken
line; look for it on the review sheet, and build that asset again.) Buildings face
+x at yaw 0; render them at yaws 0, 270 and 315 so the front faces south-east, south-west, or
straight south (the game turns the footprint 45 degrees for that one). Floors for
interiors: `plank_floor` and `flag_floor`, which lay their boards and slabs in courses that
repeat exactly with the swatch. Each reads its parameters from the design; the
docstrings and the existing designs show them. A new generator is a function tagged
`@generator("name")` in any file of that folder, adding geometry through `Model`
(`segment`, `blob`, or raw bmesh per role).

Ground generators: `grass_ground` (`grass`), `forest_floor` (`moss`, `litter`, `twig`),
`dirt_ground` (`dirt`, `pebble`), `sand_ground` (`sand`, `pebble`), and `cobble_ground`
(`mortar`, `stone`; stones on a jittered grid). Their densities are
per square metre.

**The palette** (`data/landscape/palette.toml`) holds every landscape material as four toon
bands (or one colour to expand), with its grain. Ground materials have no grain, because grain
noise does not repeat and would show seams.

**Furniture** goes in the `interior` or `furnishings` atlas, whose pieces maps may recolour (as the game does
the `rocks` atlas: `PAINTED_ATLASES` in `scripts/landscape_data.py`; `paint` in the game's `docs/maps.md`): the
build exports each one's roles and materials, and the game swaps one palette ramp for another.
So give each part that might be recoloured a role of its own, and no two roles of a piece the same
material. A design's `furniture` says what kind of thing it is (`FURNITURE` there: table, chair,
bed, hearth...), which is what the game and the map compiler go by, not its name.

**Ground swatches** (`gnd_`, atlas `ground`) are one image each, `swatch_size` pixels
(512 x 256) that tile in screen space; `seeds` and `yaws` do not apply. The generator builds
one lattice cell: the patch of ground whose image repeats every 512 x 256 pixels (about
9.4 m square, turned 45 degrees). It places everything with `model.at(u, v)` and raises the
ground with `model.waves(...)`, a height made of whole-number frequencies so the ground meets
its own copies. The renderer surrounds the cell with eight copies, so anything crossing the
edge, and the shadows, continue across it. Each swatch pixel stores its material slot and toon
band (red = slot x 4 + band), not a colour: the game colours it from the palette, shifts bands
for hill shading, and swaps ramps (wet sand is the sand swatch with the `wet_sand` ramp). The
review sheet shows the swatch repeated 3 x 2, so seams would show.

**How a build works.** For each seed, Blender builds the model, and for each yaw it sizes an
orthographic frame to fit the model and its shadow at the shared pixel scale, with the frame
edges a whole number of pixels from the ground point. It renders the model's toon, depth, and
light passes (as for characters) and a second render of the model's shadow on a ground plane
with the model hidden. The export reduces them by the same pixel vote as characters
(`export_toon.reduce_passes`), turns the shadow into a one-colour sprite, crops both, and
writes `output/landscape/assets/<id>/`. Then every built asset is packed into its atlas.

**The game files** (`final/`): `index.json` lists the atlases, the ground file, and the shadow
opacity; `ground.json` lists the swatches (`gnd_###.png`) with their slots, every palette
ramp, and the light direction in game coordinates; each
`<atlas>.json` lists its assets with `decor`, `collision_radius`, `fade_behind`, and
`variants`, each a rectangle in the atlas with an `anchor` (the ground point) and an optional
`shadow` rectangle with its own anchor. The game paints decoration and all shadows into the
ground once, and draws the other props sorted with the characters.

Timing: about 3 seconds per variant or swatch; everything builds in about a minute.

`Model` collects plain vertex and face lists and makes each role's mesh once at the end. Do not
add shapes with bmesh operators on one growing mesh: each call costs time in proportion to the
whole mesh, and a swatch of thousands of clumps took minutes instead of seconds.
