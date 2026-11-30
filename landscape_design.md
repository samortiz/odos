# Odos Landscape Pipeline: Design

Nov 24, 2026 · @Sam

## Summary and scope

Landscape art is made by a second pipeline in `sprite_generator/`. It uses the same camera, toon lighting, outline and pixel scale as the characters. A hand-made map file combines that art into one flat world. The landscape is split into four kinds of asset: tileable **ground materials**, standard-size **props**, assembled **structures**, and vector **features** (water and roads) that are painted at load time instead of drawn as sprites.

**Decisions already made**

- **One plane.** All ground is at height 0. There are no terraces, cliffs or ramps for characters to walk on. Hills and mountains are scenery: shading on the ground, or impassable set pieces.
- **Maps written by Claude.** Claude writes and tunes each map as a text file, using a compiler that checks it and renders previews. There is no editing UI. Scatter and town helpers expand at compile time with a fixed seed. An outdoor map is at most 512×512 m, and walking off an open edge fades to the next map. An overworld map shows the whole world.
- **Exterior-only buildings.** A building is one sealed sprite with door points. A door links to a separate interior map, loaded on entry. Interiors are designed freely and can be larger than the building.
- **Square 1 m grid** for gameplay, with whole-cell footprints. The art is not tied to the grid.

**Out of scope:** height levels, enterable or cut-away buildings, a day/night cycle, destructible terrain, any map-editing UI, and seasons for now (planned later; because swatches store bands and not colours, a season can be a palette swap plus seasonal foliage variants).

## Grid and world model

The world is a flat plane in metres, projected 2:1 as in `src/iso.ts`. A square grid of 1 m cells is used only for gameplay: collision, walkability, movement cost, water depth and placement.

**Why squares, not hexes.** The camera looks along square world axes. The eight facings and `facingFor` follow those axes, and buildings, roads, docks and fields are rectangular. A hex grid would give squashed hexagons that line up with neither movement nor walls. Squares of varying sizes would make neighbour lookups, pathfinding and depth sorting harder, and footprints already cover that need.

**Footprints.** Every prop and structure declares a footprint in whole cells, anchored at its north cell (smallest x and y):

| Asset | Typical footprint |
| --- | --- |
| Grass tuft, flower, small rock | 0 (decoration, no cell) |
| Bush, boulder, stump, barrel | 1×1 |
| Tree | 1×1 trunk; the canopy is art only |
| Cottage | 5×6 |
| Hall, barn | 8×10 |
| Mountain set piece | 10×8 to 24×16 |

A footprint can mark some cells as open: a porch, a gap under a dock, or a gateway in a wall. A collision shape (circle or box in metres) can be smaller than the footprint, so a tree trunk blocks 0.6 m and not the whole cell.

**Art is free of the grid.** Ground, shorelines, roads and rivers are painted per pixel from vector shapes. A river can bend through half a cell. The grid only records what the shape means for gameplay (water depth, cost) in each cell.

## Asset kinds

Every landscape element falls into one of four kinds. Each kind is made differently and reaches the game in a different form.

| Kind | Covers | Made by | Game receives |
| --- | --- | --- | --- |
| Ground material | grass, meadow, dirt, sand, mud, peat, moss, forest floor, cobble, flagstone, gravel, riverbed, shallow water, deep water | A Blender plane covered in real geometry (blades, pebbles, setts), rendered as a swatch that tiles in the 2:1 view | One tileable swatch per material; water has 4–8 animation frames |
| Prop | grass tufts, flowers, reeds, cattails, lily pads, pebbles, rocks, boulders, bushes, trees, stumps, logs, fences, barrels, crates, wells, signposts | Parameter generators in Blender (trees, rocks, plants) plus simple hand-made models, with many seeded variants | Atlas sprites with footprint, anchor, collision, a shadow sprite, and optional sway frames |
| Structure | cottages, halls, barns, mills, towers, chapels, walls, gates, docks, piers, bridges, mountain and rock-outcrop set pieces | A 3D kit of parts that are not used alone (walls, timber framing, roofs, chimneys, pilings, rock faces), assembled from a design file | One large sprite cut into depth slices, plus footprint, door points and a shadow sprite |
| Feature | rivers, creeks, streams, lakes, ponds, swamps, marsh, roads, paths, fields, hill shading | Not made in the generator. Splines and polygons in the map file | Painted into the ground at load time; props scattered along their edges automatically |

