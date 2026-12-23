# Skills and trades

Skills grow with use (`SKILLS` in `rpg.ts`). The almanac's Skills tab (on the book's Person page) groups them and shows only
those with some proficiency (a trade once taught, any other once practised). Lessons that raise a
known skill use the `boost` effect; teaching a trade uses `teach`. Conditions `knows`, `skill`,
`skillUnder` and `tool` test what the player knows and carries.

## Weapons and body

- **Weapons**: Sword, Two-Handed Sword, Axe, Dagger, Staff, Bow, Brawling. Each level gives that
  weapon +3% damage and +0.8% attack speed. Practice (`weaponPractice`): swinging at nothing
  teaches levels 1–3, hitting peaceful creatures up to 8, then only foes (more for harder foes,
  by kill XP, growing only with its square root past 100; little from much weaker ones). Crits count double.
- **Shield**: blocking with a shield worn: 5% +1%/level, up to 45%; a blocked blow does 40%.
- **Toughness**: known from the start (level 1), trained by taking blows, +6 max HP a level.
  Lessons: Wystan (Millbrook Arms) to 5 once he likes you; Dunstan (Ashford) to 7; Captain Edric
  (Hillcrest) to 9 from 3; Sergeant Wymar (Aldermouth) to 12 from 5.
- **Stealth**: taught by Ailith the huntress or Dodda the Aldermouth ratcatcher (who also gives
  lessons to 12 from 5); trained by sneaking; noticed 3% less far a level.
- **Weapon and shield lessons** (Aldermouth, `boost`): Roland the swordsmith (sword, two-handed
  sword, axe, dagger) and Hamon the bowyer (bow), each to 10 from 3; Sergeant Wymar (shield,
  brawling, staff) to 10.

## Trades

Foraging, Cooking, Brewing and Trading are known from the start; the others start at level 0 until taught (`teach`, with a tool sold by the teacher, who also buys the
goods: `buys` in `src/people/trade.ts`). Click the target to walk there and work under a progress
bar; moving, clicking, attacking or being hit stops it. Practice makes work faster (`PACE`), surer and
better. What a try gives is worked out in `src/work.ts`, the same for the player, the party and the
company's people (who get through less of it in a day: [company.md](company.md), Balance). A member of the party who is better at one lends a hand ([party.md](party.md)).

### Fishing (rod, held in the main hand; Edwin on the Millbrook dock, Alnoth in Ashford, Rowena in Hillcrest, Aelfwine in Gullhaven, Gerard in Aldermouth)

Not known at the start. Every town has someone who teaches it and sells a rod with the lesson
(Edwin cheapest, 10 copper for both); rods are also sold in each town's general store and
boatyard. Keep it so when adding a town.

Aelfwine also gives a lesson to 10 (from 5, a friend), Gerard to 15 (from 8).

- Click deep water within 6 m of the bank. You fight bare-handed holding the rod; it is drawn
  only while fishing (the `fish` state, `rod` layer). The cast is `Cast` in `trades.ts`.
- The float rocks; a fish nibbles (small bounce, ripples), then takes (float goes under or is
  drawn away). Strike (click water or float, or Space; while a fish nibbles or has taken, a click anywhere) within about a second (`strikeWindow`,
  longer with practice); quicker strikes land more (`fishLand`). Striking a nibble loses it; too
  late it is gone, bar `LATE_LAND`. Some nibblers swim off: each fish's own chance (`leaves` in its `FISH` ways, 5–15%). Clicking water in
  reach recasts; further out walks off. It keeps casting until you move.
- **Fish by water** (`FISH`, each from a level; worth 4c for a minnow to 150c for a sturgeon):
  lake roach, perch, bleak, rudd (2), bream (3), crucian carp (5), tench (7), eel (10), carp
  (15), burbot (16), pike (18, deep), char (22, deep); river gudgeon, roach, perch, bleak, dace
  (2), chub (4), trout (5), grayling (9), eel, barbel (12), lamprey (13), burbot, sea trout,
  salmon (25); brook gudgeon, minnow, stone loach, dace, chub, trout, grayling; marsh roach,
  rudd, bream, crucian carp, tench, eel, carp, pike; estuary flounder, dab (2), smelt (3), eel,
  grey mullet (11), lamprey, sea bass (14), sea trout (20), salmon, sturgeon (32); sea flounder,
  sprat, dab, herring (3), mackerel (6), pollack (8), grey mullet, cod (12), sea bass, conger
  (17), turbot (28). Practice shifts the catch to better fish.
