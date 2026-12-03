# Cooking and brewing

Rules in `src/recipes.ts`, what is made (virtues, boons, draughts, dishes) in `src/dishes.ts`, the
window in `src/cooking.ts` (K, the book's Cooking tab, or a recipe's "Put it in the pot"; paused).
Left: what in the bag can go in a pot (forage, fish, raw meat, bread, cheese) with its signs.
Middle: the pot (2–4 things, the same one more than once if the bag has it; click to add or remove) and Cook / Brew. Right: known
recipes (click to fill the pot; what you lack is marked).

## Cooking (the same in every game)

The pot's fare (`fareOf`: meat, fish, root, greens, fruit, nuts, grain, fungus, sweet, bread,
cheese) is matched against `DISHES` in order; the first fit is made. A dish marked `good` makes
an item that is also bought (bread, `loaf_of_bread` in `rpg.ts`), not a dish item of its own. A poison (`TOXIC`: hemlock,
foxglove, yew, fly agaric...) or a non-food (thistle down, resin, bark) spoils the pot.

| Dish | HP / seconds |
|---|---|
| Hunter's Stew (meat + root, 3+ things, makes two) | 80 / 60 |
| Fisherman's Stew | 65 / 60 |
| Herb-Roast Meat | 60 / 45 |
| Baked Fish with Herbs | 50 / 45 |
| Loaded Trencher | 50 / 40 |
| Mushroom Fry, Hedgerow Pudding | 35 / 35 |
| Sweet Porridge (grain with fruit, nuts or something sweet), Green Pottage | 28 / 40 |
| Bramble Jelly | 22 / 25 |
| Loaf of Bread (two or more grains, nothing else: the bakers' loaf, so it goes in a trencher) | 15 / 20 |

## Brewing (different in every game)

- **Virtues** (`VIRTUES`), each a potion with a boon while it lasts: Fire (Embers: blows and
  arrows burn), Frost (Rime: a third of blows root the foe), Vigour (heals at once and over time),
  Mind (ME at once and twice as fast), Strength (the Ox: harder blows), Swiftness (the Hare:
  faster on foot), Warding (Oak-Skin: defence), Shadow (noticed from less far). Each comes thin,
  plain or strong (`Tier`).
- **Signs** (`signsOf`), visible to anyone: colour (from the item's tint, `hueOf`), sort (herb,
  flower, berry, root, fungus, sap, nut, bark, fish, meat), habitat (`HABITAT` in `forage.ts`: by
  the wayside, by water, in the hedges, from a tree, on dead wood; fish by water), and for some the
  gathering hour (by night, at dawn).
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
the first time is a new recipe (10 XP if found by trying). A failed mix is lost. Every mix is kept
in the journal by its ingredients (`Journal.recipes`, `recipeKey`); a mix that failed before needs
"Brew anyway". The pot keeps its contents while the bag holds more.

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
  (gathered, never bought: no bread, cheese or smoked eel unless nothing else will do)
  (`teachRecipe`: `"potion_fire"`, `"hunters_stew"`); the `recipe` condition (`["hunters_stew", false]`)
  tests for one. `recipe_<dish>` and `recipe_potion_<virtue>` items (`recipeItems` in `rpg.ts`)
  teach the same when read, and the journal notes "from a written recipe".
- Who knows what: Maud (her stew, fish stew and pudding as she likes you; the colour of fire),
  Gilbert (fire and mind lore for 15c; Vigour, Embers, Rime and, to friends, Clear Mind recipes),
  Hedda (colours of vigour, frost, warding), Edwin (frost, swiftness), Ailith (vigour, swiftness,
  shadow; Shadows to a friend), Wystan (strength, warding; the Ox to a friend), Godric (strength,
  shadow); further afield the town cooks and apothecaries sell written recipes.
- `npm run maps` checks the lore can be drawn for 200 seeds, every potion and dish can be taught in
  40 of them (`checkRecipes`), and every `lore`, `recipe` and `{hue:...}` names a real virtue or
  recipe.
