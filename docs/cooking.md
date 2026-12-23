# Cooking and brewing

Rules in `src/recipes.ts`, the potions (bases, variants, recipes, hints) in `src/potions.ts`, the
dishes in `src/dishes.ts`, what an ingredient is in `src/attributes.ts`, the
window in `src/cooking.ts` (K, the book's Cooking tab, or a recipe's "Put it in the pot"; paused).
Left: what in the bag can go in a pot (forage, fish, raw meat, parts, bread, cheese) with its
attributes.
Middle: the pot (2–4 things, the same one more than once if the bag has it; click to add or remove) and Cook / Brew. Right: known
recipes (click to fill the pot; what you lack is marked, and what the recipe makes shows under
the pot with its effects). Right-click an ingredient, in the list or the pot, or a recipe for its
almanac entry; Back there ("‹ Pot") returns with the pot and both lists as they were left.

## Ingredients (`src/attributes.ts`)

`attributesOf(id)` is what anyone can see of an ingredient, shown under its name (`itemtext.ts`)
and used to group the almanac's Foraged tab:

- **Colour**: red, orange, yellow, green, blue, purple, white, brown, dark; from the tint
  (`hueOf`) unless `COLOUR` says otherwise.
- **Kind**: leaves, herb, blossoms, petals, fruit, berry, root, fungus, sap, nut (and seed), bark,
  mineral (salt, coal, brimstone: chipped off rock, and foraged like a plant), seafood (shellfish and crabs), fish, meat, parts (from a carcass or a creature: `PARTS`). A
  foraged good's kind follows its sort (`forage.ts`) except as `LEAVES` (a leaf picked as a leaf;
  a herb is a sweet or physic plant), `PETALS` (picked off the head; blossoms are whole heads),
  `FRUIT` (a tree's or big shrub's; berries are small and soft) and `KIND` say.
- **Habitat**: wayside, field, water, hedge, tree, deadwood, rock (`HABITAT` in `forage.ts`); fish and
  seafood by water.
- **Hours**: the parts of the day (dawn, day, dusk, night) a plant part's `hours` cover for two
  hours or more, or a fish's `when`; none is any hour.
- **Scarcity**: common, uncommon, scarce, rare. A plant's good by how many of its plants the maps
  place (`src/data/plant_counts.ts`, written by `npm run maps`), its share of what the plant gives, its
  hours, and the Foraging level it waits for (`plantScore`); a fish by its waters, hours and bite
  level (`fishScore`); a part by its worth; meat, bread and cheese by `SCARCITY`. A prime grade
  is one step scarcer.
- **Edible**: edible, inedible (`INEDIBLE`, and every part) or poison (`POISON`). Rock salt is edible, and the dishes that want it
  name it, so there is no kitchen need for salt. Only edible
  things go in a dish.
- **Tags**: fish small fry, salt-water or fresh-water (by its waters), prime; meat game, fowl,
  farm (`MEAT_TAGS`), prime.

## Cooking

`DISHES` (`src/data/dishes.ts`, about 210 of them) is matched against the pot in order; the first fit
is made. A dish's `needs` name, each counted once and each filled by a different thing in the pot:

- a **kind** (`NEED_KINDS`: leaves, herb, blossoms, petals, fruit, berry, root, fungus, nut, meat,
  fish, seafood): "any root";
- a **tag** (`NEED_TAGS`: game, fowl, farm, small_fry, salt_fish, fresh_fish): "any game";
- a **class** of the kitchen's own (`NEED_CLASSES`, `KITCHEN` in `recipes.ts`: grain, sweet, bread,
  cheese);
- a **group** (`DISH_GROUPS`): `eels` (eel, smoked eel), `sea_greens` (samphire, sea kale, sea
  beet);
- a **thing by its id** ("venison"); its prime grade counts as the same.

