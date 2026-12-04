// Gameplay tuning for each character type. Animation data (frames, fps,
// state machine) comes from the sprite sheet JSON; everything here is design.

import type { SpellId } from "./magic";
import type { LootTable } from "./rpg";

export const SHEETS = {
  explorer: "chr_001_explorer",
  goblin: "chr_002_goblin",
  goblin_swordsman: "chr_034_goblin_swordsman",
  goblin_archer: "chr_035_goblin_archer",
  goblin_chief: "chr_036_goblin_chief",
  wolf: "chr_003_gray_wolf",
  wolf_chief: "chr_037_wolf_chief",
  spider: "chr_004_giant_spider",
  giant_rat: "chr_044_giant_rat",
  brigand: "chr_052_brigand",
  brigand_crossbow: "chr_053_brigand_crossbowman",
  hobgoblin: "chr_054_hobgoblin",
  giant_scorpion: "chr_046_giant_scorpion",
  brown_bear: "chr_042_brown_bear",
  ogre: "chr_049_ogre",
  stone_golem: "chr_058_stone_golem",
  cougar: "chr_041_cougar",
  wild_boar: "chr_043_wild_boar",
  troll: "chr_048_troll",
  goblin_shaman: "chr_055_goblin_shaman",
  mire_toad: "chr_047_mire_toad",
  adder: "chr_040_adder",
  wisp: "chr_056_wisp",
  cave_bat: "chr_045_cave_bat",
  wyvern: "chr_059_wyvern",
  dragon: "chr_050_dragon",
  cave_spider: "chr_038_cave_spider",
  brood_mother: "chr_039_brood_mother",
  brown_hare: "chr_005_brown_hare",
  red_fox: "chr_006_red_fox",
  farm_dog: "chr_007_farm_dog",
  draft_horse: "chr_008_draft_horse",
  hen: "chr_009_hen",
  pig: "chr_010_pig",
  seagull: "chr_011_seagull",
  skylark: "chr_012_skylark",
  badger: "chr_013_badger",
  skunk: "chr_014_skunk",
  goat: "chr_015_goat",
  sheep: "chr_016_sheep",
  milk_cow: "chr_017_milk_cow",
  barn_cat: "chr_018_barn_cat",
  donkey: "chr_019_donkey",
  duck: "chr_020_duck",
  red_deer_hind: "chr_021_red_deer_hind",
  river_otter: "chr_024_river_otter",
  pheasant: "chr_060_pheasant",
  heron: "chr_061_grey_heron",
  beaver: "chr_062_beaver",
  giant_leech: "chr_063_giant_leech",
  bog_lurker: "chr_064_bog_lurker",
  riding_horse: "chr_025_riding_horse",
  red_deer_stag: "chr_026_red_deer_stag",
  farmer: "chr_027_farmer",
  goodwife: "chr_028_goodwife",
  blacksmith: "chr_029_blacksmith",
  village_elder: "chr_030_village_elder",
  village_maid: "chr_031_village_maid",
  village_child: "chr_032_village_child",
  // People who can join the player's party (party.ts): drawn on the explorer's sheet, in
  // their own colours and whatever gear they wear.
  adventurer: "chr_001_explorer",
} as const;

export type SheetKey = keyof typeof SHEETS;

/** The explorer on horseback: drawn over a riding horse's own sheet while the player rides
 *  (see Mount in character.ts). Built from sprite_generator's chr_033 with the explorer's gear
 *  layers, so the rider wears what the player wears. */
export const RIDER_SHEET = "chr_033_explorer_riding";

/**
 * How a neutral animal behaves (ai.ts, AnimalBrain).
 *   skittish   wild: runs (or flies) from the player once within fleeRadius
 *   calm       tame: ignores the player, and bolts only when hurt
 *   defensive  ignores the player until hurt
 * Hurt, an animal with an attack fights back for a while (unless calm); one without bolts.
 */
export interface AnimalDef {
  temperament: "skittish" | "calm" | "defensive";
  /** Distance at which a skittish animal flees, metres. */
  fleeRadius: number;
  /** How far it wanders from home while idle, metres. */
  wander: number;
  /** Looping or one-shot states it plays while idle ("graze", "peck"), chosen at random. */
  acts: string[];
  /** Takes off and flies away instead of running (birds with take_off and fly states). */
  flies: boolean;
  /** Goes into water of any depth and swims there (sheets with a swim state). */
  swims: boolean;
  /** How deep a swimmer floats: its sprite is drawn this far down, cut at the waterline. */
  floatDepth: number;
  /** Someone's stock or pet (farm beasts, horses, dogs, cats): those who see the player kill
   *  one think less of them (game.ts, `stockKilled`). */
  kept: boolean;
}

/**
 * When a creature is up and about (ai.ts, `awake`). Outside those hours it rests: in its den
 * if its spawn gives it one (it walks there and goes to ground, out of sight), otherwise
 * standing or lying low near home, hardly stirring, and slower to notice the player.
 *   day        birds, farm stock: from first light to dusk
 *   night      foxes, badgers, wolves: from dusk to first light
 *   twilight   hares, deer, otters: dawn and dusk and the night between; rests at midday
 *   always     dogs, cats
 */
export type Activity = "day" | "night" | "twilight" | "always";

/** A predator's hunting (ai.ts): while awake, and fed `every` seconds ago, it looks for one of
 *  its `prey` kinds within `sight` metres, stalks it, runs it down and kills it, then stays
 *  by the kill for a while. It gives up beyond `range` metres from home. Prey animals run
 *  from a hunting predator as they do from the player. */
export interface HuntDef {
  prey: SheetKey[];
  sight: number;
  range: number;
  /** Seconds between hunts once it has eaten: [shortest, longest]. */
  every: [number, number];
}

/** What a blow does its harm by, for resistances (`CharacterDef.resist`). */
export type DamageKind = "cut" | "pierce" | "crush" | "fire" | "frost" | "shock" | "magic";

export const DAMAGE_KINDS: Record<DamageKind, { name: string; what: string }> = {
  cut: { name: "Cut", what: "blades and axes" },
  pierce: { name: "Pierce", what: "arrows, daggers and points" },
  crush: { name: "Crush", what: "staves, fists and blunt blows" },
  fire: { name: "Fire", what: "fire" },
  frost: { name: "Frost", what: "frost" },
  shock: { name: "Shock", what: "lightning" },
  magic: { name: "Magic", what: "spellcraft" },
};

/**
 * Families of creatures, for gear that is the bane of one (a spider-bane blade, gear.ts) or
 * proof against one (a ring that wolves cannot bite through). A creature may be in several.
 */
export type Kin = "spiders" | "goblins" | "wolves" | "beasts" | "mire" | "giants" | "stone" | "dragons" | "outlaws" | "vermin" | "serpents";

export const KIN: Record<Kin, { name: string; of: SheetKey[] }> = {
  spiders: { name: "spiders", of: ["spider", "cave_spider", "brood_mother"] },
  goblins: { name: "goblins", of: ["goblin", "goblin_swordsman", "goblin_archer", "goblin_chief", "goblin_shaman", "hobgoblin"] },
  wolves: { name: "wolves", of: ["wolf", "wolf_chief"] },
  beasts: { name: "wild beasts", of: ["wolf", "wolf_chief", "brown_bear", "cougar", "wild_boar", "red_deer_stag", "badger", "goat", "farm_dog"] },
  mire: { name: "creatures of the mire", of: ["mire_toad", "giant_leech", "bog_lurker", "wisp", "adder"] },
  giants: { name: "giants", of: ["ogre", "troll"] },
  stone: { name: "things of stone", of: ["stone_golem"] },
  dragons: { name: "dragons and wyverns", of: ["dragon", "wyvern"] },
  outlaws: { name: "outlaws", of: ["brigand", "brigand_crossbow"] },
  vermin: { name: "vermin", of: ["giant_rat", "cave_bat", "giant_scorpion"] },
  serpents: { name: "serpents", of: ["adder", "wyvern"] },
};

/** Whether a creature is of a family. */
export function ofKin(sheet: SheetKey, kin: Kin): boolean {
  return KIN[kin].of.includes(sheet);
}

/** A timed status effect on a character (character.ts, `afflict`). `power` means, by kind:
 *  poison and bleed, damage a second; slow, the share of speed lost (0 to 0.9); stun and
 *  root, nothing. */
export type Ailment = "poison" | "bleed" | "slow" | "stun" | "root" | "fever" | "burn";

export const AILMENTS: Record<Ailment, { name: string; tint: string; text: string }> = {
  poison: { name: "Poisoned", tint: "#7fcf4a", text: "Venom: it hurts every second until it wears off. An antidote clears it." },
  bleed: { name: "Bleeding", tint: "#d8423a", text: "An open wound: it hurts every second until it closes. A bandage stops it." },
  slow: { name: "Slowed", tint: "#8fb0d8", text: "Heavy-limbed: you move more slowly for a while." },
  stun: { name: "Stunned", tint: "#ffe066", text: "Dazed: you can neither move nor strike for a moment." },
  root: { name: "Held fast", tint: "#7fd6e8", text: "Held to the spot: you can strike, but not move." },
  burn: { name: "Burning", tint: "#ff8a2a", text: "On fire: it hurts every second until it burns out. Step into water to put it out." },
  fever: { name: "Filth fever", tint: "#b8a84a", text: "Fevered from a filthy bite: food and rest mend nothing, and you move a little slower. An antidote clears it." },
};

/** A blow's chance to leave an ailment on whoever it lands on (and doesn't glance off a
 *  shield). */
export interface Inflict {
  ailment: Ailment;
  /** 0 to 1. */
  chance: number;
  seconds: number;
  power?: number;
}

