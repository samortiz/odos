# People: conversations, days, shops, gifts

Everyone who talks is in `src/people/`: one file per named person (each
town in its own folder, country folk and travellers in `country/`; about 175 in all), plus
`townsfolk.ts` (nameless villagers; no map spawns any now), `inn.ts` (innkeepers), `trade.ts`
(buying lists), `hireling.ts` (what people for hire say: [party.md](party.md), People for hire) and `index.ts` (the lookup; ids are unique across the island). Who they are and
where they live: [world.md](world.md). How to write a household: `maps/MAPMAKING.md` §7.
`npm run maps` checks every graph (missing nodes, unknown items, spells, lore, quests, tastes).

## Conversations (`src/talk.ts`, box in `src/dialogue.ts`)

Left-click a townsperson to walk up and talk; they stop, turn, and gesture. The box shows who they
are, their opinion of you, their line and your answers (click or 1–9). Walking off, moving,
clicking elsewhere, drawing steel, Esc or a blow ends it. Frightened people won't talk.

- **A graph** of nodes with lines and answers. A node says its first line whose condition holds;
  an answer shows when its condition holds, leads to a node (none ends it), and may do things
  (opinion, flags, items, coins, XP, `quest`, `teach`, `boost`, `spell`, `lore` (a brewing hint by id), `recipe`,
  `building` (sells them one of the player's buildings: [company.md](company.md)), `employ` (comes to work at one), `tastes`, `foe` (how creatures take kinds of harm, which must match their `resist`; said in words,
  never a number), `join`, `lodge`, `heal`...). `start` picks the first node whose condition holds, so
  strangers, friends and enemies are greeted differently.
- **Conditions** test having met, opinion, the person's and world flags, items and coins, level,
  a drawn weapon, kills of a kind, earlier talks, `hour: [from, to]` (may wrap: `[21, 5]`), `owns`
  (`[building, true or false]`: whether it is the player's), `employer`, `bunk`, `employed`, `hired` (someone else is, by person id), `applicant` (come about a notice) and `abroad` (out at work; the `recall` effect sends them home, and those with them) ([company.md](company.md), The people), `at`
  (what their day has them doing now: `"forge"` or a list), quests, skills, tools, recipes, and
  whether somebody is `dead` or `alive` (a person id).
- `{daypart}` in a line is morning/afternoon/evening/night; `{weekday}` is the day of the week
  ("Tuesday"); `{owed}` is a companion's or employee's dues; `{errand}` and `{pack}` are what someone out at work is doing and carries, and `{have}` before it is "I've", or "We've" for more than one;
  `{price:<building>}` and `{sleeps:<building>}` are what a building costs and how many it holds; someone for hire's terms
  have their own ([party.md](party.md)).
- **Prices**: an answer that costs money shows its price after its words, worked out from
  `do.coins`, `do.building` or a `buy`'s shaded price ("An ale (1c)"). **Never write a price into an answer's
  `text`.**
- `buy` and `sell` answers trade at prices shaded as a shop's are (Trade, below); they grey out when
  impossible.
- Trading and teaching happen at work (Osric at the forge, Edwin on the dock, Godric at the
  woodpile, Hob at the paddock, Maud and Annot at the bar); elsewhere they say when to come.
  Ailith teaches wherever she is awake but trades only at her racks or home.
- **Teachers** written since use `lessons()` (`src/people/trade.ts`): one offer node with a
  `teach` answer per trade (and a buy-the-tool-and-learn answer) and a `boost` answer per lesson;
  the person's hub leads to it, gated on being at work. Who teaches what: [skills.md](skills.md).

## Memory (`People` in `talk.ts`, saved)

Per person: opinion (−100 to 100: Hostile, Wary, Neutral, Friendly, Warm), flags, times talked,
once-only answers taken, dead or alive. For the world: flags anyone sees (`cave_cleared`,
`stone_moved`) and kills by kind. Hitting someone costs 25 opinion with them and 8 with everyone
within 15 m and sets `villager_hurt`; killing one turns the whole map, and the dead stay dead. The
hover label shows a met person's name coloured by opinion. Grudges fade: from `GRUDGE_HOURS` after
the last ill turn (`Memory.soured`), lowered opinion recovers 8 a day toward the start (never past
0). Someone too cold to talk still accepts a gift, so no quest is stuck behind a grudge.

## Days (`day`, `src/schedule.ts`; carried out by `Living.keepDays`)

Every named person has `looks` (sheet kind and colour variant) and a `day`: stops, each from an
hour until the next's, the last wrapping past midnight. A stop names `"<map>/<spot>"` (a
`[[spot]]`, or a `[[place]]` with an `id`, such as a bed), with `doing` (defaults to the spot's
name), `wander` (metres) and `acts` (what they do there). `sleep: true` beds them in the named bed.

