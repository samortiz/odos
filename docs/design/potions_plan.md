# Plan: fixed potions, new attributes, food rework

Implements `docs/design/potions_and_food.md`. Written 2026-12-06 against the working tree (which
already holds uncommitted cooking work: commit that first, so this starts from a clean base).

## Decisions taken

| Question | Decision |
|---|---|
| Seed-drawn lore (`loreOf`, `virtuesOf`, `{hue:}`/`{nature:}`, `lore` effect) | **Removed.** Replaced by *fixed hints* ("red things lean to fire") that are true in every game, said by people, kept in the almanac, and that point toward real recipes. |
| How many potions | **~75 bases** (~56 single-effect + ~20 named multi-effect), **~200 items** with variants. |
| Recipe slots | **Any attribute**: a plant by name, a sort, a colour, a habitat, a time, a scarcity. |
| New fruit / forage | **New props allowed** (sprite_generator art, landscape props, map placement). |
| Fish groups | Sort **seafood = shellfish** (mussels, periwinkles, clams + new). Fish carry tags: small-fry, salt-water / fresh-water, prime, waters (lake, river, marsh, sea), bite time. |
| Food effects | **Strictly the new list.** Resistances, creature wards, dodge, block, thorns, burns, drain, spell power and max ME leave food and become potion effects. |
| Food slots | Dishes ask for the **new sorts** (any leaves, any berry, any game, any fowl…), plus the broad **any meat** / **any fish**. |

Why the count doesn't drive the success rates: rates come from how broad the attribute recipes
are, not how many potions exist. 2-ingredient pots make weak single-effect potions only, so every
single-effect base needs one or more two-slot recipes, and ~150–250 broad two-slot recipes are
enough for 80% of pairs. The count comes from the effect list:

| Effect | Bases |
|---|---|
| Extra damage on blows and arrows: fire, frost, shock, cut | 4 |
| Freeze, harder blows (weapon's kind), crit, attack speed | 4 |
| Defence: cut, pierce, crush, fire, frost, shock, magic, all | 8 |
| Thorns, drain, dodge | 3 |
| Less harm from a family (11 `KIN`) | 11 |
| Heal now, HP regen (even in combat), max HP | 3 |
| ME now, ME regen, max ME | 3 |
| School levels (6), spell damage by school (6) | 12 |
| Cures: poison, bleed, slow, stun, root, fever, burn, all | 8 |
| **Single-effect total** | **56** |
| Named multi-effect potions (e.g. "Salamander's Draught": fire resist + fire blows; heal + energy school) | ~20 |

Variants: Weak / Regular / Strong / Long. Instant-only potions (heal now, ME now, cures) have no
Long. 46 timed × 4 + 10 instant × 3 + 20 named × ~2 ≈ 250 at most. Trim Long from the weaker
families (e.g. some kin wards) to land near 200.

---

## Phase 0: baseline and measuring tools

1. Commit the current work in progress.
2. Add `tools/brewstats` (or a function in `recipes.ts` run by `npm run maps`) that enumerates pots
   and reports:
   - brewing: % of 2-ingredient plant/part pairs that make a potion (target ≥ 80%); % of
     3-ingredient pots making a 2-effect or Regular+ potion (target ~30%); per-base: how many
     recipes reach it, cheapest recipe; ingredients in no recipe;
   - cooking: % of 2–4 pots containing meat or fish that make a dish (target ≥ 90%); % of
     plant-only pots that do (target ≥ 50%);
   - warnings when a target is missed. All later phases are tuned against this report.

## Phase 1: attributes (new `src/attributes.ts`)

One place that says what every ingredient *is*, replacing `signsOf`/`hueOf`-as-lore, `HABITAT`, the
icon-as-sort and the hard-coded `FARE` table.

- **Colour**: red, orange, yellow, green, blue, purple, white, brown, dark. Keep `hueOf(tint)` as
  the default, with a per-item override where the tint lies.
- **Sort**: leaves, herb, blossoms, petals, fruit, berry, root, fungus, sap, nut (nut/seed), bark,
  seafood, fish, meat, parts. A new `kind` on items, separate from `icon` (an icon still draws a
  bell or a bulb). Split rules, so new items are easy to place:
  - *leaves*: a plant's leaf used as a leaf (dock, bramble, holly, strawberry, bilberry leaf, sea
    kale); *herb*: aromatic or physic plants used whole or in sprigs (thyme, ramsons, woundwort,
    wall pepper, nettle tops, samphire).
  - *blossoms*: whole flower heads or sprays (elderflowers, may, clover, lime, heather tips, gorse,
    yarrow flowers); *petals*: petals picked from the head (poppy, cornflower, rose, buttercup,
    kingcup, corncockle).
  - *fruit*: tree and large-shrub fruit (crab apple, sloe, wild cherry, haws, rose hips…); *berry*:
    soft and small berries (bilberry, blackberry, elder, rowan, juniper…).
  - *parts*: from animals (`sort: "pouch"` items now: spider silk, bear claw, rat tail…).
