# Magic (`src/magic.ts`)

Spells are kept in the character's book (the almanac's Spells tab, on the book's Person page), apart from skills. Anything
can be written in the book; casting needs the levels. ME, the book, school levels and hotbar
spells live on `Hero` (`rpg.ts`); casting, bolts and drawing are in `game.ts` (`castSpell`,
`updateBolts`, `drawMagic`).

- **Schools** (`SCHOOLS`): Energy, Fire, Frost, Healing, Summoning, Beasts. Each spell has a major
  school and may have a minor one. Casting trains them: the ME cost goes to the major school,
  40% (`MINOR_SHARE`) to the minor. A level needs `schoolNeed(level)` = 20 × level^1.5, up to 50.
  A school shows in the Spells tab once you know one of its spells.
- **Requirements** (`needs`): school levels (`needs.schools`: Firebolt needs Fire 3) and other
  things (Binding: a staff in hand). Every school has a spell that needs nothing. The book ticks
  or crosses each need; the hotbar greys out what can't be cast.
- **Power** (`spellPower`): +3% damage, healing and duration per major-school level past 1
  (`grows`; Mend 1%), +1% per minor-school level.
- **ME**: blue bar under HP. Starts at 40 (`START_ME`); spending is practice toward more, up to 400. A small
  pool grows and comes back faster than a large one, so a beginner casts often: a new character's
  refills in 1 minute out of a fight and under 3 in one, easing to 2 and 8 minutes at 150
  (`SEASONED_ME`) and over (`meNeed`, `meRegen` in `src/magic.ts`). It is full again on sleep or after a fall.
