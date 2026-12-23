# Sprites

This folder makes the game's isometric pixel art, locally on the CPU with no AI image models:
characters as sprite sheets with JSON, built from a parts kit in Blender and animated from the
Quaternius library or procedural motions, and landscape assets (trees, rocks, plants, buildings,
ground swatches) as atlases from parametric generators. Both share one camera, light and outline
(`data/look.toml`).

Read this file before working in `sprite_generator/`. The reference is split by topic:

| Doc | Covers |
|---|---|
| [docs/kit.md](docs/kit.md) | the kit's layout, writing parts and forms, the biped parts, cloth |
| [docs/forms.md](docs/forms.md) | quadrupeds (and dragons), birds, arachnids, snakes, floaters, lurkers: bodies, motions, parts |
| [docs/animations.md](docs/animations.md) | animation sets, modes, state machines, and the sheet JSON the game reads |
| [docs/landscape.md](docs/landscape.md) | the landscape pipeline: entries, designs, generators, picked states, palette, swatches |

## Key facts

- **Run every command from this folder** with its own venv, `.venv/bin/python` (rebuild it with
  `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt`).
- **Blender** is `~/bin/blender-5.2.3-linux-x64/blender` (not on `PATH`; `BLENDER=...` to use
  another).
- **Pipelines**: `data/pipeline.toml` lists every character and its state
  (`scripts/character_pipeline.py run`); `data/landscape.toml` every landscape asset
  (`scripts/landscape_pipeline.py run`).
- **Giving the game the files**: copy the PNG and JSON from `output/characters/final/` to
  `../public/assets/characters/`, and `output/landscape/final/*` to `../public/assets/landscape/`.
  Nothing else goes to the game; `output/characters/review/<id>_<name>/` (GIFs) can be deleted any
  time.
- **No concept art.** A look is written as a `prompt`, turned into a kit design
  (`data/designs/<id>.toml`) and built straight away.
- **Timing**: about 30 s for a simple character's first build, about 25 minutes for the Explorer
  (16 gear layers, about 25,000 renders). The frame cache makes rebuilds render only what changed: a
  minute or two for one edited clip or layer, seconds for an unchanged character. Blender runs in
  parallel processes (`SPRITE_JOBS`); export uses every core.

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
[docs/kit.md](docs/kit.md)); anything else needs a new part first. `animations` is a separate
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
so one shape serves several items. A character whose headgear is a layer keeps its hair in a
layer too (the Explorer's `hair`), never in the base: the game draws the hair only when no
headgear is worn, so hair never pokes through a hat.

**People for hire** (`chr_070` to `chr_074`: a lean woman, a youth, an old man, a big man, a sturdy
older woman) extend the Explorer's design, each on a body of its own (`adventurer_*` in
`bodies.toml`) with its own hair, beard, tunic length and pack. They keep the Explorer's animation
set, material names and gear layers, which the game relies on: it dresses anyone who can join the
party from the same item definitions. So a new gear layer in `chr_001.toml` reaches them all (build
them too), and another person for hire is another such design, a `SHEETS` and a `DEFS` entry
(`companion`, in `src/data/creatures.ts`), and a build in `src/data/hirelings.ts`. The youth
leaves out the `cape`.

**Townsfolk at work** (`chr_075` to `chr_078`: the labourer, farmer, lad and village maid) are what the game
draws a townsperson from while they work for the player's company. Each `extends` a townsperson's design
(so a change to that one reaches both: build both), colour variants and all, so they look the same. They
differ in their animation set, `villager_armed`, and in what is held in the hand as gear layers, which
`gear_of` takes from the Explorer. Armour has no layer: it isn't drawn on them. Another is such a
design, a `SHEETS` and a `DEFS` entry (`companion`), and an entry in `ARMED` (`src/data/company.ts`).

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

Gear layers merge by name: a child's `[[layers]]` replaces the base's of that name or is added, and
`remove_layers` drops some. `gear_of = { design = "chr_001", layers = ["sword", "rod"] }` brings in another
design's layers, with the materials they need that this one hasn't. Plain fields such as `body` replace the base's. A shared base that is not itself a character
can live in `data/designs/` under any name, such as `goblin_base.toml`. Add `draft = true` to
hold a design back from the build while it is unfinished.

Choose or add the `animation_set` in `render.toml` (see
[docs/animations.md](docs/animations.md)). Held weapons stand upright in `armed`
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

**Only new layers.** Changing the kit's code makes every cached frame stale, so a whole build of the
Explorer after adding a part takes hours. `--add-layers pickaxe,hammer` renders just those layers (every
clip and direction) and adds their files beside the sheets in `final/`, whose own frames it leaves alone. Use it
for a new layer when the clips and poses are as the sheet has them, and check one preview against the sheet first.

**Previews.** For checking a change quickly, `--clips`, `--directions` and `--layers` (any of
them) build only the review GIFs for those clips, directions and layers, into
`output/characters/preview/<sheet name>/` (or `--out`), and leave the sheets alone:

```bash
.venv/bin/python scripts/build_character.py chr_001 --clips walk,swing --directions s,e --layers none
.venv/bin/python scripts/build_character.py chr_001 --clips idle,swing --layers helm,round_shield
```

`--layers none` shows the base alone. A preview's frames go into the cache, so the full
build afterwards renders only what the preview did not.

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

**Foot slip** for every moving clip is measured in Blender on the solved poses and printed by the
build (`SLIP walk: ... px per frame`); procedural gaits measure 0. The image-based `DRIFT` estimate
tracks boot soles, so it runs only for two-legged characters.

## Data files

| File | Holds |
|---|---|
| `data/pipeline.toml` | Every character: name, state, prompt, requested animations, sprite sheet name, animation set |
| `data/designs/<name>.toml` | A kit model's body, materials, and parts, optionally extending another design |
| `data/bodies.toml` | Body measurements: leg, arm, torso, head, and foot sizes, plus camera height |
| `data/render.toml` | Shared character settings, listed below |
| `data/look.toml` | The look shared with the landscape: camera angle, light, toon bands, outline, material grain |
| `data/landscape.toml`, `data/landscape/` | Landscape assets, their designs, and their palette ([docs/landscape.md](docs/landscape.md)) |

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

## Scripts

| Script | Runs in | Purpose |
|---|---|---|
| `character_pipeline.py` | Python | Reads `pipeline.toml` and runs each state's work |
| `character_data.py` | Both | Loads, validates, and merges the data files |
| `kit/` | Blender | Kit bodies, parts, motions, and cloth, one folder per body form ([docs/kit.md](docs/kit.md)) |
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