- Nobody keeps a stop on the stroke: each starts up to `LEEWAY` (a quarter hour) early or late,
  part the person's own habit, part the day's (`startsOn`, seeded by name and day number), so a
  town does not all walk to work or leave the inn at once. The written `from` is the nominal hour
  (the almanac shows it); everything else (placing, walking, conversations' `at`, quest marks)
  goes by the hour actually kept. A stop at 0 stays at midnight.
- People are where the clock has them, in every live map (the player's and those within 40 m):
  at their stop's spot once the trip there is done (asleep at night), and before that on their
  way, as far along it as the time since the stop began goes (`routeOf`: the spot they left, the
  ways out and in between maps, the new spot; walking pace `DAY_WALK`, but no trip takes longer
  than `DAY_TRIP_HOURS`, a game hour being 25 s). They are placed out of sight, or, in sight,
  at the door they came in by. Twice a second the game checks the clock: someone whose stop
  changed walks toward it, map to map, over the edges between outdoor maps (the player can
  follow them), and goes out of sight through a door or into a map not loaded, carried on by
  the clock from there. Someone held up 90 m of walking, out of sight, is simply there.
- `sit: true` seats them (stool or bench) in the `sit` state facing the spot's `face` or the
  nearest table; with `talk` in `acts` they chat (`sit_talk`). Seated people are drawn just after
  their seat so the table hides their legs. **One seat, one sitter**: the check doesn't catch two.
- Sleepers lie on the bed (their sheet's `sleep` pose, its ground point at the bed's middle; a
  sheet without one uses the last frame of `death`; raised onto the mattress) under a blanket made once per bed
  (`Game.blanket`); clicked, they mumble (`asleep` lines). A bed in someone's day is theirs ("That
  is Hedda's bed").
- People with a day are never map spawns. Party members leave their day while travelling.
- **Rounds** (`round` in place of `day`, `Stop[][]`): days one after another, repeating; game day
  _n_ (from the first midnight) is _n_ mod its length. Travellers keep a bed at every inn they use.
  The almanac shows today's stops and the day of the round.
- `npm run maps` checks every day: real spots, hours in order, a bed, a way between consecutive
  stops, no one in another's bed, no person also spawned by a map.
- Helpers: `daysOf`, `stopNow`, `stopAndPrior`, `stopSince`, `wayOut`, `nextWay`, `routeOf`,
  `alongRoute`.

## Shops (`src/shop.ts`, `src/market.ts`)

A person's `shop` (what they sell, what they buy and for how much) opens from an answer with
`shop: true` ("Show me what you have. (Trade)"): for sale on the left, your bag with their offers in
the middle, the chosen item (stats, what wearing it changes, quantity, Buy/Sell) on the right. Tabs
Arms, Armour, Provisions, Goods; double-click trades one, Enter the quantity, Shift+click as many
as possible, Esc returns to the conversation.

- Every shop has `kinds` from `SHOP_KINDS` (inn, general, arms, armour, bows, potions, herbs, meat,
  hides, fish, recipes, scrolls, bakery, clothes, healer, timber, bank, boats), which the census
  counts.
- **What you pay and are paid** (`buyPrice`, `sellPrice`, `priceShade` in `src/talk.ts`): a quarter in
  your favour from a friend, a quarter against you from an enemy, and your Trading's share besides
  ([skills.md](skills.md)); the two add up. Anything that names a price goes through these. The
  shop window's header shows both.
- **Who else trades**: the sums are `Market` (`src/market.ts`), for a shop, an opinion, a level of Trading and a
  clock. The window uses it for the player, and the company's people buy and sell by it ([company.md](company.md)).
- **No arbitrage next door**: a shop never pays as much as it asks, nor as much as the cheapest
  shop in the same town asks a warm friend with all the Trading there is, by the biggest bundle if it
  sells them (`noteWares`, `leastPaid`; towns are `TOWNSFOLK` in
  `src/people/index.ts`). So goods also sold in a town fetch little more than half their price there:
  carry them to another. Between towns prices differ: `markup` is what a shop asks over worth on
  unpriced wares, `buys` the shares it pays.
- Only what the shop would buy shows under "From your bag". A scroll shows its spell (schools, ME,
  what it does at your strength, what it needs) and, like a recipe, a warning and "✓ known" when
  you know it already (it can still be bought).
- **Trade routes**: Gullhaven sea fish (Thora, 0.75 of worth) to Gytha in Ashford (0.95) or the
  Shepherd's Rest in Hillcrest (1.1, also good for lake fish); Cynric's charcoal (2c) to every
  smith, dearer further from the Clamps; Hillcrest fleece (Wulfrun, 5c) to Amice in Aldermouth
  (1.2); Huna's pork and downs mutton to Herbert in Aldermouth; provincial potions (Gisela 0.8,
  Agatha 0.75) to Master Aelred (0.9); timber to the boatyards (Osmund 1.1, Eustace 1) over Godric's
  woodpile.
- **Stock** (`Memory.stock`): each unit bought raises that shop's prices 5%, each sold beyond that
  lowers them 1%, recovering 3 units a game hour, so a run earns tens of copper with strangers and
  hundreds with friends, but no cartloads. What the player's people trade counts too: the stock is one for all.
- **Bundles**: any ware with `ammo` (arrows) is also listed by the bundle (`BUNDLES` in
  `src/data/shops.ts`), cheaper apiece. A bundle moves the stock as one unit does, and no shop pays
  as much for one arrow as it costs in the biggest bundle.
- A ware with `opinion` is locked until they like you that much; one with `if` is hidden until it
  holds. Things sold on a visit can be bought back at the price paid until the conversation ends.
  Items marked `keep` (quest things) are bought by nobody.

**Inns**: an innkeeper spreads `innOptions(terms)` into their hub and `innNodes(terms)` into their
nodes (`src/people/inn.ts`): an ale, a hot supper (the `heal` effect), food and drink to take away,
a bed (`lets`, the `lodge` effect, `lodged` condition; `People.lodgings`: paid for once, the
bed is yours to sleep in any night after, and so is any of the inn's guest beds that no visitor holds (`goToBed` in game.ts); its price is the `INNS` entry's `bed`), and taking the wergild of someone who hired out from
there, and telling who is staying and wants work ([party.md](party.md), Visitors at the inns).

**An inn never shuts**: somebody is up in the house all night to let the bed (`checkInns`, run by
`npm run maps`). Whoever minds it while the innkeeper sleeps has the same `lets` and spreads
`nightOptions` and `nightNodes` (an ale and the bed, at the keeper's prices, while they serve). At the
town inns and the Gull that is the son or daughter who serves, who sleeps by day; at the Holly Bush
Wigmund has the night and Aediva the morning; at the Arms Maud has the night.

**Townsfolk who work for you** have a `work` definition (`WorkDef`, `src/party.ts`) in their file: what they
can do, what they ask beside others, whether they are a `child`, what must be done first (`ready`), how well they
must like the player (`COMPANY.liking` unless they say), and who misses them (`kin`). Everything else is the same for
all of them and is put into their conversation by `src/people/work.ts`: the answer in their `hub`, the terms, the
bunks, working there, out at work, owed, let go. So a person's `work` is only their lines:

- `say`: one for each occasion, in their own voice (`{pay}`, `{wergild}`, `{owed}`, `{errand}`, `{have} {pack}`).
- `family`: what `kin` says of their being away; and of their death and its wergild, for whoever can die.
- **While they work for the player their conversation starts at work**, wherever they are. Their own `hub` is an
  answer away and begins with `say.other`. A line of theirs that takes them to be at home or at their
  own trade should have an `at` (none of their own `doing`s hold while they work for the player) or an `employed` condition.
- An adult needs a sheet to work in: `ARMED` (`src/data/company.ts`), by the sheet they have.
- Who they are: [world.md](world.md), Who would work for you. What working is like: [company.md](company.md), Townsfolk.

**Towns** (`src/data/towns.ts`, `tools/census.ts`): each town's map and the shop kinds it needs.
`npm run maps` prints every census and, with `census` on (all five towns), fails a house without an
interior, an unslept bed, or a missing shop kind. Details in `maps/MAPMAKING.md` §6.

## Gifts (`src/gifts.ts`)

"Give a gift" opens a window of your bag, with what the player knows they love, then like
(given before, or told: `knownReaction`), in a section at the top; one gift per conversation. Each person's `gifts`
(townsfolk share one per kind; default: food and drink) lists `love`, `like`, `dislike`, `refuse`
(won't take it, costs a little goodwill) by item id or group (`@drink`, `@food`, `@fish`, `@meat`,
`@hides`, `@wood`, `@herbs` (any forage), `@flowers`, `@berries` (and nuts), `@mushrooms`,
`@trinkets`, `@trophies`, `@weapons`, `@clothes`, item kinds like `@arms`, `@any`), a `bribe` limit
(refuse anything worth more), `say` lines and a `hint`.

- Loved ≈ +10 opinion, liked +5, other +1, disliked −4; good gifts scale with worth (×0.6 to ×1.5)
  and diminish on repeats (½, ⅓...). From opinion 15 the window shows their `hint`. Quest items
  can't be given.
- Anyone also tells what someone they know would like: their hub gets "What would {name} like,
  as a gift?" (`Talk.askable`), above the leave-taking, for one of their `kith` (people/index.ts:
  whom their `ties` name, or whose `ties` name them) whom the player has met or seen and whose
  hint nobody has told yet; the answer is that person's `hint`. Once a conversation, and not
  from someone who dislikes the player. So every `hint` must read as speech after "{name}? ".
- The almanac keeps what you've learned (`Journal.tastes`): the hint (and who told it), what lines have said (the
  `tastes` effect `{ who?, love?, like?, dislike?, refuse? }`, checked against their `gifts`), and
  every gift and its effect.

## Other bits

- **Signposts** (`prp_156`) stand where roads part; clicking reads the place's `sign`.
- **Trade teachers**: fishing in every town (who: [skills.md](skills.md)), Godric (woodcutting, Greystone Pines
  clearing), Ailith (skinning and butchery, south edge of Millbrook). See [skills.md](skills.md).
