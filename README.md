# Odos

Isometric action game in TypeScript + Canvas 2D (no engine), built with Vite.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build in dist/
npm run maps     # compile maps/*.toml into public/assets/maps/ (previews in output/maps/)
```

## Controls
| Input | Action |
|---|---|
| WASD / arrows | move (Shift = walk) |
| Left click | move to point, or click an enemy to attack it (hold to keep going); on a peaceful animal it only walks there; on a townsperson, walk up and talk; click a gate to open or shut it; with a trade and its tool, click deep water to fish, a tree to cut wood, or a carcass to butcher and skin it; click a flower, herb, shrub, tree or dead log to forage from it |
| Right click | walk to that spot, then swing (at whatever is in reach); on an enemy or animal, go to it and attack once close enough (hold to keep swinging). Draws the sword first if needed. With a bow, or a magic staff or wand with charges left, shoots at the creature or spot from where you stand instead of walking closer |
| Space / J | swing, auto-aimed at the nearest enemy in reach, or an animal when no enemy is. With a bow, or a charged staff or wand, shoots toward the mouse pointer. While fishing, strikes |
| X | get down from a horse (click a riding horse to get on, once you can ride) |
| F / Tab | draw / sheathe weapon. While drawn, the ground shows your reach: the cone a Space swing would sweep (red when it would land), or a bow's (or charged staff's or wand's) line toward the pointer, with a red ring under whoever would be hit. A blow stops at the first body it meets, so it strikes one foe (unless the attack's `hits` allows more) |
| C | sneak: crouch and creep (sword sheathed); animals notice you and monsters aggro from half as far. Running is the opposite: you are noticed from 1.5× as far |
| Wheel, + / − | zoom (0.75× to 2×; not while the map is open) |
| L | almanac (pauses the game): the people, wildlife, fish, items, skills, spells and recipes you have come across; L or Esc to close |
| K | cooking (pauses the game): put ingredients from the bag in a pot and cook a dish or brew a potion; your recipes are listed beside it. K or Esc to close |
| M | overworld map (pauses the game; click a place to travel there; M or Esc to return); not indoors |
| G | debug overlay (walkable tiles, aggro/leash rings, path) |
| H | show or hide the controls on screen (hidden at first) |
| 1 – 8 | use that hotbar square: eat or drink what it holds, or cast its spell. A spell aimed at a spot (Magic Missile) flies toward the mouse pointer as the key is pressed; one aimed at a creature (Binding) takes whoever is under the pointer |
| Click a spell | on the hotbar: one with a target then waits for a click on it (a crosshair, and the line it will fly), and the square glows; right click, Esc, or clicking it again puts it away. One without a target is cast at once |
| 1 – 9 | in a conversation, choose that answer (or click it); the hotbar keys wait until it ends |
| Esc | menu (pauses): resume, save to one of eight named slots (saving over a used slot warns first), load, new game, help; Esc puts away a spell waiting for its target, ends a conversation, or closes a chest or the map, first |
| Click a chest | walk to it and open it (in the panel); Esc or walking away closes it |
| Click a bed | walk to it and sleep until 06:00 (from 19:00 on, with no foe near); you wake with full HP, and so does the party |

## Hotbar
A row of eight squares along the bottom of the game view (`src/hotbar.ts`), used with the keys
1 to 8 or a click. Drag food, drink or a potion from the bag (or a chest) onto a square to put it
there, or click a square under Hotbar on a spell's (or a potion's or dish's) page in the almanac; anything else is refused. Drag between squares to swap them, right-click one to empty it.
Using a square eats or drinks one of its item from the bag (`Hero.consume`, as clicking it in the
bag does), and the square flashes. It shows how many are carried; when none are left it stays,
greyed ("No Healing Potion left"), so buying more fills it again. An item sits in one square at
a time. The squares are saved with the character (`Hero.hotbar`; older saves start with an
empty bar), and a new character starts with a Healing Potion and bread in 1 and 2, and Magic
Missile in 3. A square holds a `HotbarEntry` (`rpg.ts`): `{ kind: "item", id }` or
`{ kind: "spell", id }`. A spell square shows its ME cost, greys out while it can't be cast (too
little ME, or something it needs; the tooltip says what), and is shaded while it cools down.
The bar hides during a conversation, a shop or gift window, the almanac, the menu, the map, sleep
and a fall; in a conversation the number keys are answers.

## Character panel
The panel on the right (I hides it) shows the explorer, worn gear either side of the portrait
(standing at ease; click the portrait to turn it), level and XP, HP, ME, attack, defence, the purse, and a Bag, a
Quests and a Party tab (skills and spells are in the almanac). In the bag, click an item to wear it, eat or drink it, or read a scroll; right-click to drop it
on the ground, and drag items between squares or onto a gear slot; click a gear slot to take it off.
Hovering anything gives its details, and for gear what wearing it would change.

- **Pouch**: below the bag's 24 squares, the pouch holds provisions only (`pouchItem` in `rpg.ts`:
  foraged goods, food and drink, potions and cures, dishes, fish and meat). Its squares are the end
  of `Hero.bag` (from `Hero.pouchFrom`), so everything that counts or takes from the bag sees them too.
  Provisions always go into the pouch, and it never fills: `Hero.tidyPouch` keeps an empty row at its
  end (at least 24 squares, trimmed back as it empties). The panel shows four rows and scrolls for
  the rest. Gear can't be moved into it. Saves from before the pouch move their provisions into it on loading. Companions'
  bags have no pouch.

- **Dropping**: a stack right-clicked in the bag lands on the ground a metre or so from the
  player (a clear, dry spot, apart from other piles), drawn as its icon (`Game.piles`). Hover
  one for its name; left-click it to walk over and pick it up (as much as the bag holds).
  Piles are not saved: they are gone once the player leaves the map, so anything worth
  keeping belongs in a chest.
- **Coins** are counted in copper: 100 copper make a silver, 100 silver a gold (`rpg.ts`). Millbrook deals in copper: only the best wares (the pedlar's staffs and wands, mail, a felling axe) cost silver.
- **Attack** is the weapon's; a swing does 75% to 125% of it, raised by the weapon's skill.
  **Defence** is the sum of worn armour, and takes D / (D + 30) off every blow. **Max HP** is
  24, +10 a level, +6 a Toughness level (known from the start, so 30 at first), plus gear. Wystan in the Millbrook Arms trains Toughness up to 5 for 20 copper.
- **Skills** grow with use (`SKILLS` in `rpg.ts`); the almanac's Skills tab lists them in three groups, showing
  only those with some proficiency: a trade once taught, any other once first practised.
  - **Weapons**: Sword, Two-Handed Sword, Axe, Dagger, Staff, Bow and Brawling (no weapon). Each gives its own
    weapon +3% damage and +0.8% attack speed a level. Practice (`weaponPractice`): swinging
    at nothing teaches the first three levels; hitting peaceful creatures teaches up to
    level 8; after that only foes teach, more the harder they are (their kill XP), and a foe
    much weaker than the skill teaches little. A critical hit counts double. Saves from
    before keep Weaponcraft's level as Sword.
  - **Body**: Shield (taking blows with a shield worn: a chance to block, 5% +1% a level up
    to 45%, and a blocked blow does 40%). Toughness is known from the start (level 1;
    trained by taking blows: +6 max HP a level; Wystan in the Millbrook Arms, once he likes you,
    trains it up to 5). Stealth is taught, like the trades, and gives nothing until then
    (Ailith the huntress; trained by sneaking about: noticed 3% less far a level). Health does not come back by itself: food mends it for a while after eating, each its own amount over its own time (`heal` and `mends` on the item, `Hero.eat`; a meal or drink bought at the bar takes `MEAL_SECS`, 20 s): forage and raw fish are a quick mouthful (8 to 10 s), bought food a little more (bread 15 HP over 20 s, a mutton pie 30 over 30 s), and cooked dishes far more (a Hunter's Stew 80 over 60 s), a healing potion heals at once (`instant`: 40 HP; a Strong one 100 and a Great one 200, sold by the apothecaries and healers of the bigger towns), and a night's sleep mends all of it. Companions are the same.
  - **Trades** start unknown (level 0) until someone teaches them (the `teach` effect in a
    conversation), and need a tool, carried in the bag or held (a fishing rod must be held). Click the target: the player
    walks there and works under a progress bar; moving, a click, an attack or being hit stops
    it. With practice the work goes faster, fails less, and brings better goods.
    - **Fishing** (fishing rod, held in the main hand: wear it from the bag; Edwin, the old
      fisherman on the Ashford dock): click deep water within 6 m of the bank. Holding the rod you
      fight bare-handed; it is drawn only while fishing. The float rocks while you wait; when a fish comes it nibbles
      (the float bounces a little, with ripples), then takes the bait: the float goes right under,
      or is drawn steadily away across the water. Strike then (left-click the water or the
      float, or Space): you have about a second (`strikeWindow` in `rpg.ts`, a little longer with
      practice), and the quicker the strike the likelier it is landed (`fishLand`). Striking while
      it only nibbles is too soon and loses it; too slow and it is gone, bar a small chance it
      hooks itself (`LATE_LAND`). A few nibblers (`NIBBLE_LEAVES`, 10%) lose interest and swim off.
      Clicking water within reach before a fish takes the bait casts again there (losing a
      nibbling fish); clicking further out walks off as usual. The cast is `Cast` in
      `game.ts`. Every kind of water has fish of its own (`FISH` in `rpg.ts`), each from a level:
      a **lake** has roach, perch, bream (3), tench (7), eels (10) and pike (18, mostly where it
      is deepest); a **river** gudgeon, roach, perch, chub (4), trout (5), grayling (9), eels and
      now and then a salmon (25); a **brook** gudgeon, chub, trout and grayling; a **marsh**
      roach, bream, tench and eels; an **estuary** (the Ash mouth below Ashford Lake) flounder,
      eels, sea bass (14) and salmon; the **sea** flounder, mackerel (6) and sea bass. With
      practice the common fish give way to the better ones. The first cast into a water names
      it ("Fishing Ashford Lake"). People tell you where to go: Edwin ("Where should I fish?",
      water by water), Godric (the Ash in the Pines, Pine Marsh), Ailith (eels in Pine Marsh),
      Gilbert (the sea), Maud (what she wants for the kitchen) and Wystan (salmon, once he likes
      you). It keeps casting until you move. The explorer holds the rod out (the `fish` state, with the
      `rod` layer worn in place of the weapon), and kneels to butcher and skin (`kneel`).
    - **Woodcutting** (any axe; Godric, the woodcutter in Greystone Pines): click a tree or a
      fallen trunk. Each load gives firewood, timber from level 3 (standing trees only), and
      from level 12 yew staves from a yew. A tree gives three loads a visit. With the axe in
      hand you swing it at the trunk. A tree or log that can also be foraged (see Foraging) is
      cut only with the axe in hand; with it in the bag, the click forages, and cuts only when
      there is nothing to gather.
    - **Butchery** and **Skinning** (a skinning knife or a dagger; Ailith, the huntress in
      Millbrook): click a carcass. One click does both trades if you know both. Butchery gives
      a share of the meat from creatures folk eat; skinning gets the hide off whole or ruins
      it. From level 8 some come out prime or fine, worth 2.5 times as much. A carcass you
      could still work lies for 90 s instead of fading. What a creature gives is its
      `carcass` in `defs.ts`.
    - **Foraging** (no tool; everyone starts at level 1, so it is listed from the start): click
      a plant to walk to it and gather (kneeling, except at a tree), 2.5 s for a small plant and
      4 s for a shrub, tree or log at level 1. Each gathering takes one part of the plant (its
      root, leaf, flower, berries, sap, bark, or a fungus on dead wood), now and then two
      (`forageDouble`), or is spoiled in the picking (30% at first, `forageSpoil`). The rarer
      parts open up with the skill and grow likelier past it: a plant with nothing at your level
      says "You don't know what to take from it" (Fly Agaric before level 2). Some come only at
      some hours: poppy milk from evening to morning, dewmoss at dawn, ghostlight caps and fern
      seed by night. A small plant (a flower or herb in the grass) is gone once gathered and
      grows back in 24 to 48 game hours; a shrub, tree or log gives one to three gatherings,
      then is "picked over" for 36 to 72 hours. What is picked is kept with what people
      remember (`People.foraged`, by map and prop index), so it is in the autosave and save
      slots, and stays picked across map changes. Lessons raise the skill rather than teach it
      (the `boost` effect): Ailith to level 5 (20 copper), Hedda to 9 once you are at 4 and she
      likes you (30 copper), Gilbert to 15 once you are at 8 and he is a friend (80 copper). Hedda
      buys dye plants and fibre at home, Maud's kitchen buys berries, nuts, pot-herbs and good
      mushrooms, and Gilbert pays better than his usual for rare simples (and buys the rest
      cheaply, as he buys anything). The goods are meant for potions too.
      - The plants and their parts are `PLANTS` in `src/forage.ts`, keyed by landscape prop
        name; the goods are `GOODS` there (merged into `ITEMS`, marked `forage`), each with
        an icon by sort: herb, flower, berry, root, mushroom, sap, nut, bark. A part is
        `{ item, w, min?, hours? }`: its weight among the plant's parts, the level it is found
        from, and the hours it can be found in. A larger plant may set `loads` and `regrow`.
        `npm run maps` checks that every plant names a real prop and every part a real item.
      - Where a plant grows is its prop's place in `maps/scatter.toml`. Each biome rule has a
        plant found in no other (wild strawberries in clearings, chanterelles in pine woods,
        sea kale and samphire on the `shore` along the sea), and some named places have their
        own rule, the biome's `base` plus a plant of their own: sea pinks on Gullhaven Downs,
        pasqueflower on the Hillcrest chalk, saltcaps in the Saltwood, herb Paris in Hollin
        Wood, deadly nightshade in the Eastwold, marsh orchids in Rushmere Fen, cloudberries in
        the Pine Marsh, valerian in the Sallows.
      - Small plants are decoration, baked into the ground like the rest. A gathered one is
        left out of the bake (`Terrain.hidden`) and the chunks it touches are painted again
        (`Terrain.refresh`), and again when it grows back, so it keeps the shadows that fall
        across it.
      - A picked-over shrub, tree or log shows its `picked` landscape state
        (`Game.showPicked`, built in the landscape pipeline: see "Foraged plants" in
        `sprite_generator/README.md`): berries, blossom and nuts gone and the leaves thinned,
        pale blazes on a sap or bark tree, a conifer's low boughs stripped and its trunk
        blazed for resin, the bracket fungi cut from dead wood. Its baked shadow moves with
        it (`Terrain.refresh(prop, before)`). The grown look shows what there is to gather:
        oaks carry acorns, beeches mast, ashes keys, limes blossom, hazels catkins, yews and
        junipers berries, and dead wood its fungi.
  - **Riding** (Hob, the groom at the Millbrook paddock, thirty copper): click a riding horse to
    walk up and get on; X gets down, and the horse stays there. Mounted, the player moves at
    the horse's pace (Shift walks it, otherwise it gallops: 1.8 and 6.2 m/s, 1% faster a
    Riding level up to 40%), and cannot fight, work a trade, sneak or go through doors. Riding
    trains the skill, galloping fastest. The horse comes along through map exits.
    Drawing: the horse NPC leaves the map while ridden (`Character.mount`); its own sheet is
    drawn with the rider sheet over it (`RIDER_SHEET` in `defs.ts`, the explorer seated,
    built as `chr_033` with the explorer's gear layers), both on the horse's frame.
- **Looks**: what is worn recolours the explorer. Weapons recolour the blade, body gear the
  tunic, legs the hose, feet the shoes, a ring the glowing gems; an empty body, legs or feet
  slot shows a linen shirt, bare legs or bare feet. Each item's `look` in `rpg.ts` gives new
  toon bands for those materials (`SLOT_MATERIAL`), and the game recolours the sheet once per
  outfit (`recolourWith` in `assets.ts`, about 60 ms), keeping the last few.
- **Gear layers**: weapons, head, armour, hands, leg armour and off-hand gear are drawn over the explorer from sheets of
  their own (`chr_001_explorer__<layer>.png`, built with the explorer: see "Layered gear" in
  `sprite_generator/README.md`). An item's `layer` names one; its `look` then recolours that
  layer, so a leather coif is the mail coif in leather colours. Each layer has a depth image;
  when several are worn, `mergeLayers` (`layers.ts`) merges them once into one sheet, keeping
  in each pixel the layer nearest the camera, so a shield shows in front of a mail shirt on the
  near side and behind it on the far side. That sheet is drawn over the explorer with the same
  frame (`drawFrames` in `assets.ts`).
- **Armour** (mail shirts, breastplates) goes in the Body slot, in place of clothes, and is
  drawn over the explorer's tunic.
- **Chests**: a placed chest (`prp_020`) with an `id` opens when clicked: its lid lifts (the
  `open` state) and its contents show in the panel below the bag until it shuts (click it
  again, Esc, the ✕, or walk away; chests always start shut). Click
  an item in it to take it, click a bag item to put it in, or drag between the chest, the bag,
  and the gear slots (dropping a chest item on its slot wears it). Contents are kept per map
  and id in `localStorage` (`odos.chests`); a chest's first contents come from
  `CHEST_CONTENTS` in `rpg.ts`. The player's own cottage at Meresend (`int_meresend_home`, the old
  fisher's cottage, where the game begins outside the door) has a bed to sleep in and two empty chests to keep things in.
- **Weapons** are layers too: sword, two-handed sword (`greatsword`), dagger, axe, staff, and
  bow. Each is stowed (at the hip, or on the back for the two-handed sword, staff and bow) until drawn, and in the hand after, following the
  explorer's draw and sheathe. Each kind attacks its own way, with its own animation, reach,
  and timing (`WEAPONS` in `defs.ts`, its `pace` scaling the clip's speed): the sword swings
  (0.88 s a blow), the axe chops overhead (harder, 1.05 s), the dagger stabs (short reach, more
  critical hits, light blows twice as quick, 0.62 s), the two-handed sword cuts down across the
  front in both hands, slower and heavier and reaching past a sword (1.25 m, 1.1 s), the staff is held near its butt
  in both hands and swept round at full stretch, the longest reach in hand (1.75 m), the bow
  shoots an arrow (it flies until it hits someone or something solid, about 14 m at most),
  and bare hands punch. Magic staffs and wands shoot a spell's bolt (see Magic). The two-handed sword, the staff and the bow take both hands, so no shield with them
  (wearing one puts the shield in the bag), and they are priced for it: a one-handed weapon is
  worth about 2.1 × attack² copper, a two-handed one three quarters of that, and a bow twice
  the two-handed price for its reach. The Two-Handed Sword and the Old Two-Hander (Osric
  sells it once he likes you) are in the test armoury. The
  explorer's sheet holds every weapon's states; `WEAPONS[kind].states` plays them in place of
  the sword's (`Animator.alias`), so the state machine stays the sword's.
- **Loot**: monsters drop coins and items straight into the purse and bag (`loot` in `defs.ts`).
- **Ailments** (`Ailment` and `AILMENTS` in `defs.ts`, `Character.afflict` in
  `character.ts`): timed effects on anyone. Poison and bleeding hurt every second
  (`Game.ailing`: past armour and shields, without a flinch); slow takes a share of speed (the
  legs play slower to match, so feet stay planted); stun stops moving and striking (stars over
  the head); root holds to the spot (Binding, Frost Shard, a potion of rime, `Character.rooted`).
  A blow gives one by its attack's `inflicts` (`{ ailment, chance, seconds, power }`, arrows
  too), unless a shield turns it. The HUD shows a chip for each with its seconds left, and the
  health bar runs green while poisoned; foes' bars show a pip for each. Items with `cures` end
  them: an Antidote (poison; Gilbert) and a Linen Bandage (bleeding; Gilbert and Maud).
  Companions use a cure from their bag when ailing. Spider bites poison, the goblin
  swordsman's blade can cause bleeding, and the goblin chief's axe can stun.
- **Foes' tricks** (`CharacterDef` in `defs.ts`, the monster `Brain` and `AnimalBrain` in `ai.ts`):
  - `alt`: a second attack (a scorpion's poisoning sting, an ogre's stomp, a golem's ground
    slam), used whenever it is ready (every `every` seconds) and the foe is in its range; with
    `arc: 360` it strikes everyone round, `when: "crowded"` waits for two foes in reach, and
    `when: "far"` is only for a foe out of reach of its main attack (a troll's thrown rock, a
    toad's tongue). Its sheet state is reached by an event of the same name (`Character.tryAlt`).
    The brains share the timing of these tricks in `Tactics` (`ai.ts`).
  - `leap` (an attack): a pounce. From `from` to `to` metres off it springs, and between the
    shares `air` of the clip the game carries the body along its aim to land in reach; step
    aside while it is in the air and it lands on nothing (the cougar).
  - `charge` (`ChargeDef`): from `from` to `to` metres it lowers its head and runs straight
    along its line at its run speed times `speed`, never turning (`Character.charging`, a sheet
    `charge` loop). Whoever it meets takes the blow once (`Game.chargeContacts`); run into a tree
    or rock and it is dazed (stunned) for `daze` seconds. Dodge sideways (the wild boar).
  - `regen`: heals `perSecond` even in a fight; harm of the kind `stoppedBy` stops it for
    `pause` seconds ("Burned: no mending"), including a potion of embers' burn (the troll:
    only fire finishes it).
  - `spells` (`MonsterSpell`): cast with a sheet `cast` state (`Character.tryCast`; the spell
    takes effect on the cast's hit frame, `Game.monsterCast`). A bolt spell flies at the foe
    (`launchBolt`); a healing one mends the worst-hurt of its band, itself included, below 75%.
    A caster stands off at about 80% of its bolt's range and backs away from a foe that comes
    close, like an archer (the goblin shaman).
  - `pull` (an attack): whoever it hits is drawn that many metres toward the attacker (a mire
    toad's tongue, which the game draws itself while the clip gapes: `drawTongues`).
  - `venomSkin`: whoever strikes it barehanded may take that ailment (the mire toad).
  - `sprint`: runs at full speed for `seconds`, then at `tired` of it until rested as long;
    `stalks`: creeps up at a walk until the foe is that near, then runs (the cougar).
  - `missile: "boulder"` (an attack with `shot`): a thrown rock, drawn as one, its harm its own.
  - `flees`: below that share of health a monster breaks off and runs (then goes home and
    mends); an animal gives up the fight and bolts.
  - `mends`: how fast it heals going home after a fight, a share of its max HP a second
    (`MENDS_HOME`, 5%, if left out; the ogre 1.2%). `unmending` never heals.
  - **The dead and the hurt are remembered** (`People.wild`, by map and spawn slot, saved): a
    body lies for `CORPSE_SECS` (150 s; longer while it can still be butchered or skinned), and a
    wild creature killed comes back only a game day later (`RESPAWN_HOURS`), out of sight, on
    the map or off it. One left hurt is still hurt when the player comes back, less what it has
    mended meanwhile (`WILD_MEND`, 8% of its HP a game hour; a troll's regeneration makes it
    whole).
  - `dodge`: the chance of rolling aside from a blow or arrow coming at its front (the
    brigand; a sheet `dodge` state).
  - `guard`: a shield to the front: blows from within `arc` degrees of its facing do `mult` of
    their harm ("Blocked"), so flank it (the hobgoblin).
  - `heavy` (an attack): breaks a guard; a shield that blocks it still lets half through.
  - `unmending`: never heals going home, so it can be worn down (the stone golem).
  - `territory`: an animal that goes for anyone within that many metres of its home (the
    bear at its den).
  - `strikes`: an animal that strikes at whoever comes within that many metres of it while
    it is up (a sneaking player gets nearer), then slips away rather than fight on (the adder).
  - `floats`: floats that high off the ground; it goes over water and bog as over dry land
    (moves and paths as a swimmer does), at an even pace, and is never drawn sunk (the wisp).
  - `glow`: a halo of that colour about it and a pool of its light at night (`drawLight`;
    `drawMagic` draws the sprite again over the dark, undimmed).
  - `vanishes`: out of its hours it is simply gone (hidden, at its home, mended) rather than
    resting, and comes again when they come round (a wisp at dawn). A spawn can set its own
    `active` and `vanishes` (`Brain.hours`; the midden rats), and then it finishes a fight
    before it goes.
  - `blinks`: fades from sight for that many seconds after a blow lands (`Character.blink`),
    and can't be struck meanwhile.
  - `lures`: the monster `Brain`'s `lure` mode. Seen from within `sight` metres it keeps about
    `ahead` metres in front of the player, drifting toward worse ground (deep water, bog, a mire
    toad), and turns to fight once they are in it, come within its aggro radius, or after
    `patience` seconds (the wisp).
  - `flyer` (`FlyerDef`): a flying monster, run by the monster `Brain`'s `flyUpdate`. Its
    `air` states are off the ground (it passes over everything, `Character.flying`); in its
    `high` ones only arrows, bolts and spells reach it (`Character.high`, `canHit`'s `ranged`).
    One `always` on the wing (the cave bat) flies when it moves and hovers (its idle) when it
    stops: it darts in, bites, and wheels `wheel` metres off for `climb` seconds before coming
    again, jinking about (`erratic`); it scatters from fire flying past (`fearsFire`,
    `Brain.startle`) and leaves alone a player with a light (`shunsLight`: a Will-o'-Wisp at the
    shoulder, `Wild.lit`). A ground fighter with `takeOffAt` (the wyvern) takes off as its
    health falls below each share, circles its foe out of reach for `airTime` seconds diving on
    them with its `swoop` (an attack with a `leap`, carried along its aim), then lands where it
    can stand. Killed in the air, anything with a `death_flying` state falls.
  - Weapons with `inflicts` (an item's, `rpg.ts`): their blows may leave that ailment (the
    wyvern sting dagger poisons, the dragonbone greatsword burns).
  - `breath` (an attack): a breath of fire (`Breath` in `game.ts`, `updateBreaths`). On the
    hit frame a cone `length` metres long and `width` across at its end sprays along the aim,
    swept `sweep` degrees each way, for `seconds`; everyone in it, with a clear line to it (a
    pillar shelters), takes the attack's damage and ailment every half second. It throws flames
    (drawn additively in `drawMagic`), scorches the ground (`drawScorches`, fading over 40 s),
    and the breather's throat glows while the attack plays. It stops if the breather leaves the
    state.
  - `alts`: further second attacks, each on its own timer (`Tactics`); `when: "behind"` is
    only at a foe beside or behind it. `enrage`: below `below` of its health its second attacks
    come `faster` times as often. A flyer's `landing` attack is used as it touches down, and
    `groundBelow` keeps it on the ground for good below that share.
  - The `burn` ailment (fire breath, the dragonbone greatsword): damage every second until it
    burns out; stepping into water puts it out.
  - Doors in an interior may need a world flag (`needs`, with `shut` the line the player is
    told) before they open.
  - The `fever` ailment (a giant rat's bite): no healing from food or rest, and 15% slower,
    for a minute. An Antidote breaks it.
- **Where creatures live: danger by region.** `maps/creatures.toml` lists every creature
  kind's tier (safe, moderate, hard, hardest) and, for each outdoor map, its tier and what lives
  there. `python3 tools/creatures.py write` places them (on open ground of each spawn's
  habitat: in a named area or swamp, near water, the sea or a road, or at a fixed point) and
  writes the maps' `[[spawn]]`s; `check` lists problems, such as a kind above its map's tier.
  Millbrook and Ashford Vale are safe (farm stock and gentle wildlife; rats only at the midden
  and in the cave; one lone wolf for a starter quest). The road to Ashford (Greystone Pines),
  the east, the south coast and Hillcrest's country are moderate (wolves, goblin bands,
  brigands, spiders, cougars, toads and wisps). The Greyfells, the Wealds, the Rushmere fens
  and the deep Eastwold are hard (goblin war-bands with chiefs, hobgoblins, a wolf pack with its
  chief at the Wend spring, bears, scorpions, the brood mother's den). The Greyspine, the
  Crowns, the north coast and the Pass over them toward Aldermouth are hardest (the
  Aldermouth fields and the city are moderate again, their mountain-foot woods hard): the Crown bandits'
  toll gate, the goblin warren on the Pass, the troll under the Pass's bridge over the Alder,
  ogres, the stone golem, and the wyvern on the crags under the Crowns.
- **The dragon** lies in the Burnt Hall (`int_dragon_lair`), a dwarf hall under the Greyspine
  reached by its own gate (place `dragon_gate`) at the end of the dragon path. Its quest is to
  come (TODO-odos.md); the hoard crown is still in it.
- **Millbrook's starter quests** (`src/quests.ts`): Aldous's cave spiders ("Spiders in the
  Cave") and then the lone wolf at the flock ("A Wolf at the Flock"), Bram's rats at the midden
  ("Rats at the Midden"), and Maud's nettle tops ("Nettles for the Pot"), besides the
  boundary stone, the horn, the parcel, and Wystan's wolves in the Pines.
- Adders and the night animals go to ground in a den (`den`); cave bats are out from dusk to
  dawn; will-o'-the-wisps drift over the fens by night (pale blue, and green marsh-lights).
  Townsfolk warn of them ("Anything I should watch for, out in the wild?"). The almanac's
  creature page lists the tricks the player has seen each use (`Journal.saw`, `TRICKS` in
  `almanac.ts`).
- **Damage kinds and resistances**: every blow does its harm by a kind (`DamageKind`: cut,
  pierce, crush, fire, frost, magic). A weapon's is `WEAPONS[kind].kind` (sword, two-handed
  sword and axe cut; dagger, wand and bow pierce; staff and fists crush), a spell's is its major
  school's (`spellKind`: Fire, Frost, otherwise magic), and a monster's is its attack's `kind`.
  A creature's `resist` multiplies the harm of each kind (0.5 halves it, 0 leaves it unharmed,
  1.5 adds half). Shrugged-off damage shows in grey, extra damage in orange, and none at all
  as "Unharmed". The almanac's creature page records what each has done to the player and how
  it took the player's blows, once learnt the hard way (`Journal.suffered`, `resisted`).
- **Save slots** (the Esc menu, `src/menu.ts`) hold a snapshot of everything: map and
  position, HP, the character, the chests, and gate states (`odos.save.<n>`). Loading or a
  new game replaces the game in progress, including its autosave below.
- The character is saved in `localStorage` (`odos.hero`), and chests in `odos.chests`. Saves
  carry `SAVE_VERSION` (`rpg.ts`); one from another version is discarded and play starts
  afresh, so bump it whenever items, slots, or skills change. In the console in dev,
  `localStorage.removeItem("odos.hero")` and a reload also start afresh.

## Magic
Spells (`src/magic.ts`) are learned like skills but kept apart, in the character's book: the
**Spells** tab of the almanac. Anything can be written into the book; casting is another matter.

- **Schools**: every spell belongs to a school (its major school) and may draw on a second (its
  minor school): Energy, Fire, Frost, Healing, Summoning and Beasts (`SCHOOLS`). Each school has
  a level, like a skill, shown under Schools in the almanac's Spells tab once you know one of its spells.
  Casting is practice: the spell's ME cost goes to its major school, and 40% of it
  (`MINOR_SHARE`) to its minor school. A school needs `schoolNeed(level)` (20 × level^1.5) to go
  up a level, up to 50.
- **Requirements**: a harder spell needs a level in its school (`needs.schools`: Firebolt needs
  Fire 3), and some need more (Binding a staff in hand). Every school has a spell that needs
  nothing, to start practising it with. The book shows what each spell needs, ticked or crossed,
  and the reason it can't be cast now; the hotbar greys it out.
- **Power**: a spell hits, heals and lasts 3% more for each level of its major school past 1
  (its `grows`; Mend only 1%), and 1% more for each of its minor school (`spellPower`).
- **Magic energy (ME)**: every cast spends ME (the blue bar under HP, in the HUD and the panel).
  It comes back by itself, the whole pool in 2 minutes out of a fight and 8 in one (`ME_REFILL_SECS`), and all of it in
  a night's sleep or on rising after a fall. A new character has 20 max ME; every point spent
  is practice toward a deeper pool (`meNeed(max)`, 1.5 × max ME, raises it by one, up to 400).
- **Learning**: reading a scroll (`scroll_<spell>` in `rpg.ts`; click it in the bag) writes its
  spell into the book and uses up the scroll. Gilbert the pedlar sells most (Thunderclap only to
  friends), and Ailith the huntress sells Soothe Beast once she likes you. A conversation can
  also teach one with the `spell` effect (`spell: "mend"`), checked by `npm run maps`. Everyone
  knows Magic Missile from the start (saves from before magic too).
- **Casting**: from the hotbar (put a spell there from its page in the almanac).
  A spell aimed at a spot fires toward the mouse pointer; at a creature, it takes whoever is under
  the pointer or nearest it (foes first). Not on horseback. Each spell has a short wait before it
  can be cast again (`cooldown`). Spells hurt whom weapons would (`canHit`), with their own damage
  (`hit(..., { magic: true })`, 8% critical hits); they don't train weapon skills.
- **The spells**:

  | Spell | School (minor) | Needs | ME | Aim | Does |
  |---|---|---|---|---|---|
  | Magic Missile | Energy | | 5 | spot | a violet dart, 6–10 damage, flies 14 m |
  | Thunderclap | Energy | Energy 5 | 20 | self | 10–16 damage to every foe within 3.5 m, thrown back |
  | Spark | Fire | | 4 | spot | 4–7 damage, flies 10 m |
  | Firebolt | Fire (Energy) | Fire 3 | 12 | spot | 16–24 damage, bursting 1.6 m round at half damage |
  | Frost Shard | Frost | | 5 | spot | 5–8 damage, holds whoever it strikes 0.8 s |
  | Binding | Frost (Energy) | Frost 3, a staff | 15 | creature | holds it to the spot 4 s (it may still strike), 3–5 damage; 10 m |
  | Mend | Healing | | 10 | self | heals 30 HP |
  | Will-o'-Wisp | Summoning (Energy) | | 6 | self | a light at your shoulder for 90 s (lights the dark and caves) |
  | Soothe Beast | Beasts | | 8 | creature | an animal forgets fear and anger for 45 s and lets you near (`AnimalBrain.soothe`); hurting it ends that. Monsters and people don't listen |

  Numbers are before `spellPower`. Bolts fly like arrows (`updateBolts` in `game.ts`), stopped by
  the first body or solid thing, and glow: they are drawn after the light map and light the
  ground round them at night (`drawMagic`). A held creature has frost round its feet
  (`Character.rooted`).
- **Adding a spell**: an entry in `SPELLS` (major and minor school, cost, target, cooldown, an
  `effect` of one of the kinds `bolt`, `bind`, `heal`, `light`, `blast`, `soothe`, `needs`, and a
  24 × 24 SVG `glyph`), and a price in the `scrolls(...)` list in `rpg.ts` for its scroll. A new
  kind of effect is carried out in `castSpell` in `game.ts`. A new school is an entry in
  `SCHOOLS`, and wants a spell that needs nothing.
- **Magic staffs and wands** (`charged` on an item in `rpg.ts`) shoot a spell's bolt the way a
  bow shoots an arrow: Space toward the pointer, right click from where you stand, a click on a
  foe from bow range. No ME, no book and no school levels needed, and they train nothing; what
  they hold is charges. Each shot spends one; left unused for `rest` seconds, the item regains a
  charge every `recharge` seconds (`Hero.tickCharges`, kept in `Hero.charges` by item id, saved,
  so two of the same item share theirs). The charges left show in the corner of its square in
  the bag and the hand, and in the HUD's ME bar while it is held. A magic staff is two-handed and
  drawn as a staff in its own colours; spent, it is a staff to fight with (the staff's sweep and
  skill). A wand is one-handed (the `wand` weapon: pointed and thrust like a dagger, drawn as a
  dagger in wood and brass, paced by the Dagger skill); spent, it is only a poke. Gilbert sells
  them:

  | Item | Hands | Shoots | Charges | Rest, then a charge every |
  |---|---|---|---|---|
  | Wand of Missiles | one | Magic Missile (90% damage) | 8 | 12 s, 10 s |
  | Wand of Frost | one | Frost Shard | 8 | 12 s, 12 s |
  | Apprentice's Staff | two | Magic Missile | 12 | 15 s, 8 s |
  | Staff of Embers | two | Firebolt | 5 | 20 s, 25 s (Gilbert sells it to friends) |

  A new one is a `charged: { spell, charges, rest, recharge, power? }` on a main-hand item with
  `weapon: "staff"` or `"wand"`; the spell must be a bolt.
- The almanac's Spells tab lists them (see Almanac).
- There is no casting animation on the explorer's sheet yet: the player keeps their stance, faces
  the target, and a glow flashes at the hands.

## Cooking and brewing
The Cooking button on the panel (beside Almanac), or K, opens the cooking window (`src/cooking.ts`);
the game is paused while it is open. On the left, what in the bag can go in a pot (anything
foraged, fish, raw meat, bread and cheese), each with its signs; in the middle the pot (two to four
things, one of each square: click an ingredient to put one in, click it in the pot to take it out),
and Cook and Brew; on the right the recipes you know (click one to fill the pot with it; what you
lack is marked). The rules are in `src/recipes.ts`, what is made in `src/dishes.ts`.

- **Cooking** makes a dish from the fare in the pot (`fareOf`: meat, fish, root, greens, fruit,
  nuts, grain, fungus, something sweet, bread, cheese). `DISHES` is matched in order, the first
  that fits is made: Hunter's Stew (meat and a root, three things or more, makes two), Fisherman's
  Stew, Herb-Roast Meat, Baked Fish with Herbs, Mushroom Fry, Hedgerow Pudding, Sweet Porridge,
  Green Pottage, Bramble Jelly, Loaded Trencher. A poison (`TOXIC`: hemlock, foxglove, yew, fly
  agaric...) or something that is no food (thistle down, resin, bark) spoils the pot. The same in
  every game. Dishes heal far more than what went in, and for longer (`heal`, `mends` in `DISHES`):
  Hunter's Stew 80 HP over 60 s, Fisherman's Stew 65/60, Herb-Roast Meat 60/45, Baked Fish 50/45,
  Loaded Trencher 50/40, Mushroom Fry and Hedgerow Pudding 35/35, Sweet Porridge and Green Pottage
  28/40, Bramble Jelly 22/25.
- **Brewing** makes a potion from the virtues in the pot. There are eight (`VIRTUES` in
  `dishes.ts`), each a potion with a boon while it lasts: Fire (Potion of Embers: blows and
  arrows burn for extra damage), Frost (Rime: a third of your blows freeze the foe to the spot),
  Vigour (heals at once and over time), Mind (ME at once, and ME back twice as fast), Strength (the
  Ox: blows hit harder), Swiftness (the Hare: faster on foot), Warding (Oak-Skin: defence) and
  Shadow (creatures notice you from less far). Each comes thin, plain or strong (`Tier`).
- **Signs**: every ingredient shows signs anyone can see (`signsOf`): its colour (from its tint,
  `hueOf`), its sort (herb, flower, berry, root, fungus, sap, nut, bark, fish, meat), where it grows
  (`HABITAT` in `forage.ts`: by the wayside, by water, in the hedges, from a tree, on dead wood; fish
  by water), and for a few the hour it is gathered (by night, at dawn). They show in the cooking
  window and the almanac.
- **The world's lore** is drawn from the game's seed (`People.seed`, new for every new game and
  saved with it; `loreOf`): each virtue gets one colour and one other sign from those that suit it
  (`HUE_POOL`, `NATURE_POOL`: fire from red or orange and from saps, berries or the hedges; frost from
  blue or white and from water, roots or fish...), no two virtues sharing a sign. An ingredient holds
  a point of a virtue for each of its signs that carries it (2 for "by night"), half again for a rare
  one (worth 12 copper or more), and a quarter of them a half point of some virtue at the seed's
  whim (`virtuesOf`). So red berries in one game make a potion of embers, and in another the
  potion of the ox.
- **A brew** adds the pot's virtues up (`mix`): the strongest makes its potion if there are at
  least 3 of it and it is at least twice the next; under 4.5 is thin, under 6.5 plain, more strong.
  Otherwise it fails, and says why (nothing in it; the virtues fighting, named; too little). A pot
  of blind guesses works about one time in six; knowing the lore, nearly always.
- **What happens**: a mix that makes something takes one of each ingredient and gives the dish or
  potion (not if the bag has no room for it); the first time, it is a new recipe (10 XP if found by
  trying). A mix that makes nothing is lost. Every mix is kept in the journal by its ingredients
  (`Journal.recipes`, keyed by `recipeKey`), and one that failed before asks to be pressed again
  ("Brew anyway") with the reason it failed. The pot keeps what is in it while the bag holds more,
  so a recipe can be made again at once.
- **Drinking**: a potion is drunk like food (click it in the bag, or put it on the hotbar), whatever
  the HP. Its boon (`Hero.boons`, saved) lasts its seconds; a weaker potion of the same virtue does
  not cut a stronger one short. The HUD shows a chip for each boon with the seconds left. Strength and
  warding are in `Hero.damage` and `Hero.defense`; swiftness quickens the legs' animation and so the
  pace (`Game.dress`); shadow is `Character.veil` (`noticeScale` in `ai.ts`); fire and frost are in
  `Game.hit` (the player's blows and arrows, not spells).
- **People** tell the lore and teach recipes. A conversation's `lore` effect writes what they said
  into the almanac (`["fire", "hue"]`, or a list), and the line says it with `{hue:fire}` ("anything
  red") or `{nature:fire}` ("saps and resins"), so it is right for the game's seed. The `recipe`
  effect teaches a mix that works in this world, from common things where it can (`teachRecipe`):
  `"draught_fire"` or `"dish_stew"`; the `recipe` condition (`["dish_stew", false]`) tests whether one
  is known. Maud teaches her stew, fish stew and pudding as she likes you, and the colour of fire;
  Gilbert sells what the apothecaries say of fire and mind (15c) and recipes for Vigour, Embers, Rime
  and (to friends) Clear Mind; Hedda knows the colours of vigour, frost and warding; Edwin frost and
  swiftness; Ailith vigour, swiftness and shadow, and to a friend her stalking potion (Shadows);
  Wystan strength and warding, and to a friend the company brew (the Ox); Godric strength and shadow.
- `npm run maps` checks that the lore can be drawn for 200 seeds and that every potion and dish
  can be taught in 40 of them (`checkRecipes`), and that every `lore`, `recipe` and `{hue:...}` in
  the conversations names a real virtue or recipe.

## Time of day
A day lasts 10 minutes of play (`DAY_SECONDS` in `src/daytime.ts`: 25 s a game hour); the clock
stops while the game is paused. A new game starts at 08:00 on day 1. The HUD shows the day and
the time to the quarter hour. The clock is kept with what people remember (`People.clock`), so it
is in the autosave and in save slots.

- **Light**: night is not drawn with night art. The world is drawn as by day, then multiplied by
  a light map (`Lighting` in `daytime.ts`): the sky's colour everywhere (`SKY`: white from 07:30
  to 17:00, golden then rose at sunset, violet at dusk, a moonlit blue from 21:30 to 04:30, rose
  again at dawn), with pools of light added on top. Hearths (`prp_021`) glow and flicker, a
  building's door spills warm light after dark, and a faint pool round the player keeps the way
  visible. Indoors the room keeps its own light by day and falls to a dim brown at night, so the
  hearth lights it. The HUD, names, bars and floating text are drawn after the light, so they
  stay readable. In dev, `game.people.clock = 22` in the console jumps to 22:00 on day 1.
- **Beds** (`prp_019`, any placed bed): click one from 19:00 until dawn to sleep. The screen goes
  dark, the clock moves to 06:00, and the player and party wake at full HP. Not with a foe within
  18 m, and not before 19:00 ("It is too early to sleep").

## Conversation
Left-click a townsperson to walk up and talk. They stop what they are doing, turn to you, and
gesture as they speak; a box along the bottom shows who they are, how they feel about you, what
they say, and your answers (click one or press its number). Walking off, any move, a click
elsewhere, drawing steel, Esc, or a blow breaks it off. Frightened people won't stop to talk.

- **A conversation is a graph** (`src/talk.ts`): nodes with lines and answers. A node says its
  first line whose condition holds; an answer shows only when its condition holds, leads to a
  node (none ends it), and may do things: change opinion, set flags, give or take items and
  coins, award XP. `buy` and `sell` answers trade at a price shaded by opinion (a quarter off for
  a friend, a quarter on for an enemy) and grey out when they can't be made. Conditions can test
  whether you have met, opinion, the person's flags, world flags, items and coins carried,
  level, a drawn weapon, kills of a kind, and earlier talks. `start` picks the first node whose
  condition holds, so a stranger, a friend and an enemy are greeted differently.
- **Shops** (`src/shop.ts`): a person with a `shop` (what they sell, and what they buy and for
  how much) trades in a large window, opened by an answer with `shop: true` ("Show me what you
  have. (Trade)"). For sale on the left, your bag in the middle with what they would pay (or
  "won't buy"), and the chosen item on the right: its stats, how wearing it would change yours,
  its description, a quantity, and Buy or Sell. Tabs filter by Arms, Armour, Provisions and
  Goods; double-click trades one, Enter trades the quantity chosen, Shift+click on the button
  trades as many as possible, and Esc (or ✕) goes back to the conversation. Prices are shaded by
  opinion as above. A shop never pays as much for a thing as it asks for it, nor as much as the
  cheapest shop in the same town asks a warm friend for it (`noteWares` in `shop.ts`; the towns
  are `TOWNSFOLK` in `src/people/index.ts`), so nothing can be bought and sold next door at a
  profit. Towns price things differently, though, and goods carried between them can turn one:
  a shop's `markup` sets what it asks over worth on wares without a set price, and its `buys`
  shares what it pays. The routes: sea fish, cheap off Thora's door in Gullhaven (0.75 of
  worth), fetch 0.95 at Gytha's in Ashford and 1.1 at the Shepherd's Rest in Hillcrest, which
  pays well for lake fish too; Cynric's charcoal (2c) is bought by every smith, dearer the
  further from the Clamps; Hillcrest wool (Wulfrun sells fleece at 5) fetches 1.2 of worth at
  Amice's in Aldermouth; Huna's pork and downs mutton sell dear to Herbert, the city butcher;
  provincial potions (Gisela 0.8, Agatha 0.75) sell to Master Aelred at 0.9; and timber carried
  to the boatyards (Osmund 1.1, Eustace 1) beats Godric's woodpile. Stock answers trade
  (`Memory.stock`): each unit bought puts that shop's prices up 5%, each sold beyond that takes
  them down 1%, and they come back 3 units a game hour, so a run earns tens of copper with a
  stranger and hundreds with friends at both ends, and no cartload at once. A ware with
  `opinion` shows locked until they like you that well (Osric's mail); one with `if` is not
  listed until it holds. Things sold on a visit can be bought back for what you were paid, until
  the conversation ends. Items marked `keep` in `rpg.ts` (quest things) are bought by nobody.
  Osric (arms and armour, buys them at a third), Gilbert (buys anything, cheaply; rare plant
  simples for more), Maud and Annot (food and drink; Maud buys foraged food for the kitchen),
  Hedda (buys dye plants and fibre, sells nothing), and Edwin, Godric and Ailith (tools for
  their trades once taught; they buy fish, wood, and hides and meat) keep shops.
  Every shop says what kind it is (`kinds`, from `SHOP_KINDS`: inn, general, arms, armour,
  bows, potions, herbs, meat, hides, fish, recipes, scrolls, bakery, clothes, healer, timber,
  bank, boats), which the towns' census counts.
- **Recipes for sale**: `recipe_<dish>` and `recipe_draught_<virtue>` items (`recipeItems` in
  `rpg.ts`), read like scrolls (click one in the bag): it teaches a mix that makes the dish or
  potion in this world (`teachRecipe`, as the `recipe` effect does), and is used up. The
  journal notes the recipe as "from a written recipe".
- **Inns**: an innkeeper spreads `innOptions(terms)` into their hub and `innNodes(terms)` into
  their nodes (`src/people/inn.ts`): an ale, a hot supper, food and drink to take away, and a
  bed for the night (their `lets`), at their prices and in their own words.
- **Towns and the census** (`src/towns.ts`, `tools/census.ts`): each town's map and the shops it
  needs (Ashford and Hillcrest: an inn, weapons, armour, potions, a buyer of herbs and of meat,
  recipes, and two others; Gullhaven: an inn, fish, a general store, herbs and a boatyard;
  Aldermouth: every kind, a bank and a boatyard among them). `npm run maps` prints each town's
  census (buildings and those still without interiors, beds, residents, shops), and for a town
  whose `census` is on it fails a house without an interior, a bed nobody sleeps in, or a
  missing kind of shop. It is on for all five towns, and every one passes.
- **Gifts** (`src/gifts.ts`): "Give a gift" in the conversation box opens a window of your bag;
  pick something and give it (one a conversation). Each person has a taste (`gifts` in their
  PersonDef; townsfolk share one per kind, and anyone without one likes food and drink): what
  they `love`, `like`, `dislike`, and `refuse` (they won't take it, and it costs a little
  goodwill), by item id or by group (`@drink`, `@food`, `@fish`, `@meat`, `@hides`, `@wood`, `@herbs` (anything foraged), `@flowers`, `@berries` (and nuts), `@mushrooms`,
  `@trinkets`, `@trophies`, `@weapons`, `@clothes`, the item kinds `@arms` and so on, `@any`).
  A `bribe` limit makes them refuse anything worth more (Aldous the reeve, townsfolk). A
  loved gift is worth about +10 opinion, a liked one +5, anything else +1, a disliked one −4;
  good gifts count for more the more they are worth (×0.6 to ×1.5) and for less each time the
  same thing is given again (½, ⅓...). They answer in their own words (`say`), the window marks
  what each person made of things given before, and once they like you (opinion 15) it shows
  their `hint`: what they like. Quest items (`keep`) can't be given. What the player learns of
  someone's tastes is kept in the almanac under them (`Journal.tastes`): the hint once let slip,
  what a line has said they love or dislike (the `tastes` effect, `{ who?, love?, like?, dislike?,
  refuse? }`; `npm run maps` checks it is true to their `gifts`), and every gift given, how it
  went down and how far it moved their opinion.
- **People remember** (`People` in `talk.ts`, saved in `odos.people` and in save slots): per
  person an opinion (−100 to 100: Hostile, Wary, Neutral, Friendly, Warm), flags, how many
  times you have talked, once-only answers taken, and whether they are dead; for the world,
  flags any person can see (news that gets round: `cave_cleared`, `stone_moved`) and kills by
  kind. Hitting someone costs 25 opinion with them and 8 with everyone within 15 m, and sets
  `villager_hurt`; killing one sets the whole map against you, and the dead stay dead. The
  hover label shows the name of someone met, coloured by their opinion. A grudge fades: from a
  day (`GRUDGE_HOURS`) after the last ill turn (`Memory.soured`), a lowered opinion comes back 8
  a day toward their starting opinion (never past 0), and gifts are taken again. Someone too
  cold to talk still hears you out long enough to be offered a gift (their cold line stays up,
  with Farewell), so a quest is never stuck behind a grudge.
- **Quests** (`src/quests.ts`) are the jobs people give. A new game begins with one, "Down to
  Millbrook": from your cottage at Meresend down the path to Millbrook, to find Maud at the Arms
  (she starts you with 10 copper and tells you who has work). Each quest has steps, and conversations
  move it on with the `quest` effect (`quest: ["cave", "kill"]`, `"done"` to finish) and test it
  with the `quest`, `noQuest` and `questReady` conditions. A step can ask for kills of a kind,
  counted from when the step began, or for things to be brought (`bring`: ready while you
  carry them). Standing offers (a bounty, a buyer for goods) never finish.
  The panel's Quests tab, and the almanac's (with who gave it, what to kill and the things it
  concerns, linked), list quests under way (what to do now, kills so far, and whom to go back to),
  standing offers, and quests done; it is marked • when something has changed since you last
  looked. A line floats up when a quest starts, moves on, has its kills, or is done.
- **Quest marks**: the overworld map (M) shows a gold flag wherever a quest under way wants you
  next (`src/questmarks.ts`), with the quest and what is wanted there when the pointer is near.
  They are worked out from the step: the people who answer it (where their day has them now;
  a spot indoors is marked at its building's door), the nearest lairs of what is to be killed
  (from each map's spawns, `lairs` in `world.json`), or the places a step names (`where`, and
  `lair` for a thing a creature carries). Standing offers have none.
- **Signposts** (`prp_156`) stand where roads part; click one to read the ways it points
  (a place's `sign` in the map).
- **The people** are in `src/people/`, one file each; `index.ts` lists them. Everyone has a
  home, family or associates (`ties`, shown in the almanac), and a day (see *People's days*
  below). In Millbrook: Aldous the reeve (goblin-ear bounty; the cave spiders), Osric the smith
  (sells arms; mail only to those he likes) and his boy Kit, Hedda the weaver and Bram the pig
  farmer (spider silk, wolf pelts, and the boundary stone between them), Bram's son Hob the
  groom (riding), Maud of the Arms with her Annot and Tom and her father Edwin the fisherman,
  old Wystan and his daughter Ailith the huntress, and the lodgers Gilbert the pedlar and Rafe
  the sellsword; Godric the woodcutter, Osric's brother, lives in the Pines. Nameless townsfolk
  (a spawn of a villager kind with no `person`) still work, with their kind's shared
  conversation (`townsfolk.ts`), but no map has any now. The other towns' people are in their
  own folders (`src/people/ashford/`, `hillcrest/`, `gullhaven/`, `aldermouth/`; see the town
  sections below), and the country folk and travellers in `src/people/country/`: about 175 in
  all. `npm run maps` checks every graph for missing nodes and unknown items.
- **People's days** (`day` in a person's file, `src/schedule.ts`): a list of stops, each from an
  hour until the next one's, the last running on past midnight into the first. A stop names a
  spot as `"<map>/<spot>"` (a map's `[[spot]]`, or any `[[place]]` with an `id`), what they are
  doing there (`doing`; the spot's name if left out), how far they stray (`wander`, metres) and
  what they do when they stop (`acts`); `sleep: true` puts them to bed in the bed the spot
  names. `looks` gives their sheet kind and colour variant. The game puts people where their
  day has them on entering a map (asleep in bed at night), and twice a second looks at the
  clock: someone whose stop has changed walks to the new spot, or to the door or edge gap that
  starts the way to another map, and is gone on reaching it; someone whose day brings them in
  walks in by the way from where they were. `sit: true` seats them on the spot (a stool, or a
  place on a bench) in the `sit` state, facing the spot's `face` or else the nearest table, and
  if their `acts` include talk they chat (`sit_talk`) now and then; spoken to, they talk
  seated. A seated person is drawn just after their stool or bench, so the table in front of
  them hides their legs. A sleeper lies on their bed (the last frame of the `death` clip,
  raised to the mattress) under a blanket that leaves only the head showing: a wool box from
  the foot of the bed to the pillow, hanging over the sides, the linen turned down at the top,
  made once per bed at game scale with a hard outline (`Game.blanket`); clicked, they mumble
  (`asleep` lines). A bed in
  someone's day is theirs ("That is Hedda's bed"); the spare one in the chambers over the Arms
  is anyone's. Party members leave their day while they travel with you and go back to it
  when they leave. People with a day are not spawned in maps (`npm run maps` says so if one
  is), and `npm run maps` checks every day: real spots, hours in order, a bed, a way between
  each stop and the next, and no one in another's bed.
- **Rounds** (`round` in place of `day`): days kept one after another and then over again, for
  folk who travel. Day _n_ of the game (counted from the first midnight) is day _n_ mod the
  round's length; each day's last stop runs on into the next day's first. A traveller keeps a
  bed of their own at every inn they lodge at. The almanac shows today's stops and which day of
  the round it is. `npm run maps` checks every day of a round like a day.
- **Time in conversations**: `hour: [from, to]` holds in those hours (it may run past
  midnight: `[21, 5]`), and `at: "forge"` (or a list) holds when the person's day has them
  doing that now. `{daypart}` in a line is "morning", "afternoon", "evening" or "night".
  Trading and teaching happen at work: Osric sells at the forge, Edwin on the dock, Godric at
  the woodpile, Ailith at her racks or home, Hob at the paddock, Maud and Annot at the bar;
  elsewhere they say when to come. Ailith teaches anywhere she is awake (even out hunting),
  though she trades only at the racks or home.
- **Trade teachers** sell the tool and teach a trade at level 1 (the `teach` effect; conditions
  `knows`, `skill`, `skillUnder` and `tool` test what the player knows and carries), and buy its goods
  (`buys` in `src/people/trade.ts`): Edwin the old fisherman on the Ashford dock (fishing),
  Godric the woodcutter in the Greystone Pines clearing (woodcutting), and Ailith the huntress
  at the south edge of Millbrook (skinning and butchery).
- **The Millbrook Arms** (`maps/int_hall.toml`, the two-storey house north of the square; the
  reeve has the stone hall) is the tavern, where the village gathers. It never shuts: Maud keeps
  the bar all night and from three in the afternoon, and sleeps the morning while Annot serves.
  Maud keeps the bar: food and drink to take away (bread, pies,
  cheese, ale, cider, mead, potions), an ale or a hot supper there and then (the `heal`
  effect), the gossip, and who in the room wants help. Her daughter Annot serves, and wants her
  dead father's horn back from the cave (it is in the old camp's chest there). Old Wystan by
  the fire (from one o'clock) says nothing until you've stood him a drink, then sets you on
  the wolves in the Pines. Gilbert the pedlar sells from his pack and wants a parcel carried to
  Osric. Of an evening the village comes in: Aldous and Osric at the long table, Bram at the
  middle one. A wooden stair in the west corner (walk to its foot) goes up to the chambers
  (`int_hall_chambers`; down again through the stairhead), where the family and the lodgers sleep;
  Maud lets the spare bed by the night (her `lets`, the `lodge` effect and the `lodged` condition):
  3 copper, or free once she likes you well (opinion 40); it is yours until the next morning
  (`People.lodging`).

## Millbrook
The starting village, safe country (`maps/vale_03.toml`; the Millbrook Arms is `int_hall`). Its
15 people are in `src/people/` itself.
- **The Arms** (Maud, alewife, never shuts; her daughter Annot serves, her son Tom): ale, supper,
  take-away food, a bed by the night, and who in the room wants help.
- **Trade**: Osric the smith (arms and armour; mail only for friends), Gilbert the pedlar (a
  little of everything; buys anything, rare simples for more; brewing recipes), Hedda the
  weaver (buys dye plants and fibre), and the three trade teachers: Edwin the fisherman, Godric
  the woodcutter (in Greystone Pines) and Ailith the huntress.
- **Folk**: Aldous the reeve, Kit (Osric's boy), Bram the pig farmer and his son Hob the groom,
  old Wystan, and Rafe the sellsword lodging at the Arms.
- **Quests**, all starters: Aldous's goblin-ear bounty, cave spiders and the wolf at the flock;
  Hedda's boundary stone (talk Bram round); Annot's father's horn in the cave; Bram's rats at the
  midden; Maud's nettle tops; Wystan's torn-eared grey and its pack in Greystone Pines; Gilbert's
  parcel for Osric. Hedda buys spider silk and Bram wolf pelts, standing offers.
- **The wider island**: they know the roads and towns beyond (Aldous), who comes through the
  Arms (Maud), Hick the tinker (Gilbert), the masters and the charcoal burners (Osric), and
  family in Gullhaven and Ashford (Edwin); their ties reach every town.
- **Visitors**: Hick the tinker and Wenlock the palmer lodge at the Arms on their rounds, and Oswy the
  carter brings barley from Ashford by day.

## Ashford
The market town at the Wend ford, north-east of Millbrook along the Old Road (`maps/ashford.toml`,
laid out by `tools/town_layout.py`). Every building has its interior (`maps/int_ash_*.toml`), and
its 34 people are in `src/people/ashford/`, a file each: households with ties to each other and to
Millbrook, a day each (work, dinner, the market, the Ford House of an evening, bed), gifts, and
their own conversations.
- **The Ford House** (Leofric, innkeeper; Edith, the cook, sells written dish recipes; Wenna
  serves): ale, supper, take-away food, a bed by the night (`innOptions`, `lets`). Most of the
  town drinks there of an evening.
- **Market Street**: Thurstan's general store, Mildred's bakery, Elfric the apothecary
  (potions, cures, written potion recipes; buys herbs and odd things), Godwin the armourer,
  Sigeric the weaponsmith (with bows from Hillcrest), Hamo the butcher (buys meat and hides).
  Gytha the fishwife on the lake road sells and buys fish.
- **Folk**: Ealdred the reeve (moot hall), Wulfstan the toll-keeper at the bridge, Oswy the
  carter (in Millbrook by day), Hilda the spinner (Hedda's sister), Brand the mason, Cola the
  shepherd, old Ebba (lore of two virtues), Leof the eel-catcher, Ordric the thatcher, Dunstan
  the old soldier (Wystan's comrade), Hereward the boatman, and their families.
- **Quests** (`src/quests.ts`): Wulfstan's brigands on the Old Road, Cola's wolves at the fold,
  Elfric's wisp-light, Gytha's toads in the Sallows, Hilda's letter to her sister Hedda in
  Millbrook, and Ealdred's pack at the Wend spring, up the Pass in the hard Greyfells (from
  level 4).

## Hillcrest
The wool town on the downs at the end of the Hill Road, north of Ashford (`maps/hillcrest.toml`, laid
out by `tools/town_layout.py`). Every building has its interior (`maps/int_hill_*.toml`), and its 35
people are in `src/people/hillcrest/`.
- **The Shepherd's Rest** (Swithun, innkeeper, Leofric of Ashford's cousin; Elfleda, the cook,
  sells written dish recipes; Alric serves): ale, mutton stew, take-away food, a bed by the night.
- **The High Street**: Rowena's general store, Baldric the weaponsmith, Tancred the armourer
  (the best plate on the island, kept for friends), Wulfrun the clothier (Hillcrest wool; buys
  fleece), Gisela the apothecary (potions, cures, written potion recipes; buys herbs), Roger the
  butcher (buys meat and hides). Bennet's bakery by the square; Ailward the bowyer on Back Lane
  (the bows Sigeric sells in Ashford; buys yew).
- **Folk**: Ranulf the reeve, Captain Edric and Lambert of the watch (in the watchtower on the
  crest), Cuthred the drover, Mother Elgiva the beekeeper (Sabine of Ashford's mother; lore of
  swiftness and strength), Leofwine the shepherd, Merewyn the dairywoman, Wybert the forester
  (rides Hollin Wood by day), old Tilda, Gamel the hedger, and their families.
- **Quests**: Rowena's brigands on the Hill Road, Wybert's wolves of Hollin Wood, Ailward's yew
  for the bows, and three into hard country: Leofwine's hobgoblins on the west downs, Gisela's
  brood mother's eye (the spiders' den in the deep Eastwold), and Edric's Crown bandits at the
  top of the Pass (from level 5).

## Aldermouth
The earl's port where the Alder meets the sea, beyond the hardest road (`maps/aldermouth.toml`, laid
out by `tools/town_layout.py`). Every building has its interior (`maps/int_ald_*.toml`), and its 55
people, with the 5 on the two farms in `aldermouth_fields_east`, are in `src/people/aldermouth/`.
It has a shop of every kind (`SHOP_KINDS`).
- **The Anchor** on the square (Fulk, innkeeper; Petronel, the cook, sells written dish recipes;
  their daughter Avelina serves): ale, supper, take-away food, a bed by the night.
- **The square and Quay Street**: Gervase's bank (buys gems, gold and rare things at 85% of their
  worth, the dwarf-king's crown above all; his clerk Simon), the port-reeve Aethelstan, Hugo the
  wine-merchant, Aldwin the scrivener (the old rolls: the dwarves and the dragon), Dame Isabel the
  captain's widow, and the Mage's Tower (Aelfgifu: scrolls, staffs and wands; her apprentice Wido).
- **The harbour**: Bertrade the fishwife (Thora of Gullhaven's sister) and Sweyn, the harbour
  watch (Sergeant Wymar, Peter), Eustace's boatyard (tackle and timber; Osmund of Gullhaven's old
  master; Jocelyn his journeyman), and the fishers' shacks west of Bridge Street.
- **The High Street**: Herlewin's general store, Master Aelred the apothecary (every potion, cures,
  written potion recipes; buys herbs; taught Elfric and Oswin), Amice the clothier, Walter's
  bakehouse, Roland the swordsmith and Master Bartholomew the armourer (Osric's old master).
- **Back Lane and Mill Lane**: Herbert the butcher (buys meat), Drogo the tanner (buys hides),
  Ermengarde the barber-surgeon, Hamon the bowyer (Ailward of Hillcrest's brother; the war bow),
  Godgifu the herbalist (Mother Gode's granddaughter; buys herbs; lore of fire), Wace the
  lamplighter, Margery the washerwoman, Hubert the carpenter (timber), Ansel the miller, Warin the
  rope-maker and Muriel the seamstress.
- **Quests**, the hardest in the game: Aethelstan's "Open the Pass" (the troll under the Pass's
  bridge over the Alder, then the chief of the goblin warren at the top; from level 6; sets
  `pass_open`), Wymar's wyvern on the Crowns (level 5), Bartholomew's stone guardian on the Crowns
  (level 7; the black breastplate), Sweyn's ogre on the north coast (level 6), Godgifu's scorpion
  venom (level 5), Aylmer's bear in the pines by his farm, and Aelfgifu's dragon in the Burnt Hall
  (level 9; through the dragon's gate off the Pass).

## Gullhaven
The fishing village at the end of the Salt Road, south-east of Ashford (`maps/gullhaven.toml`, placed
by hand). Every building has its interior (`maps/int_gull_*.toml`), and its 16 people are in
`src/people/gullhaven/`.
- **The Gull** (Ragna, alewife, Edwin's sister and Maud's aunt; her son Haldor serves): ale, fish
  stew, take-away food, a bed by the night.
- **Trade**: Thora sells the catch from her door and buys fish; Godfrey's chandlery (general
  goods); Mother Agatha the herbwife (cures; buys herbs and shore goods: samphire, sea kale,
  thrift); Osmund's boatyard by the harbour (tackle; buys timber), where his daughter Ysolde
  makes the nets.
- **Folk**: Ulf the fisherman (Hereward of Ashford's brother) and his boy Ketil, old Aelfwine,
  Hugh the salter, Bryce the harbourmaster and his wife Matilda, Wilfred the shepherd and his
  daughter Rose. Agatha tells the signs of two virtues (mind, warding) to a friend.
- **Quests**: Bryce's goblins on the Saltwood coast, Thora's sea pinks for her sill (thrift grows
  only on the downs above the village), Ulf's spiders in the deep Saltwood, Wilfred's wolf pair
  on the downs, and Osmund's timber for a keel.

## The country between
Lone dwellings and travellers outside the towns, in `src/people/country/`:
- **Meresend** on Grey Mere (`vale_01`): nobody now but the player, in old Thurkil the fisher's
  cottage (he has gone to Ashford); the smoke racks and the jetty are left.
- **The charcoal burners** in Greystone Pines (`vale_02`, south of the Old Road): Cynric tends the
  clamps by night, Leofrun by day; charcoal and firewood (a new `charcoal` item).
- **The Holly Bush** (`hollin_wood`, on the Hill Road), a wayside inn: Wigmund (ale, supper, a bed
  by the night), Aediva the cook (a few dish recipes), their boy Tibbe.
- **The hermitage** on Gull Point: Brother Cuthwin keeps Saint Brannoc's well; he blesses
  travellers (a full mend) and tells a friend the signs of warding and vigour.
- **The swineherd** in the Saltwood: Huna (sells pork) and his mother Wynflaed.
- **Travellers** on rounds: Hick the tinker (eight days: Millbrook, Ashford, Gullhaven twice,
  Ashford, the Holly Bush, Hillcrest, Ashford; sells odds and ends and buys anything, cheaply),
  Dudda the wool-carter (four days between Hillcrest and Ashford by the Holly Bush), and Wenlock
  the palmer (six days from Millbrook to the well on Gull Point and back).
- **Visits**: Elgiva of Hillcrest rides with Dudda to her daughter Sabine in Ashford three days
  in eight; Ulf of Gullhaven spends one day in seven with his brother Hereward in Ashford.
- Millbrook's folk know the wider island: Aldous on the roads beyond, Maud on who comes
  through the Arms, Gilbert on Hick, Osric on his masters, Edwin on his family.

## Almanac
Everything the player finds out is written down as it happens (`Journal` in `src/journal.ts`,
saved with what people remember, so it is in the autosave and the save slots), and the almanac
(`src/almanac.ts`; L, or the Almanac button on the panel) shows it, so nothing has to be
remembered. The game is paused while it is open. Each tab is a list (grouped, with a search box)
and the chosen entry; names in an entry link to their own entries, and Back returns.

- **People**: anyone who talks is named, and written down, the moment they come on screen (the
  hover label shows their name from then on). Their picture, what they think of you, where they
  were last seen (the map and which side of it) and how long ago, family and neighbours (`ties`
  in their PersonDef, shown once you have talked), their day once you have talked (each stop's
  hours and place, with where they should be now picked out; the list shows "now: ..." beside
  everyone you have spoken to; click a place, such as their house, for a piece of the island map
  with a pin at it, a room pinned at its door), the quests they have given you, what they
  teach and for how much, what they sell and buy at the prices last seen, what you have found
  out about their taste in gifts, and every conversation, word for word, newest first, behind a "Show conversations" button (it closes again when you go to another entry).
- **Quests**: every quest taken up, under way, standing offers and done: what to do now (with
  the count so far), who gave it, what to kill and the things it concerns, all linked.
- **Wildlife**: creatures seen, with their picture, temper, where each has been seen, how many
  you have slain, and what they have dropped as loot or given to the butcher and skinner.
- **Fish**: each fish caught or heard of: where you caught it (each water fished is an entry
  too, with its catch), every sentence anyone has said about it, and who buys and sells it.
- **Items**: everything carried, seen in a shop or a chest: stats, description, the quests it
  belongs to, where yours came from (loot, a trade, a gift), and who sells and buys it at the
  last price seen.
- **Skills**: those you have, with level, progress, what the next level brings and who taught
  them; and those someone has offered to teach and you have not taken up, with who, the price,
  and where they were last seen.
- **Recipes**: how cooking and brewing go; your dishes and potions (their ingredients with
  their signs, who taught them or that you found them, how often made); the mixes that failed and
  why; and the lore of each virtue you have heard of: what you were told carries it and by whom,
  the things you know of that have those signs, and your recipes for its potion. An item's
  entry shows its signs and the mixes it has gone into.
- **Spells**: Magic energy first (max ME, progress to the next point, how fast it comes back),
  then each school you know of (its level and progress, what it gives, and its spells with the
  level each needs, open or not), then the spells in your book by school, and spells you have
  only seen a scroll of. Each spell's entry
  says what it does at your max ME now, how it is aimed, what it needs (ticked or crossed),
  whether you can cast it now and if not why, how you learned it (a scroll, a teacher, or from
  the start), how often you have cast it, and its scroll with who sells it. The journal keeps
  how each spell was learned and its casts (`Journal.spells`).

## Party
Some people will travel with you (`src/party.ts`). Nobody joins unasked: they offer, or you
ask, in conversation, and they come only if you agree there (the `join` effect). Some come
for good, some only until a quest is done. In Millbrook Arms, Tom (Maud's son) asks to come
along on Annot's horn quest and goes home when it is done (later, if he likes you, he will come
for the company), and Rafe the sellsword hires out for 12 copper a day and a fifth of the coin.

- **Following and fighting**: members follow a few steps behind (`CompanionBrain` in `ai.ts`),
  through exits and doors, and fight whatever is hostile near you or them, or what you attack.
  They sneak when you do. Monsters go for whoever in the party is nearest. A member cut down
  lies there until no foe is near, then gets up at a third of their health; they mind it.
- **Gear**: members are drawn on the explorer's sheet in their own colours (`companion.look`:
  hair, skin, cape) and in what they wear, and fight with its stats like you (a `Hero` kit,
  kept in `People.kits`). They eat and drink from their bags when hurt: a potion in a fight.
- **The Party tab** lists each member's health, mood, terms, what you owe them, and what they
  ask for. **Gear & bag** opens their kit below your bag (like a chest; they must be within
  6 m): click an item in your bag to give one (Shift: the stack), click theirs to take it back,
  and drag within their kit to change what they wear. Gear better than theirs is put on at
  once. **Part ways** dismisses them, after a yes or no; they go home (in their own map) or
  walk off, to be found at home again.
- **Mood** is their opinion of you (as in conversation). Gear they want, provisions, wages
  paid and fights won raise it; taking things back (their own far more than what you lent
  them), late wages, refused requests and being cut down lower it. Below −10 they grumble;
  at −30 they leave, with their kit. Leave owing them, and they want paying before anything else.
- **They come to you about money**: a member whose wage has gone unpaid a day, and who is unhappy
  (below −10), doesn't just grumble. Once no foe is within 15 m and nothing else is open, they
  come to your side and start the conversation themselves ("Rafe wants a word"): you stop, and
  the box opens at their `dues` node. Pay (as much as the purse holds), promise (the `wait`
  effect: a day's grace, which costs a little goodwill, more with each promise), or let them go.
  Within 8 of leaving, still owed, they give a last warning (`dues_last`), even during a grace.
  Walk off without an answer and they mind (−3), and ask again 45 s later. Paying in full
  clears it all. A conversation someone else starts waits for held keys to be let go, so it
  isn't closed by the walk you were on. Anyone with a wage or a share needs a `dues` node
  (`npm run maps` checks); `Talk` takes a start node for this (`startTalk(npc, from)`).
- **Pay and loot**: wages fall due once a day (`DAY` in `party.ts`: five minutes of play), and
  a member on a share claims their cut of the coin from every kill. Pay from the tab or in
  conversation; a day late and they sour, more each day. A greedy member asks for loot that
  would suit them better than what they wear: Give or Refuse in the tab (it lapses in two
  minutes, which counts as a refusal).
- **Writing a companion**: give the person a `companion` definition (looks, level, kit, wage,
  share, greed, pride, and lines for each occasion), `looks: { kind: "adventurer" }` and a day, and
  use the `join` / `leave` / `pay` / `wait` effects and the `party`, `room` and `owed` conditions in
  their conversation (`{owed}` in a line is what they are owed). `npm run maps` checks that
  anyone who joins has a companion definition and real kit.

Walk off a map through a gap in its border (where a road leaves) to go to the next map; clicking
anywhere past that edge walks you to the gap and through. Walk into a door (a soft glow on the ground marks every door and cave mouth that leads
somewhere) to go inside. Running into something you can't get past stops you, rather than
leaving you running on the spot.

Characters move along their eight drawn facings, so their feet stay planted: a path at
another angle is walked as a slight zigzag between the two nearest facings (never more than
0.3 m off the line). Wading and mud slow the walk and run animations along with the body.

## Maps
Maps are TOML files in `maps/`, written and tuned by hand (by Claude): `world.toml` places
each map and holds the roads and rivers that cross between maps, `scatter.toml` has the
scatter rules (what grows where; a rule with `base = "<rule>"` grows that rule's items and then its
own, for a named place), and `<id>.toml` is one map: its size, ground areas, roads,
rivers, lakes, swamps, bridges and docks, fences, placed props and structures, hills, spawns
(any character in `src/defs.ts` but the explorer: monsters and neutral animals),
edges, and preview views. `int_<name>.toml` files are interiors. Each file's comments
describe its fields; `vale_03.toml` and the `int_` files show structures and interiors. `[[spot]]`
entries (`name`, `at`; `face` for a seat, `label` for the almanac: "the forge") name places
people's days refer to; a `[[place]]` with an `id` is a spot
too (beds). Two interiors link with a `[[door]]` on each that names the other and no `place`
(the Arms' stair). `world.json` lists every map's spots and its ways to other maps, for walking
people between them. `npm run maps` compiles them: it checks every map, places the scattered
props (seeded), adds exit gaps where roads cross shared edges, and writes
`public/assets/maps/<id>.json`, `world.json`, and `overworld.png`. It also writes
`output/maps/<id>_overview.png` (the whole map with exits, start, spawns, spots (blue) and views marked)
and `output/maps/<id>_<view>.png` close-ups at game scale; look at these to tune a map.

**The island and its layout.** The outdoor maps are 160 m squares laid like bricks: every other
column of maps (odd `i`, x from 160·i) is shifted half a map toward -y, so a map's nw and se
sides each meet two maps and no more than three maps meet at any point. A side's neighbours
are found from the origins in `world.toml`. Every stretch of edge that meets another map is open
the whole way along, with no wall or thicket: walking off it anywhere loads whichever map lies
across it there (`EdgeInfo.neighbours`, `neighbourAt` in `src/mapdata.ts`). Only the rim of the
world (a stretch with no map across it) keeps its `border`. Where roads cross an edge is still
recorded, as the ways people walk between maps (`world.json` links). The island was planned from a hand-drawn map: `tools/world_plan.py` draws the plan
(`output/plan/world_plan.png`, with its features in world metres in `world_plan.json`), and
`tools/world_build.py` (needs shapely) scaffolded the maps from it: each new map's areas, water,
hills, towns and openings, and `world.toml`. It overwrites only the maps it generated; after
that, maps are tuned by hand like any other.

**Water and crossings** (in a map, or rivers and bridges in `world.toml`):

```toml
[[river]]                 # a centre line in flow order (source first: water runs down from the
                          # mountains to lakes and the sea), one width per point or one width