export interface AttackDef {
  /** State to enter via the "attack" event (sheet state name). */
  state: string;
  /** Frame index at which the blow lands. */
  hitFrame: number;
  /** Reach in meters measured from the attacker's edge to the target's edge. */
  range: number;
  /** Full cone angle in degrees in which targets can be hit. */
  arc: number;
  damage: [number, number];
  /** Seconds after an attack ends before another may start (AI only). */
  cooldown: number;
  knockback: number;
  /** What the blow does its harm by. For the player and companions it is the weapon's
   *  (WEAPONS); a monster's blow without one is taken at face value by everyone. */
  kind?: DamageKind;
  /** An ailment it may leave on whoever it hits (arrows too). */
  inflicts?: Inflict;
  /** A monster's bow: on the hit frame it looses an arrow (speed m/s, range m) instead of
   *  striking, and its brain shoots from as far as `range` allows rather than closing in. */
  shot?: { speed: number; range: number };
  /** Heavy enough to break a guard: a shield that blocks it still lets half through (not the
   *  usual share). */
  heavy?: boolean;
  /** A leap (a cougar's pounce): the brain springs from `from` to `to` metres off (edge to
   *  edge), and between the shares `air` of the clip the game carries the body along its aim to
   *  land in reach. Whoever moves aside while it is in the air is missed. */
  leap?: { from: number; to: number; air: [number, number] };
  /** A tongue (a mire toad's): whoever it hits is drawn this many metres toward the attacker. */
  pull?: number;
  /** What the game draws for a pull reaching out: a tongue (the default) or a tentacle. */
  reach?: "tongue" | "tentacle";
  /** A breath (a dragon's fire, game.ts Breath): on the hit frame it sprays a cone along
   *  its aim, `length` metres long and `width` across at its end, swept `sweep` degrees to
   *  either side, for `seconds`; everyone in it takes `damage` (and `inflicts`) every half
   *  second. It scorches the ground it passes over. */
  breath?: { length: number; width: number; seconds: number; sweep?: number };
  /** What a thrown or shot missile looks like in flight (an arrow if left out). */
  missile?: "boulder";
  /** How many bodies one blow can strike. The first body met stops the blade, so this is 1
   *  unless a special weapon or an enchantment lets it cut on through more. */
  hits?: number;
}

/** A monster's second attack (a scorpion's sting, an ogre's stomp): its `state` is a sheet
 *  state reached by an event of the same name. The brain uses it whenever it is ready, every
 *  `every` seconds at most, and the foe is within its `range` (with `arc` 360 it strikes all
 *  round). `crowded`: only with two or more foes in reach. */
export interface AltAttack extends AttackDef {
  every: [number, number];
  /** crowded: only with two or more foes in reach. far: only at a foe out of reach of its
   *  main attack (a troll's thrown boulder). behind: only at a foe beside or behind it, out
   *  of its jaws' reach (a dragon's tail). */
  when?: "crowded" | "far" | "behind";
}

/** A charge (a boar's, ai.ts): from `from` to `to` metres off it lowers its head and runs
 *  straight along its line at its run speed times `speed`, without turning, for at most
 *  `length` metres. Whoever it meets takes the blow; if it runs into something solid (a tree,
 *  a rock) it is dazed for `daze` seconds. Once every `every` seconds at most. */
export interface ChargeDef {
  from: number;
  to: number;
  speed: number;
  length: number;
  damage: [number, number];
  knockback: number;
  kind?: DamageKind;
  inflicts?: Inflict;
  daze: number;
  every: [number, number];
}

/** A monster's spell (ai.ts, game.ts): cast with its sheet's `cast` state every `every`
 *  seconds at most, at a foe within `range` metres (a bolt), or, for a healing spell, on the
 *  most hurt of its band within `range` (itself included). `power` scales the spell. */
export interface MonsterSpell {
  spell: SpellId;
  every: [number, number];
  range: number;
  power?: number;
}

/** A monster that flies (ai.ts, Brain): swoops in, strikes, and climbs away. */
export interface FlyerDef {
  /** Its sheet states in which it is off the ground: it passes over everything and is
   *  never drawn wading. */
  air: string[];
  /** Of those, the states in which it is up out of reach of blades: only arrows and spells
   *  reach it there. */
  high: string[];
  /** Always on the wing (a bat): moving it flies (the `fly` state) and stopping it hovers
   *  (`hover`, back to its idle). Otherwise it fights on the ground and takes to the air at
   *  `takeOffAt`. */
  always?: boolean;
  /** Seconds it keeps off after a strike before coming in again: [shortest, longest]. */
  climb?: [number, number];
  /** How far it wheels off after a strike, metres. */
  wheel?: number;
  /** How much it jinks about in flight, radians of heading at most. */
  erratic?: number;
  /** A ground fighter's flights (a wyvern): it takes off as its health falls below each of
   *  these shares, and fights from the air for `airTime` seconds before landing. */
  takeOffAt?: number[];
  airTime?: number;
  /** Its attack from the air: a dive along its aim (an attack with a `leap`), used every
   *  `every` seconds at most from the leap's range. */
  swoop?: AltAttack;
  /** Used as it lands (a dragon's slam: a ring that knocks everyone down). */
  landing?: AltAttack;
  /** Below this share of its health it stays on the ground for good, landing if it is up
   *  (a dragon at bay). */
  groundBelow?: number;
  /** Scatters from fire (a fire spell bursting or passing near) for a few seconds. */
  fearsFire?: boolean;
  /** Leaves alone a player carrying a light (a Will-o'-Wisp at the shoulder). */
  shunsLight?: boolean;
}

export interface CharacterDef {
  name: string;
  sheet: SheetKey;
  maxHp: number;
  /** Body radius in meters, for collision and reach. */
  radius: number;
  /** Speed multiplier per animation state. Movement speed scales with it so feet don't slide. */
  animSpeed: Record<string, number>;
  attack: AttackDef;
  /** Screen-space click box around the anchor, in sprite pixels: [halfWidth, height]. */
  pickBox: [number, number];
  /** AI: distance at which it notices the player. */
  aggroRadius: number;
  /** AI: how far from home it will chase before giving up. */
  leashRadius: number;
  /** AI: prefers running when chasing, if the sheet has a run state. */
  runWhenChasing: boolean;
  xp: number;
  /** What it drops when killed, straight into the player's purse and bag. */
  loot?: LootTable;
  /** Damage it takes by kind, as a multiplier: 0.5 halves blades, 1.5 adds half again, 0
   *  makes it unharmed by that kind. Kinds left out take full damage. */
  resist?: Partial<Record<DamageKind, number>>;
  /** Its second attack, if it has one. */
  alt?: AltAttack;
  /** More of them, each on its own timer (a dragon's claws, tail and breath). */
  alts?: AltAttack[];
  /** Below `below` of its health it is enraged: its second attacks come `faster` times as
   *  often (a dragon at bay). */
  enrage?: { below: number; faster: number };
  /** Below this share of its health it breaks off and runs (monsters, then heads home and
   *  mends; animals, bolts). */
  flees?: number;
  /** The chance it rolls aside from a blow or arrow coming at its front (a sheet `dodge` state). */
  dodge?: number;
  /** A shield held to the front: blows and arrows from within `arc` degrees of where it faces
   *  do `mult` of their harm. */
  guard?: { arc: number; mult: number };
  /** Never mends: it doesn't heal going home, so it can be worn down over several fights. */
  unmending?: boolean;
  /** How fast it mends heading home after a fight, as a share of its max HP a second
   *  (MENDS_HOME if left out). */
  mends?: number;
  /** Its charge, if it has one. */
  charge?: ChargeDef;
  /** Heals `perSecond` HP even in a fight; harm of the kind `stoppedBy` (fire) stops it for
   *  `pause` seconds (a troll). */
  regen?: { perSecond: number; stoppedBy?: DamageKind; pause: number };
  /** Spells it casts (a goblin shaman). A caster keeps back from the fight, as an archer does. */
  spells?: MonsterSpell[];
  /** Venom in its skin: whoever strikes it barehanded may take this (a mire toad). */
  venomSkin?: Inflict;
  /** A burst of speed (a cougar): it runs at full speed for `seconds`, then at `tired` of its
   *  run until it has stopped running for as long again. */
  sprint?: { seconds: number; tired: number };
  /** An animal that strikes at anyone who comes within this many metres of it while it is
   *  up (an adder stepped on), then makes off rather than fight on. */
  strikes?: number;
  /** Floats this many metres off the ground (a wisp): drifts over water and bog as over
   *  dry land, at an even pace, and is never drawn sunk in water. */
  floats?: number;
  /** Draws a halo of light of this colour about it, bright at night (a wisp). */
  glow?: string;
  /** Out of its hours it is simply gone, not resting (a wisp fades at dawn); it comes again
   *  at its home when they come round. */
  vanishes?: boolean;
  /** Fades from sight for this many seconds after a blow lands, and can't be struck meanwhile. */
  blinks?: number;
  /** Lies in wait sunk in the water (a giant leech, a bog lurker): it keeps still at its home
   *  (placed in the nearest pool) drawn `sink` metres below the waterline, so little or
   *  nothing of it shows, and nothing to click or bar, until a foe comes within its aggro
   *  radius or hurts it; then it surfaces and comes on, and sinks again once it is home. While
   *  sunk it plays its sheet's `state` if it has one (a lurker's arms raised out of the bog).
   *  `ring` dims the rings on the water about it (1 is a wader's usual foam). `ambush`: it
   *  stirs only when a foe is within reach of its attacks (its grab, for a bog lurker), and
   *  strikes from where it lies before it follows them; one that slips back out of reach
   *  first it lets go, and sinks again. `calm`: it leaves no ring on the water while it keeps
   *  still, only when it moves. `shore`: it keeps to the water: it will follow a foe out onto
   *  land, but once it is on dry ground and the foe is more than this many metres off it gives
   *  up and goes back to its pool, unless it was struck from afar (an arrow, a bolt) since it
   *  was last home, which sends it after them wherever they go. */
  lurks?: { sink: number; state?: string; ring: number; ambush?: boolean; calm?: boolean; shore?: number };
  /** Its pace in water and on land, as multipliers on its clips' speeds in place of the
   *  ground's (a giant leech: fast swimming, quicker than anyone wading or running, and
   *  hardly able to drag itself over dry ground). */
  paces?: { water: number; land: number };
  /** Its walking and running clips play at this share of the rate its speed would have them,
   *  without slowing it (a giant leech: one slow wiggle carries it far through the water). */
  stride?: number;
  /** Real seconds before it comes back once killed, in place of the usual game day, and even
   *  with the player near and on its map (a giant leech: the pools fill again quickly). */
  respawn?: number;
  /** What can be taken from its body by hand, a click on it (a giant leech gives bait). */
  remains?: { item: string; qty?: number };
  /** Leads a foe astray (a wisp): seen from within `sight` metres, it keeps `ahead` metres in
   *  front of them, drifting deeper into bad ground (deep water, bog, a mire toad's reach), and
   *  turns to fight once they are in it, or come within its aggro radius, or after `patience`
   *  seconds. */
  lures?: { sight: number; ahead: number; patience: number };
  /** It flies (a bat, a wyvern). */
  flyer?: FlyerDef;
  /** Creeps up at a walk until the foe is this near, then runs (a stalking cat). */
  stalks?: number;
  /** An animal that fights anyone who comes within this many metres of its home (a den). */
  territory?: number;
  /** Dens it bolts into for cover when frightened (DENS: a den prop of one of these kinds,
   *  with room), lying low until the danger has gone off (ai.ts, AnimalBrain). A monster's
   *  lair (a spider's) is given by the game instead. */
  dens?: DenHabitat[];
  /** A spider that spins ground webs about its lair (living.ts, webs): how many, and how far
   *  from the lair at most, metres. Outdoors only. */
  spins?: { webs: number; reach: number };
  /** A farm dog: it goes for anyone who hurts the farm's stock (kept animals) within this many
   *  metres of it, and keeps after them for a while (ai.ts, AnimalBrain.defend). */
  guards?: number;
  /** The kind it counts as for quests that ask for kills (a cave spider is a spider). */
  kin?: SheetKey;
  /** A pack's leader (a goblin or wolf chief): the band of its spawn's `pack` follows its
   *  roaming, and when it is roused the whole band comes (ai.ts, Brain). */
  leader?: boolean;
  /** Set for neutral animals: they never start a fight (see AnimalDef). */
  animal?: AnimalDef;
  /** When it is up and about (always, if left out). */
  active?: Activity;
  /** What it hunts, if it is a predator. */
  hunts?: HuntDef;
  /** What its carcass gives a butcher (meat item and how many at best) and a skinner (hide
   *  item). Items are in rpg.ts; each has a `prime_` grade. */
  carcass?: { meat?: [id: string, qty: number]; hide?: string };
}

