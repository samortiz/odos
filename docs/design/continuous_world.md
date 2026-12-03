# Continuous world: design

Status: proposal. Nothing here is built yet.

This document designs **option D**: replacing the island's separate outdoor maps, joined by
fades at their edges, with one continuous world. The player, the party, creatures and named
people walk across map edges with no load and no fade. The maps stay as they are on disk:
the authored 160 m squares become *regions* of the world, streamed in and out around the
player. Interiors stay as separate places reached through doors.

---

## 1. Goals and non-goals

**Goals**

1. **No seams to see.** Ground, water, roads, trees and buildings carry across a region edge
   with no line, no colour step and no texture jump, at every zoom.
2. **No seams to feel.** Walking, riding, swimming, pathfinding, combat, arrows and spells
   work across an edge exactly as they do inside one region. No fade, no load pause, no
   repositioning.
3. **Creatures and people cross too.** A wolf chasing the player follows them over the edge.
   A party member keeps walking beside them. Named people really walk their routes between
   neighbouring regions instead of vanishing at one edge and reappearing at another.
4. **No hitches.** The frame rate holds while regions stream. No single frame does more
   than a few milliseconds of streaming work on the main thread.
5. **Keep the content pipeline.** Maps are still authored as TOML squares in `maps/`, compiled
   by `npm run maps`, and checked through the previews. The brick layout, the 160 m size, the
   edge-agreement rules in `maps/MAPMAKING.md` and the `"<map>/<spot>"` spot names all stay.
6. **Keep saves.** Existing saves load and are converted.

**Non-goals**

- **Interiors join the world.** Rooms stay separate places entered through doors (section 9).
- **The whole island stays simulated.** Only regions near the player run the full simulation.
  Further away, the game keeps cheap records, as it does today (section 7).
- **Map size or shape changes.** Regions keep the brick layout and 160 m size, and the rule
  that no more than three maps meet at a point.
- **New gameplay.** This is engine work. The game should play the same, minus the seams.

---

## 2. How it works today

These are the parts of the current code that assume there is one current map. Each has to
change.

| Area | Where | What assumes one map |
|---|---|---|
| Current map | `Game.map: GameMap`, `Game.terrain`, `Game.props`, `Game.placed`, `Game.plants`, `Game.bushes` | Exactly one built map at a time. There are about 105 uses of `this.map` in `src/game.ts`. |
| Coordinates | Everywhere | Positions are metres from the current map's (0, 0) corner. World coordinates exist only in `world.json` (`origin`), and are used only by `checkExit`, the overworld (M) and quest marks. |
| Loading | `Game.loadMap`, `fetchMap`, `prefetchNeighbours`, `kept` (the cached outdoor map) | Builds one map, drops everything else, and respawns all creatures and people. |
| Crossing an edge | `GameMap.exitAt`, `Game.checkExit`, `changeMap`, `transition` | Walking out of the map triggers a fade to the neighbour, with the position carried across by `origin` and `ARRIVE_INSET`. |
| Map grid | `buildFields` (`src/mapdata.ts`), `Fields`, `RES = 4` samples per metre | One field set per map, `n = size * RES + 1` samples a side. Material, road and water ids are indexes into *that map's* own lists. |
| Walking and pathfinding | `GameMap.isWalkable`, `isClear`, `lineClear`, `findPath`, `tileAt`, `blockersIn`, `nearestClear` | Bounded by the map. `findPath` allocates an `n * n` scratch grid on every search. A swimmer may never pass the map's edge. |
| Ground painting | `Terrain` (`src/terrain.ts`), `Painter` (`src/paint.ts`), `PaintSetup`, `paint.worker.ts` | One painter setup per map (`pool.setup`, `gen`). Chunks are laid out on a grid anchored to that map's canvas origin. Noise is seeded by `map.seed`. Outside the map is painted flat (`BEYOND`). |
| Shadows and decoration | `Terrain.bakeProps`, `buckets` | Only the map's own props are baked into its chunks. |
| Creatures | `spawnNpcs`, `respawnNpcs`, `noteWild`, `People.wild[mapId]`, `unborn` | Spawned when the map loads, noted and dropped when it is left. Brains (`src/ai.ts`) are passed one `GameMap`. |
| Named people | `placePeople`, `keepDays`, `spawnPerson`, `wayOut` (`src/schedule.ts`) | Someone whose day takes them to another map walks to the way out and is removed. They are spawned at the matching way in when the player is in the map they go to. |
| Party | `spawnParty`, `party.member(...).hp` | Rebuilt at the player's side on every map load, with HP carried across by hand. |
| Saved state | `Game.saved[mapId][propId]` (prop states), `Chests` (by map and chest id), `People.foraged[mapId][propIndex]`, `People.wild[mapId][slot]` | Keyed by map id with map-local data. That is fine and can stay (section 10). |
| Save files | `Snapshot` (`map`, `pos`) | The position is local to `map`. |
| Night lights | `litDoors` | Worked out per map on load. |
| Overworld travel | `overworldPick` and the click in the update loop | Travels by loading a map. |

