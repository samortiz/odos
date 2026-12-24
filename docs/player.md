# The player: book, bag, gear, time

Controls are in the [README](../README.md#controls); `CONTROLS` in `src/menu.ts` is the source.

## The book (`src/book.ts`)

Everything that is not play is one paused window with tabs: Person · Quests · Cooking ·
Party · Almanac · Messages · Map. Person and Cooking have sub-tabs in a row under the tabs (`BOOK_SUBTABS`), each
page opening at the one last shown: Person's Bag, Skills, Spells; Cooking's Pot, Recipes, Lore,
Potions, Foraged, Fish, Provisions, Meat. Each level of tabs has its own colour (set at the top
of `book.css`): gold for the book's, copper for the second row (sub-tabs and the Almanac page's own),
green for the bag's item tabs. Keys open a tab (E Person at the Bag, L Messages, M Map; the
others are opened by mouse); the open tab's key or Esc closes it. Opening it ends a conversation, trade window or work under
way. A single bag icon in the bottom right corner opens the book at the Bag (or shuts it), with a
badge (•) when something on any tab needs you, as the tab itself is marked: a quest moved on, a companion's wages owed. The Almanac is never
marked: there is nearly always something new in it.

- **Messages** (`src/messages.ts`): every line that has floated up over the player (`Game.note`), the latest
  first, by day, with a search. The last few hundred are kept, in the save (`People.messages`); the same line again at once is counted,
  not repeated. Numbers in a fight and what people say aloud are not kept.
