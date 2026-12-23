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