What already works in our favour:

- **Edges already agree.** `MAPMAKING.md` requires every area, wood, coast, lake, swamp, river
  and road that crosses an edge to continue across it, and inner edges are open all the way
  along. Only the rim of the world has a border band.
- **Origins are whole multiples of 80 m** (the brick offset is half a map). A 1 m path tile and
  a quarter-metre field sample in one region line up exactly with those in the next.
- **The world is small.** 44 outdoor regions cover 1,280 m × 1,440 m (x from -480 to 800,
  y from -800 to 640). World metres fit in a 32-bit float with millimetre precision, so
  plain world coordinates are safe everywhere.
- **Streaming pieces already exist.** There is prefetching, a kept-map cache, a worker pool
  for painting, and lazy chunk painting.

Measured costs to plan around (headless Chrome on the dev server, after the two load fixes):

| Step | Cost per region |
|---|---|
| Fetching the JSON | 5–20 ms (about 270–470 KB) |
| `buildFields` | 0.14–0.55 s on the main thread today |
| `placeProps` | about 5 ms |
| Painting ground chunks | in workers, about 1 MB of canvas per 512 px chunk |
| `bakeProps` (decoration and shadows) | up to about 0.45 s per first view on the main thread |
| Recolouring townsfolk looks | 40–70 ms each, on the main thread |
| Field memory | about 12 MB (641² samples × 29 bytes) |

---

## 3. Core idea

Three layers:

1. **Regions:** the compiled maps, unchanged on disk. Each keeps its own id, local
   coordinates, props, spots, spawns and saved state. A region is *data*.
2. **The world:** one object that answers every spatial question in **world metres** by
   handing it to the region (or regions) under the point. It also loads and drops regions
   around the player. This replaces `Game.map` as what the rest of the game talks to.
3. **Entities in world coordinates:** the player, party, creatures, people, arrows, bolts,
   piles and the camera all live in world metres and never change coordinates. Region-local
   coordinates exist only inside the world layer and the saved-state records.

```
            +-------------------- World --------------------+
 game.ts -> | isWalkable / isClear / lineClear / findPath   |
 ai.ts      | waterAt / depthAt / speedAt / blockersIn ...  |
            | regionAt(x, y)  ->  Region (local = w - origin)|
            | streaming: Cold/Fetched/Built/Placed/Live     |
            +------+-------------+-------------+------------+
                   |             |             |
                Region A      Region B      Region C     (each: CompiledMap,
                (GameMap,     (GameMap,     (GameMap,     GameMap over its
                 props, ...)   props, ...)   props, ...)   fields, props)
                   \_____________|_____________/
                          WorldTerrain
                  (one global chunk grid, painted from
                   whichever regions cover each chunk)
```

---

## 4. Coordinates and finding the region

### 4.1 Conventions

- **World metres** `(wx, wy)`, the system `world.json` already uses for `origin`. The iso
  projection (`worldToScreen` in `src/iso.ts`) is the same, and screen space is just
  `worldToScreen(wx, wy)` with no map origin.
- **Region-local metres** `(lx, ly) = (wx - origin.x, wy - origin.y)`, used inside a region's
  `GameMap`, its `Fields` and its saved data.
- The **edge rule:** a world point on a shared edge belongs to the region where it is
  `0 <= l < size` (half-open). Both regions hold the samples on the shared line, because
  `n = size * RES + 1`. Reads take the owner's copy, and the build checks that both agree
  (section 11.2).