The split follows how each thing is used. Ground and features must take any shape, so they are painted. Props repeat in large numbers, so they come in variants. Structures are unique compositions, so they are assembled in 3D and rendered whole.

## Shared look

The landscape and the characters share one render module, so a change to the camera or light changes both. The parts of `data/render.toml` that define the look (`[camera]` elevation and azimuth, `[light]` direction and `bands`, `[outline]`, `[texture]`) move to `data/look.toml`, and both pipelines read it.

- **Fixed scale, variable frame size.** Every landscape sprite keeps `pixels_per_world_unit = 54.468`. The frame size comes from the asset's footprint and height, and `ortho_scale` is calculated from the frame size, never tuned by hand. A 6 m oak is about 330 px tall; a 5×6 cottage is about 430×400 px.
- **The same reduction.** Render at 4×, reduce by majority vote per pixel, and draw the 1 px outline, as `export_rigged.py` does for characters.
- **No mirroring.** The light comes from one fixed side, so a flipped sprite is lit wrongly. Orientation variants are rendered at a different yaw: props get 3–4 yaws as free variety, and structures get two (front facing SE or SW).
- **Shadows as their own sprites.** Each prop and structure exports its cast shadow separately. The game draws every shadow in one translucent pass over the ground, so shadows fall correctly on grass, road or water, and overlapping shadows don't darken twice.
- **Contrast between layers.** Ground has no outline and a flatter, less saturated ramp. Props and structures get the outline. Characters stay the most saturated thing on screen, as the art direction asks ("grounded base, magical accent").
- **One landscape palette.** `data/landscape/palette.toml` holds the four-band ramps for every landscape material: moss and meadow greens, ochre straw, slate, limestone, peat brown, oak and pine bark, thatch, whitewash, and weathered timber. Magical places (a glowing shrine, a fey ring) use saturated accents from the same file.

## Ground materials and the compositor

Ground is painted per pixel from material swatches, as `src/terrain.ts` already paints the island from flat colours. The swatches replace the flat colours. The painting method stays.

**Swatches.** Each material is a 4×4 m patch rendered from above with the shared camera. In the 2:1 view, a 4×4 m patch repeats as a 308×154 px rectangle, so the swatch is stored as that rectangle and tiles by wrapping the pixel coordinates. The geometry is rendered as a 3×3 repeat and the centre is cropped, so edges match. The swatch stores **band indices (0–3) rather than colours**. The material's colours come from the palette at paint time, which allows:

- one grass swatch tinted as lush, dry or autumn meadow by swapping the ramp;
- hill shading by moving each pixel up or down one band;
- cloud or canopy shade by moving pixels down a band.

**Material map.** The map gives each cell a base material, and features (roads, water, swamps) override it near their shapes. At each pixel the compositor:

1. finds the world position and the materials of the nearby cells and features;
2. blends their weights with value noise so boundaries wander instead of following cell edges;
3. picks one material with the 4×4 Bayer dither already used in `terrain.ts`;
4. reads the band from that material's swatch, applies hill and shade offsets, and looks up the colour.

Materials have a **priority**. Where two meet, the higher one (grass over dirt, moss over stone) gets a ragged noise edge, and the boundary gets edge props from the scatter rules (grass fringe, fallen leaves). That hides the method better than any blend.

**Hills.** A map can add hill shapes: a polygon or ellipse with a height in metres. They build a smooth relief field that is used only for shading. Slopes facing the light move up one band and slopes facing away move down one. Walking is unaffected.

