# Body forms

Back to [README](../README.md). The shared kit and the biped parts are in [kit.md](kit.md).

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
| `gallop` | Bounding gallop: both hind paws push off together, both fore paws land together, paws locked. A body with `gallop = "rotary"` (both horses and the donkey) gallops as a horse does instead: four beats, each hoof landing on its own more than a frame after the last, one moment of flight a stride (at phase 0.5, where the rider sheet's `bob` peaks), the back nearly level, so a rider sits it; the body runs lower and each paw is down for less of the stride, so the straight legs reach far out fore and aft (about 2.7 m a stride; the rider's `ride_run` seat is set 0.08 m lower to match) |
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
| `spin` | Crouch and coil for half the clip, the body wound back and a jointed tail drawn round the flank, then turn full circle on the spot with the tail flung out |
| `slam` | Rear up on the hind legs with the wings half spread, then slam the forepaws down |
| `swipe` | Draw a forepaw up beside the head, lunge, and strike out ahead of the body with it, raking down and across |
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
| `beast_tail` | Tail, bushy or thin; on a smooth barrel it grows from a short dock set high on the rump | `tip`, `rings` (alternate bands), `root` (a paddle's furred root); `style` (`"bushy"`, `"thin"`, or `"paddle"`: a beaver's broad flat blade, `width` its half width, which no motion waves: it is held level behind even as the body rocks), `length`, `thickness`, `droop_deg`, `curl_deg` (bends it along its length, upward when positive, built as a chain of segments: a cat's raised tail), `drag = true` (slopes down from the rump at `droop_deg` and lies along the ground, steeper if it is too short to reach; the motions only swish it side to side and never lift it: a rat's or otter's) |
| `incisors` | A rodent's two long front teeth under the upper lip (a beaver's orange ones) | `size` |
| `claws` | Claws on every paw | |
| `head_stripes` | Two bold stripes from the nose back over the eyes (a badger), or one blaze down the face | `style` (`"blaze"`), `width` |
| `hooves` | Hooves instead of paws, with optional feathering above them | `feather` |
| `socks` | Pale lower legs on chosen legs | `legs` (list of `front_l`, `front_r`, `rear_l`, `rear_r`), `height` |
| `mane` | Hair along the top of the neck, and a forelock | `forelock`; `style` (`"flat"`, `"brush"`, `"shag"`), `size` |
| `crown` | A bent crown between the ears, two of its points broken |  |
| `horns` | A pair of horns | `tip`; `style` (`"swept"` goats, `"curved"` cattle), `length`, `thickness` |
| `tusks` | A pair of tusks curving out of the sides of the mouth, outward, up and back (a boar) | `length`, `thickness` |
| `antlers` | Branching antlers with tines and a crown | `length`, `thickness`, `tines` |
| `snout` | A flat round snout disc with nostrils (a pig) | `size` |
| `fleece` | A thick lumpy fleece over the body, neck, and thighs | `size` |
| `spines` | A dome of spines over the back (a hedgehog) | `tip`; `length` |
| `back_stripes` | Two broad stripes from the head down the back (a skunk) | |
| `patches` | Irregular patches over the flanks (a cow); on a smooth barrel they are a thin shell on its surface, so they lie flat | `count`, `size`, `seed` |
| `warts` | Raised warts half sunk in the skin over the back and flanks, and on the crown (a toad), so the hide catches light and outline | `big` (colours every third, largest wart), `count` (body), `head` (more on the head), `size`, `seed` |
| `riding_saddle` | Leather saddle over a saddle cloth, with a girth | `cloth`, `girth` |
| `bridle` | Noseband, headstrap, and cheek rings, with optional reins along the neck | `metal`, `rein` |
| `collar` | A collar round the neck with an optional bell | `bell`; `at` |

