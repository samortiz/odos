## Mining
 - Make around 20 different rock types with different graphics.  Each stone has a chance to give any gem or ore but the odds change a lot based on the type of rock it is.  The graphics should give a hint as to what you might find in it. For example a rock with high ruby chance might have red bits, or a rock with gold and silver might have yellow and white streaks in it.   
 - The new rock graphics will replace all the rocks in the game, so the existing rock graphics can be used, or slightly modified as needed. 
 - Some rocks have high chance of one type of gem/ore, others have a medium high chance of a few different gems, or gems mixed with ores.  Some rock types have low chance of everything (plain rocks).
 - Some gems/ores are common and others are rare.  Ores are generally more common than gems, but there is a good amount of overlap between a rare ore and a common gem. 
 - Ores : Copper, Iron, Silver, Gold, Mithril  (from most common to rarest)
 - Gems :  Onyx, Jasper, Amethyst, Opal, Beryl, Sapphire, Emerald, Ruby, Diamond (most common to rarest)
 - Mining is a skill that you can be tought, requires a pickaxe and increases with using a pickaxe
 - Mines stones with pickaxe, and you get rough gems of different sizes (carats) and different amounts of ore (copper:pounds, silver:oz, gold:grains), or nothing your chances of getting more, rarer and larger sizes increase as your skill goes up. 
 - A rock can be mined 2-5 times and then runs out and the graphic changes (similar to plants being picked over)  We may be able to overlay a standard graphic on a mined-out stone.
 - There are richer and poorer areas, and veins of stones of different types (gold, diamonds etc)
 - Every evening there are some landslides in the mountains and areas of rocks/veins change to new random rock-types.  This will be a way to refresh mined out areas and to change poor/rich areas so the user keeps exploring.  I would like any given patch to be refreshed/renewed every 2 weeks on average, but it's random.
 
## Smelting Ore into Ingots
 - smelting skill is tought and you need a furnace for it. 
 - A furnace can be bought and installed in a house you own. 
 - You put ore that you have into a furnace and it can turn it into ingots. 
 - Smelting takes a long time, but gets quicker as your skill improves.
 - You can also melt down items like jewelry, weapons and armor and get ingots and the gems back (with a small amount of loss on ore)
 - You can smelt ingots of copper, silver or gold into coins.  It will require a lot of gold to make one gold coin as they are worth a lot of copper. This needs to be balanced carefully
 
## Gem Cutting 
 - gem-cutting skill needs to be tought and improves with use like other skills. 
 - You need a stone-cutting table to cut gems and make them usable.  The cut size and quality is based on your gem cutting skill and the original stone size.  
 - Attempting to cut a gem has a chance to ruin it, your level improves the chance of cutting it successfully. (maybe 50% chance)
  
## Smithing 
 - smithing is a skill you are tought
 - You can smith but you need a hammer and anvil. The anvil can be bought and put in your house. 
 - You need to equip a hammer and stand at the anvil
 - You can use ingots to make rings, necklaces, weapons, and armor
 - You can add gems to the items you make
 - You can smith weapons and armor with Iron, or Mithril
 - You can smith jewelry with any ore.  
 - The time it takes and chance of success increase with skill level and decrase with difficulty of object.  
 - Adding multiple gems adds difficulty, and more rare ore/gems add difficulty. 
 - Failing to forge can sometimes destroy a gem and can lose some ore, otherwise you have to re-try
 - Trying and failing improves your skill level, trying and succeeding improves your skill more. 
   
## Bowyer
- Bowyery is its own skill, separate from smithing, and you are taught it
- It turns pieces of wood into staves (the weapon), bows and arrows
- It works like smithing: a tool in hand, a bench bought and put in your house, time and success by skill and difficulty, gems can be added
- Bows and staves you make can be enchanted, the same as smithed weapons


## Enchanting
 - Ability to add spells and buffs to rings, necklaces, weapons and armor
 - Enchanting would require an enchanting table, which would need to be bought and added to a house you own.
 - Enchanting is a skill that you need to learn and then increases.  At a low level you can only enchant weak things, and with a high fail chance
 - Each stone is tied to schools or abilities: eg. Ruby-fire, Emerald-Healing, Saphhire-Frost, Diamond:Energy, Amethyst:Summoning, Jasper:Beasts,  Onyx:Stealth/hiding, other stones are combinations or mixed. 
 - Each stone is also related to buffs : strength, speed, defence, damage, HP, ME, block, cures 
 - You would choose an item to enchant, and attempt to enchant it with a spell or buff (or combination), the chances of success depend on your skill, the match between the spell and the stone(s) and the value of the material.  Some make a good match and others don't, the better the match the higher the success chance.  So an energy spell like lighting would be good with a diamond, and mithril would increase even more 
 - You should be able to see your chance of success, so you can try different combinations to improve your odds.
 - Your chance of success is related to your skill level in the related school of magic
 - When enhanting the spell may go wrong and you might get a different spell, or a weaker/stronger version based on the match and luck. If the chance of success is high then it's likely to get stronger versions of the spell or additional or alternate effects. 
 - Once an enchanting is done the weapon cannot be enchanted again. If you want to try again you need to melt it down to an ingot and recover the gems and smith it anew. 
 - Weapons you buy or aquire from the store cannot be enchanted, it's assumed someone already tried and failed. 


## Steps to Implement 

All numbers below are starting values, to be tuned with `npm run minestats` (step 1.7). They live in
`src/data/`, never in the modules. Work through the phases in order: each one can be played and committed
by itself. Phases 1 to 3 give a full loop (mine, smelt, sell); 4 to 6 build on it.