- **Map**: opens centred on the player (`IslandMap.lookAtPlayer`); the island (`world.toml`'s overworld) with the player (indoors, at the way in,
  `Game.outside`), quest flags and any place a link asked for (zoomed in on it). With a Wand of Wayfaring used from the bag
  ([magic.md](magic.md#magic-staffs-and-wands)), or always in development, click a place to
  travel there. The wheel or its + / − zoom it (1× to `MAP_ZOOM_MAX`, about the pointer), a drag
  looks about. Names come in as it zooms (`IslandMap.mapNames`): towns, then the island's features
  and waters, then each stretch of country (an outdoor map, not its ", east" parts) from 2.2×,
  then houses, shops and halls at their doors from 4×; one never drawn over another, the more
  wanted first.
  **Only ground explored is shown**: the rest is black, so the island's size is not given away
  and more can be added to it. The ground within `SIGHT` metres of the player outdoors is kept
  in the journal (`src/explored.ts`, cells of `CELL` metres by 160 m chunks of the world, which
  go on in every direction), and each explored cell clears a soft patch of the fog
  (`IslandMap.fogMask`), so its edge fades to black. The map zooms out and pans no further than
  the ground explored (`IslandMap.viewBounds`), except to take in the quest flags and a place a
  link asked for, which show in the dark. Names, clicks to travel and the desk's picked places
  only count on explored ground; the almanac's small maps have the same fog. A save from before
  this counts every outdoor map its journal has a place in as explored (`Game.seedExplored`);
  F9 in development explores the whole island.
  **Maps to buy** (`map_<id>`, `src/data/charts.ts`: what each shows; the general stores, Gilbert and Hick sell them)
  show their part of the island when read, and are used up; some people draw a stretch on it in talk (the `chart`
  effect). A Wand of Wayfaring does not go to a map known only that way (`Journal.charted`), until the player has been.
  **Pins**: right-click the map (or the pin button, then a click) to put one in and name it, or on a pin to rename or
  remove it (`Journal.pins`; `Book.openPin`, `IslandMap.setPin`). They show with their names, in the dark too.
- **Almanac / Quests**: below; the almanac (`src/almanac.ts`) draws the Almanac page (People,
  Wildlife, Plants, Items, Gear), Quests (its quest view), Person's Skills and Spells and
  Cooking's tabs but the Pot (`sectionOf`): a link to an entry on another page turns the book
  there. A quest's place link turns to the Map with the place ringed; a recipe's "Put it in the
  pot" turns to Cooking's Pot.
- **Person's Bag / Party**: `src/panel.ts`. **Cooking's Pot**: [cooking.md](cooking.md).

The HUD (top left) keeps HP, ME, XP, level, time, purse, the party's health, and chips for what is
in force (potions, a good meal, food still mending, bait, ailments, spells), each with the time
left; hovering on a chip shows what it does (`Game.hudChips`). HUD, names, bars and floating text draw after the light map.

## Hotbar (`src/hotbar.ts`)

Eight squares along the bottom, keys 1–8 or click. Holds what is used from the bag at a click
(food, drink, potions, bait, a wand of travel, an enchanted thing that casts: `hotbarItem` in `rpg.ts`) and spells
(`HotbarEntry`: `{ kind: "item" | "spell", id }`); anything else is refused. Fill a square by
dragging from the bag, a chest or the book: a spell from In your book (top of the Person page's
Spells tab), or any such item from its Almanac or Cooking entry (for each, its row, or the icon
and name heading its page). Drag to swap, drag off the bar
(anywhere but a square) or right-click to empty. Using an item consumes one from the bag (`Hero.consume`); an empty item
square stays greyed so buying more refills it. An item sits in one square at a time. Spell
squares show ME cost, grey out when uncastable (tooltip says why) and shade during cooldown.
Saved as `Hero.hotbar`; a new character starts with a Healing Potion, bread, and Magic Missile.
Hidden during conversations, shops, gift window, menu, sleep and falls; stays under the open book
(for dragging), with spells held while it is open.

Left of square 1, set apart, the **hand**: what the main hand holds (weapon or tool; a spell, with
its ME cost, greyed when it can't be cast; a faded glove for fists). Click it for a list of the
main-hand items and spells in the Equip squares (below; one row each, with attack, "tool" or ME) and
"Put it away" (into a free Equip square, else the bag, or for a spell only the book:
`Hero.putAway`); a row swaps it with what is held (`Hero.hold`, so a two-hander still puts a shield
away). A click elsewhere shuts the list. Q in play takes up the next one in the Equip squares
(`Hotbar.cycle`, which remembers the square it took from, so repeated presses go round them all)
and says what is in hand. A spell dropped on the hand (from the book or a hotbar square) goes into a
free Equip square and is taken up. A spell in hand leaves the hands empty and is cast with a right
click ([magic.md](magic.md), Casting).

With a bow in hand (`Hero.usesArrows`), a square off the bar's left end shows the **arrows** it
shoots next and how many are left (faded, 0: none equipped). Click it for a list of those in the
Arrows squares (below) and click a row to shoot that kind (`Hero.chooseArrows`).

## Bag and gear (`src/panel.ts`)

The Person page's Bag: character sheet (portrait with worn gear either side; click to turn it;
the Equip squares; level, XP, HP, ME, attack, defence, purse), the bag, and
beside it an open chest, or the character sheet of a companion or employee ([party.md](party.md)). With nothing open beside it the bag is twelve
squares wide (its tabs on one line); a chest or kit narrows it to six (`.bagview.wide` in
`panel.css`; six under 900 px). Click an item to wear, eat, drink or read it (arrows:
equip and shoot these next); right-click for its menu; drag between squares and gear slots;
click a slot to take it off. Hover for details and, for gear, what wearing it changes.

- **No carry limit**: the player's bag never fills. It shows at least `BAG_SIZE` (24) squares
  and always an empty row (`BAG_ROW`, 12) at its end, growing a row as the last is taken (`Hero.tidy`). There
  are no bags or chests to carry. A companion's short bag (`MEMBER_BAG`) does fill.
- **Tabs**: All, Gear, Foraged, Fish, Meat, Potions, Dishes, Food, Other (`ITEM_TABS`, `itemTab`
  in `panel.ts`; a kind's tab shows only while you carry some), each scrolling past eight rows and
  keeping its own scroll. A kind's tab shows its items, then empty squares to drop into.
- **Equip**: four squares under the gear (`Hero.ready`, `READY_SIZE`) for main-hand items and
  spells kept ready: the hotbar's hand lists them and Q goes round them (above). Drag an item in
  from the bag or the main-hand slot, click one to take it up, drag it back to the bag. They are not
  in the bag, so shops never offer to buy them. A spell (`Hero.readySpells`, a square holds an item
  or a spell) comes from a hotbar square dragged here, the hand (above), or "Keep ready in Equip" on
  its page in the book; let go anywhere but on Equip or the hand it leaves the square (it stays in the book; on
  the hotbar, it goes there). Wearing a
  main-hand item another way while a spell is held sends the spell back to a free square.
- **Arrows**: four squares under Equip (`Hero.arrows`, `ARROWS_SIZE`), a stack of one kind to each;
  a bow shoots only from these. Click arrows in the bag or drag them here to equip them; click a
  square to shoot that kind next (marked ➶); drag back to the bag to put them away. Arrows bought,
  found or pulled out go to their kind's square, else a free one, unless the bag already holds
  some of that kind (`Hero.add`). Like Equip, they are not in the bag.
- **Splitting a stack** (`split` in `rpg.ts`): Ctrl+click halves it, into a free square, or into the chest or kit that
  is open (or out of it, from theirs); Ctrl+drag puts the half in the square it is dropped on. The right-click menu
  has the same, and one at a time. Dragging a stack onto its like puts them together again.
- **Right-click menu** (`Panel.menuFor`): on any item in the bag, gear, Equip, a chest or a kit:
  what a click does, then whatever else applies (the hotbar, Equip, setting it down), and last
  its **Almanac entry** (`Almanac.lookUp`): the book turns to whichever tab lists it. Back, there
  reading "‹ Bag", returns to the Bag at the tab and scroll left, with the chest or kit still open. Cooking's Pot
  does the same at a right click, with no menu ([cooking.md](cooking.md)).
- **Setting things down**: "Set it down…" in a bag item's menu and the book shuts; click a clear, dry spot
  on the map to set the stack down there (further than `PLACE_REACH` away, the player walks up
  first); right-click or Esc keeps it. Shift+right-click drops it at your feet (a clear dry spot
  a metre or so away). Either way it lies as an icon pile; click to pick up. Piles are saved per
  map with the chests (`Chests.pilesOn`): indoors they stay, outdoors they are gone after
  `PILE_HOURS` (3 days).
- **Moving furniture**: in a building of your own, B ([company.md](company.md), Moving furniture). An open chest's header has Move too, for the chest alone.
- **Coins**: in copper; 100 copper = 1 silver, 100 silver = 1 gold. Millbrook deals in copper;
  only its best wares cost silver. A death costs a quarter of the purse (`DEATH_PURSE_LOSS`,
  on rising). There is nowhere to keep coin but the purse.
- **Gear slots**: head, neck, body, legs, feet, main hand, off hand, hands and two rings
  (`ring`, `ring2`; `SLOT_NAMES` in `rpg.ts`). A ring goes to the first free hand
  (`Hero.slotFor`), or onto the slot it is dragged to (`fitsSlot`).
- **Stats**: a swing does 75–125% of the weapon's attack, raised by its skill. Defence is the sum
  of worn armour (and gear magic) and takes D / (D + 30) off every blow. Max HP is 24, +10 a level, +6 a Toughness
  level (so 30 at first), plus gear.
- **Healing**: HP doesn't regenerate. Food mends over time (`heal`, `mends`, `Hero.eat`; a bar
  meal `MEAL_SECS` 20 s): forage and raw fish 8–10 s, bought food more (bread 15 HP/20 s), dishes
  far more (Hunter's Stew 80/60 s). Healing potions are `instant` (40; Strong 100, Great 200).
  Sleep mends everything. Companions likewise.
- **Item ids** (`ITEMS` in `rpg.ts`) are the item's name in snake case, without apostrophes
  ("Hunter's Stew" is `hunters_stew`, "Two-Handed Sword" `two_handed_sword`), so renaming an
  item renames its id. Only made families keep a pattern: `prime_<id>` (Big fish, Fine pelts,
  Prime meat), `scroll_<spell>`, `recipe_<dish>` / `recipe_potion_<base>`, and brewed potions
  `potion_<base>_<variant>` (weak, regular, strong, long). A forage item's id is its own, apart from the plant's.
- **Describing items** (`itemtext.ts`, `statLines`): in tooltips, the shop and the almanac. A recipe
  names what reading it teaches (`recipeMakes`: the dish, or the potion `teachRecipe` gives) and what that
  does, never what goes in. A scroll's spell is shown in the shop's spell box, and in tooltips as what it
  would do in the hero's hands (`spellSummary`).
- **Loot**: a kill's coins and items (`loot` in `src/data/creatures.ts`) are rolled when it dies but stay on the
  body (`Game.loot`, a gold twinkle over it) until the player left-clicks it and kneels a moment to search it
  (the `loot` work in `trades.ts`, before pulling arrows or butchering). What the bag has no room for stays on the body.
  The body lies as long as a carcass (`CARCASS_KEEP`); if it fades, or its map is left, the loot is lost with it.
- **Chests** (any chest placed with an `id`): click to walk up and open (lid lifts, `open` state);
  the book opens at Person's Bag with the chest beside it until closed. Click or drag to move items.
  A chest has `CHEST_SIZE` (81) squares, nine by nine. Contents persist per map and id (`odos.chests`); first contents from `CHEST_CONTENTS` (`src/data/chests.ts`),
  then its tier of treasure if the map gives it one (`loot`; `CHEST_LOOT`): coins, straight into the purse, and a
  few things drawn by weight (`src/treasure.ts`), seeded by map and id, so the same chest always holds the same.
  In a building of the player's the one chest opens its store instead, and the desk shows it in a window of its own ([company.md](company.md)).

## Things made (`src/made.ts`)

What the player forges or carves has no entry in any list. Its **id says all of it**: form, metal or string, quality, gems, and whether it can
still be enchanted (`made:1.long_sword.iron.fine.ruby.e`; the 1 is the format's number), then any magic in it and how strong (`.x.spark~100+might~100`). `ITEMS[id]` falls back to `madeDef`, which works out the
`ItemDef` once and keeps it. So bags, chests, stores, kits and saves hold made things like any other, and anything that goes through
all of `ITEMS` never sees them. An id that can't be read is an unknown item.

- **Changing** a form's key, a gem's, spell's or buff's id, or the format breaks the ids in released saves: that needs a migration.
- `enchantable` is on made things alone; the tooltip says which it is. Nothing bought or found has it.
- **Quality** (`QUALITIES`) scales attack and defence. **Worth** is a little over what went into it and the work, far less than shop gear of the
  same stats, so forging for sale is no gold mine.
- **By kind** (`kindId`): the almanac has one entry for each form and metal, under "Of your own making", and a shop tired of long swords is
  tired of the next one too, whatever its gems and magic.
- Gems do nothing of themselves: they help an enchantment take ([magic.md](magic.md), Enchanted things). But the first one colours a hilt, a staff's head or a ring.

## Looks, armour and weapons

- **Recolouring**: worn items recolour the explorer: weapon → blade, body → tunic, legs → hose,
  feet → shoes, ring → gems (the first ring hand's, else the second's); empty slots show a linen
  shirt, bare legs or feet. Necklaces are not drawn. Each item's
  `look` gives new toon bands per material (`SLOT_MATERIAL`); the sheet is recoloured once per
  outfit (`recolourWith`, about 60 ms) and the last few are kept.
- **Gear layers**: weapons, head, armour, hands, leg armour and off-hand gear draw from their own
  sheets (`chr_001_explorer__<layer>.png`). An item's `layer` names one and its `look` recolours
  it (a leather coif is the mail coif in leather colours). Several worn layers merge once by
  per-pixel depth (`mergeLayers`), so a shield sorts correctly against a mail shirt. Body armour
  goes in the Body slot in place of clothes. Two layers are the explorer's own (`Hero.layers`):
  the hair, in the wearer's hair colour, drawn unless headgear with a layer is worn (the base
  sheet's head is bare, so no hair pokes through a helmet); and the shoulder cape, drawn unless
  body armour with a layer is worn.
- **Weapons** (`WEAPONS` in `src/data/weapons.ts`; `pace` scales the clip): sword swings (0.88 s), axe chops
  (harder, 1.05 s), dagger stabs (short reach, more crits, 0.62 s), two-handed sword cuts across
  (1.25 m, 1.1 s), staff sweeps (longest reach in hand, 1.75 m), bow shoots (to about 14 m, one
  arrow a shot: below),
  fists punch; magic staffs and wands shoot bolts ([magic.md](magic.md)). Two-handed sword, staff
  and bow take both hands (no shield). Prices: one-handed about 2.1 × attack² copper, two-handed
  ¾ of that, a bow twice the two-handed price. Each is stowed (hip, or back for two-handers,
  staff and bow) until drawn. The explorer's sheet holds every weapon's states;
  `WEAPONS[kind].states` plays them in place of the sword's (`Animator.alias`).
- **Swinging on the run**: a melee swing (and the draw before it) never slows the player: they
  slide on at full speed the way they are heading (keys or a clicked path) and run straight on
  after it. Let go of the keys and the slide fades within about 0.75 m; clicking a foe runs up,
  strikes and stops there. A bow or a magic bolt is loosed standing (`Character.momentum`).
- **Arrows** (items with `ammo`: Arrows 1c; Broadhead (+2, bleeding), Bodkin (+4), Fire (fire
  harm, burning), Frost (frost harm, slowed), Bramble (held fast), Thunderhead (crush, stunned)):
  the player's bow looses one from the Arrows squares (above) a shot (`Hero.nock`): the chosen
  kind (`Hero.quiver`) while any are left, then plain, then any equipped.
  The player's bow, or charged staff or wand, looses the moment it is clicked once drawn; stowed, it is drawn first, then looses (`AttackDef.atOnce`,
  `Character.loose`): the clip starts at its release, and the rest of its time is a reload, in
  which the player can walk. Companions' shots play the whole clip.
  With none, the bow won't draw ("No arrows equipped", `Character.mayAttack`). One that misses comes down
  where it struck or ran out: `ARROW_FOUND` (50%) lies there as a pile, unless in water. One that
  hits stays in the body `ARROW_PULLED` (85%) of the time (`Game.stuck`); click the body to pull
  them out (`PULL_TIME`), then it is butchered or skinned as usual. A body with arrows in it lies
  like a workable carcass. Those of people hired are in [party.md](party.md) (Equip and Arrows). Every town sells plain arrows (the
  census checks it); bowyers and smiths the others, the rarest for friends (Hamon has them all).
- **Range of gear** (`src/data/weapons.ts`, `armour.ts`, `jewellery.ts`, merged into `ITEMS`
  through `data/gear.ts`): every weapon, armour piece, shield, ring and neck-piece is defined
  there and nowhere else (trade tools such as the fishing rod are in `data/items.ts`), through its makers (`weapon`, `armour`, `jewel`), which set the icon
  and layer from the kind or slot. 15 weapons of each kind, at least 15 pieces for each armour
  slot and over 20 rings and neck-pieces, from cheap to rare. Armour uses the existing layers in
  new colours (`C` there); worth is about 16 × defence² copper, times `mag` for magic; the
  plain starting kit is hand-priced (an explicit `value`). Two items with one name are an error. Cheap gear is in every smithy, armourer, bowyer and clothier, the better
  for friends (`opinion`); the rarest only as loot (`loot` in `data/creatures.ts`: banes and charms from
  the creatures they suit, dragonscale and the best staffs from the dragon).
- A blow stops at the first body it meets (one foe, unless the attack's `hits` allows more). The
  player's arrows and bolts strike a little wider than a body (`SHOT_SLACK`).
- Sneaking (C): noticed from half as far; running, 1.5× as far. A bow can be drawn and loosed
  crouched.
- There is no casting animation yet: the player faces the target and the hands flash.

## Magic in gear (`src/gear.ts`)

- **Charm** (`charm` on an item): what a worn thing does besides attack and defence: damage,
  attack pace, crits, defence, movement speed, `wade` (water and bog don't slow), HP and ME regen,
  max ME, spell power, `resist` per damage kind, `ward` against ailments or `grab` (tongues, webs,
  roots), `kinWard` against a family of creatures (`KIN` in `data/combat.ts`), skill and school levels,
  `veil` (noticed less far), `thorns`, `drain`, `dodge`, shield `block`, coin, XP and light;
  `harm` (points of a damage kind added to blows and arrows, not spells: a fire potion's
  burning blows), `freeze` (seconds a third of blows root the foe, `FREEZE_CHANCE`), `maxHp`,
  `spellHarm` (a school's spells hit harder; weapons not), `restRegen` (HP a second only out of a
  fight, `REST_AFTER` s after the last blow: a meal's), `rideSpeed` (a horse under you).
  Everything worn, every spell and potion in force, and the meal add up (`sumCharms`, `Hero.charm`). Added-up
  resistances and wards stop at 85% unless one piece alone gives 100% (a Wolfbane Ring: wolves
  can't hurt you); veil stops at 70%, dodge at 50%. Max ME from gear is apart from your own
  (`Hero.ownMe`, the part that grows and is saved).
- **Edge** (`edge` on a weapon): `bane` (× harm to a family, or `slays`: Spider-Bane kills a
  spider at any blow that lands), `harm` (fire, frost, shock or poison points a blow; shock may
  `chain` to more foes, each leap a falling share of the blow, `CHAIN_FALLOFF`), `burst` (a share of the blow to all round the one struck), `hits` (cuts
  through that many; 9 strikes all in the sweep), `reach`, `knock`, `brittle` (a chance to
  shatter for good at each blow: the Glass Dagger). Applied in `Game.hit` and `Game.edgeStrikes`;
  also on a bow's arrows. A weapon's `inflicts` give ailments as before.
- Tooltips list both in violet (`charmLines`, `edgeLines`; `itemtext.ts`). Companions weigh them
  when choosing gear (`charmScore`).

## Time of day (`src/daytime.ts`)

A day is 10 minutes of play (`DAY_SECONDS`, 25 s a game hour); the clock stops while paused. A new
game starts at 08:00 on day 1, a Monday; the week (`WEEKDAYS`, `src/data/calendar.ts`) runs on
from there (`weekdayOf`). The HUD shows the weekday and time ("Tue · 21:45"); waking shows the
whole date ("Tuesday, day 3"). The clock is `People.clock`, saved.

- **Light**: the world is drawn as by day, then multiplied by a light map (`Lighting`): the sky's
  colour (`SKY`: white 07:30–17:00, golden and rose at sunset, violet dusk, moonlit blue
  21:30–04:30, rose dawn) plus light pools: hearths flicker, candle stands glow, doors spill warm light
  after dark, a faint pool surrounds the player. Interiors dim to brown at night.
- **Beds** (any kind): click from 19:00 until dawn, with no foe within 18 m, to sleep until
  06:00; player and party wake at full HP and ME, rid of every ailment and of everything in
  force: spells, potions, a meal's good, food still mending, bait (`Hero.sleep`, `Game.wake`).
- **After a death** (R) the player wakes by the bed they last slept in (`People.bed`), or at the
  game's start if they have slept in none (`Game.riseAgain`).

## Almanac (`src/almanac.ts`, `src/journal.ts`)

Everything the player learns is recorded as it happens (`Journal`, saved with `People`) and shown
in the almanac, so nothing has to be remembered. Each tab is a grouped, searchable list and an
entry; ↑ and ↓ go up and down the list (as searched); names link to their entries (turning the
book when the entry is on another page), Back returns. The tabs sit on several of the book's pages (`sectionOf`): People, Wildlife, Plants, Rocks,
Items and Gear on the Almanac page; Quests on its own; Skills and Spells under Person; Recipes,
Lore, Potions, Foraged, Fish, Provisions and Meat under Cooking.

- **People**: named and recorded the moment they come on screen (the hover label then shows the
  name). Listed by the town they were last seen in (`TOWNS`), then by stretch of country ("Saltwood"
  for "Saltwood, east"); never by building, whose name is given with its town ("The Millbrook
  Arms, in Millbrook"). Picture, opinion, where (a link to a small pinned map) and when last seen, `ties` and their day (once talked to; "now:
  ..." in the list), places linked to a small pinned map, quests given, what they teach, sell and
  buy at prices last seen, their known gift tastes, and every conversation word for word (behind
  "Show conversations").
- **Quests**: see [quests.md](quests.md). Small maps (here and in people's days) zoom with + / −.
- **Wildlife**: picture, temper, where seen (each place, the spot last seen there, opens a small
  map: `Place.at`), kills, loot and carcass yields, and the tricks seen (`Journal.saw`, `TRICKS`),
  harm suffered and resisted (`Journal.suffered`, `resisted`).
- **Plants**: every plant that can be foraged (`PLANTS`), once the player has come within
  `PLANT_KNOW` (7 m) of one (`Journal.plants`) or gathered from it, grouped by habitat: picture,
  what it has given (and the hours, for a part that keeps them), a hint that there is more to it
  (with skill, or at another hour) without saying what, and where it was seen, with small maps.
  A foraged good's "Comes from" pictures lead here.
- **Rocks**: every kind of rock once the player has come as near, grouped by how it looks: picture, what it has given and
  where it was seen. An ore's or rough gem's "Mined from" pictures lead here.
- **Fish**: where caught (each water fished is an entry), everything said about it, who buys
  and sells. Big fish (`prime_<fish>`) are a group of their own, once landed or seen.
- **Meat**: raw meat, prime cuts, and meat cured or cooked that is not a dish (by `sort` or the
  attribute kind `meat`), out of Items and Provisions.
- **Items**: everything carried, seen in a shop or chest: stats, description, quests, where yours
  came from, who sells and buys at the last price; for ingredients, signs and mixes. Listed in
  groups (`itemGroup`): for quests, scrolls, tools and bait, treasure, hides and pelts, trophies
  and parts, wood and stone, ores and metals, gems, other goods. **Gear** likewise, by slot (weapons, shields, tools,
  head... neck).
- **Skills**: level, progress, next level, teacher; skills offered but not taken (who, price,
  where).
- **Recipes**: how cooking and brewing work, your recipes, failed mixes and why, and the brewers'
  hints you have heard ([cooking.md](cooking.md)). Potions are grouped by family; a potion's page
  shows each variant (seen or not, with your recipes) and the hints heard that point to it. A recipe, and a dish or potion, shows who sells and buys what
  it makes, and its written recipe (if one has been seen) with who trades in that.
- **Spells**: ME, schools, the spells in your book and those seen only as scrolls
  ([magic.md](magic.md)); `Journal.spells` keeps how each was learned and its casts.

**Development tools** (only on the dev server, `import.meta.env.DEV`): F7 gives a company at work
([company.md](company.md)); F8 opens the give window
(`src/debug.ts`: any item or gear by name or kind, in any number, coins, "Something made": any forged, carved or enchanted thing, and "Skills": any level of any skill, or all at once); F2 shows the patches
of ground the rocks go by, and Shift+F2 makes the one you stand on slide (not saved); the map travels
without a wand, anywhere on the island, into the dark too (the whole island can be looked at); and F10 goes to any level of the sewers.

**Revealing everything** (development only: F9 on the dev server, or `game.revealAlmanac()` in
the console; `src/reveal.ts`): fills the journal from the game's own tables, reading every compiled
map for where people and creatures are spawned. Every person (at their spawn or their day's first
stop, with their tastes, shop prices to a stranger and skills they teach), every creature (where
spawned, ailments, resistances, loot and carcass), every plant and what it gives, every item and
scroll, a recipe for every dish and every potion recipe, and every brewer's hint. It writes only the journal, never the hero or quests: spells show as "not in your
book", untaught skills as offered, people as not spoken to (so their day stays hidden). The
journal is saved with the game, so a save made afterwards keeps it.