- **Habitat**: wayside, water, hedges, trees, **fields** (new: oats, cornflower, poppy,
  corncockle, fat hen…), dead wood. Fish: water.
- **Time**: dawn, daytime, dusk, night, anytime, from each plant part's `hours` and each fish's
  `when` (computed, no hand list).
- **Scarcity**: Common, Uncommon, Scarce, Rare. **Computed** from forage level `min`, the part's
  weight in its plant, hours open, worth, and how many of its plants the maps place (read from
  compiled maps). Fish from bite level and `where` weights, meat from beast. Optional per-item
  override. The check prints the distribution (aim roughly 40/30/20/10).
- **Edible**: edible, not edible, poisonous (replaces `TOXIC` + `FARE: null`).
- **Fish tags**: small-fry, salt-water / fresh-water, prime (big or rare), waters, bite time.
  **Meat tags**: game, fowl, farm.
- `attributesOf(id)` returns all of it; `slotMatches(id, slot)` answers a recipe slot. Both
  brewing and cooking use them.

## Phase 2: new fruit and filling thin sorts

- Fruit is thin (crab apples, haws, rose hips). Add ~6–8 wild fruits fitting a 1400s island:
  sloes (blackthorn), wild cherry, bullace (wild plum), wild pear, medlar, wild service
  ("chequers"), whitebeam, cornelian cherry. Some are new parts on existing props, the rest are new
  props.
- Seafood (3 items): add e.g. shore crab, shrimp, cockles, oysters (fishing or shore gathering).
- Check every sort has enough members (≥ 5) so attribute recipes have something to bite on.
- Work per new plant: art in `sprite_generator/` (README first), copy to `public/assets/landscape/`,
  `PLANTS` entry, scatter/placement per `maps/MAPMAKING.md`, `npm run maps`, look at previews and
  seams. Update MAPMAKING.md with the new plants.

## Phase 3: effects engine

### Potions in force
- Replace `Hero.boons: Record<Virtue, Boon>` with `Hero.potions: Record<baseId, { item, left }>`:
  many potions at once, **one per base** (drinking the same base again replaces it if at least as
  strong, otherwise leaves the stronger one running). Each contributes a `Charm` summed into
  `Hero.charm` with gear, spells and the meal.
- Instant parts (`heal`, `me`, `cures`) apply on drinking.
- Duration 60–180 s (Long ×2, capped near 300 s).

### New `Charm` fields (`gear.ts`)
- `harm: Partial<Record<DamageKind, number>>`: blows and arrows deal extra harm of a kind
  (generalises `burns`, which then goes).
- `freeze: { chance, secs }`: blows root the foe (from Rime).
- `maxHp` (points).
- `spellHarm: Partial<Record<School, number>>`: spell damage by school, not weapons (`spellPower`
  stays for gear).
- `restRegen`: HP a second **only out of combat** (food).
- `rideSpeed` beside `speed` (food: walk faster on foot or on horseback).
- "Harder blows" is the existing `damage` (weapons only, never spells). Check that `Game.hit`
  doesn't apply it to spells.
- Food's "ME over time": `restoresMe` + `meMends` on the dish, like `heal`/`mends`.
- Caps in `sumCharms` for every new share.