points = [[86, 100], [76, 106], [66, 112]]
width = [0.9, 1.1, 1.3]
# fordable = true         # default: rivers 2 m wide or narrower can be waded
# meander = 3             # metres it wanders either side in S-bends (default from width; 0 = none)
# depth = 1.5             # centre-line depth, metres (default from the width)
# flow = 0.7              # current, metres per second (moves the streak overlays)
# bank = "mud"            # ground along the bank ("none" to leave it), bank_width = 0.8
# scatter = "river_bank"  # edge scatter rule for its banks, or "none"
# name = "the Ash"        # shown when the player fishes it (default "the river")
# fish = "estuary"        # the kind of water to fish (lake, river, brook, marsh, estuary, sea);
                          # default brook when fordable, else river

[[lake]]
outline = [[48, 106], [60, 102], [70, 108], [72, 120]]
depth = 2.5               # in the middle; a lake deepens 0.35 m per metre from its shore
# edge_jitter = 1.2       # metres the shore wanders from the smoothed outline
# bank = "sand", bank_width, scatter = "lake_bank" as for rivers
# name, fish = "lake" as for rivers (a sea border is fish = "sea")

[[swamp]]                 # mud ground, shallow murky pools, scatter rule "swamp"
outline = [[44, 108], [68, 104], [88, 114]]
water = 0.4               # share under water
# islands = [[[56, 112], [62, 110], [64, 116], [58, 118]]]   # dry grassy clearings in it
# name, fish = "marsh" as for rivers