## Vector features: water, roads and swamps

Rivers, lakes, swamps and roads are shapes in the map file, so they can take any form. At load time each one becomes a **signed distance field**: for every sample point, the distance to the feature's edge, negative inside. One field per feature, sampled 4 times per metre (the resolution `map.ts` already uses for its height field), drives the painting, the gameplay cells and the scatter.

| Feature | Shape in the map | Parameters |
| --- | --- | --- |
| River, stream, creek | Polyline, smoothed as a Catmull-Rom spline | width per point (creek \~0.8 m, river 3–8 m), flow direction (point order), fordable or not |
| Lake, pond | Closed polygon | edge jitter, depth at centre, bank material (sand, mud, reeds) |
| Swamp, marsh | Closed polygon | share of standing water, mud material, how dense the reeds and dead trees are |
| Road, path | Polyline | width, material (cobble, dirt, trodden grass), ruts on or off |
| Field | Closed polygon | crop material, furrow direction |

**Painting water.** Distance from the bank sets the bands: wet bank, foam line, shallow, water, deep. A river's depth also follows distance to its centre line, so wide rivers have a deep channel and shallow edges. Where a creek joins a river or lake, the two fields are merged with a smooth minimum, so the join has no seam. Swamps are noise patches of shallow water over mud inside their polygon.

**Gameplay cells.** Each cell takes its water depth (dry, wade, swim, blocked) and its movement cost (road faster, mud and marsh slower) from the fields.

**Edge scatter.** Each feature type has scatter rules that place props along its edges: reeds and cattails on slow banks, stones on fast ones, lily pads on still water, ruts and milestones on roads, dead trees and tussocks in swamps. Real props on the edge are what stop a shape from looking procedural.

**Moving water, cheaply.** The water ground is painted once, static. Movement comes from small animated overlay sprites: flow streaks in the 8 facings, rotated to the spline's direction and drifting downstream, ripples on still water, and sparkles (the `waterSpots` idea in `terrain.ts`). This keeps baked ground chunks static and the per-frame cost to a few dozen sprites on screen.

**Crossings and shores.** Docks and bridges are structures (next sections). The map marks where they go; the loader checks that a bridge spans the river and that a dock sits on the shore.

## Props

Props are standard-size objects placed in large numbers. Each prop design is a generator plus parameters, and the build renders many seeded variants of it at several yaws. A design is a *species* ("oak", "mossy boulder"), and the game picks a variant per instance.

**Generators** (in `scripts/kit/landscape/`):

- **Trees.** A trunk and branch generator (recursive branching with taper, gravity and jitter), with foliage as clumps of displaced spheres at branch ends. Parameters set the species: oak, beech, pine, birch, willow, dead snag. Bark and leaves use the existing `[texture]` noise.
- **Rocks.** A faceted, noise-displaced solid with flattened base, optional moss cap and lichen spots. One generator covers pebble to boulder by size.
- **Plants.** Grass tufts, ferns, reeds, cattails, flowers and lily pads, built as blade or leaf cards around a centre.
- **Simple models.** Fences, barrels, crates, wells, signposts, carts and haystacks are small kit parts, like the character gear in `kit/biped/gear.py`.

**Variants.** A build renders N seeds × Y yaws per species (default 4 × 3, so 12 variants). That is enough that a forest of 200 oaks shows no obvious repeats.

**Sway.** Trees, reeds and tall grass can have a short looping sway (4–6 frames). The game offsets each instance's start frame from its position so a field doesn't move in step.

**Canopy fade.** A tree records its trunk anchor and a canopy rectangle. When a character is behind the canopy, the canopy is drawn at about 40% opacity.

**Scatter rules.** Hand-placing every tuft is not practical, so a map assigns scatter rules to areas. A rule lists species with weights, a density per 100 m², a minimum spacing (Poisson disk), the materials it may grow on, and a seed. The map compiler runs the rules with the map's seed, so builds are reproducible, and single instances can be pinned or removed in the map file.

