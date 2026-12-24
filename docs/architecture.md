# Architecture

TypeScript and Canvas 2D, no engine, built with Vite. One tile is 1 m; the 2:1 projection and
the eight facings (`s sw w nw n ne e se`, `Facing`, `facingFor`) are in `src/iso.ts`, and the
scale matches the sheets' `pixels_per_world_unit` (54.468).

## Source layout

**Core**
- `main.ts`: entry point. `storage.ts`: where saves are kept (IndexedDB; see [Saving](#saving)). `input.ts`: keyboard and mouse state, polled once a frame.
- `game.ts`: the game loop: controls, combat resolution, collision, camera, rendering, HUD;
  map loading (`loadMap`), streaming (`stream`), walking over an edge into a placed neighbour
  (`crossInto`), doors with a fade; props with states; casting and bolts (`castSpell`,
  `updateBolts`, `drawMagic`); breath, smoke, light; riding. It holds three helpers, each
  given the `Game`:
  - `living.ts` (`Game.living`): the living world: which maps are live (`goLive`, `goCold`),
    spawning, packs, ambushes, webs, horses left about, respawns, and people's days; `swarms.ts` (`Game.swarms`): creatures that come out of the dark when set off
    (`keepDays`, `steer`, `whereNow`). What is live is one `LiveState` (everyone about and the
    wild's state), set aside whole while the player is indoors (`suspend`, `resume`).
  - `trades.ts` (`Game.trades`): the player's work: foraging, wood, mining, butchery and skinning,
    fishing, regrowth and landslides. What each try gives is in `work.ts` (below).
  - `islandmap.ts` (`Game.islandMap`): the map of the island, for the book and the desk's schedules, and travel from it (by a Wand of Wayfaring, or always in development).
  - `uproar.ts` (`Game.uproar`): a town up in arms against the player: cries for help, who joins, the
    band they fight in, and standing down ([people.md](people.md), When the town turns).
  - `sewerrun.ts` (`Game.sewers`): a run in the sewers, floor by floor ([below](#the-sewers)); `sewermap.ts`: the
    record kept of it, and the floor's own map; `sewers.ts`: the generator. `ask.ts`: a question with answers.
  - `rings.ts` (`Game.rings`): going between the rock rings by waystone ([magic.md](magic.md#magic-staffs-and-wands)).
  - `explored.ts` (`Journal.explored`): the ground the player has been near or been shown, for the island map's fog.
  - `debug.ts` (development only): the give window (F8), any item, coin or made thing into the bag, and any skill to any level; a company at work (F7); the ground the rocks go by (F2). F10 goes to any level of the sewers ("12", or "12 345" for a seed).
- `workshop.ts`/`.css`: the window of whatever the player has set up to work at ([company.md](company.md), Things to work at): a frame
  shared by every craft, which gives each craft's page (`CraftPage`) the goods in the bag and store. `furnacepage.ts`: the
  furnace's page; `smelt.ts`: its rules ([skills.md](skills.md), Smelting). `gempage.ts` and `gemcut.ts`: the same for the gem-cutting table. `makepage.ts` and `making.ts`: for the anvil and the bowyer's bench; `enchantpage.ts` and `enchanting.ts`: for the enchanting table, and `enchantment.ts`: what the magic does ([magic.md](magic.md), Enchanted things);
  `made.ts`: the items they make, by id ([player.md](player.md), Things made).
- `rocks.ts`: which kind of rock each boulder is, and when its patch last slid, worked out from the save's seed alone
  ([skills.md](skills.md), Mining). `dust.ts`: chips and dust.
- `character.ts`: movement, facing, attacks (damage on a hit frame), hurt and death, ailments
  (`afflict`).
- `animator.ts`: plays each sheet's own `state_machine` (events → states, one-shots → `next`).
- `defs.ts`: the shape of a creature's tuning (`CharacterDef`: HP, reach, arc, damage, hit
  frame, speeds, AI radii, tricks, loot, carcass; neutral animals' `animal` behaviour), weapons,
  harm and ailments, `RIDER_SHEET`. The numbers are in `data/` (below), never in sprite data.
- `ai.ts`: brains. `Brain` (monsters: idle/wander → chase → attack → leash home; packs, flyers,
  lures), `AnimalBrain` (neutral animals: hours, dens, hunting, fleeing, swimming),
  `CompanionBrain`, `WorkerBrain` (the company's people in sight), and their shared `Tactics`. The game feeds them the hour and nearby
  creatures through `Wild`.
- `rpg.ts`: the character sheet (`Hero`: purse, bag, gear, skills, level, stats, hotbar, ME,
  spells, potions in force, charges), item and skill definitions (`ITEMS` merged from `data/`),
  `SAVE_VERSION`.
- `gear.ts`: gear magic (`Charm`, `Edge`), adding it up and describing it
  ([player.md](player.md#magic-in-gear-srcgearts)).

**Assets and drawing**
- `assets.ts`: loads character sheets and JSON from `public/assets/characters/`; recolours
  (`recolourWith`, `pixels.ts`; colour variants in a worker, `loadVariants`) and draws packed frames (`drawFrames`).
- `pictures.ts`, `decode.worker.ts`: every sheet and atlas fetched and decoded in workers ([Loading](#loading)).
- `layers.ts`: merges worn gear layers into one sheet by depth (`mergeLayers`).
- `landscape.ts`: loads landscape atlases from `public/assets/landscape/` as they are needed, and makes the
  recoloured copies maps ask for (`paint`, `assetOf`).
- `scaled.ts`: when zoomed out, resamples each sprite once per zoom into a page cache so frames
  draw at about 1:1 without smoothing cost.
- `terrain.ts`: the ground in 512 px chunks as they come into view, painted by a worker pool
  (`paint.worker.ts`, `paint.ts`), which also bakes in decks, decoration and prop shadows
  (`bake.ts`; each worker is sent only the sprite rectangles it needs, from pixels the
  landscape keeps when it loads, and composites in software);
  `hidden`/`refresh` for gathered plants. `ChunkedGround` is the chunk cache; `WorldTerrain`
  is the ground outdoors, one chunk grid over the world's screen painted from every placed
  region (each window filled from the regions under it, in the world palette, hill shade
  worked out per window), and `Terrain` one map's own (interiors, and the compiler's previews,
  overview and overworld).
- `furnish.ts`: the furniture of the player's buildings: what can be moved, how it stands, and the places people use that go with it.
- `props.ts`: a compiled map's props as sprites and blockers: footprints, door points, chimney
  flues, depth slices for structures, state changes.
- `daytime.ts`: the clock and the light map (`Lighting`, `SKY`, `DAY_SECONDS`).
- `noise.ts`: seeded noise and random numbers.

**Maps**
- `mapdata.ts`: the compiled map format, geometry helpers, and the fields built from a map
  (water distance, depth, current, ground, roads, relief, border band, `rangeDepth`), `Deck`,
  `GROUND_SWATCHES`.
- `mapbuild.ts`, `fields.worker.ts`: maps parsed and their fields built in a small worker pool,
  the arrays transferred back; the map being loaded jumps the queue, and neighbours are built
  ahead and held up to a memory budget.
- `world.ts`: `World`, which the game and the brains ask every spatial question (walking,
  water, paths, lines of sight) in world metres, and `Region`, a loaded map placed in the
  world at its origin (an interior at (0, 0)), with its doors, spots, spawns and start in
  world metres. It hands each question to the `GameMap` of the region under the point. Every
  position the game holds (characters, props, piles, the camera) is in world metres; the
  compiled data and `GameMap` are region-local. Outdoors, the regions within `PLACED_RADIUS`
  (80 m) of the player are placed (`Game.stream`: built ahead within `BUILT_RADIUS`, placed a
  few milliseconds a frame, dropped past 1.5 times as far), so neighbours are seen, painted
  and block across a seam (blockers reaching over one are lent). The player walks over an
  edge into a placed neighbour with no fade, and the party comes along; ground not placed
  can't be walked on. What stands, grows or lies across a seam (gates, chests, beds, plants,
  trees, piles, chimney smoke, hearth light) is seen and used from either side, and kept under
  its own map (`Game.standingProps`, `regionOfProp`, `Trades.forageOf`). Regions within
  `LIVE_RADIUS` (40 m) are live (`Living.goLive`/`goCold`): their creatures spawn and roam
  across seams, each keeping its home map (`Npc.region`); people walk their days map to map
  (`keepDays`, `steer`), found along their way by the clock when unseen (`whereNow`).
  `World.findPath` searches across seams (a window of world tiles searched with `map.ts`'s
  A*, through `PathSpace`), and does not repeat a search that found no way for half a second (it goes through everywhere that
  can be got to, and whoever has no path asks each frame). `Game.world.index` is
  `world.json`.
- `map.ts`: a region's own map (region-local metres): tile grid, walkability, ground speed, A* with path smoothing
  (`isClear`, `lineClear`, `findPath`, all with a `swim` flag; the search is `findPathIn` over
  any `PathSpace`, scratch arrays pooled by power of two; a goal in a small pocket cut off from the start, such as an islet in a fen, is
  given up early: `cutOff`), `fishingSpot`.
- `scatter.ts`: scatter rules, run by the map compiler when it is asked to grow something.

**UI**
- `book.ts`/`.css`: the paused tabbed window (Person, Quests, Cooking, Party, Almanac, Messages, Map; Person
  and Cooking with sub-tabs) and the corner icons that open it.
- `messages.ts`/`.css`: the Messages page, and the log of what has shown over the player.
- `kitsheet.ts`/`.css`: the character sheet of a companion or employee, shown by the bag and the desk.
- `panel.ts`/`.css`, `icons.ts`, `itemtext.ts`: the Bag (Person) and Party pages, item icons, and how an
  item is described (shared with the shop). An item's `icon` is only its picture (24 x 24 SVG
  in `icons.ts`, tinted per item); what kind of thing it is (meat, fish, hide, trophy, a forage
  kind) is its `sort`, read through `sortOf` in `rpg.ts`. Code never tests `icon` for a kind, so
  a good can get its own picture (a fowl, a gem, a pelt) without leaving its group. Fish are drawn by shape
  (`fish_slim`, `fish_deep`, `fish_spiny`, `fish_whiskered`, `fish_pike`, `fish_spotted`, `fish_sail`,
  `fish_barred`, `fish_plated`, `eel`, `flatfish`, or the plain `fish`), each with `sort: "fish"`.
- `hotbar.ts`/`.css`, `dialogue.ts`/`.css`, `shop.ts`/`.css`, `cooking.ts`/`.css`,
  `almanac.ts`/`.css`.
- `menu.ts`/`.css`: the Esc menu (save slots, load, new game, help). `CONTROLS` there is the
  one list of controls, also shown as the in-game help.

**Systems** (each has its own doc)
- `talk.ts` (conversations, `People` memory), `people/`, `schedule.ts`, `shop.ts` (the window) and `market.ts` (what a shop asks and pays),
  `gifts.ts`, `quests.ts`, `questmarks.ts`, `party.ts`, `fitting.ts` (giving people gear, and what is their own), `hiring.ts`, `membermagic.ts`,
  `strangers.ts` (people for hire, made up), `visitors.ts` (their stays at the inns), `journal.ts`, `almanac.ts`:
  [people.md](people.md), [quests.md](quests.md), [party.md](party.md), [player.md](player.md).
- `company/`: `company.ts` (the player's buildings, their stores and tills, who works there), `works.ts` (making them larger, beds, things brought and set up), `staff.ts` (the rules for those people), `days.ts` (the days they are given), `danger.ts` (what they meet and hunt, and who comes to help), `skirmish.ts` (fights worked out unseen), `trial.ts` (development: those against real ones), `notices.ts` (notices for hands at the inns, and who answers them), `schedule.ts` (what people are to do and when, not to be
  confused with `src/schedule.ts`), `wishes.ts` (what foragers and fishers can be sent for), `routes.ts` (how they get about), `ledger.ts` (what they do, from the clock alone), `whereabouts.ts` and `live.ts` (those the player can see),
  `character.ts` (how far people are to be counted on), `report.ts` (alerts and the books), `pack.ts` (reports and books as saved),
  `desk.ts`/`.css` (the desk's window), `hirepage.ts` (its page for taking people on), `planpages.ts` (for schedules, and each one's work) and `reportpage.ts` (for reports, and what needs attention):
  [company.md](company.md).
- `work.ts` (what a try at a trade gives and how long it takes, from a level, an hour, a place and an
  `rng`; no player or screen in it), `fished.ts` (water fished lately, `People.fished`), `workdata.ts`
  (a map's work data, read: [company.md](company.md), Working unseen).
- `magic.ts`: [magic.md](magic.md). `forage.ts`: [skills.md](skills.md).
  `recipes.ts`, `dishes.ts`, `cooking.ts`, `attributes.ts` (what an ingredient is: colour, kind,
  habitat, hours, scarcity, edible): [cooking.md](cooking.md).

**Tools** (`tools/`)
- `maps.mjs`, `compile.html`, `compile.ts`: the map compiler (`npm run maps`), run in headless
  Chrome through Vite so it uses the game's own code; needs `google-chrome` (or `CHROME=...`)
  and Python 3.11+. It runs the towns' census (`census.ts`), which also wants each mining craft taught in three towns, checks the rocks (`rocks.ts`) and the furnace's data (`checkSmelting`) and writes the work data (`work.ts`).
- `world_plan.py`, `world_build.py`: the island plan and the original map scaffolding.
- `town_layout.py`: town layouts. `creatures.py`: creatures from `maps/creatures.toml` into the maps. `plants.ts`: the pinned plants' files.
- `screenshot.mjs`: in-game screenshots (with `npm run dev` running).
- `version_check.mjs` (after `npm run build`): warns when the game changed but its version number
  did not ([below](#releases-and-save-migrations)).
- `potstats`, `companystats`, `peoplestats`, `productstats`, `cavestats`, `minestats`, `jobstats` (`.mjs` to run, `.ts` for the report;
  `trades.ts`, who sells and buys what, is shared): reports for balancing, run through Vite on the game's own code ([Stats tools](#stats-tools)).

## Stats tools

Eight reports read the game's own data and code (through Vite, nothing drawn, nothing saved) and print to the
terminal. Options go after `--`, so npm passes them on: `npm run peoplestats -- --bare`. Their output is long:
send it to a file (`> out.txt`) or through `less`. Town ids are those of `TOWNS` (`src/data/towns.ts`):
`millbrook`, `ashford`, `hillcrest`, `gullhaven`, `aldermouth`.

**`npm run potstats`** (`tools/potstats.ts`): how often random pots make something, against the targets the potion
and food recipes are tuned to; what they mean is in [cooking.md](cooking.md). Ends with `WARNING` lines where a
target is missed.
- `--samples N`: how many random three- and four-thing pots to try (default 20000; pairs are always tried in full).

**`npm run companystats`** (`tools/companystats.ts`): what the player's people make over a stretch of days, by
work, rank and town, by the company's real ledger; what to look for is in [company.md](company.md) (Balance).
With no `--town` it runs every town at once, one process each.
- `--town <id>`: one town only.
- `--only <work>`: one kind of work: `forage`, `fish`, `chop`, `hunt`, `pot` or `trade`.
- `--days N`: how many days each run lasts (default 30).
- `--tries N`: how many people each figure is the mean of (default 3).
- `--show`: add the first days of each one's report.
- `--size`: instead, fill a company to its limit and measure what it adds to a save (default 60 days);
  with `--alone`, everyone goes out alone, which makes the most reports.
- (`--part` is used by the tool itself, between its processes.)

**`npm run peoplestats`** (`tools/peoplestats.ts`): everyone on the island by town, read from their conversations:
the gifts they like, the quests they give, carry on, end or speak of, their shop (and trades in talk), what they
teach, recipes, spells, lore, foes, buildings, gifts, inn, party and work. Each person is tagged with what they
offer the player, and a summary lists those with nothing but talk and gifts, those who only work for the
company, and those with only a gift or a bit of lore.
- `--town <id>`: one town only, or `country` for those who live between the towns.
- `--bare`: only those with nothing for the player but talk and gifts.

**`npm run productstats`** (`tools/productstats.ts`): every product, whether or not anyone sells or buys it, by group (weapons by kind,
shields, armour by slot, jewellery by slot (neck, ring), arrows, tools, scrolls, recipes, potions, dishes, provisions, bait, fish, meat,
hides, trophies, foraged goods by kind, wood). For each: its worth, description, stats or effects (as its
tooltip), how it is made (cooked, brewed), where it is found (the plants that give it, with the Foraging level,
hours and share of picks; the trees for wood; the waters, hours and Fishing level for fish; the creatures that drop
it or whose carcass gives it; chests; people who give it in conversation), each with the maps that have the most;
and everyone who sells it and buys it, by town, at the base price. Base prices are what the shop window shows a
stranger: no opinion, no Trading, the usual stock (the first unit), with the market's rules applied
(`src/market.ts`): each town's local price, a shop's markup and share. `[by kind]` marks a shop that buys the
item as one of a whole kind (`buysKinds`), `(in talk)` a trade offered in conversation, not the shop window.
Each product both sold and bought gets an `arbitrage` line: the best round trip, bought from the cheapest seller
(by the unit, leaving out stock kept for friends) and sold to the dearest buyer, with the gain or loss in coins
and as a share of the buying price.
An Arbitrage section before the summary lists the best trips (by coins and by share gained) and the worst (by
share and by coins lost).
It reads the compiled maps in `public/assets/maps/`, so run `npm run maps` first after changing a map.
Options take their value as `--only neck` or `--only=neck`.
- `--only <text>`: only the groups, item ids or names that contain it (`potions`, `weapons: sword`, `wolf`).
- `--traded`: leave out the items no one sells or buys.
- `--brief`: leave out the descriptions.
- `--top N`: how many products each Arbitrage list shows (default 15).
- `--opinion N`, `--trading N`: price for a player every shopkeeper thinks so well of, with so much Trading (for
  what a friend makes on a route).

**`npm run cavestats`** (`tools/cavestats.ts`): every cave in `CAVES` (`src/data/caves.ts`), level by level: its band,
the walk through it, its foes (how many, their XP, what they carry on average), and its chests (tier, how far in, what
one is worth on average and sells for, what this one really holds). Then each tier's worth, the recipes the caves'
chests hold and who else has them, and a table of the levels. Ends with `WARNING` lines: foes or a tier outside the
level's band (`BANDS`), no chest, an empty one or one out of reach, the best chest near the way in, two alike, a level
easier or poorer than the one above (unless it has a harder foe, or a bigger single prize), and a cave with foes that
`CAVES` leaves out. It reads the compiled maps, so run `npm run maps` first.
- `--only <text>`: only the levels whose map id, name or band contains it (`mine`, `late`); the warnings are for all.
- `--brief`: the table and the warnings alone.

**`npm run minestats`** (`tools/minestats.ts`): mining at levels 1, 10, 25 and 50 on the island's boulders as they lie: finds,
worth, time and practice a strike; worth by country and by rock; how often each mineral turns up; strikes to an ingot;
the commonest rocks of each country; how often a patch slides; what a furnace load takes; what cutting gems pays; and what making things pays an hour beside cutting wood. Ends with `WARNING` lines: a strike's worth far from what
is wanted at its level, patches that slide too often or too seldom, cutting that pays too soon or too late, or a shop's goods that it would pay to buy and melt, smelt, coin or make things of. It reads the compiled maps.

**`npm run jobstats`** (`tools/jobstats.ts`): what an hour of play at each trade brings the player, alone and with the crafts
that use what it gives (fishing + cooking, mining + smelting + smithing...), at levels 1, 10 and 50 in every skill it takes. Each trade
is worked in every outdoor place that has it, by the game's own rules, and each craft with everything it could make there. For each:
things an hour, and copper an hour as `low` (the worst place or thing to make, sold to whoever gives least), `avg` and `high` (the best, to
whoever gives most), with what those two sell and to whom (`Perch-Edwin`). Walking between things, bought ingredients and fuel, food to mend
wounds and falling prices are counted; going to town to sell, and tools, are not. A place worked out is left for fresh ground like it. What the rules don't say is
`ASSUME`, at the top of the file: among it the gear a fighter has at a level. Bands that a lone player would lose to too often are left alone.
It reads the compiled maps, so run `npm run maps` first. All of it takes about a minute.
- `--level 1`: that level only; `--level 1,25` for several.
- `--only <text>`: only the trades with it in their name (`mining`, `cooking`).
- `--brief`: the tables alone, without what was sold and to whom.
- `--tries N`: how many hours each place is worked (default 3).
- `--opinion N`, `--trading N`: prices for a friend, or a trader, as for `productstats`.

**`npm run sewers`** (`tools/sewers.ts`): makes levels 1 to 50 of the sewers with 20 seeds each, and a few at 60, 100 and
200, each twice, by the game's own generator, and fails on any broken rule ([below](#the-sewers)), with the seed and level to repeat
it. Then by level: themes and shapes drawn, size, walks to the way down and the well, foes and their strength and XP,
chests' worth and supplies, tries and time; a `WARNING` where ten levels are easier or poorer than the ten above.
Plans go to `output/sewers/`.
- `--level N`, `--seed N`: that level, or that floor.

## Game data

Every list the game is balanced by is in `src/data/`, one file by type, apart from the rules
that use it. Each file holds data only: it imports types from the modules, and values only from
other `data/` files, so it loads before anything that reads it.

- `creatures.ts`: `SHEETS`, `DEFS` (every creature, animal and townsperson), `DENS`.
- `combat.ts`: `DAMAGE_KINDS`, `KIN` (families of creatures), `AILMENTS`.
- `uproar.ts`: how townsfolk fight when their town turns on the player: `TOWN_RANKS` (health, harm, notice,
  nerve), `TOWN_ARMS` (blows and spells), `TOWN_MIX` (who carries what), `TOWN_WRATH` (when they cry out, who
  comes, when they stand down).
- `weapons.ts`: `WEAPONS` (how each kind of weapon is used) and every weapon item.
  `armour.ts`, `jewellery.ts`: armour and shields, rings and neck-pieces. `gear_makers.ts`: the
  colours and makers they are written with. `gear.ts`: all of it merged into `GEAR_ITEMS`.
- `items.ts`: everyday items (arrows, bags, food and drink, quest things, trophies, tools, wood).
  `carcass.ts`: meat and hides. `fish.ts`: `FISH` (where and when each bites) and the fish items.
  `minerals.ts`: metals and gems, and the ore, ingots and stones made from them. `rocks.ts`: the 20 kinds of rock, how each looks and what it gives.
  `smelting.ts`: the furnace: yields, times, fuel, coin, and what metal and stones are in each thing (`MADE_OF`). `gemcutting.ts`: the chances in cutting a gem. `enchanting.ts`: what each gem suits, the buffs, the chances, and what spells do on things. `smithing.ts`, `bowyery.ts`: what can be made, and of what; `making.ts`: chances, times, quality and losses for both. `fixtures.ts`: what can be set up to work at.
  `rpg.ts` merges these, the gear, forage goods, dishes and potions into `ITEMS`, in that order.
- `forage.ts`: the foraged goods and their `HABITAT`. `plants.ts`: `PLANTS` (what each plant
  gives) and `WOOD` (what can be cut). `plant_counts.ts`: written by `npm run maps`.
- `market.ts`: how prices differ between places and how far a shop's asking and paying prices are apart
  (`ASKS`, `PAYS`, `LOCAL`, `SWING_BY_KIND`, `ROUTE`, `SOURCES`). `trade_routes.ts`: written by `npm run maps`
  (`tools/routes.ts`): the danger-weighted road cost between trading places and into each map, and where
  the wild goods are found.
- `ingredients.ts`: what `attributes.ts` cannot work out for an ingredient (colours, kinds,
  poison, inedible, set scarcities, scarcity steps, fish and meat tags).
- `potions.ts`: `POTION_BASES` and how each variant scales them. `potion_recipes.ts`: the
  recipes (`PAIRS`, `PARTS`, `MORE`) and `HINTS`. `dishes.ts`: `DISHES` and meal lengths.
- `spells.ts`: `SCHOOLS`, `SPELLS`, `SUMMONED`. `quests.ts`: `QUESTS`. `towns.ts`: `TOWNS`.
  `shops.ts`: `SHOP_KINDS`. `tailoring.ts`: `TAILORED`, what a tailor makes from the player's cloth. `gifts.ts`: what gifts are worth (`GIFT_OPINION`, `GIFT_WORTH`), `GIFTS_A_DAY`, `HINT_AT`. `chests.ts`: `CHEST_CONTENTS`, and the tiers of treasure `CHEST_LOOT`. `caves.ts`: `CAVES`, the levels of each cave and their bands, and `BANDS`. `sewers.ts`: the sewers: `THEMES`, `SHAPES`, `DEPTH` (how all of it grows), `BOSSES`, `FIXED` (what quests want kept on a level). `charts.ts`: `CHARTS`, the maps for sale and what each shows. `waystones.ts`: `ROCK_RINGS`, the rock rings and the waystone of each. `calendar.ts`: `WEEKDAYS`.
  `company.ts`: `BUILDINGS`, what the player can buy; `COMPANY` and `IDLE_HOURS`, how its people are found, paid and spend the day, and how they work; `ARMED`, the sheets townsfolk work in.
  `hiring.ts`: `PAY`, what people ask to be hired for. `skills.ts`: `CRAFT` and `TRADE`, what Cooking,
  Brewing and Trading give, and `PACE`, how much sooner practice gets a trade's work done.
  `hirelings.ts`: what people for hire are made from: ranks, builds, colours, names, callings, gear, tempers; the inns they stay at, and how they come and go.

Not here: people and their shops and lines (`src/people/`, one file a person), maps
(`maps/*.toml`), skills (`SKILLS` in `rpg.ts`, whose text is worked out from the rules there; the
figures of the other skills sit beside their rules),
and single tuning numbers that sit beside the rule they tune (`rpg.ts`, `trades.ts`, `ai.ts`).

## The sewers

An endless dungeon under Aldermouth, made while the game runs. `generate(seed, level, kit)` (`src/sewers.ts`) gives a
`CompiledMap`, the same thing a map file holds, so walking, drawing and fighting know nothing of it.

- **A floor's map id says all there is to know**: `sewer_<level>_<seed>`. The same id always makes the same
  floor (all chance comes from a seed mixed from it), so a save keeps only the id and what was changed there.
  `kit` is what the generator needs to know of the props (`sewerKit`), since the workers that build maps have no landscape.
- **Steps**: `planOf` picks theme (`themeOf`: never the same three levels running; one level in four a mix, each
  theme in its own part), passages, spaces and size. Then rooms and passages on a half-metre grid, joined, with loops;
  arrival, way down (far off) and well (near) chosen by walking distance; outline and holes traced; walls (`layBlocks` in `src/walls.ts`: a solid
  block in every dark cell that touches the floor, low where a tall one would hide the floor behind it), water, doors and dressing; chests, forage, foes and swarms
  (what comes out of its drain holes: [combat.md](combat.md)), these from numbers of their own. A floor that breaks a rule is tried again from
  the next seed, and after a few tries laid out plainly.
- **Rules every floor keeps** (`npm run sewers` checks them): arrival, way down, well and all chests can be reached by ways
  1.6 m wide; the well near the arrival (`DEPTH.well`, metres on foot), so a run can be ended from where a floor is entered, and without passing a boss; no foe within 12 m of the arrival; no doorway blocked.
- **A run** (`SewerRun`): the grate asks where to start and draws a seed. The next floor is built in a worker while the
  player is on this one. On arriving, everything kept of any other floor (dead, chests, doors, piles, forage) is forgotten. A well,
  or death, ends the run. On a boss's level the way down is shut until the boss is dead (`Door.slain`); a boss once
  beaten gives a start just below it for good (`SewerState.beaten`).
- **One place**: whatever names a place (journal, marks, Continue) sees `sewers` (`placeId`), whose point on the
  island is the grate. The Map shows the floor, as far as the player has explored (`FloorSeen`, `drawFloor`): what lay within `SIGHT` of them (about their lantern's
  reach), not past a wall or a shut door.
- **Strength** by level is in [combat.md](combat.md); themes, treasure and tuning in `maps/MAPMAKING.md` §9.

## Loading

A splash (in `index.html`, so it shows before any script) has a bar that `main.ts` moves on as
the explorer's sheet, what is known of the landscape and the maps' index arrive; once the first map is drawn it
fades to the game with the menu open as a title page (`Game.showTitle`: Continue if there is an
autosave, else Play; Load, New game, Help). Only the explorer's sheet loads at start. A map is placed once the
landscape atlases its props are drawn from are in (`Landscape.need`), which load while it is built; the atlases the first map has no use for
load behind the title page. Each kind a map
spawns comes in when its sheet arrives. Then the maps across its edges and through its doors
are fetched and built (in workers) and their sheets loaded, in the background.

**No picture is decoded on the main thread** (it would freeze the frame it is first drawn in): sheets, their colour variants and
atlases are fetched, decoded and recoloured in a few workers (`pictures.ts`, `decode.worker.ts`), which give back `ImageBitmap`s. An
atlas comes back as its sprites on pages of 2048 px, which any graphics card can hold (`pictureOf` says where a variant is), and its alpha.
Only the colours someone about will wear are made (`Living.coloursIn`, `Game.variants`); whoever comes before theirs are ready waits for
them (`Game.dressedIn`).

**Sheets are kept while their kind may be about** (`Living.kindsAbout`). Past `SHEETS_KEPT` of decoded sheets, those of other kinds are let go, longest
unused first (`Game.trimSheets`, as a region is dropped), and loaded again when next wanted.

## Moving about

- Walk over a map's edge into the map across, with no load (see [maps.md](maps.md)); clicking
  across the edge walks there by a path over the seam. Doors and cave mouths that lead somewhere glow softly on the ground.
- Characters move only along their eight drawn facings so feet stay planted: a path at another
  angle is a slight zigzag between the two nearest facings (at most 0.3 m off the line). Wading
  and mud slow the animation with the body. Running into something stops you rather than
  running on the spot.

## Saving

- Saves are kept in IndexedDB (`storage.ts`: database `odos`, store `saves`, JSON texts by key),
  which has no small fixed limit as `localStorage` has: `odos.hero` (the character), `odos.chests` (chest contents by map and id,
  piles set down on each map, chests and furniture moved, fixtures set up),
  `odos.people` (what people remember: opinions, flags, clock, journal, the player's company, foraged plants, mined rocks, furnaces at work, fished
  water, the wild, horses), `odos.where` (the map and spot the player was last at, noted every few
  seconds and as the page closes, so Continue carries on there), prop states per map, and save slots `odos.save.<n>` (a snapshot of
  all of it plus map and position) with `odos.save.<n>.note` (what the menu lists of it, written in
  the same transaction). Loading or a new game replaces the game in progress and its
  autosave.
- Positions in saved records (a save's position, piles, chests and furniture moved, horses) are world metres,
  like everything the game holds (fished water too); only the journal's places stay in their map's own metres.
- Saves carry `SAVE_VERSION` (`rpg.ts`); another version is discarded unless a migration converts
  it ([below](#releases-and-save-migrations)). **Bump it whenever items, slots, or skills
  change.** Prop states per map (`odos.states`) carry no version of their own.
- The autosave is read once, before the `Game` is made (`openStorage`, then `autosaved`), and from
  then on only written (`writeRecords`: queued in order, all of a call's records or none). Each save
  turns its whole record into JSON there and then, so size still costs time in play.
- Dev console: `indexedDB.deleteDatabase("odos")` and reload clears every save, slots too;
  `game.people.clock = 22` jumps to 22:00 on day 1.

## Releases and save migrations

The released version is `version` in `package.json`. From 1.0.0 on, saves must carry over from one
released version to the next. **Migrations are written only when a new version number is set**, not
for each change along the way.

| Release | `SAVE_VERSION` |
|---|---|
| 1.0.0 | 16 |
| 1.0.1 | 21 |
| 1.0.2 | 22 |
| 1.0.3 | 36 |

- **Between releases**, work as before: bump `SAVE_VERSION` when the save's shape changes, and
  write no migration. Saves made by unreleased builds may be lost.
- **Setting a new version number** (only when the user asks for a release):
  1. Compare the code with the last release for everything that affects a save: the saved shapes
     (`toJSON`/`from` of `Hero`, `Chests`, `People` and `Journal`; `Snapshot` and `Where` in
     `game.ts`), and anything saves refer to that was renamed, moved or removed, whether or not
     `SAVE_VERSION` was bumped: ids (items, spells, skills, quests, people, flags, maps, places,
     props), map positions, and the spawn slots and prop indexes that `wild`, `horses` and
     `foraged` use.
  2. If any of it would lose or break a save, make sure `SAVE_VERSION` is above the last
     release's, and write one migration from the last release's `SAVE_VERSION` straight to the new
     one. Keep the earlier migrations and run them in order, so a save from any release since
     1.0.1 still loads. Convert the autosave keys, every save slot and the companions' `kits`,
     before anything reads them or writes over them.
  3. Test it with a real save from the last release: the autosave (Continue) and a slot.
  4. Set the version with `npm version <x.y.z> --no-git-tag-version`, add its row to the table
     above, and run `npm run build`. Tag the release commit `v<x.y.z>`, for step 1 next time.
- `npm run build` warns (`tools/version_check.mjs`) when `src/`, `public/` or `index.html` differ
  from the release: the version's tag, or with no tag the commit that set the number. Such a
  build is for testing only; don't publish it.
- Migrations are in `src/migrate.ts`: one step for each release, by the `SAVE_VERSION` it starts
  from, run as the page opens (`openStorage` in `storage.ts`, called with `upgradeSave`) on the
  autosave keys and every slot and slot note, before anything reads them, and written back. A step
  changes each part (character, chests, people, where) and each companion's kit; a save of a
  version with no step (an unreleased build's) is left alone and discarded as before.
- **1.0.2** (21 → 22): the beaver's ids are taken out wherever a save names them; the wild's spawn
  slots (and horses' keys) are renumbered in the eight maps whose spawn groups changed; `foraged`
  is dropped for the maps whose props moved.
- **1.0.3** (22 → 36): Aldermouth's spawn slots from group 18 on are renumbered; everything saved in
  the spiders' cave (`int_cave`: the player, piles, bodies, places) is moved with the cave, which
  grew; `foraged` is dropped for every outdoor map; the company's work under way forgets its plants
  and trees by number; Kit's once-only answer keeps its place. What is new (fixtures, furnaces,
  rocks, the sewers, the explored map) starts empty by its defaults.
- **1.0.1 carries no saves over from 1.0.0** (by the user's choice: there were none to keep).
  1.0.0 kept its saves in `localStorage` under the same keys; nothing reads them now, and
  nothing deletes them. Saves must carry over from 1.0.1 on.