[[bridge]]                # a bridge along its road, both ends on land; at any angle (turned to
from = [100, 116]         # the nearest 15 degrees about its middle). A road passing within 4 m
to = [100, 129]           # of its middle is routed straight over it, 3 m either side
# kind = "stone"          # "wood" (planks and railings, the default) or "stone" (flags,
                          # parapets and end piers)

[[dock]]                  # a dock with pilings, from the shore out into the water (along x or y)
from = [74, 116]
to = [63, 116]
```

Rivers and creeks meander on their own (never straight), easing off at their ends and near
bridges; swamps and lakes get irregular shores. Water under 0.5 m deep can be waded at about half speed; deeper water blocks. Roads are
faster and mud slower, and pathfinding prefers the faster way. Where two water features meet
they merge smoothly. Decks are 3 m wide and walkable over any water (a bridge's deck is a
rotated rectangle, `Deck` in `src/mapdata.ts`).

**Structures, doors and interiors:**

```toml
[[place]]                 # a structure: at is its footprint's north corner (smallest x, y)
id = "hall"               # ids name places for doors and saved states
asset = "str_003"
at = [66, 37]
facing = "se"             # the front (and door) faces se (+x), sw (+y) or s (turned 45°)
door = { to = "int_hall" }   # walking into the door loads this interior

