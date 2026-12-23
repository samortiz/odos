# The kit

Back to [README](../README.md). Body forms other than the biped are in [forms.md](forms.md).

All kit code lives in `scripts/kit/`, with one folder per body form. Everything about one
kind of creature is in its folder:

```text
scripts/kit/
  __init__.py      builds a design: picks its form's folder and registers that form's parts
  catalog.py       lists every form, part, and motion by reading the files (no Blender)
  shapes.py        primitives: ball, cylinder, box, limb, cone, torus
  motion.py        shared animation helpers: smoothing, two-bone IK, foot-slip measuring
  cloth.py         skinned cloth engine, usable by any form
  biped/
    body.py        torso, arms, legs, head, and the weapon grip
    head.py        face, ears, hair, short_hair, beard, hood, helmet, hat, braid
    clothing.py    sleeves, hose, vest, loincloth, belt, boots, wraps, shoulder_cape, buttons
    garments.py    tunic, robe, skirt, cloak, apron (cloth)
    gear.py        pouch, backpack, back_frame, pauldron, bracer, shield
    weapons.py     club, staff, spear, sword, axe, belt_sword
  quadruped/
    body.py        spine, four legs, neck, head, jaw
    motions.py     idle, walk, trot, gallop, graze, bite, butt, rear, pounce, charge, tongue,
                   flinch, collapse
    head.py        face, ears, muzzle, head stripes
    coat.py        ruff, saddle, underbelly, tail, claws
    features.py    hooves, socks, mane, horns, antlers, tusks, snout, fleece, spines, stripes,
                   patches, warts, riding saddle, bridle, collar
    dragon.py      dragon wings, whip tail, back ridge, belly plates, ember throat
  avian/
    body.py        egg-shaped body, neck, head, tail fan, two wings, two legs
    motions.py     idle, walk, run, peck, take_off, fly, land, flinch, collapse, fall, swim,
                   hover, bite_air, flinch_air, bite, sting, swoop
    features.py    face, beak, comb, crest, breast, neck ring, wing bar; bat ears, nose
                   leaf, fangs, horns, spines, tail sting
  arachnid/
    body.py        cephalothorax, abdomen, fangs, palps, eight legs
    motions.py     idle, walk, scuttle, bite, flinch, collapse
    features.py    eyes, fangs, markings, leg bands, bristles
  serpent/
    body.py        a tapered tube skinned to a spine of pivots, a rigid head, jaw and tongue
    motions.py     idle (coiled), slither, strike, flinch, collapse
    features.py    face, tongue, back pattern, belly, rattle, hood
  floater/
    body.py        a glowing core held off the ground, with orbiting motes
    motions.py     idle, drift, flare, flicker, fade
    features.py    trail
  lurker/
    body.py        a squat mound with a ring of skinned tentacles, the first two long arms
    motions.py     idle, creep, lash, grab, lurk, flinch, collapse; afloat: swell, submerged, surface, sink, peck, fling, recoil, founder
    features.py    lurker eyes, maw, warts, suckers, mantle, brows, beak
  crawler/
    body.py        plates in a chain with legs at their sides: centipede, beetle, crayfish
    motions.py     idle, crawl, scuttle, bite, pinch, flinch, collapse
    features.py    back spines, eggs
  ooze/
    body.py        a slime, or a walking mushroom with a puff of spores
    motions.py     idle, ooze, shuffle, engulf, butt, puff, flinch, collapse
    features.py    swallowed
  swarm/
    body.py        many small rats as one
    motions.py     mill, pour, leap, burst, scatter
```

A body in `bodies.toml` names its folder with `form = "..."`; a body without one is a
`biped`. Many body types share one form: a bear or a fox is a new `quadruped` body in
`bodies.toml`, not a new folder. To see everything the kit offers, run
`.venv/bin/python scripts/kit/catalog.py`.

**A part** is a function in any file of its form's folder, tagged with `@part`:

```python
@part("robe", materials=["hem"])     # option names besides "material" that take a colour
def part_robe(kit, spec):            # spec is the part's table from the design file
    ...
```

Add `held=True` for a weapon in the grip (a design holds at most one). Validation reads these
tags, so a new part needs nothing else: no list to update. Group related parts in one file,
and start a new file when a group grows.

**A form** is a new folder with a `body.py` that has `build_character(design, body, ramps,
parts)`, a `motions.py` with an `Animator` whose `motion_<name>` methods are its motions
(bipeds use the motion library instead), and its part files. Like a part, it is discovered
automatically.