## Structures

A structure is assembled from kit parts in 3D and rendered as one sprite. The parts (a wall panel, a roof slope, a piling) never reach the game, so they don't need to look right alone. Assembling in 3D gives correct lighting, shadows and overlap inside the building for free.

**Kits**

| Kit | Parts |
| --- | --- |
| Timber | sill, posts, braces, wattle-and-daub or plank infill, jettied upper floor, shutters, doors |
| Masonry | rubble and ashlar walls, quoins, arches, buttresses, crenellations, chimneys |
| Roofs | thatch, wooden shingle, slate, turf; gable, hip, lean-to; dormers, smoke holes |
| Waterfront | pilings, deck planks, mooring posts, ladders, bridge spans, stone piers, arches |
| Rock | ridge spine, buttress, scree apron, outcrop, snow cap, cave mouth |
| Dressing | barrels, ladders, hanging signs, lanterns, ivy, firewood stacks, laundry lines |

**A structure design** (`data/landscape/designs/str_004.toml`):

```toml
kit = "timber"
footprint = [5, 6]          # cells, x by y
facing = "se"               # front faces SE; a second yaw renders the SW version
storeys = 2
jetty = 0.4                 # upper floor overhang in metres

[roof]
shape = "gable"
material = "thatch"
pitch_deg = 50

[[openings]]
type = "door"
wall = "front"
offset = 1.5                # metres along the wall
links_to = "door"           # becomes a door point in the JSON

[[dressing]]
type = "firewood_stack"
wall = "left"
```

`extends` works as it does for characters, so a row of town houses can share one base and change only roof, colour and dressing.

**Doors and interiors.** Each `links_to` opening becomes a **door point** in the JSON: a world position on the footprint edge and the facing to walk in. The map, not the sprite, says where each door leads (an interior map id and an arrival point). Walking into a door point loads that map, so one cottage sprite can be used in many places with different interiors.

**Depth slices.** The game sorts by `x + y`, which fails for anything wider than one cell: a character beside a long hall is in front of one end and behind the other. The export cuts each structure sprite into vertical strips, one per diagonal of its footprint (a 5×6 footprint gives 10 strips). Each strip carries the depth of the cells under it and is sorted like any entity. Strips line up exactly, so the building looks whole.

**Decks.** Docks, piers and bridges split into a flat **deck layer** and **upright parts** (posts, railings, bollards). The deck is drawn with the ground, under characters. The upright parts are sliced and sorted. The deck cells are marked walkable, overriding the water under them.

**Mountains and outcrops.** On a flat world, a mountain is a large impassable set piece built from the rock kit at game scale (10–25 m tall, 10×8 to 24×16 cells), sliced like a building. A real-scale range at the map's edge is a painted backdrop drawn behind everything, with slight parallax. A cave mouth on a mountain is a door point, like a building's door.

## Changing state: doors, gates, fences, crops

Props and structures can have named **states**, and each state is rendered as its own variant: a door closed or open, a gate shut or open, a fence whole or broken, a field sown, growing or harvested. Each state carries its own collision, so an open gate is passable and a shut one is not.

**In the design file** (`data/landscape/designs/prp_031.toml`, a field gate):

```toml
default_state = "shut"

[states.shut]
open_deg = 0

[states.open]
open_deg = 95
blocks_movement = false

[transitions]
"shut>open" = 4        # frames, rendered by moving open_deg between the two states
"open>shut" = 4
```

A state sets kit parameters, so the build renders every state × yaw × seed, plus the transition frames, from the same model. States that are a different object (a broken fence) name their own parameters or parts.

**Buildings use overlay parts.** A building's door leaves and shutters are exported as small separate sprites, placed at their door point and sorted with the slice they belong to. Opening a door swaps only that overlay, so a building is not re-rendered for every combination of doors and shutters.