[[place]]                 # a prop with states: click it nearby to change it; saved per map
id = "paddock_gate"
asset = "prp_027"
at = [118, 45]
yaw = 90                  # props: which rendered turn (0 runs along x, 90 along y)
state = "shut"

[[road]]                  # roads: dirt ones get wheel ruts (ruts = false to leave them off)
points = [[22, 62], [45, 58], [70, 52]]
width = 3.5
ground = "dirt"
milestones = 60           # a milestone at the roadside every 60 m

[[fence]]                 # post-and-rail fence in 2 m sections along x or y
from = [118, 36.5]
to = [134, 36.5]
```

An interior is a map with `interior = true`, outside the world (not in `world.toml`): a
`floor` material, an optional floor `outline`, `walls` (a wall section asset laid along the
far, north-west and north-east, sides so the near sides never hide the room), furniture
with `[[place]]`, and its way out:

```toml
[[door]]
at = [6, 12]              # on the near edge
to = "vale_03"
place = "hall"            # come out just outside this place's door
```

Nothing is drawn outside a map. At the rim of the world, along a closed stretch of edge
(`forest`, `rocks`, `mountains`, where no map is across), the compiler lays a wall: a
continuous chain of solid props (bushes, brambles, young trees and boulders; boulders where it
crosses a stream) on a wandering line about 16 m in, turning out to the map's edge where the
stretch meets an open one. Props are what stop you there, never bare ground. Neighbouring props' blocking
circles leave no opening wider than 0.2 m, and the compiler fails a map if a body walking from
the start could get behind a wall (`wallLeak`). Behind the wall the border band is painted as
thicket or scree and filled by the scatter rules `border_<border>` and `border_<border>_edge`;
it also blocks movement, but only as a backstop nobody can reach. Ground transitions break up into patches and small chunks
near their edges, and wheel ruts curve round where roads meet.

**Mountain ranges** are areas with `impassable = true` (and `scatter = "mountains"`): the area
blocks movement (`MASSIF` in the blocked field), but a strip along every road through it stays
open (`PASS_CLEAR` either side), so a road or path through a range is its pass; mountains are
never scattered over a road. The `mountains` rule packs it with massifs, long ridges, mountains
and crags (`str_005`, `str_008` to `str_011`), and `mountains_edge` lines its foot with fells,
outcrops and boulders. A range is drawn in every map it covers, so its outline should agree
across shared edges.

**The overworld map** (M) names only what `[[label]]` entries in `world.toml` list: the towns
(`kind = "town"`) and a few great features.

A building's door arrives at the interior's `start`. An edge with `border = "mountains"`
fills its band with the rock kit and puts a row of mountains beyond it; only the far edges
(`nw`, `ne`) may have mountains, since on a near edge they would hide the play area.

The compiler (`tools/compile.ts`) runs in headless Chrome through Vite, driven by
`tools/maps.mjs`, so it uses the game's own code and its previews match the game. It needs
`google-chrome` (or `CHROME=...`) and Python 3.11+ (to read TOML).

## Layout
- `src/iso.ts` – 2:1 projection, facings. 1 tile = 1 m; scale matches the sprites' `pixels_per_world_unit` (54.468).
- `src/assets.ts` – loads sprite sheets + JSON metadata from `public/assets/characters/`. Sheets are packed: each frame is trimmed to its pixels, with `ox`, `oy` giving its place in the `frame_size` cell. Only the explorer loads at start. A map shows as soon as its ground is ready, and each kind it spawns arrives (fading in) when its sheet has loaded; once they are all in, the maps reachable through its exits and doors, and their sheets, are fetched in the background, so walking on is quick. Sheets and maps are fetched once and kept. Animals with colour variants (see `sprite_generator/README.md`) take one at random each, or a spawn names one for its whole group (`variant = "black"`); a variant's recoloured sheet is made once, when first needed.
- `src/animator.ts` – plays animations using each sheet's own `state_machine` (events → states, one-shots → `next`).
- `src/character.ts` – movement, facing, attacks (damage on a hit frame), hurt/death.
- `src/defs.ts` – gameplay tuning per character (HP, reach, arc, damage, hit frame, speeds, AI radii), and for the neutral animals their `animal` behaviour (temperament, flee radius, wander range, idle acts such as grazing or pecking, flying). Each creature keeps hours (`active`: day, night, twilight or always), and predators have `hunts` (prey kinds, sight, range from home, and how often they hunt). Townsfolk (`villager()`: farmer, goodwife, blacksmith, elder, maid, child) reuse it as calm neutrals whose idle acts are `talk` and `work`.
- `src/ai.ts` – NPC brains. Monsters (`Brain`): idle/wander → chase → attack → leash back home. Animals (`AnimalBrain`): wander, graze or peck → flee the player when skittish (birds take off, fly to a clear landing place, and land) → fight back for a while when hurt if they have an attack (goat, stag, dog, badger), otherwise bolt from whoever hurt them for `ALARM_TIME` seconds, however far off the blow or arrow came from. Animals are the `neutral` faction: they never start a fight, auto-aimed swings prefer a monster in reach over an animal, and a flying bird can't be hit and passes over everything. Out of its hours a creature rests: with a `den` (a spawn field naming a spot or placed prop, usually a fox earth `prp_118` or badger sett `prp_119`) it walks there and goes to ground, hidden (`Character.hidden`) until its hours come round; without one it stands about near home and notices the player from nearer. Monsters awake notice and chase from further, and a spawn of several monsters (wolves) runs as a `Pack` that roams together at night. Hungry predators (`Hunt`) head for prey on their range, stalk it at a walk, rush, pounce on the bite, and stay by the kill; prey run (or fly) from a hunter that comes near them, and a defensive animal set upon fights back at its attacker. Kills by beasts give the player nothing. The game feeds brains the hour and the creatures about through `Wild`. Swimmers (ducks, otters: `swims` in their `animal` def) go into deep water, where they switch to their swim animation and are drawn sunk to their `floatDepth`, cut at the waterline; `GameMap.isClear`, `lineClear` and `findPath` take a `swim` flag for them.
- `src/landscape.ts` – loads landscape atlases (trees, rocks, grass) from `public/assets/landscape/`.
- `src/mapdata.ts` – the compiled map format, geometry helpers, and the fields built from a map (water distance, depth, current, ground, roads, relief, border band).
- `src/props.ts` – a compiled map's props as sprites and blockers: footprints, door points and chimney flues turned to each variant's yaw, depth slices for structures, and state changes. Chimney smoke is drawn in `src/game.ts` (`drawSmoke`).
- `src/scatter.ts` – scatter rules, run by the map compiler, including edge rules along water.
- `src/map.ts` – the loaded map: tile grid, walkability (water depth, decks, the border band behind the edge walls, circle and box blockers, exits), ground speed, A* + path smoothing.
- `src/noise.ts` – seeded noise and random numbers.
- `src/paint.ts` – the per-pixel ground and water painter, shared by the paint worker and the compiler's overviews.
- `src/paint.worker.ts` – paints ground chunks off the main thread.
- `src/terrain.ts` – the ground in 512 px chunks as they come into view: sends each chunk to a pool of paint workers with just the field samples under it, then bakes decks, decoration and prop shadows in; also the small paintings for previews and the overworld.
- `src/game.ts` loads maps (`loadMap`), changes maps at exits and doors with a fade, uses props with states (saved in `localStorage`), and draws the overworld.
- `tools/` – the map compiler (`maps.mjs`, `compile.html`, `compile.ts`) and the towns' census it
  runs (`census.ts`); the island's plan and map scaffolding (`world_plan.py`, `world_build.py`);
  the towns' layouts (`town_layout.py`); where creatures live (`creatures.py`, from
  `maps/creatures.toml`); and in-game screenshots (`screenshot.mjs`).
- `src/game.ts` – player controls, combat resolution, collision, camera, rendering, HUD.
- `src/rpg.ts` – the character sheet (`Hero`): purse, bag, worn gear, skills, level, and the stats that follow from them; item and skill definitions.
- `src/panel.ts`, `src/panel.css`, `src/icons.ts` – the character panel (DOM beside the canvas) and its item icons.
- `src/hotbar.ts`, `src/hotbar.css` – the hotbar along the bottom of the game view: squares used with 1 – 8 or a click.
- `src/recipes.ts` – cooking and brewing: ingredients' signs, the world's lore from its seed, what a pot makes, and the recipes people teach. `src/dishes.ts` – the virtues, their boons, and the potions and dishes made. `src/cooking.ts`, `src/cooking.css` – the cooking window.
- `src/talk.ts` – conversation graphs (types, conditions, effects), running one (`Talk`), and what people remember (`People`).
- `src/quests.ts` – the quests and their steps.
- `src/people/` – everyone who talks: one file per named person (Millbrook's at the top, each other town in its own folder, the country folk and travellers in `country/`), `townsfolk.ts` for the nameless, `inn.ts` for innkeepers, `trade.ts` for buying lists, `index.ts` to look them up.
- `src/shop.ts` – shops: the trade window and the kinds of shop (`SHOP_KINDS`). `src/towns.ts` – the towns, the shops each needs, and whether its census is on.
- `src/schedule.ts` – people's days and rounds (`daysOf`, `stopNow`, `stopAndPrior`): the stop at an hour, the way out of one map toward another (`wayOut`), whose bed is whose, and the check `npm run maps` runs. `Game.keepDays` (`src/game.ts`) carries them out.
- `src/dialogue.ts`, `src/dialogue.css` – the conversation box.
- `src/menu.ts`, `src/menu.css` – the Esc menu: save slots, load, new game, help; `CONTROLS` there is the one list of controls (also the in-game help box).
- `src/layers.ts` – merges the worn gear layers into one sheet by depth.

Character art: `public/assets/characters/` (built by `sprite_generator/`; see `sprite_generator/README.md`).
Motion: Universal Animation Library by Quaternius (CC0).
