# Odos TODO
# Mark each item with "X -" when complete

## Aldermouth Sewers
Read `docs/people.md` and `docs/world.md` for Aldermouth, `docs/combat.md` for creatures, and
`docs/architecture.md` (Maps) for how a map is loaded. Needs Area Improvements phase 1 first (floors
with holes, doors anywhere, doors that open and shut, water indoors, loot tiers, the grate and ladder
props).

An endless dungeon under the city, **generated at random while the game runs**. Every floor is new
each time, it gets harder with depth, and the only way on is down. No depth limit is set; it must be
built and tested to work to level 50.

1. **How a run works**
   - A **run** starts when the player goes down the grate and ends when they leave or die. Leaving
     throws every floor away: the next run is all new (floor plans, themes, foes, chests).
   - **No going back up.** The player arrives in the open, not at a door: they climbed or dropped in,
     and the way shut above them. They must find the **way down** (a stair, ladder, shaft or well,
     to suit the theme), far from the arrival by walking distance.
   - **The way out**: one well on every level, away from both the arrival and the way down, leads up
     to Aldermouth, by the grate. It asks first: "Leave the sewers? They will have changed when you
     come back."
   - **Bosses** on every tenth level, in a large chamber before the way down, which stays shut until
     the boss is dead. The well on that level can be reached without fighting it.
   - **Shortcuts**: kilays offered.
   - **Saving**: a reload brings back the same floor as it was left. The save keeps the run's seed
     and level, and for this floor the player's place, the dead and hurt, chests opened, doors opened
     and things dropped. Floors already left are forgotten.
   - **Dying** ends the run, with the game's usual price of a death. Companions come along as they
     do anywhere else. Creatures killed on a floor stay dead for the run.
   - **The map** (M) shows the floor the player is on, only as far as explored, with the arrival, and
     the well and the way down once seen. It is saved with the floor and forgotten with it.
   - **No rest below**: no beds and no safe rooms. A long run lives on the food and potions brought
     down and what the chests hold.
   - **Depth record**: the deepest level reached is kept for good, over all runs, and shown in the
     journal and at the grate ("Deepest: level 23"). People in town remark on it at 10, 25 and 50.

2. **The way in**: a grate in Aldermouth where it reads naturally (by the river front or in Back
   Lane). A few lines in town about the sewers: the rats, what was lost down there, the old works
   under the city, and that **it is never the same twice** (a curse, or old magic in the works;
   people disagree).

3. **Themes** (at least 5; these 8 to start from). Each sets the floor and wall materials, water,
   light, plants, dressing, creatures, and which shapes it favours:

   | Theme | Feel | Creatures |
   |---|---|---|
   | Mossy drains | wet green stone, channels, drips | rats, rat swarms, leeches, mire toads |
   | Dry brick vaults | old red brick, dust, webs | cave and hunting spiders, centipedes |
   | Fungus galleries | glowing caps, soft floor, dim colour | spore-caps, beetles, bats |
   | Flooded cisterns | wide dark pools, pillars, walkways | gutter lurkers, leeches, crayfish |
   | Dyers' and tanners' drains | stained walls, coloured water, vats | slimes, plague rats |
   | Broken burrows | earth, roots, fallen brick | centipedes, beetles, brood mothers, bats |
   | Warrens | camps, barricades, stolen goods, torches | goblins and their chiefs, brigands |
   | The Old Works | great dressed stone, still machinery | stone golems, scorpions, trolls |

   - Each theme has a range of levels where it is common, so the feel shifts about every ten levels:
     drains and brick near the top, cisterns and warrens in the middle, the Old Works deep down.
     Never the same theme more than two levels running.
   - About one level in four is a **mix**: two or three themes, each with its own part of the floor,
     blending where they meet (moss giving way to dry brick), with the creatures of each in its part.

4. **Shapes**, picked apart from the theme (the theme only weights them), so levels of one theme
   still differ. Each level draws a style for its passages and one for its spaces:
   - Passages: winding or straight; narrow (about 2 m) or wide (up to 6 m); a few loops or many.
   - Spaces: many small rooms, some with doors; a few large open halls; a maze with almost no rooms;
     one great cistern with walkways; or a blend of these in different parts.
   - Size: varied, from about 60 m up to **one map tile (160 m)**, larger more often with depth.
   - Dead ends are worth it: most hold a chest, a forage find or a nest.

5. **Creatures** (art direction: no undead). Use what exists first, then add sewer creatures:
   - New sheets: rat swarm, giant centipede (poison), slime, spore-cap (a cloud of spores), giant
     beetle (armoured: weak to crushing), cave crayfish, and the bosses that need one.
   - Colour variants of existing sheets: sewer leech, gutter lurker (bog lurker), plague rat (poison),
     pale spider.
   - Rats and beetles join the kin `vermin`; centipedes too. New creatures drop something useful
     (a brewing part, a trophy, coins).
   - **Bosses**, a different one each ten levels, with followers of its own: 10 the Rat King, 20 the
     Centipede Queen, 30 the Drowned Lurker, 40 the Goblin King of the Warrens, 50 the Warden of the
     Old Works (a huge golem). Below 50 they come round again in any order, stronger.

6. **Difficulty**: three things grow with depth, all set in `src/data/sewers.ts`:
   - **Kinds**: each has a first level, a level where it is commonest, and a level where it fades out.
   - **Numbers**: packs grow and more of them roam, up to a cap per floor (for fairness and speed).
   - **Strength**: HP, damage and XP are multiplied by level. To start tuning from: at level 50, HP
     x3 and damage x2, **levelling off just past 50** so an endless sewer is not endlessly harder.
     Show it in the name or bar, so a level 40 rat is not mistaken for a level 1 rat.
   - Chest tiers `sewer_1` to `sewer_10` (phase 1), one per five levels, the last for all below 45.
     2–4 chests a level, the best in dead ends and behind bosses. Every tier can hold supplies (food,
     healing and other potions) besides treasure: enough to stretch a run, not to live on.

