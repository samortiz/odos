# Cooking and brewing

Rules in `src/recipes.ts`, what is made (virtues, boons, draughts, dishes) in `src/dishes.ts`, the
window in `src/cooking.ts` (K, the book's Cooking tab, or a recipe's "Put it in the pot"; paused).
Left: what in the bag can go in a pot (forage, fish, raw meat, bread, cheese) with its signs.
Middle: the pot (2–4 things, the same one more than once if the bag has it; click to add or remove) and Cook / Brew. Right: known
recipes (click to fill the pot; what you lack is marked).

## Cooking (the same in every game)

`DISHES` (`src/dishes.ts`, 108 of them) is matched against the pot in order; the first fit is made.
A dish's `needs` name, each counted once and each filled by a different thing in the pot:

- a **fare** (`fareOf`: meat, fish, root, green, fruit, nut, grain, fungus, sweet, bread, cheese):
  "any meat";
- a **group** (`DISH_GROUPS`): `eels` (eel, smoked eel), `shellfish` (mussels, periwinkles,
  clams), `sea_greens` (samphire, sea kale, sea beet), `small_fry` (minnow, bleak, stone loach,
  sprat, smelt);
- a **thing by its id** ("venison"); its prime grade counts as the same.

`least` asks for more things in all (any kind, or within `only`); `only` keeps out every fare not
listed. The order sets what wins where two dishes fit: dishes that name a meat or fish first, then
those that name a plant, then fare alone (pies before stews before roasts; Loaf of Bread before
Sweet Porridge; Toasted Cheese before Loaded Trencher). `npm run maps` (`checkDishes`) checks every
need is real and that **every meat, fish and edible plant is named by some dish**: a new one needs
a dish of its own. A dish marked `good` makes an item that is also bought (bread, `loaf_of_bread`
in `rpg.ts`). A poison (`TOXIC`) or a non-food (`FARE` null: thistle down, resin, bark) spoils the
pot.