/** Where a den is: in open grass, on the forest floor, or among rocks. */
export type DenHabitat = "grass" | "forest" | "rock";

/** The den props (sprite_generator prp_ ids): what ground each belongs to, and how many may lie
 *  up in it at once (a rock den is a one-beast hole; earths in a bank are shared). */
export const DENS: Record<string, { habitat: DenHabitat; room: number }> = {
  prp_118: { habitat: "forest", room: 2 },
  prp_119: { habitat: "grass", room: 3 },
  prp_164: { habitat: "rock", room: 1 },
};

/** The ground web spiders spin (living.ts, webs), and the den a spider lies in wait in. */
/** People walking their day between stops (schedule.ts, routeOf): their pace, metres a real
 *  second (a villager's walk), for working out where they are while no one sees them; and the
 *  longest, game hours, any trip between two stops takes them so (a game hour is 25 s, too
 *  short to walk far in). */
export const DAY_WALK = 0.75;
export const DAY_TRIP_HOURS = 0.5;
export const WEB_ASSET = "prp_165";
export const LAIR_ASSET = "prp_164";

/** For animals that never fight: an attack that is never used. */
const NO_ATTACK: AttackDef = { state: "attack", hitFrame: 0, range: 0, arc: 0, damage: [0, 0], cooldown: 0, knockback: 0 };

/** An animal's definition, from the few numbers that differ between them. */
function animal(
  name: string,
  sheet: SheetKey,
  o: {
    hp: number;
    radius: number;
    pick: [number, number];
    temperament: AnimalDef["temperament"];
    flee?: number;
    wander?: number;
    acts?: string[];
    flies?: boolean;
    swims?: boolean;
    floatDepth?: number;
    kept?: boolean;
    /** Playback multipliers; run is raised so wild animals can outrun the player. */
    speed?: Record<string, number>;
    attack?: AttackDef;
    xp?: number;
    carcass?: CharacterDef["carcass"];
    active?: Activity;
    hunts?: HuntDef;
  },
): CharacterDef {
  return {
    name,
    sheet,
    maxHp: o.hp,
    radius: o.radius,
    animSpeed: { walk: 1.0, ...(o.speed ?? {}) },
    attack: o.attack ?? NO_ATTACK,
    pickBox: o.pick,
    aggroRadius: 0,
    leashRadius: 12,
    runWhenChasing: true,
    xp: o.xp ?? 1,
    carcass: o.carcass,
    active: o.active,
    hunts: o.hunts,
    animal: {
      temperament: o.temperament,
      fleeRadius: o.flee ?? 6,
      wander: o.wander ?? 4,
      acts: o.acts ?? [],
      flies: o.flies ?? false,
      swims: o.swims ?? false,
      floatDepth: o.floatDepth ?? 0,
      kept: o.kept ?? false,
    },
  };
}

/** A townsperson (the villager sheets): calm like farm stock, so they go about their
 *  business, now and then stopping to chat or kneel to some work, and run off when hurt. */
function villager(name: string, sheet: SheetKey, o: { child?: boolean; acts?: string[] } = {}): CharacterDef {
  return animal(name, sheet, {
    hp: o.child ? 10 : 20,
    radius: o.child ? 0.22 : 0.3,
    pick: o.child ? [16, 50] : [20, 70],
    temperament: "calm",
    acts: o.acts ?? ["talk", "work"],
    wander: 5,
    // The library walk is slow (0.76 m/s): stroll at about 1.2 m/s, flee at about 3.8.
    speed: { walk: 1.6, run: 1.1 },
    xp: 0,
  });
}

const bite = (damage: [number, number], hitFrame = 5): AttackDef => ({
  state: "attack", hitFrame, range: 0.6, arc: 90, damage, cooldown: 1.4, knockback: 1,
});
const butt = (damage: [number, number], knockback: number): AttackDef => ({
  state: "attack", hitFrame: 5, range: 0.7, arc: 100, damage, cooldown: 1.6, knockback,
});

