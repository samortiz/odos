# Quests (`src/quests.ts`)

The jobs people give. A new game starts with none, by Edwin's hut in Ashford Vale; the lane south
leads to Millbrook, where people have work. Each town's quests are listed in [world.md](world.md).

## How they work

- Each quest has steps. Conversations move it on with the `quest` effect (`quest: ["cave",
  "kill"]`, `"done"` to finish) and test it with `quest`, `noQuest` and `questReady`.
- A step can ask for kills of a kind (counted from when the step began; kin count too: goblins for
  `goblin`, the wolf chief for `wolf`) or things to bring (`bring`: ready while carried).
- **The quarry is always there.** When a step after a kind begins (`kill`, or a `bring` with a
  `lair`), any of that kind (kin too) already dead in its `lairsIn` maps (everywhere, without
  one) come back at once instead of a game day later (`People.wantedBack`). Those killed after
  that keep the usual wait.
- **What was killed stays killed.** A quarry killed for a step stays dead until the giver is told (`People.killedFor`). Once the quest is
  done its spawn comes no more (`until`), and the kind comes back elsewhere (`after`), so what people say afterwards is true
  (`maps/MAPMAKING.md`, A place people call safe). Write a new quest's spawns the same way.
- Standing offers (a bounty, a buyer) never finish and have no marks.
- The Quests tab lists quests under way (what to do now, kills so far, whom to return to), standing
  offers, done, failed and abandoned ones, marked • when something changed. Words link to people and
  places (a small map, with the quest's mark if any); "Where to go" lists the marks.
- Abandon (on its page) drops it from the log and the map (`QuestState.dropped`); "Take it up
  again", or carrying it on in a conversation, restores it where it was.
- **A death can end a quest.** When nobody still alive can bring it to one of its remaining steps
  (worked out from whose conversations do it: `lostTo` in `src/questmarks.ts`), it fails and
  closes (step `"failed"`), whether they died in the party or by the player's hand. Nobody sets a
  quest that can't be finished. The log says who died, or the quest's own `failed` text;
  `npm run maps` asks for that text wherever the quest needs somebody who can join the party.
  None does now: Annot's horn can be finished without Tom.
- A line floats up when a quest starts, moves on, has its kills, or is done.

## Quest marks (`src/questmarks.ts`)

The Map shows a gold flag wherever a quest under way wants you next, worked out from the step: the
people who answer it (where their day has them now; indoors, at the building's door), the nearest
lairs of what is to be killed (each map's spawns, `lairs` in `world.json`), or the places a step
names (`where`; `lair` for a thing a creature carries). A step can name the maps its creatures are
in (`lairsIn`) so the mark goes to the right band (Wystan's wolves are the Pines pack, not
Millbrook's lone wolf). `npm run maps` checks every `where` is a real spot and every `lairsIn` map
spawns the kind.

## Writing quests

- **Directions use labelled features.** Every place a quest sends the player is labelled on the map
  view or described from labels ("the cave under the Greyfells, west of Millbrook where the lane
  runs out"). If needed, label the major feature nearby, not the small place itself. Prefer place
  links that pin precisely (e.g. "Millbrook square", not "Millbrook"). The quest log links map
  names, island-map labels, rooms by their names, "<Town> square" (a map with a `square` spot),
  and any spot label of four words or more starting "the" that no other spot shares ("the
  clearing at the top of the Pass", "the shore of Grey Lake"): write those words exactly.
- **Compass directions are as on the map view** (north is up on screen): measure from the
  labelled place to the target with the screen projection, not the world axes.
- **Keep quest text and the giver's lines in agreement**; change both together.
- **Danger and level.** A quest goes no further than its giver's region's tier, or one past it:
  Millbrook's are starters in safe country; Ashford's, Gullhaven's and Hillcrest's mostly moderate
  with one or two hard; Aldermouth's the hardest. One into country harder than the player is ready
  for is offered only from a level (a `level` condition on the accepting answer, with a "come back"
  line): Ealdred's Wend spring (4), Edric's Crown bandits (5), Aldermouth's (5–9).
- **Quests in the sewers** ([architecture.md](architecture.md), The sewers) name a level, and what they need is on that
  level in every run while the step is under way: a boss (`BOSSES`), or an item in a chest or on a stone (`FIXED`, both
  in `src/data/sewers.ts`). The mark goes to the grate (`where: ["sewers/grate"]`), and `npm run maps` checks that the text
  gives the item's level.

  | Level | Quest | From |
  |---|---|---|
  | any | Rat Tails (`rat_tails`, standing) | Dodda |
  | 5 | Down the Drain (`margerys_ring`): in a chest | Margery |
  | 10 | The Rat King (`rat_king`): kill it; offered from level 5, or once down 5 | Dodda |
  | 30, then 50 | The Old Works (`old_works`): rub the inscription, then the Warden's seal, in the chest it guards; offered from level 9, or once down 15 | Aldwin |
- **Rare plants.** Every rare foraged good (scarcity rare, `attributes.ts`), every plant found in
  one named place (`maps/MAPMAKING.md`, Named places) and most found only at some hours have a quest
  to bring them, so the player hears where and when they grow. A new one needs a quest too.
  When the part waits for a Foraging level, the accepting answer asks for it (a `skill`
  condition) and a `skillUnder` answer says to come back; the quest text says it takes a
  practised forager, and when it can be picked. One that grows in the hardest country asks for a
  level too, as above (Aelred's snow gentians, Roland's brimstone).
- **The quest's beast must live where it says.** Check `maps/creatures.toml` puts the kind in the
  map and area the text names (or fix it at a point with `at`, as Aylmer's bear), then name that map
  in the step's `lairsIn`.
- **Ingredients must be obtainable**: anything a quest or recipe asks for must be foraged, fished,
  butchered, skinned or dropped somewhere. `npm run maps` checks it (`checkGathered` in
  `tools/compile.ts`): every pot ingredient, every recipe taught in 40 worlds, and every `bring`
  traces to a plant or tree placed on a map, a fish, a creature spawned somewhere, or a chest (a
  `bring` may also be bought; bread, cheese and smoked eel are bought, and must be on sale).
- **The waystones** (the rock rings: [magic.md](magic.md#magic-staffs-and-wands)) each come from a quest named after the item. One
  found in a chest is there whether or not its quest has begun; brought to the giver, the player keeps it.

  | Waystone | Quest | From | How |
  |---|---|---|---|
  | Millbrook | Kit's Lucky Stone | Kit | in the chest in the wildfowler's empty hut |
  | Ashford | The Mason's Pattern | Brand | among the goblins' takings in the Root Cave |
  | Hillcrest | The Drover's Stone | Cuthred | in the bag in the Chalk Cave, past two bears |
  | Gullhaven | The Weight in the Net | Ysolde | for six lumps of pine resin |
  | Aldermouth | Home Before Dark | Osgod | for three hobgoblins in the Wealds; from level 5 |
