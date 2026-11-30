# Sprites

This folder produces the game's isometric pixel art: characters as 128px sprite sheets, and
landscape assets (trees, rocks, grass, and ground swatches) as atlases. Each character goes from a written
description to a Blender model built from a parts kit, animations, and finally a sprite sheet
with a JSON file that the game imports. Landscape assets go from a description to a
generator's parameters, then to many seeded variants packed into atlases
([Landscape assets](#landscape-assets)). Both share one camera, light, and outline
(`data/look.toml`). Everything runs locally on the CPU, with no AI image generation.

Read this file before working in `sprite_generator/`. It is the context for new sessions.

## Key facts

- **Run every command from this folder:** `cd /home/sortiz/projects/odos/sprite_generator`.
- **Python:** use `.venv/bin/python` (this folder's own venv). To rebuild it:
  `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`.
- **Blender** is at `~/bin/blender-5.2.3-linux-x64/blender` (not on `PATH`). Set
  `BLENDER=/path/to/blender` to use another copy.
- **The game** is the parent folder, `odos/`. It loads sheets from
  `../public/assets/characters/`, so copy finished files there from `output/characters/final/`.
- **The pipeline file controls production:** `data/pipeline.toml` lists every character and
  its state. `scripts/character_pipeline.py run` does all available work.
- **Game assets:** only the PNG and JSON in `output/characters/final/` go to the game.
  `output/characters/review/<id>_<name>/` (named like the sheet, such as `chr_014_skunk`) holds GIFs for checking a build; delete them whenever
  you like.
- **No concept art.** A character's look is written as a detailed `prompt`, then turned into
  a kit design (`data/designs/<id>.toml`) by Claude or by hand, and built straight away.
- **Timing on this machine:** about 30 seconds for a simple character's first build, and
  about 25 minutes for the Explorer, whose 16 gear layers mean about 25,000 renders. Builds
  keep finished frames in a cache (`output/characters/cache/`), so a rebuild renders only
  what changed: one edited animation or layer takes a minute or two, and an unchanged
  character a few seconds. Blender work runs in parallel processes (`SPRITE_JOBS` sets how
  many); the export uses every core.
- **Landscape:** `data/landscape.toml` lists every landscape asset and its state;
  `scripts/landscape_pipeline.py run` builds them. Copy `output/landscape/final/*` to
  `../public/assets/landscape/`.

## Art direction

Follow this for all new characters, gear, palettes, and prompts.

**Every character belongs to a lived-in high fantasy world with technology of roughly the
1400s.** Magic, monsters, ancient ruins, and many peoples are real and familiar parts of
life, but everyday objects are still made by hand from natural materials.

### Design principles

- **Readable first:** each character's role should be clear from the silhouette at 128px.
  Favor one or two bold shapes over fine detail.
- **Worn and practical:** clothing and gear should look made, used, and repaired. Every
  item should have a reason to be there.
- **Grounded base, magical accent:** build characters from muted natural colors and
  materials, then use saturated color and glow to signal magic, rank, or danger.
- **Wonder through contrast:** the fantastic stands out because the world around it feels
  believable. A glowing rune means more on a patched wool cloak.
- **Warm, adventurous tone:** the world can be dangerous and strange, but it should invite
  exploration. Avoid grimdark gore and comic parody.

**Technology limit:** mundane items stop at about the 1400s: forged steel, mail and plate,
crossbows, longbows, sailing ships, wagons, and simple clockwork. Anything beyond that must
clearly be magical or the work of a rare, ancient power.

**Avoid:** modern objects and shapes, common firearms, synthetic-looking materials, and
designs borrowed from existing games, films, or books.

**No undead and no necromancy.** The game has no skeletons, zombies, ghouls, wights, ghosts,
liches, or other risen dead, and no magic that raises, commands, or speaks with the dead.
Its dangers are living creatures, peoples, and the old powers of the land (golems, wisps,
dragons).

### Reference lists

- **Peoples and creatures:** humans, elves, dwarves, halflings, orcs, goblins, trolls,
  ogres, dragons, and other general fantasy peoples and creatures (never undead).
- **Roles:** fighters, wizards, clerics, rogues, rangers, bards, and similar archetypes.
- **Clothing:** tunics, robes, cloaks, hoods, linen shirts, hose, belts, and leather
  shoes or boots, adapted to each people and role.
- **Equipment:** swords, axes, maces, daggers, staves, wands, holy symbols, spellbooks,
  potions, scrolls, shields, purses, satchels, wooden back-frames, sacks, bedrolls, flasks,
  iron pots, torches, and lanterns.
- **Materials:** wool, linen, hemp, leather, wood, bone, iron, steel, brass, and gold,
  with visible texture. Fantasy materials and glowing enchantments are welcome.
- **Colors:** base clothing and gear on muted natural dyes such as madder red, woad blue,
  weld yellow, walnut brown, and undyed cream or gray. Use bright, saturated colors for
  magic, nobility, and otherworldly creatures.

## The pipeline

```text
design → build → done
```

Edit `data/pipeline.toml`, then run the pipeline. Each run does all automatic work for every
character and stops wherever a person needs to decide something. The pipeline writes the
outcome of each step to that character's `last_result` field.

```bash
.venv/bin/python scripts/character_pipeline.py status          # where everyone is
.venv/bin/python scripts/character_pipeline.py run --dry-run   # show what a run would do
.venv/bin/python scripts/character_pipeline.py run             # do the work
.venv/bin/python scripts/character_pipeline.py run --only chr_002
.venv/bin/python scripts/character_pipeline.py validate
```

| State | What happens | Who acts |
|---|---|---|
| `design` | Write `data/designs/<id>.toml`. A run checks it and moves on to build | Claude or by hand |
| `build` | Builds the sheet and JSON into `final/` and the checking GIFs into `review/<id>_<name>/` | Pipeline |
| `done` | Finished | |

A finished character is already in the game folder, so look at its GIFs after the run. To
change it, edit the design and set `state = "design"` (or `state = "build"` to rebuild
without changing anything) and run again; the new build replaces the old files. Builds take
unchanged frames from the frame cache (see [Build](#3-build)), so only what the edit touched
is rendered again.

A run holds a lock file, so two runs cannot overlap. A failed step keeps its state, and
`last_result` says what is missing.

## Step by step

### 1. Add the character to `data/pipeline.toml`

This one file is the whole record for a character: what it should look like, where it is
in production, and how its sheet is named and animated.

```toml
[characters.chr_005]
name = "Goblin Shaman"
state = "design"
prompt = "Goblin shaman, green skin, bone-white face paint, ragged hide robe, hood with a long point, gnarled staff topped with a glowing green orb"
animations = ["idle", "walk", "attack with staff", "injured", "death"]
sprite_sheet = "chr_005_goblin_shaman.png"   # the ID, an underscore, and a lowercase name
animation_set = "goblin_club"                # from render.toml
last_result = ""                             # written by the pipeline
```

`prompt` is the written description of the look. Make it specific: body type, each garment
and its colour, headgear, and the one held weapon. Keep it to things the kit can build (see
[The kit](#the-kit)); anything else needs a new part first. `animations` is a separate
list for whoever builds the animation set. IDs look like `chr_005`. The sheet's JSON takes the
same name as `sprite_sheet`.

Every character, the Explorer included, is built from its design file. Game data such as
stats, loot, and personality does not belong here; the sprite pipeline produces art and
animation only.

### 2. Design

Write `data/designs/<id>.toml`: a body from `data/bodies.toml`, one base colour per material,
and a list of parts. Colours follow the [art direction](#art-direction): muted natural dyes,
with saturated colour only for magic, rank, or danger.

```toml
body = "goblin"
foot_material = "boots"   # optional, defaults to skin
toe_material = "claw"     # optional, defaults to foot_material

[materials]               # one base colour each; the build makes four toon bands
skin = "#6f8a26"
leather = "#5e4230"
wood = "#9a7444"
cape = ["#4d1b26", "#7a2b2c", "#a3412f", "#c7653f"]   # or the four bands by hand, dark to light

[[parts]]
type = "ears"
length = 0.23
inner = "ear_inner"       # material fields must name entries in [materials]
```

**Colour variants.** A design can list other colourings of the same model; the game picks one
per animal (a flock of white, brown, and black sheep from one sheet):

```toml
[variants.black]          # recolours the listed materials; any others keep their colours
fleece = "#3a3430"        # a base colour (expanded to four bands) or four bands
```

Every pixel of a sheet is the outline colour or one band of one material, so the game swaps a
material's four bands for the variant's and gets exactly what a build in those colours would
draw. A recoloured material must not share a band colour with another material (validation
says which), or both would change. The sheet's JSON lists `materials` (each material's bands)
and `variants`; `scripts/sheet_variants.py <id>...` (or `--all`) rewrites them after a design's
variants change, without rebuilding, as long as its base colours are unchanged.

**Layered gear.** A biped design can list gear to be drawn over the character in the game,
rather than baked into it: a helmet, a shield, bracers. Each layer is named and holds kit
parts (no held weapons), with the design's materials:

```toml
[[layers]]
name = "kettle_hat"
[[layers.parts]]
type = "helmet"
material = "iron"
nasal = false
brim = 1.55
```

The build renders every frame once for the base, with every layer hidden, and once more per
layer. In a layer's render the base model keeps its shape but is drawn in a mask material, so
it hides and shadows the gear like it would if both were worn, and export then drops the
mask's pixels and any outline that only bordered them. What is left is the gear wherever it
shows in front of the body, outlined against the background. Each layer becomes
`<sheet>__<name>.png` and `.json`, with the same animations and frame counts as the base
sheet (each frame packed on its own), and the base JSON lists them under `layers`. Each layer
also gets `<sheet>__<name>_depth.png`, laid out like its sheet: every pixel's closeness to the
camera (larger is nearer; an outline pixel takes the depth of the gear it borders). When
several layers are worn, the game keeps the nearest layer's pixel wherever they overlap, so
a shield and a mail shirt sort correctly in every frame. Body armour (`hauberk`,
`breastplate` in `kit/biped/armour.py`) sits just outside the tunic so it shows over it.
Weapons can be layers too (`worn_sword`, `worn_greatsword`, `worn_dagger`, `worn_axe`,
`worn_staff`, `worn_bow` in `kit/biped/weapons.py`): give the base a `belt_sword` with `hidden = true`,
which is built so the draw, sheathe, and swing are solved as usual but never drawn. Each
weapon layer has a held piece on the grip, shown in the frames where the sword would be in the
hand, and a stowed piece on the body (at the hip, where the draw reaches, or on the back),
shown in the rest. The staff is held `grip` metres from its butt and the two-handed sword by
its long grip; their states set `two_hands` positive, so the off hand goes below the weapon
hand. The sword's blade sits on the drawn-blade pivot, so it grows out of the
scabbard during the draw as the base's did.
Review GIFs `<sheet>__<name>_<clip>.gif` show each layer worn.
Every layer adds one render per frame, so a first build with five layers takes about six
times as long. Later builds take frames from the cache, so editing one layer renders only
that layer (see [Build](#3-build)). A layer can be recoloured in the game like the base (an item's `look` in `src/rpg.ts`),
so one shape serves several items.

A design can start from another one with `extends`, so variants need only their
differences:

```toml
extends = "chr_002"                    # the goblin; any file name in data/designs/ works
remove_parts = ["club", "loincloth"]   # drop the base's parts of these types

[materials]                            # merged: these replace or add to the base colours
robe = "#6b5a3e"
orb = "#7be07a"

[[parts]]                              # replaces the base part of the same type and side,
type = "robe"                          # otherwise it is added
material = "robe"
```

Plain fields such as `body` replace the base's. A shared base that is not itself a character
can live in `data/designs/` under any name, such as `goblin_base.toml`. Add `draft = true` to
hold a design back from the build while it is unfinished.

Choose or add the `animation_set` in `render.toml` (see
[Animations and states](#animations-and-states)). Held weapons stand upright in `armed`
poses, as the goblin's club does, so give an armed character an armed idle and walk. Check
the data with `.venv/bin/python scripts/character_data.py validate`.

Then run the pipeline. When the design file exists and the data checks pass, the same run
moves on to the build.

### 3. Build

The build writes the game files to `output/characters/final/`:

- `chr_005_goblin_shaman.png` and `.json`: the sheet and its data.

and the files for checking it to `output/characters/review/chr_005_goblin_shaman/`:

- `chr_005_goblin_shaman_<animation>.gif`: each animation in all eight directions (top row S, SW, W, NW; bottom row N, NE, E, SE).
- `chr_005_goblin_shaman_states_demo.gif`: every animation played through the state machine.
- `chr_005_goblin_shaman_<clip>_demo.gif`: walk and run moving across a floor.

Both folders are flat, with no subfolders. Render passes go to a temporary folder that is
deleted once the sheet is exported. The character then moves to `done`.

To build without the pipeline: `.venv/bin/python scripts/build_character.py chr_002`
(or `--all`). Add `--out DIR` to put all the files in one other folder instead, which is
handy for trying a change without touching `final/`. This does not change the pipeline
state.

**The frame cache.** Every build keeps its finished frames in `output/characters/cache/<sheet
name>/`: one file per clip of the base or of one layer, in one direction, named by a hash of
everything those frames depend on (`scripts/frame_cache.py` lists it all: the render and kit
code, shared settings, the body, the design's parts, the layer, the clip and the idle clip,
and the colours that unit draws). A build renders only the units with no current file, then
assembles every sheet from the cache. So:

- editing one animation in `render.toml` renders that clip (and editing `idle` renders
  every clip, since combat clips are fitted to its stance);
- adding or editing one layer, or a colour only a layer uses, renders that layer;
- a colour the base uses renders the base and not the layers (they draw it as a mask);
- editing a part of the base, the body, a shared setting, or the render or kit code renders
  everything. Kit code counts per form: editing `kit/quadruped/` leaves bipeds cached.

`--fresh` ignores the cache and renders everything (the cache is filled again). The cache
can be deleted at any time.

**Previews.** For checking a change quickly, `--clips`, `--directions` and `--layers` (any of
them) build only the review GIFs for those clips, directions and layers, into
`output/characters/preview/<sheet name>/` (or `--out`), and leave the sheets alone:

```bash
.venv/bin/python scripts/build_character.py chr_001 --clips walk,swing --directions s,e --layers none
.venv/bin/python scripts/build_character.py chr_001 --clips idle,swing --layers helm,round_shield
```

`--layers none` shows the base alone. A preview's frames go into the cache, so the full
build afterwards renders only what the preview did not.

## The kit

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
                   patches, riding saddle, bridle, collar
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
| `club` | Knobbly club (held) | `wrap`, `knob`; `length`, `radius` |
| `staff` | Staff held at the middle (held) | `wrap`, `orb` (adds a glowing orb); `length`, `below` |
| `spear` | Spear (held) | `tip`, `wrap`; `length`, `below` |
| `sword` | Arming sword (held) | `guard`, `pommel`, `wrap`; `length` |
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

To add a part, write a tagged function in the right file (see [The kit](#the-kit)). For
something that should bend, such as a tabard or a long coat, build it in
`kit/biped/garments.py` with `add_cloth` and a weighting function, as `skirt` and
`part_cloak` do. Check it with a full build, since cloth is only
tested by motion.

## How a build works

1. `build_character.py` merges the data files into one render config in a temporary work
   folder, which also holds the render passes and is deleted after export.
2. Blender runs `render_rigged.py`. It builds the model, imports the Quaternius Universal
   Animation Library (`assets/quaternius_ual1/`, CC0), and copies each clip's bone rotations
   onto the model's joints. Hip motion is scaled by the body's hip height.
3. Walking and running clips use foot locking (`foot_lock.py`): planted feet move backward at
   exactly the character's speed, so they don't slide when the game moves the sprite.
4. Each frame renders once at 512px. Every material is plain white diffuse, so the image is
   the lighting and cast-shadow pass, and two shader AOVs carry the toon colour band and the
   depth. The compositor writes the three as `<clip>_NN_{toon,depth,lit}.png`. Only the
   frames missing from the cache are rendered: the work is split into (direction, clip)
   pieces across parallel Blender processes (`SPRITE_JOBS`; by default a third of the CPU
   cores). Every process still solves every clip, so its poses match a full build's.
5. `export_rigged.py` reduces each frame to 128px by majority vote per pixel, adds cast
   shadows, interior depth lines, and a one-pixel outline, on every core, and stores the
   frames in the cache. It then builds the sheets, JSON and GIFs from the cache.
6. `preview_move.py` and `demo_states.py` make the demo GIFs. The demo refuses an illegal
   event, and the build fails if the state machine accepts one.

All characters share one camera and scale: orthographic, 30° elevation, 45° azimuth, which
gives a 2:1 isometric view. Each sprite faces eight screen directions, `s`, `sw`, `w`, `nw`, `n`,
`ne`, `e`, and `se`, set by `directions` in `render.toml`; `s` faces the viewer. The camera
angle, light, and outline are in `look.toml`, shared with the landscape assets. The diagonals
run along the world axes and the cardinals between them. A short body can set `camera_target_z` in `bodies.toml` to aim the
camera lower. This keeps the same pixel scale and changes the JSON anchor. A large body
(a horse, a cow, a stag) sets `frame_size` (160 or 192) for a bigger frame at the same pixel
scale: the render size, the camera's view, and the depth range all grow with it, and the JSON
gives the sheet's `frame_size`. The default is 128px, about 2.35 m across. The Explorer uses `humanoid_explorer`, the humanoid in a 160px frame, so a staff held at its end or a two-handed sword at full stretch stays inside the cell (the rider, `humanoid_rider`, keeps the horse's 192px frame).

## Data files

| File | Holds |
|---|---|
| `data/pipeline.toml` | Every character: name, state, prompt, requested animations, sprite sheet name, animation set |
| `data/designs/<name>.toml` | A kit model's body, materials, and parts, optionally extending another design |
| `data/bodies.toml` | Body measurements: leg, arm, torso, head, and foot sizes, plus camera height |
| `data/render.toml` | Shared character settings, listed below |
| `data/look.toml` | The look shared with the landscape: camera angle, light, toon bands, outline, material grain |
| `data/landscape.toml`, `data/landscape/` | Landscape assets, their designs, and their palette ([Landscape assets](#landscape-assets)) |

`render.toml` sections:

| Section | Controls |
|---|---|
| `[sprite]` | Frame size (128), render size (512), the eight directions and their row order |
| `[camera]` | Character framing: `ortho_scale` and `target_z` (the angle is in `look.toml`) |
| `[follow]` | Swing of loose gear such as the Explorer's pack |
| `[animation]`, `[animation_sets.*]` | Animation library, collections, and state machines |

`look.toml` sections: `[camera]` (elevation and azimuth), `[light]` (direction and toon
bands), `[outline]`, and `[texture]` (grain strength per character material, and `stretch`
for hair strands).

A change to `render.toml`, `look.toml`, `bodies.toml`, or shared scripts affects every
character, so rebuild with `build_character.py --all`. The frame cache sees these changes
too, so nothing stale is reused; a change to one form's kit folder, or to an animation set,
re-renders only the characters and clips it touches. A change to `look.toml` also affects
every landscape asset (`landscape_pipeline.py run --rebuild`). Changing the camera or frame size also changes the
sprite's scale and anchor in the game.

Data commands:

```bash
.venv/bin/python scripts/character_data.py validate
.venv/bin/python scripts/character_data.py list
.venv/bin/python scripts/character_data.py show chr_001
.venv/bin/python scripts/character_data.py animations chr_001
```

## Animations and states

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
- `weapon = "sheathed"` keeps a scabbarded weapon (`belt_sword`) out of the hand during a
  combat clip; the default is `"held"`.

| Mode | Use |
|---|---|
| `locomotion` | Default. Library clip with foot locking. |
| `armed` | Locomotion with the weapon arm taken from `pose`. |
| `combat` | Library clip with the feet fitted to the body, such as attacks, hits, and death. |
| `strike` | A weapon's own attack or stance: the body comes from the clip in `action` (feet fitted), and the arms are moved by IK through keys in arm lengths from each shoulder, facing -Y with the weapon side at -X. `keys = [[phase, hand, weapon direction], ...]` for the weapon hand, `off_keys = [[phase, hand], ...]` for the off hand; they ease in from and back out to the clip's own arms unless `hold = true`. `two_hands = d` puts the off hand on the weapon d metres below the grip (negative: above it), as on a staff. `duration` overrides the clip's length. The explorer's chop, stab, staff, two-handed sword and bow states use it (`Combat.strike` in `scripts/sword.py`). |
| `smash` | An overhead blow: the body comes from the clip in `action` (feet fitted as for `combat`), and the weapon arm is generated to raise the weapon up and back over the head, slam it down in front, and follow through low. The goblin uses it with `Punch_Cross`. |
| `draw`, `sheathe` | Built sword draw and its reverse. Needs a `belt_sword`. |
| `ride` | Seated on a horse (see the `rider` set below). |

Useful library clips: `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`,
`Sword_Idle`, `Sword_Attack`, `Punch_Jab`, `Punch_Cross`, `Hit_Chest`, `Hit_Head`,
`Death01`, `Roll`, `Jump_Start`, `Jump_Loop`, `Jump_Land`, `Spell_Simple_Shoot`,
`Crouch_Idle_Loop`, and `Interact`.

`humanoid_sword` (the Explorer):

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

`villager` (the Millbrook townsfolk, chr_027 to chr_032; unarmed):

| State | Plays | Accepted events |
|---|---|---|
| `idle` | Loop | `walk`, `run`, `talk`, `work`, `sit`, `hurt`, `die` |
| `walk` | Loop | `stop`, `run`, `hurt`, `die` |
| `run` | Loop (`Jog_Fwd_Loop`), for fleeing | `stop`, `walk`, `hurt`, `die` |
| `talk` | Loop (`Idle_Talking_Loop`): chatting with gestures | `stop`, `walk`, `run`, `hurt`, `die` |
| `work` | Loop (`Fixing_Kneeling`, its kneeling middle): kneeling to some task | `stop`, `walk`, `run`, `hurt`, `die` |
| `sit` | Loop (`Sitting_Idle_Loop`): seated; the seat is the game's stool or bench | `stand` (to `idle`), `talk` (to `sit_talk`), `walk`, `run`, `hurt`, `die` |
| `sit_talk` | Loop (`Sitting_Talking_Loop`): seated, talking with gestures | `stop` (to `sit`), `stand`, `walk`, `run`, `hurt`, `die` |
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
| `idle` | Loop | `walk`, `attack`, `hurt`, `die` |
| `walk` | Loop | `stop`, `attack`, `hurt`, `die` |
| `attack`, `hurt` | Once, then `idle` | None |
| `death` | Once, then stays | None |

Phase 2 foes (chr_042 to chr_058) add these sets. A second attack has an event named after its
state, which the game sends for the creature's `alt` attack (`src/defs.ts`):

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

The dragon (chr_050) is a quadruped:

| Set | For | States |
|---|---|---|
| `dragon` | the dragon | idle, walk, attack (`bite`), `claw` (`swipe`), `breath` (`breathe`), `tail` (`tail_sweep`), `slam`, take_off, fly, `strafe` (from fly), land, hurt, death, death_flying (`fall`) |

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

## Scripts

| Script | Runs in | Purpose |
|---|---|---|
| `character_pipeline.py` | Python | Reads `pipeline.toml` and runs each state's work |
| `character_data.py` | Both | Loads, validates, and merges the data files |
| `kit/` | Blender | Kit bodies, parts, motions, and cloth, one folder per body form ([The kit](#the-kit)) |
| `render_toon.py` | Blender | The toon shader and the weapon-hold angle |
| `render_guides.py` | Blender | Shared scene, camera, material, and shape helpers |
| `render_rigged.py` | Blender | Retargets animations and renders the frames |
| `foot_lock.py` | Blender | Foot locking and leg IK |
| `sword.py` | Blender | Combat sampling, the sword draw, and weapon fitting |
| `build_character.py` | Python | Runs a build for one or more characters, or a preview |
| `frame_cache.py` | Python | The finished-frame cache: what each cached unit depends on |
| `export_toon.py`, `export_rigged.py` | Python | Pixel reduction, sheet, and JSON |
| `sheet_pack.py` | Python | Trims and packs a sheet's frames (run by the export, or on existing sheets) |
| `sheet_variants.py` | Python | Writes a design's materials and colour variants into its built JSON |
| `preview_move.py`, `demo_states.py` | Python | Movement demo GIFs and the state machine demo |
| `state_machine.py` | Python | Reference state machine |
| `landscape_pipeline.py` | Python | Reads `landscape.toml` and runs each state's work |
| `landscape_data.py` | Both | Loads, validates, and resolves landscape assets |
| `kit/landscape/` | Blender | Landscape generators: rocks, grass, trees |
| `render_landscape.py` | Blender | Renders a landscape asset's variants and their shadows |
| `build_landscape.py` | Python | Runs a full build for one or more landscape assets, then packs atlases |
| `export_landscape.py` | Python | Landscape sprites, atlas packing, and contact sheets |

## Four-legged characters

A body with `form = "quadruped"` in `bodies.toml` (such as `wolf`) builds a four-legged kit
model and is animated by `scripts/kit/quadruped/motions.py` instead of the humanoid library. The spine
runs along the facing direction. Each leg has an upper, lower, meta (pastern or hock), and paw
segment, solved with two-bone IK so paws land where the motion puts them. Front elbows bend
back and rear knees bend forward, as in real animals.

Motions are generated, not retargeted. An animation set for a quadruped uses
`mode = "procedural"` for every animation, with one of these motions as its `action`:

| Motion | What it does |
|---|---|
| `idle` | Breathing, a slow look around, a lazy tail |
| `walk` | Four-beat walk, paws locked to the ground |
| `trot` | Two-beat diagonal trot, paws locked to the ground |
| `gallop` | Bounding gallop: both hind paws push off together, both fore paws land together, paws locked |
| `bound` | A hare's leaping run: a long, high flight after each hind push, landing on the fore paws; the body only lifts while every paw is off the ground, so the stride is not shortened |
| `hop` | A hare's walk: the same leap, small and slow |
| `spring` | A deer's bounding run: the same leap, long and low, with the body crouched a little so the long legs can reach fore and aft |
| `swim` | Paddling at the surface with the head up; the game draws it sunk to its waterline |
| `graze` | Head down to the grass (the neck angle is solved so the nose reaches it), nibbling, tail swishing |
| `bite` | Crouch, leap about 0.4 units forward with both fore paws reaching, snap, then step back |
| `butt` | Drop the head, lunge a short way, and toss the head up; for horned animals |
| `flinch` | Recoil from a hit, tail tucked |
| `collapse` | Buckle and fall onto one side, legs folded; terminal |
| `rear` | Rear up on the hind legs with the jaws open, pivoting about the hips, then crash down swiping both forepaws to the ground ahead (a bear's attack) |
| `pounce` | A cat's spring: sink low treading with the hind feet, leap up with the fore paws flung far ahead and the hind legs trailing, land biting, and gather. Plays in place: the game carries the body through the air |
| `charge` | The gallop with the head carried low and forward, tusks or horns first, and the tail up (a boar's charge; the game drives it in a straight line) |
| `tongue` | A toad's: rise on the forelegs, throw the head up and gape wide, snap shut. The game draws the tongue, which reaches further than the cell |
| `breathe` | A dragon's: rear the head back, then gape and sweep the jaws side to side; the game draws the fire |
| `strafe` | A dragon's in flight: the head thrust down and the jaws gaping, a pass of fire over the ground |
| `tail_sweep` | Pivot the hindquarters and swing a jointed tail round through half a circle |
| `slam` | Rear up on the hind legs with the wings half spread, then slam the forepaws down |
| `swipe` | A raised forepaw raked across in front |
| `take_off`, `fly`, `land`, `fall` | The avian flight motions on four legs: wings beating at `fly_height` with the legs drawn up, moving at `fly_speed`; `fall` drops it and rolls it onto its side |

**Dragons** (`kit/quadruped/dragon.py`). `dragon_wings` puts the avian kit's leather wings
(`leather_wing`, folded and beaten by `wing_rotations`) on top of the shoulders (`span` per
wing, `chord`, `finger`); the motions drive them through the pose's `wing_open`, `flap` and
`bend`. `whip_tail` builds ten jointed segments from the rump ending in a spade of bone
(`length`, `thickness`, `droop_deg`, `spade`), which the pose curls and swings (`tail_curl`,
`tail_swing`, `tail_wave`). `back_ridge` runs spines from the crown down the neck, back and
tail (put it after `whip_tail`); `belly_plates` lays plated bands under the barrel and down the
throat; `ember_throat` sets a glow (give its material bright warm bands) under the jaw and in
the nostrils. The dragon (`dragon`) is about nine metres long in a 512px frame (9.4 m), with
`camera_target_z` set high so its raised wings stay in the frame in flight. It imports the
avian kit's wing code, so editing `kit/avian/` does not by itself mark the dragon's cached
frames stale: build it with `--fresh` after changing the wing.

Motions are tuned on the wolf and scale with the body: distances (strides, paw lifts, the
bite's leap) by the leg length relative to the wolf's, and gait periods by its square root,
so a cat takes short, quick steps. A body can set `motion_scale` in `bodies.toml` to override
the factor. The gallop's rocking also shrinks on a long body with short legs (the otter,
the badger), whose front paws would otherwise lift off the ground. Each gait then shortens
its own stride until no planted leg is stretched past straight (the leg IK would clamp and
the paw would slide), which long straight-legged bodies such as horses and cattle need.

Locked paws slide backward at exactly the clip's speed by construction, so they stay planted
when the game moves the sprite (the wolf's walk drifts about 0.4px). `render.toml` has a
ready-made `beast` set with idle, walk, run (gallop), attack (bite), hurt, and death. For
animals that do not hunt: `grazer` (idle, walk, trot, run, graze, hurt, death), `horned`
(`grazer` plus a `butt` attack), `critter` (idle, walk, run, hurt, death), `hare` (as
`critter`, with `hop` as its walk and `bound` as its run), `deer` and `deer_horned` (`grazer`
and `horned` with `spring` as the run), and `swimmer` (`critter` plus `swim`, for the otter; the
game sends `swim` in deep water and `leave` on reaching land).

**Big animals' shape.** Body options for horses, cattle, donkeys, and deer (the defaults keep
the lean hunters' shapes):

| Option | Effect |
|---|---|
| `torso = "smooth"` | The body is one lofted barrel whose size eases from chest to waist to rump (`loft` in `body.py`), not three balls; `torso_width` (0.8) and `torso_depth` (1.15) shape its cross-section |
| `torso_square`, `torso_level`, `rump_end`, `torso_cap` | A boxy barrel, as a cow's: `torso_square` (2, oval) squares the sections toward a rounded rectangle, `torso_level = true` keeps the back one straight line with only the belly following the radius, `rump_end` (0.62) keeps the rump full to the tail end, and a low `torso_cap` (0.8) cuts the ends square |
| `neck_style = "tapered"` | One lofted neck, deep at the chest (`neck_base` x `neck_radius`, 1.7) narrowing to the head, flattened side to side (`neck_width`, 0.66) |
| `neck_tilt_deg` | How far the neck leans forward from upright (48): lower for a deer, higher for a cow |
| `head_style = "equine"`, `"bovine"`, `"cervine"` | A grazer's head: one lofted surface traced through a profile of sections from the back of the skull to the lips (`HEAD_PROFILES` in `body.py`): a horse's deep at the cheek and tapering to the muzzle, a cow's broad with a square muzzle, a deer's fine and pointed. The eyes, nostrils, pale muzzle, blaze, and a bridle's noseband are placed on it, and only the lower lip and chin are on the jaw. Without one, the head is a hunter's: a round skull and a tapering snout |
| `head_profile`, `head_square` | A body's own head profile: a list of `[t, half width, half depth, centre height]` in head radii, `t` from 0 at the back of the skull to 1 at the lips; and how squared its sections are (2 is round) |
| `head_pitch_deg` | The head's resting angle, nose down |
| `head_width`, `head_depth` | Scale the head and everything on it across and up (1.0): a cow's or draft horse's broad face |
| `spine_pitch_deg` | The back's resting slope (a hare's rump sits high) |
| `leg_style = "horse"` | Horse legs: no round shoulder or haunch balls; the upper arm and thigh taper into a muscled forearm or gaskin, and the front paw stands back under the elbow so the forearm, knee, and cannon are upright |
| `hock_back` | How far the hock sits behind the paw, as a share of the hind cannon (0.35); about 0.12 stands a horse's hind cannon nearly upright |
| `neck_lift` | Metres the neck's root is raised on the chest (0.05); a horse's (about 0.2) sets on high so the crest runs into the withers instead of meeting a hump |
| `swim_speed` | Metres per second for the `swim` motion |

A tapered neck is skinned (`Beast.bind_neck` in `body.py`, `Skin` in `kit/cloth.py`): its
base follows the chest and the rest hands over to the neck joint by halfway up, so lowering
the head bends the neck where it leaves the body, instead of levering the back of its base
up into a hump as one rigid piece would. Grazing points the face at the grass (100 degrees
below straight ahead) and lowers the neck as far as that needs, at most 80 degrees.

A smooth surface matters for the look: overlapping balls leave a small depth step at each
join, which the export draws as an interior line, so a chain of them reads as ribs.

Four-legged designs use their own parts. All take `material`:

| Part | What it builds | Other material fields and options |
|---|---|---|
| `beast_face` | Eyes and nose, with optional fangs | `eye`, `nose`, `teeth`; `bulge` (big round eyes standing up on the head with a horizontal pupil, a toad's: 1.0) |
| `beast_ears` | Pointed ears, upright unless tipped | `inner`; `length`, `width` (base width, 1.0; over 1 for a cat's broad triangles), `droop_deg` (forward), `spread_deg` (sideways) |
| `muzzle` | Paler muzzle, cheeks, and lower jaw | |
| `ruff` | Thick fur collar that widens the neck | `size` |
| `saddle` | Darker patch along the back | |
| `underbelly` | Paler chest and belly | |
| `beast_tail` | Tail, bushy or thin; on a smooth barrel it grows from a short dock set high on the rump | `tip`, `rings` (alternate bands); `style` (`"bushy"` or `"thin"`), `length`, `thickness`, `droop_deg`, `curl_deg` (bends it along its length, upward when positive, built as a chain of segments: a cat's raised tail) |
| `claws` | Claws on every paw | |
| `head_stripes` | Two bold stripes from the nose back over the eyes (a badger), or one blaze down the face | `style` (`"blaze"`), `width` |
| `hooves` | Hooves instead of paws, with optional feathering above them | `feather` |
| `socks` | Pale lower legs on chosen legs | `legs` (list of `front_l`, `front_r`, `rear_l`, `rear_r`), `height` |
| `mane` | Hair along the top of the neck, and a forelock | `forelock`; `style` (`"flat"`, `"brush"`, `"shag"`), `size` |
| `horns` | A pair of horns | `tip`; `style` (`"swept"` goats, `"curved"` cattle), `length`, `thickness` |
| `tusks` | A pair of tusks curving out of the sides of the mouth, outward, up and back (a boar) | `length`, `thickness` |
| `antlers` | Branching antlers with tines and a crown | `length`, `thickness`, `tines` |
| `snout` | A flat round snout disc with nostrils (a pig) | `size` |
| `fleece` | A thick lumpy fleece over the body, neck, and thighs | `size` |
| `spines` | A dome of spines over the back (a hedgehog) | `tip`; `length` |
| `back_stripes` | Two broad stripes from the head down the back (a skunk) | |
| `patches` | Irregular patches over the flanks (a cow); on a smooth barrel they are a thin shell on its surface, so they lie flat | `count`, `size`, `seed` |
| `riding_saddle` | Leather saddle over a saddle cloth, with a girth | `cloth`, `girth` |
| `bridle` | Noseband, headstrap, and cheek rings, with optional reins along the neck | `metal`, `rein` |
| `collar` | A collar round the neck with an optional bell | `bell`; `at` |

The body itself is built in `skin`, so `skin` is the main coat colour. Two optional
materials recolour parts of the body: `head` (the head, snout, and jaw, such as the badger's
white face) and `legs` (everything below the elbow and knee, such as the fox's black
stockings). A new animal is mostly
a new body in `bodies.toml`: leg lengths, spine height and length, and head and snout sizes.
A bear is a heavier, shorter-legged body; a fox is a smaller wolf. Each body form (biped,
quadruped, avian, arachnid, serpent, floater) has its own parts and motions, and validation refuses parts or
motions from another form.

## Birds

A body with `form = "avian"` (`hen`, `seagull`, `skylark`, `duck`) builds an egg-shaped body
with a neck and head in front, a tail fan behind, two wings, and two legs, animated by
`scripts/kit/avian/motions.py`. Each wing has a shoulder and a hand: folded, the arm points
back along the body's side and the hand's pivot is scaled short so the wing lies against the
body; spread, they beat about the forward axis. Each leg is a feathered upper segment, a
bare tarsus, and four toes, solved with two-bone IK with the joint pointing back.

Body fields: `body_height`, `body_length`, `body_width`, `body_depth` (half sizes), `hip_y`,
`hip_drop`, `leg_upper`, `leg_lower`, `leg_radius`, `foot_length`, `leg_spread`,
`neck_length`, `neck_radius`, `neck_tilt_deg`, `head_radius`, `beak_length`, `beak_radius`,
`wing_length` (one wing), `wing_chord`, `tail_length`, `tail_width`, `tail_angle_deg`,
`fly_height`, `fly_speed`, and optionally `webbed` and `waddle_deg`. Flying birds set
`camera_target_z` near 0.5 so the frame holds the flight height. Optional materials recolour
the body: `head`, `wing`, `wingtip`, `tail`, and `legs`.

| Motion | What it does |
|---|---|
| `idle` | Breathing, quick glances, a tail flick |
| `walk` | Two-footed walk with locked feet, a bobbing head, and a waddle for wide birds |
| `run` | Hurried run with the wings half open and beating |
| `peck` | Tip forward and peck the ground twice (the neck angle is solved to reach it) |
| `take_off` | Crouch, open the wings, and beat up to `fly_height`; plays in place |
| `fly` | Wing beats at `fly_height` with legs tucked; moves at `fly_speed` |
| `land` | Glide down with the wings braking, touch down, fold the wings |
| `flinch` | Recoil with a startled flutter |
| `collapse` | Fall onto one side; terminal |
| `fall` | Shot down in flight: tumble to the ground; terminal |

| `swim` | Floating and paddling at `swim_speed`, feet kicking below; the game sinks it to its waterline |
| `hover` | Wing beats in place at `fly_height`, the body hanging nearly upright, bobbing and lurching a little (a bat's idle) |
| `bite_air` | At flying height: lunge forward and down with the head, and fall back |
| `flinch_air` | At flying height: jolted back and up, the wings flailing |
| `bite` | On the ground: draw the neck back, then strike forward and down (a wyvern) |
| `sting` | On the ground: a whip tail swept round one side and lashed forward, the sting arching over at its end |
| `swoop` | From flying height: dive with the talons thrown forward, rake, and climb back; plays in place (the game carries the body along) |

**Leather wings and whip tails** (bats and wyverns). `wing_style = "leather"` builds each wing
as a thin membrane (`prism` in `body.py`) between the arm and three long finger bones, its
trailing edge scalloped between the tips, with a thumb claw at the wrist; it folds and beats
like a feathered wing. The bones take the optional `finger` material (else `wingtip`, else
`wing`). `tail_style = "none"` leaves off the tail fan; `tail_style = "whip"` builds a tail of
`tail_segments` (8) jointed pivots tapering from `tail_radius` over `tail_length`, which the
motions curl and swing a few degrees at every joint. A neck over four radii long is built of
enough balls to read as one column. The cave bat (`cave_bat`) is a fist-sized body on a metre of
wing; the wyvern (`wyvern`) is about five metres long and uses a 384px frame (7 m across) so it
fits side-on with its wings spread.

Sets: `bird` (idle, walk, run, peck, take_off, fly, land, hurt, death, death_flying; a bird
killed in flight uses `death_flying`), `waterbird` (`bird` plus `swim`, for the duck), and
`fowl` (the ground-only part, for the hen).

| Part | What it builds | Other material fields and options |
|---|---|---|
| `bird_face` | Eyes | `eye` |
| `beak` | Beak | `spot`; `style` (`"pointed"`, `"hooked"`, `"bill"`) |
| `comb` | Comb on the crown and wattles under the beak | `wattle`; `size` |
| `crest` | A short raised crest | `length` |
| `breast` | Paler or brighter breast and belly | |
| `neck_ring` | A ring round the neck (a mallard) | `at` |
| `wing_bar` | A band across each wing (a speculum, a white trailing edge) | |
| `bat_ears` | Big upright ears with a paler inner face | `inner`; `length`, `spread` |
| `nose_leaf` | A pug snout with an upturned leaf over the nostrils | |
| `fangs` | Two pale fangs below the snout | `length` |
| `horns` | A pair of horns swept back from the crown | `tip`; `length` |
| `spines` | A row of spines down the neck, the back, and a whip tail | `size` |
| `tail_sting` | A venom bulb and a barbed sting at the end of a whip tail | `barb`; `size` |

## Eight-legged characters

A body with `form = "arachnid"` (such as `giant_spider`) builds a cephalothorax with an
abdomen on a pivot, fangs, palps, and eight legs, animated by `scripts/kit/arachnid/motions.py`. The
legs spread out from the body at fixed angles per pair. Each leg's femur and tibia are solved
with two-bone IK whose knee is pulled up and outward, so the knees ride high above the body;
the tarsus then reaches the foot tip. The front and back pairs are longer
(`outer_leg_scale`), and `foot_reach` sets how far the feet stand from the body.

Its motions, all `mode = "procedural"`; the `spider` set in `render.toml` uses them all:

| Motion | What it does |
|---|---|
| `idle` | A slow sway, twitching palps, a breathing abdomen |
| `walk` | Alternating tetrapod gait (L1 R2 L3 R4, then the others), feet locked |
| `scuttle` | A faster walk |
| `bite` | Rear up with the front legs raised high, then strike down with the fangs open |
| `flinch` | Recoil from a hit |
| `collapse` | Sink to the ground with the legs curling in under the body; terminal |
| `sting` | A scorpion's: brace, draw the tail back, and whip it forward over the head (swings the `stinger` joint a `stinger_tail` makes) |

Motions are tuned on the giant spider and scale with the body as the quadrupeds' do:
distances by its femur plus tibia relative to the giant spider's, periods by the square root,
or `motion_scale` in `bodies.toml`. `cave_spider` is half its size and `brood_mother` half as
big again (in a 192px frame).

Arachnid parts:

| Part | What it builds | Other options |
|---|---|---|
| `spider_eyes` | Two large front eyes and six smaller ones | |
| `fangs` | Curved fang tips on the chelicerae | |
| `abdomen_pattern` | Markings on the abdomen | `style` (`"chevrons"`, `"spots"`, or `"hourglass"`) |
| `leg_bands` | Paler rings at the leg joints | |
| `bristles` | Coarse hairs on the abdomen and femurs | |
| `pincers` | A scorpion's pincers on the pedipalps: a forearm reaching forward and a heavy claw of two fingers | `claw`; `size` |
| `stinger_tail` | Six segments arching from the end of the abdomen up and forward over the back, a venom bulb, and a curved sting, on its own `stinger` joint | `sting`; `size` |

A body with `abdomen_style = "segmented"` (the giant scorpion) builds a long flat abdomen of six
overlapping plates instead of the spider's round one.

## Snakes

A body with `form = "serpent"` (`adder`) builds one smooth tapered tube along a spine of
`segments` pivots (14), a broad rigid head on a pivot of its own at the front, a jaw that
opens, and a tongue that flicks out (its pivot scaled up from nothing). The pivots are not a
chain: `scripts/kit/serpent/motions.py` lays the spine along a curve each frame, a dense
polyline of (x, y, h) from the head back (h is the height above lying flat), resampled by arc
length so the body never stretches, and sets each pivot on it with its top turned up (or rolled
over, in death). The tube and every marking on it are skinned to the pivots (`kit.cloth.Skin`,
each vertex shared between the two pivots either side of it), so it bends smoothly rather than
reading as a string of beads. Markings are thin lofted strips over the tube
(`Serpent.loft`), each covering a stretch of the spine and a band of angles round it.

Body fields: `length` (nose to tail tip), `radius` (the thickest part), `head_radius`,
`coil_radius` (the open middle of the resting coil), and optionally `segments`, `neck` (its
radius as a share of `radius`, 0.62) and `tail` (the share of the body that tapers, 0.28).
Optional material `head` colours the head apart from the body (`skin`).

| Motion | What it does |
|---|---|
| `idle` | Coiled in a flat spiral (outer turn sized to the body's length), the head resting on the coils, breathing, the tongue flicking twice |
| `slither` | A lateral sine wave travelling back down the body at one wavelength a cycle; every point follows the same track over the ground, so the clip moves at the wave's speed and nothing slides |
| `strike` | From the coil: rear the front third up into an S with the head drawn back, lunge forward past the coil's front with the jaws wide, and draw back into the coil (the coil feeds out and back as the neck reaches) |
| `flinch` | The head and neck jerk back and up, jaws open |
| `collapse` | Writhe out of the coil onto the ground and roll belly up, tail first; terminal |

Every distance is a share of the body's length or radius, so the motions suit any size. The
`serpent` set in `render.toml` has idle, walk and run (both `slither`; the game plays the run
faster), attack (`strike`), hurt and death.

| Part | What it builds | Other material fields and options |
|---|---|---|
| `serpent_face` | Eyes high on the head with slit pupils, under a jutting brow scale | `eye`, `pupil` (default `ink`) |
| `tongue` | A forked tongue on the tongue pivot | `length` (head radii, 1.8) |
| `back_pattern` | Markings down the back: a zigzag (with a dark V on the crown), bands round the body, or a row of blotches | `head_mark`; `style` (`"zigzag"`, `"bands"`, `"blotches"`), `waves`, `width_deg`, `swing_deg` (zigzag), `head_v` (true), `count`, `width` |
| `belly` | Pale belly scales along the underside | `width_deg` (72, either side of straight down) |
| `rattle` | Horny rings at the tail tip | `size`, `rings` |
| `hood` | A cobra's hood spread from the neck | `size` |

An adder is about 40 pixels long stretched out and 16 across coiled; its body radius is set a
little over life (0.036 m) so the zigzag reads.

## Floating lights

A body with `form = "floater"` (`wisp`) is a light with no body at all: a core ball in `skin`
on the `body` pivot, held `float_height` above the ground point, and `motes` small balls (in
`mote`, else `skin`) on pivots of their own that `scripts/kit/floater/motions.py` swings round
it. Give the core four hand-set bands from pale to white, so its lit side reads as light, and
set `ink` (the outline) to a dark shade of the same hue rather than black; the game draws a
halo over it and lights the ground about it at night. Set `camera_target_z` near the float
height so the frame centres on the light.

Body fields: `float_height`, `core_radius`, `motes` (5), `mote_radius` (a share of the core's,
0.22), `orbit` (the motes' distance in core radii, 1.9), and `drift_speed` (metres a second).

| Motion | What it does |
|---|---|
| `idle` | Bobbing gently, the motes circling on a tilted orbit |
| `drift` | Moving along at `drift_speed`, the motes streaming behind |
| `flare` | Swelling to nearly twice its size with the motes flung wide, then shrinking back (the `wisp` set's attack and cast) |
| `flicker` | Shrinking and jittering from a blow |
| `fade` | Guttering out: the core shrinks to a spark and sinks, the motes drawn in; terminal |

The one part, `trail`, adds a few motes behind and below the core, smaller as they go
(`count`, 3).

**Foot slip** for every moving clip is measured in Blender on the solved poses and printed
by the build (`SLIP walk: ... px per frame`); procedural gaits measure 0. The image-based
`DRIFT` estimate tracks boot soles, so it runs only for two-legged characters.

## Landscape assets

Landscape assets are the props the game places on its maps (trees, rocks, grass, waterside
plants, and the waterfront kit for docks and bridges) and the ground swatches it paints the
ground from (grass, forest floor, dirt, sand, cobbles, mud). Map
files in `../maps/` name ground materials, which the game maps to swatch ids in
`src/mapdata.ts` (`GROUND_SWATCHES`); a new ground swatch needs an entry there. They share the
characters' look (`data/look.toml`) and pixel scale (54.468 pixels per metre), but each is
built by a generator from parameters rather than from kit parts. The full plan, including
water and buildings, is the landscape design doc; phases 1 to 7 (props, ground, maps, water,
structures, interiors, mountains) are done. Water itself is painted by the game from palette ramps (`shallow_water`, `water`,
`deep_water`, `foam`, `swamp_water`), not built into a swatch.

```text
design -> build -> done          (data/landscape.toml, as for characters)
```

```bash
.venv/bin/python scripts/landscape_pipeline.py status
.venv/bin/python scripts/landscape_pipeline.py run              # build what is in design/build
.venv/bin/python scripts/landscape_pipeline.py run --rebuild    # rebuild everything
.venv/bin/python scripts/build_landscape.py prp_004             # build one, outside the pipeline
.venv/bin/python scripts/landscape_data.py show prp_004         # the resolved config
cp output/landscape/final/* ../public/assets/landscape/         # give the game the atlases
```

**An entry** in `landscape.toml` has a `name`, `state`, `prompt`, `atlas` (the sheet it packs
into), and optionally `seeds` and `yaws` (defaults in `[defaults]`). IDs are `prp_` for props
and `gnd_` for ground swatches, with `str_` reserved for structures.

**A design** (`data/landscape/designs/<id>.toml`) names a `generator`, maps the generator's
material roles to palette materials, and sets parameters. A parameter is a number or a
`[low, high]` range that each seed picks from (whole-number ranges pick whole numbers):

```toml
generator = "broadleaf_tree"
collision_radius = 0.35   # metres that block movement; leave out for none
fade_behind = true        # see-through when a character is behind it

[materials]               # role = palette material
bark = "oak_bark"
leaves = "oak_leaves"

[params]
height = [5.8, 7.0]
crown_radius = [3.0, 3.5]
```

Other design fields: `collision_box = [x, y]` (metres at yaw 0) to block with a box instead
of a radius; `[structure]` with `footprint = [cells along x, cells along y]` (and `inset`,
how far inside it the collision box stops) for buildings and mountains, which the game
draws in depth slices, with door points recorded by the generator; `[options]` for text and
list settings a generator reads (which wall a door is on, the roof kind); `[states.<name>]`
tables of parameter overrides, each rendered as its own variant of every seed and yaw, with
`blocks_movement = false` for a state that lets bodies through and `default_state`;
`decor = true` for small things painted into the ground (no collision,
drawn under characters), `deck = true` for a dock or bridge floor (painted into the ground
under decoration, and walked on; the map compiler lays one per metre), `outline = false` to skip the outline (for one-pixel grass blades),
and `outline_depth_m` to change the depth step that draws interior lines.

**Generators** (`scripts/kit/landscape/`): `grass_tuft` (role `blade`), `rock` (`stone`,
`moss`; fieldstones to boulders, with moss on upward faces), `broadleaf_tree` (`bark`,
`leaves`), `conifer` (`bark`, `needles`; option `form`: `tiers`, the default, stacks drooping
tiers for spruce, fir and larch, with `fringe` hanging branchlets from each tier's edge,
`spikes_per_m` for how many boughs to a tier and `sway` to set the tiers a little off the
trunk; `pine` makes a Scots pine, a tall bare kinked trunk under crooked boughs that each end
in a flat pad of needles: `crown_from`, `boughs`, `pad_radius`, `lean`), `reeds` (`stem`, `head`; `heads > 0` adds cattail
heads), `lily_pads` (`pad`, `flower`), `snag` (`bark`; a dead tree), `bush` (`leaves`,
`bark`; bushes and low shrubs), `fern` (`frond`), `flowers` (`stem`, `head`), the woodland
kit in `woodland.py` (its docstring lists each generator's parameters and optional roles):
`tree` (`bark`, `leaves`, optional `mark` for birch bark and `fruit` for berries or blossom;
option `crown` round/cone/column/vase/spread/weeping/bare, `stems` for clumps and coppice;
weeping hangs `whips`, thin curved strands of leaves `whip_radius` thick, down to `hang_to`),
`dead_conifer`, `broken_trunk`, `stump` (`bark`, `cut`, `moss`), `sapling_clump` (several
young `tree`s or conifers), `log` (`bark`, `cut`, `moss`, `earth` for an uprooted root plate,
`leaves` for dead leaves; from a short log to a whole fallen tree with `taper`,
`branch_spread`, `branch_levels` and `leaf_clumps`; lies along x, so give it a `collision_box`;
the map scatter keeps other solid props clear along a box longer than 2.5 m), `deadfall` (fallen branches and sticks),
`canes` (bramble, wild rose) and `shrub` (option `form` mound/vase/spread), the small-plant
kit in `plants.py` (again, its docstring lists roles): `seed_grass`, `rosette` (flat leaves
with short flower heads or tall flower spikes), `leafy_stems`, `umbels`, `mat` (low leafy
carpets, on land or floating), `plume_reeds`, `iris`, `horsetail`, `arrowhead` and
`toadstools`, and the waterfront kit:
`deck_section` (`plank`, `beam`), `railing` and `piling` (`timber`), and for stone bridges
`stone_deck` (`stone`, `stone_alt`, `mortar`, `trim`), `parapet` and `bridge_pier` (`stone`,
`stone_alt`, `trim`). Waterfront pieces are one metre long along x, centred on the ground
point. Dock pieces (prp_011 to prp_013) are rendered at yaws 0 (along the game's x) and 90
(along its y); bridge pieces (prp_149 to prp_153: timber deck and railing, stone deck,
parapet and end pier) every 15 degrees, so a bridge follows its road at any angle. The map
compiler picks the variant by yaw (a sheet's yaw turns the other way from a game angle).

**Foraged plants: the `picked` state.** Every shrub, tree, piece of dead wood and standing plant (dock,
nettles, foxglove, reeds: anything that is not ground decoration) the game lets the player
forage (`PLANTS` in the game's `src/forage.ts`) has two states,
`default_state = "grown"` and `[states.picked]`, which the game swaps in while it is picked
over. A state is the same seed with a few parameters changed, so the plant stays the same
plant and only the harvest goes. What the woodland kit (and `broadleaf_tree`, `conifer`,
`snag`) offers for it:

| Parameter | What it does | Picked |
|---|---|---|
| `fruit` | berries, blossom, catkins, keys or nuts on the crown (role `fruit`) | `fruit = 0` |
| `strip` | share of the leaf clumps picked off, 0 to 1 (`shrub`, `canes`) | 0.2 to 0.5 |
| `scars`, `scar_from`, `scar_to` | pale blazes where bark was peeled or a tap cut, round the trunk (role `scar`: `stripped_wood`, `resin_wood` on conifers, `birch_scar` on birches); `scar_band = 1` peels a band right round instead | `scars = 3` |
| `bare_tiers` | a conifer's lowest tiers stripped of needles | 1 or 2 |
| `fungi`, `fungus_size` | bracket fungi on dead wood, stacked shelves on a trunk's sides or a log's flanks (role `fungus`: `fungus_sulphur`, `_cream`, `_tan`, `_honey`) | `fungi = 0` |
| `drop_<role>` | any generator: leaves that role's parts out, all else where it was (`drop_head` takes flowers, seed heads or cattails; `drop_spike` a stalk's bells) | `drop_head = 1` |
| `strip` (`rosette`), `topped` (`leafy_stems`) | a share of a rosette's leaves picked off; a share cut off the top of each stem (nettle tops) | 0.3 to 0.45; 0.35 |

Scars, fungi and stripping draw from a random stream of their own (`side_rng`), so adding or
removing them moves nothing else in the model. The map compiler places only default-state
variants (`baseVariants` in `src/landscape.ts`); the build orders variants seed, yaw, state
with the default first, so giving an asset states does not reshuffle the maps. A new
forageable plant wants the same: a `[states.grown]`, a `[states.picked]` that takes away what
is gathered, and a sentence on it in its prompt.

The lair kit (`lair.py`, its docstring lists roles and parameters): `pillar` (a squared
column of block courses on a stepped base, whole or snapped off with fallen blocks, soot
climbing it), `hoard` (a low heap of coin with cups, plate, gems, a crown and chests sunk in
it) and `bones` (scattered livestock bones, some scorched: a horned skull, a rib cage, long
bones; animal bones only).

Structure and interior generators (`structures.py`): `building` (roles `wall`, `frame`,
`stone`, `roof`, `door`, `window`, `wood`, `mortar`, `masonry`, `chimney`; options `kit`
timber/masonry/mixed, `masonry` rubble/ashlar/brick, `cladding` daub/boards, `roof`
gable/hip, `roof_kind` thatch/shingle/slate, `ridge`, `chimney`, `chimney_style`,
`plinth_style`, `doors`, `dressing`; parameter `door_width`). Shop fronts: `signs` (a board
hung flat before the wall with a trade emblem: tankard, anvil, sack, shirt, bottle, star,
basin, loaf, fish, shield, swords, cleaver, herb, bow, coin, boat, hide; `EMBLEMS` in `structures.py`), `counters` (a window whose lower shutter
is let down as a shelf of `wares`, the upper propped out), `awnings` (striped, on poles), and
`dressing` types firewood, barrel, crates, sacks, anvil, pole (a barber's), bench, hull (a boat on
the stocks), timber (a seasoning stack) and hides (a tanner's drying frame); counter `wares` include
meat and herbs. Shops
map the roles `sign`, `emblem`, `emblem_alt`, `metal`, `cloth`/`cloth_alt`, `goods`/`goods_alt`,
`sack` and `pole`/`pole_alt`. A tower is a square masonry building of three or four storeys
under a hip roof. The town buildings (str_012 to str_040: shacks, cottages, townhouses,
towers, inns and shops) pack into the `town` atlas. Buildings are made of their real pieces, not
flat boxes: stones and bricks in courses over a mortar core, boards, plank doors and
shutters, shingles and slates in courses with a shadow line (`roof_line`) under each, and
thatch in ragged courses with a block-cut ridge. Each piece is tilted a little so the toon
bands break it up, and about a quarter take an optional `<role>_alt` material (masonry_alt,
roof_alt, ...), which falls back to the role's own material when a design leaves it out.
Chimney flues are recorded as `structure.chimneys` ([x, y, height] at yaw 0), where the game
draws its smoke;
`mountain` (`rock` with a snow slot, `scree`, `cave`; option `cave`; it records each peak's
foot as a circle, which the game blocks with and sorts by, since a cone is not a box), `wall_section`
(`wall`, `frame`; option `kind` plaster/stone/rock), `furniture` (`wood`, `cloth`, `stone`,
`metal`, `fire`, `cave`; option `kind` table/bench/stool/bed/chest/hearth/shelf/barrel/crate),
`fence`, `gate` (parameter `open_deg`, set per state), `well`, `milestone` and `signpost` (a
fingerpost: `arms` pointed boards at `arm_<k>` degrees about the post; rendered every 15
degrees so a map's `yaw` aims it, prp_156). Buildings face
+x at yaw 0; render them at yaws 0, 270 and 315 so the front faces south-east, south-west, or
straight south (the game turns the footprint 45 degrees for that one). Floors for
interiors: `plank_floor` and `flag_floor`, which lay their boards and slabs in courses that
repeat exactly with the swatch. Each reads its parameters from the design; the
docstrings and the existing designs show them. A new generator is a function tagged
`@generator("name")` in any file of that folder, adding geometry through `Model`
(`segment`, `blob`, or raw bmesh per role).

Ground generators: `grass_ground` (`grass`), `forest_floor` (`moss`, `litter`, `twig`),
`dirt_ground` (`dirt`, `pebble`), `sand_ground` (`sand`, `pebble`), and `cobble_ground`
(`mortar`, `stone`; stones on a jittered grid). Their densities are
per square metre.

**The palette** (`data/landscape/palette.toml`) holds every landscape material as four toon
bands (or one colour to expand), with its grain. Ground materials have no grain, because grain
noise does not repeat and would show seams.

**Ground swatches** (`gnd_`, atlas `ground`) are one image each, `swatch_size` pixels
(512 x 256) that tile in screen space; `seeds` and `yaws` do not apply. The generator builds
one lattice cell: the patch of ground whose image repeats every 512 x 256 pixels (about
9.4 m square, turned 45 degrees). It places everything with `model.at(u, v)` and raises the
ground with `model.waves(...)`, a height made of whole-number frequencies so the ground meets
its own copies. The renderer surrounds the cell with eight copies, so anything crossing the
edge, and the shadows, continue across it. Each swatch pixel stores its material slot and toon
band (red = slot x 4 + band), not a colour: the game colours it from the palette, shifts bands
for hill shading, and swaps ramps (wet sand is the sand swatch with the `wet_sand` ramp). The
review sheet shows the swatch repeated 3 x 2, so seams would show.

**How a build works.** For each seed, Blender builds the model, and for each yaw it sizes an
orthographic frame to fit the model and its shadow at the shared pixel scale, with the frame
edges a whole number of pixels from the ground point. It renders the model's toon, depth, and
light passes (as for characters) and a second render of the model's shadow on a ground plane
with the model hidden. The export reduces them by the same pixel vote as characters
(`export_toon.reduce_passes`), turns the shadow into a one-colour sprite, crops both, and
writes `output/landscape/assets/<id>/`. Then every built asset is packed into its atlas.

**The game files** (`final/`): `index.json` lists the atlases, the ground file, and the shadow
opacity; `ground.json` lists the swatches (`gnd_###.png`) with their slots, every palette
ramp, and the light direction in game coordinates; each
`<atlas>.json` lists its assets with `decor`, `collision_radius`, `fade_behind`, and
`variants`, each a rectangle in the atlas with an `anchor` (the ground point) and an optional
`shadow` rectangle with its own anchor. The game paints decoration and all shadows into the
ground once, and draws the other props sorted with the characters.

Timing: about 3 seconds per variant or swatch; everything builds in about a minute.

`Model` collects plain vertex and face lists and makes each role's mesh once at the end. Do not
add shapes with bmesh operators on one growing mesh: each call costs time in proportion to the
whole mesh, and a swatch of thousands of clumps took minutes instead of seconds.

## Known limits and pitfalls

- **Kit limits:** kit models have simple shapes and the listed parts. Draw and sheathe need a
  weapon worn in a scabbard (`belt_sword`).
- **Cloth is skinned, not simulated:** it follows the body pose with no momentum, apart from
  the cloak's small sway, and it does not collide with itself or the ground. In a sitting or
  falling pose a long robe can spread into a wide disc.
- **Held weapons** stand upright only in `armed` poses. In an unarmed idle the hand hangs
  and the weapon points forward.
- **Explorer shortcuts:** sheathing is the draw played backward. Armed walking and running
  reuse the guard's sword arm.
- **Short characters:** they appear small in the 128px cell because all characters share
  one scale. The goblin is about 64px tall, and the wolf about 64px long.
- **Small birds are tiny:** at the shared scale a skylark is about 6px long and a hen about
  20px. Flying birds use the frame's upper part, so their ground point sits low in the cell.
- **Quadruped motion is procedural:** only the motions above exist, and they share one
  style. A new kind of movement, such as a pounce or a howl, is a new `motion_<name>`
  method in that form's `motions.py`; validation finds it there.
- **Shadow colours:** each material's darker bands shift a little toward blue, the short way
  round the colour wheel (warm colours shift toward red). Builds made before November 2026
  shifted warm colours toward yellow, so rebuilding an older kit character changes its
  shadow colours slightly.

## Folder map

| Path | Purpose |
|---|---|
| `data/` | Pipelines, designs, bodies, render settings, and the shared look |
| `data/landscape/` | Landscape designs and palette |
| `scripts/` | All pipeline, render, animation, and export code |
| `scripts/kit/` | Kit bodies, parts, and motions, one folder per body form |
| `assets/quaternius_ual1/` | Animation library (CC0) and its license |
| `output/characters/final/` | Sheet PNG and JSON files for the game |
| `output/characters/review/<id>_<name>/` | GIFs for checking each build, flat, named like the sheet |
| `output/characters/cache/<id>_<name>/` | Finished frames kept between builds (safe to delete) |
| `output/characters/preview/<id>_<name>/` | GIFs from preview builds (safe to delete) |
| `output/landscape/assets/<id>/` | Each landscape asset's sprites, kept so atlases can be repacked |
| `output/landscape/final/` | Landscape atlases, their JSON, and `index.json`, for the game |
| `output/landscape/review/<id>.png` | Contact sheet for checking a landscape build |
