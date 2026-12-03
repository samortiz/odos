# Architecture

TypeScript and Canvas 2D, no engine, built with Vite. One tile is 1 m; the 2:1 projection and
the eight facings (`s sw w nw n ne e se`, `Facing`, `facingFor`) are in `src/iso.ts`, and the
scale matches the sheets' `pixels_per_world_unit` (54.468).

## Source layout

**Core**
- `main.ts`: entry point. `input.ts`: keyboard and mouse state, polled once a frame.
- `game.ts`: the game loop: controls, combat resolution, collision, camera, rendering, HUD;
  map loading (`loadMap`) and changing maps at exits and doors with a fade; props with states;
  the overworld; casting and bolts (`castSpell`, `updateBolts`, `drawMagic`); breath, smoke,
  light; people's days (`keepDays`).
- `character.ts`: movement, facing, attacks (damage on a hit frame), hurt and death, ailments
  (`afflict`).
- `animator.ts`: plays each sheet's own `state_machine` (events → states, one-shots → `next`).
- `defs.ts`: gameplay tuning per character (HP, reach, arc, damage, hit frame, speeds, AI radii,
  tricks, loot, carcass), `WEAPONS`, `AILMENTS`, neutral animals' `animal` behaviour, townsfolk
  (`villager()`), `RIDER_SHEET`. Tuning lives here, never in sprite data.
- `ai.ts`: brains. `Brain` (monsters: idle/wander → chase → attack → leash home; packs, flyers,
  lures), `AnimalBrain` (neutral animals: hours, dens, hunting, fleeing, swimming),
  `CompanionBrain`, and their shared `Tactics`. The game feeds them the hour and nearby
  creatures through `Wild`.
- `rpg.ts`: the character sheet (`Hero`: purse, bag, gear, skills, level, stats, hotbar, ME,
  spells, boons, charges), item and skill definitions, `FISH`, `CHEST_CONTENTS`,
  `SAVE_VERSION`.