**In the map,** every instance that can change has a stable id and may set its starting state:

```toml
[[place]]
id = "east_gate"
asset = "prp_031"
at = [480, 210]
state = "open"
```

**At runtime,** a state change swaps the sprite (playing the transition frames if there are any), updates the gameplay cells under the footprint, and records the change in the save data as map id + instance id + state. Changes are permanent: they are never reset, and they are applied again every time the map loads.

## Maps: format, size, edges, towns and interiors

Claude writes and tunes every map as a text file; there is no editing UI. The format describes a map in large pieces (areas, features, placed objects), not as one entry per cell, so it stays readable and quick to change. A compiler checks each map, bakes its scatter, and renders preview images that Claude looks at while tuning.

**Size.** An outdoor map is at most 512×512 m: about 7 minutes' walk or 2.5 minutes' run across for the explorer. The gameplay grid at that size is 262,144 cells, which is small. The ground is not: painted in full it would be about 39,000×20,000 px, so ground is painted in chunks as needed and old chunks are dropped (see Runtime).

**World layout and exits.** A world file, `maps/world.toml`, places each outdoor map on a world grid. It also holds the features that cross map borders: a river or road is drawn once in world coordinates and each map gets its clipped part, so it carries on into the next map. Each map edge is either open (walking off it loads the neighbour map, arriving at the matching point on the shared edge) or closed.

**Painted edges.** The outer 16 m band of each map is painted scenery that blocks movement (dense forest, sea, marsh or a rock wall, chosen per edge), with gaps at exits. Its ground is thicket or scree, never walkable-looking grass, and its wandering inner edge is lined with bushes or boulders, so blocked ground always looks occupied. Beyond that band, a painted backdrop fills the screen with slight parallax.

**A map file** (`maps/vale_01.toml`):

```toml
id = "vale_01"
size = [512, 512]
world_pos = [2, 3]            # its cell in maps/world.toml
default_ground = "meadow"
seed = 4101

[edges]
north = { exit = "vale_02", border = "forest" }
east  = { border = "rock_wall" }
south = { exit = "coast_01", border = "forest" }
west  = { border = "marsh" }

[[area]]                       # ground material and scatter by region
outline = [[40, 60], [180, 52], [210, 140], [90, 170]]
ground = "forest_floor"
scatter = "oak_wood"           # rule in data/maps/scatter.toml
edge_noise = 3.0

[[road]]
points = [[256, 0], [250, 140], [300, 290], [310, 512]]
width = 3
material = "dirt"

[[place]]
asset = "str_004"              # cottage
at = [270, 120]
yaw = "se"
doors = [{ point = 0, to_map = "int_cottage_01", arrive = "front" }]

[[place]]
asset = "str_020"              # bridge where the road crosses the world river
at = [298, 290]

[[hill]]
center = [400, 100]
radius = [60, 40]
height = 12
```

**Compiler.** `npm run maps` reads `maps/*.toml` and writes `public/assets/maps/<id>.json`. It:

- checks that every asset exists, that footprints don't overlap, that nothing sits in water by mistake, and that every door and exit has a target;
- clips world features into each map and checks that exits on shared edges line up;
- runs the scatter rules with the map's seed and writes out the instances, so builds are reproducible;
- renders `output/maps/<id>_overview.png` (the whole map scaled down, with exits and doors marked) and close-up crops at game scale of places named in the file.

**Tuning loop.** Claude edits the map file, runs the compiler, looks at the overview and close-ups, and repeats. The checks catch errors; the images catch what reads badly, such as bare ground, crowded woods or a river that is too straight. Single scattered objects can be pinned with `[[place]]` or removed with `[[remove]]`.

**Towns** are areas of a map: structures, roads, fences, wells and dressing. Claude places them directly, or uses a `[[town_block]]` helper that fills a polygon with houses facing the nearest road; the compiler expands it into ordinary placed objects.

