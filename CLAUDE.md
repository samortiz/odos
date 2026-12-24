# CLAUDE.md — Odos

An isometric action RPG in TypeScript and Canvas 2D (no engine), built with Vite (`src/`,
`public/`, `index.html`), plus `sprite_generator/`, a separate Python and Blender project that
makes its character and landscape art.

```bash
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/, to be served under /odos/
npm run typecheck
npm run maps       # compile maps and check maps, people, quests and recipes; previews in output/maps/
npm run potstats   # how often random pots make a potion or a dish, against the recipe targets; what Cooking and Brewing add
npm run companystats   # what the player's people make for their wages, by work, rank and town; --size measures the save
npm run peoplestats    # everyone by town: tastes, quests, shops, teaching, recipes, work; --bare for those with nothing to offer
npm run productstats   # every product bought or sold, by group: stats, where found, who sells and buys it at what base price, arbitrage
npm run cavestats      # every cave by level: foes, chests and their worth, the way through; warns where deeper is easier or poorer
npm run minestats      # mining by level: what a strike finds and is worth, by country and rock; what smelting, gem cutting, smithing and bowyery pay; the odds of enchanting; warns where it is off its aims
npm run jobstats       # what an hour at each trade, alone and with its crafts, brings at levels 1, 10 and 50: low, avg and high, and what was sold to whom; --level 1 for one level
npm run sewers         # makes 1,000 floors of the sewers and checks each; by level: themes, foes, chests; plans in output/sewers/
# stats tools: options after --, e.g. npm run peoplestats -- --town ashford; all options in docs/architecture.md (Stats tools)
```

## Read before working on

| Area | Read |
|---|---|
| any map, town, interior, spawn or plant placement | `maps/MAPMAKING.md` (rules), `docs/maps.md` (format) |
| `sprite_generator/` (characters, landscape, buildings) | `sprite_generator/README.md`, then its `docs/` |
| people, conversations, shops, gifts, days | `docs/people.md`, `docs/world.md` |
| the player's buildings and company | `docs/company.md` (ideas not built: `docs/design/odos_todo.md`, Company ideas) |
| quests | `docs/quests.md` |
| combat, creatures, AI | `docs/combat.md` |
| the sewers under Aldermouth (floors made by the game) | `docs/architecture.md` (The sewers), `maps/MAPMAKING.md` §9 |
| magic, cooking, skills and trades (mining, rocks), party | `docs/magic.md`, `docs/cooking.md`, `docs/skills.md`, `docs/party.md` |
| UI, items, gear, saves, source layout | `docs/player.md`, `docs/architecture.md` |
| balancing: the game's lists (creatures, items, gear, spells, potions, dishes, quests, towns...) | `src/data/`, listed in `docs/architecture.md` (Game data) |

**Keep the docs current**: when a change settles a new rule, system, place, plant, building,
person or label, update the doc that covers it in the same change (`maps/MAPMAKING.md` above
all). Don't repeat a fact in several docs; point to the one that has it.

## Rules

- **Art direction** (whole game: creatures, spells, items, lines): lived-in high fantasy with
  roughly 1400s technology, and **no undead or necromancy anywhere**. Details in
  `sprite_generator/README.md`.
- **Maps are written and tuned by Claude**: edit the TOML, run `npm run maps`, look at
  `output/maps/<id>_overview.png` and the close-ups, repeat; `tools/screenshot.mjs` for the game's
  own view (with `npm run dev` running). Outdoor maps are 160 m squares in the brick layout (odd
  columns shifted half a map toward −y, so at most three maps meet at a point); keep it so. Edges
  are named by screen position: x = 0 `nw`, x = size `se`, y = 0 `ne`, y = size `sw`. The world
  is continuous (neighbouring maps are placed side by side and walked across with no load), so
  anything reaching an edge must go on in the map across: clear the `WARNING seam` lines and
  look at `output/maps/seams/`. Spawns come
  from `maps/creatures.toml` via `tools/creatures.py`, towns from `tools/town_layout.py`: don't
  hand-edit what those tools write.
- **Creatures and plants are pinned**: a map build moves none of them. Creatures stand at their `at` in
  `maps/creatures.toml`, plants where `maps/plants/<id>.txt` says. Tune them by hand, or place again only the
  few kinds asked for (`tools/creatures.py place`, `npm run maps -- --grow`: `docs/maps.md`, Pinned plants);
  never redistribute a whole map that has been approved.
- **Sprite data**: read frame rectangles, anchors, speeds and state machines from each sheet's
  JSON; never hard-code sheet rows. Gameplay tuning goes in `src/data/`, never in sprite data.
  Colour variants are recoloured in the game, never extra sheets.
- **Game data**: `src/data/` is the single source of truth for every list the game is balanced
  by (creatures, items, gear, plants, potions, dishes, spells, quests, towns...). Add or change
  an entry there and nowhere else: never copy its values (a price, damage, a drop chance) into
  code, docs or lines, and never define a new list of game content in a module; read it from
  `src/data/`. Data files hold data only: they import types from the modules and values only
  from other `data/` files. `plant_counts.ts` and `trade_routes.ts` are written by `npm run maps`: don't hand-edit them.
- **Saves**: bump `SAVE_VERSION` (`src/rpg.ts`) whenever items, slots or skills change.
- **Releases**: the game is released (1.0.0 on), and saves must carry over between released
  versions. Write save migrations only when the user sets a new version number, never for changes
  in between; then follow `docs/architecture.md` (Releases and save migrations).
- **Lines**: brewing lore in a line says a fixed hint from `HINTS` (`src/data/potion_recipes.ts`) and records
  it with the `lore` effect by hint id. Never write a price into an
  answer's `text` (the conversation adds it). Two people must not `sit` on the same spot. Person
  ids are unique across the island. People with a `day` are placed by the game, never spawned by
  maps.

## Sprite generator

- Run its commands from `sprite_generator/` with `.venv/bin/python`. Blender 5.2.3 is at
  `~/bin/blender-5.2.3-linux-x64/blender` (not on `PATH`). No AI image models: parts kit and
  Blender only.
- Copy builds to the game: `output/characters/final/<sheet>.{png,json}` →
  `public/assets/characters/`; `output/landscape/final/*` → `public/assets/landscape/`.
- Builds cache frames per clip, layer and direction. To check an animation or gear change quickly,
  preview: `build_character.py <id> --clips walk --directions s,e --layers none` (GIFs only).