`least` asks for more things in all (any kind, or within `only`); `only` keeps out every need not
listed. The order sets what wins where two dishes fit: dishes that name a meat or fish first, then
those that name a plant, then the kinds and tags alone (pies before stews before roasts), and last
the **generic dishes** (meat with each kind, fish with each, plant pairs, cheese pairs), there so
that most pots make something. `npm run maps` (`checkDishes`) checks every need is real, `only`
and `fed` use real keys, mending runs 20–60 s, and that **every meat, fish and edible plant is
named by some dish** (small fry by the dish that asks for them): a new one needs a dish of its
own. A dish marked `good` makes an item that is also bought (bread, `loaf_of_bread` in `rpg.ts`).
Poisons, things that are no food (attributes.ts: thistle down, resin, bark) and every part of a
beast spoil the pot.

**Prime dishes.** A prime cut or a big fish that fills a need makes `prime_<dish>` ("Prime
Venison Pasty"): the same healing, worth more, and its good `PRIME_FED` (1.5×) stronger
(`primeFed`; shares stay under 80%). `rpg.ts` makes one for every dish that can take one
(`ANIMAL_NEEDS`).

**A meal's good** (`fed`) is a charm like worn gear's (`Charm` in `gear.ts`), but only of the
food effects (`FED_KEYS`): skills, rest regeneration, ME over time (`me`, given back over the
mending time), wards (against ailments, grabs and kinds of creature), light, coin, experience,
speed, riding speed, wade and veil. Potions are for blows, defence and magic. It lasts by the
dish, never set by hand: 5 min (`MEAL_SHORT`) for a drink, a sweet or a snack (healing 22 or
less), 10 (`MEAL_LONG`) for a hearty dish that makes two or heals 75+, else 7½ (`MEAL_GOOD`); the
HUD chip shows the dish's name. `Hero.charm` adds the meal in force to gear and spells (the same
caps); one meal at a time, the last eaten. Healing runs about 55–90 for meat dishes, 45–70 fish,
20–45 plants; pies, stews and broths make two.

**A dish's worth** (`dishWorth` in `recipes.ts`, weights `DISH_WORTH` in `data/dishes.ts`, never
set by hand): what goes in, marked up and shared among what the pot makes, plus so much for its
healing, its ME and its good (each kind of good by its own weight, scaled by how long it lasts).
A need of a kind or tag costs the middle worth of the things that fill it; what `least` asks
beyond the needs, the middle of what may go in. The prime grade is worth `DISH_WORTH.prime` of
the plain one, a written recipe three times the dish (`dishRecipeWorth`, `rpg.ts`). Dishes are
priced when `recipes.ts` loads, once `ITEMS` holds every ingredient's worth.

## Brewing (the same in every game)