Wiring: `Game.hit` (harm, freeze), `Hero.maxHp`, regen tick (combat flag for `restRegen`), spells'
damage (`spellHarm`), ride speed in `Game.dress`/movement. HUD chips: one per potion in force plus
the meal.

## Phase 4: potions as data (new `src/potions.ts`; `dishes.ts` loses `VIRTUES`)

```ts
POTION_BASES: Record<string, { name; tint; text; effects: Effect[]; instant?: true; hint?: string }>
VARIANTS = { weak: ×0.6 power, regular: ×1, strong: ×1.6, long: ×1 power ×2 secs }
POTION_RECIPES: { id; makes: baseId; variant; needs: Slot[] }[]   // in match order
Slot = "item:<id>" | "sort:<s>" | "hue:<c>" | "home:<h>" | "time:<t>" | "scarce:<min>"
```

- Items `potion_<base>_<variant>`, generated like dishes; value from the base's worth × variant.
- **Size rules** (checked): 2 slots → Weak, single effect; 3 slots → Regular/Strong single, or
  2 Weak effects; 4 slots → Strong/Very strong single, or 2 Strong, or 3 Weak.
- **Scarcity raises strength**: after matching, the ingredients' summed scarcity can bump the
  variant one step (Weak→Regular, Regular→Strong, or add Long). Shown in the recipe text.
- **No meat/fish/seafood by category or tag** in potion slots: by `item:` only (checked). Parts
  are by name as well.
- Matching: generalise dishes' `fillNeeds` to slots; recipes ordered by specificity (named items,
  then sort, then colour/habitat/time); the first fit wins. A pot must fill the recipe's slots
  with *all* its ingredients (no free extras), except as below.
- **3–4 ingredient fallback** (keeps big pots from failing more often than pairs): if no 3/4-slot
  recipe fits but a smaller one fits a subset, the leftover goes in as filler: it makes the
  smaller recipe's potion, and a scarce leftover can still bump the variant. Tune so triples land
  near 30% "better than weak" and most of the rest still make something.
- Authoring order: (1) the 56 single bases with hints and effects; (2) for each, 2–4 two-slot
  attribute recipes following the hints (red+sap → Embers; night+fungus → mind…) plus deliberate
  exceptions; (3) 3/4-slot named recipes for Regular/Strong and the ~20 multi-effect potions;
  (4) run brewstats and tune until pairs ≥ 80% and triples ≈ 30%.
- Failure text keeps today's style ("it curdles…"), chosen by why it failed.

## Phase 5: lore to fixed hints, teaching

- Delete `loreOf`, `virtuesOf`, `HUE_POOL`, `NATURE_POOL`, quirks, `potVirtues`, `brew()`.
  `People.seed` stays if anything else uses it.