The body itself is built in `skin`, so `skin` is the main coat colour. Two optional
materials recolour parts of the body: `head` (the head, snout, and jaw, such as the badger's
white face) and `legs` (everything below the elbow and knee, such as the fox's black
stockings). A new animal is mostly
a new body in `bodies.toml`: leg lengths, spine height and length, and head and snout sizes.
A bear is a heavier, shorter-legged body; a fox is a smaller wolf. Each body form (biped,
quadruped, avian, arachnid, serpent, floater, lurker) has its own parts and motions, and validation refuses parts or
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
| `crest` | A short raised crest | `length`, `back_deg` (lays it back toward the nape: a heron's trailing plume) |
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
or `motion_scale` in `bodies.toml`. `cave_spider` is half its size, `hunting_spider` seven tenths, and `brood_mother` half as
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
| `back_pattern` | Markings down the back: a zigzag (with a dark V on the crown), bands round the body, a row of blotches, or stripes along its length | `head_mark`; `style` (`"zigzag"`, `"bands"`, `"blotches"`, `"stripes"`), `waves`, `width_deg`, `swing_deg` (zigzag), `head_v` (true), `count`, `width`, `apart_deg` (stripes, either side of the spine) |
| `sucker` | A leech's: a fleshy ring of a sucker round a dark round mouth at the front, and a disc of a sucker under the tail | `mouth`; `size` |
| `belly` | Pale belly scales along the underside | `width_deg` (72, either side of straight down) |
| `rattle` | Horny rings at the tail tip | `size`, `rings` |
| `hood` | A cobra's hood spread from the neck | `size` |

The giant leech (`giant_leech`) is a serpent body a metre long, thick and blunt (`neck` 0.72,
`tail` 0.14), with `sucker`, bands and stripes and no face or tongue.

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

## Plated crawlers

A body with `form = "crawler"` is a chain of plates, each on a pivot (`seg_0` in front), with legs on pivots of their own at
the plates' sides and a head on the first. `style` picks which: `centipede` (a pair of legs a plate, feelers, poison
claws), `beetle` (a shield and one big plate of two wing cases, six legs, a stag's jaws) or `crayfish` (a carapace, a tail of
plates with a fan, eight legs, two claws on arms). The animator lays the plates along a curve and turns each to follow it.

Body fields: `style`, `ride` (height of the plates' middles), `width` (half the widest plate), `plates`, `spacing`, `leg_out` (how
far a foot stands out), `leg_radius`, `thick` (a plate's half height as a share of its width, 0.5), `knee` (how high the knees stand,
0.55 of `ride`), `stride_seconds` (0.7; a centipede has `crawl_speed` and `scuttle_speed` instead, metres a second). Materials, all but `skin` optional: `band`, `joint`, `belly`, `head`, `legs`, `feet`,
`feeler`, `fang`, `eye`; a beetle's `case`, `ridge`, `shield`, `horn`; a crayfish's `shell`, `claw`, `fan`.