7. **The generator**: `src/sewers.ts`, in the game itself (this replaces `tools/sewer_build.py` and
   the 50 written maps; `tools/cave_layout.py` no longer needs a `sewer` style). It makes a
   `CompiledMap`, the same thing a map file holds, so walking, drawing and fighting need no changes.
   - `generate(seed, level)` always gives the same floor for the same seed and level. That is what
     makes reloading, testing and bug reports work. All its lists come from `src/data/sewers.ts`.
   - Steps: pick theme, shape and size; lay out rooms and passages on a grid; join them all, then add
     loops; choose the arrival, way down and well by walking distance; trace the floor's outline and
     holes; lay walls, water, doors and dressing; place chests, forage and creatures.
   - Always true: arrival, way down, well and every chest can be reached; nothing is narrower than
     1.6 m; no foe within 12 m of the arrival; no blocked doorways. If a floor fails, try again with
     the next seed, and after a few tries use a plain layout that cannot fail.
   - It runs in the map workers (`fields.worker.ts`), and starts on the next floor while the player
     is on this one, so going down is as quick as any door. `layWalls` moves from `tools/compile.ts`
     into `src/`, for the compiler and the generator to share.
   - Places that assume every map has a file must learn about sewer floors: `Game.fetchMap`,
     `lastWhere` (Continue), `People.wild`, chests and piles (cleared when a floor is left),
     `worldPoint` (marks go to the grate), and the journal (one place, "The Aldermouth sewers", not
     one per floor). The map view shows only the island today, so it needs a view of a sewer floor
     with its own fog (`src/islandmap.ts`, `src/explored.ts`). Bump `SAVE_VERSION`.

8. **Checks**: floors can't be looked over one by one, so a tool tests many of them.
   `npm run sewers` runs the game's own generator:
   - It makes levels 1–50 with at least 20 seeds each, and a few at 60, 100 and 200, and **fails** on
     any broken rule in step 7, with the seed and level to repeat it. It also makes each floor twice
     and fails if the two differ.
   - It **reports** by level: themes, shapes and sizes drawn, walking distance to the way down and to
     the well, foes and their total strength and XP, chest value and supplies, retries and time to generate. It
     warns where a ten-level band is easier or poorer than the one above it.
   - It draws floor plans to `output/sewers/` (arrival, way down, well, chests and foes marked), and
     one sheet with many small plans side by side, to see that levels really do differ.
   - `-- --level 12 --seed 345` for one floor; a development key in the game jumps to any level.
   - `npm run maps` checks the data: every kind, prop, plant and loot tier exists, every level has
     themes and foes to draw from, and sewer creatures and chests count as sources of what they give.
   - In the game: screenshots of each theme, a mixed level and each boss; time to go down a level and
     frame rate on a full 160 m floor; save and reload halfway; leave and come back; die; and one
     run from level 1 to 11.

9. **People and quests**: random floors still hold fixed things. A quest names a **level**, and
   whatever it needs is placed on that level in every run while the quest is under way.
   - **Dodda the ratcatcher** (already in Aldermouth, with no quest yet): a standing bounty on sewer
     rats, then a quest to kill the Rat King (level 10).
   - Someone who lost a family ring down there (in a chest on level 5 or so).
   - A scholar who wants word of the Old Works: an inscription at level 30, and the Warden's seal at
     level 50. Perhaps the answer to why the sewers change.
   - Quest marks point to the grate, and the quest text says which level.
   - Update `docs/world.md`, `docs/quests.md` (quests by level), `docs/architecture.md` (the generator
     and the tool), `docs/combat.md` (strength by depth), a sewer section in `MAPMAKING.md`, and the
     command list in `CLAUDE.md`.

10. **Build it in this order**, each step playable: the generator with one theme and the check tool;
    the run (grate, way down, wells, saving, death); the other themes, shapes and mixes with existing
    creatures; strength by depth and loot; new creatures and bosses; people and quests.



## -----------------  Needs Discussion (Do not implement anything below this line) --------------------------

- Add Excel xlsx export for potionstats, companystats, peoplestats, productstats  put the files under /output so they don't end up in git

- Please look into optimizing the intial load.  Perhaps we can do bundle splitting or lazy load files. 

- Optimize the running game for speed, when running or riding a horse the game freezes for a moment while something is loading.  

- After exploring a swamp for a while and killing some things, I found the game suddenly started running very slow.  It remained slow until I used  map jump to a new location (very near my current one) and then it ran smoothly again.  See if you can replicate this or find a likely source for slowness.

- Remove people who do not have any meaningful interaction with the player.  Or find ways to make them meaningful, perhaps adding quests 

- Only add gift hints for people for whom gifting matters.  Shopkeepers that lower prices or have restricted goods, people that offer quests/recipes/teaching only at friendship levels etc.  If friendship with a person has no benefit then don't have other players give hints to what they like.  

- Propose some ways to improve the employee UI, making it easier to use or more features

- Mobile

- Purchase maps which show areas of the map

- Way to split bundles in inventory

- Pin all creatures and plants

- Add unique features on landscape that is otherwise too monotonous: copses of tree, scattered rocks, a circle of rocks that teleports you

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

## Company ideas
carts, pack horses
improving buildings
selling a building
rival companies
quests for companies