### 4.2 Looking up the region at a point

The brick layout is a column grid:
- Each column is 160 m wide in x.
- Odd columns are shifted 80 m toward -y.

Build a lookup once from `world.json`:

```ts
// key: column index; value: regions in that column sorted by origin y
const columns = new Map<number, { y0: number; id: string }[]>();
const col = Math.floor((wx - X0) / SIZE);              // X0 = min origin x
const list = columns.get(col);                          // binary search on y0 <= wy < y0 + SIZE
```

This takes a few nanoseconds per lookup and needs no assumption about which column parity
is shifted. It is the only place the layout is known. A hot loop (pathfinding, painting a
window) looks the region up once per tile row, or caches the last region and reuses it
while the point stays inside it.

### 4.3 What stays local

Region-local coordinates remain in:
- compiled map files;
- `People.foraged[region][propIndex]`, `People.wild[region][slot]`, `Game.saved[region][propId]`
  and `Chests` (they key by id or index, not by position);
- the spots in `world.json` `places` (converted to world coordinates when read).

Every other position is world.

---

## 5. The World object

### 5.1 Interface

`World` (a new file, `src/world.ts`) offers the query surface `GameMap` offers today, in world
metres, so most call sites change only in what they call:

```ts
class World {
  regionAt(wx: number, wy: number): Region | null;      // null: outside the island
  contains(wx, wy): boolean;                            // inside any loaded region
  waterAt / depthAt / watersAt / onDeck / speedAt(wx, wy);
  isWalkable(wx, wy, band?, swim?): boolean;
  isClear(wx, wy, r, band?, swim?): boolean;            // reads blockers across seams (5.3)
  lineClear(a: Vec2, b: Vec2, r, swim?): boolean;        // steps across regions
  blocksArrow(wx, wy): boolean;
  nearestClear(p: Vec2, r): Vec2;
  findPath(from, to, radius, swim?): Vec2[] | null;      // section 6
  inBand(wx, wy): boolean;                              // only at the island's rim now
  doorAt(p: Vec2): Door | null;                         // doors of every live region, in world coords
}

class Region {
  id: string; origin: Vec2; size: number;
  data: CompiledMap; map: GameMap;                      // GameMap stays region-local
  props: Prop[];                                        // positions in world metres (5.4)
  state: "cold" | "fetched" | "built" | "placed" | "live";
  creatures: Npc[];                                     // owned by this region (7.2)
}
```

`GameMap` stays almost as it is, a region-local engine. `World` translates coordinates and
dispatches calls to it. Keeping `GameMap` local keeps the tested walkability code untouched,
lets the compiler keep using it to check maps, and limits the change to a translation layer.

### 5.2 Unloaded ground

A query on a point in a region that isn't placed (it is still streaming, or it is outside
the island) answers **not walkable** and **deep water** for swimmers. The streaming radius
(section 8) guarantees this never happens within reach of a live entity, so it is a safety
net, not a rule anyone meets.

### 5.3 Blockers across a seam

A blocker is a tree trunk circle, a fence box or a building box. One placed near an edge can
reach over it. Today `block(map, prop)` only marks the owner region's grid.

**Design:** when a region is placed, every blocker whose bounds cross the edge is also
registered, translated, in the neighbour's `GameMap`. This happens if the neighbour is
placed; otherwise it is queued until the neighbour is placed. When the neighbour is
dropped, the registrations are dropped with it. `GameMap.addObstacle` and the related
functions already support adding and removing blockers, and the count per cell already
handles overlaps.

Blockers that cross edges are rare. The compiler reports them (section 11.2), which also
catches buildings placed across an edge by mistake.

### 5.4 Props in world coordinates

`placeProps` keeps building props from region-local data. The region then stores each prop's
world position (`pos + origin`) for drawing, picking and distance checks, and keeps its
local index for saved state. `setState` takes the region, so gates and chests update the
right `GameMap`.

Standing props are held per region in a coarse spatial index: buckets of 16 m × 16 m by
world position. `visibleProps` (`src/game.ts`) then walks only the buckets under the view
across the live regions, not every prop in every region.

---

## 6. Pathfinding across regions

`GameMap.search` is A* on 1 m tiles, bounded by the map. It allocates `n * n` scratch arrays
on every call.