| Motion | What it does |
|---|---|
| `idle` | Feelers searching, the plates breathing |
| `crawl`, `scuttle` | Legs stepping in a wave, a long body snaking; the second quicker. A centipede's snaking runs back along it as fast as it goes forward, and its speed is the one its body gives: the game plays these clips at their own rate, since sped up so many legs only flicker |
| `bite` | The front reared up and thrown forward, jaws closing |
| `pinch` | Both claws spread, then snapped shut in front (the `clawed_crawler` set's attack) |
| `flinch` | Jerked back |
| `collapse` | Rolled on its back, legs drawn in; terminal |

Parts: `back_spines` (`length`, `every`), `eggs` (`first`, `plates`, `size`).

## Oozes and mushrooms

A body with `form = "ooze"` has no limbs to speak of: a `slime` (a dome with a skirt and a lobe it flings) or a `mushroom` (stalk, cap on
its own pivot, four root feet, and spores hidden until it puffs). Everything hangs on `body`, which the animator squashes and leans.

Body fields: `style`, `radius`, `height`, `stalk` (its radius as a share of the cap's, 0.4), `spores` (14).
Motions: `idle`, `ooze` (a slime's crawl), `shuffle` (a mushroom's walk), `engulf`, `butt`, `puff` (the cloud), `flinch`,
`collapse`. The one part, `swallowed`, puts bones and coins in a slime's sides.

## Swarms

A body with `form = "swarm"` is many small rats in one sprite, for one creature in the game: `beasts` of them, each `size` long,
within `spread` of the middle, in up to three coats (`skin`, `coat_2`, `coat_3`; `pink` for tails and feet).
Motions: `mill`, `pour` (walk and run), `leap`, `burst` (hurt), `scatter` (death: most run off, a few are left lying).

## Tentacled characters

A body with `form = "lurker"` (`bog_lurker`) builds a squat mound on the `body` pivot with a
broad mantle at its foot, a mouth pivot low on its front, and a ring of `tentacles` (6) round
it, the first two the long grasping arms. Each tentacle is one tapered tube skinned to its own
chain of `segments` (10) pivots (`kit.cloth.Skin`), built straight along +Y at rest; the
animator (`scripts/kit/lurker/motions.py`) traces each one every frame from its root on the
mantle by a pitch and a yaw at every share of its length, keeps it on or above the ground, and
sets its pivots along that curve, so a tentacle never stretches and can lie, rear, curl and
lash. The mound breathes, squats and rears by its pivot's scale, and the maw gapes by the mouth
pivot's.

Body fields: `dome_radius`, `dome_height`, `tentacles`, `arm_length`, `tentacle_length`,
`tentacle_radius` (at the root; the side ones are 0.85 of it), and optionally `segments` and
`taper` (the tip's radius as a share of the root's, 0.16). The bog lurker's arms are about 1.5 m,
in a 256px frame (4.7 m) so a flung arm stays inside the cell.

| Motion | What it does |
|---|---|
| `idle` | The tentacles spread on the ground with their tips curled aside, stirring; the arms' tips raised, tasting the air; the mound breathing |
| `creep` | Waves rolling down every tentacle, the arms reaching ahead, the mound heaving |
| `lash` | Both arms rear up and back over the mound, then slam down on the ground ahead; the maw gapes |
| `grab` | One arm drawn back, flung straight out low ahead, its tip curled round its catch, and drawn back in; timed to the game's drawn reach (out from 0.3 of the clip, held to 0.6, back by 0.72) |
| `lurk` | Lying in wait: the other tentacles coiled tight under the mound, only the two arms reared up and swaying; the game draws it sunk below the waterline so only the arms show |
| `flinch` | Every tentacle snatched up and curled in, the mound squashed |
| `collapse` | The tentacles writhe, then lie limp and splayed; the mound sinks; terminal |

**Riding in water** (the kraken): a body with `waterline` is drawn as if afloat. A mask disc that
many metres across lies at z = 0, so whatever is under the water is cut from the picture, and the game
draws it without sinking or clipping it (`deep` in `docs/combat.md`). Its tentacles may go below the ground, and
`arm_deg` sets how far round the long arms stand. Its own motions:

| Motion | What it does |
|---|---|
| `swell` | Riding the water with the tentacles reared and looping, swaying (idle) |
| `submerged` | Under, with nothing showing but its crown now and then |
| `surface`, `sink` | Up out of the water, and down |
| `peck` | Drawn back with the beak wide, then a lunge that snaps it shut |
| `fling` | The front tentacles coiled back, then flung out low ahead and held there: the game draws the long reach |
| `recoil`, `founder` | Struck; and dying, rolled on its side half awash (terminal) |

The `kraken` set has idle, `lurk`, `surface`, `sink`, `bite`, `lash`, hurt and death, in a 384px frame.

The `lurker` set in `render.toml` has idle, `lurk`, walk (`creep`), attack (`lash`), `grab`, hurt and death.

| Part | What it builds | Other material fields and options |
|---|---|---|
| `lurker_eyes` | Bulging eyes on the front of the mound under heavy lids, with slot pupils | `eye`, `pupil`; `count` (2 or 4), `size`, `spread` |
| `maw` | A wide slit of a mouth on the mouth pivot, with a row of hooked teeth | `teeth`; `count` |
| `warts` | Warty lumps scattered over the mound, clear of the face | `count`, `seed` |
| `mantle` | A great smooth sac of a head leaning back behind the face, with blotches | `blotch`; `count`, `seed` |
| `brows` | A heavy scowling ridge over each eye | `spread` |
| `beak` | A hooked parrot's beak on a `jaw` pivot that gapes | `lower`, `gape` |
| `suckers` | A pale strip of suckers down the underside of every tentacle | `width_deg` |