export const DEFS: Record<SheetKey, CharacterDef> = {
  explorer: {
    name: "Explorer",
    sheet: "explorer",
    maxHp: 100,
    radius: 0.3,
    animSpeed: {
      walk: 2.0, walk_armed: 2.0, run: 1.4, run_armed: 1.3, crouch_walk: 1.5, draw: 1.6, sheathe: 1.6,
      swing: 1.9, chop: 1.7, stab: 1.5, staff_swing: 1.8, greatsword_swing: 1.5, shoot: 1.1, punch: 1.6,
    },
    attack: { state: "swing", hitFrame: 5, range: 0.9, arc: 140, damage: [9, 15], cooldown: 0, knockback: 2.5 },
    pickBox: [20, 70],
    aggroRadius: 0,
    leashRadius: 0,
    runWhenChasing: true,
    xp: 0,
  },
  goblin: {
    name: "Goblin",
    sheet: "goblin",
    maxHp: 30,
    radius: 0.3,
    animSpeed: { walk: 2.8, attack: 1.1 },
    attack: { state: "attack", hitFrame: 7, range: 0.7, arc: 110, damage: [5, 9], cooldown: 0.9, knockback: 1.5 },
    pickBox: [20, 62],
    aggroRadius: 6,
    leashRadius: 14,
    runWhenChasing: false,
    xp: 10,
    loot: {
      coins: [3, 14],
      items: [["goblin_ear", 0.6], ["loaf_of_bread", 0.12], ["rusty_falchion", 0.06], ["bone_charm", 0.05], ["leather_gloves", 0.05], ["wooden_buckler", 0.04], ["kettle_hat", 0.02], ["leather_bracers", 0.04], ["leather_coif", 0.04], ["madder_hose", 0.04], ["pale_turnshoes", 0.04], ["belt_knife", 0.04], ["copper_band", 0.03]],
    },
  },
  goblin_swordsman: {
    name: "Goblin Swordsman",
    sheet: "goblin_swordsman",
    kin: "goblin",
    maxHp: 38,
    radius: 0.3,
    animSpeed: { walk: 2.8, attack: 1.25 },
    // Quicker and surer than a club, and the shield takes some of the sting out of a blow.
    attack: { state: "attack", hitFrame: 6, range: 0.75, arc: 120, damage: [6, 10], cooldown: 0.8, knockback: 1.2, kind: "cut", inflicts: { ailment: "bleed", chance: 0.15, seconds: 4, power: 1 } },
    pickBox: [22, 62],
    aggroRadius: 6,
    leashRadius: 14,
    runWhenChasing: false,
    xp: 14,
    loot: {
      coins: [4, 18],
      items: [["goblin_ear", 0.6], ["rusty_falchion", 0.18], ["wooden_buckler", 0.1], ["leather_helm", 0.05], ["leather_bracers", 0.06], ["loaf_of_bread", 0.1], ["bone_charm", 0.04], ["iron_falchion", 0.05], ["serrated_dirk", 0.03]],
    },
  },
  goblin_archer: {
    name: "Goblin Archer",
    sheet: "goblin_archer",
    kin: "goblin",
    maxHp: 22,
    radius: 0.28,
    animSpeed: { walk: 2.8, attack: 1.0 },
    // Shoots from up to about ten metres; crow-fletched arrows, slower than a hunting bow's.
    attack: { state: "attack", hitFrame: 7, range: 0.5, arc: 60, damage: [4, 8], cooldown: 1.6, knockback: 0.6, shot: { speed: 16, range: 11 } },
    pickBox: [20, 62],
    aggroRadius: 9,
    leashRadius: 16,
    runWhenChasing: false,
    xp: 12,
    loot: {
      coins: [2, 12],
      items: [["goblin_ear", 0.6], ["hunting_bow", 0.04], ["yew_stave", 0.08], ["leather_bracers", 0.06], ["leather_coif", 0.05], ["dried_meat", 0.12], ["short_bow", 0.06], ["poachers_bow", 0.02], ["archers_bracer", 0.04]],
    },
  },
  goblin_chief: {
    name: "Goblin Chief",
    sheet: "goblin_chief",
    kin: "goblin",
    leader: true,
    maxHp: 110,
    radius: 0.36,
    animSpeed: { walk: 2.4, attack: 0.95 },
    // A great axe: slow, wide, and it knocks a body back.
    attack: { state: "attack", hitFrame: 7, range: 0.95, arc: 140, damage: [12, 20], cooldown: 1.3, knockback: 3, kind: "cut", inflicts: { ailment: "stun", chance: 0.25, seconds: 0.8 } },
    pickBox: [26, 76],
    aggroRadius: 7,
    leashRadius: 16,
    runWhenChasing: false,
    xp: 60,
    loot: {
      coins: [30, 90],
      items: [["goblin_ear", 1], ["chieftains_torc", 0.5], ["bearded_axe", 0.3], ["kettle_hat", 0.15], ["rusted_hauberk", 0.1], ["healing_potion", 0.25], ["knotwork_ring", 0.12], ["steel_helm", 0.03], ["goblin_cleaver", 0.1], ["ring_of_might", 0.08], ["bear_claw_necklace", 0.05]],
    },
  },
  wolf: {
    name: "Gray Wolf",
    sheet: "wolf",
    maxHp: 24,
    radius: 0.35,
    animSpeed: { walk: 1.4, run: 1.5, attack: 1.2 },
    attack: { state: "attack", hitFrame: 5, range: 0.8, arc: 90, damage: [4, 7], cooldown: 1.4, knockback: 1 },
    pickBox: [28, 48],
    aggroRadius: 8,
    leashRadius: 18,
    runWhenChasing: true,
    xp: 12,
    // Wolves lie up by day and hunt at night, roaming as a pack (ai.ts, Brain).
    active: "night",
    hunts: { prey: ["red_deer_hind", "sheep", "goat", "brown_hare", "pig"], sight: 20, range: 60, every: [70, 160] },
    // A torn-off pelt now and then; skinning the carcass gets one far more often.
    loot: { items: [["wolf_pelt", 0.3]] },
    carcass: { hide: "wolf_pelt" },
  },
  wolf_chief: {
    name: "Wolf Chief",
    sheet: "wolf_chief",
    kin: "wolf",
    leader: true,
    maxHp: 70,
    radius: 0.45,
    animSpeed: { walk: 1.3, run: 1.45, attack: 1.15 },
    attack: { state: "attack", hitFrame: 5, range: 0.95, arc: 100, damage: [8, 13], cooldown: 1.3, knockback: 2 },
    pickBox: [36, 60],
    aggroRadius: 10,
    leashRadius: 22,
    runWhenChasing: true,
    xp: 45,
    active: "night",
    hunts: { prey: ["red_deer_hind", "red_deer_stag", "sheep", "goat", "pig"], sight: 24, range: 70, every: [60, 140] },
    loot: { items: [["wolf_pelt", 0.8], ["wolfhide_collar", 0.1], ["wolfbane_ring", 0.03]] },
    carcass: { hide: "wolf_pelt" },
  },
  spider: {
    name: "Giant Spider",
    sheet: "spider",
    maxHp: 45,
    radius: 0.45,
    animSpeed: { walk: 1.2, run: 1.75, attack: 1.0 },
    attack: { state: "attack", hitFrame: 5, range: 0.8, arc: 120, damage: [8, 13], cooldown: 1.8, knockback: 2, inflicts: { ailment: "poison", chance: 0.3, seconds: 5, power: 1 } },
    pickBox: [34, 50],
    aggroRadius: 5,
    leashRadius: 10,
    runWhenChasing: true,
    xp: 20,
    spins: { webs: 3, reach: 7 },
    // Its larder holds what its last victims carried.
    loot: {
      coins: [0, 25],
      items: [["spider_silk", 0.6], ["healing_potion", 0.1], ["knotwork_ring", 0.04], ["madder_tunic", 0.04], ["leather_leggings", 0.04], ["painted_round_shield", 0.03], ["woodsmans_shield", 0.02], ["mail_coif", 0.015], ["mail_shirt", 0.015], ["rusted_hauberk", 0.03], ["breastplate", 0.006], ["long_sword", 0.01]],
    },
  },
  cave_spider: {
    name: "Cave Spider",
    sheet: "cave_spider",
    kin: "spider",
    maxHp: 12,
    radius: 0.22,
    animSpeed: { walk: 1.3, run: 1.6, attack: 1.2 },
    // Weak alone; they come in swarms.
    attack: { state: "attack", hitFrame: 5, range: 0.45, arc: 120, damage: [2, 5], cooldown: 1.2, knockback: 0.5, inflicts: { ailment: "poison", chance: 0.2, seconds: 4, power: 1 } },
    pickBox: [20, 26],
    aggroRadius: 5,
    leashRadius: 10,
    runWhenChasing: true,
    xp: 5,
    loot: { items: [["spider_silk", 0.25], ["spiderward_ring", 0.02]] },
  },
  brood_mother: {
    name: "Brood Mother",
    sheet: "brood_mother",
    kin: "spider",
    maxHp: 160,
    radius: 0.75,
    animSpeed: { walk: 1.0, run: 1.4, attack: 0.9 },
    attack: { state: "attack", hitFrame: 5, range: 1.1, arc: 140, damage: [14, 24], cooldown: 1.9, knockback: 3.5, inflicts: { ailment: "poison", chance: 0.6, seconds: 8, power: 3 } },
    pickBox: [60, 84],
    aggroRadius: 6,
    leashRadius: 9,
    runWhenChasing: true,
    xp: 90,
    loot: {
      coins: [20, 80],
      items: [["spider_silk", 1], ["spider_silk", 0.8], ["brood_mothers_eye", 0.7], ["antidote", 0.4], ["healing_potion", 0.3], ["mail_coif", 0.08], ["mail_shirt", 0.06], ["long_sword", 0.05], ["breastplate", 0.02], ["knotwork_ring", 0.15], ["spiderward_ring", 0.25], ["spider_bane", 0.1]],
    },
  },
  // ------------------------------------------------------------ phase 2 foes (TODO-odos.md)
  giant_rat: {
    name: "Giant Rat",
    sheet: "giant_rat",
    maxHp: 10,
    radius: 0.18,
    animSpeed: { walk: 1.5, run: 2.0, attack: 1.3 },
    // A filthy bite: now and then a fever that stops all mending for a minute.
    attack: { state: "attack", hitFrame: 5, range: 0.4, arc: 100, damage: [2, 4], cooldown: 1.0, knockback: 0.3, kind: "pierce",
      inflicts: { ailment: "fever", chance: 0.2, seconds: 60 } },
    pickBox: [16, 22],
    aggroRadius: 5,
    leashRadius: 10,
    runWhenChasing: true,
    xp: 3,
    flees: 0.15,
    loot: { items: [["rat_tail", 0.5]] },
  },
  brigand: {
    name: "Brigand Cutthroat",
    sheet: "brigand",
    maxHp: 45,
    radius: 0.3,
    animSpeed: { walk: 2.0, run: 1.4, attack: 1.4 },
    attack: { state: "attack", hitFrame: 4, range: 0.65, arc: 60, damage: [5, 9], cooldown: 0.7, knockback: 0.8, kind: "pierce",
      inflicts: { ailment: "bleed", chance: 0.4, seconds: 5, power: 2 } },
    pickBox: [20, 70],
    aggroRadius: 8,
    leashRadius: 20,
    runWhenChasing: true,
    xp: 30,
    dodge: 0.25,
    flees: 0.25,
    loot: {
      coins: [10, 40],
      items: [["loaf_of_bread", 0.2], ["wedge_of_cheese", 0.2], ["linen_bandage", 0.3], ["knotwork_ring", 0.06], ["bone_charm", 0.06], ["rondel_dagger", 0.04], ["leather_jerkin", 0.03], ["poniard", 0.06], ["misericorde", 0.03], ["poachers_boots", 0.04], ["thiefs_stiletto", 0.03], ["thiefs_locket", 0.02], ["misers_ring", 0.02], ["shadow_ring", 0.01], ["shadowfang", 0.01]],
    },
  },
  brigand_crossbow: {
    name: "Brigand Crossbowman",
    sheet: "brigand_crossbow",
    maxHp: 35,
    radius: 0.3,
    animSpeed: { walk: 2.0, run: 1.4 },
    // A heavy bolt, then a long reload (the sheet's reload state) while it is open.
    attack: { state: "attack", hitFrame: 4, range: 0.5, arc: 40, damage: [9, 15], cooldown: 0.6, knockback: 2, kind: "pierce", shot: { speed: 26, range: 14 } },
    pickBox: [20, 70],
    aggroRadius: 10,
    leashRadius: 20,
    runWhenChasing: false,
    xp: 28,
    flees: 0.25,
    loot: { coins: [8, 30], items: [["loaf_of_bread", 0.2], ["dried_meat", 0.2], ["kettle_hat", 0.05], ["padded_gambeson", 0.04], ["leather_bracers", 0.06], ["composite_bow", 0.04], ["archers_bracer", 0.06], ["hobnailed_boots", 0.05]] },
  },
  hobgoblin: {
    name: "Hobgoblin Spearman",
    sheet: "hobgoblin",
    kin: "goblin",
    maxHp: 55,
    radius: 0.32,
    animSpeed: { walk: 2.0, attack: 1.15 },
    // A long thrust that out-reaches a sword, behind a tall shield: come at it from the side.
    attack: { state: "attack", hitFrame: 6, range: 1.4, arc: 40, damage: [8, 13], cooldown: 1.2, knockback: 1.5, kind: "pierce" },
    guard: { arc: 90, mult: 0.3 },
    pickBox: [24, 84],
    aggroRadius: 8,
    leashRadius: 16,
    runWhenChasing: false,
    xp: 40,
    loot: { coins: [10, 35], items: [["goblin_ear", 0.6], ["lacquered_cuirass", 0.06], ["leather_helm", 0.06], ["painted_round_shield", 0.04], ["dried_meat", 0.15], ["spangenhelm", 0.05], ["brigandine", 0.04], ["bascinet", 0.03]] },
  },
  giant_scorpion: {
    name: "Giant Scorpion",
    sheet: "giant_scorpion",
    maxHp: 55,
    radius: 0.45,
    animSpeed: { walk: 1.4, run: 2.0, attack: 1.1, sting: 1.0 },
    attack: { state: "attack", hitFrame: 5, range: 0.7, arc: 90, damage: [6, 10], cooldown: 1.2, knockback: 1.5, kind: "crush" },
    // Every few seconds, the sting over its back: always poisons.
    alt: { state: "sting", hitFrame: 5, range: 1.0, arc: 60, damage: [4, 6], cooldown: 0.8, knockback: 1, kind: "pierce",
      inflicts: { ailment: "poison", chance: 1, seconds: 8, power: 3 }, every: [4, 6] },
    // Plated: blades and points glance off; a club or a staff does full harm.
    resist: { cut: 0.6, pierce: 0.5 },
    pickBox: [36, 44],
    aggroRadius: 6,
    leashRadius: 12,
    runWhenChasing: true,
    xp: 35,
    active: "night",
    loot: { items: [["scorpion_venom", 0.6], ["chitin_plate", 0.8], ["antidote", 0.1], ["ring_of_the_adder", 0.03]] },
  },
  ogre: {
    name: "Ogre",
    sheet: "ogre",
    leader: true,
    maxHp: 130,
    radius: 0.5,
    animSpeed: { walk: 2.0, attack: 0.9, stomp: 1.0 },
    attack: { state: "attack", hitFrame: 7, range: 1.1, arc: 120, damage: [16, 26], cooldown: 2.0, knockback: 4, kind: "crush", heavy: true,
      inflicts: { ailment: "stun", chance: 0.6, seconds: 1.2 } },
    // Hemmed in, it stamps: everyone near is knocked off their feet.
    alt: { state: "stomp", hitFrame: 6, range: 2.5, arc: 360, damage: [6, 10], cooldown: 1.0, knockback: 5, kind: "crush",
      inflicts: { ailment: "stun", chance: 1, seconds: 0.8 }, every: [6, 9], when: "crowded" },
    pickBox: [40, 120],
    aggroRadius: 7,
    leashRadius: 16,
    runWhenChasing: false,
    // Big and slow to mend: it takes over a minute going home to heal from near death.
    mends: 0.012,
    xp: 90,
    loot: { coins: [30, 100], items: [["mutton_pie", 0.5], ["iron_shackle", 0.8], ["healing_potion", 0.2], ["strong_healing_potion", 0.25], ["bearded_axe", 0.05], ["mail_shirt", 0.03], ["broad_axe", 0.05], ["stone_gauntlets", 0.04], ["collar_of_iron", 0.04], ["stoneheart_amulet", 0.03], ["earthshaker", 0.02], ["thirsting_blade", 0.015]] },
  },
  stone_golem: {
    name: "Stone Golem",
    sheet: "stone_golem",
    maxHp: 180,
    radius: 0.55,
    animSpeed: { walk: 1.05, attack: 0.85, stomp: 0.9 },
    attack: { state: "attack", hitFrame: 7, range: 1.1, arc: 120, damage: [16, 24], cooldown: 2.2, knockback: 4, kind: "crush", heavy: true },
    // Every eight seconds or so it slams the ground: a ring that knocks everyone down.
    alt: { state: "stomp", hitFrame: 6, range: 5, arc: 360, damage: [8, 12], cooldown: 1.2, knockback: 3, kind: "crush",
      inflicts: { ailment: "stun", chance: 1, seconds: 1.0 }, every: [7, 9] },
    // Stone: blades and arrows hardly mark it; maces, staves and spells do.
    resist: { cut: 0.2, pierce: 0.1, crush: 1.0, magic: 1.2 },
    unmending: true,
    pickBox: [44, 124],
    aggroRadius: 6,
    leashRadius: 6,
    runWhenChasing: false,
    xp: 160,
    loot: { items: [["rune_stone", 1], ["granite_block", 1], ["granite_block", 0.6], ["ring_of_the_lodestone", 0.04], ["helm_of_the_mountain_king", 0.03], ["rune_axe", 0.03], ["dwarven_war_axe", 0.03]] },
  },
  // ------------------------------------------------------------ phase 3 foes (TODO-odos.md)
  // A stalker: creeps up at a walk, then springs from a few paces off. Fast for a few seconds,
  // then it tires.
  cougar: {
    name: "Cougar",
    sheet: "cougar",
    maxHp: 40,
    radius: 0.38,
    // Its sheet walks 0.54 m/s and gallops 2.75: a 1.3 m/s prowl and a 5.3 m/s sprint.
    animSpeed: { walk: 2.4, run: 1.92, attack: 1.2, pounce: 1.0 },
    attack: { state: "attack", hitFrame: 6, range: 0.7, arc: 100, damage: [7, 12], cooldown: 1.5, knockback: 1.2, kind: "cut" },
    // From three to six paces it springs, lands on you with half again the harm, and knocks you down.
    alt: { state: "pounce", hitFrame: 8, range: 0.7, arc: 90, damage: [11, 18], cooldown: 1.0, knockback: 3, kind: "cut",
      inflicts: { ailment: "stun", chance: 1, seconds: 0.8 }, leap: { from: 2.5, to: 5.5, air: [0.28, 0.54] }, every: [5, 8] },
    sprint: { seconds: 4, tired: 0.66 },
    stalks: 6,
    pickBox: [40, 52],
    aggroRadius: 7,
    leashRadius: 18,
    runWhenChasing: true,
    xp: 30,
    flees: 0.25,
    active: "twilight",
    hunts: { prey: ["red_deer_hind", "goat", "sheep", "brown_hare"], sight: 18, range: 50, every: [90, 200] },
    loot: { items: [["cougar_pelt", 0.15]] },
    carcass: { hide: "cougar_pelt" },
  },
  // A sounder rooting in the woods: leave it be, and it leaves you be. Hurt one, and it charges.
  wild_boar: {
    ...animal("Wild Boar", "wild_boar", { hp: 50, radius: 0.4, pick: [36, 44], temperament: "defensive", acts: ["graze"], wander: 5,
      // Its sheet walks 0.53 m/s and gallops 2.7: a rooting amble, a 3.5 m/s run, and a
      // charge of 5.6 (Character.charging: the run's speed times the charge's).
      speed: { walk: 1.0, run: 1.3, attack: 1.1 },
      attack: { state: "attack", hitFrame: 5, range: 0.7, arc: 100, damage: [8, 14], cooldown: 1.6, knockback: 2.5, kind: "pierce" },
      xp: 25, carcass: { meat: ["boar_meat", 3], hide: "boar_hide" }, active: "twilight" }),
    // Head down and straight at you: step aside and it thunders past; into a tree, and it is dazed.
    charge: { from: 4, to: 10, speed: 1.6, length: 13, damage: [10, 16], knockback: 5, kind: "pierce", daze: 1.5, every: [5, 8] },
    leashRadius: 16,
    loot: { items: [["boar_tusk", 0.5]] },
  },
  // Slow, dodgeable, and it heals faster than steel can wound it: only fire stops that.
  troll: {
    name: "Troll",
    sheet: "troll",
    maxHp: 150,
    radius: 0.55,
    // About 1.2 m/s: it never runs, so it can be walked away from.
    animSpeed: { walk: 1.15, attack: 0.85, throw: 0.9 },
    attack: { state: "attack", hitFrame: 7, range: 1.2, arc: 140, damage: [18, 28], cooldown: 2.4, knockback: 5, kind: "crush", heavy: true },
    // Kept out of reach, it heaves a rock.
    alt: { state: "throw", hitFrame: 6, range: 11, arc: 60, damage: [10, 16], cooldown: 1.0, knockback: 3, kind: "crush",
      shot: { speed: 9, range: 13 }, missile: "boulder", every: [5, 8], when: "far" },
    regen: { perSecond: 4, stoppedBy: "fire", pause: 10 },
    resist: { crush: 0.7 },
    pickBox: [44, 140],
    aggroRadius: 7,
    leashRadius: 14,
    runWhenChasing: false,
    xp: 110,
    active: "night",
    loot: { coins: [40, 120], items: [["troll_hide", 1], ["troll_tooth", 0.6], ["healing_potion", 0.2], ["strong_healing_potion", 0.25], ["troll_hide_jerkin", 0.05], ["troll_hide_shield", 0.04], ["ring_of_mending", 0.04], ["bloodstone_amulet", 0.02], ["troll_hewer", 0.02]] },
  },
  // Hangs back behind its band, throwing bolts and mending whoever is worst hurt.
  goblin_shaman: {
    name: "Goblin Shaman",
    sheet: "goblin_shaman",
    kin: "goblin",
    maxHp: 28,
    radius: 0.3,
    animSpeed: { walk: 2.8, attack: 1.1, cast: 1.1 },
    attack: { state: "attack", hitFrame: 7, range: 0.7, arc: 110, damage: [3, 6], cooldown: 1.0, knockback: 1, kind: "crush" },
    spells: [
      { spell: "magic_missile", every: [4, 6], range: 9 },
      { spell: "mend", every: [8, 9], range: 9, power: 0.84 },
    ],
    pickBox: [20, 64],
    aggroRadius: 8,
    leashRadius: 16,
    runWhenChasing: false,
    xp: 30,
    loot: {
      coins: [5, 25],
      items: [["goblin_ear", 0.6], ["bone_charm", 0.2], ["scroll_spark", 0.06], ["scroll_magic_missile", 0.04], ["soldiers_woundwort", 0.3], ["wand_of_missiles", 0.03], ["scroll_chill", 0.08], ["scroll_searing_dart", 0.06], ["scroll_adders_bite", 0.06], ["wand_of_sparks", 0.05], ["hedge_witchs_staff", 0.03], ["witchs_eye", 0.02]],
    },
  },
  // Squats in the reeds; its tongue snatches you in from three paces, and its skin is venom.
  mire_toad: {
    name: "Mire Toad",
    sheet: "mire_toad",
    maxHp: 65,
    radius: 0.38,
    animSpeed: { walk: 1.0, attack: 1.0, tongue: 1.0 },
    attack: { state: "attack", hitFrame: 5, range: 0.6, arc: 100, damage: [6, 10], cooldown: 1.5, knockback: 1.5, kind: "crush" },
    alt: { state: "tongue", hitFrame: 5, range: 3, arc: 30, damage: [2, 4], cooldown: 0.4, knockback: 0, kind: "crush", pull: 2,
      inflicts: { ailment: "root", chance: 1, seconds: 1 }, every: [4, 6], when: "far" },
    venomSkin: { ailment: "poison", chance: 1, seconds: 6, power: 2 },
    pickBox: [34, 32],
    aggroRadius: 4,
    leashRadius: 10,
    runWhenChasing: false,
    xp: 35,
    active: "twilight",
    loot: { items: [["mire_toad_skin", 0.7], ["fen_walkers_charm", 0.02]] },
    carcass: { meat: ["toad_legs", 2] },
  },
  // A metre of leech in the bog pools. It lies hidden in the water until someone comes near,
  // then swims out at them and latches on: the wound bleeds.
  giant_leech: {
    name: "Giant Leech",
    sheet: "giant_leech",
    maxHp: 34,
    radius: 0.28,
    // Its sheet crawls about 0.7 m/s: a slow crawl, and a quicker surge when it hunts.
    animSpeed: { walk: 1.0, run: 1.6, attack: 1.0 },
    attack: { state: "attack", hitFrame: 5, range: 0.6, arc: 70, damage: [4, 7], cooldown: 1.6, knockback: 0.2, kind: "pierce",
      inflicts: { ailment: "bleed", chance: 0.8, seconds: 6, power: 2 } },
    resist: { crush: 0.6, cut: 1.2, fire: 1.5 },
    lurks: { sink: 0.33, ring: 0.3, shore: 3 },
    // Run 0.92 m/s on its clip: 4.6 m/s in the water, under 0.3 m/s on land.
    paces: { water: 5, land: 0.3 },
    // ...but it wiggles at a third of the rate those paces would play its clips.
    stride: 0.35,
    respawn: 180,
    remains: { item: "leech_bait" },
    pickBox: [30, 20],
    aggroRadius: 3.5,
    leashRadius: 8,
    runWhenChasing: true,
    xp: 18,
    loot: { items: [["leech_jaws", 0.7], ["ring_of_the_leech", 0.02]] },
  },
  // A warty mound sunk in the deep fen, ringed with tentacles: only two of them show, standing
  // out of the water, until someone comes near. Its long arms snatch whoever comes within
  // five paces and drag them in to be lashed; it is slow, and burns.
  bog_lurker: {
    name: "Bog Lurker",
    sheet: "bog_lurker",
    maxHp: 150,
    radius: 0.6,
    animSpeed: { walk: 1.0, attack: 1.0, grab: 1.0 },
    attack: { state: "attack", hitFrame: 6, range: 1.3, arc: 130, damage: [10, 16], cooldown: 1.8, knockback: 2, kind: "crush" },
    alt: { state: "grab", hitFrame: 5, range: 5, arc: 30, damage: [3, 6], cooldown: 0.4, knockback: 0, kind: "crush", pull: 3.5,
      reach: "tentacle", inflicts: { ailment: "root", chance: 1, seconds: 1.5 }, every: [5, 8], when: "far" },
    resist: { crush: 0.7, pierce: 0.8, fire: 1.6 },
    lurks: { sink: 0.58, state: "lurk", ring: 0.4, ambush: true, calm: true },
    // Its creep is 0.41 m/s on its clip: 3.7 m/s through the water, a 0.25 m/s drag on land.
    paces: { water: 9, land: 0.6 },
    pickBox: [60, 50],
    aggroRadius: 5,
    leashRadius: 9,
    runWhenChasing: false,
    xp: 110,
    loot: { items: [["lurkers_eye", 0.8], ["mire_toad_skin", 0.3], ["marsh_boots", 0.06], ["waders_leggings", 0.04], ["fen_wardens_blade", 0.04], ["fen_striders_boots", 0.04]] },
  },
  // ------------------------------------------------------------ phase 4 foes (TODO-odos.md)
  // Lies coiled in the long grass and strikes at whoever treads too near, then slips away.
  // Basks by day; in its burrow by night.
  adder: {
    ...animal("Adder", "adder", { hp: 8, radius: 0.15, pick: [16, 14], temperament: "defensive", wander: 3,
      // Its sheet slithers 0.48 m/s: that glide, and a 1.2 m/s dash for cover.
      speed: { walk: 1.0, run: 2.5, attack: 1.0 },
      attack: { state: "attack", hitFrame: 4, range: 0.6, arc: 70, damage: [2, 4], cooldown: 1.6, knockback: 0.3, kind: "pierce",
        inflicts: { ailment: "poison", chance: 0.7, seconds: 6, power: 2 } },
      xp: 6, active: "day" }),
    strikes: 2.5,
    dens: ["rock", "grass"],
    leashRadius: 4,
    loot: { items: [["adder_skin", 0.8], ["adder_venom_sac", 0.3]] },
  },
  // A cold light over the marsh by night. It leads the unwary into the deep water and the
  // toads' reeds before it turns on them; blades pass through it, and it blinks out when struck.
  wisp: {
    name: "Will-o'-the-Wisp",
    sheet: "wisp",
    maxHp: 30,
    radius: 0.25,
    // Its sheet drifts 0.9 m/s: a 1.6 m/s glide, just under a walking player's pace.
    animSpeed: { walk: 1.8, attack: 1.0, cast: 1.1 },
    // It flares in your face: a shock.
    attack: { state: "attack", hitFrame: 4, range: 0.5, arc: 120, damage: [6, 10], cooldown: 1.4, knockback: 1.5, kind: "magic" },
    spells: [{ spell: "spark", every: [3, 5], range: 6 }],
    resist: { cut: 0.4, pierce: 0.4, crush: 0.4, magic: 1.5 },
    floats: 1,
    glow: "#a8d4ff",
    vanishes: true,
    blinks: 2,
    lures: { sight: 16, ahead: 7, patience: 40 },
    pickBox: [18, 72],
    aggroRadius: 3,
    leashRadius: 30,
    runWhenChasing: false,
    xp: 30,
    active: "night",
    loot: { items: [["wisp_light", 0.6], ["glowstone_pendant", 0.05], ["ring_of_the_wellspring", 0.03]] },
  },
  // ------------------------------------------------------------ phase 5 foes (TODO-odos.md)
  // A swarm of them out of the dark: in on you, a bite, and away again before you can swing.
  // Strike as one bites, or shoot them. Fire scatters them for a while.
  cave_bat: {
    name: "Cave Bat",
    sheet: "cave_bat",
    maxHp: 6,
    radius: 0.18,
    // Its sheet flies 6 m/s; it darts about at that.
    animSpeed: { fly: 1.0, attack: 1.0 },
    attack: { state: "attack", hitFrame: 3, range: 0.4, arc: 120, damage: [1, 3], cooldown: 0.8, knockback: 0.2, kind: "pierce" },
    flyer: { air: ["idle", "fly", "attack", "hurt", "death"], high: ["fly"], always: true, climb: [1, 2.2], wheel: 5,
      erratic: 0.6, fearsFire: true, shunsLight: true },
    pickBox: [26, 90],
    aggroRadius: 6,
    leashRadius: 18,
    runWhenChasing: false,
    xp: 2,
    // By day they hang from the roof of the cave, out of sight and reach; they come out at dusk.
    active: "night",
    vanishes: true,
    loot: { items: [["bat_wing", 0.4]] },
  },
  // The first true boss: fights on the ground with jaws and a venomous tail, and as its
  // blood runs takes to the air to swoop on you, where only arrows and spells can reach it.
  wyvern: {
    name: "Wyvern",
    sheet: "wyvern",
    maxHp: 280,
    radius: 0.9,
    animSpeed: { walk: 2.2, attack: 1.0, sting: 1.0, swoop: 1.0, take_off: 0.8, land: 0.8 },
    attack: { state: "attack", hitFrame: 4, range: 1.4, arc: 90, damage: [16, 24], cooldown: 1.8, knockback: 3, kind: "pierce", heavy: true },
    // The tail lashed round from the side: venom that burns for ten seconds.
    alt: { state: "sting", hitFrame: 5, range: 2.6, arc: 160, damage: [8, 12], cooldown: 1.2, knockback: 2, kind: "pierce",
      inflicts: { ailment: "poison", chance: 1, seconds: 10, power: 4 }, every: [6, 9] },
    flyer: {
      air: ["take_off", "fly", "swoop", "land", "death_flying"], high: ["take_off", "fly", "land"],
      takeOffAt: [0.75, 0.5, 0.25], airTime: 15,
      // Down out of the sky, talons first: you are knocked off your feet.
      swoop: { state: "swoop", hitFrame: 5, range: 1.2, arc: 120, damage: [14, 20], cooldown: 0.5, knockback: 4, kind: "cut", heavy: true,
        inflicts: { ailment: "stun", chance: 1, seconds: 1 }, leap: { from: 4, to: 11, air: [0.15, 0.55] }, every: [3, 4.5] },
    },
    resist: { pierce: 0.8, fire: 0.7 },
    pickBox: [90, 200],
    aggroRadius: 12,
    leashRadius: 28,
    runWhenChasing: false,
    xp: 400,
    loot: {
      coins: [200, 600],
      items: [["strong_healing_potion", 0.5], ["wyvern_scale", 1], ["wyvern_scale", 1], ["wyvern_scale", 1], ["wyvern_scale", 0.7], ["wyvern_scale", 0.5], ["wyvern_scale", 0.3],
        ["wyvern_venom", 1], ["wyvern_sting", 1], ["wyvern_tooth_necklace", 0.1], ["wyvern_scale_shirt", 0.05], ["wyvernhorn_bow", 0.05], ["vipers_fang", 0.05], ["bloodstone_amulet", 0.03]],
    },
  },
  // ------------------------------------------------------------ phase 6: the last boss
  // The dragon in its lair under the Greyspine. On the ground: jaws, claws, a tail that
  // punishes standing at its flank, and fire every ten seconds or so (its throat glows
  // first). Below 60% it takes to the air and burns the floor in passes (keep behind the
  // pillars; only arrows and spells reach it up there), landing with a slam. Below 30% it
  // stays down, enraged, and breathes twice as often.
  dragon: {
    name: "Dragon",
    sheet: "dragon",
    maxHp: 450,
    radius: 1.3,
    animSpeed: { walk: 2.0, attack: 1.0, claw: 1.0, breath: 1.0, tail: 1.0, slam: 1.0, take_off: 0.85, land: 0.85, strafe: 1.0 },
    attack: { state: "attack", hitFrame: 4, range: 1.9, arc: 80, damage: [22, 32], cooldown: 1.6, knockback: 4, kind: "pierce", heavy: true },
    alts: [
      { state: "claw", hitFrame: 4, range: 1.6, arc: 120, damage: [16, 24], cooldown: 0.8, knockback: 3, kind: "cut", heavy: true,
        inflicts: { ailment: "bleed", chance: 0.5, seconds: 6, power: 3 }, every: [3, 5] },
      { state: "tail", hitFrame: 5, range: 4, arc: 360, damage: [14, 20], cooldown: 0.8, knockback: 7, kind: "crush", heavy: true,
        inflicts: { ailment: "stun", chance: 0.6, seconds: 0.8 }, every: [4, 6], when: "behind" },
      { state: "breath", hitFrame: 4, range: 7, arc: 60, damage: [6, 6], cooldown: 1.0, knockback: 0.5, kind: "fire",
        inflicts: { ailment: "burn", chance: 1, seconds: 4, power: 3 }, breath: { length: 7, width: 4.5, seconds: 2, sweep: 22 },
        every: [10, 14] },
    ],
    enrage: { below: 0.3, faster: 2 },
    flyer: {
      air: ["take_off", "fly", "strafe", "land", "death_flying"], high: ["take_off", "fly", "strafe", "land"],
      takeOffAt: [0.6, 0.45], airTime: 18, groundBelow: 0.3,
      // A pass over the floor, burning a line along it.
      swoop: { state: "strafe", hitFrame: 1, range: 2, arc: 60, damage: [6, 6], cooldown: 0.5, knockback: 0.5, kind: "fire",
        inflicts: { ailment: "burn", chance: 1, seconds: 4, power: 3 }, breath: { length: 5, width: 3, seconds: 2, sweep: 10 },
        leap: { from: 3, to: 12, air: [0.05, 0.95] }, every: [3.5, 5] },
      // Down with a slam: a ring that knocks everyone off their feet.
      landing: { state: "slam", hitFrame: 6, range: 4, arc: 360, damage: [10, 16], cooldown: 0.8, knockback: 6, kind: "crush", heavy: true,
        inflicts: { ailment: "stun", chance: 1, seconds: 1.2 }, every: [0, 0] },
    },
    resist: { fire: 0, pierce: 0.5, cut: 0.7, frost: 1.5 },
    pickBox: [120, 240],
    aggroRadius: 14,
    leashRadius: 30,
    runWhenChasing: false,
    xp: 800,
    loot: {
      coins: [800, 2000],
      items: [["great_healing_potion", 1], ["dragon_scale", 1], ["dragon_scale", 1], ["dragon_scale", 1], ["dragon_scale", 1], ["dragon_scale", 1], ["dragon_scale", 1],
        ["dragon_scale", 0.75], ["dragon_scale", 0.5], ["dragon_scale", 0.5], ["dragon_scale", 0.25],
        ["dragons_heart", 1], ["dragonbone_greatsword", 1], ["hoard_crown", 1], ["ruby", 1], ["ruby", 0.5], ["emerald", 1], ["emerald", 0.5],
        ["gold_chalice", 0.8], ["salamander_ring", 0.4], ["dragonscale_cuirass", 0.35], ["dragonscale_shield", 0.3], ["dragonscale_greaves", 0.3], ["helm_of_the_salamander", 0.3], ["wyrmslayer", 0.2], ["sunsteel_blade", 0.2], ["staff_of_the_burning_sky", 0.2], ["wand_of_fireballs", 0.2], ["scroll_meteor", 0.3]],
    },
  },
  // ------------------------------------------------------------ neutral animals
  // Top running speeds (sheet run speed x run multiplier), so each kind feels different;
  // the explorer runs about 4.9 m/s. Fastest first: hare 5.7, red deer 5.0-5.1 (bounding), riding horse
  // 4.6, fox 4.4, wolf 4.3, dog 3.9, goat 3.5, cat 3.3, otter 3.3, draft horse 3.3,
  // donkey 2.7, sheep 2.6, badger 2.5, spider 2.4, cow 2.4, hen 2.3, pig 2.0, skunk 1.8,
  // goblin (walks only) 1.3.
  // A bear keeps to itself, but goes for anyone near its den, and gives up when badly hurt.
  brown_bear: {
    ...animal("Brown Bear", "brown_bear", { hp: 140, radius: 0.6, pick: [56, 80], temperament: "defensive", wander: 6,
      // Its legs take short strides (0.24 m/s walking, 1.44 galloping, as drawn): a lumbering
      // walk, and a gallop of about 3.7 m/s that a running player can just outpace.
      speed: { walk: 2.2, run: 2.6, attack: 1.0 },
      attack: { state: "attack", hitFrame: 9, range: 1.1, arc: 150, damage: [14, 22], cooldown: 2.2, knockback: 4, kind: "cut", heavy: true },
      xp: 70, carcass: { meat: ["bear_meat", 4], hide: "bear_pelt" }, active: "day" }),
    leashRadius: 18,
    flees: 0.3,
    territory: 6,
    loot: { items: [["bear_claw", 0.6], ["bear_claw_necklace", 0.06]] },
  },
  brown_hare: { ...animal("Brown Hare", "brown_hare", { hp: 4, radius: 0.15, pick: [14, 22], temperament: "skittish", flee: 7, wander: 5, speed: { run: 1.6 }, carcass: { meat: ["jointed_hare", 1], hide: "hare_pelt" }, active: "twilight" }), dens: ["grass"] },
  red_fox: { ...animal("Red Fox", "red_fox", { hp: 10, radius: 0.22, pick: [18, 26], temperament: "skittish", flee: 8, wander: 6, speed: { run: 2.0 }, xp: 3, carcass: { hide: "fox_pelt" }, active: "night", attack: bite([3, 5]), hunts: { prey: ["brown_hare", "hen", "duck", "skylark", "pheasant"], sight: 14, range: 40, every: [50, 140] } }), dens: ["forest", "grass", "rock"] },
  farm_dog: { ...animal("Farm Dog", "farm_dog", { kept: true, hp: 18, radius: 0.28, pick: [22, 36], temperament: "defensive", wander: 5, speed: { run: 1.55 }, attack: bite([3, 6]), xp: 3, active: "always", hunts: { prey: ["red_fox"], sight: 11, range: 16, every: [4, 10] } }), guards: 40 },
  draft_horse: animal("Draft Horse", "draft_horse", { kept: true, hp: 60, radius: 0.55, pick: [44, 100], temperament: "calm", acts: ["graze"], wander: 3, speed: { run: 1.95 }, xp: 4, active: "day" }),
  riding_horse: animal("Riding Horse", "riding_horse", { kept: true, hp: 45, radius: 0.5, pick: [42, 96], temperament: "calm", acts: ["graze"], wander: 3, speed: { run: 2.5 }, xp: 4, active: "day" }),
  donkey: animal("Donkey", "donkey", { kept: true, hp: 35, radius: 0.4, pick: [32, 70], temperament: "calm", acts: ["graze"], wander: 3, speed: { run: 1.6 }, xp: 3, active: "day" }),
  milk_cow: animal("Milk Cow", "milk_cow", { kept: true, hp: 50, radius: 0.55, pick: [44, 84], temperament: "calm", acts: ["graze"], wander: 4, speed: { run: 1.0 }, xp: 3, carcass: { meat: ["beef", 4], hide: "cowhide" }, active: "day" }),
  sheep: animal("Sheep", "sheep", { kept: true, hp: 14, radius: 0.32, pick: [24, 36], temperament: "calm", acts: ["graze"], wander: 4, speed: { run: 2.0 }, xp: 2, carcass: { meat: ["mutton", 2], hide: "sheepskin" }, active: "day" }),
  pig: animal("Pig", "pig", { kept: true, hp: 18, radius: 0.32, pick: [26, 34], temperament: "calm", acts: ["graze"], wander: 3, speed: { run: 1.0 }, xp: 2, carcass: { meat: ["pork", 3], hide: "pigskin" }, active: "day" }),
  goat: animal("Goat", "goat", { kept: true, hp: 16, radius: 0.3, pick: [22, 38], temperament: "defensive", acts: ["graze"], wander: 5, speed: { run: 1.2 }, attack: butt([3, 6], 3), xp: 3, carcass: { meat: ["goat_meat", 2], hide: "goatskin" }, active: "day" }),
  red_deer_hind: animal("Red Deer Hind", "red_deer_hind", { hp: 28, radius: 0.4, pick: [32, 74], temperament: "skittish", flee: 10, acts: ["graze"], wander: 6, speed: { run: 1.5 }, xp: 5, carcass: { meat: ["venison", 3], hide: "deer_hide" }, active: "twilight" }),
  red_deer_stag: animal("Red Deer Stag", "red_deer_stag", { hp: 40, radius: 0.45, pick: [40, 100], temperament: "skittish", flee: 9, acts: ["graze"], wander: 6, speed: { run: 1.4 }, attack: butt([6, 11], 3.5), xp: 8, carcass: { meat: ["venison", 4], hide: "stag_hide" }, active: "twilight" }),
  badger: { ...animal("Badger", "badger", { hp: 20, radius: 0.25, pick: [22, 22], temperament: "defensive", wander: 4, speed: { run: 1.5 }, attack: bite([4, 8]), xp: 4, carcass: { hide: "badger_pelt" }, active: "night" }), dens: ["grass", "forest"] },
  skunk: { ...animal("Skunk", "skunk", { hp: 8, radius: 0.18, pick: [18, 22], temperament: "skittish", flee: 5, wander: 4, speed: { run: 1.6 }, xp: 2, active: "night" }), dens: ["grass", "forest"] },
  river_otter: animal("River Otter", "river_otter", { hp: 10, radius: 0.2, pick: [22, 18], temperament: "skittish", flee: 6, wander: 6, swims: true, floatDepth: 0.1, speed: { run: 2.1 }, xp: 2, carcass: { hide: "otter_pelt" }, active: "twilight" }),
  barn_cat: animal("Barn Cat", "barn_cat", { kept: true, hp: 6, radius: 0.14, pick: [14, 20], temperament: "calm", wander: 4, speed: { run: 2.1 }, xp: 1, active: "always" }),
  hen: animal("Hen", "hen", { kept: true, hp: 4, radius: 0.15, pick: [14, 22], temperament: "calm", acts: ["peck"], wander: 3, speed: { walk: 1.4, run: 2.4 }, xp: 1, carcass: { meat: ["dressed_fowl", 1] }, active: "day" }),
  duck: animal("Duck", "duck", { hp: 5, radius: 0.17, pick: [16, 22], temperament: "skittish", flee: 5, acts: ["peck"], wander: 6, flies: true, swims: true, floatDepth: 0.07, speed: { walk: 1.4, run: 2.6 }, xp: 1, carcass: { meat: ["dressed_fowl", 1] }, active: "day" }),
  // Stands motionless in the shallows and stabs at fish; lifts off on slow wings when you near.
  heron: animal("Grey Heron", "heron", { hp: 8, radius: 0.2, pick: [18, 50], temperament: "skittish", flee: 10, acts: ["peck"], wander: 5, flies: true, speed: { walk: 1.1, run: 2.4 }, xp: 2, carcass: { meat: ["dressed_fowl", 2] }, active: "day" }),
  // Fells saplings and dams the brooks; slaps its tail and dives when startled.
  beaver: animal("Beaver", "beaver", { hp: 14, radius: 0.24, pick: [24, 22], temperament: "skittish", flee: 6, wander: 6, swims: true, floatDepth: 0.12, speed: { run: 1.9 }, xp: 3, carcass: { meat: ["beaver_tail", 1], hide: "beaver_pelt" }, active: "twilight" }),
  seagull: animal("Seagull", "seagull", { hp: 5, radius: 0.17, pick: [16, 22], temperament: "skittish", flee: 5, acts: ["peck"], wander: 4, flies: true, speed: { walk: 1.4, run: 2.8 }, xp: 1, active: "day" }),
  // A pheasant runs from you through the grass, and bursts up and flies only when hard pressed.
  pheasant: animal("Pheasant", "pheasant", { hp: 6, radius: 0.18, pick: [18, 26], temperament: "skittish", flee: 6, acts: ["peck"], wander: 5, flies: true, speed: { walk: 1.3, run: 2.4 }, xp: 2, carcass: { meat: ["pheasant", 1] }, active: "day" }),
  skylark: animal("Skylark", "skylark", { hp: 2, radius: 0.08, pick: [10, 10], temperament: "skittish", flee: 5, acts: ["peck"], wander: 4, flies: true, speed: { walk: 1.6, run: 2.6 }, xp: 1, active: "day" }),
  // ------------------------------------------------------------ townsfolk
  farmer: villager("Farmer", "farmer"),
  goodwife: villager("Goodwife", "goodwife"),
  blacksmith: villager("Blacksmith", "blacksmith"),
  village_elder: villager("Village Elder", "village_elder", { acts: ["talk"] }),
  village_maid: villager("Village Maid", "village_maid"),
  village_child: villager("Village Child", "village_child", { child: true }),
  // ------------------------------------------------------------ companions
  // Someone who can join the party (a person with a `companion` definition). Out of the
  // party they stand about like townsfolk; in it they follow and fight (CompanionBrain), with
  // the attack of the weapon they hold and stats from their kit.
  adventurer: {
    ...animal("Adventurer", "adventurer", { hp: 100, radius: 0.3, pick: [20, 70], temperament: "calm", wander: 1.5, xp: 0 }),
    animSpeed: { walk: 2.0, walk_armed: 2.0, run: 1.4, run_armed: 1.3, crouch_walk: 1.5, draw: 1.6, sheathe: 1.6,
      swing: 1.9, chop: 1.7, stab: 1.5, staff_swing: 1.8, greatsword_swing: 1.5, shoot: 1.1, punch: 1.6 },
    attack: { state: "swing", hitFrame: 5, range: 0.9, arc: 140, damage: [9, 15], cooldown: 0.35, knockback: 2.5 },
  },
};