- `gear.ts`: gear magic (`Charm`, `Edge`), adding it up and describing it. `gear_items.ts`: the
  range of weapons, armour and jewellery, merged into `ITEMS` ([player.md](player.md#magic-in-gear)).

**Assets and drawing**
- `assets.ts`: loads character sheets and JSON from `public/assets/characters/`; recolours
  (`recolourWith`, colour variants) and draws packed frames (`drawFrames`).
- `layers.ts`: merges worn gear layers into one sheet by depth (`mergeLayers`).
- `landscape.ts`: loads landscape atlases from `public/assets/landscape/`.
- `scaled.ts`: when zoomed out, resamples each sprite once per zoom into a page cache so frames
  draw at about 1:1 without smoothing cost.
- `terrain.ts`: the ground in 512 px chunks as they come into view, painted by a worker pool
  (`paint.worker.ts`, `paint.ts`), then decks, decoration and prop shadows baked in;
  `hidden`/`refresh` for gathered plants. Also the small paintings for previews and the
  overworld.
- `props.ts`: a compiled map's props as sprites and blockers: footprints, door points, chimney
  flues, depth slices for structures, state changes.
- `daytime.ts`: the clock and the light map (`Lighting`, `SKY`, `DAY_SECONDS`).
- `noise.ts`: seeded noise and random numbers.

**Maps**
- `mapdata.ts`: the compiled map format, geometry helpers, and the fields built from a map
  (water distance, depth, current, ground, roads, relief, border band, `rangeDepth`), `Deck`,
  `GROUND_SWATCHES`, `neighbourAt`.
- `map.ts`: the loaded map: tile grid, walkability, ground speed, A* with path smoothing
  (`isClear`, `lineClear`, `findPath`, all with a `swim` flag), `fishingSpot`.
- `scatter.ts`: scatter rules, run by the map compiler.

**UI**
- `book.ts`/`.css`: the paused tabbed window (Map, Almanac, Bag, Quests, Party, Cooking) and
  the corner icons that open it.
- `panel.ts`/`.css`, `icons.ts`, `itemtext.ts`: the Bag and Party pages, item icons, and how an
  item is described (shared with the shop). An item's `icon` is only its picture (24 x 24 SVG
  in `icons.ts`, tinted per item); what kind of thing it is (meat, fish, hide, trophy, a forage
  kind) is its `sort`, read through `sortOf` in `rpg.ts`. Code never tests `icon` for a kind, so
  a good can get its own picture (a fowl, a gem, a pelt) without leaving its group.
- `hotbar.ts`/`.css`, `dialogue.ts`/`.css`, `shop.ts`/`.css`, `bank.ts` (styled in `shop.css`), `cooking.ts`/`.css`,
  `almanac.ts`/`.css`.
- `menu.ts`/`.css`: the Esc menu (save slots, load, new game, help). `CONTROLS` there is the
  one list of controls, also shown as the in-game help.

**Systems** (each has its own doc)
- `talk.ts` (conversations, `People` memory), `people/`, `schedule.ts`, `shop.ts`, `towns.ts`,
  `gifts.ts`, `quests.ts`, `questmarks.ts`, `party.ts`, `journal.ts`, `almanac.ts`:
  [people.md](people.md), [quests.md](quests.md), [party.md](party.md), [player.md](player.md).
- `magic.ts`: [magic.md](magic.md). `forage.ts`: [skills.md](skills.md).
  `recipes.ts`, `dishes.ts`, `cooking.ts`: [cooking.md](cooking.md).

**Tools** (`tools/`)
- `maps.mjs`, `compile.html`, `compile.ts`: the map compiler (`npm run maps`), run in headless
  Chrome through Vite so it uses the game's own code; needs `google-chrome` (or `CHROME=...`)
  and Python 3.11+. It runs the towns' census (`census.ts`).
- `world_plan.py`, `world_build.py`: the island plan and the original map scaffolding.
- `town_layout.py`: town layouts. `creatures.py`: creature placement from `maps/creatures.toml`.
- `screenshot.mjs`: in-game screenshots (with `npm run dev` running).

## Loading

A splash (in `index.html`, so it shows before any script) has a bar that `main.ts` moves on as
the explorer's sheet, the landscape and the maps' index arrive; once the first map is drawn it
fades to the game with the menu open as a title page (`Game.showTitle`: Continue if there is an
autosave, else Play; Load, New game, Help). Only the explorer's sheet loads at start. A map shows as soon as its ground is ready; each kind
it spawns fades in when its sheet arrives. Then the maps reachable through its exits and doors,
and their sheets, are prefetched in the background. Sheets and maps are fetched once and kept.
A colour variant's recoloured sheet is made once, when first needed.

## Moving about

- Walk off a map through its edge to load the map across (see [maps.md](maps.md)); clicking past
  the edge walks there. Doors and cave mouths that lead somewhere glow softly on the ground.
- Characters move only along their eight drawn facings so feet stay planted: a path at another
  angle is a slight zigzag between the two nearest facings (at most 0.3 m off the line). Wading
  and mud slow the animation with the body. Running into something stops you rather than
  running on the spot.

## Saving

- `localStorage`: `odos.hero` (the character), `odos.chests` (chest contents by map and id,
  piles set down on each map, chests moved),
  `odos.people` (what people remember: opinions, flags, clock, journal, foraged plants, the
  wild, horses, lore seed), prop states per map, and save slots `odos.save.<n>` (a snapshot of
  all of it plus map and position). Loading or a new game replaces the game in progress and its
  autosave.
- Saves carry `SAVE_VERSION` (`rpg.ts`); another version is discarded. **Bump it whenever items,
  slots, or skills change.**
- Dev console: `localStorage.removeItem("odos.hero")` and reload to start afresh;
  `game.people.clock = 22` jumps to 22:00 on day 1.