**Design:** a **world search** with a bounded window.

- The search runs on world tiles `(tx, ty)` (integers, because origins are integers). Each
  tile resolves to `region.tileAt(tx - ox, ty - oy)`, with the last region cached.
- The scratch arrays (`room`, costs, parents) cover only a **search window**: the bounding
  box of `from` and `to`, grown by a margin (32 m), and capped at 256 m × 256 m. They are
  pooled and reused, not allocated per search. This is also a speed-up over today's
  per-search `n * n` allocation, about 0.4 MB.
- A target outside the window cap, or in a region that isn't placed, gets a path to the
  nearest reachable point toward it. The brain asks again on arrival. Creatures already
  re-plan, so this needs no new behaviour.
- `lineClear` and the swimmer rule step across regions the same way. The rule that a swimmer
  can never pass the map's edge becomes never passing the *island's* edge.

**Long journeys** (named people's routes between distant regions) don't search tiles across
the island. They follow the region graph (`wayOut` in `src/schedule.ts`, already a
breadth-first search over `world.json` links) to the next way out, then search tiles within
the window to reach it. This is the same two-level idea as today, with the edge crossing
made physical.

---

## 7. Simulation: who runs where

### 7.1 Three tiers

| Tier | Where | What runs |
|---|---|---|
| **Live** | Regions within the live radius of the player (section 8) | Full AI, animation, physics, combat, schedules, spawns and respawns. |
| **Placed** | Loaded regions outside the live radius | Nothing ticks, but entities remain, frozen, so a region briefly left keeps its state exactly. |
| **Cold** | Everywhere else | Records only, as today: `People.wild`, `foraged`, prop states, chests, and named people's days worked out from the clock. |

Today the whole game is one region that is either live or cold. The three tiers generalise
that with hysteresis, so walking back and forth along an edge never thrashes regions
between states.

### 7.2 Creatures

- **Home region:** each creature spawned from a region's `[[spawn]]` keeps its `slot`
  (`"<region>/<spawn>.<i>"`, already the identity used for townsfolk) and its home region,
  even after it leaves it.
- **Spawning** happens when a region becomes live, not when the player arrives in it. The
  existing rule in `respawnNpcs` against popping in within 14 m of the player applies to
  first spawns as well. A region that goes live while the player stands near it spawns
  those creatures out of sight. Because regions go live ahead of the player (section 8),
  most creatures are already in place before they can be seen.
- **Crossing:** brains (`AnimalBrain`, monster brains and `CompanionBrain` in `src/ai.ts`)
  take the `World` instead of a `GameMap`. Their homes, dens, roam goals and paths are in
  world metres. Wander and leash ranges keep a creature near its home, so ordinary wildlife
  rarely crosses. Pursuit (`hunts`, packs chasing the player) crosses naturally.
- **Dropping:** when the home region goes cold, its creatures are noted with `noteWild`
  (region-keyed, unchanged) and removed, wherever they stand. A creature standing in a live
  region when its home goes cold is kept until it is out of the player's sight, then noted
  and removed. That way nothing vanishes on screen.
- **Packs** (`namedPacks`, `Pack`) are keyed by region and pack name, so two regions' packs
  never merge.

### 7.3 Named people

Today someone whose stop changes to another map walks to the way out and is removed. They
appear at the way in when the player is in the destination map.

**Design:** people are entities of the **world**, not of a region.

- **Live:** in a live region, a person walks their real route. They use the region graph
  for the next way and the tile search within the window (section 6), so the player can
  follow someone from Aldermouth into the fields. Doors to interiors work as today: the
  person walks to the door and passes into the interior's record.
- **Cold:** with no live region near them, a person is a record: their current stop, where
  they set off from, and when. When a region along their route goes live, their position is
  worked out by **interpolating along their route** by the time elapsed, at their walking
  speed (`move_speed_world_units_per_s`), and they are placed there walking. Someone who
  left the forge 40 seconds ago is found 40 seconds down the road, not at the forge or at
  the edge.
- The `"<map>/<spot>"` stops, `stopNow`, `stopAndPrior` and the conversation conditions
  `at` and `hour` don't change.

### 7.4 Party

Members are world entities that follow the player, and they cross edges with them. The HP
carried across in `loadMap` goes away for outdoor travel. It stays for doors to interiors
(section 9).

### 7.5 Projectiles, piles and effects

Arrows, bolts, spell effects, dropped piles and carcasses live in world metres.
- **Piles** are owned by the region they lie in. They are cleared when it goes cold, which
  matches today's behaviour of clearing them on map change.
- **Arrows and bolts** test `World.blocksArrow`, so a shot across an edge works.

### 7.6 Time-driven systems

`regrow` (every 2 s), `keepDays`, `respawnNpcs` and the night lights (`litDoors`) run
**per live region**, using each region's own records. `People.clock` stays global.

---

## 8. Streaming

### 8.1 Region states

```
 cold --fetch--> fetched --build (worker)--> built --place (main, sliced)--> placed --go live--> live
   ^                                                                         |
   +------------------------------- drop (LRU, hysteresis) -----------------+
```

| State | Holds | Made by | Cost |
|---|---|---|---|
| fetched | the JSON text | `fetchMap` (exists) | network; 270–470 KB |
| built | `Fields` (typed arrays), `CompiledMap` | **a worker**: parse and `buildFields`, arrays transferred, not copied | 0.14–0.55 s of worker time; none on the main thread |
| placed | `GameMap`, props, blockers (including those crossing seams), the spatial index, the setup for painting its ground | main thread, **time-sliced**: at most about 4 ms per frame | `placeProps` is about 5 ms, so one or two frames |
| live | creatures, people and ticking systems | main thread | spawning, with sprite sheets loaded ahead |

### 8.2 Radii

All three radii are measured from the player to the region's nearest edge:

- **Live radius: 40 m.** This is beyond what the widest zoom (0.75) shows past an edge, about
  25 m, plus room for creatures to settle before they come into view.
- **Placed radius: 80 m.** The region is ready to go live long before the player reaches it.
  At running speed this is many seconds of warning.
- **Built radius: 120 m.** The worker build finishes before placing is needed.
- **Hysteresis:** a region is dropped from a state only at 1.5 times the radius that raised
  it.

With the brick layout, the player near a corner touches three regions. Inside the placed
radius there are typically four to six regions; at most about seven are built.

### 8.3 Memory budget

| Item | Each | Typical count | Total |
|---|---|---|---|
| Fields | about 12 MB | 5–7 built | 60–85 MB |
| Props and blockers | a few MB | 4–6 placed | about 15 MB |
| Ground chunks | 1 MB | one shared LRU across the world (`MAX_CHUNKS = 240`) | at most 240 MB, as today |
| JSON text | about 0.4 MB | kept for fetched regions | small |

This is roughly the memory of today's single map plus 60–100 MB. If that is too much, the
**fields can be stored more compactly**:
- `flowX` and `flowY` can be `Int8` (they are a unit direction times the flow);
- `depth` can be `Uint8` in centimetres, up to 2.55 m;
- the `relief` and `shade` arrays can be kept only for placed regions.

Together that roughly halves the field memory.

### 8.4 Ordering and priorities

The streamer runs once per frame with a budget. It fetches in parallel, builds in the worker
pool by distance, and places by nearest first. A region the player walks toward jumps the
queue. Sprite sheets for a region's spawns are requested when the region is built, as
`prefetchNeighbours` does today, so sheets are ready by the time it goes live.

### 8.5 Teleports

Overworld travel (M), loading a save, a new game and respawning after death all teleport.
A teleport:
- fades out;
- drops regions that are now far;
- streams in the destination's placed radius, waiting only for the region under the player
  and the ground on screen;
- fades in.

This is the only remaining load screen outdoors, and it is the same fade as today.

---

## 9. Interiors

Interiors stay separate places, entered and left through doors:

- Entering suspends the world. Live regions drop to placed and are kept, the way the `kept`
  mechanism keeps one map today. The interior loads as its own small `World` with one
  region and no streaming.
- Leaving resumes the suspended world exactly as it was. Creatures stay where they stood,
  and time catches up in one step: `regrow`, `respawnNpcs` and people's days run for the
  elapsed clock.
- Rooms reached from rooms (the Arms and its chambers) swap interiors while the outdoor
  world stays suspended.
- Today's `kept` cache becomes this suspension and is removed.

---

## 10. Saved data and save files

### 10.1 Records stay keyed by region

`saved[region][propId]`, `Chests`, `foraged[region][index]` and `wild[region][slot]` don't
change. Their keys are ids and indexes, which streaming doesn't affect. Code that reads them
passes the prop's region instead of `this.map.data.id`. There are about 15 such places in
`src/game.ts` (chests, beds, foraging, wildlife and the almanac's "where").

### 10.2 Snapshot

```ts
interface Snapshot {
  version: number;            // bumped
  map: string;                // the region (or interior) the player is in: kept for the save list
  pos: Vec2;                  // world metres outdoors; interior-local in an interior
  world?: { region: string; pos: Vec2 };  // in an interior: where the world resumes
  ...
}
```

**Migration:** a save older than the new version with an outdoor `map` gets
`pos += world.maps[map].origin`. An interior save keeps its local position and gets `world`
from the door it was entered by. The door's outdoor arrival point, in that outdoor region's
coordinates, is already in the compiled data.

### 10.3 Where the player is

`whereNow()` (`src/game.ts`, used by the save list and the journal) reports the region under
the player, and its `areaOf`, from world coordinates.

---

## 11. Content pipeline

### 11.1 What stays the same

- TOML maps, `npm run maps`, the previews, `world.toml`, the brick layout and all of
  `MAPMAKING.md`'s authoring rules.
- Edge `gaps` and `neighbours` stay in the data. Inner edges are open everywhere, so `exitAt`
  and `checkExit` are no longer used outdoors. The **rim of the world** keeps its `border`
  band, and `inBand` and the border paint go on working for it.

### 11.2 New compiler checks

Seams used to be hidden by the fade. Now every mismatch shows, so the compiler checks each
shared edge between neighbouring regions:

1. **Field agreement.** It builds both regions' fields, samples the shared line, and reports
   every place where any of these differ by more than a small tolerance: ground material
   (by name), road, water distance or depth, or `waterId` kind (river, lake or swamp, by
   name).
   - **Relief** (`fbm` with `m.seed + 5`) and **hills** are where neighbours disagree today.
     Relief and the ground noise become world-seeded (11.3), which removes that source by
     construction.
   - Hills near an edge are reported so they can be authored in both maps, like any area
     that reaches an edge.
2. **Blockers crossing the edge** (section 5.3): reported, with their names.
3. **Prop density at the seam.** Each map scatters plants and stones up to its own edge, so a
   strip along the seam can be denser or sparser than either side. The check compares a
   band about 4 m wide on each side and reports large differences. See 11.3 for the fix.
4. **Doors and spots** within a metre of an edge are reported. A door on a seam is ambiguous.

These checks join the existing per-map output, and the seams show in a **seam preview**: a
stitched close-up of every shared edge at full resolution in `output/maps/seams/`, produced
like today's close-ups.

### 11.3 Making the noise seamless

- **World-seeded noise.** Every noise used for painting or fields is read at **world
  coordinates with one world seed**: the relief, the ground patches in `paint.ts`, the swamp
  pools (`fbm(x / 7, y / 7, m.seed + 31)`), and the shore jitter where it touches an edge
  (`smoothClosed` with `seed`). Each region is then a window onto one landscape.
  This changes how every map looks slightly, so each map's previews are checked once after
  the switch.
- **Texture tiling in screen space.** The ground swatches tile in *world* screen space
  (`worldToScreen(world)`), not each map's canvas, so the pattern's phase is continuous.
- **Scatter at seams.** The scatter rules (`tools/compile.ts`) place props with a
  world-coordinate random stream. A cell on the seam is filled by the region that owns it
  under the half-open rule, so no strip is filled twice or left empty.

---

## 12. Rendering

### 12.1 One terrain for the world

Drawing each region's `Terrain` separately, cut to its diamond, works for option C, but it
leaves a seam where the chunk edges round differently. That's because the half-width of a
tile on screen, `HALF_W`, is about 38.51 px, so region origins fall on fractional pixels.
For true seamlessness, the ground has **one chunk grid in world screen space**:

- **Global chunks.** `WorldTerrain` keys chunks by `(col, row)` of 512 px in world screen
  space. A chunk is the same picture whichever region the player is in, and the LRU and the
  `MAX_CHUNKS` budget are shared.
- **Windows taken from several regions.** `Terrain.window(c, r)` already copies the field
  samples under a chunk into a `FieldWindow`. The world version fills the window
  sample by sample from whichever placed region owns each sample (by world position),
  translating ids as below. A chunk across a seam is then painted from both regions' data
  in one pass, with no seam to hide.
- **A world palette.** Each region's `ground` and `road` values index its own `materials`
  list, and `waterId` indexes its own rivers, lakes and swamps. Placing a region remaps
  these into world tables:
  - materials by name, into a world material list;
  - water ids into world-unique feature ids, with their banks in the world `PaintSetup`.

  The paint workers get one world `PaintSetup`, extended as regions are placed (a message
  carrying only the new entries). The `gen` stays per world, not per region. `waterId` grows
  from `Uint8` to `Uint16`, because the island has 387 water features in all (at most 11 in
  one map), more than a `Uint8` can number.
- **Outside the island** stays `BEYOND`.
- **Hill shade** (`hillShade`) is worked out per window from relief, not per map, so it is
  continuous too. The window already carries a `WINDOW_PAD` margin, which is enough for the
  slope.

### 12.2 Decoration and shadows

`bakeProps` bakes the decoration and shadows of every placed region's props whose bounds
reach the chunk, through the per-chunk buckets, now keyed by global chunk. A tree in region
A casts its shadow into region B's ground.

Moving this work into the paint workers (with `ImageBitmap` atlases and `OffscreenCanvas`)
is worth doing before or alongside this design. It is the largest main-thread cost in
painting today, and streaming makes it more frequent.

### 12.3 Standing props, people and creatures

The depth-sorted draw (`render`, `visibleProps`) gathers from every placed region's spatial
index and every world entity, in world screen space. The sort key (`x + y` in world metres)
is the same everywhere, so nothing changes in how sorting works.

### 12.4 Night, weather and fog

Lit doors and other lights are collected from every live region. The darkening of distant
ground, if any is added later, is in world space.

---

## 13. Performance targets

| Measure | Target |
|---|---|
| Main-thread streaming work | at most 4 ms in any frame, and on average under 1 ms while walking |
| Crossing an edge | no frame over 20 ms, and no fade |
| Regions built ahead | the next region is built before the player is within 80 m of it, at running speed, on a 4-core machine |
| Path search | at most 2 ms per search in a 256 m window, using the pooled arrays |
| Memory | at most about 100 MB more than the current single map |

These are checked with the headless-Chrome profiling script used for the load work so far:
a CPU profile and per-function self time. A new scripted walk crosses several regions at
running speed and records the longest frame and the streaming time per frame.

---

## 14. Phases

Each phase leaves the game working and shippable.

| Phase | Work | Visible result | Estimate |
|---|---|---|---|
| **0. Prerequisites** | (a) `buildFields` in a worker, arrays transferred. (b) Decoration and shadow baking in the workers. (c) Pooled pathfinding scratch arrays. | Faster loads. No change in behaviour. | 3–5 days |
| **1. World layer, one region** | Add `World` and `Region`. Route every `this.map` spatial query in `game.ts` and `ai.ts` through `World`. Positions are still in the current region's coordinates, with the origin taken as (0, 0). | Nothing visible. This is the large mechanical change, done with no behaviour change. | 4–6 days |
| **2. World coordinates** | Put every entity, the camera and the props in world metres. Convert at the region boundary. Migrate saves (version bump). | Nothing visible. Saves convert. | 3–4 days |
| **3. World-seeded noise and the world palette** | The noise in 11.3, materials and water ids remapped (12.1), the compiler's seam checks and seam previews. Fix the seams the checks report in `maps/`. | Maps look very slightly different. Seams are reported and fixed. | 4–6 days, plus map fixes |
| **4. Streaming and world terrain** | Region states, radii and the streamer (8). `WorldTerrain` on a global chunk grid (12.1–12.2). Draw props from all placed regions. Blockers across seams (5.3). | Neighbouring regions show past the edge, seamlessly. Crossing is still a fade, now very quick. | 6–8 days |
| **5. Walking across edges** | Remove the outdoor `checkExit` and fade. World pathfinding (6). Teleports (8.5). The party crosses with the player. Interiors suspend the world (9). | **Seamless crossing for the player and party.** | 4–6 days |
| **6. Creatures across regions** | Tiers (7.1), region-owned spawns, going live and cold, creatures crossing, packs. | Creatures chase across edges. Regions come alive before they are seen. | 4–6 days |
| **7. People's days across regions** | People as world entities, real walking routes when live, interpolation when cold (7.3). | People can be followed between regions. | 3–5 days |
| **8. Clean-up** | Remove `exitAt` for outdoor maps, `ARRIVE_INSET` and the per-map `kept`. Update `README.md`, `CLAUDE.md` and `maps/MAPMAKING.md` (edges, seams, the new checks). | Docs current. | 1–2 days |

**Total: about 6–9 weeks.**

Phases 0–4 also deliver option C (neighbours shown across the edge) along the way. Stopping
after phase 5 gives a seamless world for the player, with creatures and people still
handled per region. That is a reasonable place to pause and judge whether phases 6–7 are
worth their cost.

---

## 15. Risks and open questions

1. **Seams that authoring left behind.** The fade hid small disagreements, and now every one
   shows. The compiler checks (11.2) find them, but fixing them is map work across all
   44 regions. *Mitigation:* do phase 3 before phase 4, and keep the seam preview in the map
   checklist in `MAPMAKING.md`.
2. **The change to `game.ts`.** About 105 uses of `this.map` across 6,000 lines, plus the
   brains. *Mitigation:* phase 1 is purely mechanical. It changes what the code calls, not
   what it does, and it is checked by playing through the existing maps and comparing
   screenshots (`tools/screenshot.mjs`) before and after.
3. **Main-thread spikes while streaming.** Placing props, recolouring sheets for townsfolk
   looks, and spawning a town's people are all main-thread work. *Mitigation:* the time-slicing
   in 8.1, the worker moves in phase 0, and recolouring looks once per look in a worker.
4. **Memory on low-end machines.** *Mitigation:* the compact fields in 8.3, and lower radii
   chosen by `navigator.deviceMemory`.
5. **Creatures that wander home regions.** A creature that crosses into another region and
   stays could be removed when its home goes cold while the player watches it. The
   out-of-sight rule in 7.2 covers this, but a pursuing pack whose home goes cold is an
   edge case to test.
6. **People's routes through doors.** Someone walking a route that passes through an interior
   (into the Arms and out of its other door) has a route the world can't interpolate. Those
   routes are worked out door to door, with the time inside treated as walking time.
7. **Fast travel and quest marks.** `questMarks` already uses world origins. Fast travel
   becomes a teleport (8.5). Both need checking but no redesign.
8. **Where rivers and lakes cross an edge.** A river crossing an edge is two features with
   two ids today. With world ids they stay two features, which is fine for painting and
   fishing. `watersAt` names them by their `name`, which the maps already share.
9. **Open question: keep the 160 m regions?** Larger regions mean fewer seams and fewer
   loads, but larger fields to build. 160 m works well with the measured build times once
   they are in a worker, so this design keeps it.
10. **Open question: should cold-region creatures move?** This design freezes them, and keeps
    them as records when cold. Moving them in the background (herds drifting, packs
    roaming) is possible later on the same record format.

---

## 16. Testing

- **Unit tests for the world layer.** Region lookup on and across every shared edge and
  corner. Round-trips between world and local coordinates. The half-open ownership rule.
  `World.findPath` across a seam against one search on a hand-stitched grid.
- **Seam checks in `npm run maps`** (11.2), which fail the build on errors as the existing
  checks do.
- **Screenshots** at every shared edge and three-way corner with `tools/screenshot.mjs`,
  extended to stand at a world point.
- **A scripted walk:** a headless run along a route crossing several regions at running
  speed. It records the longest frame, the streaming work per frame, the memory, and any
  console errors. This is the performance gate for phases 4–7.
- **Save migration:** load saves from the current version in an outdoor map, an interior and
  a cave, and check the player arrives where they were.
- **Play-through checklist:** cross every road between towns, follow a named person between
  regions, get chased across an edge, enter and leave the Arms, sleep, fast travel, and
  forage near a seam and watch the plant regrow after crossing back.