- **Party members** cast too, by the same rules ([party.md](party.md)).
- **Learning**: reading a scroll (`scroll_<spell>` items; click in the bag) writes the spell and
  uses the scroll. A conversation teaches one with the `spell` effect (`spell: "mend"`, checked by
  `npm run maps`). Everyone knows Magic Missile. Every spell has a scroll (`scrolls()` in
  `rpg.ts`, worth the spell's `price`). The first spell of each school (no needs) costs 10–20c and is sold to anyone in
  every town: by the general stores, Gilbert in Millbrook and Aelfgifu in Aldermouth (`TOWN_WARES`; the census checks).
  Other sellers: Aelfgifu (nearly every school, the strongest to friends), Gilbert, Ailith (Beasts), the healers
  Ermengarde, Gisela and Agatha (Healing). Goblin shamans drop low scrolls, the dragon Meteor.
- **Casting**: from the hotbar; not on horseback. A key casts at the pointer; a click on the square
  holds a targeted spell ready, and each left click casts it until it is put away (its square
  again, Esc, right click, or opening the book or a conversation). Or **from the hands**: a spell
  kept in an Equip square and taken up (Q or the hotbar's hand; [player.md](player.md)) is held with
  empty hands (`Hero.heldSpell`) and cast like a bow shoots (`Game.shooter`): a right click casts it
  at the pointer as its hotbar key would (held, again as soon as it can), Space the same, a click on a
  foe walks into the spell's range (`SPELL_REACH` without one) and casts. In a fight an aimed one shows its line to
  the pointer, as a bow does (`Game.heldAim`, `drawAim`). Same ME, cooldown and
  practice as any cast. Spot spells fly toward the pointer (at the
  creature under it if any); creature spells take whoever is under or nearest the pointer (foes
  first). Each has a `cooldown`. Spells hurt whom weapons would (`canHit`), via
  `hit(..., { magic: true })` with 8% crits, and train no weapon skill. Bolts fly like arrows,
  stop at the first body or solid thing, glow, and light the ground at night.

Ten spells a school, low to high (a needs of school 1–3 is low, 4–8 middle, 10–14 high; scroll
prices follow). Aim: `point` flies toward the pointer, `creature` takes one, `self` is cast on
yourself or round you.

| Spell | School (minor) | Needs | ME | Aim | Scroll | Does |
|---|---|---|---|---|---|---|
| Magic Missile | Energy |  | 5 | point | 11c | 6–10 damage; flies 14 m |
| Arcane Ward | Energy | Energy 2 | 12 | self | 90c | +8 defence; 30% less harm from spellcraft, for 90s |
| Repulse | Energy | Energy 2 | 8 | self | 80c | 3–5 damage to every foe within 2.5 m, thrown back |
| Missile Volley | Energy | Energy 4 | 12 | point | 160c | 3 darts, each 5–8 damage; flies 14 m |
| Thunderclap | Energy | Energy 5 | 20 | self | 400c | 10–16 damage to every foe within 3.5 m, thrown back |
| Lightning Bolt | Energy | Energy 6 | 15 | point | 450c | 12–18 damage, leaps to 3 more; flies 16 m |
| Quicken | Energy | Energy 7 | 20 | self | 500c | +25% attack speed; +10% movement speed, for 45s |
| Overcharge | Energy | Energy 9 | 25 | self | 650c | ME comes back 50% faster; Spells 30% stronger, for 30s |
| Chain Lightning | Energy (Fire) | Energy 11 | 28 | point | 900c | 18–26 damage, leaps to 4 more at full strength; flies 16 m |
| Starfall | Energy | Energy 14 | 45 | point | 1400c | 32–46 damage to all within 3 m of a spot; 14 m |
| Spark | Fire |  | 3 | point | 10c | 4–6 damage; flies 10 m |
| Kindle Blade | Fire | Fire 2 | 10 | self | 110c | Blows burn for +4 fire harm, for 60s |
| Firebolt | Fire (Energy) | Fire 3 | 12 | point | 250c | 16–24 damage, bursting 1.6 m round; flies 14 m |
| Searing Dart | Fire | Fire 4 | 8 | point | 220c | 7–10 damage, burns 5s; flies 12 m |
| Fire Ward | Fire | Fire 4 | 14 | self | 260c | 60% less harm from fire; Never burning, for 120s |
| Ring of Fire | Fire | Fire 6 | 22 | self | 520c | 10–15 damage to every foe within 3.2 m, thrown back, burns 4s |
| Fireball | Fire (Energy) | Fire 7 | 24 | point | 700c | 26–36 damage, bursting 2.6 m round; flies 15 m |
| Immolate | Fire | Fire 8 | 20 | creature | 760c | 6–10 damage, burns 8s; 12 m |
| Flame Shroud | Fire | Fire 10 | 28 | self | 950c | 40% less harm from frost; Strikers take 10 harm back; Blows burn for +3 fire harm; Sheds light 6 m round after dark, for 60s |
| Meteor | Fire (Energy) | Fire 14 | 50 | point | 1600c | 45–65 damage to all within 3.6 m of a spot, burns 5s; 16 m |
| Frost Shard | Frost |  | 5 | point | 12c | 5–8 damage, holds 0.8s; flies 12 m |
| Chill | Frost | Frost 2 | 7 | creature | 90c | 3–5 damage, slows 6s; 12 m |
| Binding | Frost (Energy) | Frost 3, a staff | 15 | creature | 300c | Holds a creature 4s, 3–5 damage; 10 m |
| Ice Armour | Frost | Frost 4 | 16 | self | 280c | +10 defence; 50% less harm from frost, for 90s |
| Frost Nova | Frost | Frost 5 | 18 | self | 420c | 6–10 damage to every foe within 3.5 m, thrown back, holds fast 2.5s |
| Ice Lance | Frost | Frost 6 | 18 | point | 520c | 20–28 damage, holds 1s, through all in its path; flies 15 m |
| Frostwalk | Frost | Frost 7 | 15 | self | 450c | +15% movement speed; Water, bog and mud do not slow you; Never slowed; 50% to shrug off held fast, for 120s |
| Hailstorm | Frost | Frost 8 | 26 | point | 780c | 16–24 damage to all within 3 m of a spot, slows 4s; 14 m |
| Glacial Prison | Frost (Energy) | Frost 10 | 30 | creature | 950c | 10–14 damage, holds fast 8s; 12 m |
| Blizzard | Frost | Frost 14 | 50 | point | 1500c | 28–40 damage to all within 5 m of a spot, slows 6s; 15 m |
| Mend | Healing |  | 10 | self | 14c | Heals 30 HP |
| Soothe Wounds | Healing | Healing 2 | 10 | self | 150c | Heals 60 HP over 15s |
| Cleanse | Healing | Healing 3 | 10 | self | 200c | Heals 5 HP; ends poisons, bleeds, fever, burns, slows |
| Blessing of Vigour | Healing | Healing 4 | 16 | self | 300c | Mends 2 HP a second, even fighting, for 60s |
| Healing Circle | Healing | Healing 5 | 22 | self | 450c | Heals 40 HP, you and friends within 8 m |
| Aegis | Healing (Energy) | Healing 6 | 22 | self | 550c | 20% less harm from blades and axes; 20% less harm from arrows, daggers and points; 20% less harm from staves, fists and blunt blows, for 60s |
| Purity | Healing | Healing 7 | 18 | self | 520c | Never poisoned; Never filth fever; Never bleeding, for 180s |
| Greater Mend | Healing | Healing 8 | 30 | self | 800c | Heals 110 HP |
| Renewal | Healing | Healing 11 | 40 | self | 1100c | Heals 90 HP, you and friends within 10 m; ends poisons, bleeds, fever, burns |
| Restoration | Healing (Summoning) | Healing 14 | 70 | self | 1800c | Heals 260 HP, you and friends within 12 m; ends poisons, bleeds, fever, burns, slows, stuns, holds fast |
| Will-o'-Wisp | Summoning (Energy) |  | 6 | self | 12c | A light at your shoulder for 90s |
| Grey Hound | Summoning (Beasts) | Summoning 2 | 18 | self | 180c | A grey hound at your side for 60s |
| Fetch | Summoning | Summoning 3 | 10 | creature | 220c | Draws a creature up to 7 m toward you; 14 m |
| Lantern of Stars | Summoning (Energy) | Summoning 4 | 14 | self | 200c | A light at your shoulder for 300s |
| Blink | Summoning (Energy) | Summoning 5 | 12 | point | 380c | Steps to a clear spot up to 8 m off |
| Spider Kin | Summoning (Beasts) | Summoning 6 | 26 | self | 520c | 2 great spiders at your side for 45s |
| Shadow Cat | Summoning (Beasts) | Summoning 8 | 30 | self | 700c | A shadow cat at your side for 60s |
| Stone Servant | Summoning (Energy) | Summoning 10 | 40 | self | 1000c | A stone servant at your side for 90s |
| Pack of Hounds | Summoning (Beasts) | Summoning 12 | 45 | self | 1200c | 3 grey hounds at your side for 60s |
| Great Bear | Summoning (Beasts) | Summoning 14 | 55 | self | 1500c | A great bear at your side for 90s |
| Soothe Beast | Beasts |  | 8 | creature | 13c | Calms an animal for 45s; 12 m |
| Wolf's Stride | Beasts | Beasts 2 | 10 | self | 110c | +20% movement speed, for 90s |
| Adder's Bite | Beasts | Beasts 3 | 10 | creature | 180c | 4–6 damage, poisons 8s; 12 m |
| Bear's Hide | Beasts | Beasts 4 | 16 | self | 260c | +8 defence; 30% less harm from wild beasts, for 90s |
| Calm the Herd | Beasts | Beasts 5 | 18 | self | 320c | Calms every animal within 10 m for 60s |
| Thorn Snare | Beasts | Beasts 6 | 18 | point | 420c | 3–6 damage to all within 2.5 m of a spot, holds fast 3s; 12 m |
| Beast Friend | Beasts | Beasts 7 | 25 | creature | 600c | An animal fights at your side for 90s; 12 m |
| Fox's Cunning | Beasts | Beasts 8 | 16 | self | 550c | Stealth +6; Foraging +4; Noticed 35% less far; 10% to slip a blow, for 120s |
| Roar | Beasts | Beasts 10 | 25 | self | 850c | Monsters within 8 m flee for 6s |
| Hornet Swarm | Beasts (Summoning) | Beasts 12 | 35 | point | 1100c | 8–12 damage to all within 3 m of a spot, poisons 8s; 14 m |

Numbers are before `spellPower`.

**Effect kinds** (`SpellEffect`; each handled in `workSpell`):
- `bolt`: a dart (`count` fanned, `burst` at the end, `hold` roots, `chain` leaps from foe to foe
  within `CHAIN_REACH`, each leap a falling share of the harm, `CHAIN_FALLOFF`, or all of it if `steady`, `pierce` flies through everyone, `inflicts` an ailment).
- `bind`, `curse`: a creature is held, or harmed and afflicted, without a missile.
- `heal`: at once or `over` seconds, on friends within `party` m, ending `cures`.
- `light`: a wisp at the shoulder. `blast`: round the caster, thrown back. `area`: round a spot.
- `soothe`: one animal, or all within `radius`. `fear`: monsters within `radius` flee
  (`Brain.frighten`; ones over `FEARLESS_HP` HP don't).
- `buff`: a `Charm` ([player.md](player.md#magic-in-gear-srcgearts)) for `seconds` (`Hero.bless`; one of
  each spell at a time, recast to renew; HUD chips show them; not saved).
- `summon`: `count` creatures of `sheet` fight for you for `seconds`, then fade; `befriend`: an
  animal does the same. Both use `CompanionBrain` (`Game.toAlly`), are not party members and are
  not saved. `blink`: a step to a clear spot. `fetch`: draws a creature toward you.

Harm is the major school's kind unless `harm` says (lightning is `shock`, thorns `cut`).

**Adding a spell**: an entry in `SPELLS` (`src/data/spells.ts`: schools, cost, target, cooldown, `needs`, an `effect`,
`price` for its scroll, and a 24 × 24 SVG `glyph` with its `tint`), and a seller in
`src/people/`. Its scroll item is made from it. A new school is an entry in `SCHOOLS` and needs a
spell with no requirements (in `TOWN_WARES`); aim for about ten a school.

## Magic staffs and wands

Items with `charged: { spell, charges, rest, recharge, power? }` (`rpg.ts`) shoot a bolt spell
like a bow (`Hero.shoots`, `Game.shotOf`): Space toward the pointer, right click from where you
stand, a click on a foe from bow range. No ME, book or school levels; they train nothing. Each
shot spends a charge; unused for `rest` s, one comes back every `recharge` s (`Hero.tickCharges`,
`Hero.charges` by item id, saved, so two of one item share). Charges show on the bag and hand
squares and in a chip under the HUD (hover: when the next comes back). A magic staff is two-handed, drawn as a staff in its own colours,
and fights as a staff when spent. A wand is one-handed (`weapon: "wand"`: thrust like a dagger,
drawn as one in wood and brass, Dagger skill), a poke when spent. The spell must be a bolt, the
item a main-hand `weapon: "staff"` or `"wand"`.

**Enchanted things** that cast are the player's own work: see below.

**A wand of travel** (`travels: { charges, rest, recharge }`, the Wand of Wayfaring) is carried,
not held: clicked in the bag it opens the map (`Game.travelBy`), and a place clicked there takes the
player to it for a charge (`IslandMap.mapClick`, `Hero.spendTravel`). Its charges come back like a
charged item's (`chargesOf`). Sold by Aelfgifu, and by Gilbert to a friend. Without one the map
does not travel, except in development (`npm run dev`).

**The rock rings.** Five rings of rocks stand round the island, one near each town (`src/data/waystones.ts`;
where each lies: `maps/MAPMAKING.md` §5), and each has a waystone, carried in the bag. Walking into the middle of
any ring takes the player and the party to the ring of the waystone carried (`src/rings.ts`); with several the
player is asked which. It costs nothing and never runs out, but a ring does nothing with no waystone, or only its
own, or on horseback. On arriving, the ring underfoot waits until the player has stepped out of it. Each waystone
comes from a quest ([quests.md](quests.md), The waystones).

`count` shots fan out at once (Wand of Volleys). Sellers: Gilbert (the cheap ones), Aelfgifu (most,
the best to friends); the Staff of the Burning Sky and Wand of Fireballs only from the dragon.

| Item | Hands | Shoots | Charges | Rest, then a charge every |
|---|---|---|---|---|
| Apprentice's Staff | two | Magic Missile | 12 | 15 s, 8 s |
| Staff of Embers | two | Firebolt | 5 | 20 s, 25 s |
| Wand of Missiles | one | Magic Missile (90%) | 8 | 12 s, 10 s |
| Wand of Frost | one | Frost Shard | 8 | 12 s, 12 s |
| Staff of Sparks | two | Spark | 20 | 8 s, 3 s |
| Staff of Frost | two | Frost Shard | 10 | 12 s, 9 s |
| Staff of Storms | two | Lightning Bolt | 6 | 20 s, 18 s |
| Staff of Deep Winter | two | Ice Lance | 5 | 25 s, 24 s |
| Staff of the Burning Sky | two | Fireball | 4 | 25 s, 30 s |
| Wand of Sparks | one | Spark | 12 | 8 s, 4 s |
| Wand of Searing | one | Searing Dart | 6 | 12 s, 14 s |
| Wand of Volleys | one | Missile Volley | 4 | 15 s, 15 s |
| Wand of Fire | one | Firebolt (90%) | 3 | 20 s, 25 s |
| Wand of Lightning | one | Lightning Bolt | 4 | 15 s, 18 s |
| Wand of Ice | one | Ice Lance | 3 | 20 s, 25 s |
| Wand of Chains | one | Chain Lightning | 2 | 25 s, 40 s |
| Wand of Fireballs | one | Fireball | 2 | 25 s, 40 s |

## Enchanted things (`src/enchantment.ts`)

What the player lays on made gear ([skills.md](skills.md), Enchanting) is a spell or a buff (`BUFFS`) at some strength. `givesOf` turns
it into the fields all magic gear has, by the kind of effect and the sort of thing; the numbers are `SPELL_ON` in `src/data/enchanting.ts`.

| Spell | Weapon or bow | Armour or shield | Stave | Ring or necklace |
|---|---|---|---|---|
| bolt | harm of its kind, with its chain, burst or ailment | resistance to its kind | shot from the stave (`charged`) | cast |
| blast, area | a burst round whoever is struck | thorns | cast | cast |
| buff, light | some of its charm, while held | the same, while worn | the same | the same |
| heal | drain | HP comes back | cast | cast |
| bind, curse | may leave its ailment | a ward against that ailment | cast | cast |
| summon, blink, fetch, soothe, befriend, fear | nothing | nothing | cast | cast |

- **Cast** (`ItemDef.casts`): put the thing on the hotbar (its right-click menu, or drag it from the bag or its slot) and use it as a spell. It works
  only while worn, spends a charge and no ME, needs neither the book nor the school, teaches nothing, and is as strong as the thing.
  Its charges come back as a staff's do. It shares the spell's own wait with casting it from the book.
- A bow's magic goes on every arrow, beside the arrow's own.
- `limits` keeps any one thing from giving too much of what adds up over many, and `SUM_CAPS` (`src/gear.ts`) caps the whole.

