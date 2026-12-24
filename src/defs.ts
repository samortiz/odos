// The shape of a creature's tuning (CharacterDef) and of weapons, harm and ailments. The numbers
// themselves are in src/data/: creatures.ts (SHEETS, DEFS, DENS), weapons.ts (WEAPONS) and
// combat.ts (DAMAGE_KINDS, KIN, AILMENTS).

import type { SpellId } from "./magic";
import type { LootTable } from "./rpg";
import type { SHEETS } from "./data/creatures";
import { KIN } from "./data/combat";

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
  /** Its kills count for the player's quests that ask for that kind (no XP or loot): the
   *  barn cat's rats at Millbrook's midden. */
  forQuests?: boolean;
}

/** What a blow does its harm by, for resistances (`CharacterDef.resist`). */
export type DamageKind = "cut" | "pierce" | "crush" | "fire" | "frost" | "shock" | "magic";

/**
 * Families of creatures, for gear that is the bane of one (a spider-bane blade, gear.ts) or
 * proof against one (a ring that wolves cannot bite through). A creature may be in several.
 */
export type Kin = "spiders" | "goblins" | "wolves" | "beasts" | "mire" | "giants" | "stone" | "dragons" | "outlaws" | "vermin" | "serpents" | "deeps";

/** Whether a creature is of a family. */
export function ofKin(sheet: SheetKey, kin: Kin): boolean {
  return KIN[kin].of.includes(sheet);
}

/** A timed status effect on a character (character.ts, `afflict`). `power` means, by kind:
 *  poison and bleed, damage a second; slow, the share of speed lost (0 to 0.9); stun and
 *  root, nothing. */
export type Ailment = "poison" | "bleed" | "slow" | "stun" | "root" | "fever" | "burn";

/** The share of blows and arrows that freeze a foe while a charm's `freeze` is in force (a
 *  frost potion's), and the most seconds a freeze can add up to. */
export const FREEZE_CHANCE = 1 / 3;
export const FREEZE_MAX = 2;
/** Seconds since the last blow given or taken before someone counts as out of a fight: a good
 *  meal's mending (`restRegen`) works only then. */
export const REST_AFTER = 4;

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
  /** The player's bow, or charged staff or wand (Game.arm): once drawn, it looses the moment it is asked to, the clip starting at its hit frame
   *  (Character.loose); the time the clip would have taken before that is spent after, as a
   *  reload, so it shoots no faster. */
  atOnce?: boolean;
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
  /** Long tentacles flung out (a kraken's; game.ts, Tentacle): `count` of them, `spread` degrees
   *  apart, reaching `range` metres at `speed` m/s along its aim. Each strikes the first foe it
   *  meets, drags them into the shallows on the way to it and holds them there for `seconds`:
   *  until a blade cuts the tentacle, a cure for being held fast (`root`) frees them, or it has
   *  taken `breaks` damage (the creature, or blunt blows on the tentacle). */
  tentacles?: { count: number; spread: number; speed: number; seconds: number; breaks: number };
  /** Aims where its foe will be by the hit frame if they hold their course (a lurker's grab),
   *  not where they stand: running straight on does not escape it, turning aside does. */
  leads?: boolean;
  /** Nothing turns or slips it (a dragon's spinning tail): no shield, roll or charm, only being
   *  out of its reach when it lands. The game shows that reach on the ground from the moment it
   *  begins until its hit frame, so its clip should wind up for a second or so first. */
  unavoidable?: boolean;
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
   *  main attack (a troll's thrown boulder). */
  when?: "crowded" | "far";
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
  /** The colour variant of its sheet it always wears ("base": as drawn), or the ones each takes one of at
   *  random, where a spawn names no other. Left out, each takes any the sheet has. */
  variant?: string | readonly string[];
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
  /** More of them, each on its own timer (a dragon's claws, spinning tail and breath). */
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
   *  was last home, which sends it after them wherever they go. `bored`: on dry ground and
   *  not hurt for this many seconds, it forgets being shot at and keeps to the water again,
   *  so a foe who stops shooting is let go once they are beyond its `shore` distance. */
  lurks?: { sink: number; state?: string; ring: number; ambush?: boolean; calm?: boolean; shore?: number; bored?: number };
  /** Lives in deep water and never leaves it (a kraken; ai.ts, DeepBrain): it swims only where the
   *  water is at least `depth` metres deep. Sunk, it plays its sheet's `lurk` state and shows
   *  only as a ripple: nothing to click, no bar, and nothing can strike it. It sees a foe
   *  `sight` metres off and swims after them at `swim` m/s, surfaces once they are in reach of
   *  its `alt` (its tentacles), stays up for `up` seconds, drifting at `drift` m/s, and sinks
   *  again for `under` seconds at least. Its sheet has the states lurk, surface and sink, and
   *  is drawn cut off at the waterline, so the game does not sink or clip it. */
  deep?: { depth: number; sight: number; swim: number; drift: number; up: [number, number]; under: [number, number] };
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
  /** Game days before it, or another of its kind, comes to the place once it is killed, in place of the
   *  usual one (a dragon), unless a quest taken since then wants it. */
  awayDays?: number;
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
  /** It fights as a pack: when the player's side hurts one, the others of its kind within this many metres of it
   *  go for whoever did it (Game.rousePack). */
  packs?: number;
  /** The kind it counts as for quests that ask for kills (a cave spider is a spider). */
  kin?: SheetKey;
  /** A pack's leader (a goblin or wolf chief): the band of its spawn's `pack` follows its
   *  roaming, and when it is roused the whole band comes (ai.ts, Brain). */
  leader?: boolean;
  /** A great beast, such as a troll or a dragon: the company's people keep clear of it, and of
   *  whoever runs with it, unless a schedule names it (company/danger.ts). */
  great?: boolean;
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

/** The ground web spiders spin (living.ts, webs), and the den a spider lies in wait in. */
/** People walking their day between stops (schedule.ts, routeOf): their pace, metres a real
 *  second (a villager's walk), for working out where they are while no one sees them; and the
 *  longest, game hours, any trip between two stops takes them so (a game hour is 25 s, too
 *  short to walk far in). */
export const DAY_WALK = 0.75;
export const DAY_TRIP_HOURS = 0.5;
export const WEB_ASSET = "prp_165";
export const LAIR_ASSET = "prp_164";

// ------------------------------------------------------------------ weapons
// The explorer's sheet has one attack per kind of weapon, and a guard for the two-handed
// ones (render.toml, humanoid_sword). Its state machine is written for the sword; a weapon's
// `states` plays its own states in place of the sword's (Animator.alias), so "swing" becomes
// "chop" with an axe and "guard" becomes "guard_staff" with a staff.

export type WeaponKind = "sword" | "greatsword" | "axe" | "pick" | "hammer" | "dagger" | "staff" | "bow" | "wand" | "fist";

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

