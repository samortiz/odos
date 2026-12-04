# Skills and trades

Skills grow with use (`SKILLS` in `rpg.ts`). The almanac's Skills tab groups them and shows only
those with some proficiency (a trade once taught, any other once practised). Lessons that raise a
known skill use the `boost` effect; teaching a trade uses `teach`. Conditions `knows`, `skill`,
`skillUnder` and `tool` test what the player knows and carries.

## Weapons and body

- **Weapons**: Sword, Two-Handed Sword, Axe, Dagger, Staff, Bow, Brawling. Each level gives that
  weapon +3% damage and +0.8% attack speed. Practice (`weaponPractice`): swinging at nothing
  teaches levels 1–3, hitting peaceful creatures up to 8, then only foes (more for harder foes,
  by kill XP; little from much weaker ones). Crits count double.
- **Shield**: blocking with a shield worn: 5% +1%/level, up to 45%; a blocked blow does 40%.
- **Toughness**: known from the start (level 1), trained by taking blows, +6 max HP a level.
  Wystan (Millbrook Arms) trains it to 5 for 20c once he likes you.
- **Stealth**: taught by Ailith the huntress; trained by sneaking; noticed 3% less far a level.

## Trades

Trades start at level 0 until taught (`teach`, with a tool sold by the teacher, who also buys the
goods: `buys` in `src/people/trade.ts`). Click the target to walk there and work under a progress
bar; moving, clicking, attacking or being hit stops it. Practice makes work faster, surer and
better.

### Fishing (rod, held in the main hand; Edwin on the Ashford dock)

- Click deep water within 6 m of the bank. You fight bare-handed holding the rod; it is drawn
  only while fishing (the `fish` state, `rod` layer). The cast is `Cast` in `trades.ts`.
- The float rocks; a fish nibbles (small bounce, ripples), then takes (float goes under or is
  drawn away). Strike (click water or float, or Space) within about a second (`strikeWindow`,
  longer with practice); quicker strikes land more (`fishLand`). Striking a nibble loses it; too
  late it is gone, bar `LATE_LAND`. Some nibblers swim off: each fish's own chance (`leaves` in its `FISH` ways, 5–15%). Clicking water in
  reach recasts; further out walks off. It keeps casting until you move.
- **Fish by water** (`FISH`, each from a level): lake roach, perch, bream (3), tench (7), eel (10),
  pike (18, deep); river gudgeon, roach, perch, chub (4), trout (5), grayling (9), eel, salmon
  (25); brook gudgeon, chub, trout, grayling; marsh roach, bream, tench, eel; estuary flounder,
  eel, sea bass (14), salmon; sea flounder, mackerel (6), sea bass. Practice shifts the catch to
  better fish.
- **Where you cast** (`FishingSpot`, `Haunt`, `Map.fishingSpot`): further out bites sooner and
  bigger; deep water, a river's fast middle or slack edge, shade within 2 m of a bridge or dock,
  and where waters meet (bringing the estuary's fish) each suit some fish (`haunts`). Meetings and
  shade bite faster (`biteScale`); big fish (`prime_`, 2.5× worth) are likelier far out, deep and
  at meetings (`bigChance`). Each catch within 8 m adds pressure that rests away over a few game
  hours (`FISH_PRESSURE`). A note describes the spot when it changes, the label over the player
  names its haunts, and after three catches a fish's almanac page says where it lies. The first
  cast names the water ("Fishing Millbrook Lake").
- Who tells you where: Edwin (water by water; "Does it matter where on the water I cast?"),
  Godric, Ailith, Gilbert, Maud, Wystan (salmon, once he likes you).

### Woodcutting (any axe; Godric in Greystone Pines)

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

Click a carcass; one click does both if you know both. Butchery gives meat from creatures folk
eat; skinning gets the hide whole or ruins it. From level 8 some come out prime or fine (2.5×
worth). A workable carcass lies 90 s instead of fading. Yields are the creature's `carcass` in
`defs.ts`. The explorer kneels (`kneel`).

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
  Gilbert to 15 once you are at 8 and he is a friend (80c). Buyers: Hedda (dye plants, fibre),
  Maud (berries, nuts, pot-herbs, good mushrooms), Gilbert (rare simples well, the rest cheaply).
- **Data** (`src/forage.ts`): `PLANTS` keyed by landscape prop name; goods in `GOODS` (merged into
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

## Riding (Hob at the Millbrook paddock, 30c)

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
