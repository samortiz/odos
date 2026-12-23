# Animations, states and the sheet

Back to [README](../README.md).

Each character uses one `animation_set` from `render.toml`: its collection of animations and
the rules for moving between them. Every animation is a state.

```toml
[animation_sets.goblin_club.animations.walk]
action = "Walk_Loop"     # clip name in the Quaternius library
frames = 8
mode = "armed"           # how the clip is built (see below)
pose = "Sword_Idle"      # armed only: clip that provides the weapon arm
stance = "combat"        # label for the game
on = { stop = "idle", attack = "attack", hurt = "hurt", die = "death" }
```

- **A set can start from another**: `extends = "humanoid_sword"`, with `without = ["crouch_idle"]` to leave
  states out (and the events that lead to them), and `take = { villager = ["talk", "sleep"] }` to bring states in from
  a third set. A state written out in it changes only what it gives, and its `on` is added to. `villager_armed`
  (the townsfolk who work for the player's company) is the Explorer's set made so.
- **Looping animations** need an `on` table of `event = "next state"`. Unlisted events are refused.
- **One-shots** set `loop = false` and `next = "<state>"`. They ignore events until they finish.
- **Terminal one-shots** such as death set `terminal = true` and never end.
- `idle` must be first, and sheet rows follow the listed order.
- `travel` (0 to 1) shortens how far a combat clip moves across the floor. Death uses it to
  stay inside the frame.
- `fit = true` slides the body during a combat clip so its last pose ends up centred over the
  ground point. The Explorer's deaths use it, since a tall body falling flat is wider than
  the cell otherwise.
- `span = [from, to]` loops only that share of a locomotion clip, such as the kneeling middle
  of `Fixing_Kneeling` (which starts and ends standing).
- `stride = 0.6` shortens the limbs' swing in a locomotion clip, and so its step and speed: a heavy lope
  instead of a sprint.
- `looks = [[phase, [yaw, pitch, roll], [yaw, pitch, roll]], ...]` turns each head of a many-headed body
  on its own (degrees, the right head first); a loop's last key repeats its first.
- `holds = [from, to]` is the share of the clip a `rock` part is in the hands.
- `weapon = "sheathed"` keeps a scabbarded weapon (`belt_sword`) out of the hand during a
  combat clip; the default is `"held"`.

| Mode | Use |
|---|---|
| `locomotion` | Default. Library clip with foot locking. |
| `armed` | Locomotion with the weapon arm taken from `pose`. |
| `combat` | Library clip with the feet fitted to the body, such as attacks, hits, and death. |
| `strike` | A weapon's own attack or stance: the body comes from the clip in `action` (feet fitted), and the arms are moved by IK through keys in arm lengths from each shoulder, facing -Y with the weapon side at -X. `keys = [[phase, hand, weapon direction], ...]` for the weapon hand, `off_keys = [[phase, hand], ...]` for the off hand; they ease in from and back out to the clip's own arms unless `hold = true`. `together = true` measures both hands from midway between the shoulders, for a two-fisted blow. `two_hands = d` puts the off hand on the weapon d metres below the grip (negative: above it), as on a staff. `duration` overrides the clip's length. The explorer's chop, stab, staff, two-handed sword and bow states use it (`Combat.strike` in `scripts/sword.py`). |
| `smash` | An overhead blow: the body comes from the clip in `action` (feet fitted as for `combat`), and the weapon arm is generated to raise the weapon up and back over the head, slam it down in front, and follow through low. The goblin uses it with `Punch_Cross`. |
| `draw`, `sheathe` | Built sword draw and its reverse. Needs a `belt_sword`. |
| `ride` | Seated on a horse (see the `rider` set below). |
| `lie` | Flat on the back, asleep: the clip's first pose tipped back onto the floor, face up, head behind the facing, held still (`frames` may be 1). `head` sets how far behind the ground point the head lies (metres), `height` the spine's lowest joint above the floor (`Combat.lie` in `scripts/sword.py`). |

Useful library clips: `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`,
`Sword_Idle`, `Sword_Attack`, `Punch_Jab`, `Punch_Cross`, `Hit_Chest`, `Hit_Head`,
`Death01`, `Roll`, `Jump_Start`, `Jump_Loop`, `Jump_Land`, `Spell_Simple_Shoot`,
`Crouch_Idle_Loop`, and `Interact`.

`humanoid_sword` (the Explorer, and the people for hire, chr_070 to chr_074):

| State | Plays | Accepted events |
|---|---|---|
| `idle` | Loop | `walk`, `run`, `draw`, `crouch`, `fish`, `kneel`, `sit`, `hurt`, `die` |
| `walk` | Loop | `stop`, `run`, `draw`, `crouch` (to `crouch_walk`), `hurt`, `die` |
| `run` | Loop | `stop`, `walk`, `draw`, `crouch` (to `crouch_walk`), `hurt`, `die` |
| `draw` | Once, then `guard` | None |
| `guard` | Loop | `walk` (to `walk_armed`), `run` (to `run_armed`), `attack`, `sheathe`, `hurt` (to `hurt_armed`), `die` (to `death_armed`) |
| `walk_armed` | Loop | `stop`, `run`, `attack`, `sheathe`, `hurt`, `die` |
| `run_armed` | Loop | `stop`, `walk`, `attack`, `sheathe`, `hurt`, `die` |
| `swing` | Once, then `guard` | None |
| `sheathe` | Once, then `idle` | None |
| `hurt` | Once, then `idle`; sword stays sheathed | None |
| `hurt_armed` | Once, then `guard`; sword stays in hand | None |
| `death` | Once, then stays; sword stays sheathed | None |
| `death_armed` | Once, then stays; sword stays in hand | None |
| `crouch` | Loop (`Crouch_Idle_Loop`): sneaking, standing still | `walk` (to `crouch_walk`), `run`, `stand` (to `idle`), `draw`, `hurt`, `die` |
| `crouch_walk` | Loop (`Crouch_Fwd_Loop`): sneaking along | `stop` (to `crouch`), `run`, `stand` (to `walk`), `draw`, `hurt`, `die` |
| `guard_staff`, `staff_swing`, `guard_greatsword`, `greatsword_swing`, `guard_bow`, `shoot`, `chop`, `stab`, `punch` | Each weapon's guard and attack, played by the game in place of `guard` and `swing` (reached here from `guard` by events of their own, for the checks) | as `guard`, or once then the weapon's guard |
| `fish` | Loop (`strike` on `Idle_Loop`): a rod held out in both hands, swaying; the `rod` layer shows the rod, which the game wears in place of the weapon | `stop` (to `idle`), `walk`, `run`, `draw`, `hurt`, `die` |
| `kneel` | Loop (`Fixing_Kneeling`, its kneeling middle): butchering or skinning on the ground; sword sheathed | `stop` (to `idle`), `walk`, `run`, `draw`, `hurt`, `die` |
| `sit`, `sit_talk` | Loops (`Sitting_Idle_Loop`, `Sitting_Talking_Loop`): seated, quiet or talking (companions at the Arms) | as the villagers' |

Hit and death come in two versions so the sword stays where it was: the same `hurt` or
`die` event leads to the sheathed or armed version depending on the current state.

`villager` (the townsfolk, chr_027 to chr_032 and chr_065 to chr_068; unarmed):

| State | Plays | Accepted events |
|---|---|---|
| `idle` | Loop | `walk`, `run`, `talk`, `work`, `sit`, `sleep`, `attack`, `cast`, `hurt`, `die` |
| `walk` | Loop | `stop`, `run`, `attack`, `cast`, `hurt`, `die` |
| `run` | Loop (`Jog_Fwd_Loop`), for fleeing and for running at the player when the town is up | `stop`, `walk`, `attack`, `cast`, `hurt`, `die` |
| `talk` | Loop (`Idle_Talking_Loop`): chatting with gestures | `stop`, `walk`, `run`, `hurt`, `die` |
| `work` | Loop (`Fixing_Kneeling`, its kneeling middle): kneeling to some task | `stop`, `walk`, `run`, `hurt`, `die` |
| `sit` | Loop (`Sitting_Idle_Loop`): seated; the seat is the game's stool or bench | `stand` (to `idle`), `talk` (to `sit_talk`), `walk`, `run`, `hurt`, `die` |
| `sit_talk` | Loop (`Sitting_Talking_Loop`): seated, talking with gestures | `stop` (to `sit`), `stand`, `walk`, `run`, `hurt`, `die` |
| `sleep` | One still frame (`lie` mode): flat on the back in bed, the head 0.7 m behind the ground point, so the game puts that point at the bed's middle | `wake` (to `idle`), `die` |
| `attack` | Once (`Punch_Cross`), then `idle`: a bare-handed blow, when the town turns on the player (no weapon is drawn) | None |
| `cast` | Once (`Spell_Simple_Shoot`), then `idle`: a spell thrown | None |
| `hurt` | Once, then `idle` | None |
| `death` | Once, then stays | None |

The `child` body in `bodies.toml` is a human of about eight (some 1.3 tall) for the same set.

`rider` (the explorer on horseback, chr_033; extends chr_001, so it has the same gear layers):

| State | Plays | Accepted events |
|---|---|---|
| `idle` | Loop, standing (every set starts with one; the game never shows it) | `ride` |
| `ride` | Loop (`ride` mode): seated in the saddle, reins in hand | `walk`, `run`, `stop` |
| `ride_walk` | Loop: a gentle rock, twice a stride | `stop`, `run` |
| `ride_run` | Loop: up out of the saddle, leaning in, once a stride | `stop`, `walk` |

The `ride` mode (`Combat.ride` in `scripts/sword.py`) sets the hips on the saddle (`seat`,
metres), bobs them (`bob`, `bobs` a loop), leans the body (`lean_deg`) with the head kept up,
holds the feet in the stirrups (`feet`) and the hands on the reins (`hands`), and keeps the
weapon sheathed. The body `humanoid_rider` is the humanoid in the riding horse's 192px frame
and camera height, so the two sheets share an anchor. The game draws the horse's own sheet
(chr_025) and this one over it on the same frame (8 frames to each ride clip, like the horse's
walk and run). A `horse_stand_in` part (`kit/biped/riding.py`) is a rough horse drawn in the
mask material: the base export (`export_toon.masked_frame`) drops its pixels, outlining the
rider where it is in front, so the far leg and whatever is behind the horse's neck vanish and
the horse drawn underneath shows there.

`goblin_club` (the goblin):

| State | Plays | Accepted events |
|---|---|---|
| `idle` | Loop | `walk`, `run`, `attack`, `hurt`, `die` |
| `walk` | Loop | `stop`, `run`, `attack`, `hurt`, `die` |
| `run` | Loop (`Jog_Fwd_Loop`) | `stop`, `walk`, `attack`, `hurt`, `die` |
| `attack`, `hurt` | Once, then `idle` | None |
| `death` | Once, then stays | None |

The other goblin sets (`goblin_sword`, `goblin_bow`, `shaman`) and the hobgoblin's `spear` run
alike. Archers (`goblin_bow`, `crossbow`) also have `run_attack`: the attack's arm keys over a
`Jog_Fwd_Loop` body, one stride a shot, which `run` goes to on `attack` (the game keeps them
running meanwhile: shooting on the run). It ends in `run` (the crossbow's in `reload`).

Phase 2 foes (chr_042 to chr_058) add these sets. A second attack has an event named after its
state, which the game sends for the creature's `alt` attack (`src/data/creatures.ts`):

| Set | For | States beyond idle, walk, hurt, death |
|---|---|---|
| `bear` | the brown bear | run (gallop), attack (`rear`: rear up and maul) |
| `scorpion` | the giant scorpion | run (scuttle), attack (the pincers' snap, `bite`), `sting` |
| `brigand` | the cutthroat | run, attack (stab, strike mode), `dodge` (`Roll`, played in place; the game throws the body aside) |
| `crossbow` | the crossbowman | run, attack (raise and loose, strike mode with `two_hands` negative so the off hand holds the fore-stock), then `reload` (the crossbow pointed down, the off hand cranking) |
| `spear` | the hobgoblin | attack (a two-handed thrust at full stretch) |
| `brute` | the ogre and the stone golem | attack (`smash`), `stomp` (`Jump_Land`) |

Phase 3 foes (chr_041 to chr_055) add these:

| Set | For | States beyond idle, walk, hurt, death |
|---|---|---|
| `big_cat` | the cougar | run (gallop), attack (bite), `pounce` |
| `boar` | the wild boar | the `horned` set (trot, run, graze, attack as the butt) and `charge` (a loop the game ends with `stop`) |
| `troll` | the troll | attack (`smash`), `throw` (strike mode: the off hand swings up behind the head and heaves forward, the club kept low) |
| `shaman` | the goblin shaman | attack (`smash` with the staff), `cast` (strike mode: the staff raised, then its orb thrust at the foe) |
| `toad` | the mire toad | walk (`hop`), attack (bite), `tongue` |
| `ettin` | the ettin (chr_079) | run, attack (both fists, strike mode), `throw` (a rock in both hands), `stomp`; `looks` on every clip |

Phase 4 foes (chr_040 and chr_056) bring their own forms and sets:

| Set | For | States beyond idle, walk, hurt, death |
|---|---|---|
| `serpent` | the adder | run (`slither`, as the walk), attack (`strike`) |
| `wisp` | the will-o'-the-wisp | walk (`drift`), attack (`flare`), `cast` (`flare`) |

Phase 5 foes (chr_045 and chr_059) are avian:

| Set | For | States |
|---|---|---|
| `bat` | the cave bat | idle (`hover`), fly (from idle by `fly`, back by `hover`), attack (`bite_air`), hurt (`flinch_air`), death (`fall`); no walk: it never lands |
| `wyvern` | the wyvern | idle, walk, attack (`bite`), `sting`, take_off, fly, `swoop` (from fly), land, hurt, death, death_flying |

The fen creatures (chr_061 to chr_064):

| Set | For | States |
|---|---|---|
| `bird` | the grey heron (a tall wader in a 160px frame) | as the other birds: its `peck` is a stab at the water |
| `swimmer` | the beaver | as the otter |
| `serpent` | the giant leech | as the adder |
| `lurker` | the bog lurker | idle, `lurk` (sunk in wait), walk (`creep`), attack (`lash`), `grab`, hurt, death |
| `kraken` | the kraken (chr_080; only what is above the water is drawn) | idle, `lurk` (sunk), `surface`, `sink`, `bite`, `lash` (its tentacles flung out), hurt, death |

The dragon (chr_050) is a quadruped:

| Set | For | States |
|---|---|---|
| `dragon` | the dragon | idle, walk, attack (`bite`), `claw` (`swipe`), `breath` (`breathe`), `spin`, `slam`, take_off, fly, `strafe` (from fly), land, hurt, death, death_flying (`fall`) |

`goblin_sword` and `goblin_bow` (the swordsman and archer, chr_034 and chr_035) have the same
states and events as `goblin_club`; the sword's attack is `Sword_Attack`, and the archer's is
the explorer's `shoot`. The goblin chief (chr_036, body `goblin_chief`) uses `goblin_club`.

Validation catches broken links, one-shots with no `next`, and unreachable states.
`scripts/state_machine.py` is a small reference version of the rules for the game.

## Using the sheet in the game

The JSON beside each sheet holds:

- `image`, `frame_size`, `character_id`, `projection`, `credits`, and `palette`.
- `anchor`: the pixel in each `frame_size` cell that sits on the character's ground position.
- `animations`: one entry per animation and direction, such as `walk_se`, with `fps`, `loop`,
  and `frames`. The sheet is packed (`scripts/sheet_pack.py`): each frame is trimmed to its
  pixels and identical frames are stored once, so a frame is an `x`, `y`, `w`, `h` rectangle
  in the sheet plus `ox`, `oy`, where that rectangle sits inside its cell. Draw it at
  `ground - anchor + (ox, oy)`. Packing cuts a sheet to a fifth to a hundredth of its size
  (`row` is left from the unpacked layout and means nothing now). Read positions from here
  instead of hard-coding them. `sheet_pack.py <json>...` repacks existing sheets in place.
- `state_machine`: `initial` plus each state's `stance`, `loop`, `next`, `on`, and `terminal`.
- `move_speed_world_units_per_s` and `pixels_per_world_unit` for moving clips.

Each animation has eight rows, one per direction, in the order of `directions` in
`render.toml`. To keep feet planted, move the sprite on screen in its facing direction at the
clip's speed. With `speed = move_speed_world_units_per_s[clip] * pixels_per_world_unit`, each
second moves it:

| Facing | Horizontal px | Vertical px |
|---|---|---|
| `e` / `w` | `+speed` / `-speed` | 0 |
| `s` / `n` | 0 | `+speed * 0.5` / `-speed * 0.5` |
| `se`, `sw`, `ne`, `nw` | `speed * 0.707`, `+` toward `e` | `speed * 0.354`, `+` toward `s` |

Right and down are positive. Vertical moves are halved by the 2:1 view. Stop moving it during
one-shots such as attacks, which play in place.