- `HINTS: Record<hintId, { text, about: baseId[] }>` ("Red things lean to fire", "What is picked by
  night clears the mind"). The `lore` effect takes a hint id; the almanac lists hints learned.
- Rewrite lines in the ~12 people files that use `{hue:}`/`{nature:}`/`lore`, and the ~20
  `potion_` references (`recipe` effects, conditions) to the new base ids. Who knows what goes in
  `docs/cooking.md` (or `docs/brewing.md`, see Phase 9).
- `teachRecipe("potion_<base>")` returns that base's simplest *fixed* recipe from common
  ingredients. `recipe_potion_<base>` items are regenerated. Shops and teachers are re-pointed (a
  quarter sold, a quarter taught, as for dishes).
- Journal: a potion is known **by recipe id** (like dishes by dish), shown as its pattern
  ("Anything red, any sap"). Failures stay keyed by ingredients.

## Phase 6: food rework (`dishes.ts`, `recipes.ts` cooking half)

- Needs use the new sorts and tags: `leaves`, `herb`, `blossoms`, `fruit`, `berry`, `game`,
  `fowl`, `farm`, `small_fry`, `salt_fish`, `fresh_fish`, `seafood`, plus `meat` and `fish`. Groups
  (`eels`, `sea_greens`) stay where narrower. `grain`, `sweet`, `bread`, `cheese` stay as kitchen
  classes (oats, saps, staples are not a "sort").
- Non-edible, poisonous and parts never go in a dish (checked); a pot holding one spoils as now.
- **Re-assign every dish's `fed`** from the new list only: skills, `restRegen`, ME over time,
  wards (ailments and grabs), light, gold, xp, speed / rideSpeed, wade, veil. Dishes whose identity
  was a resistance (Yule Venison, Burbot Broth…) get the nearest food effect and the theme moves
  to a potion.
- Healing always over time (20–60 s, already the `mends` clamp); no instant food.
- Durations 5–10 min: `MEAL_SHORT` 300, `MEAL_GOOD` 450, `MEAL_LONG` 600; drop the 15/20 min
  overrides. Prime dishes keep `PRIME_FED`.
- Coverage: add generic dishes ("any game + any herb", "any fowl + any berry", "any fish + any
  leaves") until pots with meat or fish ≥ 90% and plant-only ≥ 50% (over edible ingredients).
- Food can't stack (unchanged: last meal wins).

## Phase 7: UI

- Almanac Foraged tab sections: Leaves, Herbs, Blossoms, Petals, Fruit, Berries, Roots, Fungi,
  Saps, Nuts and seeds, Bark; animal tabs: Fish, Seafood, Meat, Parts.
- Item detail and tooltips (`itemtext.ts`): colour, sort, habitat, time, **scarcity**, and
  **Not edible / Poisonous** where it applies; fish and meat tags.
- Almanac potion pages: base, variants seen, known recipes, hints learned.
- Cooking window (`cooking.ts`): potion recipes listed and filled like dishes (`potFor`
  generalised); the result preview names the variant.
- HUD: several potion chips at once; each shows time left.

## Phase 8: saves

- Bump `SAVE_VERSION` (`src/rpg.ts`): items, boons and journal keys all change.
- Migration: old `potion_<virtue>_<tier>` items → nearest new base and variant (fire→fire blows,
  frost→freeze, vigour→heal now, mind→ME now, strength→harder blows, swiftness→ (no potion speed;
  give the value as coin), warding→defence all, shadow→ (food veil; give coin)); boons in force
  dropped; journal potion entries by ingredient re-matched to recipe ids where they still fit,
  otherwise dropped. Dish keys unchanged.

## Phase 9: docs and rules

- `CLAUDE.md` Lines rule: the "never write a brewing sign" rule goes; replace with "say a hint
  with the `lore` effect by hint id".
- `docs/cooking.md`: rewrite the brewing half (or move it to a new `docs/brewing.md` and point to
  it). Attributes and scarcity rules in one place (`docs/cooking.md` § Ingredients), referenced
  from `docs/player.md` (almanac) and `maps/MAPMAKING.md` (new plants).
- `docs/people.md`: the `lore` and `recipe` effects' new arguments.
- `docs/combat.md`: the new charm fields (harm, freeze, restRegen, spellHarm).

## Order and milestones

1. Phase 0 + Phase 1 (attributes, scarcity, almanac sections, item display) — playable, no
   behaviour change yet beyond the UI.
2. Phase 3 engine (charm fields, potions in force) with a handful of test potions.
3. Phase 4 + 5: all potion data, recipes, hints, people lines, teaching; tune with brewstats.
4. Phase 6 food rework; tune with brewstats.
5. Phase 2 new fruit and seafood (art-heavy; can run in parallel with 3–4, and recipes are
   re-tuned once they land).
6. Phase 7 remaining UI, Phase 8 saves, Phase 9 docs; `npm run build`, `npm run maps`, play-test.

## Still open (assumptions used unless changed)

- Pair rate counted over **plants and parts**, including inedible and poisonous plants (potions
  may use them); meat/fish only where named.
- The 3/4-pot filler rule (Phase 4): leftovers are tolerated rather than failing.
- Plant-only food rate counted over **edible** plants only (an inedible one always spoils a pot).
- Swiftness and Shadow potions don't appear in the new potion list (speed and veil are food
  effects now): no potion for them.
- Scarcity is computed, with overrides only where it reads wrong.