**Prime dishes.** A prime cut or a big fish that fills a need makes `prime_<dish>` ("Prime
Venison Pasty"): the same healing, worth more, and its good `PRIME_FED` (1.5×) stronger
(`primeFed`; shares stay under 80%). `rpg.ts` makes one for every dish that can take one.

**A meal's good** (`fed`, for the dish's `secs`: 5 min for a drink, a sweet or a snack
(`MEAL_SHORT`), 10 for most (`MEAL_GOOD`), 15 for a hearty dish that makes two or heals 75+
(`MEAL_LONG`), 20 for a few given it; the HUD chip shows the dish's name) is a charm like worn gear's (`Charm` in
`gear.ts`): skills, resistances by damage kind, wards against ailments and grabs, families of
creatures, dodge, block, burns, thorns, HP and ME back, max ME, spell power, veil, wade, light, coin
and experience. `Hero.charm` adds the meal in force to gear and spells (the same caps); one meal at
a time, the last eaten. Healing runs about 55–90 for meat dishes, 45–70 fish, 20–45 plants; pies,
stews and broths make two; mending time and worth follow from the healing unless given (`dish`).

## Brewing (different in every game)

- **Virtues** (`VIRTUES`), each a potion with a boon while it lasts: Fire (Embers: blows and
  arrows burn), Frost (Rime: a third of blows root the foe), Vigour (heals at once and over time),
  Mind (ME at once and twice as fast), Strength (the Ox: harder blows), Swiftness (the Hare:
  faster on foot), Warding (Oak-Skin: defence), Shadow (noticed from less far). Each comes thin,
  plain or strong (`Tier`).
- **Signs** (`signsOf`), visible to anyone: colour (from the item's tint, `hueOf`), sort (herb,
  flower, berry, root, fungus, sap, nut, bark, fish, meat), habitat (`HABITAT` in `forage.ts`: by
  the wayside, by water, in the hedges, from a tree, on dead wood; fish by water), and for some the
  gathering hour (by night, at dawn; a fish that bites only by night or only at dawn, `when` in
  `FISH`).
- **The world's lore** (`loreOf`) comes from the game's seed (`People.seed`, new each game, saved):
  each virtue gets one colour and one other sign from those that suit it (`HUE_POOL`,
  `NATURE_POOL`: fire from red/orange and saps, berries or hedges; frost from blue/white and water,
  roots or fish...), no sign shared. An ingredient holds a point of a virtue per matching sign (2
  for "by night"), half again if rare (worth 12c+), and a quarter of ingredients get a random half
  point (`virtuesOf`).
- **A brew** sums the pot's virtues (`mix`): the strongest wins if at least 3 and at least twice
  the next; under 4.5 thin, under 6.5 plain, else strong. Otherwise it fails and says why (nothing,
  virtues fighting, too little). Blind guesses work about one in six.

## Results

A successful mix takes one of each ingredient and gives the dish or potion (if the bag has room);
the first time is a new recipe (10 XP if found by trying). A failed mix is lost. The journal
(`Journal.recipes`) keeps a potion mix and every failure by its ingredients (`recipeKey`), and a
dish once, by the dish (`dishKey`, `madeKey`), however it was made or taught: the cooking window
and the almanac show it as its pattern (`patternText`: "Venison, any grain"; "Any meat, any root,
one more of anything"), the hint to make it again, and the almanac what it was last made with.
Choosing a known dish fills the pot from the bag with things that fit and do make it (`potFor`),
else says what is lacking (`lacking`). A mix that failed before needs "Cook anyway". The pot keeps
its contents while the bag holds more.

Potions are drunk like food, whatever the HP. Boons (`Hero.boons`, saved) last their seconds, and a
weaker potion doesn't cut a stronger one short; HUD chips show them. Strength and warding are in
`Hero.damage`/`Hero.defense`, swiftness in the leg animation (`Game.dress`), shadow is
`Character.veil` (`noticeScale` in `ai.ts`), fire and frost are in `Game.hit` (blows and arrows,
not spells).

## Lore in conversations

- **Never write a sign into a line.** Say it with `{hue:<virtue>}` ("anything red") or
  `{nature:<virtue>}` ("saps and resins"), and record it with the `lore` effect
  (`["fire", "hue"]` or a list), so it is right for the seed.
- The `recipe` effect teaches a mix that works in this world, from common things where possible
  (gathered, never bought: no bread, cheese or smoked eel unless the dish names it); a dish is
  learned as its pattern, as if found
  (`teachRecipe`: `"potion_fire"`, `"hunters_stew"`); the `recipe` condition (`["hunters_stew", false]`)
  tests for one. `recipe_<dish>` and `recipe_potion_<virtue>` items (`recipeItems` in `rpg.ts`)
  teach the same when read, and the journal notes "from a written recipe".
- Who knows what: Maud (her stew, fish stew and pudding, Thyme-Roast Fowl and Honey-Fungus Stew as
  she likes you, Nettle Soup for her nettles; the colour of fire), Gilbert (fire and mind lore for
  15c; Vigour, Embers, Rime and, to friends, Clear Mind recipes), Hedda (colours of vigour, frost,
  warding), Edwin (frost, swiftness), Ailith (vigour, swiftness, shadow; Shadows to a friend;
  Honeyed Bear), Wystan (strength, warding; the Ox to a friend; Soldier's Roast), Godric (strength,
  shadow). Dishes taught further afield: Dunstan (Woundwort Pottage, Beef Brewis), Leof (Smoked
  Eel on Toast, Eel with Wood-Ears), Gytha (Perch and Arrowhead, Tench in Saltcap; Toad Legs in
  Ramsons for the Sallows toads), Hamo (Pork Sausages, Flame-Glazed Meat), Roger (Seed-Crusted
  Hare), Herbert (Boar and Beechmast, Bear Steak with Rowan), Wybert (Venison with Bilberry Sauce;
  Yule Venison for the Hollin wolves), Bertrade (Mackerel with Ash Keys, Flounder with Sea Kale),
  Godgifu (Elderberry Rob, Salep; Elm Gruel for the scorpion venom), Agatha (Shore Broth, Candied
  Eryngo), Wilfred (Salt-Marsh Mutton for the downs wolves).
- Written dish recipes are sold by the town cooks: Edith (Ashford: the basics, Fowl Broth, Trout
  with Hazelnuts, Acorn-Fed Pork, Jugged Hare), Petronel (Aldermouth: the basics, Eel Pie, Stuffed
  Pike, Birch-Sap Salmon, Beef Collops, Roast Pheasant, Sea Bass with Sea Beet, Huntsman's Pie),
  Elfleda (Hillcrest: Mutton Broth, Peppered Goat, Goat with Heather, Cloudberry Curd) and Aediva
  (the Holly Bush: Venison Pasty, Boar with Crab Apples). About a quarter of the dishes are sold,
  a quarter taught, the best of them (a thing by name, a strong good); the rest are left to find.
- `npm run maps` checks the lore can be drawn for 200 seeds, every potion and dish can be taught in
  40 of them (`checkRecipes`), and every `lore`, `recipe` and `{hue:...}` names a real virtue or
  recipe.
