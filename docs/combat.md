# Combat and creatures

Weapons and the player's stats are in [player.md](player.md); spells in [magic.md](magic.md).
Creature definitions are `CharacterDef` (`src/defs.ts`), one per creature in `DEFS`
(`src/data/creatures.ts`); brains are in `src/ai.ts`.

## Damage and resistances

Every blow has a kind (`DamageKind`: cut, pierce, crush, fire, frost, shock, magic). Weapons: sword,
two-handed sword and axe cut; dagger, wand and bow pierce; staff and fists crush
(`WEAPONS[kind].kind`). A spell's is its `harm`, else its major school's (`spellKind`: Fire, Frost, else magic); a
monster's is its attack's `kind`. A creature's `resist` multiplies harm per kind (0.5 halves, 0
is immune, 1.5 adds half). Reduced damage shows grey, extra orange, none "Unharmed".
The almanac shows a creature's strengths and weaknesses under it once the player has struck it
with that kind of harm (`Journal.resisted`), or once someone has told them (a line's `foe`
effect, `Journal.heardFoe`; who tells what is in [people.md](people.md)). Told so far: the troll
(arrows hardly hurt it, fire does more), mire toads (fire half, shock double), spiders (fire),
giant scorpions (cut and pierce half, frost more), ettins (crushing less, spells more), the kraken (crushing less, shock more).
The player's worn gear, spells, potions and meal in force add resistances, wards against ailments
and against families of creatures, dodging, thorns, and for blows `harm` (burning, frost, shock
added) and `freeze`; potions also give `spellHarm` for a school ([player.md](player.md#magic-in-gear-srcgearts),
potions and meals in [cooking.md](cooking.md)).

**Families** (`KIN` in `data/combat.ts`, `ofKin` in `defs.ts`): spiders, goblins, wolves, beasts, mire (the fen's
creatures), giants, stone, dragons, outlaws, vermin, serpents, deeps (of deep water and pools): what weapon banes and gear wards
name. A new creature goes in the families it belongs to.

## Ailments (`Ailment` in `defs.ts`, `AILMENTS` in `data/combat.ts`; `Character.afflict`)

Timed effects on anyone, given by an attack's `inflicts` (`{ ailment, chance, seconds, power }`,
arrows and weapons too) unless a shield turns it. HUD chips show seconds left; foes' bars show
pips; the health bar goes green while poisoned.

| Ailment | Effect | Sources | Cure |
|---|---|---|---|
| poison | damage every second past armour, no flinch (`Game.ailing`) | spider bites, wyvern sting dagger | Antidote |
| bleeding | as poison | goblin swordsman's blade | Linen Bandage |
| slow | a share of speed off (legs animate slower) | | |
| stun | no moving or striking (stars) | goblin chief's axe, charges into obstacles | |
| root | held to the spot (`Character.rooted`, frost at the feet) | Binding, Frost Shard, potion of rime | |
| burn | damage every second until it burns out; water puts it out | fire breath, dragonbone greatsword | |
| fever | no healing from food or rest, 15% slower, a minute | giant rat bite | Antidote |

Items with `cures` end them; companions use cures from their bags.

## Foes' tricks

Fields on `CharacterDef` (attacks are its `attack`, `alt`, `alts`). The brains share trick timing
in `Tactics`. The almanac records each trick once seen.