// ------------------------------------------------------------------ weapons
// The explorer's sheet has one attack per kind of weapon, and a guard for the two-handed
// ones (render.toml, humanoid_sword). Its state machine is written for the sword; a weapon's
// `states` plays its own states in place of the sword's (Animator.alias), so "swing" becomes
// "chop" with an axe and "guard" becomes "guard_staff" with a staff.

export type WeaponKind = "sword" | "greatsword" | "axe" | "dagger" | "staff" | "bow" | "wand" | "fist";

export interface WeaponDef {
  /** Sword state -> this weapon's state. */
  states: Record<string, string>;
  /** The explorer's attack with it (damage comes from the character sheet). */
  attack: AttackDef;
  /** Takes both hands: nothing can be held in the off hand. */
  twoHanded: boolean;
  /** What its blows (or arrows) do their harm by, for resistances. */
  kind: DamageKind;
  /** Shoots an arrow on the attack's hit frame instead of striking in reach. */
  shot?: { speed: number; range: number };
  /** How much faster than its animation's tuning it attacks (default 1): a dagger stabs twice
   *  as fast as a wand pokes with the same clip; a two-handed sword is slow to swing. */
  pace?: number;
}

const strike = (state: string, hitFrame: number, range: number, arc: number, knockback: number): AttackDef => ({
  state, hitFrame, range, arc, damage: [0, 0], cooldown: 0, knockback,
});