### Decisions

Numbers 1 to 4 and 6 are settled. 5 is a default that the steps assume.

1. **What can be mined**: the Boulder (`prp_003`, about 8,200 on the maps, nearly all in the mountains). These become
   the 20 rock types. Small Rocks (`prp_002`) are painted into the ground, and outcrops, crags and
   mountains (`str_005`, `str_007` to `str_011`) are big set pieces: both stay scenery. Sea Boulders, Barnacled Rock,
   Mossy Boulder, Salt Crag, Coal Seam and Brimstone Crust stay as they are, foraged by hand.
2. **Sizes of gems** go in steps (1, 2, 3, 5, 8, 12 carats), so that gems stack and shops can price them.
   The bigger the step, the rarer.
3. **Two crafts make weapons.** Smithing makes the metal ones: sword, two-handed sword, axe, dagger. Bowyery, a skill of its own,
   makes staves, bows and arrows from wood. Wands stay with the people who make them. In these steps a stave is the finished
   weapon (the game's `staff`); the Yew Stave in the bag is the raw wood.
4. **A failed enchantment leaves the item usable**, as good as it was, but it can never be enchanted again. Each made item
   carries a saved flag, `enchantable`: true when made, false after any try, whether it worked or not.
5. **Only the player mines and crafts** for now. Party members lend a hand at mining as they do at other trades; the
   company's people do not mine. The rules go in `src/work.ts` with no player in them, so this can be added later.
6. **Teachers** are people who already live on the island: first those with nothing else to offer the player, then those
   whose work fits. Each skill has at least three, in different towns (step 6.3).

### How the hard parts work

Four choices shape everything else.

- **A rock's type is worked out, not stored.** The map keeps its boulders where they are pinned. When a region is placed,
  each boulder's type comes from a hash of the save's seed, its patch of ground and the night of that patch's last
  landslide. No map file changes, and the save holds only what has been mined.
- **One drawing, many colours.** Three rock shapes (plain, streaked, studded) are built once with paintable
  parts. The 20 types are paints over them, made by `assetOf` (`src/landscape.ts`) as furniture is.
  `prp_003` itself must not gain states: pinned plants store variant numbers, and new states would shift them.
- **A crafted item's id describes it.** Today an item is only an id, and `ITEMS[id]` is read in about 350 places. So a forged
  thing gets an id such as `made:long_sword.iron.good.ruby3g.fire~125` and its `ItemDef` is built from that id the first time
  it is asked for. Bags, chests, stores, kits and saves need no new shape.
- **Metal is worth more as goods than as coin, and no shop sells ore or ingots.** Otherwise buying metal and
  minting it would print money (step 2.5).

---

### Phase 0: Before starting

- [x] **0.1** Commit or stash the present work: many files are changed and not committed, among them `src/rpg.ts`,
  `src/game.ts` and `src/data/items.ts`, which every phase edits.
- [ ] **0.2** Raise `SAVE_VERSION` (`src/rpg.ts`) once in each phase that adds items, skills or saved fields. Write no
  migration: that waits for the next release (`docs/architecture.md`, Releases and save migrations).

---

### Phase 1: Rocks and mining

#### 1.1 Data: ores, gems and rock types

- [x] New `src/data/minerals.ts`:
  - `METALS`: name, unit, units to an ingot, worth of an ingot, tint, and the toon bands gear is recoloured with (as `C` in
    `gear_makers.ts`).

    | Metal | Ore counted in | Units to an ingot | Ingot worth | Ore worth, a unit |
    |---|---|---|---|---|
    | Copper | pounds | 1 | 10c | 6c |
    | Iron | pounds | 1 | 14c | 8c |
    | Silver | ounces | 1 | 60c | 36c |
    | Gold | grains | 120 | 600c | 3c |
    | Mithril | grains | 240 | 2,400c | 6c |

  - `GEMS`: name, tint, worth base, and (for phase 5) its school and buffs. A well-cut gem is worth
    base × carats^1.6, to the nearest 5c. Bases: onyx 7, jasper 9, amethyst 13, opal 18, beryl 24, sapphire 32, emerald 40,
    ruby 50, diamond 85. At 2 carats this gives an emerald of 120c and a ruby of 150c, which is what they are worth today.
  - `CARATS = [1, 2, 3, 5, 8, 12]`; `CUTS`: poor ×0.5, good ×1, fine ×1.6. A rough gem is worth 30% of a good cut one.
  - `CARAT_ODDS`, how often a rough gem is of each size: 100, 50, 25, 10, 3, 1, smallest to biggest. So at first about one gem in
    180 is of 12 carats. Skill and rich ground lean it towards the bigger (step 1.4).
- [x] Make the items from these lists and merge them into `ITEMS`: `copper_ore`, `copper_ingot`, `rough_ruby_3`,
  `ruby_3_fine` and so on. All stack. Keep the ids `ruby` and `emerald` as the good 2-carat stones, so quests, chests and
  shops that name them still work, and add one function `gemId(gem, carats, cut)` that returns them.
- [x] Give every one `sort: "pouch"`. They must not become ingredients: check that `isIngredient` (`src/recipes.ts`) is false
  for all of them, and that `npm run potstats` prints the same as before.
- [x] New `src/data/rocks.ts`:
  - `RARITY`, the ordinary odds of each find: copper 100, iron 70, silver 30, onyx 22, jasper 18, amethyst 13, gold 12,
    opal 9, beryl 6.5, sapphire 4.5, emerald 3, ruby 2, mithril 1.5, diamond 1.
  - `ROCKS`: the 20 types. Each has a name, shape, paint, `rich` (added to the chance of finding anything), `main` (the
    share of its finds that are its own minerals; the rest come from `RARITY`) and `common` (how often a patch is of this type).

    | Rock | Looks | Its own finds |
    |---|---|---|
    | Fieldstone | plain grey, some moss | none |
    | Dark Slate | plain blue-black | none |
    | Sandstone | plain buff | copper 15%, jasper 10% |
    | Greenstone | green streaks | copper 60% |
    | Rust Rock | rust-brown bands | iron 65% |
    | Ironspar | rust and green streaks | iron 35%, copper 35% |
    | Silver-Veined Rock | pale grey streaks | silver 55% |
    | Gold Quartz | white, yellow flecks | gold 45% |
    | Electrum Rock | yellow and white streaks | silver 35%, gold 25% |
    | Moonvein | dark, with blue-white shining streaks | silver 30%, mithril 20% |
    | Banded Onyx | black and white bands | onyx 60% |
    | Red Jasper Rock | brick-red bands | jasper 60% |
    | Amethyst Rock | violet crystals | amethyst 55% |
    | Opal Rock | brown, milky glints | opal 50% |
    | Beryl Rock | pinkish, pale green crystals | beryl 45%, amethyst 15% |
    | Blue Schist | grey, deep blue crystals | sapphire 40% |
    | Green Schist | dark, bright green crystals | emerald 35%, beryl 15% |
    | Ruby Marble | white, red bits | ruby 35% |
    | Blue Ground | dull blue-grey, clear glints | diamond 25% |
    | King's Stone | dark, crystals of many colours | gold 20%, sapphire, emerald and ruby 15% each, diamond 8% |

  - `GROUND`: how each stretch of country shifts `common`. Greyfells: copper and iron. Greyspine: silver, amethyst, blue schist.
    The Crowns: gold, ruby, King's Stone. Old Mine and dwarf workings: silver and moonvein, richer with each level down.
    Lowlands: nearly all plain.
  - `SLIDES = { hour: 20, chance: 1 / 14 }`, `PATCH` (about 32 m across), `VEIN` (chance, length, width).

#### 1.2 Art: the rocks

- [x] In `sprite_generator/scripts/kit/landscape/rocks.py` add to the `rock` generator: a second seam role (`vein_b`);
  `crystals` (role `crystal`: clusters of small prisms on the upper faces, drawn from `side_rng` so nothing else moves);
  and `scars` (role `scar`: pale pick marks and chips at the foot).
- [x] Add three entries to `data/landscape.toml` with designs, in the `rocks` atlas: `prp_264` Plain Rock, `prp_265` Streaked
  Rock, `prp_266` Studded Rock. Same `collision_radius` as the Boulder (0.55, so walls of rock stay closed), 7 seeds and yaws 0,
  120, 240. States `fresh` (default) and `mined` (seams thin, crystals gone, scars on; same outline).
- [x] The game must know their paintable roles: add `rocks` to `PAINTED_ATLASES` (`scripts/landscape_data.py`), with no two
  roles of a rock sharing a material. Add the new stone, vein and crystal colours to `palette.toml`.
- [x] Build, copy to `public/assets/landscape/`, and look at a sheet of all 20 paints side by side, both states. Each
  must be told apart at zoom 1, and none may look like another's mineral. Check that existing maps are unchanged.
- [x] Add a `pickaxe` and a `hammer` gear layer to the explorer (`data/designs/chr_001.toml`, new `worn_pickaxe` and
  `worn_hammer` parts beside `worn_axe`), swung with the `chop` state. Build only those layers, and copy them over.

#### 1.3 Which rock stands where

- [x] New `src/rocks.ts`, plain functions with no screen or player in them:
  - `patchAt(map, x, y)`: the patch a point is in. Patches are uneven cells in world metres, so they run on across map
    edges. Indoors they belong to the map.
  - `lastSlide(seed, patch, clock)`: the latest evening on which this patch slid, looking back night by night
    (each evening's hash against `SLIDES.chance`; stop after 90 nights and use 0). On average that is every 14 days.
  - `rockAt(seed, map, index, x, y, clock)`: its type, richness and number of strikes (2 to 5). The patch and its last slide
    pick a ground type and a richness (poor, fair or rich); about one patch in three also has a vein, a wandering line in
    which rocks take a second, better type.
- [x] `People` (`src/talk.ts`): add `rockSeed` (random for a new game, and set on load if missing) and
  `mined: Record<map, Record<propIndex, [strikes left, night]>>`. An entry older than its patch's last slide counts for nothing
  and is dropped by `regrow`.
- [x] `src/props.ts`: add `dress(ground, prop, asset, state)`, which swaps a prop's asset, keeping position, index and blockers.
  In `placeProps`, let the game pass a function that dresses each `prp_003` as its rock before the ground is
  painted, so shadows come out right first time. Use `baseVariants` of the new asset, with the old variant number modulo its length.
- [x] Check speed: placing `greyspine` (about 1,660 boulders) should take no noticeably longer than now, and painted
  sheets must be made once each and kept.

#### 1.4 Mining a rock

- [x] `src/rpg.ts`: add `mining` to `SkillId` and `SKILLS` (group trades, with `taughtBy`, `lessons` and `effect`), and to `PACE`.
  Add `"pick"` to `Tool`, and `"pick"` and `"hammer"` to `WeaponKind` (`src/defs.ts`), `WEAPONS`, `LAYER`, `ICON` and
  `WEAPON_SKILL` (both train Axe). Then `hasTool("axe")` and woodcutting stay as they are.
- [x] `src/data/items.ts`: `pickaxe` (main hand, about 120c, a poor weapon) with its own icon.
- [x] `src/work.ts`: `mineRock(rock, level, rng): Haul` and `mineSecs(level)` (6 s, less with practice).
  - Chance of a find: 20% + 1.4% a level + the rock's `rich` + the patch's richness, at most 92% (`MINING.find`).
  - What: the rock's `main` shares first, else `RARITY`. Each level makes the rare ones a little likelier.
  - How much: copper and iron 1 to 5 lb, silver 1 to 4 oz, gold 4 to 40 grains, mithril 3 to 30 grains; gems one at a time,
    their size by `CARAT_ODDS`. Level and richness shift each upward: for gems, each step's odds are multiplied by
    (1 + level / 50) once for every step above the smallest, so at level 50 about one in 14 is of 12 carats.
  - Practice: 2 for a strike with nothing, more for rarer finds.
- [x] `src/trades.ts`: a `mine` kind of `Work`, modelled on `chop`: in `jobAt` (with a pickaxe in hand, a click on a rock;
  without, "You need a pickaxe" or "Take the pickaxe in your hand"), `workStand`, `inReach`, `startWork`, `updateWork` (swinging at
  the rock) and a `mine` method. Untaught, a click does nothing. Strikes go on until the rock is spent or the player moves.
- [x] When spent: the `mined` state, a note ("Mined out"), an entry in `People.mined`, saved.
- [x] The label over a rock under the pointer gives its name, and "mined out" when it is.
- [x] Add a pick-on-stone effect (chips and dust) and the pickaxe to `CONTROLS` in `src/menu.ts`.

#### 1.5 Landslides

- [x] In `Trades.regrow` (every 2 s; the rocks are then changed a few milliseconds a frame, `Trades.settle`), notice when the clock has passed 20:00, or leapt past it in a sleep. For each placed
  region find the patches that slid and dress their rocks anew. Call `terrain.refresh` where the shape changed.
- [x] Rocks on screen change under a burst of dust; the rest change at once. Never move a rock or hurt anyone.
- [x] They change quietly: no message (tried, and taken out).

#### 1.6 Knowing and selling

- [x] Journal and almanac: a **Rocks** group beside Plants, each type listed once the player has come near it, with its picture,
  what it has given and where it was seen. Do the same in `src/reveal.ts` (F9). Ores and gems get groups in Items.
- [x] Buyers: smiths buy copper and iron ore and ingots; Gervase's bank buys silver, gold, mithril and every gem (extend his
  `buys` list from `GEMS`); general stores already buy any goods at the low share. Nobody sells them.
- [x] `tools/routes.ts`: does not count ore as a wild good with one fixed place, since rocks change.
- [x] Teachers of mining and sellers of pickaxes: see step 6.3; done early: Brand (Ashford), Gamel (Hillcrest) and Wace (Aldermouth) all teach it and sell the pickaxe.

#### 1.7 Balance and checks

- [x] New `tools/minestats.mjs` and `.ts` (as `cavestats`), `npm run minestats`: for levels 1, 10, 25 and 50, by country and rock
  type: finds a strike, worth a strike, worth a game hour, how often each mineral turns up, and how the island's patches
  are shared among types over 100 nights. It warns when a patch's mean time between slides is not 12 to 16 days.
- [x] Aim for an average strike worth about 5c at level 1, 11c at level 10, 24c at 25 and 60c at 50 (a load of firewood is 3c). A rich
  patch's marked rocks are worth 3.5 times the usual at level 1, falling to 1.3 times at 50, when everything is found anyway. Compare with fishing and woodcutting at the same levels.
- [x] `npm run maps` checks: every rock's paint and shape exist, every find names a real item, shares in `main` add up to at most 1.
- [x] Boulders in the Old Mine: 10, 14, 16 and 18 on its four levels.
- [x] Play it: mine a rock out, leave the map and come back (still mined), reload (same), sleep three weeks (mostly new).

---

### Phase 2: Fixtures and smelting

#### 2.1 Things that stand in a house

- [x] `ItemDef.fixture`: the landscape asset an item becomes when set up. New `src/data/fixtures.ts`: furnace (`str_041`
  Smith's Furnace, exists), anvil (`prp_175`, exists), bowyer's bench (`prp_182` Workbench, exists), gem-cutting
  table and enchanting table (new, below), with prices. Suggested: bowyer's bench 250c, anvil 400c, gem table 700c, furnace 900c, enchanting table 2,500c.
  The furnace (its own small model, below) and the gem-cutting table are sold so far; each of the others comes with its craft.
- [x] Saved in a new `fixtures: Record<map, { id, item, x, y, yaw }[]>` on `Chests`, beside `moved`. When a room is
  loaded they are added to its props with an `id`, and blockers from `src/props.ts`.
- [x] Extend `placing` (`src/game.ts`) with a `fixture` kind, reusing the chest's code: "Set it up" in the bag's menu, only in a
  building the player owns (`company.at`), R to turn it, not in doorways, on spots people use, or cutting off a bed, the desk
  or the door. A click on one later opens it; its window has Move and Take down (back to the bag).
- [x] The furnace covers 2 × 3 m. Check that it fits in the smallest buildings (the cottage is 7 m square) with
  all else still in reach. It did not fit, so `prp_269` House Furnace is 1.2 × 1.5 m.
  The Net Loft was too full even so: a side table and a crate went, and the big table moved a little, to leave it a corner.
- [x] Art: `prp_267` Gem-Cutting Table (a treadle wheel, small tools, a lamp) and `prp_268` Enchanting Table (dark wood, inlaid
  rings, candles), in the `furnishings` atlas, 4 yaws each.
- [x] The player's furnace burns only while something is in it: teach `tendFires` about it.

#### 2.2 One window for all five crafts

- [x] New `src/workshop.ts` and `workshop.css`, opened by clicking a fixture, drawn like the cooking page: what you
  have on the left (bag and the building's store), the work in the middle, the result with chance, time and what could be lost on
  the right. The game is paused while it is open. Each craft is a page of its own class.
- [x] Without the skill, the window says who teaches it.

#### 2.3 Smelting

- [x] `smelting` skill, taught, in `SKILLS` and `PACE`.
- [x] A furnace runs by the game clock while the player goes about: `People.furnaces: Record<fixture id, { load, made, coins, xp, start, end }>`.
  What goes in leaves the bag at once; what comes out is worked out then, and waits in the furnace.
- [x] Time at level 1 for each ingot: copper 0.5 game hours, iron 0.75, silver 1, gold 2, mithril 4. It falls 1.5% a level,
  down to 30%. (A game hour is 25 s of play.) One load holds up to 20 ingots' worth.
- [x] Fuel: 1 charcoal for each hour; a coal lasts 1.5. Cynric and the smiths already deal in both.
- [x] Yield: 70% of the ore at level 1, up to 95%. Fractions carry over as ore handed back. Practice by the worth of what is made.
- [x] A note when a furnace in a placed room is done, and a chip on the HUD while one runs.

#### 2.4 Melting things down

- [x] What is in each weapon, piece of metal armour and jewel: `MADE_OF` in `src/data/smelting.ts`, written by hand from their texts.
  Leather, cloth and wood have none and cannot go in. **Phases 4 and 5 must add what they make.**
- [x] Melting gives 75 to 95% of the metal by skill, and every gem whole. Whatever the item, the metal given
  back is worth at most half of the item's value. Quest things (`keep`) are refused. Ask before melting anything worn, enchanted or made.

#### 2.5 Coins

- [x] Striking coins at the furnace, with copper, silver and gold ingots:

  | Coin | Ingots needed | Their worth | Coin's worth |
  |---|---|---|---|
  | 8 copper | 1 copper | 10c | 8c |
  | 1 silver | 2 silver | 120c | 100c |
  | 1 gold | 20 gold (2,400 grains) | 12,000c | 10,000c |

  So coin gives about 80 to 83%: a little more than the 80% most dealers pay a stranger, and no more than a friend would.
- [x] Add to `minestats` a check that no round trip makes money: for every item any shop sells, at its cheapest (best opinion, best
  Trading, best local price), what melting and coining it gives must be less than its price. Fail if any does.

---

### Phase 3: Gem cutting

- [x] `gemcutting` skill, taught. Cutting is done at the table under a progress bar (8 s, less with practice), one stone at a time, or
  a stack until stopped.
- [x] Chance to cut it well: 50% at level 1, +1% a level, less 3% for each carat step past the first and up to 10% for the rarer
  gems, kept between 10% and 95%. The window shows it before the player starts.
- [x] Success: the cut stone is one carat step smaller (a 1-carat stone stays 1), or keeps its size: 38% at level 1, up to 70%.
  (Starting from nothing, cutting did not pay until about level 12.) Quality is poor, good or fine by skill and luck.
- [x] Failure: the stone is ruined, or (one time in three) comes out as a poor one two steps smaller, if there is a size so small. Failing gives some practice,
  success more, both by worth.
- [x] Only cut gems can be set in anything. Check in `minestats` that cutting pays on average from about level 5, and
  not by much at level 1: 0.86 of the rough worth at level 1, even at 5, 1.2 times at 10, 1.9 at 25, 3.3 at 50. (Setting stones comes in phase 4.)

---

### Phase 4: Smithing and bowyery

Done. As built, where it differs from the plan below:

- A string or metal is the "material" of an id; the wood is part of the form. Ids look like `made:1.long_sword.iron.fine.ruby.e`; Phase 5
  added the enchantment as one more part.
- Quality goes by how far the roll beat what was needed: over 10%, good; 45%, fine; 75%, masterly. So masterly work needs a chance above 75%.
- The hammer and drawknife are in `src/data/weapons.ts`, as they are held as weapons. A mithril hammer or pickaxe lends 3 levels of its skill.
- The furnace takes a smith's work; only a bowyer's is taken apart at the bench.
- Making from bought wood earns far less an hour than cutting it at every level. No shop sells ingots, so forging from bought metal can't be done.

#### 4.1 Made items

- [x] New `src/made.ts`: `madeId(spec)` and `madeDef(id)`, for `{ form, material, quality, gems[], enchantable, enchant? }`,
  where the material is a metal or a wood.
- [x] `enchantable` is written in the id, so it is saved wherever the item goes (bag, chest, store, kit), and is put on the def as
  `ItemDef.enchantable`. Forging and bowyery set it true. Shop and found gear has no such field, which counts as false. The tooltip says
  "Can be enchanted" or "Cannot be enchanted again".
- [x] Give `ITEMS` a fallback for ids that start with `made:`: a prototype whose getter builds the def once and keeps it.
  Ordinary items stay as quick to read, and lists made with `Object.keys(ITEMS)` (almanac, brewing, stats) never
  see made ones. An id that can't be read gives `undefined`, like any unknown item.
- [x] Go through what else goes by item id, and test each: worn gear on load (`Hero.wornFrom`), chests, stores, piles, companions' kits,
  the hotbar, `charges`, shops' `buysKinds`, gifts, `idOf` in `src/itemtext.ts`, and the journal (group made things under
  one heading, and don't record hundreds).
- [x] Names: "Good Iron Long Sword", "Silver Ring with a Ruby". Later, enchanted: "Iron Long Sword of Embers".

#### 4.2 What can be forged

- [x] New `src/data/smithing.ts`, `FORMS`: name, slot or weapon kind, ingots, gem places, base difficulty, base attack or
  defence, layer and icon. Weapons: dagger, short sword, long sword, two-handed sword, axe, hatchet. Armour: the metal layers
  there are (kettle hat, helm, coif, hauberk, breastplate, bracers, chausses, greaves, buckler, round shield). Jewellery: ring,
  necklace. Tools: pickaxe, hammer.
- [x] Weapons, armour and tools take iron or mithril; jewellery takes any metal, iron too. Mithril: +25% attack or defence and a little
  quicker, in its own pale colours.
- [x] Gem places: ring 1, necklace 3, dagger 1, other weapons 2, helms and shields 1, body armour 3. A gem does nothing until the
  item is enchanted, beyond adding to its worth.
- [x] Quality: rough, good, fine, masterly (attack and defence ×0.9, 1, 1.08, 1.15), by how far the roll beat what was needed.
- [x] Worth: 1.25 × its materials + 4c for each point of difficulty, not the shop gear's formula. An iron long sword is about 42c of iron, and
  at 540c forging would be the best trade on the island by far.

#### 4.3 At the anvil

- [x] `smithing` skill, taught. It needs a hammer in the main hand, and the player standing at an anvil of their own.
- [x] Difficulty = the form's own + the metal's (copper 0, iron 3, silver 5, gold 8, mithril 20) + 3 for each gem and more for rarer
  ones. Chance: 55% + 2% for each level above the difficulty (or less for each below), from 5% to 97%. Time: 10 s + 0.8 s for each point
  of difficulty, less with practice.
- [x] The window shows the chance, time, stats and worth as pieces are chosen. Work is a progress bar with the hammer swinging
  (`chop` with the `hammer` layer) and sparks. Moving stops it, with nothing lost.
- [x] Failure: 15 to 40% of the metal is lost, and each gem has a 15% chance to break. The rest goes back in the bag.
- [x] Practice: full for success, about 40% for failure, both by difficulty, and little from things far too easy.

#### 4.4 What a bowyer can make

- [x] New `src/data/bowyery.ts`, `BOWYER_FORMS`, of the same shape as smithing's `FORMS`, so that `made.ts` and the window treat both alike:

  | Form | Wood | Also needs | Attack | Difficulty |
  |---|---|---|---|---|
  | Walking Staff | 1 Sound Timber | | 7 | 1 |
  | Quarterstaff | 2 Sound Timber | 1 iron ingot | 9 | 6 |
  | Iron-Shod Staff | 2 Sound Timber | 2 iron ingots | 12 | 14 |
  | War Staff | 2 Yew Staves | 1 mithril ingot | 16 | 28 |
  | Short Bow | 1 Sound Timber | string | 5 | 2 |
  | Flatbow | 2 Sound Timber | string | 6 | 5 |
  | Hunting Bow | 1 Yew Stave | string | 8 | 9 |
  | Longbow | 2 Yew Staves | string | 11 | 16 |
  | Greatbow | 3 Yew Staves | string, 1 mithril ingot (tips) | 14 | 30 |

- [x] A string is 2 Nettle Fibre, or 1 Spider Silk for a slightly quicker draw. Wood comes from woodcutting as it does now (Yew Staves
  from level 12), so no new wood items are needed.
- [x] Gem places: 2 on a stave (its head), 2 on a bow (its tips). Like smithing's, they do nothing until it is enchanted. Quality and worth
  follow the rules of 4.2.
- [x] Arrows are made in batches, and are the arrows the game already has, so they stack with bought ones. They have no quality, take no
  gems and can't be enchanted.

  | Batch | Needs | Difficulty |
  |---|---|---|
  | 40 Arrows | 1 Sound Timber, 1 iron ingot | 1 |
  | 20 Broadhead Arrows | 1 Sound Timber, 1 iron ingot | 8 |
  | 20 Bodkin Arrows | 1 Sound Timber, 2 iron ingots | 12 |
  | 20 Fire Arrows | 1 Sound Timber, 1 iron ingot, 2 Pine Resin, 1 Brimstone | 18 |

  Frost, bramble and thunderhead arrows stay with the bowyers who sell them.
- [x] Looks: the `staff` and `bow` layers exist, recoloured by wood as shop bows are, so there is no new art. The first gem tints a stave's head.

#### 4.5 At the bowyer's bench

- [x] `bowyery` skill, taught, in `SkillId`, `SKILLS` and `PACE`. It needs a drawknife in the main hand and the player standing at a bowyer's
  bench of their own.
- [x] `drawknife` in `src/data/items.ts` (about 60c, a poor weapon), and `"drawknife"` in `Tool`. It uses the `dagger` kind and layer, but
  must not count as a skinning knife.
- [x] Chance, time, practice and the progress bar come from the code smithing uses, not a copy: put them in one function that takes the skill and the
  form. Difficulty = the form's own + the gems', as in 4.3. The wood and metal are already counted in the table.
- [x] Failure: 25 to 50% of the wood is lost, at least one piece; the string is kept; metal and gems as in 4.3. A failed batch of arrows still
  gives a quarter of them.
- [x] A bow or stave can't go in the furnace. **Take apart**, at the bench, gives back every gem, the metal less 10%, and one piece of wood. It works
  on made things only, enchanted or not, so a spoiled bow can be made anew.
- [x] Add bowyery to `minestats`: worth an hour at each level, beside smithing and woodcutting. Shops do sell Sound Timber, so check that making things
  from bought wood earns less an hour than cutting it.

---

### Phase 5: Enchanting

Done. As built, where it differs from the plan below:

- The magic is one more part of a made thing's id, so the format is still 1.
- A stave shoots bolt spells only; blasts and areas are cast from the hotbar, as nothing but a bolt can be shot.
- A buff spell leaves a quarter of itself, with a limit for each thing, and `sumCharms` caps the whole: at two fifths a full set was far too strong.
- The easiest matched spell takes about 32% of the time at level 1; a great one, matched, on iron 35% at level 25 and 85% at 50, on mithril 95% at 50.
- A master's best is a tenth to a third above the best found gear in most places. Gloves and leg armour stand out more, as little good is found for them.

#### 5.1 What the stones do

- [x] In `src/data/enchanting.ts`, tie each gem to schools and buffs:

  | Gem | School | Buffs |
  |---|---|---|
  | Onyx | stealth | noticed less, slip a blow |
  | Jasper | Beasts | strength (damage) |
  | Amethyst | Summoning | more ME |
  | Opal | every school, half as strongly | any buff, half as strongly |
  | Beryl | Energy and Healing, half as strongly | block, defence |
  | Sapphire | Frost | ME comes back, defence |
  | Emerald | Healing | more HP, cures (wards against ailments) |
  | Ruby | Fire | fire harm, damage |
  | Diamond | Energy | speed, attack speed, spell power |

- [x] `BUFFS`: each a small `Charm` with a cost. All of them exist in `Charm` (`src/gear.ts`), so nothing new is needed in combat.

#### 5.2 What a spell does on an item

- [x] A table from the spell's effect kind (`SpellEffect`) and the item to what it gives. Say so in the window when a pair does nothing.

  | Spell | On a weapon | On armour | On a ring or necklace |
  |---|---|---|---|
  | bolt | `Edge` harm of its kind, with its chain or burst | resistance to its kind | a charged spell, cast from the hotbar |
  | blast, area | `Edge` burst | thorns | charged |
  | buff | its charm, weaker, while held | its charm, weaker, while worn | its charm, weaker, while worn |
  | heal | `drain` | `hpRegen` | charged |
  | bind, curse | `inflicts` | a ward against that ailment | charged |
  | light | light | light | light |
  | summon, blink, fetch, soothe, befriend, fear | nothing | nothing | charged |

- [x] Bows and staves differ from the "weapon" column:

  | Spell | On a bow | On a stave |
  |---|---|---|
  | bolt, blast, area | `Edge` on every arrow it looses, as the Ember Bow has | a charged spell it shoots, as the Staff of Embers does |
  | buff, light | as any weapon | as any weapon |
  | heal | `drain` | charged, cast from the hotbar |
  | bind, curse | `inflicts`, on every arrow | charged |
  | summon and the rest | nothing | charged |

  A stave's bolts use `charged` (`src/data/weapons.ts`), which the game has; its other spells use `casts`, below. So a stave holds nearly any spell,
  and a bow makes arrows magical whatever kind they are. Where an arrow has an effect of its own, both apply.
- [x] New `ItemDef.casts`: a spell with charges on a worn thing, coming back as a wand's do (extend `chargesOf`), used from the
  hotbar for no ME. Allow it in `hotbarItem` and `castSpell`, and only while worn.

#### 5.3 Enchanting an item

- [x] `enchanting` skill, taught, at the enchanting table. Only items whose `enchantable` is true can be chosen, so shop and
  found gear never can. The spell must be in the player's book.
- [x] One spell, or one or two buffs, or a spell and a buff. Each extra one adds to the difficulty.
- [x] Chance = 20% + 1.2% a level of Enchanting + 0.8% a level of the school (Stealth for onyx) + match + material − difficulty,
  from 5% to 95%.
  - Match: up to +25% when the gems suit, by size and cut; 0 for no gem; −15% when they pull elsewhere.
  - Material: copper, iron and Sound Timber 0, silver and yew +5%, gold +8%, mithril +15%. A bow or stave with mithril in it gets +12%.
  - Difficulty: 10% for the weakest spells to 60% for the strongest, from `spellRank`.
- [x] The window shows the chance and each part of it, changing as things are chosen, so that combinations can be compared.
- [x] Outcome, from how far the roll beat or missed the chance. Success: the spell, and by a wide margin a stronger one (up
  to +25%) or an added buff from the gems. Failure: one time in four another spell of a gem's school, one in four a weaker one (60%), else
  nothing.
- [x] Every try, whatever came of it, swaps the item for the same one with `enchantable` false. Its attack, defence, gems and
  worth stay as they were, and it can still be worn, sold or melted. The window warns of this before the player starts.
- [x] Melting it down gives back the metal and gems, to forge it anew, and the new item is enchantable
  (step 2.4 covers the melting). For a bow or stave, take it apart at the bench instead (step 4.5).
- [x] Practice in Enchanting for every try, and a little in the school.

#### 5.4 Checks

- [x] A small table in `minestats`: chances for weak, middling and strong spells at levels 1, 10, 25 and 50, matched and not. Aim for
  about 30% for the weakest matched spell at level 1, and 95% only near mastery.
- [x] Compare the strongest things a master can make with the best gear in `src/data/`: about as good, not far better. Cap what several
  worn pieces add up to where `sumCharms` doesn't already.

---

### Phase 6: The world, words and finish

Done. As built, where it differs from the plan below:

- 6.1 and 6.3 were done in Phases 1 to 5; made gear carries its colours in its `look`, as all gear does.
- 6.2: goblins and golems, their chiefs and the Warden carry ore, ingots or rough gems; hobgoblins don't. The worth of chests hardly changed.
- 6.4: Osric (iron and copper), Gervase (gems), Hick (rich ground) and Leofwine (slides), besides what the mining teachers say.
- 6.5: F2 shows the ground, Shift+F2 makes the patch the player is on slide. A forced slide is not saved.
- 6.6: who teaches what is in `docs/people.md`, not `docs/world.md`.

- [x] **6.1 Gear is worn**: made gear shows on the explorer and companions in its metal's colours, and the gem's colour on a ring.
- [x] **6.2 Chests and creatures**: a few rough gems, ore and ingots in the cave tiers (`src/data/chests.ts`), and in what golems and
  goblins carry. Run `npm run cavestats` and clear its warnings.
- [x] **6.3 Teachers**, by the `lessons` helper (`src/people/trade.ts`). Everyone in the middle column teaches the skill from nothing.
  People marked * have nothing for the player today but talk and gifts (`npm run peoplestats -- --bare`).

  | Skill | Teach it from nothing | Further lessons |
  |---|---|---|
  | Mining | Brand, mason (Ashford); Gamel*, hedger (Hillcrest); Wace, a mine captain's son (Aldermouth) | Brand to 6, Gamel to 10, Wace to 15 |
  | Smelting | Juliana*, the armourer's wife (Ashford); Hawise*, the weaponsmith's wife (Hillcrest); Sibyl*, the swordsmith's wife (Aldermouth); Cynric, charcoal burner (Greystone Pines, for Millbrook) | Juliana to 6, Hawise to 10, Sibyl to 15 |
  | Gem cutting | Ysolde*, net-maker (Gullhaven); Emma*, the mayor's wife (Hillcrest); Simon*, the banker's clerk (Aldermouth) | Ysolde to 6, Emma to 10, Simon to 15 |
  | Smithing | Osric, smith (Millbrook); Ralf*, weaponsmith's journeyman (Ashford); Baldric, weaponsmith (Hillcrest) | Ralf to 6, Baldric to 10, Bartholomew (Aldermouth) to 15 |
  | Bowyery | Hereward*, boatman (Ashford); Ailward, bowyer (Hillcrest); Hamon, bowyer (Aldermouth) | Hereward to 6, Ailward to 10, Hamon to 15 |
  | Enchanting | Ebba, hedge-wise widow (Ashford); Matilda*, sail-maker (Gullhaven); Wido, the mage's apprentice (Aldermouth) | Ebba to 6, Matilda to 10, Aelfgifu (Aldermouth) to 15, for a friend |

  - Every skill can be learned without going to Aldermouth, which lies beyond the hardest road.
  - Reasons to give the less obvious ones, in their own lines and file headers: Gamel dug for iron with his brother Os before the
    hobgoblins came; Juliana weighs every ounce that goes in Godwin's furnace; Hawise likes metal before it is a sword;
    Sibyl minds Roland's fire; Ysolde polishes stones off the beach at her bench; Emma has her grandfather's cutting wheel; Simon
    checks the bank's gems for flaws; Hereward shapes his own oars and
    poles, and made bows for the lake's fowlers as a lad; Matilda stitches wards into sails; Ebba knows which stones hold a charm.
  - Prices rise with the level of the lesson, and the best want a better opinion. The lessons are offered while they are at home or at work.
  - Tools and fixtures: the lesson sells the pickaxe, hammer or drawknife (`tool` in `Lesson`, so `Tool` needs `"hammer"` too). Each teacher
    from nothing also offers their craft's fixture by a `buy` answer. General stores sell pickaxes; the smiths sell hammers and anvils, and
    Ailward and Hamon drawknives.
  - Fill in `taughtBy` and `lessons` in `SKILLS` to match, and update `ties` or `day` only where a line needs it.
  - Add a check to `npm run maps` (`tools/census.ts`): each of the six skills is taught from nothing by at least three people, in three
    different towns. Those in the country don't count towards the three.

- [x] **6.4 Lines**: people mention the slides, rich ground and what colours in a rock mean. No prices in lines.
- [x] **6.5 Debug**: the give window (F8) can make a forged, carved or enchanted thing; a key shows patches, types and richness over the ground,
  and one forces a landslide.
- [x] **6.6 Docs**, in the same change as each phase: `docs/skills.md` (the six trades), `docs/player.md` (made items, fixtures),
  `docs/magic.md` (enchanting), `docs/company.md` (fixtures in buildings), `docs/world.md` (teachers), `docs/architecture.md` (new files,
  `minestats`), `maps/MAPMAKING.md` (a Boulder on a map is a place for a rock, whose type the game picks) and
  `sprite_generator/docs/landscape.md` (new roles and states).
- [x] **6.7 Last checks**: `npm run typecheck`, `npm run maps`, `potstats`, `productstats`, `cavestats`, `minestats` and
  `npm run build`. Then one play from the first pickaxe to an enchanted sword, saving and loading at each stage.

### Main risks

- **Money.** Mining, coining, forging and bowyery all make coin from nothing. Run the checks in 1.7, 2.5 and 4.5 before moving on.
- **Prop numbers.** `People.mined` goes by a prop's place in its map's list, as `foraged` does. A map rebuilt with props added or
  removed shifts them, so a release's migration must drop `mined` for those maps.
- **Made ids in saves.** Once released, the way an id is written can't change without a migration. Put a format number in it.
- **Room indoors.** Five fixtures won't all fit in the small buildings. That gives the bigger ones a use, but one fixture of each kind
  must fit in each.
