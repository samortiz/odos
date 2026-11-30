# CLAUDE.md — Odos

Odos is an isometric action game in TypeScript and Canvas 2D (no engine), built with
Vite. This folder holds two things:

- **The game** (`src/`, `public/`, `index.html`). `README.md` covers controls and the
  source layout.
- **`sprite_generator/`**, the pipeline that makes the game's character sprite sheets.
  It is a separate Python and Blender project.

## The game

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/
npm run typecheck
npm run maps       # compile maps/*.toml; look at output/maps/*.png to check them
```

- Before making or changing a map, read **`maps/MAPMAKING.md`**: the rules and patterns the
  maps follow (the grid, shores and shapes, which plants grow where, naming and map labels,
  town layouts and the building catalogue, characters, quest directions, how to check). Keep
  it current: when map work settles a new rule, place, plant, building or label, update it in
  the same change. Towns are laid out by `tools/town_layout.py`; `tools/screenshot.mjs` takes
  in-game screenshots (with `npm run dev` running).
- Maps are TOML in `maps/` and are written and tuned by Claude: edit a map, run
  `npm run maps`, look at `output/maps/<id>_overview.png` and the close-ups, and repeat.
  `README.md` (Maps) and the comments in `maps/*.toml` describe the format. Outdoor maps are
  at most 512 m square. Map edges are named by where they appear on screen: x = 0 is `nw`,
  x = size is `se`, y = 0 is `ne`, y = size is `sw`. The island's outdoor maps are 160 m
  squares laid like bricks (odd columns shifted half a map toward -y), so no more than three
  maps meet at a point; keep it that way when adding maps. The island's plan is
  `output/plan/world_plan.png` (`tools/world_plan.py`).
  Interiors are maps too (`maps/int_*.toml`, `interior = true`), reached through doors and
  not placed in `world.toml`.

- Character art loads from `public/assets/characters/`: one `<id>_<name>.png` sheet and its
  `.json` per character. Read frame positions, anchors, speeds, and state machines from the
  JSON; don't hard-code sheet rows. Sheets are packed: each frame is a trimmed rectangle
  with `ox`, `oy` placing it in its `frame_size` cell.
- Neutral animals (farm stock and wildlife) are `animal` entries in `src/defs.ts`, driven
  by `AnimalBrain` in `src/ai.ts`; a map spawns them with `[[spawn]]` like monsters. They keep
  hours (`active`), predators hunt (`hunts`), and a spawn's `den` (a burrow `[[place]]` id) is
  where it goes to ground out of its hours. Colour
  variants (`[variants.<name>]` in a design) are recoloured in the game from the sheet's
  `materials` and `variants`; no extra sheets.
- Conversations are graphs in `src/people/` (one file per named person, `townsfolk.ts` for
  the nameless; the format is in `src/talk.ts`). Every named person has `looks` and a `day`
  (`src/schedule.ts`): stops at `"<map>/<spot>"` spots (`[[spot]]`, or a `[[place]]` id such as
  their bed) from given hours, so they walk between home, work and the Arms and sleep in their
  beds; the game places them, not map spawns. Conversations can test `hour` and `at` (what
  their day has them doing). People remember you (opinion, flags) and share world flags, so new lines
  can react to what the player has done; `npm run maps` checks the graphs. Shops are a person's `shop`
  (`src/shop.ts`), opened from a conversation answer with `shop: true`; what gifts each person likes is
  their `gifts` (`src/gifts.ts`). Quests people give
  are in `src/quests.ts`; conversations advance them with the `quest` effect. People who can
  join the party have a `companion` definition and spawn as `kind = "adventurer"` (drawn on the
  explorer's sheet in their own gear); the rules are in `src/party.ts`. A person's `ties` (family,
  neighbours) show in the almanac (`src/almanac.ts`), which shows what the player has learned
  (`src/journal.ts`, recorded by the game as it happens). The tavern is
  the Millbrook Arms (`maps/int_hall.toml`), with the chambers upstairs (`int_hall_chambers`);
  a stop's `wander` and `acts` keep folk in place.
- Magic is in `src/magic.ts`: schools (`SCHOOLS`), spells (`SPELLS`, each with a major and
  maybe a minor school, and the school levels it `needs`), ME regen and growth. The book, ME,
  school levels and spells on the hotbar are on `Hero` (`rpg.ts`); casting, bolts and
  their drawing are in `game.ts` (`castSpell`, `updateBolts`, `drawMagic`). Scrolls
  (`scroll_<spell>` items) teach a spell when read; a conversation teaches one with `spell`.
  Magic staffs and wands are items with `charged` (a bolt spell, charges, recharge timing):
  they shoot like a bow while charged (`Hero.shoots`, `Game.shotOf`).
- Foraging is in `src/forage.ts`: what each plant gives (`PLANTS`, keyed by landscape prop
  name) and the foraged goods (merged into `ITEMS`). Small plants are decoration baked into the
  ground; a gathered one is left out and its chunks re-baked (`Terrain.hidden`, `refresh`).
  What has been picked is `People.foraged`. Lessons raise a skill with the `boost` effect.
- Cooking and brewing are in `src/recipes.ts` (the rules: ingredients' signs, the virtues they
  carry, what a pot makes), `src/dishes.ts` (the eight virtues, their boons on `Hero.boons`, and the
  draught and dish items) and `src/cooking.ts` (the window, K). Which signs carry which virtue is
  drawn from the game's seed (`People.seed`), so it differs between games: never write a sign into a
  line, say it with `{hue:<virtue>}` / `{nature:<virtue>}` and record it with the `lore` effect.
  The `recipe` effect teaches a mix that works in this world. The journal keeps every mix tried.
- Landscape props load from `public/assets/landscape/`: `index.json` lists the atlases, and each
  atlas JSON gives every variant's rectangle, anchor, shadow, and gameplay flags.
- `src/iso.ts` holds the 2:1 projection and the facings. One tile is 1 m, and the scale
  matches the sheets' `pixels_per_world_unit` (54.468).
- Each sheet's `state_machine` drives its animations (`src/animator.ts`). Gameplay tuning
  per character is in `src/defs.ts`, not in the sprite data.

## Sprite generator

Before doing any work in `sprite_generator/`, read **`sprite_generator/README.md`**. It
defines the required art direction (lived-in high fantasy with roughly 1400s technology,
and no undead or necromancy anywhere in the game: creatures, spells, items, or lines),
the character pipeline controlled by `sprite_generator/data/pipeline.toml`, the data
files, and the commands.

- Run its commands from `sprite_generator/` with its own venv, `.venv/bin/python`.
  Blender 5.2.3 is at `~/bin/blender-5.2.3-linux-x64/blender` (not on `PATH`).
- Sprites are built from a parts kit and rendered in Blender. No AI image models are used.
- Builds write to `sprite_generator/output/characters/final/`. Copy the PNG and JSON from
  there to `public/assets/characters/` for the game to use them.
- Character builds cache finished frames per clip, layer, and direction, so a rebuild
  renders only what changed. To check an animation or gear change quickly, use a preview
  (`build_character.py <id> --clips walk --directions s,e --layers none`), which writes only
  GIFs. The sprite README's Build section has the details.
- Landscape assets (trees, rocks, grass) have their own pipeline, `data/landscape.toml`. Copy
  `sprite_generator/output/landscape/final/*` to `public/assets/landscape/`.
- Sheets have eight facings (`s`, `sw`, `w`, `nw`, `n`, `ne`, `e`, `se`), and the game uses
  all eight (`Facing` and `facingFor` in `src/iso.ts`).