**Potions** (`POTION_BASES` in `src/data/potions.ts`, 77 of them) come in families: Blows (Embers, Hoarfrost, Thunder,
Keen Edges, Rime, the Ox, the Hawk, the Wasp), Defence (Mail-Skin, Oak-Skin, the Hare, wards by
damage kind, Spellward, Briar, Leech...), Wards (against a family of creatures: spiders, goblins,
wolves... `<family>_ward`), Life (Vigour, Mending, the Bear, Clear Mind, Deep Well, Wide Mind),
Magic (spell power by school, Starlight, Kindler...), Cures (one ailment each, and proof against
it while it lasts; Loosing against grabs too; Cleansing for all) and Blends of two or three of
these (Salamander, Knight, Archmage).
Each is a charm for its time (`draughtOf`), with HP, ME and cures at once. A base comes as
`potion_<base>_<variant>`: **weak** (0.6× for 60 s), **regular** (1× for 90 s), **strong** (1.6×
for 120 s) or, for some, **long** (1× for 180 s) (`VARIANT_POWER`, `VARIANT_SECS`). A share of
protection is never scaled past whole, and a whole one (a cure's ward) stays whole at every
strength, so only its time changes (`scaleCharm`). A ward against one kind of harm is strong
enough that a strong potion of it (or a strong blend with it) makes you proof against that harm
while it lasts. No potion's proof outlasts it: there is no lasting immunity from brewing. Spell
damage exists only in the energy, fire, frost and beasts schools, so there are spell-power bases
only for those.

**Recipes** (`POTION_RECIPES`, from the rows `PAIRS`, `PARTS`, `MORE`) are 2–4 slots, each a
thing by id or an attribute (`sort:root`, `hue:red`, `home:water`, `time:night`,
`scarce:rare`). Only plants answer an attribute slot: meat, fish, seafood and parts go in only
by name. The size sets what it makes (`plainVariant`):

- 2 things: a weak potion of one effect;
- 3: a regular, strong or long potion of one effect, or a weak blend of two;
- 4: a strong potion of one effect, a strong blend of two, or a weak blend of three.

**A brew** (`brewRecipe`) tries the recipes narrowest first (the fewest brewable things fill
their slots; ties in written order) at the pot's own size, each thing filling one slot; with none,
a pot of 3 or 4 falls back to a smaller recipe, the rest going in as filler. **Scarcity** raises
the result a step (`STRONGER`) when the pot's scarcity, the sum of (scarcity − 1) over its things,
reaches `SCARCE_BUMP` (7). `checkPotions` checks slots are real, recipe ids unique, sizes and
variants follow the rules, no recipe is wholly shadowed by narrower ones, and every one-effect
base has a two-thing recipe.

**Hints** (`HINTS`, with the recipes in `src/data/potion_recipes.ts`) are the fixed brewing lore people tell: a sentence ("Red things lean to fire")
and the bases it points to. The almanac lists those heard.

`npm run potstats` reports how often random pots make something (pairs in full, three and four
by sample), which potions are made most and least, the potion recipes and dishes no random pot made, what a day at the pot is worth at some levels of Cooking and Brewing, and warns where the targets are missed: 80% of
brewing pairs make a potion, about 30% of three-thing brews something better than weak (or a
blend), 90% of pots with meat or fish a dish, 50% of pots of plants alone a dish. Its options are in
[architecture.md](architecture.md#stats-tools).

## Results

A successful mix takes one of each ingredient and gives the dish or potion (if the bag has room).
Cooking and Brewing may add to it ([skills.md](skills.md)): `mix` says what a pot makes, the same for
everyone, and `craft` what it comes to in someone's hands. Anything that fills a pot uses both;
the first time is a new recipe (10 XP if found by trying). A failed mix is lost. The journal
(`Journal.recipes`) keeps a dish by the dish (`dish:<id>`), a potion by its recipe
(`potion:<slots>`), however either was made or taught, and every failure by its ingredients
(`recipeKey`). The cooking window and the almanac show a recipe as its pattern (`keyText`:
"Venison, any grain"; "Anything red, any sap"), and the almanac what it was last made with and,
for a potion's attribute slot, the things you know that fill it. Choosing a known recipe fills the
pot from the bag with things that fit and do make it (`potFor`), else says what is lacking
(`lacking`). A mix that failed before needs "Cook anyway". The pot keeps its contents while the
bag holds more.

Potions are drunk like food, whatever the HP. A potion's `draught` (`potions.ts`) is a charm
(`gear.ts`) for its seconds, and ME, HP (`heal`) and cures at once. Potions in force
(`Hero.potions`, saved) are kept by `base`: another of the same base takes its place, but one
weaker than a base still running is refused, not wasted. Different bases add up with gear, spells
and the meal in `Hero.charm`, so they work where any charm does: harm and freeze in `Game.hit`
(blows and arrows, not spells), damage and defence in `Hero.damage`/`Hero.defense`, speed in the
leg animation (`Game.dress`), veil in `Character.veil`. HUD chips show each one in force.

## Lore in conversations

- **Never write brewing lore into a line by itself.** Say a hint from `HINTS` in the speaker's
  words and record it with the `lore` effect by its id (`"red_fire"` or a list); `npm run maps`
  errors on an unknown hint and on any old `{hue:..}` / `{nature:..}` in a line.
- The `recipe` effect teaches a recipe (`teachRecipe`): for `"potion_<base>"` the base's simplest
  recipe that common things fill; for a dish its pattern, as if found (`"hunters_stew"`). The
  `recipe` condition (`["hunters_stew", false]`) tests for one. `recipe_<dish>` and
  `recipe_potion_<base>` items (`recipeItems` in `rpg.ts`) teach the same when read, and the
  journal notes "from a written recipe".
- **Regular and strong recipes** are taught one by one (`WRITTEN_RECIPES` in `potions.ts`):
  `"potion_<base>_<variant>"` is the first recipe of that base and variant as written in
  `MORE`, `_2` the next (`potion_embers_regular_2`, the flame-maple one). The `recipe` effect and
  condition take these ids, and each has an item, `recipe_potion_<base>_<variant>` ("Recipe:
  Potion of Embers (strong)"), worth 2.5 times what it makes. The condition is true only for that
  very recipe. `npm run maps` (`checkWritten`) checks every one can be had: taught, sold, given,
  dropped by a creature that spawns, or in a chest.
- **Cave recipes.** Some written recipes lie only in a cave's chest (`CHEST_CONTENTS`); `npm run cavestats` lists them.
- **Early recipes.** A new player finds three recipes in the chest by the bed at home (Fish in
  Leaves, Dandelion Pottage, Purging), and Millbrook's starter quests each teach one: Maud's
  nettles (Nettle Soup), Hedda's stone (Goblin-Ward), Annot's horn (Herb-Roast Meat) and Bram's rats
  (Farm Roast in Leaves). Edwin teaches Fisherman's Stew to anyone who has learnt to fish, Maud
  starts teaching at a little liking (opinion 5), and Gilbert's Vigour is the cheapest bought recipe.
- Who knows what: Maud (her stew, fish stew and pudding, Thyme-Roast Fowl and Honey-Fungus Stew as
  she likes you, Nettle Soup for her nettles; red things lean to fire), Gilbert (saps, things
  picked by night, purple flowers, for 15c; Vigour, Embers, Rime and, to friends, Clear Mind
  recipes), Hedda (yellow for lightning, red fruit for warmth, white roots against goblins and
  robbers; Goblin-Ward for the stone), Edwin (blue and white for cold, wet roots against lightning;
  Fisherman's Stew), Annot (Herb-Roast Meat for the horn), Bram (Farm Roast in Leaves for the rats), Ailith (green herbs,
  dark berries, a beast's part wards its kind; the Huntsman to a friend; Honeyed Bear), Wystan
  (brown roots, hard fungi; the Ox to a friend; Soldier's Roast), Godric (brown roots, bark),
  Agatha (blossoms for the mind, water cools), Cuthwin (wayside cures, dawn cleanses, herbs and
  blossoms heal), Godgifu (red for fire, orange kindles), Ebba (water quenches fire, dead wood
  drinks), Elgiva (white blossoms for the frost-wise, the hedge bites), Elfric (the scarcer, the
  stronger), Mildrith (what grows on stone stands against harm, a flower off the rock for sure feet; to a
  friend, salt wards, coal and brimstone burn; the Goat, Easter-Ledge Pudding, Salt Meat). Dishes taught further afield: Dunstan (Woundwort Pottage, Beef Brewis), Leof (Smoked
  Eel on Toast, Eel with Wood-Ears), Gytha (Perch and Arrowhead, Tench in Saltcap; Toad Legs in
  Ramsons for the Sallows toads), Hamo (Pork Sausages, Flame-Glazed Meat), Roger (Seed-Crusted
  Hare), Herbert (Boar and Beechmast, Bear Steak with Rowan), Wybert (Venison with Bilberry Sauce;
  Yule Venison for the Hollin wolves), Bertrade (Mackerel with Ash Keys, Flounder with Sea Kale),
  Godgifu (Elderberry Rob, Salep; Elm Gruel for the scorpion venom), Agatha (Shore Broth, Candied
  Eryngo), Wilfred (Salt-Marsh Mutton for the downs wolves), and for rare plants brought them:
  Sabine (Woodbine Cordial), Tostig (Dressed Crab), Wulfwynn (Goosefoot Porridge), Joan (Elderflower
  Fritters), Wynn (Elderberry Rob), Avice (Mock Fowl), Agnes (Chequer Pottage), Mildrith (Candied Pansies).
- Written potion recipes are sold by the apothecaries: Aelred (Aldermouth: the mind and magic,
  Embers, Rime, the Wizard and Salamander to friends), Elfric (Ashford: Vigour, Mending,
  Stanching, Oak-Skin, the Hare, Mire Ward), Gisela (Hillcrest: Embers, Winter's Cloak, Rime, the
  Ox, Wolf Ward, Frostwise) Ermengarde (Aldermouth: Cooling, Healer's Hand) and by Mildrith under the Greyfells (the Goat).
- Where the regular and strong recipes are found, strong ones mostly to friends:
  - **Sold**: Elfric (healing and cures, the Hare, Oak-Skin, Mire Ward; strong Vigour, Mending,
    Oak-Skin), Gisela (fire, frost, lightning, strength and defence; strong Ox, Embers, White Wolf,
    Rimewright, Storm-Rider; Giant Ward), Aelred (the mind and the schools, Cleansing, a brimstone Wildfire; strong Wide Mind,
    Wizard, Sun-Wine, two Pyromancers, Tempest), Mildrith (Stone Ward, a moss Mending), Ermengarde (Cooling, Loosing, Healer's Hand; strong
    Soldier, Cleansing), Agatha (the hedge and wards: Briar, Beast, Vermin and Spider Ward, the
    Leech, Hawk, Wasp; strong Hedgehog, Huntsman) and Godgifu (Goblin Ward; strong Road-Warden,
    Fen-Walker).
  - **Quests** for rare plants: Wynflaed (Spellward), Elgiva (Frostwise), Ermengarde (Soothing),
    Lettice (Hearth-Ward), Rohese (the Bear), Wido (strong Clear Mind), Aldwin (strong Calling),
    Wenlock (strong Pilgrim), Mildrith (the Goat), Oswin (Cooling with Iceland moss), Aelred (strong
    Rimewright with snow gentian).
  - **Dropped** by what owns the part a recipe names: the brood mother (strong Spider Ward, Hawk),
    the troll (strong Giant Ward, Knight, Giant-Killer), ettins (strong Giant Ward,
    Giant-Killer), the ettin elder (Old Kings, always), the ogre and goblin chief (strong
    Berserker), the wyvern (strong Beastmaster), the dragon (strong Dragon Ward, Salamander), the
    bog lurker and the kraken (strong Lamprey, Fen-Walker), goblin shamans (Kindler, Thunderclap) and, rarely,
    brigands (strong Road-Warden).
- Written dish recipes are sold by the town cooks: Edith (Ashford: the basics, Fowl Broth, Trout
  with Hazelnuts, Acorn-Fed Pork, Jugged Hare), Petronel (Aldermouth: the basics, Eel Pie, Stuffed
  Pike, Birch-Sap Salmon, Beef Collops, Roast Pheasant, Sea Bass with Sea Beet, Huntsman's Pie, Salt-Baked Fish),
  Elfleda (Hillcrest: Mutton Broth, Peppered Goat, Goat with Heather, Cloudberry Curd, Salt Meat), Gisela (Iceland-Moss Jelly) and Aediva
  (the Holly Bush: Venison Pasty, Boar with Crab Apples). About a quarter of the dishes are sold,
  a quarter taught, the best of them (a thing by name, a strong good); the rest are left to find.
- `npm run maps` checks the recipes (`checkRecipes`), that every potion and dish can be taught,
  and that every `lore` and `recipe` names a real hint or recipe.