Every character is a kit model: a body from `bodies.toml` plus parts listed in
`data/designs/<id>.toml`. The Explorer (`chr_001`) is one too; its design uses hand-tuned
four-band colours and the `belt_sword`, `back_frame`, `shoulder_cape`, `short_hair`, and
`buttons` parts, so its gear can be swapped like anyone else's.

Every part takes `material`. The other material fields are listed below; each must name an
entry in `[materials]`. Size options and their defaults are the `spec.get(...)` values in each
part's function in `scripts/kit/biped/`.

| Part | What it builds | Other material fields and options |
|---|---|---|
| `face` | Eyes, brows, nose, mouth | `eye`, `brow`, `fang`; `fangs = false` for humans, `nose` (1.0; a troll's long drooping nose 2.3) |
| `ears` | Long pointed ears | `inner`; `length`, `height`, `lift_deg` |
| `hair` | Three tufts on the crown | |
| `short_hair` | Short hair with a hairline, side locks, and loose locks at crown and nape | |
| `beard` | Chin beard, with a hanging point when long | `length` (1.0; over 0.6 adds the point) |
| `hood` | Open-faced hood, cowl, and a point that swings as they move | `lining`; `point` (1.0, 0 for none), `crown` (a close cap to the brows, as on a mail coif) |
| `crown` | A band round the brow with seven points | `gem` (at the front); `lift` (head radii, 0.1) |
| `helmet` | Rounded cap with a rim | `rim`, `crest` (adds a spike); `nasal` (true), `brim` (1.55 for a kettle hat), `lift` (head radii, 0: higher, clear of a goblin's eyes), `size` (1.0, across) |
| `hat` | Wide brim and tall pointed crown | `band`; `brim`, `height`, `tilt_deg` |
| `tunic` | Torso and a short flared skirt (cloth) | `hem`; `length`, `flare` |
| `robe` | Torso and a skirt to the ankles (cloth) | `hem`; `length`, `flare` |
| `skirt` | A skirt or kilt on its own, to below the knee (cloth) | `hem`; `length`, `flare` |
| `vest` | Torso cover with a ragged hem; a laced bodice with `ragged = false` | `lacing`; `ragged` (true) |
| `apron` | Apron tied at the waist and hanging down the front (cloth), with an optional bib | `tie`; `length`, `width`, `flare` (how far the hem stands forward; raise it over a robe), `bib` |
| `sleeves` | Cloth over the arms | `cuff`; `length` (`"long"` or `"short"`), `side` |
| `hose` | Cloth over both legs | `fit` |
| `cloak` | Cape down the back (cloth), shoulder mantle, and clasp | `clasp`; `length`, `sweep_deg` |
| `shoulder_cape` | Short cape over the shoulders with a dagged edge | `clasp`, `gem`; `dags` |
| `buttons` | A row of buttons down the chest | `count` |
| `loincloth` | Hanging flaps from the hips | `length`, `width` |
| `belt` | Belt with buckle | `buckle`; `z` |
| `pouch` | Belt pouch | `tie`; `side` |
| `backpack` | Satchel with shoulder straps | `strap`, `roll` (adds a blanket roll); `size` |
| `belly` | A big round belly hanging over the belt (an ogre) | `size` |
| `rune` | A glowing rune carved in the chest: a ring, a bar, two cross-strokes | `size` |
| `necklace` | A cord round the base of the neck with a row of small pointed teeth across the chest | `cord`; `count`, `size` |
| `moss` | Clumps of moss over the shoulders and back | `count`, `seed` |
| `off_dagger` | A long knife point-down in the off hand (not a held weapon), for a blade in each hand | `guard`, `wrap`; `length` |
| `quiver` | Quiver across the back, mouth over the weapon shoulder, fletchings showing, strap over the chest | `strap`, `fletch`; `size` |
| `back_frame` | Wooden back-frame with a tied sack and blanket roll that swings as they move | `sack`, `roll`, `roll_core`, `cord`; `size` |
| `pauldron` | Shoulder plates | `trim`, `rivet`; `side` |
| `bracer` | Forearm guards | `strap`; `side` |
| `wraps` | Bands around the shins | `bands` |
| `boots` | Tall soft boots | `trim`; `height` |
| `shield` | Round shield on the off-hand forearm | `rim`, `boss`; `radius`, `side` (`"left"`), `oval` (1.0; 1.6 for a tall oval shield) |
| `hauberk` | Mail shirt to mid-thigh (cloth skirt) with short sleeves, over a tunic | `hem`; `length`, `flare`, `fit`, `sleeve_fit`, `side` |
| `topknot` | Hair drawn up into a knot on the crown | `tie` |
| `face_scarf` | A cloth over the nose and mouth, its tail at the chin | |
| `braid` | One plait from the nape down the back, swinging as they move | `tie`; `length` (head radii) |
| `breastplate` | Plate cuirass with a fauld of lames over the belly, ridge, and rivets | `trim`, `rivet`; `lames`, `fit` |
| `rock` | A rough rock held between both hands, drawn only in the `holds` share of a clip (a throw) | `size` |
| `club` | Knobbly club (held) | `wrap`, `knob`; `length`, `radius` |
| `staff` | Staff held at the middle (held) | `wrap`, `orb` (adds a glowing orb); `length`, `below` |
| `spear` | Spear (held) | `tip`, `wrap`; `length`, `below` |
| `sword` | Short sword (held) | `guard`, `pommel`, `wrap`; `length` |
| `belt_sword` | Sword in a scabbard on the off-hand hip (held); the only weapon that can be drawn and sheathed | `scabbard`, `guard`, `wrap`, `pommel`, `gem`, `fuller`, `chape`, `locket`; `hidden` (build it for the animations only) |
| `axe` | Hand axe (held) | `blade`, `wrap`; `length`, `head_size` (1.0; larger for a great axe) |
| `crossbow` | Heavy crossbow held by the stock's wrist, the stock along the weapon axis, a steel prod across its end, the string, and a stirrup (held); aim it with a strike pose pointing the weapon ahead, as the `crossbow` set does | `prod`, `string`, `stirrup`; `length`, `span` |
| `bow` | Short bow held at its middle (held); pair it with a `strike` shot like `goblin_bow`'s attack | `grip`, `string`; `length`, `radius`, `bend` |
| `worn_sword`, `worn_dagger`, `worn_axe`, `worn_staff`, `worn_bow` | Weapon layers: held and stowed pieces (see Layered gear) | see each part in `weapons.py` |
| `horse_stand_in` | A rough horse (barrel, neck, head) in the mask material, fixed to the ground point, for a rider sheet drawn over the horse's own sheet | `width` (0.22) |
| `worn_rod` | Fishing rod layer: a held piece only, so it shows only in states with the weapon in hand (the explorer's `fish`) | `line`, `cork`; `length` (1.3) |
| `leg_plates` | Cuisses, knee cops, and greaves | `trim`, `rivet`; `fit` |

A design with `style = "stone"` (the stone golem) builds its body of rough blocks: every ball of
the torso, head, hands and feet becomes a block turned a little at random, and every limb a
stack of them (`stone_shapes` in `kit/biped/body.py`). Parts are built as usual.

**More than one head** (the ettin): `heads = 2` in the body, set `head_spread` metres either side of the
middle on leaning necks. Every part in `head.py` is built on each head, or on one only with `head = 1`
(the character's right) or `head = 2`. A clip's `looks` turns each on its own
([animations.md](animations.md)).

`side` is `"both"`, `"right"`, or `"left"`, from the character's point of view. A design may
hold only one weapon. A part listed twice with different sides (two pouches, for example)
counts as two parts. Long robes part around the legs in a stride or a lunge; add `hose` in
the robe's colour so the leg inside reads as robe, not bare skin.

**Cloth parts** (marked above) are skinned meshes from `scripts/kit/cloth.py` rather than rigid
shapes. Each vertex blends between joints: a skirt hangs from the hips and hands over to the
thigh and, for long skirts, the knee on its own side, with the front and back centre lines
split between both legs. A cloak hangs from the chest, bends at the hips, parts around the
legs, and swings a little with the follow motion (the `sway` joint, driven like the pack).
After skinning, any vertex inside a thigh or shin is pushed back out to its surface, so legs
never poke through. The cloth's weave texture is pinned to its rest shape, so it does not
swim as the cloth bends.

To add a part, write a tagged function in the right file (see above). For
something that should bend, such as a tabard or a long coat, build it in
`kit/biped/garments.py` with `add_cloth` and a weighting function, as `skirt` and
`part_cloak` do. Check it with a full build, since cloth is only
tested by motion.