export const WEAPONS: Record<WeaponKind, WeaponDef> = {
  sword: { states: {}, attack: DEFS.explorer.attack, twoHanded: false, kind: "cut" },
  // Heavier in the head than a sword: harder blows, a little slower (1.05 s a chop).
  axe: { states: { swing: "chop" }, attack: strike("chop", 6, 0.9, 110, 3.5), twoHanded: false, kind: "cut", pace: 0.94 },
  // Quick little thrusts, about twice a sword's (0.62 s a stab).
  dagger: { states: { swing: "stab" }, attack: strike("stab", 4, 0.6, 50, 1), twoHanded: false, kind: "pierce", pace: 2 },
  // Both hands on a long grip: a slow, wide cut that reaches past a sword's.
  greatsword: {
    states: { guard: "guard_greatsword", swing: "greatsword_swing" },
    attack: strike("greatsword_swing", 6, 1.25, 150, 4),
    twoHanded: true,
    kind: "cut",
    // Slow to swing (1.1 s a cut, against a sword's 0.88).
    pace: 0.64,
  },
  // Held near the butt and swept at full stretch: the longest reach in hand.
  staff: {
    states: { guard: "guard_staff", swing: "staff_swing" },
    attack: strike("staff_swing", 6, 1.75, 150, 3),
    twoHanded: true,
    kind: "crush",
  },
  bow: {
    states: { guard: "guard_bow", swing: "shoot" },
    // range is how near the player walks to a clicked target before loosing.
    attack: strike("shoot", 7, 9, 0, 1),
    twoHanded: true,
    kind: "pierce",
    shot: { speed: 22, range: 14 },
  },
  // Pointed and thrust like a dagger: a charged wand looses its spell (an item's `charged`,
  // rpg.ts); a spent one is only a poke.
  wand: { states: { swing: "stab" }, attack: strike("stab", 4, 0.6, 50, 0.5), twoHanded: false, kind: "pierce" },
  fist: { states: { swing: "punch" }, attack: strike("punch", 3, 0.5, 70, 1), twoHanded: false, kind: "crush" },
};