| Field | What it does (example) |
|---|---|
| `alt` | A second attack used whenever ready (`every`) and in range; `arc: 360` hits all round, `when: "crowded"` waits for two foes in reach, `when: "far"` only beyond main reach. Its sheet state has an event of the same name (`Character.tryAlt`). (scorpion sting, ogre stomp, golem slam, troll's and ettin's rock, toad's tongue) |
| `alts`, `enrage` | More second attacks on own timers, with their own `leap` or `when`. Below `below` health they (and `alt`) come `faster` times as often (dragon, ettin elder). |
| `leap` | A pounce from `from`–`to` m; the body is carried along its aim during the `air` share of the clip; sidestep and it lands on nothing (cougar; the dragon's claw, a short lunge from any nearer than `to`) |
| `unavoidable` | No shield, roll or slipping charm helps, only being out of reach on the hit frame; `drawSpinReach` shows the reach as a ring that fills while the clip winds up. With `hits` it strikes everyone in it (dragon's `spin`) |
| `breath` | Fire jet (`Breath`, `updateBreaths`): `length` m long, `width` at its end, swept `sweep`° each way for `seconds`, its front running out in half a second; everyone in it with a clear line takes damage and ailment every 0.5 s. Rock and pillars stop it, flames and all. Flames in `drawMagic`, scorches `drawScorches` (40 s), glowing throat (dragon) |
| `charge` (`ChargeDef`) | From `from`–`to` m runs straight at run speed × `speed`, never turning (`Character.charging`, sheet `charge` loop); hits once (`Game.chargeContacts`); hitting a tree or rock dazes it `daze` s (boar) |
| `regen` | Heals `perSecond` even in a fight; damage of kind `stoppedBy` pauses it `pause` s (troll: only fire, incl. potion of embers, finishes it) |
| `spells` (`MonsterSpell`) | Cast with a sheet `cast` state (`Character.tryCast`, effect on the hit frame, `Game.monsterCast`): bolts (`launchBolt`) or heals the worst-hurt of its band below 75%. Casters stand off at about 80% of bolt range (goblin shaman) |
| `pull` | The hit is dragged that many metres toward the attacker; tongue drawn by `drawTongues` (mire toad) |
| `venomSkin` | Striking it barehanded may give that ailment (mire toad) |
| `lurks` | Waits sunk in a pool (home moved to nearest water): still, `sink` m under, unclickable, no bar, until a foe enters aggro radius or hurts it; its `state` plays while sunk; `ring` dims its water rings. `shore`: follows onto land but gives up beyond that many metres and returns (wary a few s; a last grab first if one is ready), unless shot or spelled from afar since last home (giant leech 3 m, bog lurker 2.5 m); `bored`: on land and unhurt that many seconds, it forgets being shot at (bog lurker 6 s) |
| `deep` | Lives in deep water and never leaves it (kraken; `DeepBrain`): swims only where the water is `depth` m deep, whatever its clip (`Character.glide`, `Game.moveBody`). Its sheet's `lurk`, `surface` and `sink` states say how far under it is; sunk (`Game.under`) it is a ripple (`drawRipple`): no click, no bar, not a foe to anyone's eyes, and nothing can strike it. It sees `sight` m, swims at `swim`, surfaces once a foe is within its `alt`'s range, stays up `up` s drifting at `drift`, sinks for `under` s. Its spawn is placed where `at` says, in water that deep (`npm run maps` checks). Dead, it washes in toward the player to be looted |
| `tentacles` (on an attack) | `count` tentacles fanned `spread`° apart run out `range` m at `speed` (`Tentacle`, `updateTentacles`, drawn by `drawTentacles`). Each strikes the first foe it meets, drags them to the first water 0.35 m deep on the way to it and roots them `seconds` s. They get loose by a cut from a blade on the tentacle (their own or a friend's), anything that cures `root` (Loosing, which also wards off the next grab), or `breaks` damage since it took hold (to the creature, or blunt blows on the tentacle). A rider is pulled off the horse |
| `paces` | Its own speeds in water and on land (leech 4.6 / under 0.3 m/s; lurker 3.7 / 1.65) |
| `leads` (on an attack) | Aims where the foe will be by the hit frame if they hold their course (`Tactics.led`): running straight on doesn't escape it, turning aside does (bog lurker's grab) |
| `sprint` / `stalks` | Full speed for `seconds`, then `tired` share until rested; creeps at a walk until that near, then runs (cougar) |
| sheet `run_attack` | Loosing on the run: an archer (goblin archer, crossbowman) whose sheet has it shoots while running in at a foe once in range with a clear line (`Brain.pursue`); the run state sends `attack` there, and the body keeps its running pace along its aim meanwhile (`Character.runAttacking`). Built in the sprite sets as the attack's arms on a `Jog_Fwd_Loop` body |
| `missile: "boulder"` | A thrown rock, drawn as one (attack with `shot`) |
| `flees` | Below that health share a monster runs (then goes home to mend); an animal bolts |
| `mends` / `unmending` | Heal rate going home, share of max HP a second (`MENDS_HOME` 5%; ogre 1.2%); `unmending` never heals (stone golem) |
| `dodge` | Chance to roll aside from a frontal blow or arrow (brigand, sheet `dodge`) |
| `guard` / `heavy` | Blows within `arc`° of its front do `mult` ("Blocked"; hobgoblin). A `heavy` attack breaks a guard; a shield that blocks it still lets half through |
| `territory` | An animal attacks anyone within that many metres of home (bear) |
| `strikes` | An animal strikes whoever comes within that range while up, then slips away (adder) |
| `floats` | Floats that high; crosses water and bog like a swimmer, never drawn sunk (wisp) |
| `glow` | A halo and a light pool at night (`drawLight`; redrawn undimmed in `drawMagic`); dead, no light, only a dull grey smudge of halo (`deadGlow`) |
| `vanishes` | Out of its hours it is gone (hidden at home, mended) instead of resting. A spawn can set its own `active`/`vanishes` (`Brain.hours`), and finishes a fight first |
| `blinks` | Fades out for that many seconds after landing a blow; can't be struck meanwhile (`Character.blink`) |
| `lures` | `Brain`'s `lure` mode: seen within `sight` m it keeps `ahead` m in front of the player drifting toward bad ground (deep water, bog, toads), then fights once they are in it, in aggro range, or after `patience` s (wisp) |
| `flyer` (`FlyerDef`) | Run by `Brain.flyUpdate`. `air` states pass over everything (`Character.flying`); in `high` states only ranged attacks reach it (`Character.high`, `canHit`'s `ranged`). `always` flyers (cave bat) hover when still, dart in, bite, wheel `wheel` m off for `climb` s, jink (`erratic`), scatter from passing fire (`fearsFire`, `Brain.startle`) and avoid a lit player (`shunsLight`, `Wild.lit`). Ground fighters with `takeOffAt` (wyvern) take off at each health share, circle for `airTime` s diving with `swoop`, then land; `landing` attacks on touchdown; `groundBelow` grounds it for good. `death_flying` states fall |

Doors may need a world flag (`needs`, `shut`): [maps.md](maps.md).

## Monsters and animals (`src/ai.ts`)

- **Monsters** (`Brain`): idle/wander → chase → attack → leash home. Awake ones notice from
  further. A multi-monster spawn (wolves) runs as a `Pack` that roams together at night. Monsters
  go for the nearest party member. One hurt by the player (blow, arrow or spell, seen or not, from
  any distance, even heading home) comes for them and forgets its leash for `ALERTED` (20 s, again
  with each hurt).
  One that gives up a chase at its leash heads home and lets the player be for `GIVE_UP_COOL`
  (5 s); after that, a player who comes within its notice again while it is back inside its
  leash is chased anew (on the way home or at home). Otherwise it walks home and ignores them.
- **Bites on the run** (`runBite` in `ai.ts`, `Character.runAt`): a melee monster or fighting
  animal running at a foe who is running too (faster than `FLEEING`) never stops to bite. It
  bites once its spring will bring it within reach by the hit frame, allowing for the foe's speed
  away (at most `RUN_BITE` m beyond its reach), and is carried along its aim at `RUN_BITE_PACE`
  times its run until the blow lands, then at a run to the clip's end. While its bite cools down
  it keeps running at the foe. The aim is fixed when the bite starts, so stepping aside dodges it.
- **Ambushes** (`[[ambush]]` in a map, `Living.springAmbush`): a sentry posted at a spot; once it
  is chasing (it saw the player, or was struck, even to death) the foes come out of the named cave
  mouths in turn and fight as a band (`Pack.band`): one roused rouses all, none gives up while
  another fights (within `BAND_LEASH` of the spot), and melee ones fan out to the foe's sides
  (`Brain.flank`). Beaten (sentry and band dead) it is back a game day later, unless the world flag it names (`until`)
  is set: then it is over for good. Left half fought it is whole again next visit. The one in the game: the clearing at the
  top of the Pass, until the Pass is open; a smaller goblin company camps there after (a pack with `after`, back as any wild creature).
- **Swarms** (`src/swarms.ts`; `Swarm` in `mapdata.ts`): a set number of creatures that are not there until the player
  sets them off (`when`): coming `near`, going through a `door`, wading into `water`, or coming `back` to a place passed before
  (after `GONE` m more than its reach away). They come out at `from`, all at once or one every `every` seconds, already after the player.
  Once each: in the sewers for the run, in a cave until a game day has passed, or for good once its `until` is settled.
  The sewers' are placed by the generator and tuned by `SWARMS` (`src/data/sewers.ts`); a cave's by its `[[swarm]]` ([maps.md](maps.md)).
- **Animals** (`AnimalBrain`, the `neutral` faction): wander, graze or peck; skittish ones flee
  the player (birds take off, fly to a clear landing, land); hurt ones with an attack (goat, stag,
  dog, badger) fight back for a while, others bolt from the attacker for `ALARM_TIME` s however
  far the blow came from. They never start fights; auto-aim prefers monsters.
  Left-click on one only walks there (but see Shooting at what flies). A hurt animal that fights back (stag, goat,
  badger) follows whoever hurt it past its leash, as far as they were from its home.
- **Shooting at what flies** (birds and flying monsters): point at the creature itself, up where it
  is drawn (`Game.pick`, by its frame's picture and `FLYING_PICK` round it) or at its shadow. The
  one aimed at is the shot's `mark`: the shot leads it as it is loosed (`leadMark`) and climbs to
  its height (`Flight`). A bird on the wing is struck only by an arrow, bolt or creature spell aimed
  at it; other shots, bursts and blades pass under it, and Soothe Beast and Beast Friend don't reach
  it. It falls dead (`death_flying`) and can be butchered where it lies. With a bow or a charged
  staff or wand in hand a left click on a bird in the air shoots too, once a click.
- **Packs** (`packs`, metres): hurt a wild boar, and the others of its kind within that of it go for you too
  (`Game.rousePack`), as the dogs below do.
- **Farm dogs** (`guards`, metres): hurt a farm's stock (`kept` animals) within that of a dog
  and it goes for you (`AnimalBrain.defend`, "Grrr!") for `GUARD_TIME` (30 s), out to
  `GUARD_LEASH` (70 m) from home.
- **Townsfolk** fight back as a town when struck twice or hard, or on sight when they think badly
  enough of the player: [people.md](people.md), When the town turns.
- **Hours** (`active`: day, night, twilight, always): out of hours, a creature with a `den` (a
  spot or placed prop, usually a den prop) goes to ground (`Character.hidden`); without one it
  stands about near home and notices from nearer. Adders and night animals den; cave bats are
  out dusk to dawn; wisps drift over fens by night.
- **Dens for cover** (`DENS` in `data/creatures.ts`: `prp_118` forest den, room 2; `prp_119` grass den,
  room 3; `prp_164` rock den, room 1, so not shared). Small and camouflaged; the scatter rules
  sprinkle a few through meadows, woods and rocks. A kind's `dens` lists the ones it uses
  (hare: grass; fox: all three; badger, skunk: grass and forest; adder: rock and grass).
  Frightened (hurt, chased by the player or a hunter), it runs for the nearest one with room within
  `COVER_REACH` (25 m) that the danger is not nearer to, goes in (hidden, out of reach of blows
  and hunters), lies low `LIE_LOW` (20 to 45 s) and comes out once nobody is within
  `COVER_CLEAR` (16 m) (`AnimalBrain.takeCover`, `keepHidden`; `Wild.dens`).
- **Spiders and webs** (`spins` in `data/creatures.ts`: the giant spider, outdoors only). Each spawn group
  gets a lair (a rock den by where it was put) and ground webs round it (`prp_165`), laid the
  same way each visit (`Living.spinWebs`). The spiders lie hidden in the lair (`Brain.lair`) and come
  out when someone of the player's side is caught in one of its webs (`Brain.rouse`), when someone
  comes right up to the lair, or when a packmate fights. A web holds anyone but spiders, flyers and
  riders who walks into its middle for `WEB_HOLD` (4 s, a white ring at the feet), then tears; a
  blade's swing (any cut weapon, also to get free) cuts it, and a fire or magic bolt or blast
  burns it. Torn, it is spun again `WEB_RESPIN` (90 s) later, out of sight, while a spider of its
  lair lives.
- **Hunting** (`hunts`, `Hunt`): hungry predators head for prey in range, stalk, rush, pounce and
  stay by the kill, all within `range` of home; prey flee hunters; defensive animals fight back. Beast kills give the player
  nothing (no XP, loot or quest count), except a hunter with `forQuests`, whose kills count
  for quests that ask for that kind: the barn cat's rats count toward Rats at the Midden. A predator may hunt monsters too: barn cats hunt giant
  rats (Millbrook's midden), which do not fight back.
- **Swimmers** (`swims`: ducks, otters) enter deep water, switch to swim animation and are drawn
  sunk to `floatDepth`, cut at the waterline.
- **Creatures across maps**: a map's creatures are about while it is live (within 40 m of the
  player, or the player's own: [architecture.md](architecture.md), `LIVE_RADIUS`). They wander, chase and flee over its edges into the maps beside it, and stay its
  own wherever they go; when it goes cold they are remembered and gone, once out of sight.
- **The dead and hurt are remembered** (`People.wild`, by map and spawn slot): bodies lie
  `CORPSE_SECS` (150 s; longer while workable); a killed wild creature returns a game day later
  (`RESPAWN_HOURS`, `src/wilds.ts`), out of sight, or at once when a quest wants it ([quests.md](quests.md)). A kind with `awayDays` stays away that many game days (the dragon: two months, then it is back in its hall). One killed for a quest
  stays dead until its giver has been told (`People.killedFor`), and a spawn with `until` comes no more once that is settled ([quests.md](quests.md)). One left hurt stays hurt, less `WILD_MEND` (8% HP a game hour;
  a troll's regen heals fully).
- Colour variants: random per creature, or a spawn's `variant = "black"` for its group, or the kind's
  own `variant` in `DEFS`, one or a list to choose from (the ettin elder is the ettin's sheet in its `elder`
  colours, the plague rat the giant rat's in `plague`, which plain rats leave out).
- **Ettins** (`ettin`, and the boss `ettin_elder`): two-headed giants, noticing from afar, throwing
  rocks at anyone out of reach and running at them: slower than a running player, much
  faster than a walking one. They don't regenerate.
- **The kraken** (`kraken`, one, in Cold Tarn): the fight is waiting for it to come up. It must be in
  reach to strike (bow range), so whoever it can seize can shoot it; its beak only reaches those it
  holds or who wade out to it. Nobody in reach, it stays under and mends.

## Where creatures live

`maps/creatures.toml` gives each kind a tier (safe, moderate, hard, hardest) and each outdoor map
its tier and residents; `python3 tools/creatures.py write` puts the spawns in. The tiers, habitats
and lairs are in `maps/MAPMAKING.md` §7. In short: Millbrook and Ashford Vale are safe; the roads
east and south and Hillcrest's country moderate; the Greyfells, Wealds, Rushmere fens and deep
Eastwold hard; the Greyspine, the Crowns, the north coast and the Pass hardest (Aldermouth's
fields and city moderate again). Bears, cougars, wolves and adders live along every range's foot and
in the open fells, with four ettins in the Greyfells' remotest pockets and
a fifth in the basin hidden in the Crowns, before Orm's Hold (`int_crowns_cave_1`, `_2`).
The kraken lies in Cold Tarn, in `rushmere_fen_west`; once Tostig's quest is done, another lies in the sea off `greyfells_coast`.
The ettin elder lies at the bottom of the Giant's Larder (`int_greyfells_east_2`), and a goblin band holds the Sea
Burrows (`int_greyfells_west`). Above the Alder River in the Greyspine, a wolf pack dens in the Wolves' Cave
(`int_greyspine_cave`), and the Old Mine (`int_old_mine_1` to `_4`) grows worse level by level, from rats to stone golems.
Four small caves lie out in the open country: bats and rats in the Shore Cave (`int_shore_cave`), spiders in the Downs
Cave (`int_downs_cave`), a goblin band in the Root Cave (`int_root_cave`), and a pair of bears in the Chalk Cave (`int_chalk_cave`).

**The sewers** under Aldermouth (`src/data/sewers.ts`) have foes of their own, met nowhere else, among others from above
ground: rat swarms, plague rats, giant centipedes, slimes, spore-caps, giant beetles, cave crayfish, sewer leeches, gutter
lurkers and pale spiders.
- **Strength by depth**: a floor multiplies its foes' health, blows (and the ailments they leave) and XP (`strength`,
  `Character.might`), in a straight line from level 1 to `DEPTH.full`, by `DEPTH.strength` there, and levels off
  just past it. `DEFS` holds them as they would be at level 1. The name shows the level ("Giant Rat, level 12").
- The dead do not come back while the player is on their floor.
- **Bosses**, every ten levels, across the only way down (`BOSSES`): the Rat King charges and is dazed if it hits a wall;
  the Centipede Queen's bite is the worst venom there is; the Drowned Lurker drags in whoever keeps off; the Goblin King charges, and has
  his band; the Warden of the Old Works slams the ground as other golems do, and wider. Blunt weapons for
  the Warden, and for beetles.

**The dragon** lies in the Burnt Hall (`int_dragon_lair`), a dwarf hall under the Greyspine, below the three levels
of the dragon's deeps (`int_dragon_deeps_1` to `_3`), which `dragon_gate` at the end of the dragon path opens into; the
hoard crown is in it. Its fire reaches the whole length of the hall, so the pillars are the only cover; its claw
lunges; its `spin` coils for about a second, then strikes all round, and must be run from; below 60% it takes to
the air, and below 30% it stays down, enraged.