- **When they bite** (`when` in `FISH`, `dayPart` in `daytime.ts`: dawn 5–8, day 8–18, dusk
  18–21, night 21–5; no `when`, any hour). A fish out of its hours never bites. Every water
  keeps a level-1 fish that bites at any hour (roach, gudgeon, flounder). By day: minnow, bleak,
  sprat, rudd, mackerel, grayling, grey mullet, turbot; dace by day and dusk; perch any hour but
  night; pike and salmon dawn and day; trout, crucian carp, pollack, sea bass at dawn and dusk;
  smelt at dusk; eel and barbel dusk and night; bream any hour but day; tench and carp dawn and
  night; stone loach, herring, lamprey, burbot, conger, sea trout by night; char and sturgeon
  only at dawn; chub, dab, cod at any hour. The almanac's page says when, after three catches.
- **Where you cast** (`FishingSpot`, `Haunt`, `Map.fishingSpot`): further out bites sooner and
  bigger; deep water, a river's fast middle or slack edge, shade within 2 m of a bridge or dock,
  and where waters meet (bringing the estuary's fish) each suit some fish (`haunts`). Meetings and
  shade bite faster (`biteScale`); big fish (`prime_`, 2.5× worth) are likelier far out, deep and
  at meetings (`bigChance`). Each catch within 8 m adds pressure that rests away over a few game
  hours (`FISH_PRESSURE`). The water within 10 m holds a handful of fish (`FISH_STOCK`): take or lose
  them all and it is fished out for a while (`FISH_EMPTY`). What has been fished is `People.fished`
  (`src/fished.ts`), saved, and the same on both sides of a map's edge. A note describes the spot when it changes, the label over the player
  names its haunts, and after three catches a fish's almanac page says where it lies. The first
  cast names the water ("Fishing Millbrook Lake").
- Who tells you where and when: Edwin (water by water; "Does it matter where on the water I
  cast?"; "Does the hour matter?", the dark and first light), Ulf (the sea, by day and by night),
  Gilbert (the coast), Godric (the Pines), Ailith, Maud, Wystan (salmon, once he likes you).

### Woodcutting (any axe; Godric in Greystone Pines, Hubert the Aldermouth carpenter)

Hubert also gives a lesson to 12 (from 6).

With an axe in your hand, click a tree or fallen trunk: the tree under the pointer is cut, never
a plant at its foot. Each load gives firewood, timber from level 3 (standing trees), and yew
staves from a yew at level 12. Three loads a tree per visit. Without an axe in hand a click
forages; a tree with nothing to forage says "Take the axe in your hand to cut wood". Wood is never
cut with the axe in the bag.

A standing tree answers a click only on its trunk (or, for one leafy down to the ground such as a
spruce, its base): a click on the crown passes through to whatever is behind, so close-set trees
can each be picked. The trunk is found in the sprite's pixels (`trunkBox`, `src/landscape.ts`);
shrubs, stumps, logs and bare dead trees answer anywhere on their pixels.

### Mining (a pickaxe in the main hand; Brand the mason in Ashford, Gamel in Hillcrest, Wace in Aldermouth)

Not known at the start. Each teacher also sells a pickaxe with the lesson; Brand gives a lesson to 6 (from 2), Gamel to 10
(from 5), Wace to 15 (from 8). A pickaxe is a poor weapon and trains Axe.

- Any boulder can be mined, and nothing else: not crags, outcrops or a cave's walls. Click one to walk up and strike until it is
  mined out (its look changes, and the label over it says so) or the player moves. Practice makes strikes quicker, finds likelier, bigger and rarer.
- **What a rock is** (`ROCKS` in `src/data/rocks.ts`): 20 kinds, each with its own look, which tells what it mostly gives. Plain
  rocks are most common and give a little of anything. The kind is not on the map: the game picks it (`src/rocks.ts`)
  from the save's own seed (`People.rockSeed`), so two games have different veins.
- **Where** (`GROUND`): ground is divided into uneven patches about 32 m across. A patch takes its main kind from the stretch of country
  it is in, and is poor, fair or rich; some have a vein of a second kind through them. The Old Mine and the dwarf workings hold
  more silver and moonvein the deeper they go.
- **Found elsewhere**: chests hold some ingots and rough gems, and goblins and golems carry them (`src/data/chests.ts`, `src/data/creatures.ts`).
- **What the colours mean** is told by Brand, Osric, Gamel, Wace and Gervase; Hick speaks of rich ground, and Leofwine and Brand of slides.
- **Landslides** (`SLIDES`): each evening some patches slide, each about once a fortnight. All their rocks are new ones, whole again,
  in the same places; nothing moves, nobody is hurt and nothing announces it, though people speak of the hills changing. A slide in sight raises dust. The rocks of a night are changed over some frames (`Trades.settle`).
- What has been struck is `People.mined`, by map and prop index with the night the rock dates from, so a slide clears it.
- **Ore and gems** (`src/data/minerals.ts`): copper and iron by the pound, silver by the ounce, gold and mithril by the
  grain; gems rough, in fixed sizes. Smiths buy copper and iron; Gervase's bank the precious metals and gems; general stores any of it, for less.
- `npm run minestats` shows what a strike is worth by level, country and rock.

### Smelting (a furnace of the player's own; Cynric in Greystone Pines, Juliana in Ashford, Hawise in Hillcrest, Sibyl in Aldermouth)

Not known at the start. Each teacher also sells the House Furnace; Juliana gives a lesson to 6 (from 2), Hawise to 10 (from 5),
Sibyl to 15 (from 8). The furnace is set up in a building of the player's ([company.md](company.md), Things to work at) and
clicked to open its window. Rules in `src/smelt.ts`, numbers in `src/data/smelting.ts`.

- **Three kinds of work**: ore into ingots; old metal melted down (`MADE_OF`: what each weapon, piece of metal armour and jewel
  holds) into ingots and its stones, whole; and ingots struck into coin. Metals can go in together. Anything
  over is handed back: ore stays unspent, and gold and mithril short of an ingot come out as grains.
- **Nothing is left to luck**: the window shows what comes out, how long it takes and what it burns before it is lit. Practice gets
  more of the metal out, sooner; it is earned when the load is taken out, by its worth.
- **Fuel** (`FUEL`): coal, then charcoal. It and the load come from the bag first, then the building's store.
- **It works on by the game's clock** wherever the player is (`People.furnaces`). A chip under the health bar says how long is left and what
  it makes; a message says it is done, at once or on coming back to it. Until it is emptied it can't be moved or taken down.
- Magic in a thing is lost: the window warns and asks twice. What a quest needs can't go in; what is worn has to be taken off first.
- **It must never pay to buy goods to melt or coin**: the metal in a thing is worth at most half of it (`npm run maps` checks), and
  `npm run minestats` warns if any shop's goods at the best terms sell for more out of the furnace.

### Gem cutting (a table of the player's own; Ysolde in Gullhaven, Emma in Hillcrest, Simon in Aldermouth)

Not known at the start. Each teacher also sells the Gem-Cutting Table; Ysolde gives a lesson to 6 (from 2), Emma to 10 (from 5),
Simon to 15 (from 8). The table is set up like the furnace ([company.md](company.md), Things to work at). Rules in `src/gemcut.ts`,
numbers in `src/data/gemcutting.ts`.

- One rough stone at a time under a bar, or all of a kind until stopped. A stone is used up only when its cut is done, so stopping
  or closing the window loses nothing. Cut stones go in the bag, or the store when it is full.
- **The chance** is even for a beginner with a small, common stone; bigger and rarer ones are harder, practice helps, and it is never certain.
- **Cut**, a stone keeps its size or comes out one size smaller, and is poor, good or fine; practice helps with both. **Spoiled**, nothing is
  left, or sometimes a poor stone two sizes smaller. Both teach, a cut much more.
- The window shows all of this for the stone chosen, from the same list of outcomes (`cutOdds`) that the cut is drawn from.
- `npm run minestats` shows what cutting pays by level and size, and warns unless it starts to pay at about level 5. The smallest stones pay from the start.

### Smithing and bowyery (an anvil or a bowyer's bench of the player's own)

Not known at the start. **Smithing**: Osric in Millbrook, Ralf in Ashford and Baldric in Hillcrest teach it, and sell a hammer with the lesson and
then an Anvil; Ralf gives a lesson to 6 (from 2), Baldric to 10 (from 5), Bartholomew in Aldermouth to 15 (from 9).
**Bowyery**: Hereward in Ashford, Ailward in Hillcrest and Hamon in Aldermouth, with a drawknife and a Bowyer's Bench; Hereward to 6
(from 2), Ailward to 10 (from 5), Hamon to 15 (from 9). Both crafts share one set of rules (`src/making.ts`, numbers in `src/data/making.ts`);
what can be made is `FORMS` (`src/data/smithing.ts`) and `BOWYER_FORMS` (`src/data/bowyery.ts`). What a made thing is: [player.md](player.md), Things made.

- **In the window** the player picks a form, a metal (or a bow's string) and cut gems for its places, and sees the chance, time, stats and
  worth of each quality. Weapons, armour and tools take iron or mithril, jewellery any metal.
- **The work is done in the world** (`Trades`, kind `make`), with the hammer or drawknife in the main hand: the figure swings, sparks or shavings
  fly, and a bar fills. Moving stops it and nothing is lost. Done, the window opens again with what came of it. "Keep at it" goes on until
  something runs out.
- **Difficulty** is the form's, the metal's and the gems' together, against the skill's level. A better chance also makes better quality
  likelier. Failure loses part of the metal or wood and may break a gem, but keeps a bow's string; it still teaches something.
- **Arrows** come in batches, and are the game's own, so they stack with bought ones. A failed batch still gives a few.
- **Take apart**, at the bench, gives back a stave's or bow's gems, most of its metal and one piece of its wood. A smith's work is melted down in
  the furnace instead, which asks twice before it takes anything the player made.
- `npm run minestats` shows the best thing to make at each level by the hour, and warns if making from bought stuff ever beats cutting wood.

### Enchanting (an enchanting table of the player's own)

Not known at the start. Ebba in Ashford, Matilda in Gullhaven and Wido in Aldermouth teach it, and then sell an Enchanting Table; Ebba gives a lesson
to 6 (from 2), Matilda to 10 (from 5), Aelfgifu in Aldermouth to 15 (from 9). It lays spells from the player's own book, and small
buffs, on things the player has made: what each does on what is in [magic.md](magic.md), Enchanted things. The rules are in
`src/enchanting.ts`, the numbers in `src/data/enchanting.ts`, the window's page in `src/enchantpage.ts`.

- **One try for each thing**, whatever comes of it: afterwards its `enchantable` is off for good. It is otherwise as good as it was. Made anew from its
  own metal and stones, it can be tried again.
- **What can be laid**: a spell, a buff, two buffs, or a spell and a buff. Two are harder than one.
- **The chance** is made up of the skill, the level of the magic's school (Stealth for onyx's buffs), how well the stones suit it by kind, size
  and cut, what the thing is made of, and how hard the magic is by its rank. The window shows every part. Stones that suit nothing of it are worse than none.
- **Success** by a wide margin makes the magic stronger, or adds a buff of a stone's. **Failure** may leave some other spell the stones
  suit, or the same but fainter; about half the time it leaves nothing.
- Every try is practice, and a little in the magic's school too.
- `npm run minestats` shows the chances by level, and the best a master can make beside the best gear found, and warns where that is far better.

### Butchery and skinning (skinning knife or dagger; Ailith in Millbrook)

Also taught by Hamo (Ashford's butcher, both), Roger (Hillcrest's butcher, butchery; lesson to 10
from 5), Wybert (Hillcrest's forester, skinning; lesson to 10 from 5), and in Aldermouth Herbert
(butchery) and Drogo (skinning), each with a lesson to 14 from 8. Hamo also takes butchery to 8.

Click a carcass; one click does both if you know both. Butchery gives meat from creatures folk
eat; skinning gets the hide whole or ruins it. From level 8 some come out prime or fine (2.5×
worth). A workable carcass lies 5 minutes (`CARCASS_KEEP`) instead of fading; one fallen on a doorstep
is moved out from the door so a click finds it (`Trades.clearOfDoors`). Yields are the creature's `carcass` in
`src/data/creatures.ts`. The explorer kneels (`kneel`).

### Foraging (no tool; everyone starts at level 1)

- Click a plant to gather (kneeling, except at a tree): 2.5 s for a small plant, 4 s for a shrub,
  tree or log at level 1. Each gathering takes one part (root, leaf, flower, berries, sap, bark,
  fungus), sometimes two (`forageDouble`), or spoils (30% at first, `forageSpoil`). Rarer parts
  open with skill ("You don't know what to take from it"). Some parts keep hours: poppy milk
  evening to morning, dewmoss at dawn, ghostlight caps and fern seed by night.
- A small plant is gone once gathered and regrows in 24–48 game hours; a shrub, tree or log gives
  1–3 gatherings then is "picked over" for 36–72 hours. Picks are `People.foraged` (by map and
  prop index), saved and kept across map changes.
- Lessons (`boost`): Ailith to 5 (20c), Hedda to 9 once you are at 4 and she likes you (30c),
  Gilbert to 15 once you are at 8 and he is a friend (80c), Godgifu (Aldermouth) to 12 from 4. Buyers: Hedda (dye plants, fibre),
  Maud (berries, nuts, pot-herbs, good mushrooms), Gilbert (rare simples well, the rest cheaply).
- **Data** (`src/data/plants.ts`, `src/data/forage.ts`; the rules in `src/forage.ts`): `PLANTS`
  keyed by landscape prop name; goods in `GOODS` (merged into
  `ITEMS`, marked `forage`, icon by sort: herb, flower, berry, root, mushroom, sap, nut, bark). A
  part is `{ item, w, min?, hours? }`; a larger plant may set `loads` and `regrow`. `npm run maps`
  checks every plant names a real prop and every part a real item.
- **Where plants grow** is the scatter rules: see `maps/MAPMAKING.md` §4 (which also has the
  steps for adding a plant).
- **Drawing**: small plants are baked into the ground; a gathered one is left out
  (`Terrain.hidden`) and its chunks repainted (`Terrain.refresh`), again on regrowth. A picked-over
  shrub, tree or log shows its `picked` landscape state (`Trades.showPicked`; see
  `sprite_generator/docs/landscape.md`), with its baked shadow moved (`Terrain.refresh(prop,
  before)`). The grown state shows what there is (acorns, mast, keys, blossom, catkins, berries,
  fungi).

### Cooking and Brewing (a pot; everyone starts at level 1)

What a pot makes never depends on skill. The skill of whoever makes it comes after (`craft` in
`src/recipes.ts`; every figure in `CRAFT`, `src/data/skills.ts`), as three chances that grow with
the level up to a top:

- **one more** of what the pot makes;
- **an ingredient left over**, which goes back in the bag;
- **a better grade**: a dish's prime grade from plain things, where it has one, or a weak or regular
  potion a step stronger, where its base comes so. A long potion stays long.

Both are raised by the worth of what is made; a pot that fails teaches a little (`craftXp`). A better
cook or brewer in the party lends a hand ([party.md](party.md)); the Cooking page shows under each
button whose skill it goes by. `craft` takes its random numbers from the caller.

Lessons (`boost`), in the order a beginner would take them: cooking from Maud (Millbrook), Aediva
(the Holly Bush), Ragna (Gullhaven), Edith (Ashford), Elfleda (Hillcrest), Petronel (Aldermouth);
brewing from the apothecaries Elfric (Ashford), Gisela (Hillcrest), Aelred (Aldermouth).

### Trading (everyone starts at level 1)

Each level takes a share off what you pay and adds it to what you are paid, up to a top (`TRADE`,
`src/data/skills.ts`), on top of what their opinion of you does ([people.md](people.md), Shops). It
is always your own skill, never a companion's. It grows by the worth of what you sell, counted as you
leave the shop and without what you bought back (`Shop.leave`). Lessons: Gilbert the pedlar
(Millbrook), then Hugo the wine-merchant (Aldermouth). Keep at least one lesson in one of these three
in every town.

## Riding (Hob at the Millbrook paddock, 30c; Osgod by Aldermouth, with a lesson to 10)

- Click a riding horse to mount; X dismounts and the horse stays. Shift walks (1.8 m/s), otherwise
  it gallops (6.2 m/s), +1% a Riding level up to 40%. Mounted you can't fight, work, sneak, cast or
  use doors. Riding trains the skill, galloping fastest. The horse carries you over the edges between maps.
- A horse left away from its spawn is remembered (`People.horses`, by home spawn slot): it stands
  there, wanders after 6 game hours, and is home a day after (walking there if its spawn's map is live),
  or overnight if you sleep elsewhere. Its spawn is empty meanwhile. Dismounting within 12 m of its
  spawn sends it straight home.
- Drawing: the horse NPC leaves the map while ridden (`Character.mount`); its sheet is drawn with
  the rider sheet over it on the same frame (`RIDER_SHEET`, `chr_033`, with the explorer's gear
  layers).