**Interiors** are separate maps in the same format, designed freely: an interior does not have to match its building's footprint and can be larger than the building outside (a cellar, a wizard's tower that is bigger inside). They use floor materials (floorboards, flagstone, rushes, packed earth) and an interior kit: walls on the two far sides only (north-west and north-east), so the near walls never hide the room, plus furniture props. Entering fades to the interior; leaving fades back to the door's arrival point outside.

**Overworld map.** The compiler also builds the overworld: each outdoor map's overview, painted small (for example 1 px per 4 m, so a 512 m map is 128 px) and placed on the world grid, with markers for towns, landmarks and exits. It uses the same palette as the maps, so it matches them. For now the overworld is only for viewing, with no fast travel.

## Runtime

The game does the expensive work once when a map loads, and each frame only draws cached pieces in a fixed order.

&#91;embedded content: asset and map flow · two build paths, one load\]

Assets are built in `sprite_generator/` and maps are compiled from Claude's map files; the game combines them only when a map loads.

**At load time**

1. Read the map JSON and the landscape atlases it names.
2. Fill the gameplay grid: walkable, water depth, movement cost, occupied cells. At 512×512 m this is 262,144 cells, done once.
3. Index feature segments and polygons by chunk, so distance fields are evaluated per chunk, not stored for the whole map.
4. Paint the chunks around the player: screen-space tiles of 512×512 px (1 MB each), plus a ring just outside the view. Chunks far behind are dropped from a fixed-size cache (96 chunks). A pool of background workers paints them: each job carries only the field samples under its chunk, so the cost does not grow with the map.

**Each frame, in order**

1. Backdrop (distant mountains), with slight parallax.
2. Ground chunks in view.
3. Deck layers (docks, bridges).
4. Water overlays (flow streaks, ripples, sparkles).
5. Shadow pass: every shadow sprite in view, into one buffer, drawn once at fixed opacity.
6. Sorted pass: props, structure slices and characters, ordered by `x + y`, as `game.ts` does now.
7. Faded canopies over characters behind them.

**Cost.** Ground chunks are static once painted, so the per-frame cost is the sorted pass. Objects are culled with one bucket per chunk. Decorative scatter with no collision (tufts, flowers) is painted into the ground chunks rather than sorted, which matters on a 512 m map with hundreds of thousands of tufts.

**Changing maps.** Walking into an open edge or a door fades out, loads the next map, paints the chunks around the arrival point, and fades in. The previous outdoor map's JSON stays cached so going back is quick.

## The pipeline in `sprite_generator/`

The landscape pipeline works like the character pipeline: one record file, design files, the states `design → build → done`, and finished files copied to the game.

```text
data/look.toml                   camera, light, bands, outline, texture (shared with characters)
data/landscape.toml              every landscape asset and its state
data/landscape/palette.toml      material ramps
data/landscape/designs/*.toml    one design per asset; extends works as for characters
scripts/kit/landscape/
  ground.py      tileable swatches: grass, dirt, sand, cobble, water frames
  flora.py       trees, bushes, grass, reeds, flowers
  rocks.py       pebbles to boulders; rock-kit pieces for outcrops and mountains
  timber.py  masonry.py  roofs.py  waterfront.py  interior.py
  dressing.py    barrels, signs, lanterns, ivy, firewood
scripts/landscape_pipeline.py    status | run | validate
output/landscape/final/          atlases + JSON  →  public/assets/landscape/
output/landscape/review/<id>/    contact sheets and a test scene for checking
```

**Record entries** use prefixes by kind: `gnd_` ground, `prp_` prop, `str_` structure.

```toml
[landscape.prp_003]
name = "Oak"
state = "design"
prompt = "Broad old oak, thick leaning trunk, dark furrowed bark, rounded clumped canopy"
seeds = 4
yaws = [0, 120, 240]
sway = true
atlas = "flora"                  # which atlas sheet it packs into
last_result = ""
```

**JSON per asset** (inside its atlas's JSON): `kind`, `footprint`, `open_cells`, `collision`, `anchor`, `pixels_per_world_unit`, `variants` (one rectangle per seed and yaw, plus its shadow rectangle), `frames` for sway or water, `slices` for structures, `door_points`, `canopy` for trees, and `tags` (`blocks_movement`, `material`, biome). As with characters, the game reads positions from the JSON and hard-codes none.

**Atlases** group assets that load together (`flora`, `rocks`, `village`, `waterfront`, `ground`), so a map loads only the sheets it uses.

**Review output.** Each build writes a contact sheet of all variants and renders a small test scene (the asset on grass with a character beside it for scale) to `review/`, like the character GIFs.

## Plan and open questions

The order puts a visible result first and proves that landscape and characters look like one game before the larger systems are built.

1. **Shared look and first props.** Move the shared settings to `data/look.toml`. Build the prop pipeline with rocks, grass tufts and two tree species. Add prop drawing, the shadow pass and scatter to the current island. Done when a character walks through a scattered wood and nothing looks out of place.
2. **Ground materials.** Swatch renders, the band-index compositor, chunked ground, hill shading. Done when `terrain.ts` paints grass, dirt and sand from swatches.
3. **Map format.** The map file, the compiler with preview images, chunk streaming, the world file and edge exits. Roads and paths as the first features. Done when two neighbouring maps exist, a road and a river cross their shared edge, walking off that edge fades to the other map, and the overworld shows both. Done: the compiler runs the game's own code in headless Chrome, edges are named nw/se/ne/sw by where they appear on screen, and ground chunks are painted by a pool of background workers.
4. **Water.** Rivers, creeks, lakes and swamps with distance fields, edge scatter and water overlays. Then docks and bridges with deck layers. Done: depth and current fields, smooth joins, fordable rivers and wading, swamps, edge scatter rules, code-drawn overlays (streaks, ripples, glints), and docks and bridges laid from a waterfront kit (deck sections, railings, pilings) along x or y. Not done: flow streak *sprites* (they are drawn in code) and road edge scatter (ruts, milestones), which need assets.
5. **Structures.** Timber, masonry and roof kits, depth slices, door points, asset states (doors, gates, shutters) and saving them. A first village map. Done: a `building` generator (timber, masonry or mixed walls; gable or hip roofs of thatch, shingle or slate; jetties, chimneys, doors, windows and shutters, dressing), four buildings, fences, a well, and a field gate with shut and open states that the player clicks to change, saved per map in `localStorage`. The game cuts structures into depth slices. Millbrook (`vale_03`) is the first village. Later: buildings also face straight south (yaw 315, the footprint turned 45 degrees, drawn as one slice since its walls then lie square to the screen), roads get wheel ruts and milestones. Not done: door and shutter overlay sprites (a building's door is painted shut and does not open), transition frames between states, and the `[[town_block]]` helper.
6. **Interiors.** The interior kit, furniture props, map transitions through doors. Done: plank and flagstone floors, plaster, stone and cave wall sections laid along an interior's far sides, nine furniture pieces, and doors both ways (an interior names the place its way out returns to). Three interiors: a cottage, the Millbrook Arms, and a cave.
7. **Mountains.** The rock kit, mountain set pieces, cave doors, painted edge bands and backdrops. Done: a `mountain` generator (craggy cone peaks, snow on gentle upper slopes, scree, an optional cave mouth with a door point), a mountain, a cave mountain and outcrops, and a `mountains` edge border that fills its band and lines the far side with mountains. Not done: parallax on the backdrop (its mountains are ordinary props beyond the edge).

**Open questions**

Decided on 2026-11-24: 512×512 m maps, a fade between maps, asset states as variants with permanent changes, a view-only overworld map, two maps to start, interiors designed freely, and seasons later. No questions remain open.
